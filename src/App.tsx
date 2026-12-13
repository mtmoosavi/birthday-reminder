import { hasPendingReminderRestore } from '@/lib/backupStorage';
import { resumeReminderRestore } from '@/lib/backup';
import { loadBirthdays, migrateBirthdayReminders, updateStoredBirthdays } from '@/lib/birthdayStorage';
import { syncAllReminders } from '@/lib/reminderSync';
import { tr, digits, getLanguage, partialReminderRestore } from '@/lib/language';
import { isDialogBackdropClick } from '@/lib/dialog';
import { useState, useEffect, useMemo, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import { App as NativeApp } from "@capacitor/app";
import { Bell, Pencil, Trash2, Sparkles, Gift, Star, Music, PartyPopper, ChevronDown, X, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent } from "@/components/ui/card";
import { SettingsScreen, type SettingsPage } from "@/components/SettingsScreen";
import { BirthdayReminderEditor, reminderSummary } from "@/components/BirthdayReminderEditor";
import { cn } from "@/lib/utils";
import { toJalali, getDaysUntil, getMonthName, daysInJalaliMonth, isValidJalaliDate, formatJalaliDate } from "@/lib/jalali";
import { themeMode, type ThemeId } from "@/lib/theme";
import {
  loadSettings,
  saveSettings,
  formatTime,
  type ReminderSettings,
} from "@/lib/settings";
import {
  isNative,
  ensureNotificationPermission,
  checkNotificationPermission,
  ensureExactAlarmPermission,
  birthdayReminderTimes,
  effectiveBirthdayReminder,
  type Birthday,
} from "@/lib/notifications";

const MONTHS = [
  "فروردین", "اردیبهشت", "خرداد", "تیر", "مرداد", "شهریور",
  "مهر", "آبان", "آذر", "دی", "بهمن", "اسفند",
];

const CONFETTI_COLORS = ["#f43f5e", "#fb7185", "#f97316", "#fbbf24", "#34d399", "#60a5fa"];

type PickerType = "year" | "month" | "day" | null;
type BirthdayReminderChange = Pick<Birthday, 'reminderMode' | 'reminder'>;

type BirthdayEditorRequest = { key: number; id?: string; onExit: () => void };

export default function App({ theme, setTheme, showSettings, setShowSettings, settingsContainer, settingsStart, shop, remindersHeader, remindersFooter, showBirthdays, editorRequest, editorContainer, onEditBirthday }: {
  theme: ThemeId;
  setTheme: (theme: ThemeId) => void;
  showSettings: boolean;
  setShowSettings: (show: boolean, opener?: HTMLElement, initial?: SettingsPage) => void;
  settingsContainer: HTMLElement | null;
  settingsStart: SettingsPage;
  shop: React.ReactNode;
  remindersHeader: React.ReactNode;
  remindersFooter: React.ReactNode;
  showBirthdays: boolean;
  editorRequest?: BirthdayEditorRequest;
  editorContainer: HTMLElement | null;
  onEditBirthday: (id: string, trigger: HTMLElement) => void;
}) {
  const [settings, setSettings] = useState<ReminderSettings>(() => loadSettings());
  const [birthdays, setBirthdays] = useState<Birthday[]>(() => loadBirthdays(settings));
  const [name, setName] = useState("");
  const [year, setYear] = useState("");
  const [month, setMonth] = useState("");
  const [day, setDay] = useState("");
  const [note, setNote] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [dateError, setDateError] = useState(false);
  const [formSaveFailed, setFormSaveFailed] = useState(false);
  const deleteDialogRef = useRef<HTMLDialogElement>(null);
  const [pendingDelete, setPendingDelete] = useState<Birthday | null>(null);
  const [deleteFailed, setDeleteFailed] = useState(false);
  const [confetti, setConfetti] = useState<{ id: number; x: number; color: string; delay: number }[]>([]);
  const [activePicker, setActivePicker] = useState<PickerType>(null);
  const [permission, setPermission] = useState<string>("prompt");
  const [resumeCount, setResumeCount] = useState(0);
  const language = getLanguage();
  const [reminderSyncFailure, setReminderSyncFailure] = useState<'restore' | 'birthdays' | null>(null);
  const [reminderId, setReminderId] = useState<string | null>(null);
  const [unsavedReminder, setUnsavedReminder] = useState<BirthdayReminderChange | null>(null);
  const now = new Date();
  const today = toJalali(now);
  const draftDate = { year: Number(year), month: Number(month), day: Number(day) };
  const validDraft = isValidJalaliDate(draftDate);

  useEffect(() => {
    try {
      migrateBirthdayReminders(settings);
    } catch {
      // The current schedules stay effective. A future save will retry the migration.
    }
  }, [settings]);

  useEffect(() => {
    const dialog = deleteDialogRef.current;
    if (!pendingDelete || !dialog || showSettings) return;
    dialog.showModal();
    return () => { dialog.close(); };
  }, [pendingDelete, showSettings]);

  // Keep notification permissions and scheduled reminders in sync.
  useEffect(() => {
    if (!isNative) {
      setPermission("unsupported");
      return;
    }
    let active = true;
    const refresh = async () => {
      const current = await checkNotificationPermission();
      if (active) setPermission(current);
    };
    void refresh();
    const listener = NativeApp.addListener("appStateChange", ({ isActive }) => {
      if (isActive && active) void refresh().then(() => { if (active) setResumeCount(value => value + 1); });
    });
    return () => {
      active = false;
      void listener.then(handle => handle.remove()).catch(() => {});
    };
  }, []);

  useEffect(() => {
    if (!isNative) return;
    let active = true;
    const sync = async (): Promise<typeof reminderSyncFailure> => {
      if (hasPendingReminderRestore()) return await resumeReminderRestore() ? null : 'restore';
      const { birthday: result } = await syncAllReminders();
      return result.status === 'failed' || result.status === 'capacity' ? 'birthdays' : null;
    };
    void sync().then(
      failure => { if (active) setReminderSyncFailure(failure); },
      () => { if (active) setReminderSyncFailure('birthdays'); },
    );
    return () => {
      active = false;
    };
  }, [birthdays, settings, resumeCount, language]);

  const requestPermission = useCallback(async () => {
    const result = await ensureNotificationPermission();
    if (result === "granted") {
      await ensureExactAlarmPermission();
    }
    setPermission(result);
    setResumeCount(value => value + 1);
  }, []);

  const commitBirthdays = (update: (current: Birthday[]) => Birthday[] | null) => {
    const next = updateStoredBirthdays(settings, update);
    if (!next) return false;
    setBirthdays(next);
    return true;
  };

  const clearAllBirthdays = () => {
    if (!commitBirthdays(() => [])) return false;
    if (editingId !== null) setShowForm(false);
    setPendingDelete(null);
    closeBirthdayReminder();
    return true;
  };

  const changeBirthdayDefaults = (next: ReminderSettings) => {
    if (!saveSettings(next)) return false;
    setSettings(next);
    return true;
  };

  const sortedBirthdays = useMemo(() => {
    const date = { year: today.year, month: today.month, day: today.day };
    return birthdays.map(birthday => ({ birthday, days: getDaysUntil(birthday, date) }))
      .sort((first, second) => (first.days ?? Infinity) - (second.days ?? Infinity));
  }, [birthdays, today.year, today.month, today.day]);
  const upcomingThisWeek = sortedBirthdays.filter((entry): entry is { birthday: Birthday; days: number } => entry.days !== null && entry.days <= 7);
  const todayBirthdays = upcomingThisWeek.filter(({ days }) => days === 0);

  const openBirthdayForm = (birthday?: Birthday) => {
    setName(birthday?.name ?? "");
    setYear(birthday ? String(birthday.year) : "");
    setMonth(birthday ? String(birthday.month) : "");
    setDay(birthday && isValidJalaliDate(birthday) ? String(birthday.day) : "");
    setNote(birthday?.note ?? "");
    setDateError(!!birthday && !isValidJalaliDate(birthday));
    setFormSaveFailed(false);
    setEditingId(birthday?.id ?? null);
    setShowForm(true);
  };

  useEffect(() => {
    if (!editorRequest) { setShowForm(false); setActivePicker(null); setReminderId(null); return; }
    const birthday = editorRequest.id ? loadBirthdays(loadSettings()).find(item => item.id === editorRequest.id) : undefined;
    if (!editorRequest.id || birthday) openBirthdayForm(birthday);
  }, [editorRequest?.key]);
  const closeBirthdayForm = () => { setShowForm(false); setActivePicker(null); editorRequest?.onExit(); };

  const saveBirthday = () => {
    if (!name.trim() || !validDraft) return;
    const fields = { ...draftDate, name: name.trim(), note: note.trim() || undefined };
    if (editingId !== null) {
      const saved = updateBirthday(editingId, birthday => ({
        ...birthday,
        ...fields,
        note: note === (birthday.note ?? "") ? birthday.note : fields.note,
      }));
      if (saved) closeBirthdayForm();
      setFormSaveFailed(!saved);
      return;
    }
    const birthday: Birthday = {
      ...fields,
      id: crypto.randomUUID?.() ?? Date.now().toString(),
      reminderMode: 'default',
    };
    if (!commitBirthdays(current => [...current, birthday])) {
      setFormSaveFailed(true);
      return;
    }
    closeBirthdayForm();
    setFormSaveFailed(false);

    // Trigger confetti
    const pieces = Array.from({ length: 12 }, (_, i) => ({
      id: Date.now() + i,
      x: Math.random() * 100,
      color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
      delay: Math.random() * 0.5,
    }));
    setConfetti(pieces);
    setTimeout(() => setConfetti([]), 3000);
  };

  const removeBirthday = () => {
    if (!pendingDelete) return;
    if (!commitBirthdays(current => current.filter(item => item.id !== pendingDelete.id))) {
      setDeleteFailed(true);
      return;
    }
    if (editingId === pendingDelete.id) setShowForm(false);
    setPendingDelete(null);
  };

  const updateBirthday = (id: string, update: (birthday: Birthday) => Birthday) => commitBirthdays(current => {
    const index = current.findIndex(birthday => birthday.id === id);
    if (index === -1) return null;
    current[index] = update(current[index]);
    return current;
  });

  const closeBirthdayReminder = () => {
    setReminderId(null);
    setUnsavedReminder(null);
  };

  const saveBirthdayReminder = (birthday: Birthday, change: BirthdayReminderChange) => {
    if (!updateBirthday(birthday.id, current => ({ ...current, ...change }))) {
      setUnsavedReminder(change);
      return;
    }
    setUnsavedReminder(null);
    if (isNative && birthday.reminderMode !== change.reminderMode && change.reminderMode !== 'off') {
      void requestPermission();
    }
  };

  const getStatus = (days: number | null) => {
    if (days === 0) return "today";
    if (days === 1) return "tomorrow";
    if (days !== null && days <= 7) return "week";
    return "later";
  };

  const getPickerItems = () => {
    if (activePicker === "year") {
      const years = Array.from({ length: 100 }, (_, index) => today.year - index);
      if (draftDate.year > 0 && draftDate.year <= 9999 && !years.includes(draftDate.year)) years.push(draftDate.year);
      return years.map(value => ({ value: String(value), label: String(value) }));
    }
    if (activePicker === "month") {
      return MONTHS.map((_, i) => ({ value: (i + 1).toString(), label: getMonthName(i + 1) }));
    }
    if (activePicker === "day") {
      return Array.from({ length: daysInJalaliMonth(draftDate.year, draftDate.month) }, (_, index) => ({ value: String(index + 1), label: String(index + 1) }));
    }
    return [];
  };

  const handlePickerSelect = (value: string) => {
    if (activePicker === "year") setYear(value);
    if (activePicker === "month") setMonth(value);
    if (activePicker === "day") {
      setDay(value);
      setDateError(false);
    } else if (activePicker && day && !isValidJalaliDate({ ...draftDate, [activePicker]: Number(value) })) {
      setDay("");
      setDateError(true);
    }
    setActivePicker(null);
  };

  const getPickerDisplay = () => {
    if (activePicker === "year") return year ? digits(year) : tr('انتخاب سال');
    if (activePicker === "month") return month ? getMonthName(parseInt(month)) : tr('انتخاب ماه');
    if (activePicker === "day") return day ? digits(day) : tr('انتخاب روز');
    return "";
  };

  return (
    <>
      {showSettings && settingsContainer && createPortal(
        <SettingsScreen
          permission={permission}
          onRequestPermission={requestPermission}
          canShowBanner={isNative}
          birthdayCount={birthdays.length}
          onClearAll={clearAllBirthdays}
          onBack={() => setShowSettings(false)}
          theme={theme}
          onToggleTheme={() => setTheme(themeMode(theme) === "dark" ? "light" : "dark")}
          onSelectTheme={setTheme}
          birthdayDefaults={settings}
          onBirthdayDefaultsChange={changeBirthdayDefaults}
          initialPage={settingsStart}
          shop={shop}
        />,
        settingsContainer,
      )}
    <div className="min-h-screen relative overflow-hidden" dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'}>

      {/* Confetti animation */}
      {confetti.length > 0 && (
        <div className="fixed inset-0 pointer-events-none z-50">
          {confetti.map((piece) => (
            <div
              key={piece.id}
              className="absolute w-3 h-3 rounded-sm animate-confetti"
              style={{
                left: `${piece.x}%`,
                top: "-20px",
                backgroundColor: piece.color,
                animationDelay: `${piece.delay}s`,
              }}
            />
          ))}
        </div>
      )}

      <div className="relative max-w-md mx-auto px-4 app-page-top pb-24">
        {remindersHeader}
        <section hidden={!showBirthdays} className="space-y-3" aria-label={tr('تولدها')}>

        {/* Today's birthdays celebration */}
        {todayBirthdays.length > 0 && (
          <div className="mb-6 p-5 rounded-3xl bg-gradient-to-l from-rose-500 via-pink-500 to-orange-500 text-white shadow-xl shadow-rose-200 relative overflow-hidden">
            <div className="absolute inset-0 opacity-20">
              <div className="absolute top-2 right-4 text-white animate-twinkle">
                <Star className="w-4 h-4 fill-current" />
              </div>
              <div className="absolute bottom-3 left-6 text-white animate-twinkle-delayed">
                <Star className="w-3 h-3 fill-current" />
              </div>
              <div className="absolute top-1/2 left-1/3 text-white animate-twinkle-slow">
                <Star className="w-5 h-5 fill-current" />
              </div>
            </div>
            <div className="relative flex items-center gap-3">
              <div className="p-3 rounded-2xl bg-white/20 backdrop-blur">
                <PartyPopper className="w-6 h-6" />
              </div>
              <div>
                <h2 className="font-bold text-lg mb-0.5">{tr("تولد امروز!")}</h2>
                {todayBirthdays.map(({ birthday: b }) => (
                  <p key={b.id} className="text-sm text-white/90">
                    {b.name} — {digits(today.year - b.year)} {tr('ساله شد!')}
                  </p>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Upcoming this week banner */}
        {upcomingThisWeek.length > 0 && todayBirthdays.length === 0 && (
          <div className="mb-6 p-4 rounded-3xl bg-gradient-to-l from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-200 relative overflow-hidden">
            <div className="absolute inset-0 opacity-10">
              <div className="absolute top-3 right-8 text-white animate-twinkle">
                <Star className="w-4 h-4 fill-current" />
              </div>
              <div className="absolute bottom-2 left-10 text-white animate-twinkle-delayed">
                <Star className="w-3 h-3 fill-current" />
              </div>
            </div>
            <div className="relative">
              <div className="flex items-center gap-2 mb-2">
                <Sparkles className="w-5 h-5" />
                <h2 className="font-semibold">{tr("این هفته در پیش است")}</h2>
              </div>
              <div className="space-y-1.5">
                {upcomingThisWeek.map(({ birthday: b, days }) => {
                  return (
                    <div key={b.id} className="flex items-center justify-between text-sm">
                      <span className="font-medium flex items-center gap-1.5">
                        <Heart className="w-3.5 h-3.5 fill-current" />
                        {b.name}
                      </span>
                      <span className="text-white/90">
                        {days === 0 ? tr("امروز!") : days === 1 ? tr("فردا") : `${digits(days)} ${tr('روز دیگر')}`}
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {/* Add button */}
        {showForm && editorRequest && editorContainer && createPortal(
          <Card data-no-swipe className="mb-6 scroll-mt-4 rounded-3xl border-0 shadow-xl shadow-rose-100 dark:shadow-none bg-white/95 dark:bg-slate-900/95 backdrop-blur">
            <CardContent className="p-6 space-y-4">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold text-slate-800 dark:text-slate-100 text-lg">{tr(editingId === null ? "تولد جدید" : "ویرایش تولد")}</h3>
                <button data-app-back
                  onClick={closeBirthdayForm}
                  className="text-slate-600 dark:text-slate-300 hover:text-slate-800 dark:hover:text-white text-sm transition-colors"
                >
                  {tr("انصراف")}
                </button>
              </div>

              <div className="space-y-2">
                <Label htmlFor="name" className="text-sm text-slate-600 dark:text-slate-300">{tr("نام")}</Label>
                <div className="relative">
                  <Input
                    id="name"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={tr("مثلاً: هما ابوالقاسمی")}
                    className="rounded-2xl border-slate-200 dark:border-slate-700 focus:border-rose-400 focus:ring-rose-400 pr-10"
                  />
                  <Gift className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-rose-300 dark:text-rose-400/70" />
                </div>
              </div>

              <div className="space-y-2">
                <Label className="text-sm text-slate-600 dark:text-slate-300">{tr("تاریخ تولد (شمسی)")}</Label>
                <div className="grid grid-cols-3 gap-2">
                  {/* Year Picker */}
                  <button
                    onClick={() => setActivePicker("year")}
                    className={cn(
                      "p-2.5 border rounded-2xl text-sm transition-all hover:border-rose-300 dark:hover:border-rose-500/50 active:scale-95 flex items-center justify-between gap-1",
                      year ? "border-rose-300 dark:border-rose-500/50 bg-rose-50 dark:bg-rose-500/15 text-slate-800 dark:text-slate-100" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-500"
                    )}
                  >
                    <span className="truncate">{year ? digits(year) : tr('سال')}</span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </button>

                  {/* Month Picker */}
                  <button
                    onClick={() => setActivePicker("month")}
                    className={cn(
                      "p-2.5 border rounded-2xl text-sm transition-all hover:border-rose-300 dark:hover:border-rose-500/50 active:scale-95 flex items-center justify-between gap-1",
                      month ? "border-rose-300 dark:border-rose-500/50 bg-rose-50 dark:bg-rose-500/15 text-slate-800 dark:text-slate-100" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-500"
                    )}
                  >
                    <span className="truncate">{month ? getMonthName(parseInt(month)) : tr('ماه')}</span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </button>

                  {/* Day Picker */}
                  <button
                    onClick={() => setActivePicker("day")}
                    disabled={!daysInJalaliMonth(draftDate.year, draftDate.month)}
                    className={cn(
                      "p-2.5 border rounded-2xl text-sm transition-all hover:border-rose-300 dark:hover:border-rose-500/50 active:scale-95 flex items-center justify-between gap-1 disabled:opacity-50",
                      day ? "border-rose-300 dark:border-rose-500/50 bg-rose-50 dark:bg-rose-500/15 text-slate-800 dark:text-slate-100" : "border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-400 dark:text-slate-500"
                    )}
                  >
                    <span className="truncate">{day ? digits(day) : tr('روز')}</span>
                    <ChevronDown className="w-3.5 h-3.5 shrink-0" />
                  </button>
                </div>
                {dateError && <p role="status" className="text-xs text-rose-600 dark:text-rose-400">{tr("این تاریخ معتبر نیست. روز معتبر را انتخاب کنید.")}</p>}
                {validDraft && draftDate.month === 12 && draftDate.day === 30 && <p className="text-xs text-slate-600 dark:text-slate-300">{tr("در سال‌های غیرکبیسه، تولد و یادآورها بر اساس ۲۹ اسفند هستند.")}</p>}
              </div>

              <div className="space-y-2">
                <Label htmlFor="note" className="text-sm text-slate-600 dark:text-slate-300">{tr("یادداشت (اختیاری)")}</Label>
                <div className="relative">
                  <Input
                    id="note"
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder={tr("مثلاً: کیک شکلاتی دوست دارد")}
                    className="rounded-2xl border-slate-200 dark:border-slate-700 focus:border-rose-400 focus:ring-rose-400 pr-10"
                  />
                  <Music className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-amber-300" />
                </div>
              </div>

              {formSaveFailed && <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
                {language === 'fa' ? 'تولد ذخیره نشد. دوباره تلاش کنید.' : 'Could not save the birthday. Try again.'}
              </p>}
              {editingId && <button type="button" onClick={() => setReminderId(editingId)} className="min-h-11 text-sm text-rose-700 dark:text-rose-300">{tr('تنظیم یادآوری')}</button>}
              <Button
                onClick={saveBirthday}
                disabled={!name.trim() || !validDraft}
                className="w-full rounded-2xl bg-gradient-to-l from-rose-500 to-orange-500 hover:from-rose-600 hover:to-orange-600 text-white transition-all hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:hover:scale-100"
              >
                <Sparkles className="w-4 h-4 ml-2" />
                {tr(editingId === null ? "ذخیره تولد" : "ذخیره تغییرات")}
              </Button>
            </CardContent>
          </Card>, editorContainer
        )}

        {/* Birthday list */}
        {reminderSyncFailure && <p role="status" className="mb-4 text-sm text-rose-600 dark:text-rose-400">
          {tr(reminderSyncFailure === 'restore'
            ? partialReminderRestore
            : 'به‌روزرسانی اعلان‌های تولد انجام نشد. تنظیمات اعلان را بررسی کنید.')}
        </p>}
        <button type="button" onClick={event => setShowSettings(true, event.currentTarget, 'birthdays')} className="mb-4 text-sm font-semibold text-rose-600 dark:text-rose-400">{tr('پیش‌فرض یادآوری تولدها')}</button>
        {sortedBirthdays.length === 0 ? (
          <div className="text-center py-16">
            <div className="relative inline-flex p-6 rounded-3xl bg-white/60 dark:bg-slate-900/60 backdrop-blur mb-4 shadow-lg shadow-rose-100">
              <Gift className="w-12 h-12 text-rose-300 dark:text-rose-400/70" />
              <div className="absolute -top-2 -right-2 text-amber-300 animate-twinkle">
                <Star className="w-4 h-4 fill-current" />
              </div>
            </div>
            <h3 className="font-semibold text-slate-700 dark:text-slate-200 mb-1 text-lg">{tr("هنوز تولدی ثبت نشده")}</h3>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {tr("اولین تولد را اضافه کنید و جشن بگیرید!")}
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {sortedBirthdays.map(({ birthday: b, days }) => {
              const status = getStatus(days);
              return (
                <Card
                  key={b.id}
                  className={cn(
                    "rounded-3xl border-0 shadow-sm transition-all hover:shadow-md hover:scale-[1.01]",
                    status === "today" && "bg-gradient-to-l from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-200",
                    (status === "week" || status === "tomorrow") && "bg-white/90 dark:bg-slate-900/90 border-r-4 border-r-orange-400 backdrop-blur",
                    status === "later" && "bg-white/70 dark:bg-slate-900/70 backdrop-blur"
                  )}
                >
                  <CardContent className="p-4">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex min-w-0 items-center gap-3">
                        <div className={cn(
                          "w-10 h-10 shrink-0 rounded-2xl flex items-center justify-center font-bold text-lg shadow-sm",
                          status === "today" ? "bg-white/20 text-white" : "bg-gradient-to-br from-rose-100 to-orange-100 text-rose-500 dark:from-rose-500/25 dark:to-orange-500/25 dark:text-rose-400"
                        )}>
                          {b.name.charAt(0)}
                        </div>
                        <div className="min-w-0 break-words">
                          <h3 className={cn(
                            "font-semibold",
                            status === "today" ? "text-white" : "text-slate-800 dark:text-slate-100"
                          )}>
                            {b.name}
                          </h3>
                          <p className={cn(
                            "text-xs",
                            status === "today" ? "text-white/80" : "text-slate-500 dark:text-slate-400"
                          )}>
                            {digits(b.day)} {getMonthName(b.month)} {digits(b.year)}
                            {b.note && ` • ${b.note}`}
                          </p>
                          <p className={cn('text-xs mt-1', status === 'today' ? 'text-white/80' : 'text-slate-500 dark:text-slate-400')}>{reminderSummary(effectiveBirthdayReminder(b, settings))}</p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center">
                        <div className="text-left">
                          <div className={cn(
                            "text-sm font-semibold",
                            status === "today" ? "text-white" : "text-slate-700 dark:text-slate-200"
                          )}>
                            {days === null ? tr("تاریخ نامعتبر") : status === "today" ? tr("امروز!") : status === "tomorrow" ? tr("فردا") : `${digits(days)} ${language === 'fa' ? 'روز' : 'days'}`}
                          </div>
                          {status === "week" && (
                            <div className="text-[10px] text-orange-500 dark:text-orange-400 font-medium">{tr("این هفته")}</div>
                          )}
                        </div>
                        <button type="button" aria-label={`${tr("تنظیم یادآوری")}: ${b.name}`} onClick={() => setReminderId(b.id)} className={cn("p-2 rounded-xl", status === "today" ? "text-white" : "text-rose-500")}><Bell className="w-4 h-4" /></button>
                        <button type="button" aria-label={`${tr("ویرایش تولد")}: ${b.name}`} onClick={event => onEditBirthday(b.id, event.currentTarget)} className={cn("p-2 rounded-xl", status === "today" ? "text-white" : "text-slate-500 dark:text-slate-300")}><Pencil className="w-4 h-4" /></button>
                        <button
                          type="button"
                          aria-label={`${tr("حذف تولد")}: ${b.name}`}
                          onClick={() => { setDeleteFailed(false); setPendingDelete(b); }}
                          className={cn(
                            "p-2 rounded-xl transition-all hover:scale-110 active:scale-95",
                            status === "today" ? "text-white/70 hover:text-white hover:bg-white/10" : "text-slate-300 dark:text-slate-600 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-500/15"
                          )}
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}

        </section>
        {remindersFooter}
      </div>

      <dialog
        ref={deleteDialogRef}
        data-no-swipe
        aria-labelledby="delete-birthday-title"
        aria-describedby="delete-birthday-name"
        onClick={event => { if (isDialogBackdropClick(event)) setPendingDelete(null); }}
        onCancel={event => { event.preventDefault(); setPendingDelete(null); }}
        className="m-auto w-[calc(100%_-_2rem)] max-w-sm rounded-3xl bg-white p-6 text-slate-800 shadow-xl backdrop:bg-black/40 dark:bg-slate-900 dark:text-slate-100"
      >
        <h2 id="delete-birthday-title" className="text-lg font-semibold">{tr("این تولد و یادآورهای آن حذف شود؟")}</h2>
        <p id="delete-birthday-name" className="mt-2 break-words text-sm text-slate-600 dark:text-slate-300"><bdi>{pendingDelete?.name}</bdi></p>
        {deleteFailed && <p role="alert" className="mt-2 text-sm text-rose-600 dark:text-rose-400">
          {language === 'fa' ? 'تولد حذف نشد. دوباره تلاش کنید.' : 'Could not delete the birthday. Try again.'}
        </p>}
        <div className="mt-5 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={() => setPendingDelete(null)}>{tr("انصراف")}</Button>
          <Button type="button" variant="destructive" onClick={removeBirthday}>{tr("حذف تولد")}</Button>
        </div>
      </dialog>

      {reminderId && (() => {
        const birthday = birthdays.find(item => item.id === reminderId);
        if (!birthday) return null;
        const draft = unsavedReminder ? { ...birthday, ...unsavedReminder } : birthday;
        const reminder = effectiveBirthdayReminder(draft, settings);
        const next = unsavedReminder ? undefined : birthdayReminderTimes(birthday, reminder, now)[0];
        const nextDate = next && toJalali(next.when);
        const reminderSheet = <div data-no-swipe className="fixed inset-0 z-50 flex items-end justify-center bg-black/40" onClick={closeBirthdayReminder}><section role="dialog" aria-modal="true" aria-label={`${tr("یادآوری تولد")}: ${birthday.name}`} onClick={event => event.stopPropagation()} className="w-full max-w-md max-h-[85dvh] overflow-y-auto rounded-t-3xl bg-white dark:bg-slate-900 p-6 space-y-4 shadow-xl">
          <div className="flex justify-between items-center"><h2 className="font-bold text-lg">{tr("یادآوری تولد ")}{birthday.name}</h2><button type="button" data-app-back aria-label={tr("بستن")} onClick={closeBirthdayReminder}><X className="w-5 h-5" /></button></div>
          <fieldset className="space-y-2">
            <legend className="text-sm font-semibold mb-2">{tr('یادآوری')}</legend>
            {([['default', 'استفاده از پیش‌فرض تولدها'], ['custom', 'دلخواه'], ['off', 'خاموش']] as const).map(([mode, label]) => (
              <label key={mode} className="flex items-center gap-2 text-sm">
                <input type="radio" name="birthday-reminder-mode" checked={draft.reminderMode === mode} onChange={() => saveBirthdayReminder(birthday, {
                  reminderMode: mode,
                  reminder: mode === 'custom' ? { ...(draft.reminder ?? settings), enabled: true } : draft.reminder,
                })} className="accent-rose-500" />
                {tr(label)}
              </label>
            ))}
          </fieldset>
          <p className="text-sm text-slate-600 dark:text-slate-300">{reminderSummary(reminder)}</p>
          {draft.reminderMode === 'custom' && <BirthdayReminderEditor value={reminder} onChange={next => saveBirthdayReminder(birthday, { reminderMode: 'custom', reminder: next })} />}
          {unsavedReminder && <div className="space-y-2">
            <p role="alert" className="text-sm text-rose-600 dark:text-rose-400">
              {language === 'fa' ? 'یادآوری ذخیره نشد. دوباره تلاش کنید.' : 'Could not save the reminder. Try again.'}
            </p>
            <Button type="button" variant="outline" onClick={() => saveBirthdayReminder(birthday, unsavedReminder)}>{tr('ذخیره تغییرات')}</Button>
          </div>}
          {next && nextDate && <p className="text-sm text-slate-600 dark:text-slate-300">{tr("زمان یادآوری بعدی")}: {formatJalaliDate(nextDate.year, nextDate.month, nextDate.day)} · <bdi>{digits(formatTime(next.when.getHours(), next.when.getMinutes()))}</bdi></p>}
          {isNative && reminder.enabled && permission !== "granted" && <button type="button" onClick={() => void requestPermission()} className="text-sm text-rose-600 dark:text-rose-400">{tr("اجازه اعلان داده نشده")}</button>}
          {!isNative && <p className="text-xs text-slate-500">{tr("اعلان‌ها در نسخه نصب‌شده گوشی فعال می‌شوند.")}</p>}
          {!unsavedReminder && <button type="button" onClick={closeBirthdayReminder} className="w-full rounded-2xl bg-gradient-to-l from-rose-500 to-orange-500 py-3 text-white font-semibold">{tr("انجام شد")}</button>}
        </section></div>;
        return editorContainer ? createPortal(reminderSheet, editorContainer) : reminderSheet;
      })()}

      {/* Mobile Bottom Sheet Picker */}
      {activePicker && editorContainer && createPortal(
        <div data-no-swipe className="fixed inset-0 z-50 flex items-end justify-center">
          {/* Backdrop */}
          <div
            className="absolute inset-0 bg-black/40 backdrop-blur-sm animate-fade-in"
            onClick={() => setActivePicker(null)}
          />

          {/* Bottom Sheet */}
          <div role="dialog" aria-modal="true" aria-labelledby="birthday-picker-title" className="relative w-full max-w-md bg-white dark:bg-slate-900 rounded-t-3xl shadow-2xl animate-slide-up overflow-hidden">
            {/* Drag handle */}
            <div className="pt-3 pb-1 flex justify-center">
              <div className="w-12 h-1.5 rounded-full bg-slate-200 dark:bg-slate-700" />
            </div>

            {/* Header */}
            <div className="px-6 py-3 flex items-center justify-between border-b border-slate-100 dark:border-slate-800">
              <h3 id="birthday-picker-title" className="font-semibold text-slate-800 dark:text-slate-100">
                {activePicker === "year" && tr('انتخاب سال')}
                {activePicker === "month" && tr('انتخاب ماه')}
                {activePicker === "day" && tr('انتخاب روز')}
              </h3>
              <button
                data-app-back
                aria-label={tr("بستن")}
                onClick={() => setActivePicker(null)}
                className="p-2 rounded-xl text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:hover:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-all"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Selected value display */}
            <div className="px-6 py-2 text-center">
              <span className="text-2xl font-bold text-rose-500 dark:text-rose-400">{getPickerDisplay()}</span>
            </div>

            {/* Scrollable list */}
            <div className="max-h-72 overflow-y-auto px-4 pb-6">
              <div className="grid grid-cols-3 gap-2">
                {getPickerItems().map((item) => (
                  <button
                    key={item.value}
                    onClick={() => handlePickerSelect(item.value)}
                    className={cn(
                      "p-3 rounded-2xl text-sm font-medium transition-all hover:scale-105 active:scale-95",
                      (activePicker === "year" && year === item.value) ||
                      (activePicker === "month" && month === item.value) ||
                      (activePicker === "day" && day === item.value)
                        ? "bg-gradient-to-l from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-200"
                        : "bg-slate-50 dark:bg-slate-800/60 text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-rose-500/15 hover:text-rose-600 dark:hover:text-rose-400"
                    )}
                  >
                    {/^\d+$/.test(item.label) ? digits(item.label) : tr(item.label)}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>, editorContainer
      )}

      <style>{`
        @keyframes float {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-20px) rotate(5deg); }
        }
        @keyframes float-delayed {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-15px) rotate(-5deg); }
        }
        @keyframes float-slow {
          0%, 100% { transform: translateY(0) rotate(0deg); }
          50% { transform: translateY(-25px) rotate(10deg); }
        }
        @keyframes twinkle {
          0%, 100% { opacity: 0.3; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1.2); }
        }
        @keyframes twinkle-delayed {
          0%, 100% { opacity: 0.3; transform: scale(0.8); }
          50% { opacity: 1; transform: scale(1.2); }
        }
        @keyframes twinkle-slow {
          0%, 100% { opacity: 0.2; transform: scale(0.7); }
          50% { opacity: 0.8; transform: scale(1.3); }
        }
        @keyframes ring {
          0%, 100% { transform: rotate(0deg); }
          10% { transform: rotate(15deg); }
          20% { transform: rotate(-15deg); }
          30% { transform: rotate(10deg); }
          40% { transform: rotate(-10deg); }
          50% { transform: rotate(0deg); }
        }
        @keyframes confetti-fall {
          0% { transform: translateY(0) rotate(0deg); opacity: 1; }
          100% { transform: translateY(100vh) rotate(720deg); opacity: 0; }
        }
        @keyframes slide-up {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        @keyframes fade-in {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        .animate-float { animation: float 6s ease-in-out infinite; }
        .animate-float-delayed { animation: float-delayed 7s ease-in-out infinite; }
        .animate-float-slow { animation: float-slow 8s ease-in-out infinite; }
        .animate-twinkle { animation: twinkle 3s ease-in-out infinite; }
        .animate-twinkle-delayed { animation: twinkle-delayed 4s ease-in-out infinite; }
        .animate-twinkle-slow { animation: twinkle-slow 5s ease-in-out infinite; }
        .animate-ring { animation: ring 2s ease-in-out infinite; }
        .animate-confetti { animation: confetti-fall 3s ease-in forwards; }
        .animate-slide-up { animation: slide-up 0.3s ease-out; }
        .animate-fade-in { animation: fade-in 0.2s ease-out; }
      `}</style>
    </div>
    </>
  );
}
