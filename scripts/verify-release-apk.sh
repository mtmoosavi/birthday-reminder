#!/usr/bin/env bash
set -euo pipefail

fail() { echo "::error::$*" >&2; exit 1; }

store=${1:?Store required}
apk=${2:?APK required}
version=${3:?Version required}
expected_signer=${4:?Signer SHA-256 required}
build_tools="${ANDROID_SDK_ROOT:?Android SDK required}/build-tools/34.0.0"

[[ -s "$apk" ]] || fail "Missing APK: $apk"
[[ "$version" =~ ^([0-9]+)\.([0-9]+)\.([0-9]+) ]] || fail "Invalid package version: $version"
version_code=$((10#${BASH_REMATCH[1]} * 10000 + 10#${BASH_REMATCH[2]} * 100 + 10#${BASH_REMATCH[3]}))

certs="$(java -jar "$build_tools/lib/apksigner.jar" verify --print-certs "$apk")"
signer="$(sed -nE 's/^Signer #[0-9]+ certificate SHA-256 digest: ([0-9a-fA-F]+).*/\1/p' <<< "$certs")"
[[ "${signer,,}" == "${expected_signer,,}" ]] || fail "$apk does not have the configured release signer"

badging="$("$build_tools/aapt" dump badging "$apk")"
expected_package="package: name='com.mtmoosavi.birthdayreminder' versionCode='$version_code' versionName='$version'"
[[ "$badging" == "$expected_package "* ]] || fail "$apk has an unexpected package or version"
[[ "$badging" != *$'\napplication-debuggable'* ]] || fail "$apk is debuggable"

case "$store" in
  myket) marker='ir.mservices.market.BILLING'; other='ir.cafebazaar.poolakey.receiver.BillingReceiver' ;;
  bazaar) marker='ir.cafebazaar.poolakey.receiver.BillingReceiver'; other='ir.mservices.market.BILLING' ;;
  *) fail "Unknown store: $store" ;;
esac
manifest="$("$build_tools/aapt" dump xmltree "$apk" AndroidManifest.xml)"
[[ "$manifest" == *\""$marker"\"* && "$manifest" != *\""$other"\"* ]] || fail "$apk does not match store $store"

printf 'Verified %s: %s\n%s\n' "$store" "$expected_package" "$certs"
