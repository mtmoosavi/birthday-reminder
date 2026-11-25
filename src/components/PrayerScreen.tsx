import { readData, writeData } from '@/lib/backupStorage';
import { tr, getLanguage } from '@/lib/language';
import { useEffect, useMemo, useState } from 'react';
import { Check, ChevronLeft, ChevronRight, MoonStar, Sparkles } from 'lucide-react';
import { formatJalaliDate, getMonthName, jalaliToDate, toJalali } from '@/lib/jalali';
import { PageFrame } from './PageFrame';

const prayers = ['صبح', 'ظهر', 'عصر', 'مغرب', 'عشا'] as const;
type Prayer = typeof prayers[number];
type Day = Partial<Record<Prayer, 'done' | 'paid'>>;
interface PrayerData { start: string; days: Record<string, Day> }
const KEY = 'prayer-tracker';
const dateKey = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
const dateFromKey = (key: string) => { const [year, month, day] = key.split('-').map(Number); return new Date(year, month - 1, day, 12); };
function readPrayerData(): PrayerData {
  const today = dateKey(new Date());
  try { const data = JSON.parse(readData(KEY) || 'null'); if (data && typeof data.start === 'string' && data.days && typeof data.days === 'object') return data; } catch { /* Start a new tracker if saved data is invalid. */ }
  return { start: today, days: {} };
}
function feedback() { if ('vibrate' in navigator) navigator.vibrate(25); }

export function PrayerScreen() {
  const [data, setData] = useState(readPrayerData);
  const [today, setToday] = useState(() => dateKey(new Date()));
  const [wave, setWave] = useState('');
  const [selectedDate, setSelectedDate] = useState('');
  const current = toJalali(dateFromKey(today));
  const [month, setMonth] = useState(() => ({ year: current.year, month: current.month }));
  useEffect(() => { writeData(KEY, JSON.stringify(data)); }, [data]);
  useEffect(() => { const update = () => setToday(dateKey(new Date())); const timer = window.setInterval(update, 30_000); document.addEventListener('visibilitychange', update); return () => { clearInterval(timer); document.removeEventListener('visibilitychange', update); }; }, []);
  const debts = useMemo(() => {
    const result = Object.fromEntries(prayers.map((prayer) => [prayer, [] as string[]])) as Record<Prayer, string[]>;
    for (const date = dateFromKey(data.start); dateKey(date) < today; date.setDate(date.getDate() + 1)) { const key = dateKey(date); for (const prayer of prayers) if (!data.days[key]?.[prayer]) result[prayer].push(key); }
    return result;
  }, [data, today]);
  const pulse = (key: string) => { feedback(); setWave(''); requestAnimationFrame(() => setWave(key)); };
  const toggle = (prayer: Prayer) => { pulse(`today-${prayer}`); setData((previous) => { const day = { ...previous.days[today] }; if (day[prayer] === 'done') delete day[prayer]; else day[prayer] = 'done'; return { ...previous, days: { ...previous.days, [today]: day } }; }); };
  const pay = (prayer: Prayer) => { const date = debts[prayer][0]; if (!date) return; pulse(`debt-${prayer}`); setData((previous) => ({ ...previous, days: { ...previous.days, [date]: { ...previous.days[date], [prayer]: 'paid' } } })); };
  const shiftMonth = (direction: number) => setMonth((value) => { const date = value.year * 12 + value.month - 1 + direction; return { year: Math.floor(date / 12), month: date % 12 + 1 }; });
  const first = jalaliToDate(month.year, month.month, 1);
  const next = month.month === 12 ? jalaliToDate(month.year + 1, 1, 1) : jalaliToDate(month.year, month.month + 1, 1);
  const count = Math.round((Date.UTC(next.getFullYear(), next.getMonth(), next.getDate()) - Date.UTC(first.getFullYear(), first.getMonth(), first.getDate())) / 86400000);
  const leading = (first.getDay() + 1) % 7;
  return <PageFrame icon={MoonStar} title={tr("همراه نماز")} subtitle={tr("هر روز، فرصتی برای آرامش")}>
    <section className="rounded-3xl bg-white/90 dark:bg-slate-900/90 p-5 shadow-lg shadow-rose-100/70 dark:shadow-none"><div className="flex items-center justify-between mb-4"><div><h2 className="font-bold text-slate-800 dark:text-slate-100">{tr("نمازهای امروز")}</h2><p className="text-xs text-slate-400 mt-1">{formatJalaliDate(current.year, current.month, current.day)}</p></div><Sparkles className="w-5 h-5 text-amber-400"/></div><div className="grid grid-cols-5 gap-2">{prayers.map((prayer) => { const done = data.days[today]?.[prayer] === 'done'; return <button key={prayer} onClick={() => toggle(prayer)} aria-pressed={done} className={`prayer-button relative overflow-hidden flex flex-col items-center gap-2 py-3 rounded-2xl text-xs font-semibold transition-all active:scale-95 ${done ? 'bg-emerald-500 text-white shadow-md shadow-emerald-200 dark:shadow-none' : 'bg-rose-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300'}`}>{wave === `today-${prayer}` && <span className="prayer-wave"/>}<span className={`w-7 h-7 rounded-full flex items-center justify-center ${done ? 'bg-white/20' : 'bg-white dark:bg-slate-700 text-rose-300'}`}>{done ? <Check className="w-4 h-4"/> : <MoonStar className="w-4 h-4"/>}</span>{tr(prayer)}</button>; })}</div><p className="text-xs text-slate-400 mt-4">{tr("با لمس هر نماز، انجام آن را ثبت کن.")}</p></section>
    <section className="mt-5 rounded-3xl bg-white/90 dark:bg-slate-900/90 p-5 shadow-lg shadow-rose-100/70 dark:shadow-none"><h2 className="font-bold text-slate-800 dark:text-slate-100">{tr("نمازهای قضا")}</h2><p className="text-xs text-slate-400 mt-1 mb-4">{tr("هر بار که قضایی خواندی، روی آن بزن.")}</p><div className="grid grid-cols-5 gap-2">{prayers.map((prayer) => <button key={prayer} disabled={!debts[prayer].length} onClick={() => pay(prayer)} aria-label={`ثبت یک نماز قضای ${prayer}، ${debts[prayer].length} باقی مانده`} className="prayer-button relative overflow-hidden rounded-2xl py-3 bg-amber-50 dark:bg-slate-800 text-slate-600 dark:text-slate-300 disabled:opacity-55 active:scale-95 transition-all">{wave === `debt-${prayer}` && <span className="prayer-wave"/>}<strong className="block text-xl text-amber-600 dark:text-amber-400">{debts[prayer].length.toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US')}</strong><span className="text-xs">{tr(prayer)}</span></button>)}</div></section>
    <section className="mt-5 rounded-3xl bg-white/90 dark:bg-slate-900/90 p-5 shadow-lg shadow-rose-100/70 dark:shadow-none"><div className="flex items-center justify-between mb-4"><button aria-label={tr("ماه قبل")} onClick={() => shiftMonth(-1)} className="p-2 text-slate-400"><ChevronRight className="w-5 h-5"/></button><h2 className="font-bold text-slate-800 dark:text-slate-100">{getMonthName(month.month)} {month.year.toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US', { useGrouping: false })}</h2><button aria-label={tr("ماه بعد")} onClick={() => shiftMonth(1)} className="p-2 text-slate-400"><ChevronLeft className="w-5 h-5"/></button></div><div className="grid grid-cols-7 text-center gap-y-2 text-xs"><div>{tr("ش")}</div><div>{tr("ی")}</div><div>{tr("د")}</div><div>{tr("س")}</div><div>{tr("چ")}</div><div>{tr("پ")}</div><div>{tr("ج")}</div>{Array.from({ length: leading }, (_, index) => <span key={`blank-${index}`}/>)}{Array.from({ length: count }, (_, index) => { const date = jalaliToDate(month.year, month.month, index + 1); const key = dateKey(date); const tracked = key >= data.start && key <= today; const done = prayers.filter((prayer) => data.days[key]?.[prayer] === 'done').length; const settled = prayers.filter((prayer) => data.days[key]?.[prayer]).length; const missed = tracked && key < today && settled < 5; return <button key={key} disabled={!tracked} onClick={() => setSelectedDate(key)} aria-label={`${index + 1} ${getMonthName(month.month)}`} className={`h-9 w-9 mx-auto rounded-xl flex flex-col items-center justify-center ${key === today || key === selectedDate ? 'ring-2 ring-rose-400' : ''} ${missed ? 'bg-amber-100 text-amber-700 dark:bg-amber-500/20 dark:text-amber-300' : settled === 5 ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/20 dark:text-emerald-300' : 'text-slate-500 dark:text-slate-400'}`}><span>{(index + 1).toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US')}</span>{tracked && done > 0 && settled < 5 && <span className="w-1 h-1 rounded-full bg-emerald-500"/>}</button>; })}</div><p className="text-xs text-slate-400 mt-4">{tr("سبز: کامل · زرد: نماز قضا باقی مانده")}</p>{selectedDate && <div className="mt-4 pt-4 border-t border-slate-100 dark:border-slate-700"><p className="text-sm font-semibold text-slate-700 dark:text-slate-200 mb-2">{(() => { const date = toJalali(dateFromKey(selectedDate)); return formatJalaliDate(date.year, date.month, date.day); })()}</p><div className="flex flex-wrap gap-2">{prayers.map((prayer) => <span key={prayer} className="text-xs rounded-xl bg-slate-50 dark:bg-slate-800 px-2 py-1 text-slate-600 dark:text-slate-300">{prayer}: {data.days[selectedDate]?.[prayer] === 'done' ? tr('خوانده شده') : data.days[selectedDate]?.[prayer] === 'paid' ? tr('قضا خوانده شد') : selectedDate === today ? tr('ثبت نشده') : tr('قضا')}</span>)}</div></div>}</section>
  </PageFrame>;
}
