import { App } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { version as packageVersion } from '../../package.json';
import { useContext, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { SettingsBackContext } from './SettingsNavigation';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Send,
  ShieldCheck,
  ShieldAlert,
  Trash2,
  Loader2,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { ThemeToggle } from '@/components/ThemeToggle';
import { cn } from '@/lib/utils';
import { themes, type ThemeId } from '@/lib/theme';
import { sendTestNotification } from '@/lib/notifications';
import { BackupSection } from '@/components/BackupSection';
import { DriveBackupSection } from '@/components/DriveBackupSection';
import { WidgetSettings } from '@/components/WidgetSettings';
import { WeatherSettings } from '@/components/WeatherSettings';
import { digits, getLanguage, setLanguage, tr } from '@/lib/language';
import { weatherEnabled } from '@/lib/weather';
import { BirthdayReminderEditor, reminderSummary } from '@/components/BirthdayReminderEditor';
import type { ReminderSettings } from '@/lib/settings';

interface SettingsScreenProps {
  /** granted | denied | prompt | unsupported */
  permission: string;
  onRequestPermission: () => void;
  canShowBanner: boolean;
  birthdayCount: number;
  onClearAll: () => boolean;
  onBack: () => void;
  theme: ThemeId;
  onToggleTheme: () => void;
  onSelectTheme: (theme: ThemeId) => void;
  birthdayDefaults: ReminderSettings;
  onBirthdayDefaultsChange: (settings: ReminderSettings) => boolean;
  initialPage: 'list' | 'birthdays';
  shop: React.ReactNode;
}

type SettingsPage = 'list' | 'reminders' | 'birthdays' | 'appearance' | 'today' | 'backup' | 'manage' | 'shop';

export function SettingsScreen({
  permission,
  onRequestPermission,
  canShowBanner,
  birthdayCount,
  onClearAll,
  onBack,
  theme,
  onToggleTheme,
  onSelectTheme,
  birthdayDefaults,
  onBirthdayDefaultsChange,
  initialPage,
  shop,
}: SettingsScreenProps) {
  const [page, setPage] = useState<SettingsPage>(initialPage);
  const [version, setVersion] = useState(packageVersion);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<'idle' | 'ok' | 'fail'>('idle');
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearFailed, setClearFailed] = useState(false);
  const [defaultsDraft, setDefaultsDraft] = useState<ReminderSettings | null>(null);
  const manageData = page === 'manage';
  const showShop = page === 'shop';
  const screen = useRef<HTMLDivElement>(null);
  const settingsBack = useContext(SettingsBackContext);
  const scrollPositions = useRef<Partial<Record<SettingsPage, number>>>({});
  const returningFrom = useRef<SettingsPage | null>(null);
  const clearTrigger = useRef<HTMLButtonElement>(null);
  const shopBack = useRef<HTMLButtonElement>(null);
  const confirmCancel = useRef<HTMLButtonElement>(null);
  const confirmVisited = useRef(false);

  useEffect(() => {
    if (!Capacitor.isNativePlatform()) return;
    let active = true;
    App.getInfo().then(info => {
      if (active && info.version) setVersion(info.version);
    }).catch(() => { /* Use the bundled package version when native metadata is unavailable. */ });
    return () => { active = false; };
  }, []);

  const saveDefaults = (settings: ReminderSettings) => {
    setDefaultsDraft(onBirthdayDefaultsChange(settings) ? null : settings);
  };
  const openPage = (next: SettingsPage) => {
    scrollPositions.current[page] = screen.current?.parentElement?.scrollTop ?? 0;
    setPage(next);
  };
  const cancelClear = () => {
    setConfirmClear(false);
    setClearFailed(false);
  };
  const back = () => {
    const dismiss = [...(screen.current?.querySelectorAll<HTMLButtonElement>('button[data-app-back]') ?? [])].find(button => button.getClientRects().length);
    if (dismiss) {
      dismiss.click();
      return;
    }
    if (manageData && confirmClear) {
      cancelClear();
      return;
    }
    if (page === 'list') {
      onBack();
      return;
    }
    returningFrom.current = page;
    setPage(page === 'shop' ? 'manage' : page === 'birthdays' ? 'reminders' : 'list');
  };

  useLayoutEffect(() => {
    if (!settingsBack) return;
    settingsBack.current = back;
    return () => { settingsBack.current = null; };
  });
  useLayoutEffect(() => {
    const viewport = screen.current?.parentElement;
    if (!viewport) return;
    const previous = returningFrom.current;
    returningFrom.current = null;
    viewport.scrollTop = previous ? scrollPositions.current[page] ?? 0 : 0;
    if (page === 'shop') {
      shopBack.current?.focus({ preventScroll: true });
      return;
    }
    const trigger = previous && screen.current?.querySelector<HTMLElement>(`[data-settings-opens="${previous}"]`);
    const heading = screen.current?.querySelector<HTMLElement>('h1');
    if (heading) heading.tabIndex = -1;
    (trigger || heading)?.focus({ preventScroll: true });
  }, [page]);
  useLayoutEffect(() => {
    if (confirmClear) {
      confirmVisited.current = true;
      confirmCancel.current?.focus();
    } else if (confirmVisited.current) {
      confirmVisited.current = false;
      const trigger = clearTrigger.current;
      (trigger?.disabled ? screen.current?.querySelector<HTMLElement>('h1') : trigger)?.focus({ preventScroll: true });
    }
  }, [confirmClear]);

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
    <div ref={screen} dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="min-h-screen relative bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950">
      {showShop && <div><div className="relative max-w-md mx-auto px-4 pt-6 safe-top"><button ref={shopBack} type="button" onClick={back} aria-label={tr('بازگشت')} className="p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 shadow-sm text-slate-600 dark:text-slate-300"><ChevronLeft className={`w-5 h-5 ${getLanguage() === 'fa' ? 'rotate-180' : ''}`} /></button></div>{shop}</div>}
      <div className="absolute inset-0 pointer-events-none">
        <div className="absolute -top-20 -right-20 w-72 h-72 rounded-full bg-gradient-to-br from-rose-200 to-orange-200 opacity-40 dark:opacity-20 blur-3xl" />
        <div className="absolute -bottom-20 -left-20 w-80 h-80 rounded-full bg-gradient-to-br from-amber-200 to-yellow-200 opacity-40 dark:opacity-20 blur-3xl" />
      </div>

      <div hidden={showShop} className="relative max-w-md mx-auto px-4 pt-6 pb-24 safe-top safe-bottom">
        {/* Header */}
        <header className="grid grid-cols-[auto_1fr] items-center gap-3 mb-4">
          <button
            type="button"
            onClick={back}
            aria-label={tr("بازگشت")}
            className="p-2.5 rounded-2xl bg-white/80 dark:bg-slate-900/80 backdrop-blur shadow-sm text-slate-600 dark:text-slate-300 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-800 transition-all active:scale-95"
          >
            <ChevronLeft className={`w-5 h-5 ${getLanguage() === 'fa' ? 'rotate-180' : ''}`} />
          </button>
          <div className="text-start min-w-0">
            <h1 tabIndex={-1} className="text-xl font-bold text-slate-800 dark:text-slate-100">{tr(manageData ? 'مدیریت داده‌ها' : page === 'reminders' ? 'یادآورها و اعلان‌ها' : page === 'birthdays' ? 'تولدها' : page === 'appearance' ? 'ظاهر و زبان' : page === 'today' ? 'امروز و ابزارک' : page === 'backup' ? 'پشتیبان و بازیابی' : 'تنظیمات')}</h1>
          </div>
        </header>


        {!manageData && page === 'list' && <div className="space-y-3 mb-3" dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'}>{([['reminders', 'یادآورها و اعلان‌ها'], ['appearance', 'ظاهر و زبان'], ['today', 'امروز و ابزارک'], ['backup', 'پشتیبان و بازیابی']] as const).filter(([target]) => target !== 'today' || weatherEnabled || Capacitor.getPlatform() === 'android').map(([target, label]) => <button type="button" key={target} data-settings-opens={target} onClick={() => openPage(target)} className="w-full rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-sm p-[20px] text-start flex items-center justify-between gap-[8px]"><span className="font-semibold min-w-0 [overflow-wrap:anywhere]">{tr(label)}</span><ChevronRight aria-hidden="true" className={`w-[20px] h-[20px] shrink-0 ${getLanguage() === 'fa' ? 'rotate-180' : ''}`} /></button>)}</div>}
        {!manageData && page === 'reminders' && <button type="button" data-settings-opens="birthdays" onClick={() => openPage('birthdays')} className="w-full rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-sm p-5 mb-4 text-start flex justify-between gap-3"><span><span className="block font-semibold">{tr('تولدها')}</span><span className="block text-sm text-slate-500 mt-1">{reminderSummary(birthdayDefaults)}</span></span><ChevronRight aria-hidden="true" className={`w-5 h-5 ${getLanguage() === 'fa' ? 'rotate-180' : ''}`} /></button>}
        {!manageData && page === 'birthdays' && <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 shadow-sm p-5 mb-4" dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'}>
          <h2 className="font-semibold mb-2">{tr('پیش‌فرض یادآوری تولدها')}</h2>
          <p className="text-sm text-slate-500 mb-4">{reminderSummary(birthdayDefaults)}</p>
          <label className="flex items-center gap-2 text-sm mb-4"><input type="checkbox" checked={(defaultsDraft ?? birthdayDefaults).enabled} onChange={event => saveDefaults({ ...(defaultsDraft ?? birthdayDefaults), enabled: event.target.checked })} className="accent-rose-500" />{tr('فعال‌سازی یادآوری')}</label>
          <BirthdayReminderEditor value={defaultsDraft ?? birthdayDefaults} onChange={saveDefaults} />
          {defaultsDraft && <div className="mt-4 space-y-2">
            <p className="text-sm text-rose-600 dark:text-rose-400" role="alert">{getLanguage() === 'fa' ? 'پیش‌فرض یادآوری تولدها ذخیره نشد. دوباره تلاش کنید.' : 'Birthday reminder defaults could not be saved. Try again.'}</p>
            <Button type="button" variant="outline" onClick={() => saveDefaults(defaultsDraft)}>{getLanguage() === 'fa' ? 'تلاش دوباره' : 'Try again'}</Button>
          </div>}
        </section>}
        <div hidden={manageData || page !== 'appearance'}>
        <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5 mb-4" dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} aria-labelledby="themes-title">
          <div className="flex items-center justify-between gap-3"><h2 id="themes-title" className="font-semibold text-slate-800 dark:text-slate-100">{tr('ظاهر برنامه')}</h2><ThemeToggle mode={theme} onToggle={onToggleTheme} className="shrink-0" /></div>
          <p className="text-sm text-slate-600 dark:text-slate-300 mt-1">{tr('همه پوسته‌ها رایگان هستند و بدون اینترنت کار می‌کنند.')}</p>
          <div className="grid grid-cols-2 gap-3 mt-4" role="group" aria-labelledby="themes-title">
            {themes.map(option => <button type="button" key={option.id} onClick={() => onSelectTheme(option.id)} aria-pressed={theme === option.id} className={`rounded-2xl border-2 p-3 text-start transition-colors ${theme === option.id ? 'border-rose-600 dark:border-rose-400' : 'border-slate-200 dark:border-slate-700'}`}>
              <span aria-hidden="true" className="flex gap-1 mb-3">{option.colors.map(color => <span key={color} className="w-6 h-6 rounded-full border border-slate-400/40" style={{ backgroundColor: color }} />)}</span>
              <span className="block text-sm font-semibold text-slate-800 dark:text-slate-100">{tr(option.name)}</span>
              <span className="block text-xs text-slate-600 dark:text-slate-300 mt-1">{tr('رایگان')}{theme === option.id ? ` · ${tr('انتخاب شده')}` : ''}</span>
            </button>)}
          </div>
        </section>

        <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5 mb-4" dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'}>
          <h2 id="app-language" className="font-semibold text-slate-800 dark:text-slate-100 mb-3">{tr("زبان / Language")}</h2>
          <div role="group" aria-labelledby="app-language" className="grid grid-cols-2 gap-2">
            {(['fa', 'en'] as const).map(language => <button key={language} type="button" aria-pressed={getLanguage() === language} onClick={() => setLanguage(language)} className={`min-h-11 rounded-2xl border px-4 text-sm font-semibold transition-colors ${getLanguage() === language ? 'border-rose-500 bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : 'border-slate-200 text-slate-600 dark:border-slate-700 dark:text-slate-300'}`}>{language === 'fa' ? 'فارسی' : 'English'}</button>)}
          </div>
        </section>

        </div><div hidden={manageData || page !== 'today'}>
        {weatherEnabled && <WeatherSettings />}

        <WidgetSettings />

        </div><div hidden={manageData || page !== 'reminders'}>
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
              {tr("مجوز اعلان‌ها فعال است.")}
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

        </div><div hidden={manageData || page !== 'backup'}>
        <DriveBackupSection />
        <BackupSection />
        </div>

        {!manageData ? page === 'list' && <button data-settings-opens="manage" type="button" onClick={() => openPage('manage')} dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="w-full rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5 flex items-center gap-3 text-start">
          <Trash2 aria-hidden="true" className="w-5 h-5 text-rose-500 dark:text-rose-400" />
          <span className="flex-1 font-semibold text-slate-800 dark:text-slate-100">{tr('مدیریت داده‌ها')}</span>
          <ChevronRight aria-hidden="true" className={`w-5 h-5 text-slate-400 ${getLanguage() === 'fa' ? 'rotate-180' : ''}`} />
        </button> : <section dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5">
          <button type="button" data-settings-opens="shop" onClick={() => openPage('shop')} className="w-full rounded-2xl border border-slate-200 dark:border-slate-700 p-4 mb-5 text-start flex items-center justify-between gap-3"><span className="font-semibold">{tr('فروشگاه')}</span><ChevronRight aria-hidden="true" className={`w-5 h-5 ${getLanguage() === 'fa' ? 'rotate-180' : ''}`} /></button>
          <h2 className="font-semibold text-slate-800 dark:text-slate-100 mb-1">{tr("تولدهای ذخیره‌شده")}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">
            {getLanguage() === 'fa' ? `${digits(birthdayCount)} تولد ذخیره شده` : `${digits(birthdayCount)} saved ${birthdayCount === 1 ? 'birthday' : 'birthdays'}`}
          </p>
          {birthdayCount === 0 && <p className="text-xs text-slate-500 dark:text-slate-400 mb-4">{tr('هنوز تولدی ذخیره نشده است.')}</p>}
          {!confirmClear ? (
            <Button
              ref={clearTrigger}
              onClick={() => setConfirmClear(true)}
              disabled={birthdayCount === 0}
              variant="outline"
              className="w-full h-11 rounded-2xl border-rose-200 dark:border-rose-500/40 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15 disabled:opacity-40"
            >
              <Trash2 className="w-4 h-4 ml-2" />
              {tr("حذف همه تولدها")}
            </Button>
          ) : (
            <div role="group" aria-labelledby="clear-birthdays-warning">
              <p id="clear-birthdays-warning" className="text-sm text-slate-700 dark:text-slate-200 mb-3">{tr('همه تولدهای ذخیره‌شده و یادآورهای زمان‌بندی‌شده آن‌ها حذف می‌شوند. سایر داده‌ها و یادآورها باقی می‌مانند.')}</p>
              <div className="flex gap-2">
              <Button
                onClick={() => {
                  if (onClearAll()) cancelClear();
                  else setClearFailed(true);
                }}
                className="flex-1 h-11 rounded-2xl bg-rose-500 hover:bg-rose-600 text-white"
              >
                {tr("حذف همه تولدها")}
              </Button>
              <Button
                ref={confirmCancel}
                onClick={cancelClear}
                variant="outline"
                className="flex-1 h-11 rounded-2xl"
              >
                {tr("انصراف")}
              </Button>
              </div>
              {clearFailed && <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-400">{getLanguage() === 'fa' ? 'تولدها حذف نشدند. دوباره تلاش کنید.' : 'Birthdays could not be deleted. Try again.'}</p>}
            </div>
          )}
        </section>}

        {!manageData && page === 'list' && <p className="text-center text-xs text-slate-500 dark:text-slate-400 mt-6">{getLanguage() === 'fa' ? 'نسخه' : 'Version'} <bdi dir="ltr">{digits(version)}</bdi></p>}
      </div>
    </div>
  );
}
