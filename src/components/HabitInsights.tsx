import { habitInsights } from '@/lib/habitInsights';
import type { Habit } from '@/lib/habits';
import { formatJalaliDate, toJalali } from '@/lib/jalali';
import { digits, tr } from '@/lib/language';

export function HabitInsights({ habit }: { habit: Habit }) {
  const insights = habitInsights(habit);
  const rate = ({ done, days }: { done: number; days: number }) => days ? `${digits(Math.round(done / days * 100))}%` : '—';
  const start = insights.start && (() => {
    const [year, month, day] = insights.start!.split('-').map(Number);
    const date = toJalali(new Date(year, month - 1, day));
    return formatJalaliDate(date.year, date.month, date.day);
  })();
  const stats = [
    [tr('پیاپی فعلی'), digits(insights.current)],
    [tr('بهترین پیاپی'), digits(insights.best)],
    [tr('موفقیت این ماه شمسی'), rate(insights.month)],
    [tr('موفقیت امسال شمسی'), rate(insights.year)],
  ];
  return <section aria-label={tr('آمار عادت')} className="rounded-2xl bg-rose-50 dark:bg-slate-800 p-4 space-y-3">
    <h3 className="font-semibold text-sm">{tr('آمار عادت')}</h3>
    <div className="grid grid-cols-2 gap-3">{stats.map(([label, value]) => <div key={label}><span className="block text-xs text-slate-500 dark:text-slate-400">{label}</span><strong className="text-lg text-rose-500">{value}</strong></div>)}</div>
    <p className="text-xs text-slate-500 dark:text-slate-400">{start ? `${tr(insights.estimated ? 'شروع تخمینی از اولین روز ثبت‌شده:' : 'شروع عادت:')} ${start}` : tr('تاریخ شروع مشخص نیست؛ هنوز سابقه‌ای ثبت نشده است.')}</p>
    <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">{tr('روزهای گذشته بدون ثبت، ناموفق‌اند. امروز فقط در صورت رسیدن به هدف حساب می‌شود؛ در غیر این صورت پیوستگی دیروز حفظ می‌شود. روزهای آینده حساب نمی‌شوند. درصدها از شروع عادت و بر اساس روزهای موفق تقسیم بر روزهای محاسبه‌شده‌اند.')}</p>
    <p className="text-xs leading-5 text-slate-500 dark:text-slate-400">{tr('هدف فعلی برای همه روزها استفاده می‌شود؛ تغییرات گذشته هدف و روزهای پیش از اولین ثبت برای عادت‌های قدیمی موجود نیستند.')}</p>
  </section>;
}
