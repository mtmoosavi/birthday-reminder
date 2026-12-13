import { getLanguage } from './language';

const english = {
  'تاریخچه و قضا': 'History and missed prayers',
  'ثبت نماز': 'Prayer log',
  'ثبت نماز ممکن نشد. دوباره تلاش کنید.': 'Could not save the prayer log. Try again.',
  'تغییر برگردانده شد.': 'Change undone.',
  'ثبت شد.': 'Saved.',
  'بازگردانی': 'Undo',
  'عادت‌ها را مدیریت کنید': 'Manage habits',
  'ذخیره عادت‌ها ممکن نشد.': 'Could not save habits.',
  'فقط یک عادت برای پیگیری آب انتخاب کنید.': 'Only one habit can track water.',
  'هدف روزهای ثبت‌شده پس از تغییر هدف حفظ می‌شود.': 'Changing the goal preserves the targets of previously logged days.',
  'ثبت یک لیوان آب': 'Log one glass of water',
  'لیوان': 'glasses',
  'عادت‌های انجام‌شده': 'Habits completed',
  'روند من': 'My progress',
  'فعالیت هفت روز گذشته': 'Activity in the last seven days',
  'روزهای فعال در هفت روز گذشته': 'Active days in the last seven days',
  'روز فعال': 'Active day',
  'بدون فعالیت ثبت‌شده': 'No activity recorded',
  'نشان‌ها': 'Milestones',
  'اولین روز فعال': 'First active day',
  'هفت روز پیاپی': 'Seven-day streak',
  'روزهای ثبت‌شده': 'Activity history',
  'روزهای فعال شما': 'Your active days',
  'هنوز فعالیتی ثبت نشده است.': 'No activity recorded yet.',
  'برای آغاز، یک نماز یا عادت را ثبت کنید.': 'Log a prayer or habit to get started.',
  'با ثبت اولین نماز، روند شما آغاز می‌شود.': 'Your progress starts when you log your first prayer.',
  'نمازهای ثبت‌شده': 'Prayers logged',
  'عادت‌های ثبت‌شده': 'Habits logged',
  'تماس‌ها و دیدارهای ثبت‌شده': 'Check-ins logged',
  'کارهای انجام‌شده': 'Tasks completed',
  'نمایش روزهای بیشتر': 'Show more days',
  'صبح': 'Fajr',
  'ظهر': 'Dhuhr',
  'عصر': 'Asr',
  'مغرب': 'Maghrib',
  'عشا': 'Isha',
} as const;

export function trackingCopy(text: keyof typeof english): string {
  return getLanguage() === 'en' ? english[text] : text;
}
