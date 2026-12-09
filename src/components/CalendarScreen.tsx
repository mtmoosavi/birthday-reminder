import { TimePicker } from './TimePicker';
import { isDialogBackdropClick } from '@/lib/dialog';
import { tr, digits, getLanguage } from '@/lib/language';
import { useEffect, useRef, useState } from 'react';
import { Bell, CalendarDays, ChevronLeft, ChevronRight, Plus, Trash2, X } from 'lucide-react';
import { PageFrame } from './PageFrame';
import { getMonthName, jalaliToDate, toJalali } from '@/lib/jalali';
import { loadCalendarEvents, saveCalendarEvents, syncCalendarReminders, type CalendarEvent } from '@/lib/calendar';

const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'];
const dayKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const addDays = (date: Date, count: number) => { const next = new Date(date); next.setDate(next.getDate() + count); return next; };

export type TodayCalendarRequest = { add: boolean };
export function CalendarScreen({ todayRequest, onReturnToToday }: { todayRequest?: TodayCalendarRequest; onReturnToToday: () => void }) {
  const [selected, setSelected] = useState(() => new Date());
  const [view, setView] = useState<'day' | 'week' | 'month'>('month');
  const [events, setEvents] = useState(loadCalendarEvents);
  const [draft, setDraft] = useState<CalendarEvent | null>(null);
  const [error, setError] = useState('');
  const [fromToday, setFromToday] = useState(false);
  const editor = useRef<HTMLDialogElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const rtl = getLanguage() === 'fa';
  const Prev = rtl ? ChevronRight : ChevronLeft;
  const Next = rtl ? ChevronLeft : ChevronRight;
  const jalali = toJalali(selected);
  const first = jalaliToDate(jalali.year, jalali.month, 1);
  const nextMonth = jalali.month === 12 ? jalaliToDate(jalali.year + 1, 1, 1) : jalaliToDate(jalali.year, jalali.month + 1, 1);
  const monthLength = Math.round((Date.UTC(nextMonth.getFullYear(), nextMonth.getMonth(), nextMonth.getDate()) - Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86400000);
  const start = view === 'month' ? addDays(first, -((first.getDay() + 1) % 7)) : view === 'week' ? addDays(selected, -((selected.getDay() + 1) % 7)) : selected;
  const count = view === 'month' ? Math.ceil((((first.getDay() + 1) % 7) + monthLength) / 7) * 7 : view === 'week' ? 7 : 1;
  const days = Array.from({ length: count }, (_, index) => addDays(start, index));
  const selectedEvents = events.filter(event => event.date === dayKey(selected)).sort((a, b) => a.time.localeCompare(b.time));
  useEffect(() => { void syncCalendarReminders(loadCalendarEvents()); }, []);
  const persist = (next: CalendarEvent[], request = false) => {
    try {
      saveCalendarEvents(next);
      setEvents(next);
      void syncCalendarReminders(next, request).then(message => setError(message || ''));
      return true;
    } catch { setError('ذخیره رویداد ممکن نشد.'); return false; }
  };
  const move = (direction: number) => { if (view !== 'month') { setSelected(addDays(selected, direction * (view === 'week' ? 7 : 1))); return; } const month = jalali.month + direction; const year = jalali.year + (month < 1 ? -1 : month > 12 ? 1 : 0); setSelected(jalaliToDate(year, month < 1 ? 12 : month > 12 ? 1 : month, 1)); };
  const create = (date = selected) => {
    let notificationId: number;
    do { notificationId = 1_000_000_000 + Math.floor(Math.random() * 500_000_000); } while (events.some(event => event.notificationId === notificationId));
    const time = new Date(date);
    time.setHours(9, 0, 0, 0);
    if (time.getTime() <= Date.now() && dayKey(date) === dayKey(new Date())) time.setTime(Date.now() + 60 * 60_000);
    const onDay = dayKey(time) === dayKey(date);
    const hours = onDay ? time.getHours() : 23;
    const minutes = onDay ? time.getMinutes() : 59;
    const start = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
    setError('');
    setDraft({ id: crypto.randomUUID(), notificationId, title: '', date: dayKey(date), time: start, reminder: new Date(`${dayKey(date)}T${start}`).getTime() > Date.now() });
  };
  useEffect(() => {
    if (!todayRequest) return;
    const date = new Date();
    setSelected(date);
    if (todayRequest.add) {
      setFromToday(true);
      create(date);
    }
  }, [todayRequest]);
  useEffect(() => {
    if (draft && editor.current && !editor.current.open) {
      editor.current.showModal();
      editor.current.querySelector('input')?.focus();
    }
  }, [draft]);
  const close = () => {
    editor.current?.close();
    setDraft(null);
    setError('');
    if (fromToday) { setFromToday(false); onReturnToToday(); }
    else requestAnimationFrame(() => opener.current?.focus());
  };
  const save = () => {
    if (!draft?.title.trim() || !draft.time) return;
    if (draft.reminder && new Date(`${draft.date}T${draft.time}`).getTime() <= Date.now()) { setError('زمان یادآوری باید در آینده باشد.'); return; }
    if (persist([...events.filter(event => event.id !== draft.id), { ...draft, title: draft.title.trim() }], draft.reminder)) close();
  };
  return <PageFrame icon={CalendarDays} title={tr("تقویم")} subtitle={tr("روزهای مهم و برنامه‌های شما")}>
    <div className="rounded-3xl bg-white/90 dark:bg-slate-900/90 p-4 shadow-sm">
      <div className="flex rounded-2xl bg-slate-100 dark:bg-slate-800 p-1 mb-4">{([['day', 'روز'], ['week', 'هفته'], ['month', 'ماه']] as const).map(([value, label]) => <button type="button" key={value} onClick={() => setView(value)} className={`flex-1 py-2 rounded-xl text-sm ${view === value ? 'bg-white dark:bg-slate-700 text-rose-500 shadow-sm font-bold' : 'text-slate-500'}`}>{tr(label)}</button>)}</div>
      <div className="flex items-center justify-between mb-4"><button type="button" onClick={() => move(-1)} aria-label={tr("بازه قبلی")} className="p-2"><Prev className="w-5 h-5" /></button><button type="button" onClick={() => setSelected(new Date())} className="font-bold">{digits(jalali.day)} {getMonthName(jalali.month)} {digits(jalali.year)}</button><button type="button" onClick={() => move(1)} aria-label={tr("بازه بعدی")} className="p-2"><Next className="w-5 h-5" /></button></div>
      {view !== 'day' && <div className="grid grid-cols-7 text-center text-xs text-slate-400 mb-2">{weekdays.map(day => <span key={day}>{tr(day).slice(0, 1)}</span>)}</div>}
      <div className={`grid ${view === 'day' ? 'grid-cols-1' : 'grid-cols-7'} gap-1`}>{days.map(date => { const value = toJalali(date); const active = dayKey(date) === dayKey(selected); const hasEvents = events.some(event => event.date === dayKey(date)); return <button type="button" key={dayKey(date)} onClick={() => setSelected(date)} aria-label={`${tr(weekdays[(date.getDay() + 1) % 7])} ${digits(value.day)} ${getMonthName(value.month)}`} aria-pressed={active} className={`relative rounded-xl py-3 text-sm ${active ? 'bg-gradient-to-br from-rose-500 to-orange-500 text-white' : value.month !== jalali.month && view === 'month' ? 'text-slate-300 dark:text-slate-600' : 'text-slate-700 dark:text-slate-200'}`}>{view === 'day' ? `${tr(weekdays[(date.getDay() + 1) % 7])}، ${digits(value.day)} ${getMonthName(value.month)}` : digits(value.day)}{hasEvents && <span className={`absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full ${active ? 'bg-white' : 'bg-rose-500'}`} />}</button>; })}</div>
    </div>
    <div className="flex items-center justify-between mt-6 mb-3"><h2 className="font-bold">{tr("برنامه‌های ")}{digits(jalali.day)} {getMonthName(jalali.month)}</h2><button type="button" onClick={event => { opener.current = event.currentTarget; create(); }} className="flex items-center gap-1 rounded-xl bg-gradient-to-l from-rose-500 to-orange-500 px-3 py-2 text-sm text-white min-h-11"><Plus className="w-4 h-4" /> {tr(" افزودن")}</button></div>
    {selectedEvents.length === 0 ? <p className="text-center text-sm text-slate-400 py-8">{tr("برای این روز برنامه‌ای ثبت نشده است.")}</p> : <div className="space-y-2">{selectedEvents.map(event => <div key={event.id} className="flex items-center gap-3 rounded-2xl bg-white/90 dark:bg-slate-900/90 p-4 shadow-sm"><button type="button" onClick={click => { opener.current = click.currentTarget; setError(''); setDraft(event); }} className="flex-1 min-w-0 text-start break-words"><span className="font-semibold block">{event.title}</span><span className="text-xs text-slate-500">{digits(event.time)} {event.reminder && tr('• یادآوری فعال')}</span></button>{event.reminder && <Bell className="w-4 h-4 text-rose-400" />}<button type="button" aria-label={`${tr("حذف")}: ${event.title}`} onClick={() => persist(events.filter(item => item.id !== event.id))} className="p-2 text-slate-400"><Trash2 className="w-4 h-4" /></button></div>)}</div>}
    {error && <p role="status" className="text-sm text-rose-500 mt-3">{tr(error)}</p>}
    {draft && <dialog ref={editor} data-no-swipe aria-labelledby="event-editor-title" className="app-nav-dialog space-y-4" onClick={event => { if (isDialogBackdropClick(event)) close(); }} onCancel={event => { event.preventDefault(); close(); }}>
      <div className="app-nav-dialog-head"><h2 id="event-editor-title">{tr('رویداد تقویم')} · {digits(jalali.day)} {getMonthName(jalali.month)}</h2><button type="button" className="app-nav-icon" aria-label={tr('بستن')} onClick={close}><X size={20} aria-hidden="true" /></button></div>
      <input value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} placeholder={tr('عنوان رویداد')} aria-label={tr('عنوان رویداد')} className="w-full rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-3" />
      <TimePicker label={tr('ساعت')} value={draft.time} onChange={time => setDraft({ ...draft, time })} />
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={draft.reminder} onChange={event => setDraft({ ...draft, reminder: event.target.checked })} className="accent-rose-500" />{tr('یادآوری در زمان رویداد')}</label>
      {error && <p role="status" className="text-sm text-rose-600 dark:text-rose-300">{tr(error)}</p>}
      <button type="button" disabled={!draft.title.trim() || !draft.time} onClick={save} className="w-full rounded-2xl bg-rose-700 py-3 font-semibold text-white disabled:opacity-50">{tr('ذخیره')}</button>
    </dialog>}
  </PageFrame>;
}
