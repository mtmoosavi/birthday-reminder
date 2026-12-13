import { useCallback, useMemo, useState } from 'react';
import { Check, ChevronRight, Flame, MoonStar } from 'lucide-react';
import { activityProgress } from '@/lib/activityProgress';
import { readData } from '@/lib/backupStorage';
import { habitGoal } from '@/lib/habitInsights';
import { loadHabits } from '@/lib/habits';
import { formatJalaliDate, toJalali } from '@/lib/jalali';
import { digits, tr } from '@/lib/language';
import { loadPeople } from '@/lib/people';
import { loadPrayerData, prayerCounts, prayers } from '@/lib/prayerTracking';
import { trackingCopy } from '@/lib/trackingCopy';
import { parseLocalDay } from '@/lib/trackingDates';
import { PageFrame } from './PageFrame';
import { CountProgress, PrayerDayLog, trackingPanel, TrackingFeedback, usePrayerChanges } from './PrayerDayLog';
import { useLocalTrackingDay, useTrackingData } from './useTrackingData';

const dayLabel = (key: string, short = false) => {
  const date = parseLocalDay(key);
  if (!date) return key;
  const jalali = toJalali(date);
  return short ? digits(jalali.day) : formatJalaliDate(jalali.year, jalali.month, jalali.day);
};

const actionClass = 'inline-flex min-h-11 items-center gap-1 text-start text-sm font-semibold text-rose-700 dark:text-rose-300';

export function PrayerTrackingSummary({ date, onOpen }: { date: string; onOpen: () => void }) {
  const today = useLocalTrackingDay();
  const load = useCallback(() => loadPrayerData(today), [today]);
  const data = useTrackingData(load);
  const changes = usePrayerChanges();
  const { done, paid } = prayerCounts(data, date);
  return <section className={`${trackingPanel} space-y-2`} aria-label={trackingCopy('ثبت نماز')}>
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <h2 className="flex items-center gap-2 text-sm font-bold">
        <MoonStar className="size-4 text-rose-600 dark:text-rose-300" aria-hidden="true" /> {trackingCopy('ثبت نماز')}
      </h2>
      <button type="button" className={actionClass} onClick={onOpen}>
        {trackingCopy('تاریخچه و قضا')} <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
      </button>
    </div>
    {date === today && <>
      <PrayerDayLog data={data} date={date} commit={changes.commit} />
      <TrackingFeedback message={changes.message} onUndo={changes.canUndo ? changes.undo : undefined} />
    </>}
    {date < today && <p className="text-sm text-slate-600 dark:text-slate-300">
      {digits(done)} {tr('از')} {digits(prayers.length)} · {trackingCopy('نمازهای ثبت‌شده')}
      {paid > 0 && <> · {digits(paid)} {tr('قضا خوانده شد')}</>}
    </p>}
  </section>;
}

export function HabitTrackingSummary({ date, onOpen, onHabit, summaryOnly = false }: {
  date: string;
  onOpen: () => void;
  onHabit?: (id: string) => void;
  summaryOnly?: boolean;
}) {
  const habits = useTrackingData(loadHabits);
  const today = useLocalTrackingDay();
  const eligible = habits.filter(habit => !habit.startDate || habit.startDate <= date);
  const complete = eligible.filter(habit => (habit.counts[date] ?? 0) >= habitGoal(habit, date)).length;
  return <section className={`${trackingPanel} space-y-2`} aria-label={tr('عادت‌ها')}>
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      <h2 className="flex items-center gap-2 text-sm font-bold">
        <Flame aria-hidden="true" className="size-4 text-rose-600 dark:text-rose-300" /> {tr('عادت‌ها')}
      </h2>
      <button type="button" className={actionClass} onClick={onOpen}>
        {trackingCopy('عادت‌ها را مدیریت کنید')} <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
      </button>
    </div>
    {habits.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-300">{tr('هنوز عادتی اضافه نشده است.')}</p>}
    {eligible.length > 0 && date <= today && <>
      <CountProgress label={trackingCopy('عادت‌های انجام‌شده')} value={complete} max={eligible.length} />
      <p className="text-sm text-slate-600 dark:text-slate-300">
        {digits(complete)} {tr('از')} {digits(eligible.length)} · {trackingCopy('عادت‌های انجام‌شده')}
      </p>
    </>}
    {!summaryOnly && eligible.length > 0 && <ul className="divide-y divide-rose-100 dark:divide-slate-800">
      {eligible.map(habit => <li key={habit.id}>
        <button type="button" className="flex min-h-11 w-full items-center justify-between gap-2 py-2 text-start" onClick={() => onHabit ? onHabit(habit.id) : onOpen()}>
          <span className="min-w-0 break-words text-sm font-semibold">{habit.title}</span>
          {date <= today && <span className="shrink-0 text-sm text-slate-600 dark:text-slate-300">
            {digits(habit.counts[date] ?? 0)} {tr('از')} {digits(habitGoal(habit, date))}
          </span>}
          <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-rose-700 rtl:rotate-180 dark:text-rose-300" />
        </button>
      </li>)}
    </ul>}
  </section>;
}

function loadCompletedTaskDays(): string[] {
  try {
    const tasks = JSON.parse(readData('extra-tasks') ?? '[]');
    if (!Array.isArray(tasks)) return [];
    return tasks.flatMap(task => task?.done && typeof task.completedDay === 'string' ? [task.completedDay] : []);
  } catch {
    return [];
  }
}

function useActivityProgress({ includeHabits, includeTasks }: { includeHabits?: boolean; includeTasks?: boolean }) {
  const today = useLocalTrackingDay();
  const prayer = useTrackingData(loadPrayerData);
  const habits = useTrackingData(loadHabits);
  const contacts = useTrackingData(loadPeople);
  const tasks = useTrackingData(loadCompletedTaskDays);
  return useMemo(() => activityProgress(
    prayer,
    includeHabits ? habits : [],
    today,
    contacts.flatMap(contact => Array.isArray(contact.completedDays) ? [...new Set(contact.completedDays)] : []),
    includeTasks ? tasks : [],
  ), [prayer, habits, contacts, tasks, today, includeHabits, includeTasks]);
}

function SevenDayStrip({ week }: { week: ReturnType<typeof activityProgress>['week'] }) {
  return <div className="grid grid-cols-7 gap-1" role="list" aria-label={trackingCopy('فعالیت هفت روز گذشته')}>
    {week.map(({ date, active }) => <div
      key={date}
      role="listitem"
      aria-label={`${dayLabel(date)} · ${trackingCopy(active ? 'روز فعال' : 'بدون فعالیت ثبت‌شده')}`}
      className="flex min-w-0 flex-col items-center gap-1"
    >
      <span className={`grid h-5 w-full max-w-8 place-items-center rounded-lg motion-safe:transition-colors motion-safe:[transition-duration:130ms] ${active ? 'bg-rose-600 text-white dark:bg-rose-800 dark:text-rose-50' : 'bg-rose-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'}`}>
        {active && <Check aria-hidden="true" className="size-3.5" />}
      </span>
      <span aria-hidden="true" className="text-[0.65rem] text-slate-600 dark:text-slate-300">{dayLabel(date, true)}</span>
    </div>)}
  </div>;
}

export function ActivityProgressStrip({ onOpen, includeHabits, includeTasks }: {
  onOpen: () => void;
  includeHabits?: boolean;
  includeTasks?: boolean;
}) {
  const progress = useActivityProgress({ includeHabits, includeTasks });
  const activeDays = progress.week.filter(day => day.active).length;
  return <section className={`${trackingPanel} space-y-2`} aria-label={trackingCopy('فعالیت هفت روز گذشته')}>
    <div className="flex flex-wrap items-center justify-between gap-x-2">
      <p className="text-sm text-slate-700 dark:text-slate-300" title={trackingCopy('روزهای فعال در هفت روز گذشته')}>
        {digits(activeDays)} {tr('از')} {digits(7)} · {trackingCopy('روزهای فعال شما')}
      </p>
      <button type="button" className={actionClass} onClick={onOpen}>
        {trackingCopy('روند من')} <ChevronRight aria-hidden="true" className="size-4 rtl:rotate-180" />
      </button>
    </div>
    <SevenDayStrip week={progress.week} />
  </section>;
}

function Blossom({ full }: { full: boolean }) {
  return <span aria-hidden="true" className="relative grid size-10 shrink-0 place-items-center rounded-2xl bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300">
    <span className="absolute h-5 w-3 -translate-y-1 -rotate-[36deg] rounded-full bg-current" />
    {full && <>
      <span className="absolute h-5 w-3 translate-y-0.5 rounded-full bg-current" />
      <span className="absolute h-5 w-3 -translate-y-1 rotate-[36deg] rounded-full bg-current" />
      <span className="absolute size-1.5 translate-y-1 rounded-full bg-rose-100 dark:bg-rose-950" />
    </>}
  </span>;
}

export function ActivityProgressScreen({ includeHabits, includeTasks }: { includeHabits?: boolean; includeTasks?: boolean }) {
  const progress = useActivityProgress({ includeHabits, includeTasks });
  const [visible, setVisible] = useState(14);
  const milestones = [
    { title: trackingCopy('اولین روز فعال'), date: progress.firstDay, full: false },
    { title: trackingCopy('هفت روز پیاپی'), date: progress.sevenDays, full: true },
  ].filter(item => item.date);
  return <PageFrame icon={Flame} title={trackingCopy('روند من')} subtitle={trackingCopy('روزهای فعال شما')}>
    <div className="space-y-4">
      <section className={`${trackingPanel} space-y-4`} aria-label={trackingCopy('فعالیت هفت روز گذشته')}>
        <div className="grid grid-cols-2 gap-3">
          {[[tr('پیاپی فعلی'), progress.current], [tr('بهترین پیاپی'), progress.best]].map(([label, number]) => <div key={label} className="min-w-0 rounded-2xl bg-rose-50 p-3 dark:bg-slate-800">
            <p className="text-xs text-slate-600 dark:text-slate-300">{label}</p>
            <strong className="text-xl font-bold text-rose-700 dark:text-rose-300">{digits(number)}</strong>
          </div>)}
        </div>
        <SevenDayStrip week={progress.week} />
      </section>
      {!!milestones.length && <section className={trackingPanel}>
        <h2 className="mb-3 text-sm font-bold">{trackingCopy('نشان‌ها')}</h2>
        <ul className="space-y-3">
          {milestones.map(({ title, date, full }) => <li key={title} className="flex items-center gap-3">
            <Blossom full={full} />
            <div>
              <p className="text-sm font-semibold">{title}</p>
              <p className="text-xs text-slate-600 dark:text-slate-300">{dayLabel(date!)}</p>
            </div>
          </li>)}
        </ul>
      </section>}
      <section className={trackingPanel}>
        <h2 className="mb-2 text-sm font-bold">{trackingCopy('روزهای ثبت‌شده')}</h2>
        {progress.history.length === 0 && <p className="text-sm text-slate-600 dark:text-slate-300">
          {trackingCopy(includeHabits ? 'برای آغاز، یک نماز یا عادت را ثبت کنید.' : 'با ثبت اولین نماز، روند شما آغاز می‌شود.')}
        </p>}
        <ul className="divide-y divide-rose-100 dark:divide-slate-800">
          {progress.history.slice(0, visible).map(([date, activity]) => <li key={date} className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1 py-3">
            <h3 className="text-sm font-semibold">{dayLabel(date)}</h3>
            <p className="text-sm text-slate-600 dark:text-slate-300">
              {[
                [activity.prayers, trackingCopy('نمازهای ثبت‌شده')],
                [activity.habits, trackingCopy('عادت‌های ثبت‌شده')],
                [activity.tasks, trackingCopy('کارهای انجام‌شده')],
                [activity.contacts, trackingCopy('تماس‌ها و دیدارهای ثبت‌شده')],
              ].filter(([amount]) => Number(amount) > 0).map(([amount, label]) => `${label} (${digits(amount)})`).join(' · ')}
            </p>
          </li>)}
        </ul>
        {progress.history.length > visible && <button type="button" className={actionClass} onClick={() => setVisible(visible + 14)}>{trackingCopy('نمایش روزهای بیشتر')}</button>}
      </section>
    </div>
  </PageFrame>;
}
