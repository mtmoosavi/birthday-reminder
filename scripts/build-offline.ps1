<#
  Offline-friendly APK builder for the "یادآور تولد" birthday reminder.

  Runs the whole pipeline (type-check -> Vite build -> Capacitor sync ->
  Gradle assemble) using caches that already live on this machine:
    * npm packages ......... node_modules (installed once with npm ci)
    * Gradle distribution .. %USERPROFILE%/.gradle/wrapper/dists
    * Java/Kotlin deps ..... %USERPROFILE%/.gradle/caches and android/.gradle
    * Android SDK .......... .android-sdk/sdk (project-local)

  Usage (from the repo root):
    pwsh -File scripts/build-offline.ps1
    powershell -ExecutionPolicy Bypass -File scripts/build-offline.ps1
    .\scripts\build-offline.ps1 -Variant release
    .\scripts\build-offline.ps1 -GoOnline        # first run / refresh deps
    .\scripts\build-offline.ps1 -SkipTypecheck
    .\scripts\build-offline.ps1 -Install         # adb install to a device

  The default run uses local dependencies. With the Android SDK installed,
  use -GoOnline to fetch missing npm dependencies and refresh Gradle dependencies.
#>
[CmdletBinding()]
param(
    [ValidateSet('debug', 'release')]
    [string]$Variant = 'debug',

    [ValidateSet('myket', 'bazaar')]
    [string]$Store = 'myket',

    [switch]$GoOnline,
    [switch]$SkipTypecheck,
    [switch]$NoClean,
    [switch]$Install
)

$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$RepoRoot = Split-Path -Parent $PSScriptRoot
Set-Location $RepoRoot

function Write-Step([string]$Text) {
    Write-Host ""
    Write-Host "==> $Text" -ForegroundColor Cyan
}

function Write-Ok([string]$Text) {
    Write-Host "    $Text" -ForegroundColor Green
}

function Fail([string]$Text) {
    Write-Host ""
    Write-Host "ERROR: $Text" -ForegroundColor Red
    exit 1
}

function Resolve-JavaHome {
    $candidates = @()
    if ($env:JAVA_HOME) { $candidates += $env:JAVA_HOME }
    $candidates += (Get-ChildItem 'C:\Program Files\Eclipse Adoptium' -Directory -ErrorAction SilentlyContinue |
        Where-Object { $_.Name -match 'jdk-17' } | Sort-Object Name -Descending | Select-Object -ExpandProperty FullName)
    $candidates += @(
        'C:\Program Files\Java\jdk-17',
        'C:\Program Files\Android\Android Studio\jbr'
    )
    $javaCmd = Get-Command java.exe -CommandType Application -ErrorAction SilentlyContinue
    if ($javaCmd) {
        $candidates += Split-Path -Parent (Split-Path -Parent $javaCmd.Source)
    }
    foreach ($candidate in $candidates) {
        if ([string]::IsNullOrWhiteSpace($candidate)) { continue }
        $candidateJava = Join-Path $candidate 'bin\java.exe'
        $candidateJavac = Join-Path $candidate 'bin\javac.exe'
        if (-not (Test-Path -LiteralPath $candidateJava -PathType Leaf) -or
            -not (Test-Path -LiteralPath $candidateJavac -PathType Leaf)) { continue }
        $previousErrorPreference = $ErrorActionPreference
        try {
            $ErrorActionPreference = 'Continue'
            $versionReport = & $candidateJava -version 2>&1
            $versionExitCode = $LASTEXITCODE
        } finally {
            $ErrorActionPreference = $previousErrorPreference
        }
        $version = $versionReport | Where-Object { [string]$_ -match '\bversion "17(?:[.+-]|")' } | Select-Object -First 1
        if ($versionExitCode -eq 0 -and $version) {
            return [pscustomobject]@{ Home = $candidate; Executable = $candidateJava; Version = [string]$version }
        }
    }
    return $null
}

function Resolve-AndroidSdk {
    $candidates = @(
        (Join-Path $RepoRoot '.android-sdk\sdk'),
        $env:ANDROID_HOME,
        $env:ANDROID_SDK_ROOT,
        (Join-Path $env:LOCALAPPDATA 'Android\Sdk')
    )
    foreach ($c in $candidates) {
        if ($c -and (Test-Path (Join-Path $c 'platforms\android-34'))) { return $c }
    }
    return $null
}

# --------------------------------------------------------------------------
# 1. Locate the toolchain
# --------------------------------------------------------------------------
$Java = Resolve-JavaHome
if (-not $Java) { Fail 'Could not find a JDK 17. Install Temurin 17 or set JAVA_HOME.' }
Write-Step "Java: $($Java.Version)"
Write-Host "    JAVA_HOME = $($Java.Home)"

$AndroidSdk = Resolve-AndroidSdk
if (-not $AndroidSdk) {
    Fail "Install Android SDK Platform 34 with SDK Manager and set ANDROID_HOME to the SDK directory."
}
Write-Host "    ANDROID_HOME = $AndroidSdk"

$ApkSignerJar = Join-Path $AndroidSdk 'build-tools\34.0.0\lib\apksigner.jar'
if ($Variant -eq 'release' -and -not (Test-Path -LiteralPath $ApkSignerJar -PathType Leaf)) {
    Fail 'Install Android SDK Build-Tools 34.0.0 to verify release APK signatures.'
}

$env:JAVA_HOME = $Java.Home
$env:ANDROID_HOME = $AndroidSdk
$env:ANDROID_SDK_ROOT = $AndroidSdk

# Keep Gradle's SDK detection working even on a fresh checkout.
$LocalProperties = Join-Path $RepoRoot 'android\local.properties'
$SdkDirValue = $AndroidSdk.Replace('\', '\\').Replace(':', '\:')
$SdkDirValue = [regex]::Replace($SdkDirValue, '[^\u0020-\u007e]', {
    param($Character)
    '\u{0:x4}' -f [int][char]$Character.Value[0]
})
$SdkProperty = "sdk.dir=$SdkDirValue"
$PropertiesEncoding = [System.Text.Encoding]::GetEncoding(28591)
$Properties = if (Test-Path -LiteralPath $LocalProperties -PathType Leaf) {
    $PropertiesEncoding.GetString([System.IO.File]::ReadAllBytes($LocalProperties))
} else { '' }
$SdkPropertyPattern = '(?m)^[ \t]*sdk\.dir(?:[ \t]*[:=]|[ \t]+)[^\r\n]*'
if ($Properties -match $SdkPropertyPattern) {
    $UpdatedProperties = [regex]::Replace($Properties, $SdkPropertyPattern, { $SdkProperty })
} else {
    $LineEnding = if ($Properties.Contains("`n") -and -not $Properties.Contains("`r`n")) { "`n" } else { "`r`n" }
    $Separator = if ($Properties -and -not $Properties.EndsWith("`n")) { $LineEnding } else { '' }
    $UpdatedProperties = "$Properties$Separator$SdkProperty$LineEnding"
}
if ($UpdatedProperties -cne $Properties) {
    [System.IO.File]::WriteAllBytes($LocalProperties, $PropertiesEncoding.GetBytes($UpdatedProperties))
}

if (-not (Test-Path -LiteralPath 'node_modules' -PathType Container)) {
    if (-not $GoOnline) { Fail "node_modules is missing. Run 'npm ci' once or use -GoOnline." }
    Write-Step 'Installing npm dependencies'
    & npm ci
    if ($LASTEXITCODE -ne 0) { Fail 'npm ci failed.' }
}

# --------------------------------------------------------------------------
# 2. Web assets
# --------------------------------------------------------------------------
if (-not $SkipTypecheck) {
    Write-Step 'Type-checking'
    & npm run typecheck
    if ($LASTEXITCODE -ne 0) { Fail 'npm run typecheck failed.' }
    Write-Ok 'Type-check passed'
}

Write-Step 'Building web assets (Vite)'
& npm run build
if ($LASTEXITCODE -ne 0) { Fail 'npm run build failed.' }
Write-Ok 'Web assets built into dist/'

Write-Step 'Syncing Capacitor -> android'
& npx cap sync android
if ($LASTEXITCODE -ne 0) { Fail 'npx cap sync android failed.' }
Write-Ok 'Android project synced'

# --------------------------------------------------------------------------
# 3. Gradle assemble
# --------------------------------------------------------------------------
$CapTask = 'assemble' + (Get-Culture).TextInfo.ToTitleCase($Store) + (Get-Culture).TextInfo.ToTitleCase($Variant)

# Reuse the optional repository override for machines with a mirror-backed cache.
$GradleArgs = @()
$InitScript = Join-Path $RepoRoot '.apk-rebuild\init.gradle'
if (Test-Path -LiteralPath $InitScript -PathType Leaf) {
    $GradleArgs += @('-I', $InitScript)
}
if ($GoOnline) {
    $GradleArgs += '--refresh-dependencies'
    Write-Step "Building $Variant APK (online fallback enabled)"
} else {
    $GradleArgs += '--offline'
    Write-Step "Building $Variant APK (offline)"
}
$GradleArgs += $CapTask
$GradleArgs += '--no-daemon'

Push-Location (Join-Path $RepoRoot 'android')
try {
    & .\gradlew.bat @GradleArgs
    $GradleExit = $LASTEXITCODE
} finally {
    Pop-Location
}
if ($GradleExit -ne 0) { Fail "Gradle $CapTask failed (exit $GradleExit)." }
Write-Ok 'Gradle build succeeded'

# --------------------------------------------------------------------------
# 4. Collect the APK
# --------------------------------------------------------------------------
$ApkSource = Join-Path $RepoRoot "android\app\build\outputs\apk\$Store\$Variant"
$ApkName = "app-$Store-$Variant.apk"
$ApkFile = Get-Item -LiteralPath (Join-Path $ApkSource $ApkName) -ErrorAction SilentlyContinue
if ($Variant -eq 'release') {
    $MetadataPath = Join-Path $ApkSource 'output-metadata.json'
    if (-not (Test-Path -LiteralPath $MetadataPath -PathType Leaf)) {
        Fail "Gradle did not produce APK metadata at $MetadataPath."
    }
    $Metadata = Get-Content -LiteralPath $MetadataPath -Raw | ConvertFrom-Json
    if (-not $ApkFile -or @($Metadata.elements).Count -ne 1 -or $Metadata.elements[0].outputFile -cne $ApkName) {
        Fail "Gradle did not produce the signed release output $ApkName. Configure release signing and build again."
    }

    Write-Step 'Verifying release APK signature'
    $SigningReport = & $Java.Executable -jar $ApkSignerJar verify --print-certs $ApkFile.FullName
    if ($LASTEXITCODE -ne 0) { Fail "Signature verification failed for $($ApkFile.FullName)." }
    $SignerDigests = @(
        foreach ($ReportLine in $SigningReport) {
            if ($ReportLine -match '^Signer #\d+ certificate SHA-256 digest:\s*([0-9a-f]{64})\s*$') {
                $Matches[1]
            }
        }
    )
    if ($SignerDigests.Count -ne 1) { Fail 'Expected one release signing certificate.' }
    if ($env:ANDROID_SIGNING_CERT_SHA256) {
        $ExpectedSigner = $env:ANDROID_SIGNING_CERT_SHA256.Trim().Replace(':', '')
        if ($ExpectedSigner -notmatch '^[0-9a-f]{64}$') {
            Fail 'ANDROID_SIGNING_CERT_SHA256 must contain a certificate SHA-256 fingerprint.'
        }
        if ($SignerDigests[0] -ne $ExpectedSigner) { Fail 'The APK uses a different signing certificate than expected.' }
    }
    Write-Host "    signer SHA-256: $($SignerDigests[0])"
}
if (-not $ApkFile) { Fail "No APK found at $(Join-Path $ApkSource $ApkName)" }

$Version = (Get-Content (Join-Path $RepoRoot 'package.json') -Raw | ConvertFrom-Json).version
$OutDir = Join-Path $RepoRoot 'APK builds'
New-Item -ItemType Directory -Force -Path $OutDir | Out-Null
$OutName = "yadavar-tavalod-$Version-$Store-$Variant.apk"
$OutPath = Join-Path $OutDir $OutName
Copy-Item -Force $ApkFile.FullName $OutPath

$SizeMb = [math]::Round((Get-Item $OutPath).Length / 1MB, 2)
$Sha = (Get-FileHash $OutPath -Algorithm SHA256).Hash

Write-Host ""
Write-Host 'APK ready' -ForegroundColor Green
Write-Host "    file   : $OutPath"
Write-Host "    size   : $SizeMb MB"
Write-Host "    sha256 : $Sha"

# --------------------------------------------------------------------------
# 5. Optional install
# --------------------------------------------------------------------------
if ($Install) {
    $Adb = Join-Path $AndroidSdk 'platform-tools\adb.exe'
    if (-not (Test-Path $Adb)) {
        Write-Host "    adb not found at $Adb; skipping install." -ForegroundColor Yellow
    } else {
        Write-Step 'Installing to connected device/emulator'
        & $Adb install -r $OutPath
        if ($LASTEXITCODE -ne 0) { Write-Host '    adb install failed.' -ForegroundColor Yellow }
        else { Write-Ok 'Installed' }
    }
}
