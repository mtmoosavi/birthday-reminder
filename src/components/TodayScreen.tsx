import { useEffect, useRef, useState } from 'react';
import { Cake, CalendarDays, CheckSquare, ChevronDown, ChevronRight, Flame, Plus, Sun } from 'lucide-react';
import { dataChanged, readData } from '@/lib/backupStorage';
import { loadCalendarEvents } from '@/lib/calendar';
import { habitTime, loadHabits, localDay } from '@/lib/habits';
import { formatJalaliDate, getDaysUntil, toJalali } from '@/lib/jalali';
import { digits, getLanguage, tr } from '@/lib/language';
import { buildTodaySchedule, clockHourProximity, groupClockMarkers } from '@/lib/todaySchedule';
import { weatherEnabled } from '@/lib/weather';
import { PageFrame } from './PageFrame';
import { TodayWeather } from './TodayWeather';

type Birthday = { id: string; name: string; year: number; month: number; day: number };
type Task = { id: string; title: string; done: boolean };
type Row = { id: string; title: string; detail?: string; time?: string; completed?: boolean; page: number; color: string };

function readArray<T>(key: 'birthday-reminders' | 'extra-tasks', valid: (item: any) => boolean): T[] {
  try { const data = JSON.parse(readData(key) || '[]'); return Array.isArray(data) ? data.filter(valid) : []; } catch { return []; }
}

export function TodayScreen({ active, canTasks, canHabits, open, addEvent }: { active: boolean; canTasks: boolean; canHabits: boolean; open: (page: number) => void; addEvent: () => void }) {
  const [now, setNow] = useState(() => new Date());
  const dial = useRef<HTMLDivElement>(null);
  const [markerGap, setMarkerGap] = useState(65);
  useEffect(() => {
    if (!dial.current) return;
    const observer = new ResizeObserver(([entry]) => {
      const radius = entry.contentRect.width * .34;
      if (radius > 0) setMarkerGap(Math.ceil(1440 * Math.asin(Math.min(1, 16 / radius)) / Math.PI));
    });
    observer.observe(dial.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    const refresh = () => setNow(new Date());
    window.addEventListener(dataChanged, refresh);
    document.addEventListener('visibilitychange', refresh);
    const timer = window.setInterval(refresh, 30_000);
    return () => { window.removeEventListener(dataChanged, refresh); document.removeEventListener('visibilitychange', refresh); window.clearInterval(timer); };
  }, []);
  const today = toJalali(now);
  const day = localDay(now);
  const birthdays: Row[] = readArray<Birthday>('birthday-reminders', item => item && typeof item.id === 'string' && typeof item.name === 'string' && [item.year, item.month, item.day].every(Number.isFinite))
    .flatMap(item => {
      const days = getDaysUntil(item, today);
      return days !== null && days <= 7 ? [{ ...item, days }] : [];
    }).sort((a, b) => a.days - b.days)
    .map(item => ({ id: item.id, title: item.name, detail: item.days === 0 ? tr('امروز') : item.days === 1 ? tr('فردا') : `${digits(item.days)} ${tr('روز دیگر')}`, page: 0, color: 'coral' }));
  const tasks: Row[] = canTasks ? readArray<Task>('extra-tasks', item => item && typeof item.id === 'string' && typeof item.title === 'string' && item.done === false).map(item => ({ id: item.id, title: item.title, page: 5, color: 'violet' })) : [];
  const habits: Row[] = canHabits ? loadHabits().filter(item => !item.startDate || item.startDate <= day).map(item => {
    const count = Math.min(item.target, Math.max(0, item.counts[day] || 0));
    return { id: item.id, title: item.title, time: habitTime(item) || undefined, completed: count >= item.target, detail: `${digits(count)} / ${digits(item.target)}`, page: 6, color: 'cyan' };
  }) : [];
  const events: Row[] = loadCalendarEvents().filter(item => item.date === day).sort((a, b) => a.time.localeCompare(b.time)).map(item => ({ id: item.id, title: item.title, time: item.time || undefined, detail: item.time ? digits(item.time) : undefined, page: 8, color: 'violet' }));
  const { timed } = buildTodaySchedule([...events, ...habits], now.getHours() * 60 + now.getMinutes());
  const markers = groupClockMarkers(timed, markerGap);
  const clockTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const sections = [
    { title: tr('تولدهای پیش رو'), empty: tr('تا یک هفته آینده تولدی نیست.'), icon: Cake, page: 0, rows: birthdays },
    { title: tr('برنامه‌های امروز'), empty: tr('امروز برنامه‌ای ثبت نشده است.'), icon: CalendarDays, page: 8, rows: events },
    ...(canTasks ? [{ title: tr('کارهای باز'), empty: tr('کار بازی ندارید.'), icon: CheckSquare, page: 5, rows: tasks }] : []),
    ...(canHabits ? [{ title: tr('عادت‌های امروز'), empty: tr('هنوز عادتی اضافه نشده است.'), icon: Flame, page: 6, rows: habits }] : []),
  ];
  return <PageFrame icon={Sun} title={tr('امروز')} subtitle={formatJalaliDate(today.year, today.month, today.day)}>
    <div dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="today-screen">
    <TodayWeather active={active} now={now} enabled={weatherEnabled}>{weather => <div className="today-clock" ref={dial}>
      <div dir="ltr" aria-hidden="true">
      <div className="today-ring-outer" /><div className="today-ring" /><div className="today-ring-inner" />
      {Array.from({ length: 24 }, (_, hour) => {
        const angle = hour * Math.PI / 12 - Math.PI / 2;
        const currentProximity = clockHourProximity(hour, now.getHours() * 60 + now.getMinutes());
        const proximity = Math.max(currentProximity, ...timed.map(row => clockHourProximity(hour, row.minute)));
        const major = hour % 6 === 0;
        return <span key={hour} className="today-hour" style={{ left: `${50 + 44 * Math.cos(angle)}%`, top: `${50 + 44 * Math.sin(angle)}%`, opacity: major ? 1 : proximity, textShadow: major ? `0 0 8px rgb(251 113 133 / ${currentProximity}), 0 0 16px rgb(249 115 22 / ${currentProximity * .7})` : undefined }}>{digits(hour)}</span>;
      })}
      <div className="today-current-indicator" style={{ transform: `rotate(${(now.getHours() * 60 + now.getMinutes()) / 4}deg)` }}><span /></div>
      {markers.map(({ minute, count }) => {
        const angle = minute * Math.PI / 720 - Math.PI / 2;
        return <span key={minute} className={`today-marker${count > 1 ? ' today-marker-group' : ''}`} style={{ left: `${50 + 34 * Math.cos(angle)}%`, top: `${50 + 34 * Math.sin(angle)}%` }}>{count > 1 && digits(count > 99 ? '99+' : count)}</span>;
      })}
      </div>
      <span className="sr-only">{tr('زمان فعلی')}: <time dir="ltr" dateTime={clockTime}>{digits(clockTime)}</time></span>
      <div className="today-clock-center">{weather}</div>
    </div>}</TodayWeather>
    <button type="button" className="today-add bounce-button" data-today-add onClick={addEvent}><Plus size={20} aria-hidden="true" />{tr('افزودن رویداد')}</button>
    {timed.length > 0 && <details className="today-section today-agenda">
      <summary>{tr('زمان‌بندی امروز')} <ChevronDown size={16} aria-hidden="true" /></summary>
      <ul>{timed.map(row => <li key={`${row.page}-${row.id}`}><button type="button" onClick={() => open(row.page)}><span className={`today-dot today-dot-${row.color}`} aria-hidden="true" /><span className="today-row-title" dir="auto">{row.title}</span><time className="today-row-detail" dir="ltr" dateTime={row.time}>{digits(row.time)}</time></button></li>)}</ul>
    </details>}
    <div className="today-sections">{sections.map(({ title, empty, icon: Icon, page, rows }) => <section key={page} className="today-section"><div className="today-section-header"><Icon size={17} aria-hidden="true" /><h2>{title}</h2><button type="button" aria-label={`${tr('مشاهده همه')}: ${title}`} onClick={() => open(page)}>{tr('مشاهده همه')} <ChevronRight size={15} aria-hidden="true" className={getLanguage() === 'fa' ? 'rotate-180' : ''} /></button></div>{rows.length ? <ul>{rows.slice(0, 3).map(row => <li key={row.id}><button type="button" onClick={() => open(page)}><span className={`today-dot today-dot-${row.color}`} aria-hidden="true" /><span className="today-row-title" dir="auto">{row.title}</span>{row.detail && <span className="today-row-detail">{row.completed && <>{tr('انجام شده')} · </>}{row.detail}</span>}</button></li>)}</ul> : <p className="today-empty">{empty}</p>}</section>)}</div>
    </div>
  </PageFrame>;
}
