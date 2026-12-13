import { useCallback, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MoonStar } from 'lucide-react';
import { daysInJalaliMonth, formatJalaliDate, getMonthName, jalaliToDate, toJalali } from '@/lib/jalali';
import { digits, tr } from '@/lib/language';
import { loadPrayerData, missedPrayers, prayerCounts, prayers } from '@/lib/prayerTracking';
import { trackingCopy } from '@/lib/trackingCopy';
import { localDay, parseLocalDay } from '@/lib/trackingDates';
import { PageFrame } from './PageFrame';
import { PrayerDayLog, trackingPanel, TrackingFeedback, usePrayerChanges } from './PrayerDayLog';
import { useLocalTrackingDay, useTrackingData } from './useTrackingData';

const weekdays = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] as const;
const shortWeekdays = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'] as const;

export function PrayerScreen({ date }: { date?: string } = {}) {
  const today = useLocalTrackingDay();
  const load = useCallback(() => loadPrayerData(today), [today]);
  const data = useTrackingData(load);
  const current = toJalali(parseLocalDay(today) ?? new Date());
  const initial = date && parseLocalDay(date);
  const [selectedDate, setSelectedDate] = useState(initial ? date : '');
  const [month, setMonth] = useState(() => {
    const shown = initial ? toJalali(initial) : current;
    return { year: shown.year, month: shown.month };
  });
  const changes = usePrayerChanges();
  const debts = useMemo(() => missedPrayers(data, today), [data, today]);
  const selected = parseLocalDay(selectedDate);
  const selectedJalali = selected ? toJalali(selected) : null;
  const count = daysInJalaliMonth(month.year, month.month);
  const leading = (jalaliToDate(month.year, month.month, 1).getDay() + 1) % 7;
  const shiftMonth = (direction: number) => setMonth(value => {
    const index = value.year * 12 + value.month - 1 + direction;
    return { year: Math.floor(index / 12), month: index % 12 + 1 };
  });
  return <PageFrame icon={MoonStar} title={tr('همراه نماز')} subtitle={trackingCopy('تاریخچه و قضا')}>
    <div className="space-y-4">
      <section className={`${trackingPanel} space-y-3`}>
        <div>
          <h2 className="font-bold">{tr('نمازهای امروز')}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{formatJalaliDate(current.year, current.month, current.day)}</p>
        </div>
        <PrayerDayLog data={data} date={today} commit={changes.commit} />
        <TrackingFeedback message={changes.message} onUndo={changes.canUndo ? changes.undo : undefined} />
      </section>
      <section className={`${trackingPanel} space-y-3`}>
        <div>
          <h2 className="font-bold">{tr('نمازهای قضا')}</h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">{tr('هر بار که قضایی خواندی، روی آن بزن.')}</p>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(3.3rem,1fr))] gap-1.5">
          {prayers.map(prayer => <button
            key={prayer}
            type="button"
            disabled={!debts[prayer].count}
            onClick={() => changes.commit({ date: debts[prayer].oldest, prayer, previous: undefined, status: 'paid', performed: localDay() })}
            aria-label={`${trackingCopy(prayer)} · ${digits(debts[prayer].count)} · ${tr('نمازهای قضا')}`}
            className="min-h-14 min-w-0 rounded-2xl bg-amber-50 px-1 py-2 text-slate-700 [overflow-wrap:anywhere] disabled:opacity-55 dark:bg-slate-800 dark:text-slate-200"
          >
            <strong className="block text-lg text-amber-700 dark:text-amber-300">{digits(debts[prayer].count)}</strong>
            <span className="text-xs">{trackingCopy(prayer)}</span>
          </button>)}
        </div>
      </section>
      <section className={`${trackingPanel} space-y-3`} aria-label={trackingCopy('تاریخچه و قضا')}>
        <div className="flex items-center justify-between gap-1 text-center">
          <button type="button" aria-label={tr('ماه قبل')} onClick={() => shiftMonth(-1)} className="grid size-11 shrink-0 place-items-center text-slate-600 dark:text-slate-300">
            <ChevronLeft aria-hidden="true" className="size-5 rtl:rotate-180" />
          </button>
          <h2 className="min-w-0 font-bold">{getMonthName(month.month)} {digits(month.year)}</h2>
          <button type="button" aria-label={tr('ماه بعد')} onClick={() => shiftMonth(1)} className="grid size-11 shrink-0 place-items-center text-slate-600 dark:text-slate-300">
            <ChevronRight aria-hidden="true" className="size-5 rtl:rotate-180" />
          </button>
        </div>
        <div className="grid grid-cols-7 gap-y-1 text-center text-xs">
          {weekdays.map((weekday, index) => <span key={weekday} aria-label={tr(weekday)}>{tr(shortWeekdays[index])}</span>)}
          {Array.from({ length: leading }, (_, index) => <span key={`blank-${index}`} />)}
          {Array.from({ length: count }, (_, index) => {
            const day = index + 1;
            const key = localDay(jalaliToDate(month.year, month.month, day));
            const tracked = key >= data.start && key <= today;
            const { done, paid } = prayerCounts(data, key);
            const settled = done + paid;
            const missed = tracked && key < today && settled < prayers.length;
            const complete = tracked && settled === prayers.length;
            const status = complete ? tr('انجام شده') : missed ? tr('نمازهای قضا') : '';
            return <button
              key={key}
              type="button"
              disabled={!tracked}
              aria-current={key === today ? 'date' : undefined}
              aria-pressed={key === selectedDate}
              aria-label={[formatJalaliDate(month.year, month.month, day), status].filter(Boolean).join(' · ')}
              onClick={() => setSelectedDate(key)}
              className={`mx-auto flex min-h-11 w-[90%] max-w-11 flex-col items-center justify-center rounded-xl ${key === today || key === selectedDate ? 'ring-2 ring-rose-400' : ''} ${missed ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' : complete ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300' : 'text-slate-600 dark:text-slate-300'}`}
            >
              <span>{digits(day)}</span>
              {tracked && done > 0 && settled < prayers.length && <span aria-hidden="true" className="size-1 rounded-full bg-emerald-600" />}
            </button>;
          })}
        </div>
        <p className="text-xs text-slate-600 dark:text-slate-300">{tr('سبز: کامل · زرد: نماز قضا باقی مانده')}</p>
        {selectedJalali && selectedDate && <div className="space-y-2 border-t border-rose-100 pt-3 dark:border-slate-800">
          <h3 className="text-sm font-semibold">{formatJalaliDate(selectedJalali.year, selectedJalali.month, selectedJalali.day)}</h3>
          <ul className="flex flex-wrap gap-2">
            {prayers.map(prayer => {
              const status = data.days[selectedDate]?.[prayer];
              const label = status === 'done' ? tr('خوانده شده') : status === 'paid' ? tr('قضا خوانده شد') : selectedDate < today && selectedDate >= data.start ? tr('قضا') : tr('ثبت نشده');
              return <li key={prayer} className="rounded-xl bg-rose-50 px-2 py-1 text-xs text-slate-700 dark:bg-slate-800 dark:text-slate-200">{trackingCopy(prayer)} · {label}</li>;
            })}
          </ul>
        </div>}
      </section>
    </div>
  </PageFrame>;
}
