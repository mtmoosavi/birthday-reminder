import { useEffect, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ArrowRight, Check, Droplets, Flame, MoreHorizontal, Plus, Trash2, X } from 'lucide-react';
import { habitGoal, habitInsights } from '@/lib/habitInsights';
import { habitTime, isWaterHabit, loadHabits, localDay, readStoredHabits, saveHabitCount, saveHabits, syncHabitReminders, type Habit, type HabitCountChange } from '@/lib/habits';
import { digits, getLanguage, tr } from '@/lib/language';
import { trackingCopy } from '@/lib/trackingCopy';
import { parseLocalDay } from '@/lib/trackingDates';
import { HabitInsights } from './HabitInsights';
import { PageFrame } from './PageFrame';
import { CountProgress, trackingPanel, TrackingFeedback } from './PrayerDayLog';
import { TimePicker } from './TimePicker';
import { useLocalTrackingDay, useTrackingData } from './useTrackingData';

const field = 'w-full rounded-2xl bg-white dark:bg-slate-800 px-4 py-3 outline-none text-slate-800 dark:text-slate-100';
const fab = 'bounce-button fixed z-30 bottom-24 w-14 h-14 rounded-2xl text-white shadow-lg flex items-center justify-center';

function WaterBackground({ glasses }: { glasses: number }) {
  return <div aria-hidden="true" className="water-background fixed inset-0 pointer-events-none overflow-hidden" style={{ opacity: glasses > 0 ? 1 : 0 }}>
    <div className="water-level" style={{ height: `${Math.min(8, Math.max(0, glasses)) * 12.5}%` }}>
      <svg className="water-wave water-wave-back" viewBox="0 0 1200 80" preserveAspectRatio="none"><path d="M0 45 C150 -5 250 5 400 40 S650 75 800 35 S1050 5 1200 45 V80 H0Z" /></svg>
      <svg className="water-wave water-wave-front" viewBox="0 0 1200 80" preserveAspectRatio="none"><path d="M0 42 C150 78 250 75 400 38 S650 4 800 45 S1050 77 1200 42 V80 H0Z" /></svg>
      <div className="water-fill" />
    </div>
  </div>;
}

export function HabitsScreen({ onDetail, target }: {
  onDetail: (close: (() => void) | null) => void;
  target?: { id: string; onExit: () => void };
}) {
  const habits = useTrackingData(loadHabits);
  const today = useLocalTrackingDay();
  const [draft, setDraft] = useState<Habit | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [saveError, setSaveError] = useState('');
  const [reminderError, setReminderError] = useState('');
  const [lastChange, setLastChange] = useState<HabitCountChange | null>(null);
  const [message, setMessage] = useState('');
  const [pulse, setPulse] = useState<{ id: string; index: number } | null>(null);
  const reminderRevision = useRef(0);
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdOrigin = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const water = habits.find(isWaterHabit);
  const glasses = water ? Math.max(0, Math.min(8, water.counts[today] || 0)) : 0;

  useEffect(() => () => { if (hold.current) clearTimeout(hold.current); }, []);
  useEffect(() => {
    if (!target) return;
    const habit = loadHabits().find(item => item.id === target.id);
    if (habit) setDraft(habit);
    else target.onExit();
  }, [target?.id]);

  const syncReminders = (next: Habit[], request = false) => {
    const revision = ++reminderRevision.current;
    setReminderError('');
    void syncHabitReminders(next, request).then(error => {
      if (revision === reminderRevision.current && Capacitor.isNativePlatform()) setReminderError(error || '');
    });
  };

  const close = () => {
    if (draft?.title.trim()) {
      try {
        const stored = readStoredHabits();
        const previous = stored.find(habit => habit.id === draft.id);
        const isWater = isWaterHabit(draft);
        if (isWater && stored.some(habit => habit.id !== draft.id && isWaterHabit(habit))) {
          setSaveError(trackingCopy('فقط یک عادت برای پیگیری آب انتخاب کنید.'));
          return;
        }
        const time = habitTime(draft) || '09:00';
        const startDate = previous ? previous.startDate : localDay();
        const goal = isWater ? 8 : draft.target;
        const targetsByDay = { ...previous?.targetsByDay };
        if (previous && previous.target !== goal) {
          for (const date of Object.keys(previous.counts)) targetsByDay[date] = habitGoal(previous, date);
        }
        const saved = {
          ...draft, startDate, targetsByDay, title: draft.title.trim(), time, target: goal,
          counts: previous?.counts ?? {}, reminder: draft.reminder ? time : null,
        };
        const next = previous ? stored.map(habit => habit.id === saved.id ? saved : habit) : [saved, ...stored];
        saveHabits(next);
        if ((!previous && saved.reminder) || (previous && (previous.title !== saved.title || previous.reminder !== saved.reminder))) {
          syncReminders(next, !!saved.reminder);
        }
      } catch {
        setSaveError(trackingCopy('ذخیره عادت‌ها ممکن نشد.'));
        return;
      }
    }
    setSaveError('');
    setDraft(null);
    onDetail(null);
    target?.onExit();
  };

  useEffect(() => { if (draft) onDetail(close); }, [draft, target?.id]);

  const create = () => {
    let notificationId: number;
    do {
      notificationId = 2_000_000_000 + Math.floor(Math.random() * 147_000_000);
    } while (habits.some(habit => habit.notificationId === notificationId));
    setDraft({ id: crypto.randomUUID(), notificationId, title: '', target: 1, time: '09:00', reminder: null, counts: {} });
  };

  const commitCount = (change: HabitCountChange, undo = false) => {
    try {
      if (!saveHabitCount(change)) throw new Error('Habit count changed');
      setLastChange(undo ? null : change);
      setMessage(undo ? trackingCopy('تغییر برگردانده شد.') : trackingCopy('ثبت شد.'));
      if (!undo && (change.count ?? 0) > (change.previous ?? 0)) {
        setPulse(previous => ({ id: change.id, index: (previous?.index ?? 0) + 1 }));
      }
    } catch {
      setMessage(trackingCopy('ذخیره عادت‌ها ممکن نشد.'));
    }
  };

  const updateCount = (habit: Habit) => {
    if (suppressClick.current) {
      suppressClick.current = false;
      return;
    }
    const date = localDay();
    const previous = habit.counts[date];
    const goal = habitGoal(habit, date);
    const count = previous ?? 0;
    if (isWaterHabit(habit) && count >= goal) return;
    const next = isWaterHabit(habit) ? Math.min(goal, Math.max(0, count) + 1) : count >= goal ? 0 : goal;
    commitCount({ id: habit.id, date, previous, count: next });
  };

  const closeMenu = () => { setMenu(null); suppressClick.current = false; };
  const cancelHold = () => {
    if (hold.current) clearTimeout(hold.current);
    hold.current = null;
    holdOrigin.current = null;
  };
  const deleteHabit = (habit: Habit) => {
    if (!window.confirm(tr('این عادت و تاریخچه آن حذف شود؟'))) return;
    try {
      const next = readStoredHabits().filter(item => item.id !== habit.id);
      saveHabits(next);
      if (lastChange?.id === habit.id) {
        setLastChange(null);
        setMessage('');
      }
      if (habit.reminder) syncReminders(next);
      closeMenu();
    } catch {
      setSaveError(trackingCopy('ذخیره عادت‌ها ممکن نشد.'));
    }
  };

  const selected = habits.find(habit => habit.id === menu);
  const ordered = [...habits].sort((first, second) => (habitTime(first) || '99:99').localeCompare(habitTime(second) || '99:99'));
  return <>
    <WaterBackground glasses={glasses} />
    <PageFrame icon={Flame} title={tr('عادت‌ها')} subtitle={tr('هر روز، یک قدم کوچک')}>
      <div className="space-y-3">{ordered.map(habit => {
        const count = habit.counts[today] || 0;
        const goal = habitGoal(habit, today);
        const done = count >= goal;
        const isWater = isWaterHabit(habit);
        const time = habitTime(habit);
        const streak = habitInsights(habit, parseLocalDay(today) ?? new Date()).current;
        return <article key={habit.id} className={`${trackingPanel} relative overflow-hidden space-y-2`}>
          {pulse?.id === habit.id && <span key={pulse.index} aria-hidden="true" className="prayer-wave" />}
          <div className="relative flex min-w-0 gap-2">
            <button
              type="button"
              aria-pressed={isWater ? undefined : done}
              aria-label={isWater ? `${trackingCopy('ثبت یک لیوان آب')} · ${habit.title} · ${digits(count)} ${tr('از')} ${digits(goal)}` : habit.title}
              aria-disabled={isWater && done ? true : undefined}
              onClick={() => updateCount(habit)}
              onContextMenu={event => { event.preventDefault(); cancelHold(); suppressClick.current = true; setMenu(habit.id); }}
              onPointerDown={event => {
                if (event.button !== 0) return;
                cancelHold();
                holdOrigin.current = { x: event.clientX, y: event.clientY };
                hold.current = setTimeout(() => {
                  hold.current = null;
                  suppressClick.current = true;
                  setMenu(habit.id);
                }, 550);
              }}
              onPointerMove={event => {
                if (holdOrigin.current && Math.hypot(event.clientX - holdOrigin.current.x, event.clientY - holdOrigin.current.y) > 10) cancelHold();
              }}
              onPointerUp={cancelHold}
              onPointerCancel={cancelHold}
              className="flex min-h-11 min-w-0 flex-1 items-center gap-3 rounded-xl text-start"
            >
              <span className={`grid size-10 shrink-0 place-items-center rounded-2xl motion-safe:transition-colors motion-safe:[transition-duration:130ms] ${done ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-50 text-rose-700 dark:bg-slate-800 dark:text-rose-300'}`}>
                {done ? <Check aria-hidden="true" className="size-5" /> : isWater ? <Droplets aria-hidden="true" className="size-5" /> : <Plus aria-hidden="true" className="size-5" />}
              </span>
              <span className="min-w-0 flex-1">
                <strong className="block break-words font-semibold">{habit.title}</strong>
                {time && <bdi className="text-xs text-slate-600 dark:text-slate-300">{digits(time)}</bdi>}
              </span>
            </button>
            <button type="button" className="grid size-11 shrink-0 place-items-center rounded-xl text-slate-600 dark:text-slate-300" aria-label={`${tr('گزینه‌های عادت')} · ${habit.title}`} onClick={() => setMenu(habit.id)}>
              <MoreHorizontal aria-hidden="true" className="size-5" />
            </button>
          </div>
          <CountProgress label={habit.title} value={Math.min(goal, Math.max(0, count))} max={goal} />
          <div className="flex flex-wrap justify-between gap-x-3 text-sm text-slate-600 dark:text-slate-300">
            <span>{digits(count)} {tr('از')} {digits(goal)} {isWater && trackingCopy('لیوان')}</span>
            <span>{digits(streak)} · {tr('پیاپی فعلی')}</span>
          </div>
        </article>;
      })}</div>
      {!habits.length && <p className="mt-12 text-center text-sm text-slate-600 dark:text-slate-300">{tr('هنوز عادتی اضافه نشده است.')}</p>}
      <TrackingFeedback
        message={message}
        onUndo={lastChange ? () => commitCount({ ...lastChange, previous: lastChange.count, count: lastChange.previous }, true) : undefined}
      />
      {reminderError && <p role="status" className="mt-4 text-sm text-rose-700 dark:text-rose-300">{reminderError}</p>}
    </PageFrame>
    {!draft && <button type="button" className={`${fab} right-5 bg-gradient-to-br from-rose-500 to-orange-500`} onClick={create} aria-label={tr('افزودن عادت')}><Plus /></button>}
    {!draft && water && <button
      type="button"
      className={`${fab} left-5 bg-gradient-to-br from-sky-400 to-blue-600 shadow-sky-300/50 disabled:opacity-70`}
      aria-label={`${trackingCopy('ثبت یک لیوان آب')} · ${digits(glasses)} ${tr('از')} ${digits(habitGoal(water, today))}`}
      onClick={() => updateCount(water)}
      disabled={glasses >= habitGoal(water, today)}
    >
      <Droplets aria-hidden="true" className="size-5" />
      <span className="absolute -end-1 -top-1 grid h-6 min-w-6 place-items-center rounded-full bg-white px-1 text-xs font-bold text-sky-700 dark:bg-slate-800 dark:text-sky-300">{digits(glasses)}</span>
    </button>}
    {draft && <div dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="detail-enter fixed inset-0 z-30 flex flex-col bg-orange-50 dark:bg-slate-950">
      <div className="mx-auto w-full max-w-md p-4">
        <button type="button" onClick={close} aria-label={tr('بازگشت')} className="grid size-11 place-items-center text-slate-600 dark:text-slate-300"><ArrowRight className="ltr:rotate-180" /></button>
      </div>
      <div className="mx-auto w-full max-w-md space-y-5 overflow-y-auto px-6 pb-24">
        <h2 className="text-xl font-bold">{tr('عادت')}</h2>
        <label className="block text-sm">{tr('نام عادت')}
          <input value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} className={`${field} mt-2`} placeholder={tr('مثلاً نوشیدن آب')} />
        </label>
        <TimePicker label={tr('زمان عادت')} value={habitTime(draft) || '09:00'} onChange={time => setDraft(current => current ? { ...current, time, reminder: current.reminder ? time : null } : current)} />
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={!!draft.reminder} onChange={event => setDraft({ ...draft, reminder: event.target.checked ? habitTime(draft) || '09:00' : null })} className="accent-rose-500" />
          {tr('یادآوری روزانه در این ساعت')}
        </label>
        {draft.reminder && !Capacitor.isNativePlatform() && <p className="text-xs text-slate-600 dark:text-slate-300">{tr('یادآوری روی نسخه نصب‌شده گوشی فعال می‌شود.')}</p>}
        <label className="flex min-h-11 items-center gap-2">
          <input type="checkbox" checked={isWaterHabit(draft)} disabled={!!water && water.id !== draft.id} onChange={event => setDraft({ ...draft, water: event.target.checked, target: event.target.checked ? 8 : 1 })} className="accent-sky-500" />
          {tr('پیگیری هشت لیوان آب')}
        </label>
        {saveError && <p role="status" className="text-sm text-rose-700 dark:text-rose-300">{saveError}</p>}
        <button type="button" onClick={close} disabled={!draft.title.trim()} className="bounce-button w-full rounded-2xl bg-gradient-to-l from-rose-500 to-orange-500 py-3 font-semibold text-white shadow-lg shadow-rose-200 disabled:opacity-60">{tr('ذخیره عادت')}</button>
      </div>
    </div>}
    {selected && <div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50" onClick={closeMenu}>
      <section dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-label={tr('گزینه‌های عادت')} onClick={event => event.stopPropagation()} className="max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-3xl bg-white p-6 dark:bg-slate-900">
        <div className="mb-4 flex items-center justify-between gap-3 font-bold">
          <h2 className="min-w-0 break-words">{selected.title}</h2>
          <button autoFocus type="button" data-app-back aria-label={tr('بستن')} onClick={closeMenu} className="grid size-11 shrink-0 place-items-center"><X /></button>
        </div>
        <HabitInsights habit={selected} />
        <button type="button" className="block min-h-11 py-3" onClick={() => { setDraft(selected); closeMenu(); }}>{tr('ویرایش عادت')}</button>
        <button type="button" className="flex min-h-11 gap-2 py-3 text-rose-700 dark:text-rose-300" onClick={() => deleteHabit(selected)}><Trash2 className="size-5" />{tr('حذف عادت')}</button>
        {saveError && <p role="status" className="text-sm text-rose-700 dark:text-rose-300">{saveError}</p>}
      </section>
    </div>}
  </>;
}
