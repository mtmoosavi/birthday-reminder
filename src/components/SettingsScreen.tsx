import { tr } from '@/lib/language';
import { useEffect, useState } from 'react';
import {
  Bell,
  ChevronLeft,
  Send,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ThemeToggle';
import { cn } from '@/lib/utils';
import type { ThemeMode } from '@/lib/theme';
import { sendTestNotification } from '@/lib/notifications';
import { BackupSection } from '@/components/BackupSection';
import { DriveBackupSection } from '@/components/DriveBackupSection';
import { digits, getLanguage, setLanguage } from '@/lib/language';

interface SettingsScreenProps {
  /** granted | denied | prompt | unsupported */
  permission: string;
  onRequestPermission: () => void;
  canShowBanner: boolean;
  birthdayCount: number;
  onClearAll: () => void;
  onBack: () => void;
  theme: ThemeMode;
  onToggleTheme: () => void;
}

export function SettingsScreen({
  permission,
  onRequestPermission,
  canShowBanner,
  birthdayCount,
  onClearAll,
  onBack,
  theme,
  onToggleTheme,
}: SettingsScreenProps) {
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [confirmClear, setConfirmClear] = useState(false);

  useEffect(() => {
    if (testResult === 'idle') return;
    const t = setTimeout(() => setTestResult('idle'), 4000);
    return () => clearTimeout(t);
  }, [testResult]);

  const handleTest = async () => {
    setTesting(true);
    setTestResult('idle');
    const ok = await sendTestNotification();
    setTesting(false);
    setTestResult(ok ? 'ok' : 'fail');
  };

  const permissionGranted = permission === 'granted';

  return (
    <div className="min-h-screen relative bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-gradient-to-br from-rose-200 to-orange-200 opacity-40 dark:opacity-20 blur-3xl" />
        <div className="absolute -bottom-20 -left-20 w-80 h-80 rounded-full bg-gradient-to-br from-amber-200 to-yellow-200 opacity-40 dark:opacity-20 blur-3xl" />
      </div>

      <div className="relative max-w-md mx-auto px-4 pt-6 pb-24 safe-top safe-bottom">
        {/* Header */}
        <header className="flex items-center gap-3 mb-6">
          <button
            onClick={onBack}
            aria-label={tr("بازگشت")}
            className="p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur shadow-sm text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-800 transition-all active:scale-95"
          >
            <ChevronLeft className="w-5 h-5 rotate-180" />
          </button>
          <div>
            <h1 className="text-xl font-bold text-slate-800 dark:text-slate-100">{tr("تنظیمات")}</h1>
            <p className="text-xs text-slate-500 dark:text-slate-400">{tr("مدیریت یادآورها و اعلان‌ها")}</p>
          </div>
          <ThemeToggle
            mode={theme}
            onToggle={onToggleTheme}
            className="mr-auto"
          />
        </header>


        <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5 mb-4" dir="rtl">
          <label htmlFor="app-language" className="block font-semibold text-slate-800 dark:text-slate-100 mb-3">{tr("زبان / Language")}</label>
          <select id="app-language" value={getLanguage()} onChange={event => setLanguage(event.target.value === 'en' ? 'en' : 'fa')} className="w-full h-11 rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent px-3">
            <option value="fa">{tr("فارسی")}</option>
            <option value="en">English</option>
          </select>
        </section>

        {/* Permission banner */}
        {canShowBanner && !permissionGranted && (
          <section
            className={cn(
              'rounded-3xl p-5 mb-4 border shadow-sm',
              permission === 'denied'
                ? 'bg-rose-50 dark:bg-rose-500/15 border-rose-200 dark:border-rose-500/40'
                : 'bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30'
            )}
          >
            <div className="flex items-start gap-3">
              <ShieldAlert
                className={cn(
                  'w-5 h-5 mt-0.5 shrink-0',
                  permission === 'denied' ? 'text-rose-500 dark:text-rose-400' : 'text-amber-500 dark:text-amber-400'
                )}
              />
              <div className="flex-1">
                <p className="font-semibold text-slate-800 dark:text-slate-100 text-sm">
                  {permission === 'denied'
                    ? tr('اجازه اعلان رد شده است')
                    : tr('اجازه اعلان داده نشده')}
                </p>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1 leading-relaxed">
                  {permission === 'denied'
                    ? tr('برای دریافت یادآورها، از تنظیمات گوشی > برنامه‌ها > یادآور تولد، اجازه اعلان را فعال کنید.')
                    : tr('برای اینکه یادآورها به گوشی شما ارسال شوند، اجازه اعلان لازم است.')}
                </p>
                {permission !== 'denied' && (
                  <Button
                    onClick={onRequestPermission}
                    className="mt-3 h-10 rounded-2xl bg-gradient-to-l from-rose-500 to-orange-500 text-white text-sm"
                  >
                    <Bell className="w-4 h-4 ml-2" />
                    {tr("فعال‌سازی اعلان‌ها")}
                  </Button>
                )}
              </div>
            </div>
          </section>
        )}

        {permissionGranted && (
          <section className="rounded-3xl bg-emerald-50 dark:bg-emerald-500/10 border border-emerald-200 dark:border-emerald-500/30 p-4 mb-4 flex items-center gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
            <p className="text-sm text-emerald-800 dark:text-emerald-200">
              {tr("اعلان‌ها فعال است — یادآورها به گوشی شما ارسال می‌شوند.")}
            </p>
          </section>
        )}


        {/* Test notification */}
        <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5 mb-4">
          <div className="flex items-center gap-2 mb-1">
            <Send className="w-4 h-4 text-rose-500 dark:text-rose-400" />
            <h2 className="font-semibold text-slate-800 dark:text-slate-100">{tr("آزمایش اعلان")}</h2>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            {tr("یک اعلان آزمایشی بفرست تا مطمئن شوی اعلان‌ها روی گوشی کار می‌کنند.")}
          </p>
          <Button
            onClick={handleTest}
            disabled={testing || !permissionGranted}
            variant="outline"
            className="w-full h-11 rounded-2xl border-rose-200 dark:border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 disabled:opacity-50"
          >
            {testing ? (
              <Loader2 className="w-4 h-4 ml-2 animate-spin" />
            ) : (
              <Send className="w-4 h-4 ml-2" />
            )}
            {tr("ارسال اعلان آزمایشی")}
          </Button>
          {testResult === 'ok' && (
            <p className="text-xs text-emerald-600 dark:text-emerald-400 mt-3">
              {tr("اعلان آزمایشی ارسال شد. اگر آن را نمی‌بینید، تنظیمات اعلان گوشی را بررسی کنید.")}
            </p>
          )}
          {testResult === 'fail' && (
            <p className="text-xs text-rose-500 dark:text-rose-400 mt-3">
              {tr("ارسال اعلان ناموفق بود. لطفاً اجازه اعلان را فعال کنید.")}
            </p>
          )}
        </section>

        <DriveBackupSection />
        <BackupSection />

        {/* Danger zone */}
        <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5">
          <h2 className="font-semibold text-slate-800 dark:text-slate-100 mb-1">{tr("داده‌ها")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            {birthdayCount > 0
              ? getLanguage() === 'fa' ? `${digits(birthdayCount)} تولد ذخیره شده — فقط روی همین گوشی، بدون ارسال به اینترنت.` : `${digits(birthdayCount)} birthdays saved on this device only.`
              : tr('هنوز تولدی ذخیره نشده است.')}
          </p>
          {!confirmClear ? (
            <Button
              onClick={() => setConfirmClear(true)}
              disabled={birthdayCount === 0}
              variant="outline"
              className="w-full h-11 rounded-2xl border-rose-200 dark:border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 disabled:opacity-40"
            >
              <Trash2 className="w-4 h-4 ml-2" />
              {tr("حذف همه تولدها")}
            </Button>
          ) : (
            <div className="flex gap-2">
              <Button
                onClick={() => {
                  onClearAll();
                  setConfirmClear(false);
                }}
                className="flex-1 h-11 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white"
              >
                {tr("بله، حذف کن")}
              </Button>
              <Button
                onClick={() => setConfirmClear(false)}
                variant="outline"
                className="flex-1 h-11 rounded-2xl"
              >
                {tr("انصراف")}
              </Button>
            </div>
          )}
        </section>

        <p className="text-center text-xs text-slate-400 dark:text-slate-500 mt-6">{tr("یادآور تولد — نسخه ۱.۰.۰")}</p>
      </div>
    </div>
  );
}
