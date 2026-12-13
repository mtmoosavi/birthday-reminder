import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Cloud, Loader2 } from 'lucide-react';
import { getLanguage, tr, partialReminderRestore } from '@/lib/language';
import { commitDriveRestore, discardDriveRestore, drive, previewDriveRestore, stageDriveBackup, type DrivePreview, type DriveSnapshot, type DriveStatus } from '@/lib/driveBackup';

const messages: Record<string, [string, string]> = {
  authorization: ['Reconnect to Google Drive to continue.', 'برای ادامه دوباره به گوگل درایو متصل شوید.'],
  configuration: ['Google sign-in is not configured for this app. Check its Android OAuth client and signing certificate.', 'ورود گوگل برای این برنامه تنظیم نشده است. شناسه OAuth اندروید و گواهی امضا را بررسی کنید.'],
  google_internal: ['Google could not complete authorization. Check the connection and the app’s Google Cloud OAuth configuration, then try again.', 'گوگل نتوانست اتصال را کامل کند. اینترنت و تنظیمات OAuth برنامه در گوگل کلاد را بررسی و دوباره تلاش کنید.'],
  cancelled: ['Google account connection was cancelled.', 'اتصال حساب گوگل لغو شد.'],
  google_unavailable: ['Google Play services or a Google account is unavailable.', 'خدمات گوگل پلی یا حساب گوگل در دسترس نیست.'],
  recovery_required: ['Restore an existing backup with its recovery key first.', 'ابتدا یک پشتیبان موجود را با کلید بازیابی آن بازیابی کنید.'],
  wrong_key_or_invalid: ['The recovery key is incorrect or the backup is damaged. Try the previous snapshot.', 'کلید بازیابی اشتباه است یا پشتیبان آسیب دیده است. نسخه قبلی را امتحان کنید.'],
  invalid_key: ['Enter the complete recovery key.', 'کلید بازیابی را کامل وارد کنید.'],
  invalid_backup: ['This backup could not be validated. Try another snapshot.', 'این پشتیبان اعتبارسنجی نشد. نسخه دیگری را امتحان کنید.'],
  verification: ['Drive could not verify this copy. Earlier backups were kept.', 'این نسخه در درایو تأیید نشد. پشتیبان‌های قبلی حفظ شدند.'],
  quota: ['Google Drive is full. Free space and retry.', 'فضای گوگل درایو پر است. فضا آزاد کنید و دوباره تلاش کنید.'],
  storage: ['There is not enough local space to safely stage or replace the data.', 'فضای کافی برای آماده‌سازی یا جایگزینی امن اطلاعات وجود ندارد.'],
  too_large: ['The backup exceeds a supported size limit.', 'حجم پشتیبان از حد مجاز بیشتر است.'],
  network: ['Google Drive is temporarily unreachable.', 'گوگل درایو موقتاً در دسترس نیست.'],
  network_or_storage: ['Check your connection and available device storage, then retry.', 'اتصال و فضای ذخیره‌سازی دستگاه را بررسی کنید و دوباره تلاش کنید.'],
  retry: ['Drive is temporarily unavailable. Backup will retry when possible.', 'درایو موقتاً در دسترس نیست. پشتیبان‌گیری در صورت امکان دوباره انجام می‌شود.'],
  busy: ['Another Drive operation is running. Try again when it finishes.', 'عملیات دیگری در درایو در حال اجراست. پس از پایان دوباره تلاش کنید.'],
  drive_access: ['Google Drive denied this request. Check account access and app configuration.', 'گوگل درایو درخواست را رد کرد. دسترسی حساب و تنظیمات برنامه را بررسی کنید.'],
  empty: ['No records to back up. Existing Drive snapshots are kept.', 'داده‌ای برای پشتیبان‌گیری نیست. نسخه‌های قبلی درایو حفظ شدند.'],
  unchanged: ['No changes since the last verified backup.', 'از آخرین پشتیبان تأییدشده تغییری رخ نداده است.'],
  verified: ['Backup verified on Drive.', 'پشتیبان در درایو تأیید شد.'],
  local_changed: ['Local data changed after the preview. Open the backup again before replacing it.', 'اطلاعات محلی پس از پیش‌نمایش تغییر کرد. پیش از جایگزینی پشتیبان را دوباره باز کنید.'],
  drive_error: ['Google Drive could not complete the operation.', 'گوگل درایو نتوانست عملیات را کامل کند.'],
};

const button = 'w-full min-h-11 rounded-2xl border border-rose-200 dark:border-rose-500/40 px-3 py-2 text-start text-sm text-rose-600 dark:text-rose-300 disabled:opacity-50';
const primary = 'w-full min-h-11 rounded-2xl bg-rose-600 px-3 py-2 text-start text-sm font-semibold text-white disabled:opacity-50';
const disclosure = 'min-h-11 cursor-pointer py-3 text-sm font-semibold text-slate-700 dark:text-slate-200';
const subtle = 'text-xs leading-relaxed text-slate-600 dark:text-slate-300';
const android = Capacitor.getPlatform() === 'android';

export function DriveBackupSection() {
  const [status, setStatus] = useState<DriveStatus>({});
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState('');
  const [entries, setEntries] = useState<DriveSnapshot[] | null>(null);
  const [preview, setPreview] = useState<DrivePreview | null>(null);
  const [otherKey, setOtherKey] = useState(false);
  const [progress, setProgress] = useState(0);
  const fa = getLanguage() === 'fa';
  const t = (en: string, persian: string) => fa ? persian : en;
  const translate = (code: string) => (messages[code] ?? messages.drive_error)[fa ? 1 : 0];
  const date = (value: number | string) => new Date(value).toLocaleString(fa ? 'fa-IR' : 'en-US');
  const update = async () => {
    const next = await drive.status();
    setStatus(previous => next.busy ? { ...previous, ...next, busy: true } : next);
  };

  useEffect(() => {
    if (!android) return;
    const refresh = () => { void update().catch(() => {}); };
    refresh();
    const interval = window.setInterval(refresh, 1800);
    const listener = drive.addListener('progress', event => setProgress(event.bytes));
    return () => {
      window.clearInterval(interval);
      void listener.then(handle => handle.remove()).catch(() => {});
      void discardDriveRestore().catch(() => {});
    };
  }, []);

  const run = (fn: () => Promise<void>) => {
    setWorking(true); setMessage(''); setProgress(0);
    void fn().catch(error => {
      const code: string = error?.code ?? error?.message ?? 'drive_error';
      setMessage(translate(code));
    }).finally(() => { setWorking(false); void update().catch(() => {}); });
  };

  if (!android) return null;
  const disabled = working || status.busy || status.queued || !!preview;
  const manage = async (days: number, metered: boolean) => {
    await drive.configure({ days, metered });
    if (days) await stageDriveBackup();
  };
  return <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5 mb-4 space-y-3" dir={fa ? 'rtl' : 'ltr'}>
    <h2 className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100"><Cloud className="w-5 h-5 text-rose-500" />{t('Google Drive backup', 'پشتیبان گوگل درایو')}</h2>
    <p className={subtle}>{t('Keep encrypted copies of your records and attachments. You need your recovery key on a new device. Purchases and access codes stay separate.', 'نسخه‌های رمزگذاری‌شده اطلاعات و پیوست‌ها را نگه دارید. در دستگاه جدید به کلید بازیابی نیاز دارید. خریدها و کدهای دسترسی جدا می‌مانند.')}</p>
    {status.account && <p className={subtle}>{t('Account:', 'حساب:')} <bdi>{status.account}</bdi></p>}
    {status.lastVerified && <p className={subtle}>{t('Last verified:', 'آخرین تأیید:')} {date(status.lastVerified)}</p>}
    {status.status && messages[status.status] && <p className={subtle}>{translate(status.status)}</p>}
    {status.needsAuth && <p className={subtle}>{translate('authorization')}</p>}
    {(working || status.queued || status.busy) && <div className="flex flex-wrap items-center gap-2" role="status">
      <Loader2 className="w-4 h-4 animate-spin text-rose-500" />
      <span className={subtle}>{t('Working or waiting for a connection…', 'در حال انجام یا انتظار برای اتصال…')} {!!(progress || status.bytes) && `${((progress || status.bytes || 0) / 1048576).toFixed(1)} MiB`}</span>
      <button type="button" className={button} onClick={() => void drive.cancel()}>{t('Cancel transfer', 'لغو انتقال')}</button>
    </div>}
    {(!status.account || status.needsAuth) && <button type="button" className={primary} disabled={disabled} onClick={() => run(() => drive.connect())}>{status.account ? t('Reconnect', 'اتصال دوباره') : t('Connect Google account', 'اتصال حساب گوگل')}</button>}
    {status.account && !status.needsAuth && <>
      <div className="grid gap-2">
        {!status.hasKey && <button type="button" className={primary} disabled={disabled} onClick={() => run(() => drive.setupKey({ fa }))}>{t('Set up recovery key', 'ساخت کلید بازیابی')}</button>}
        {status.hasKey && !status.paused && <button type="button" className={primary} disabled={disabled} onClick={() => run(() => stageDriveBackup(true))}>{t('Back up now', 'اکنون پشتیبان بگیر')}</button>}
        <button type="button" className={button} disabled={disabled} onClick={() => run(async () => setEntries((await drive.list()).entries))}>{t('Find a Drive backup to restore', 'یافتن پشتیبان درایو برای بازیابی')}</button>
      </div>
      {status.paused && !preview && <button type="button" className={button} disabled={disabled} onClick={() => run(() => drive.clearInterruptedRestore())}>{t('Clear interrupted restore', 'بستن بازیابی ناتمام')}</button>}
      {status.hasKey && !status.paused && <details className="border-t border-slate-200 dark:border-slate-700">
        <summary className={disclosure}>{t('Automatic backup', 'پشتیبان‌گیری خودکار')}</summary>
        <label className={`flex flex-wrap items-center justify-between gap-2 ${subtle}`}>{t('Frequency', 'زمان‌بندی')}
          <select disabled={disabled || status.needsAuth} className="rounded-xl border border-rose-200 bg-transparent p-2" value={status.schedule ?? 0} onChange={event => run(() => manage(Number(event.target.value), !!status.metered))}>
            <option value={0}>{t('Off', 'خاموش')}</option><option value={1}>{t('Daily', 'روزانه')}</option><option value={7}>{t('Weekly', 'هفتگی')}</option>
          </select>
        </label>
        {!!status.schedule && <label className={`mt-3 flex items-center gap-2 ${subtle}`}><input type="checkbox" checked={!!status.metered} disabled={disabled} onChange={event => run(() => manage(status.schedule ?? 0, event.target.checked))} />{t('Allow automatic backups on metered connections', 'پشتیبان‌گیری خودکار در شبکه دارای محدودیت مصرف')}</label>}
      </details>}
    </>}
    {status.account && <details className="border-t border-slate-200 dark:border-slate-700">
      <summary className={disclosure}>{t('Manage Drive backups', 'مدیریت پشتیبان‌های درایو')}</summary>
      <div className="grid gap-2">
      {status.lastAttempt && <p className={subtle}>{t('Last attempt:', 'آخرین تلاش:')} {date(status.lastAttempt)}</p>}
      {status.hasSafety && <button type="button" className={button} disabled={disabled} onClick={() => run(async () => setPreview(await previewDriveRestore('local-safety', true, fa)))}>{t('Restore local safety copy', 'بازیابی نسخه ایمنی محلی')}</button>}
      <button type="button" className={button} disabled={disabled} onClick={() => run(async () => { await drive.disconnect(); setEntries(null); })}>{t('Disconnect Google account', 'قطع اتصال حساب گوگل')}</button>
      {!status.needsAuth && <button type="button" className={button} disabled={disabled} onClick={() => {
        if (window.confirm(t('Permanently delete this app’s Drive backups for the connected account? This includes copies created by other devices.', 'تمام پشتیبان‌های این برنامه در حساب گوگل، از جمله نسخه‌های دستگاه‌های دیگر، برای همیشه حذف شوند؟'))) run(async () => { await drive.deleteBackups(); setEntries(null); });
      }}>{t('Delete Drive backups', 'حذف پشتیبان‌های درایو')}</button>}
      </div>
    </details>}
    {entries && !status.needsAuth && !preview && <div className="space-y-2">
      {entries.length === 0 && <p className={subtle}>{t('No verified backups found.', 'پشتیبان تأییدشده‌ای پیدا نشد.')}</p>}
      {!!entries.length && status.hasKey && <label className={`flex items-center gap-2 ${subtle}`}><input type="checkbox" disabled={disabled} checked={otherKey} onChange={event => setOtherKey(event.target.checked)} />{t('Enter a different recovery key', 'وارد کردن کلید بازیابی دیگر')}</label>}
      {entries.map(entry => <button key={entry.id} type="button" className={`block w-full text-start ${button}`} disabled={disabled} onClick={() => run(async () => setPreview(await previewDriveRestore(entry.id, otherKey, fa)))}>
        {date(entry.time)} · {(entry.size / 1048576).toFixed(1)} MiB
      </button>)}
    </div>}
    {preview && <div className="rounded-2xl bg-amber-50 dark:bg-amber-500/10 p-4 space-y-3">
      <p className={subtle}>{t('Verified snapshot:', 'نسخه تأییدشده:')} {date(preview.createdAt)} · {preview.count} {t('records', 'رکورد')} · {preview.attachments} {t('attachments', 'پیوست')}</p>
      <p className={subtle}>{t('Source installation:', 'شناسه دستگاه مبدأ:')} <bdi>{preview.source.slice(0, 8)}</bdi></p>
      <p className={subtle}>{t('Restore replaces current records and settings. Edits made since the preview will block replacement.', 'بازیابی جایگزین اطلاعات و تنظیمات فعلی می‌شود. تغییرات پس از پیش‌نمایش مانع جایگزینی می‌شوند.')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className={button} disabled={working} onClick={() => run(async () => {
          try {
            const result = await commitDriveRestore();
            const warnings = [];
            if (!result.remindersRestored) warnings.push(tr(partialReminderRestore));
            if (!result.finalized) warnings.push(t('Your data is on this device. Check Drive backup settings to finish recovery.', 'اطلاعات روی دستگاه ذخیره شد. برای تکمیل بازیابی، تنظیمات پشتیبان درایو را بررسی کنید.'));
            if (warnings.length) window.alert(warnings.join('\n'));
            window.location.reload();
          } catch (error) { await discardDriveRestore().catch(() => {}); setPreview(null); throw error; }
        })}>{t('Restore and replace', 'بازیابی و جایگزینی')}</button>
        <button type="button" data-app-back className={button} disabled={working} onClick={() => run(async () => { await discardDriveRestore(); setPreview(null); })}>{t('Discard preview', 'بستن پیش‌نمایش')}</button>
      </div>
    </div>}
    {message && <p className={subtle} role="status">{message}</p>}
  </section>;
}
