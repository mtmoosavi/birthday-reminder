import { tr, digits, getLanguage } from '@/lib/language';
import { Capacitor } from '@capacitor/core';
import { useEffect, useState } from 'react';
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Plus } from 'lucide-react';
import { PageFrame } from './PageFrame';
import { getMonthName, jalaliToDate, toJalali } from '@/lib/jalali';
import { loadCalendarEvents, readStoredCalendarEvents, saveCalendarEvents, syncCalendarReminders, type CalendarEvent } from '@/lib/calendar';
import { dataChanged } from '@/lib/backupStorage';
import { localDay } from '@/lib/habits';
import { TimePicker } from './TimePicker';

const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const dateFromKey = (date: string) => new Date(`${date}T12:00:00`);
const addDays = (date: Date, count: number) => { const next = new Date(date); next.setDate(next.getDate() + count); return next; };

export function useCalendarEvents() {
  const [events, setEvents] = useState(loadCalendarEvents);
  useEffect(() => {
    const refresh = () => setEvents(loadCalendarEvents());
    window.addEventListener(dataChanged, refresh);
    return () => window.removeEventListener(dataChanged, refresh);
  }, []);
  return events;
}

export function CalendarScreen({ initialDate, onPick, onOpen, onAdd }: {
  initialDate: string;
  onPick: (date: string) => void;
  onOpen: (id: string, trigger: HTMLElement) => void;
  onAdd: (date: string, trigger: HTMLElement) => void;
}) {
  const [selected, setSelected] = useState(() => dateFromKey(initialDate));
  const [view, setView] = useState<'day' | 'week' | 'month'>('month');
  const events = useCalendarEvents();
  const rtl = getLanguage() === 'fa';
  const Prev = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;
  const jalali = toJalali(selected);
  const first = jalaliToDate(jalali.year, jalali.month, 1);
  const nextMonth = jalali.month === 12 ? jalaliToDate(jalali.year + 1, 1, 1) : jalaliToDate(jalali.year, jalali.month + 1, 1);
  const monthLength = Math.round((Date.UTC(nextMonth.getFullYear(), nextMonth.getMonth(), nextMonth.getDate()) - Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86400000);
  const start = view === 'month' ? addDays(first, -((first.getDay() + 1) % 7)) : view === 'week' ? addDays(selected, -((selected.getDay() + 1) % 7)) : selected;
  const count = view === 'month' ? Math.ceil((((first.getDay() + 1) % 7) + monthLength) / 7) * 7 : view === 'week' ? 7 : 1;
  const dates = Array.from({ length: count }, (_, index) => addDays(start, index));
  const planned = events.filter(event => event.date === localDay(selected)).sort((a, b) => a.time.localeCompare(b.time));
  const move = (direction: number) => {
    if (view !== 'month') {
      setSelected(addDays(selected, direction * (view === 'week' ? 7 : 1)));
      return;
    }
    const month = jalali.month + direction;
    const year = jalali.year + (month < 1 ? -1 : month > 12 ? 1 : 0);
    setSelected(jalaliToDate(year, month < 1 ? 12 : month > 12 ? 1 : month, 1));
  };
  return <PageFrame icon={CalendarDays} title={tr('تقویم')} subtitle={tr('روزهای مهم و برنامه‌های شما')}>
    <div className="rounded-3xl bg-white/90 dark:bg-slate-900/90 p-4 shadow-sm">
      <div className="flex rounded-2xl bg-slate-100 dark:bg-slate-800 p-1 mb-4">{([['day', 'روز'], ['week', 'هفته'], ['month', 'ماه']] as const).map(([value, label]) => <button type="button" key={value} aria-pressed={view === value} onClick={() => setView(value)} className={`flex-1 min-h-11 py-2 rounded-xl text-sm ${view === value ? 'bg-white dark:bg-slate-700 text-rose-700 dark:text-rose-300 shadow-sm font-bold' : 'text-slate-600 dark:text-slate-300'}`}>{tr(label)}</button>)}</div>
      <div className="flex items-center justify-between mb-4"><button type="button" onClick={() => move(-1)} aria-label={tr('بازه قبلی')} className="p-2 min-h-11"><Prev className="w-5 h-5" /></button><button type="button" aria-label={tr('بازگشت به امروز')} onClick={() => setSelected(new Date())} className="font-bold min-h-11">{digits(jalali.day)} {getMonthName(jalali.month)} {digits(jalali.year)}</button><button type="button" onClick={() => move(1)} aria-label={tr('بازه بعدی')} className="p-2 min-h-11"><Next className="w-5 h-5" /></button></div>
      {view !== 'day' && <div className="grid grid-cols-7 text-center text-xs text-slate-600 dark:text-slate-400 mb-2" aria-hidden="true">{weekdays.map(day => <span key={day}>{tr(day).slice(0, 1)}</span>)}</div>}
      <div className={`grid ${view === 'day' ? 'grid-cols-1' : 'grid-cols-7'} gap-1`}>{dates.map(date => {
        const value = toJalali(date);
        const day = localDay(date);
        const active = day === localDay(selected);
        const hasEvents = events.some(event => event.date === day);
        const label = `${tr(weekdays[(date.getDay() + 1) % 7])} ${digits(value.day)} ${getMonthName(value.month)}`;
        return <button type="button" key={day} onClick={() => setSelected(date)} aria-label={label} aria-pressed={active} className={`relative min-h-11 rounded-xl text-sm ${active ? 'bg-rose-700 text-white' : value.month !== jalali.month && view === 'month' ? 'text-slate-500 dark:text-slate-400' : 'text-slate-800 dark:text-slate-200'}`}>{view === 'day' ? label : digits(value.day)}{hasEvents && <span aria-hidden="true" className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${active ? 'bg-white' : 'bg-rose-500'}`} />}</button>;
      })}</div>
    </div>
    <button type="button" className="mt-3 w-full rounded-2xl bg-white/90 dark:bg-slate-900/90 text-rose-700 dark:text-rose-300 font-semibold min-h-11 px-4 py-2" onClick={() => onPick(localDay(selected))}>{tr('باز کردن برنامه این روز')}</button>
    <div className="flex flex-wrap gap-2 items-center justify-between mt-6 mb-3"><h2 className="font-bold">{tr('برنامه‌های ')}{digits(jalali.day)} {getMonthName(jalali.month)}</h2><button type="button" onClick={event => onAdd(localDay(selected), event.currentTarget)} className="flex items-center gap-1 rounded-xl bg-rose-700 px-3 py-2 text-sm text-white min-h-11"><Plus className="w-4 h-4" />{tr('افزودن رویداد')}</button></div>
    {planned.length === 0 ? <p className="text-center text-sm text-slate-600 dark:text-slate-400 py-8">{tr('برای این روز برنامه‌ای ثبت نشده است.')}</p> : <EventRows events={planned} onOpen={onOpen} />}
  </PageFrame>;
}

export function EventRows({ events, onOpen, showDate = false }: {
  events: CalendarEvent[]; onOpen: (id: string, trigger: HTMLElement) => void; showDate?: boolean;
}) {
  return <ul className="space-y-2">{events.map(event => <li key={event.id}>
    <button type="button" onClick={click => onOpen(event.id, click.currentTarget)} className="w-full min-h-11 flex items-center gap-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 p-4 text-start shadow-sm">
      {event.reminder ? <Bell className="size-4 shrink-0 text-rose-500" aria-hidden="true" /> : <CalendarDays className="size-4 shrink-0 text-rose-500" aria-hidden="true" />}
      <span dir="auto" className="flex-1 min-w-0 break-words font-semibold">{event.title}</span>
      <span className="text-xs text-slate-600 dark:text-slate-400">{showDate && <span className="block">{eventDate(event.date)}</span>}<bdi dir="ltr">{digits(event.time)}</bdi></span>
    </button>
  </li>)}</ul>;
}

function eventDate(date: string) {
  const jalali = toJalali(dateFromKey(date));
  return `${digits(jalali.day)} ${getMonthName(jalali.month)}`;
}

export function CalendarEventEditor({ record, date, personal, onClose }: {
  record?: CalendarEvent; date: string; personal?: boolean; onClose: () => void;
}) {
  const [draft, setDraft] = useState<CalendarEvent>(() => {
    if (record) return record;
    const now = new Date();
    const hour = new Date(now.getTime() + 60 * 60_000);
    const time = date !== localDay(now) ? '09:00' : localDay(hour) !== date ? '23:59' : `${String(hour.getHours()).padStart(2, '0')}:${String(hour.getMinutes()).padStart(2, '0')}`;
    const existing = loadCalendarEvents();
    let notificationId: number;
    do { notificationId = 1_000_000_000 + Math.floor(Math.random() * 500_000_000); } while (existing.some(event => event.notificationId === notificationId));
    return { id: crypto.randomUUID(), notificationId, title: '', date, time, reminder: new Date(`${date}T${time}`).getTime() > now.getTime(), ...(personal ? { kind: 'personal' } : {}) };
  });
  const [error, setError] = useState('');
  const [result, setResult] = useState('');
  const [busy, setBusy] = useState(false);
  const persist = async (remove = false) => {
    if (busy || result) return;
    const changedAlert = !record?.reminder || record.date !== draft.date || record.time !== draft.time;
    if (!remove && draft.reminder && changedAlert && new Date(`${draft.date}T${draft.time}`).getTime() <= Date.now()) {
      setError(tr('زمان یادآوری باید در آینده باشد.'));
      return;
    }
    let next: CalendarEvent[];
    try {
      const current = readStoredCalendarEvents();
      if (record && !current.some(event => event.id === record.id)) throw new Error('missing');
      const saved = { ...draft, title: draft.title.trim() };
      next = remove ? current.filter(event => event.id !== draft.id) : record ? current.map(event => event.id === draft.id ? saved : event) : [...current, saved];
      saveCalendarEvents(next);
    } catch { setError(tr('ذخیره رویداد ممکن نشد.')); return; }
    setBusy(true);
    const message = await syncCalendarReminders(next, !remove && draft.reminder).catch(() => tr('ثبت یادآوری تقویم ممکن نشد؛ تنظیمات اعلان را بررسی کنید.'));
    setBusy(false);
    if (message && !remove && Capacitor.isNativePlatform()) { setResult(tr(message)); setError(''); }
    else onClose();
  };
  return <form className="rounded-3xl bg-white/95 dark:bg-slate-900/95 p-5 space-y-4 shadow-sm" onSubmit={event => { event.preventDefault(); if (draft.title.trim() && draft.time && draft.date) void persist(); }}>
    <label className="block text-sm">{tr('عنوان')}<input value={draft.title} required readOnly={!!result} onChange={event => setDraft({ ...draft, title: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3" /></label>
    <label className="block text-sm">{tr('تاریخ')} · {draft.date && eventDate(draft.date)}<input type="date" dir="ltr" value={draft.date} required readOnly={!!result} onChange={event => setDraft({ ...draft, date: event.target.value })} className="mt-1 w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3" /></label>
    <fieldset disabled={!!result || busy} className="space-y-4">
      <TimePicker label={tr('ساعت')} value={draft.time} onChange={time => setDraft({ ...draft, time })} />
      <label className="flex min-h-11 items-center gap-2 text-sm"><input type="checkbox" checked={draft.reminder} onChange={event => setDraft({ ...draft, reminder: event.target.checked })} className="accent-rose-600" />{tr('یادآوری در زمان رویداد')}</label>
    </fieldset>
    {error && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{error}</p>}
    {result && <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{result}</p>}
    {result ? <button type="button" onClick={onClose} className="w-full min-h-11 rounded-2xl bg-rose-700 p-3 text-white font-semibold">{tr('انجام شد')}</button> : <button type="submit" disabled={busy || !draft.title.trim() || !draft.time || !draft.date} className="w-full min-h-11 rounded-2xl bg-rose-700 p-3 text-white font-semibold disabled:opacity-50">{tr('ذخیره')}</button>}
    {record && !result && <button type="button" disabled={busy} className="min-h-11 text-sm text-rose-700 dark:text-rose-300" onClick={() => { if (window.confirm(`${tr('این برنامه و یادآور آن حذف شود؟')}\n${record.title}`)) void persist(true); }}>{tr('حذف')}</button>}
  </form>;
}
