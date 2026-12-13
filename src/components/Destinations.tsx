import { Bell, CalendarDays, Cake, CheckSquare, ChevronDown, ChevronLeft, ChevronRight, Flame, HeartHandshake, ListChecks, LockKeyhole, NotebookPen, Plus, type LucideIcon } from 'lucide-react';
import { tr, getLanguage } from '@/lib/language';
import { formatJalaliDate, toJalali } from '@/lib/jalali';
import { localDay } from '@/lib/habits';
import type { PaidPage } from '@/lib/navigation';
import { EventRows, useCalendarEvents } from './CalendarScreen';
import { PageFrame, PageHeading } from './PageFrame';
import { HabitTrackingSummary, PrayerTrackingSummary } from './PlanTracking';

export type ReminderFilter = 'all' | 'mine' | 'others';
export type AddKind = 'birthday' | 'person' | 'personal' | 'event';
const weekdays = ['یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه', 'شنبه'];
const control = 'min-h-11 flex items-center gap-2 rounded-2xl bg-white/95 dark:bg-slate-900/95 px-3 py-2 text-sm text-slate-700 dark:text-slate-200 shadow-sm font-semibold';

export const paidLabels = { notes: 'یادداشت‌ها', lists: 'لیست‌ها', tasks: 'کارها', habits: 'عادت‌ها' };
const paidIcons = { notes: NotebookPen, lists: ListChecks, tasks: CheckSquare, habits: Flame };
const addOptions = [
  { kind: 'birthday', title: 'تولد', icon: Cake },
  { kind: 'person', title: 'احوال‌پرسی', icon: HeartHandshake },
  { kind: 'personal', title: 'یادآور شخصی', icon: Bell },
  { kind: 'event', title: 'رویداد تقویم', icon: CalendarDays },
] as const;

export function RemindersHeader({ filter, onFilter, onAdd }: {
  filter: ReminderFilter; onFilter: (filter: ReminderFilter) => void; onAdd: (trigger: HTMLElement) => void;
}) {
  return <>
    <PageHeading icon={Bell} title={tr('یادآورها')} subtitle={tr('تولد، احوال‌پرسی و یادآورهای شخصی')} />
    <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
      <div role="group" aria-label={tr('نوع یادآور')} className="flex flex-wrap gap-1 rounded-2xl bg-white/95 dark:bg-slate-900/95 p-1 shadow-sm">
        {([['all', 'همه'], ['mine', 'برای خودم'], ['others', 'برای دیگران']] as const).map(([value, label]) =>
          <button key={value} type="button" aria-pressed={filter === value} className={`min-h-11 rounded-xl px-3 py-2 text-sm font-semibold ${filter === value ? 'bg-rose-700 text-white' : 'text-slate-700 dark:text-slate-200'}`} onClick={() => onFilter(value)}>{tr(label)}</button>)}
      </div>
      <button type="button" className="min-h-11 flex items-center gap-2 rounded-2xl bg-rose-700 px-3 py-2 text-sm font-semibold text-white" onClick={event => onAdd(event.currentTarget)}><Plus size={18} aria-hidden="true" />{tr('افزودن')}</button>
    </div>
  </>;
}

export function AddMenu({ includeEvent, onPick }: {
  includeEvent: boolean; onPick: (kind: AddKind, trigger: HTMLElement) => void;
}) {
  return <PageFrame icon={Plus} title={tr('افزودن')} subtitle={tr('نوع یادآور را انتخاب کنید.')}>
    <div className="space-y-2">{addOptions.filter(option => includeEvent || option.kind !== 'event').map(({ kind, title, icon: Icon }) =>
      <button key={kind} type="button" className={`${control} w-full text-start`} onClick={event => onPick(kind, event.currentTarget)}><Icon className="size-5 text-rose-600 dark:text-rose-300" aria-hidden="true" />{tr(title)}</button>)}
    </div>
  </PageFrame>;
}

export function PersonalReminders({ showEmpty, onOpen }: {
  showEmpty: boolean; onOpen: (id: string, trigger: HTMLElement) => void;
}) {
  const events = useCalendarEvents().filter(event => event.kind === 'personal').sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  if (!events.length && !showEmpty) return null;
  return <section className="space-y-3" aria-labelledby="personal-reminders-title">
    <h2 id="personal-reminders-title" className="text-base font-bold">{tr('یادآورهای شخصی')}</h2>
    {events.length ? <EventRows events={events} onOpen={onOpen} showDate /> : <p className="py-3 text-sm text-slate-600 dark:text-slate-400">{tr('هنوز یادآور شخصی ثبت نشده است.')}</p>}
  </section>;
}

function PlanEntry({ icon: Icon, label, locked, onOpen }: {
  icon: LucideIcon; label: string; locked?: boolean; onOpen: (trigger: HTMLElement) => void;
}) {
  const Chevron = getLanguage() === 'fa' ? ChevronLeft : ChevronRight;
  return <button type="button" className={`${control} w-full justify-between text-start`} onClick={event => onOpen(event.currentTarget)}>
    <span className="flex min-w-0 items-center gap-2"><Icon className="size-5 shrink-0 text-rose-600 dark:text-rose-300" aria-hidden="true" />{tr(label)}</span>
    {locked ? <span className="flex shrink-0 items-center gap-1 text-xs text-slate-600 dark:text-slate-400"><LockKeyhole size={14} aria-hidden="true" />{tr('پیش‌نمایش')}</span> : <Chevron className="size-4 shrink-0" aria-hidden="true" />}
  </button>;
}

export function DailyPlan({ date, owns, onCalendar, onNotebook, onPrayer, onPaid, onOpenEvent, onOpenHabit, onAddEvent }: {
  date: string; owns: (page: PaidPage) => boolean;
  onCalendar: (trigger: HTMLElement) => void; onNotebook: (trigger: HTMLElement) => void;
  onPrayer: (trigger?: HTMLElement) => void; onPaid: (page: PaidPage, trigger?: HTMLElement) => void;
  onOpenEvent: (id: string, trigger: HTMLElement) => void; onOpenHabit: (id: string) => void;
  onAddEvent: (trigger: HTMLElement) => void;
}) {
  const selected = new Date(`${date}T12:00:00`);
  const jalali = toJalali(selected);
  const calendar = useCalendarEvents().filter(event => event.date === date).sort((a, b) => a.time.localeCompare(b.time));
  const dateLabel = `${tr(weekdays[selected.getDay()])}، ${formatJalaliDate(jalali.year, jalali.month, jalali.day)}`;
  const active = () => document.activeElement instanceof HTMLElement ? document.activeElement : undefined;
  return <PageFrame icon={CalendarDays} title={tr('برنامه روزانه')} subtitle={date === localDay() ? tr('امروز') : tr('برنامه روز انتخاب‌شده')}>
    <div className="mb-4 flex flex-wrap items-center gap-2">
      <button type="button" aria-label={`${tr('انتخاب تاریخ')} · ${dateLabel}`} className={`${control} flex-1`} onClick={event => onCalendar(event.currentTarget)}>
        <CalendarDays size={18} className="shrink-0 text-rose-600 dark:text-rose-300" aria-hidden="true" /><span className="flex-1 text-start">{dateLabel}</span><ChevronDown size={16} className="shrink-0" aria-hidden="true" />
      </button>
      <button type="button" className={control} onClick={event => onNotebook(event.currentTarget)}><NotebookPen size={18} className="shrink-0 text-rose-600 dark:text-rose-300" aria-hidden="true" />{tr('دفترچه')}</button>
    </div>
    <section className="space-y-3 mb-4" aria-labelledby="plan-agenda-heading">
      <div className="flex flex-wrap items-center justify-between gap-2"><h2 id="plan-agenda-heading" className="font-bold">{tr('زمان‌بندی روز')}</h2>
        <button type="button" className={`${control} text-rose-700 dark:text-rose-300`} onClick={event => onAddEvent(event.currentTarget)}><Plus size={16} aria-hidden="true" />{tr('افزودن رویداد')}</button></div>
      {calendar.length ? <EventRows events={calendar} onOpen={onOpenEvent} /> : <p className="py-2 text-sm text-slate-600 dark:text-slate-400">{tr('برای این روز برنامه‌ای ثبت نشده است.')}</p>}
    </section>
    <div className="space-y-3">
      <PrayerTrackingSummary date={date} onOpen={() => onPrayer(active())} />
      <PlanEntry icon={CheckSquare} label={paidLabels.tasks} locked={!owns('tasks')} onOpen={trigger => onPaid('tasks', trigger)} />
      {owns('habits')
        ? <HabitTrackingSummary date={date} onOpen={() => onPaid('habits', active())} onHabit={onOpenHabit} />
        : <PlanEntry icon={Flame} label={paidLabels.habits} locked onOpen={trigger => onPaid('habits', trigger)} />}
    </div>
  </PageFrame>;
}

export function Notebook({ owns, onOpen }: { owns: (page: PaidPage) => boolean; onOpen: (page: PaidPage, trigger: HTMLElement) => void }) {
  return <PageFrame icon={NotebookPen} title={tr('دفترچه')} subtitle={tr('یادداشت‌ها و لیست‌ها')}>
    <div className="space-y-3">{(['notes', 'lists'] as const).map(page => <PlanEntry key={page} icon={paidIcons[page]} label={paidLabels[page]} locked={!owns(page)} onOpen={trigger => onOpen(page, trigger)} />)}</div>
  </PageFrame>;
}

export function LockedPage({ page, pending, onStore }: { page: PaidPage; pending: boolean; onStore: (trigger: HTMLElement) => void }) {
  return <PageFrame icon={paidIcons[page]} title={tr(paidLabels[page])} subtitle={tr(pending ? 'در حال بررسی دسترسی…' : 'این بخش با خرید تکی یا نسخه کامل فعال می‌شود.')}>
    {!pending && <button className={control} type="button" onClick={event => onStore(event.currentTarget)}><LockKeyhole size={16} aria-hidden="true" />{tr('باز کردن فروشگاه')}</button>}
  </PageFrame>;
}
