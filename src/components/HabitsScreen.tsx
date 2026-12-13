import { TimePicker } from './TimePicker';
import { writeData } from '@/lib/backupStorage';
import { tr, getLanguage } from '@/lib/language';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { ArrowRight, Check, Droplets, Flame, Plus, Trash2, X } from 'lucide-react';
import { habitKey, habitTime, isWaterHabit, loadHabits, localDay, syncHabitReminders, type Habit } from '@/lib/habits';
import { HabitInsights } from './HabitInsights';
import { PageFrame } from './PageFrame';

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

export function HabitsScreen({ onDetail }: { onDetail: (close: (() => void) | null) => void }) {
  const [habits, setHabits] = useState(loadHabits);
  const [draft, setDraft] = useState<Habit | null>(null);
  const [menu, setMenu] = useState<string | null>(null);
  const [today, setToday] = useState(localDay);
  const [reminderError, setReminderError] = useState('');
  const [wave, setWave] = useState('');
  const hold = useRef<ReturnType<typeof setTimeout> | null>(null);
  const holdOrigin = useRef<{ x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const reminderConfig = useMemo(() => JSON.stringify(habits.map(({ id, notificationId, title, reminder }) => ({ id, notificationId, title, reminder }))), [habits]);
  const previousHabits = useRef(habits);
  const previousReminderConfig = useRef(reminderConfig);
  useEffect(() => {
    if (previousHabits.current === habits) return;
    try { writeData(habitKey, JSON.stringify(habits)); }
    catch { setReminderError('ذخیره عادت‌ها ممکن نشد.'); return; }
    previousHabits.current = habits;
    if (previousReminderConfig.current === reminderConfig) return;
    previousReminderConfig.current = reminderConfig;
    void syncHabitReminders(habits).then(message => { if (Capacitor.isNativePlatform()) setReminderError(message || ''); });
  }, [habits, reminderConfig]);
  useEffect(() => { const update = () => setToday(localDay()); const timer = window.setInterval(update, 30_000); document.addEventListener('visibilitychange', update); return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); }; }, []);
  useEffect(() => () => { if (hold.current) clearTimeout(hold.current); }, []);
  const close = () => {
    if (draft?.title.trim()) {
      if (isWaterHabit(draft) && habits.some(habit => habit.id !== draft.id && isWaterHabit(habit))) { setReminderError('فقط یک عادت برای پیگیری آب انتخاب کنید.'); return; }
      const time = habitTime(draft) || '09:00';
      const saved = { ...draft, ...(!habits.some(habit => habit.id === draft.id) ? { startDate: localDay() } : {}), time, target: isWaterHabit(draft) ? 8 : draft.target, reminder: draft.reminder ? time : null };
      const next = habits.some(habit => habit.id === saved.id) ? habits.map(habit => habit.id === saved.id ? saved : habit) : [saved, ...habits];
      setHabits(next);
      setReminderError('');
      if (saved.reminder) void syncHabitReminders(next, true).then(message => { if (Capacitor.isNativePlatform()) setReminderError(message || ''); });
    }
    setDraft(null); onDetail(null);
  };
  useEffect(() => { if (draft) onDetail(() => close()); }, [draft]);
  const create = () => { let notificationId: number; do { notificationId = 2_000_000_000 + Math.floor(Math.random() * 147_000_000); } while (habits.some(habit => habit.notificationId === notificationId)); setDraft({ id: crypto.randomUUID(), notificationId, title: '', target: 1, time: '09:00', reminder: null, counts: {} }); };
  const toggle = (habit: Habit) => {
    if (suppressClick.current) { suppressClick.current = false; return; }
    if ('vibrate' in navigator) navigator.vibrate(25);
    setWave(''); requestAnimationFrame(() => setWave(habit.id));
    setHabits(current => current.map(item => item.id === habit.id ? { ...item, counts: { ...item.counts, [today]: (item.counts[today] || 0) >= item.target ? 0 : item.target } } : item));
  };
  const water = habits.find(isWaterHabit);
  const glasses = water ? Math.max(0, Math.min(8, water.counts[today] || 0)) : 0;
  const addWater = () => {
    if (!water) return;
    if ('vibrate' in navigator) navigator.vibrate(25);
    setHabits(current => current.map(item => item.id === water.id ? { ...item, target: 8, counts: { ...item.counts, [today]: Math.min(8, Math.max(0, item.counts[today] || 0) + 1) } } : item));
  };
  const cancelHold = () => { if (hold.current) clearTimeout(hold.current); hold.current = null; holdOrigin.current = null; };
  const selected = habits.find(habit => habit.id === menu);
  const ordered = [...habits].sort((first, second) => (habitTime(first) || '99:99').localeCompare(habitTime(second) || '99:99'));
  return <>
    <WaterBackground glasses={glasses} />
    <PageFrame icon={Flame} title={tr("عادت‌ها")} subtitle={tr("هر روز، یک قدم کوچک")}>
      <div className="space-y-3">{ordered.map(habit => { const done = (habit.counts[today] || 0) >= habit.target; const time = habitTime(habit); return <button type="button" key={habit.id} aria-pressed={done} aria-label={`${habit.title}${time ? `، ساعت ${time}` : ''}`} onClick={() => toggle(habit)} onContextMenu={event => { event.preventDefault(); cancelHold(); suppressClick.current = true; setMenu(habit.id); }} onPointerDown={event => { if (event.button !== 0) return; cancelHold(); holdOrigin.current = { x: event.clientX, y: event.clientY }; hold.current = setTimeout(() => { hold.current = null; suppressClick.current = true; setMenu(habit.id); }, 550); }} onPointerMove={event => { if (holdOrigin.current && Math.hypot(event.clientX - holdOrigin.current.x, event.clientY - holdOrigin.current.y) > 10) cancelHold(); }} onPointerUp={cancelHold} onPointerCancel={cancelHold} className={`bounce-button relative overflow-hidden w-full flex items-center gap-3 p-4 rounded-3xl text-start ${done ? 'bg-emerald-500 text-white shadow-md shadow-emerald-200 dark:shadow-none' : 'bg-white/90 dark:bg-slate-900/90 text-slate-800 dark:text-slate-100 shadow-sm'}`}>
        {wave === habit.id && <span className="prayer-wave" />}
        <span className={`relative flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl ${done ? 'bg-white/20' : 'bg-rose-50 dark:bg-slate-800 text-rose-400'}`}><Check className={`w-5 h-5 ${done ? '' : 'opacity-35'}`} /></span>
        <span className="relative flex-1 min-w-0"><strong className="block truncate">{habit.title}</strong>{time && <span dir="ltr" className={`block text-xs mt-1 ${done ? 'text-white/80' : 'text-slate-400'}`}>{time}</span>}</span>
      </button>; })}</div>
      {!habits.length && <p className="text-center text-sm text-slate-400 mt-12">{tr("هنوز عادتی اضافه نشده است.")}</p>}
      {!!habits.length && <p className="text-center text-xs text-slate-400 mt-5">{tr("برای دیدن آمار، ویرایش یا حذف، عادت را نگه دارید.")}</p>}
      {reminderError && <p role="status" className="text-sm text-rose-500 mt-4">{reminderError}</p>}
    </PageFrame>
    {!draft && <button className={`${fab} right-5 bg-gradient-to-br from-rose-500 to-orange-500`} onClick={create} aria-label={tr("افزودن عادت")}><Plus /></button>}
    {!draft && water && <button type="button" className={`${fab} left-5 bg-gradient-to-br from-sky-400 to-blue-600 shadow-sky-300/50 disabled:opacity-70`} aria-label={`ثبت یک لیوان آب، ${glasses} از ۸`} onClick={addWater} disabled={glasses >= 8}><Droplets className="w-5 h-5" /><span className="absolute -top-1 -right-1 min-w-6 h-6 px-1 rounded-full bg-white dark:bg-slate-800 text-sky-600 text-xs font-bold flex items-center justify-center">{glasses.toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US')}</span></button>}
    {draft && <div dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="detail-enter fixed inset-0 z-30 flex flex-col bg-orange-50 dark:bg-slate-950"><div className="w-full max-w-md mx-auto p-4"><button onClick={close} aria-label={tr("بازگشت")} className="p-2 text-slate-500"><ArrowRight className="ltr:rotate-180" /></button></div><div className="w-full max-w-md mx-auto px-6 pb-24 overflow-y-auto space-y-5"><h2 className="font-bold text-xl">{tr("عادت")}</h2><label className="block text-sm">{tr("نام عادت")}<input value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} className={`${field} mt-2`} placeholder={tr("مثلاً نوشیدن آب")} /></label><TimePicker label={tr("زمان عادت")} value={habitTime(draft) || '09:00'} onChange={time => setDraft(current => current ? { ...current, time, reminder: current.reminder ? time : null } : current)} /><label className="flex items-center gap-2"><input type="checkbox" checked={draft.reminder !== null} onChange={event => setDraft({ ...draft, reminder: event.target.checked ? habitTime(draft) || '09:00' : null })} className="accent-rose-500" /> {tr(" یادآوری روزانه در این ساعت")}</label>{draft.reminder && !Capacitor.isNativePlatform() && <p className="text-xs text-slate-500">{tr("یادآوری روی نسخه نصب‌شده گوشی فعال می‌شود.")}</p>}<label className="flex items-center gap-2"><input type="checkbox" checked={isWaterHabit(draft)} disabled={!!water && water.id !== draft.id} onChange={event => setDraft({ ...draft, water: event.target.checked, target: event.target.checked ? 8 : 1 })} className="accent-sky-500" /> {tr(" پیگیری هشت لیوان آب")}</label>{reminderError && <p role="status" className="text-sm text-rose-500">{reminderError}</p>}<button type="button" onClick={close} className="bounce-button w-full rounded-2xl bg-gradient-to-l from-rose-500 to-orange-500 text-white py-3 font-semibold shadow-lg shadow-rose-200">{tr("ذخیره عادت")}</button></div></div>}
    {selected && <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-end justify-center" onClick={() => { setMenu(null); suppressClick.current = false; }}><section dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-label={tr("گزینه‌های عادت")} onClick={event => event.stopPropagation()} className="w-full max-w-md rounded-t-3xl bg-white dark:bg-slate-900 p-6 max-h-[85vh] overflow-y-auto"><div className="flex justify-between mb-4 font-bold">{selected.title}<button type="button" data-app-back aria-label={tr("بستن")} onClick={() => { setMenu(null); suppressClick.current = false; }}><X /></button></div><HabitInsights habit={selected} /><button type="button" className="block py-3" onClick={() => { setDraft(selected); setMenu(null); suppressClick.current = false; }}>{tr("ویرایش عادت")}</button><button type="button" className="text-rose-500 flex gap-2 py-3" onClick={() => { if (window.confirm(tr('این عادت و تاریخچه آن حذف شود؟'))) { setHabits(current => current.filter(item => item.id !== selected.id)); setMenu(null); suppressClick.current = false; } }}><Trash2 className="w-5 h-5" />{tr("حذف عادت")}</button></section></div>}
  </>;
}
