import { tr, getLanguage } from '@/lib/language';
import { useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { Download, Loader2, Upload } from 'lucide-react';
import { exportBackup, getLastBackup, openNativeBackup, parseBackup, restoreBackup, type Backup } from '@/lib/backup';

export function BackupSection() {
  const input = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<Backup | null>(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [lastBackup, setLastBackup] = useState(getLastBackup);
  const android = Capacitor.getPlatform() === 'android';
  const save = async () => {
    setBusy(true); setMessage('');
    try {
      const result = await exportBackup();
      setLastBackup(getLastBackup());
      setMessage(result === 'saved' ? 'فایل پشتیبان ذخیره شد.' : 'دانلود فایل پشتیبان آغاز شد؛ ذخیره شدن آن را بررسی کنید.');
    } catch (error) {
      if (!(error instanceof Error && error.message.includes('cancelled'))) setMessage('ذخیره فایل پشتیبان ممکن نشد.');
    } finally { setBusy(false); }
  };
  const choose = async () => {
    setMessage('');
    if (!android) { input.current?.click(); return; }
    setBusy(true);
    try { setPending(await openNativeBackup()); }
    catch (error) { if (!(error instanceof Error && error.message.includes('cancelled'))) setMessage('فایل خوانده نشد یا پشتیبان معتبر برنامه نیست.'); }
    finally { setBusy(false); }
  };
  const restore = async () => {
    if (!pending) return;
    setBusy(true); setMessage('');
    try { const remindersRestored = await restoreBackup(pending); if (!remindersRestored) window.alert('اطلاعات بازیابی شد، اما بعضی یادآوری‌ها ثبت نشدند. اجازه اعلان و تنظیمات یادآورها را بررسی کنید.'); window.location.reload(); }
    catch { setMessage('بازیابی کامل نشد؛ فضای ذخیره‌سازی و فایل را بررسی کنید.'); setBusy(false); }
  };
  return <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5 mb-4" dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'}>
    <h2 className="font-semibold text-slate-800 dark:text-slate-100">{getLanguage() === 'fa' ? 'فایل پشتیبان' : 'Backup file'}</h2>
    <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">{tr("یک فایل از اطلاعات برنامه بساز و در جای امن نگه دار. این فایل شامل یادداشت‌ها و پیوست‌های آن‌هاست و رمزگذاری نشده است.")}</p>
    {android && <p className="text-xs text-slate-500 dark:text-slate-400 mt-2 leading-relaxed">{tr("برای نگهداری در Google Drive، هنگام انتخاب محل ذخیره، گوگل درایو را انتخاب کن. پشتیبان‌گیری خودکار نیست.")}</p>}
    {lastBackup && <p className="text-xs text-slate-500 dark:text-slate-400 mt-2">{tr("آخرین پشتیبان ذخیره‌شده: ")}{new Date(lastBackup).toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US')}</p>}
    <div className="grid gap-2 mt-4">
      <button type="button" disabled={busy} onClick={() => void save()} className="min-h-11 rounded-2xl border border-rose-200 dark:border-rose-500/40 px-3 py-2 text-start text-rose-600 dark:text-rose-300 text-sm flex items-center gap-2 disabled:opacity-50">{busy ? <Loader2 className="size-4 shrink-0 animate-spin" /> : <Download className="size-4 shrink-0" />} {getLanguage() === 'fa' ? 'ذخیره فایل پشتیبان' : 'Save backup file'}</button>
      <button type="button" disabled={busy} onClick={() => void choose()} className="min-h-11 rounded-2xl border border-rose-200 dark:border-rose-500/40 px-3 py-2 text-start text-rose-600 dark:text-rose-300 text-sm flex items-center gap-2 disabled:opacity-50"><Upload className="size-4 shrink-0" /> {getLanguage() === 'fa' ? 'بازیابی از فایل' : 'Restore from file'}</button>
    </div>
    <input ref={input} type="file" accept=".json,application/json" className="hidden" onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (!file) return; setBusy(true); void (async () => { try { if (file.size > 16 * 1024 * 1024) throw new Error('too_large'); setPending(parseBackup(await file.text())); } catch { setMessage('فایل خوانده نشد یا پشتیبان معتبر برنامه نیست.'); } finally { setBusy(false); } })(); }} />
    {pending && <div role="alert" className="mt-4 rounded-2xl bg-amber-50 dark:bg-amber-500/10 p-4"><p className="text-sm font-semibold text-slate-800 dark:text-slate-100">{tr("فایل معتبر است")}</p><p className="text-xs text-slate-600 dark:text-slate-300 mt-2 leading-relaxed">{tr("تاریخ پشتیبان: ")}{new Date(pending.createdAt).toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US')}<br />{tr("بازیابی، اطلاعات فعلی را با اطلاعات این فایل جایگزین می‌کند. خریدها و کدهای دسترسی در فایل قرار نمی‌گیرند.")}</p><div className="flex gap-2 mt-3"><button type="button" disabled={busy} onClick={() => void restore()} className="flex-1 rounded-xl bg-rose-500 py-2 text-sm text-white disabled:opacity-50">{tr("بازیابی و جایگزینی")}</button><button type="button" disabled={busy} onClick={() => setPending(null)} className="flex-1 rounded-xl bg-white dark:bg-slate-800 py-2 text-sm">{tr("انصراف")}</button></div></div>}
    {message && <p role="status" className="text-xs text-slate-600 dark:text-slate-300 mt-3">{tr(message)}</p>}
  </section>;
}
