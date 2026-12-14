export type Language = 'fa' | 'en';
const key = 'birthday-reminder-language';
export const partialReminderRestore = 'اطلاعات بازیابی شد، اما بعضی یادآوری‌ها ثبت نشدند. مجوز اعلان‌ها را بررسی کنید. با بازگشت به برنامه دوباره تلاش می‌کنیم.';
const english: Record<string, string> = {
  'یادآورها': 'Reminders', 'برنامه روزانه': 'Daily plan', 'دفترچه': 'Notebook', 'تولد، احوال‌پرسی و یادآورهای شخصی': 'Birthdays, check-ins and personal reminders',
  'نوع یادآور': 'Reminder type', 'همه': 'All', 'برای خودم': 'For myself', 'برای دیگران': 'For others',
  'نوع یادآور را انتخاب کنید.': 'Choose a reminder type.', 'تولد': 'Birthday', 'احوال‌پرسی': 'Check-in', 'یادآور شخصی': 'Personal reminder', 'یادآورهای شخصی': 'Personal reminders',
  'ویرایش احوال‌پرسی': 'Edit check-in', 'نام یا عنوان': 'Name or title', 'انتخاب زمان شروع': 'Choose a start time', 'تاریخ شروع': 'Start date',
  'هنوز یادآور شخصی ثبت نشده است.': 'No personal reminders yet.', 'ارتباط ثبت شد.': 'Check-in recorded.', 'ثبت سر زدن': 'Record visit',
  'این احوال‌پرسی و یادآورهای آن حذف شود؟': 'Delete this check-in and its reminders?', 'حذف یادآور': 'Delete reminder',
  'این برنامه و یادآور آن حذف شود؟': 'Delete this event and its reminder?', 'باز کردن برنامه این روز': 'Open this day’s plan', 'بازگشت به امروز': 'Go to today',
  'برنامه روز انتخاب‌شده': 'Plan for the selected day', 'زمان‌بندی روز': 'Day’s schedule', 'انتخاب تاریخ': 'Choose date', 'یادداشت‌ها و لیست‌ها': 'Notes and lists',
  'در حال بررسی دسترسی…': 'Checking access…', 'این بخش با خرید تکی یا نسخه کامل فعال می‌شود.': 'Available with an individual purchase or the full version.',
  'باز کردن فروشگاه': 'Open Store', 'این مورد پیدا نشد': 'Item unavailable', 'ممکن است حذف شده باشد.': 'The saved item may have been deleted.',
  'ذخیره کار ممکن نشد.': 'Could not save the task.', 'ذخیره لیست ممکن نشد.': 'Could not save the list.',
  'تاریخ': 'Date', 'حذف': 'Delete',
  [partialReminderRestore]: 'Your data was restored, but some reminders could not be scheduled. Check notification permissions. We’ll retry when you return to the app.',
  'ویجت صفحه اصلی': 'Home screen widget', 'بخش‌های اضافی ویجت': 'Extra widget sections',
  'ویجت همیشه بخش امروز را نشان می‌دهد. برای دیدن بخش‌های بیشتر، ارتفاع ویجت را افزایش دهید.': 'The widget always shows Today. Resize it vertically to see more sections.',
  'بخش‌های دلخواه را انتخاب کنید. عنوان موارد انتخابی ممکن است روی صفحه اصلی دیده شود.': 'Choose which sections to add. Item titles may be visible on your home screen.',
  'افزودن بخش‌ها با نسخه کامل امکان‌پذیر است.': 'Extra sections are included in the full version.',
  'ذخیره تنظیمات ویجت ممکن نشد.': 'Could not save widget settings.',
  'ذخیره تغییرات مخاطبین ممکن نشد.': 'Could not save contact changes.',
  'آب‌وهوا': 'Weather', 'برای دیدن وضعیت فعلی، شهری انتخاب کنید.': 'Choose a city for current conditions.',
  'انتخاب شهر': 'Choose city', 'تغییر شهر': 'Change city', 'نام شهر': 'City name', 'حذف شهر': 'Remove city',
  'نمایش آب‌وهوا در صفحه امروز': 'Show weather on Today', 'شهری انتخاب نشده است.': 'No city selected.',
  'در حال جست‌وجوی شهرها…': 'Searching for cities…', 'جست‌وجو انجام نشد. دوباره تلاش کنید.': 'Search failed. Try again.', 'شهری پیدا نشد.': 'No cities found.',
  'در حال دریافت آب‌وهوا…': 'Loading weather…', 'آب‌وهوا در دسترس نیست.': 'Weather unavailable.', 'آب‌وهوا در نوبت به‌روزرسانی بعدی دریافت می‌شود.': 'Weather will load at the next refresh.', 'آخرین وضعیت ذخیره‌شده': 'Last saved reading',
  'به‌روزرسانی آب‌وهوا': 'Refresh weather', 'داده‌های آب‌وهوا:': 'Weather data:',
  'صاف': 'Clear', 'نیمه‌ابری': 'Partly cloudy', 'ابری': 'Overcast', 'مه‌آلود': 'Foggy', 'نم‌نم باران': 'Drizzle', 'بارانی': 'Rain', 'برفی': 'Snow', 'رعدوبرق': 'Thunderstorms', 'وضعیت نامشخص': 'Conditions unknown',
  'بیشتر': 'More', 'انتقال به بالا': 'Move up', 'انتقال به پایین': 'Move down', 'جایگاه': 'Position',
  'زمان‌بندی امروز': "Today's schedule", 'برنامه زمان‌دار دیگری برای امروز نیست.': 'No more timed items today.', 'انجام شده': 'Completed',
  'یادآوری روز تولد عزیزان': 'Reminders for birthdays', '🎂 یادآور تولد فعال است': '🎂 Birthday Reminder is on',
  'این یک اعلان آزمایشی است — یادآورهای واقعی در زمان مقرر ارسال می‌شوند.': 'This is a test. Reminders will appear at the times you choose.',
  'یادآوری تقویم': 'Calendar reminder', 'یادآوری عادت‌ها': 'Habit reminders', 'یادآوری عادت': 'Habit reminder',
  'یادآوری یادداشت‌ها': 'Note reminders', 'یادآوری یادداشت': 'Note reminder', 'یادداشت خود را ببینید': 'Open your note.',
  'وقتشه بهش سر بزنی.': 'Time to visit.', 'وقتشه احوالش رو بپرسی.': 'Time to check in.',
  'فضای اعلان برای همه یادآوری‌ها کافی نیست.': 'There is not enough notification space for every reminder.',
  'برای یادآوری تقویم، اجازه اعلان را فعال کنید.': 'Allow notifications to receive calendar reminders.',
  'ثبت یادآوری تقویم ممکن نشد؛ تنظیمات اعلان را بررسی کنید.': 'Could not set the calendar reminder. Check notification settings.',
  'ظاهر برنامه': 'Appearance', 'همه پوسته‌ها رایگان هستند و بدون اینترنت کار می‌کنند.': 'All themes are free and work offline.', 'روشن کلاسیک': 'Classic light', 'تیره کلاسیک': 'Classic dark', 'باغ': 'Garden', 'گرگ‌ومیش': 'Twilight', 'کاشی‌کاری': 'Tilework', 'رایگان': 'Free', 'انتخاب شده': 'Selected',
  'برای دیدن آمار، ویرایش یا حذف، عادت را نگه دارید.': 'Press and hold a habit to see insights, edit or delete it.',
  'آمار عادت': 'Habit insights', 'پیاپی فعلی': 'Current streak (days)', 'بهترین پیاپی': 'Best streak (days)', 'موفقیت این ماه شمسی': 'This Shamsi month', 'موفقیت امسال شمسی': 'This Shamsi year',
  'شروع تخمینی از اولین روز ثبت‌شده:': 'Estimated start from first recorded day:', 'شروع عادت:': 'Habit started:', 'تاریخ شروع مشخص نیست؛ هنوز سابقه‌ای ثبت نشده است.': 'Start date unknown; no history has been recorded yet.',
  'روزهای گذشته بدون ثبت، ناموفق‌اند. امروز فقط در صورت رسیدن به هدف حساب می‌شود؛ در غیر این صورت پیوستگی دیروز حفظ می‌شود. روزهای آینده حساب نمی‌شوند. درصدها از شروع عادت و بر اساس روزهای موفق تقسیم بر روزهای محاسبه‌شده‌اند.': 'Past days without a record count as unsuccessful. Today counts only after the target is met; otherwise yesterday’s streak remains. Future days are excluded. Rates are successful days divided by counted days since the habit started.',
  'هدف فعلی برای همه روزها استفاده می‌شود؛ تغییرات گذشته هدف و روزهای پیش از اولین ثبت برای عادت‌های قدیمی موجود نیستند.': 'The current target is used for every day. Past target changes and days before the first record of older habits are unavailable.',
  'شنبه': 'Saturday', 'یکشنبه': 'Sunday', 'دوشنبه': 'Monday', 'سه‌شنبه': 'Tuesday', 'چهارشنبه': 'Wednesday', 'پنجشنبه': 'Thursday', 'جمعه': 'Friday',
  'صبح': 'Dawn', 'ظهر': 'Noon', 'عصر': 'Afternoon', 'مغرب': 'Sunset', 'عشا': 'Night', 'هفته': 'Week', 'ماه': 'Month', 'سال': 'Year', 'انتخاب سال': 'Choose year', 'انتخاب ماه': 'Choose month', 'انتخاب روز': 'Choose day', 'امروز!': 'Today!', 'فردا': 'Tomorrow', 'روز تولد': 'Birthday',
  'خوانده شده': 'Completed', 'قضا خوانده شد': 'Made up', 'ثبت نشده': 'Not recorded', 'قضا': 'Missed', 'سر زدن': 'Visit', 'تماس': 'Call', '• یادآوری فعال': '• Reminder on',
  'این عادت و تاریخچه آن حذف شود؟': 'Delete this habit and its history?', 'این کار حذف شود؟': 'Delete this task?', 'این لیست حذف شود؟': 'Delete this list?',
  'ساله شد!': 'years old!', 'روز دیگر': 'days left', 'روز قبل': 'days before', 'زیرکار': 'subtasks',
  'ثبت ایده‌ها و یادداشت‌های روزانه': 'Capture ideas and daily notes', 'کارها و زیرکارهای روزانه': 'Daily tasks and subtasks', 'هدف روزانه، پیگیری و یادآوری': 'Daily goals, tracking and reminders', 'چک‌لیست‌های قابل استفاده دوباره': 'Reusable checklists',
  '۵۹٬۰۰۰ تومان': '59,000 tomans', '۱۷۹٬۰۰۰ تومان': '179,000 tomans',
  'در حال ارتباط با فروشگاه...': 'Connecting to the store...', 'خرید با موفقیت ثبت شد.': 'Purchase completed.', 'اتصال به فروشگاه یا تکمیل خرید ممکن نشد. دوباره تلاش کنید.': 'Could not complete the purchase. Try again.', 'در حال بررسی خریدها...': 'Checking purchases...', 'خریدها بررسی شدند.': 'Purchases checked.', 'بازیابی خرید ممکن نشد. اتصال فروشگاه را بررسی کنید.': 'Could not restore purchases. Check the store connection.', 'کد دسترسی فعال شد.': 'Access code activated.', 'کد دسترسی معتبر نیست یا منقضی شده است.': 'Access code is invalid or expired.',
  'این یادداشت حذف شود؟': 'Delete this note?', 'حذف برجستگی': 'Remove highlight', 'برجسته کردن': 'Highlight', '(اختیاری)': '(optional)',
  'ساعت معتبری انتخاب کنید.': 'Choose a valid time.', 'زمان یادآوری باید در آینده باشد.': 'The reminder must be in the future.', 'ذخیره رویداد ممکن نشد.': 'Could not save the event.',
  'برای تکرار روزانه، اولین زمان پیش رو را انتخاب کنید.': 'Choose the next available time for a daily reminder.', 'برای تکرار هفتگی، اولین روز پیش رو را انتخاب کنید.': 'Choose the next available day for a weekly reminder.',
  'فایل پشتیبان ذخیره شد.': 'Backup saved.', 'دانلود فایل پشتیبان آغاز شد؛ ذخیره شدن آن را بررسی کنید.': 'Backup download started; check that it was saved.', 'ذخیره فایل پشتیبان ممکن نشد.': 'Could not save the backup.', 'فایل خوانده نشد یا پشتیبان معتبر برنامه نیست.': 'The file could not be read or is not a valid backup.', 'بازیابی کامل نشد؛ فضای ذخیره‌سازی و فایل را بررسی کنید.': 'Restore failed; check the file and available storage.',
  'حجم فایل زیاد است؛ فایل کوچک‌تری انتخاب کنید.': 'The file is too large; choose a smaller file.', 'لطفاً یک تصویر انتخاب کنید.': 'Choose an image.', 'حجم تصویر باید کمتر از ۷۰۰ کیلوبایت باشد.': 'The image must be smaller than 700 KB.', 'خواندن تصویر ممکن نشد.': 'Could not read the image.', 'ضبط صدا در این دستگاه در دسترس نیست.': 'Audio recording is unavailable on this device.', 'فایل صدا زیاد است؛ ضبط کوتاه‌تری انجام دهید.': 'The recording is too large; make a shorter recording.', 'خواندن فایل صدا ممکن نشد.': 'Could not read the audio file.', 'برای پایان ضبط، دوباره دکمه را بزنید.': 'Tap again to stop recording.', 'دسترسی به میکروفون ممکن نشد.': 'Could not access the microphone.', 'تبدیل گفتار به متن در این دستگاه در دسترس نیست.': 'Speech transcription is unavailable on this device.', 'تبدیل گفتار به متن ممکن نشد.': 'Could not transcribe speech.', 'در حال گوش دادن؛ برای پایان دوباره بزنید.': 'Listening; tap again to stop.', 'خواندن متن تصویر در این دستگاه در دسترس نیست.': 'Image text recognition is unavailable on this device.', 'متن به یادداشت اضافه شد.': 'Text added to the note.', 'متنی در تصویر پیدا نشد.': 'No text found in the image.', 'خواندن متن تصویر ممکن نشد.': 'Could not read text from the image.',
  'باز کردن شماره‌گیر ممکن نشد.': 'Could not open the dialer.', 'انتخاب مخاطب در این دستگاه در دسترس نیست؛ اطلاعات را دستی وارد کنید.': 'Contacts are unavailable on this device; enter the details manually.',
  '🔥 نوشیدن آب · ۲ / ۸': '🔥 Drink water · 2 / 8', '🔥 مطالعه · ۱ / ۱': '🔥 Read · 1 / 1', '□ لیست خرید': '□ Shopping list', '□ خرید هدیه تولد': '□ Buy a birthday gift', '□ وسایل سفر': '□ Travel supplies', '□ تماس با مادربزرگ': '□ Call grandma',
  'پایان ضبط': 'Stop recording', 'ضبط صدا': 'Record audio', 'پایان گفتار': 'Stop dictation', 'گفتار به متن': 'Speech to text', 'حذف تورفتگی': 'Decrease indent', 'افزودن تورفتگی': 'Increase indent', 'حالت روز': 'Light mode', 'حالت شب': 'Dark mode',
  'اجازه اعلان رد شده است': 'Notification permission denied', 'اجازه اعلان داده نشده': 'Notification permission not granted', 'برای دریافت یادآورها، از تنظیمات گوشی > برنامه‌ها > یادآور تولد، اجازه اعلان را فعال کنید.': 'To receive reminders, enable notifications in your phone settings.', 'برای اینکه یادآورها به گوشی شما ارسال شوند، اجازه اعلان لازم است.': 'Notification permission is needed to send reminders.', 'هنوز تولدی ذخیره نشده است.': 'No birthdays saved yet.',
  'یادآور تولد': 'Birthday Reminder', 'هیچ روز خاصی را از دست نده': 'Never miss a special day',
  'تنظیمات': 'Settings', 'بازگشت': 'Back', 'بازگشت به صفحه': 'Back to page', 'بستن': 'Close',
  'تولدها': 'Birthdays', 'یادآورها و اعلان‌ها': 'Reminders & notifications', 'ظاهر و زبان': 'Appearance & language', 'امروز و ابزارک': 'Today & widget', 'پیش‌فرض یادآوری تولدها': 'Birthday reminder defaults', 'استفاده از پیش‌فرض تولدها': 'Use birthday defaults', 'دلخواه': 'Custom', 'خاموش': 'Off', 'یادآوری خاموش است': 'Reminders are off', 'زمانی انتخاب نشده است': 'No reminder times selected',
  'یادی از دیگران': 'Keep in touch', 'نماز': 'Prayers', 'صفحات بیشتر': 'More pages', 'فروشگاه': 'Store', 'تقویم': 'Calendar', 'یادداشت‌ها': 'Notes', 'کارها': 'Tasks', 'عادت‌ها': 'Habits', 'لیست‌ها': 'Lists',
  'امروز': 'Today', 'امروز شمسی': 'Shamsi Today', 'زمان فعلی': 'Current time', 'برنامه بعدی': 'Up next', 'باز کردن تقویم': 'Open calendar', 'افزودن رویداد': 'Add event', 'تولدهای پیش رو': 'Upcoming birthdays', 'تا یک هفته آینده تولدی نیست.': 'No birthdays in the next seven days.', 'برنامه‌های امروز': "Today's events", 'امروز برنامه‌ای ثبت نشده است.': 'No events today.', 'کارهای باز': 'Open tasks', 'کار بازی ندارید.': 'No open tasks.', 'عادت‌های امروز': "Today's habits", 'مشاهده همه': 'View all', 'مورد دیگر': 'more',
  'افزودن تولد': 'Add birthday', 'تولد جدید': 'New birthday', 'ذخیره تولد': 'Save birthday', 'هنوز تولدی ثبت نشده': 'No birthdays yet', 'اولین تولد را اضافه کنید و جشن بگیرید!': 'Add your first birthday and celebrate!',
  'ویرایش تولد': 'Edit birthday', 'ذخیره تغییرات': 'Save changes', 'حذف تولد': 'Delete birthday', 'این تولد و یادآورهای آن حذف شود؟': 'Delete this birthday and its reminders?',
  'این تاریخ معتبر نیست. روز معتبر را انتخاب کنید.': 'This date is invalid. Choose a valid day.', 'تاریخ نامعتبر': 'Invalid date', 'در سال‌های غیرکبیسه، تولد و یادآورها بر اساس ۲۹ اسفند هستند.': 'In non-leap years, the birthday and its reminders are based on Esfand 29.',
  'زمان یادآوری بعدی': 'Next reminder time', 'به‌روزرسانی اعلان‌های تولد انجام نشد. تنظیمات اعلان را بررسی کنید.': 'Could not update birthday notifications. Check your notification settings.',
  'نام': 'Name', 'تاریخ تولد (شمسی)': 'Birthday (Persian calendar)', 'یادداشت (اختیاری)': 'Note (optional)', 'زمان‌های یادآوری': 'Reminder times', 'ساعت اعلان': 'Notification time',
  'آزمایش اعلان': 'Test notification', 'ارسال اعلان آزمایشی': 'Send test notification', 'مدیریت یادآورها و اعلان‌ها': 'Manage reminders and notifications', 'داده‌ها': 'Data', 'مدیریت داده‌ها': 'Manage data', 'تولدهای ذخیره‌شده': 'Saved birthdays', 'همه تولدهای ذخیره‌شده و یادآورهای زمان‌بندی‌شده آن‌ها حذف می‌شوند. سایر داده‌ها و یادآورها باقی می‌مانند.': 'All saved birthdays and their scheduled reminders will be deleted. Other data and reminders will remain.', 'حذف همه تولدها': 'Delete all birthdays', 'بله، حذف کن': 'Yes, delete', 'انصراف': 'Cancel',
  'پشتیبان و بازیابی': 'Backup and restore', 'ساخت پشتیبان': 'Create backup', 'انتخاب پشتیبان': 'Choose backup', 'بازیابی و جایگزینی': 'Restore and replace', 'فایل معتبر است': 'Backup file is valid', 'تاریخ پشتیبان:': 'Backup date:', 'آخرین پشتیبان ذخیره‌شده:': 'Last saved backup:',
  'یک فایل از اطلاعات برنامه بساز و در جای امن نگه دار. این فایل شامل یادداشت‌ها و پیوست‌های آن‌هاست و رمزگذاری نشده است.': 'Create a backup and keep it somewhere safe. It includes notes and attachments and is not encrypted.',
  'برای نگهداری در Google Drive، هنگام انتخاب محل ذخیره، گوگل درایو را انتخاب کن. پشتیبان‌گیری خودکار نیست.': 'To save to Google Drive, choose it in the file picker. Backups are not automatic.',
  'بازیابی، اطلاعات فعلی را با اطلاعات این فایل جایگزین می‌کند. خریدها و کدهای دسترسی در فایل قرار نمی‌گیرند.': 'Restoring replaces current data with this backup. Purchases and access codes are not included.',
  'یک اعلان آزمایشی بفرست تا مطمئن شوی اعلان‌ها روی گوشی کار می‌کنند.': 'Send a test notification to check your phone.',
  'اعلان آزمایشی ارسال شد. اگر آن را نمی‌بینید، تنظیمات اعلان گوشی را بررسی کنید.': 'Test notification sent. Check your phone settings if you cannot see it.',
  'ارسال اعلان ناموفق بود. لطفاً اجازه اعلان را فعال کنید.': 'Could not send the test notification. Enable notifications and try again.',
  'مجوز اعلان‌ها فعال است.': 'Notifications are enabled.', 'فعال‌سازی اعلان‌ها': 'Enable notifications',
  'بخش‌های برنامه': 'App pages', 'ترتیب صفحه‌ها': 'Page order', 'صفحه آغازین': 'Start page', 'انجام شد': 'Done', 'برنامه با اولین صفحه این فهرست باز می‌شود.': 'The app opens on the first page in this list.',
  'روزهای مهم و برنامه‌های شما': 'Your important days and plans', 'این هفته': 'This week', 'بازه قبلی': 'Previous period', 'بازه بعدی': 'Next period', 'برنامه‌های': 'Events for', 'برای این روز برنامه‌ای ثبت نشده است.': 'No events for this day.', 'رویداد': 'Event', 'رویداد تقویم': 'Calendar event', 'عنوان رویداد': 'Event title', 'یادآوری در زمان رویداد': 'Remind me at the event time',
  'افزودن': 'Add', 'ذخیره': 'Save', 'ساعت': 'Time', 'روز': 'Day', 'تکرار': 'Repeat', 'بدون تکرار': 'Does not repeat', 'هر روز': 'Every day', 'هر هفته': 'Every week', 'هر دو هفته': 'Every two weeks', 'هر ماه': 'Every month', 'هر سه ماه': 'Every three months',
  'تنظیم یادآوری': 'Set reminder', 'بستن یادآوری': 'Close reminder', 'ثبت یادآوری': 'Set reminder', 'حذف یادآوری': 'Remove reminder', 'ماه قبل': 'Previous month', 'ماه بعد': 'Next month', 'یادآوری': 'Reminder',
  'فکرهای کوچک، برای روزهای بعد': 'Little thoughts for later', 'هنوز یادداشتی اضافه نشده است.': 'No notes yet.', 'افزودن یادداشت': 'Add note', 'جست‌وجو': 'Search', 'جست‌وجو در یادداشت‌ها': 'Search notes', 'ذخیره یادداشت': 'Save note', 'عنوان': 'Title', 'متن یادداشت': 'Note text', 'یادداشت...': 'Note...',
  'افزودن مورد فهرست': 'Add checklist item', 'افزودن تصویر': 'Add image', 'نقاشی': 'Draw', 'صفحه نقاشی': 'Drawing canvas', 'افزودن نقاشی': 'Add drawing', 'تصویر یادداشت': 'Note image', 'خواندن متن تصویر': 'Extract image text', 'حذف پیوست': 'Remove attachment', 'متن مورد': 'Item text', 'مورد فهرست': 'List item', 'انجام مورد': 'Complete item', 'حذف مورد': 'Delete item', 'بازنشانی انتخاب‌ها': 'Reset checkboxes',
  'گزینه‌های یادداشت': 'Note options', 'رنگ یادداشت': 'Note color', 'حذف یادداشت': 'Delete note', 'پیش‌نمایش': 'Preview', 'پیش‌نمایش صفحه': 'Page preview',
  'قدم‌های کوچک برای کارهای پیش رو': 'Small steps for the tasks ahead', 'هنوز کاری اضافه نشده است.': 'No tasks yet.', 'افزودن کار': 'Add task', 'ذخیره کار': 'Save task', 'عنوان کار': 'Task title', 'توضیحات': 'Description', 'توضیحات...': 'Description...', 'زیرکارها': 'Subtasks', 'عنوان زیرکار': 'Subtask title', 'انجام زیرکار': 'Complete subtask', 'حذف زیرکار': 'Delete subtask', '＋ افزودن زیرکار': '＋ Add subtask',
  'هر روز، یک قدم کوچک': 'One small step every day', 'هنوز عادتی اضافه نشده است.': 'No habits yet.', 'افزودن عادت': 'Add habit', 'ذخیره عادت': 'Save habit', 'نام عادت': 'Habit name', 'زمان عادت': 'Habit time', 'مثلاً نوشیدن آب': 'For example, drink water', 'یادآوری روزانه در این ساعت': 'Remind me daily at this time', 'پیگیری هشت لیوان آب': 'Track eight glasses of water', 'گزینه‌های عادت': 'Habit options', 'ویرایش عادت': 'Edit habit', 'حذف عادت': 'Delete habit', 'برای ویرایش یا حذف، عادت را نگه دارید.': 'Press and hold a habit to edit or delete it.', 'روز پیاپی': 'day streak',
  'همه‌چیز را یک‌جا مرتب کن': 'Keep everything organized', 'هنوز لیستی اضافه نشده است.': 'No lists yet.', 'افزودن لیست': 'Add list', 'عنوان لیست': 'List title', 'مورد لیست': 'List item', 'افزودن مورد': 'Add item', 'پاک کردن همه علامت‌ها': 'Clear all checkmarks',
  'صفحه‌های دلخواهت را به برنامه اضافه کن': 'Add the pages you want', 'انتخاب صفحه': 'Choose a page', 'نسخه کامل ✦': 'Full version ✦', 'نسخه کامل فعال است': 'Full version is active', 'فعال': 'Active', 'خرید نسخه کامل ·': 'Buy full version ·', 'بازیابی خرید': 'Restore purchases', 'کد دسترسی دارم': 'I have an access code', 'کد دسترسی': 'Access code', 'فعال‌سازی کد': 'Redeem code', 'باز کردن صفحه برای آزمایش': 'Open page for testing',
  'دسترسی به همه صفحات پولی و ارتقاهای آینده، با یک پرداخت؛ بدون اشتراک': 'All paid pages and future upgrades, with a one-time payment and no subscription.',
  'هر روز، فرصتی برای آرامش': 'A moment of peace each day', 'همراه نماز': 'Prayer companion', 'نمازهای امروز': "Today's prayers", 'نمازهای قضا': 'Missed prayers', 'با لمس هر نماز، انجام آن را ثبت کن.': 'Tap each prayer to mark it complete.', 'هر بار که قضایی خواندی، روی آن بزن.': 'Tap when you make up a missed prayer.', 'سبز: کامل · زرد: نماز قضا باقی مانده': 'Green: complete · Yellow: missed prayers remain',
  'گاهی یک احوال‌پرسی، یک دنیا دلگرمی است': 'A little check-in can mean the world', 'هنوز کسی اضافه نشده': 'No people added yet', 'عزیزانت را اضافه کن تا یادت بمانند': 'Add loved ones to remember to check in', 'افزودن عزیزان': 'Add a person', 'انتخاب از مخاطبین': 'Choose from contacts', 'نام عزیزتان': 'Name', 'شماره تماس': 'Phone number', 'یادآوری هر چند وقت یک‌بار؟': 'How often should we remind you?', 'ذخیره و یادآوری': 'Save reminder',
  'از': 'of', '· هر': '· Every', '· پیش‌نمایش': '· Preview', 'تکرار از اولین زمان پیش روی انتخاب‌شده شروع می‌شود.': 'Repeats begin at the next selected time.',
  'اعلان‌ها در نسخه نصب‌شده گوشی فعال می‌شوند.': 'Notifications work in the installed app.', 'ایده برای هدیه': 'Gift idea', 'این هفته در پیش است': 'Coming up this week', 'تعداد روز دلخواه': 'Custom number of days', 'تولد امروز!': 'Birthday today!',
  'حداقل یک زمان یادآوری انتخاب کنید.': 'Choose at least one reminder time.', 'روزهای خوب': 'Good days', 'زبان / Language': 'Language / زبان', 'عادت': 'Habit', 'فعال‌سازی یادآوری': 'Enable reminder', 'مثلاً: هما ابوالقاسمی': 'For example: Homa', 'مثلاً: کیک شکلاتی دوست دارد': 'For example: likes chocolate cake', 'مورد': 'Item', 'چه چیزی یادت بماند؟': 'What would you like to remember?', 'کتاب و یک شاخه گل': 'A book and a flower', 'یادآوری تولد': 'Birthday reminder', 'یادآوری روی نسخه نصب‌شده گوشی فعال می‌شود.': 'Reminders work in the installed app.', 'یادآوری‌ها در نسخه نصب‌شده برنامه فعال هستند.': 'Reminders are available in the installed app.',
  'ش': 'S', 'ی': 'S', 'د': 'M', 'س': 'T', 'چ': 'W', 'پ': 'T', 'ج': 'F',
};

export function getLanguage(): Language {
  try { return localStorage.getItem(key) === 'en' ? 'en' : 'fa'; } catch { return 'fa'; }
}

export function setLanguage(language: Language) {
  if (language === getLanguage()) return;
  localStorage.setItem(key, language);
  document.documentElement.lang = language;
  document.documentElement.dir = language === 'fa' ? 'rtl' : 'ltr';
  window.dispatchEvent(new Event('birthday-reminder-language-changed'));
}

export function digits(value: string | number): string {
  const text = String(value);
  return getLanguage() === 'fa' ? text.replace(/[0-9]/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)]) : text.replace(/[۰-۹]/g, digit => String('۰۱۲۳۴۵۶۷۸۹'.indexOf(digit)));
}

export function tr(text: string): string {
  if (getLanguage() !== 'en') return text;
  const leading = text.match(/^\s*/)?.[0] || '';
  const trailing = text.match(/\s*$/)?.[0] || '';
  const translated = english[text.trim()];
  return translated ? `${leading}${translated}${trailing}` : text;
}
