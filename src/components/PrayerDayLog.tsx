import { useState } from 'react';
import { Check, MoonStar, Undo2 } from 'lucide-react';
import { digits, tr } from '@/lib/language';
import { prayerCounts, prayers, savePrayerChange, type PrayerChange, type PrayerData } from '@/lib/prayerTracking';
import { trackingCopy } from '@/lib/trackingCopy';

export const trackingPanel = 'rounded-3xl bg-white/90 p-4 shadow-sm dark:bg-slate-900/90';

export function CountProgress({ value, max, label }: { value: number; max: number; label: string }) {
  return <div
    role="progressbar"
    aria-label={label}
    aria-valuenow={value}
    aria-valuemin={0}
    aria-valuemax={max}
    className="h-1.5 overflow-hidden rounded-full bg-rose-100 dark:bg-slate-800"
  >
    <div className="h-full rounded-full bg-rose-500 motion-safe:transition-[width] motion-safe:[transition-duration:130ms]" style={{ width: `${value / max * 100}%` }} />
  </div>;
}

export function usePrayerChanges() {
  const [lastChange, setLastChange] = useState<PrayerChange | null>(null);
  const [message, setMessage] = useState('');
  const commit = (change: PrayerChange, undo = false) => {
    try {
      if (!savePrayerChange(change)) throw new Error('Prayer log changed');
      setLastChange(undo ? null : change);
      setMessage(undo ? trackingCopy('تغییر برگردانده شد.') : trackingCopy('ثبت شد.'));
    } catch {
      setMessage(trackingCopy('ثبت نماز ممکن نشد. دوباره تلاش کنید.'));
    }
  };
  return {
    commit,
    message,
    canUndo: !!lastChange,
    undo: () => {
      if (lastChange) commit({ ...lastChange, previous: lastChange.status, status: lastChange.previous, performed: undefined }, true);
    },
  };
}

export function TrackingFeedback({ message, onUndo }: { message: string; onUndo?: () => void }) {
  return <div className="flex flex-wrap items-center justify-between gap-x-3">
    <p role="status" className="text-sm text-slate-600 dark:text-slate-300">{message}</p>
    {onUndo && <button type="button" onClick={onUndo} className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-rose-700 dark:text-rose-300">
      <Undo2 aria-hidden="true" className="size-4 rtl:-scale-x-100" />
      {trackingCopy('بازگردانی')}
    </button>}
  </div>;
}

export function PrayerDayLog({ data, date, commit }: { data: PrayerData; date: string; commit: (change: PrayerChange) => void }) {
  const { done } = prayerCounts(data, date);
  return <div className="space-y-3">
    <div className="grid grid-cols-[repeat(auto-fit,minmax(3.3rem,1fr))] gap-1.5">
      {prayers.map(prayer => {
        const previous = data.days[date]?.[prayer];
        const checked = previous === 'done';
        return <button
          key={prayer}
          type="button"
          onClick={() => commit({ date, prayer, previous, status: checked ? undefined : 'done' })}
          aria-pressed={checked}
          className={`flex min-h-14 min-w-0 flex-col items-center justify-center gap-1 rounded-2xl px-1 py-2 text-xs font-semibold [overflow-wrap:anywhere] motion-safe:transition-colors motion-safe:[transition-duration:130ms] ${checked ? 'bg-emerald-100 text-emerald-900 dark:bg-emerald-950 dark:text-emerald-300' : 'bg-rose-50 text-slate-700 dark:bg-slate-800 dark:text-slate-200'}`}
        >
          {checked ? <Check aria-hidden="true" className="size-4" /> : <MoonStar aria-hidden="true" className="size-4 opacity-70" />}
          {trackingCopy(prayer)}
        </button>;
      })}
    </div>
    <CountProgress label={trackingCopy('نمازهای ثبت‌شده')} value={done} max={prayers.length} />
    <p className="text-sm text-slate-600 dark:text-slate-300">
      {digits(done)} {tr('از')} {digits(prayers.length)} · {trackingCopy('نمازهای ثبت‌شده')}
    </p>
  </div>;
}
