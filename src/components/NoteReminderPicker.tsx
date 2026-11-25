import { tr, digits, getLanguage } from '@/lib/language';
import { useState } from 'react';
import { createPortal } from 'react-dom';
import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import { getMonthName, jalaliToDate, toJalali } from '@/lib/jalali';
import type { NoteRepeat } from '@/lib/noteReminders';

const weekdays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
const pad = (value: number) => String(value).padStart(2, '0');
const localValue = (date: Date) => `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}`;

export function NoteReminderPicker({ reminder, repeat, onApply, onClose }: { reminder?: string; repeat?: NoteRepeat; onApply: (reminder: string | undefined, repeat: NoteRepeat) => void; onClose: () => void }) {
  const parsed = reminder ? new Date(reminder) : new Date(Date.now() + 60 * 60 * 1000);
  const initial = Number.isFinite(parsed.getTime()) ? parsed : new Date(Date.now() + 60 * 60 * 1000);
  const [selected, setSelected] = useState(() => toJalali(initial));
  const [month, setMonth] = useState(() => { const date = toJalali(initial); return { year: date.year, month: date.month }; });
  const [time, setTime] = useState(`${pad(initial.getHours())}:${pad(initial.getMinutes())}`);
  const [frequency, setFrequency] = useState<NoteRepeat>(repeat || 'once');
  const [error, setError] = useState('');
  const first = jalaliToDate(month.year, month.month, 1);
  const next = month.month === 12 ? jalaliToDate(month.year + 1, 1, 1) : jalaliToDate(month.year, month.month + 1, 1);
  const days = Math.round((Date.UTC(next.getFullYear(), next.getMonth(), next.getDate()) - Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86400000);
  const offset = (first.getDay() + 1) % 7;
  const shift = (amount: number) => setMonth(current => { const date = current.year * 12 + current.month - 1 + amount; return { year: Math.floor(date / 12), month: date % 12 + 1 }; });
  const apply = () => {
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) { setError('ساعت معتبری انتخاب کنید.'); return; }
    const date = jalaliToDate(selected.year, selected.month, selected.day);
    const [hour, minute] = time.split(':').map(Number); date.setHours(hour, minute, 0, 0);
    const now = new Date();
    if (date.getTime() <= now.getTime()) { setError('زمان یادآوری باید در آینده باشد.'); return; }
    if (frequency !== 'once') {
      const closest = new Date(now); closest.setSeconds(0, 0); closest.setHours(hour, minute, 0, 0);
      if (frequency === 'weekly') closest.setDate(closest.getDate() + (date.getDay() - closest.getDay() + 7) % 7);
      if (closest.getTime() <= now.getTime()) closest.setDate(closest.getDate() + (frequency === 'daily' ? 1 : 7));
      if (date.getTime() !== closest.getTime()) { setError(frequency === 'daily' ? 'برای تکرار روزانه، اولین زمان پیش رو را انتخاب کنید.' : 'برای تکرار هفتگی، اولین روز پیش رو را انتخاب کنید.'); return; }
    }
    onApply(localValue(date), frequency);
  };
  return createPortal(<div className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50" onClick={onClose}><section dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-label={tr("تنظیم یادآوری")} onClick={event => event.stopPropagation()} className="w-full max-w-md max-h-[90vh] overflow-y-auto rounded-t-3xl bg-white dark:bg-slate-900 p-5 shadow-xl">
    <div className="flex items-center justify-between mb-4"><h2 className="font-bold">{tr("یادآوری")}</h2><button type="button" aria-label={tr("بستن یادآوری")} onClick={onClose} className="p-2 text-slate-500"><X className="w-5 h-5" /></button></div>
    <div className="flex items-center justify-between mb-3"><button type="button" aria-label={tr("ماه قبل")} onClick={() => shift(-1)} className="p-2 text-slate-500"><ChevronRight className="w-5 h-5" /></button><strong>{getMonthName(month.month)} {month.year.toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US', { useGrouping: false })}</strong><button type="button" aria-label={tr("ماه بعد")} onClick={() => shift(1)} className="p-2 text-slate-500"><ChevronLeft className="w-5 h-5" /></button></div>
    <div className="grid grid-cols-7 gap-1 text-center text-sm">{weekdays.map((day, index) => <span key={index} className="py-2 text-xs text-slate-400">{tr(day)}</span>)}{Array.from({ length: offset }, (_, index) => <span key={`empty-${index}`} />)}{Array.from({ length: days }, (_, index) => { const day = index + 1; const active = selected.year === month.year && selected.month === month.month && selected.day === day; return <button type="button" key={day} aria-label={`${digits(day)} ${getMonthName(month.month)} ${digits(month.year)}`} aria-pressed={active} onClick={() => { setSelected({ ...month, day }); setError(''); }} className={`h-10 rounded-xl ${active ? 'bg-gradient-to-br from-rose-500 to-orange-500 text-white' : 'text-slate-700 dark:text-slate-200 hover:bg-rose-50 dark:hover:bg-slate-800'}`}>{day.toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US')}</button>; })}</div>
    <div className="grid grid-cols-2 gap-3 mt-4"><label className="text-sm text-slate-600 dark:text-slate-300">{tr("ساعت")}<input type="time" value={time} onInput={event => setTime(event.currentTarget.value)} className="w-full mt-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-3" /></label><label className="text-sm text-slate-600 dark:text-slate-300">{tr("تکرار")}<select value={frequency} onChange={event => setFrequency(event.target.value as NoteRepeat)} className="w-full mt-2 rounded-xl bg-slate-100 dark:bg-slate-800 p-3"><option value="once">{tr("بدون تکرار")}</option><option value="daily">{tr("هر روز")}</option><option value="weekly">{tr("هر هفته")}</option></select></label></div>
    {frequency !== 'once' && <p className="mt-3 text-xs text-slate-500">{tr("تکرار از اولین زمان پیش روی انتخاب‌شده شروع می‌شود.")}</p>}
    {error && <p role="alert" className="mt-3 text-sm text-rose-500">{tr(error)}</p>}
    <button type="button" onClick={apply} className="bounce-button w-full mt-4 rounded-2xl bg-gradient-to-l from-rose-500 to-orange-500 py-3 text-white font-semibold">{tr("ثبت یادآوری")}</button>
    {reminder && <button type="button" onClick={() => onApply(undefined, 'once')} className="w-full py-3 text-sm text-rose-500">{tr("حذف یادآوری")}</button>}
  </section></div>, document.body);
}
