import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { Cake, CalendarDays, CheckSquare, ChevronDown, ChevronRight, Flame, Plus, Sun } from 'lucide-react';
import { dataChanged, readData } from '@/lib/backupStorage';
import { loadCalendarEvents } from '@/lib/calendar';
import { habitTime, loadHabits, localDay } from '@/lib/habits';
import { formatJalaliDate, getDaysUntil, toJalali } from '@/lib/jalali';
import { digits, getLanguage, tr } from '@/lib/language';
import { buildTodaySchedule, clockHourProximity, groupClockMarkers } from '@/lib/todaySchedule';
import { weatherEnabled } from '@/lib/weather';
import { loadPeople, personOccurrence } from '@/lib/people';
import type { RecordRoute } from '@/lib/navigation';
import { ActivityProgressStrip } from './PlanTracking';
import { PageFrame } from './PageFrame';
import { TodayWeather } from './TodayWeather';

type Birthday = { id: string; name: string; year: number; month: number; day: number };
type Task = { id: string; title: string; done: boolean };
type Row = { id: string; title: string; detail?: string; time?: string; completed?: boolean; page: number; color: string };
const routeFor = (row: Row): RecordRoute => ({ kind: ({ 0: 'birthday', 1: 'person', 5: 'task', 6: 'habit', 8: 'event' } as const)[row.page as 0 | 1 | 5 | 6 | 8], id: row.id });

function readArray<T>(key: 'birthday-reminders' | 'extra-tasks', valid: (item: any) => boolean): T[] {
  try { const data = JSON.parse(readData(key) || '[]'); return Array.isArray(data) ? data.filter(valid) : []; } catch { return []; }
}

export function TodayScreen({ active, canTasks, canHabits, open, openCollection, openProgress, addEvent }: { active: boolean; canTasks: boolean; canHabits: boolean; open: (target: RecordRoute, trigger?: HTMLElement) => void; openCollection: (target: 'birthdays' | 'people' | 'calendar' | 'tasks' | 'habits', trigger?: HTMLElement) => void; openProgress: (trigger?: HTMLElement) => void; addEvent: (trigger?: HTMLElement) => void }) {
  const [now, setNow] = useState(() => new Date());
  const dial = useRef<HTMLDivElement>(null);
  const [markerGap, setMarkerGap] = useState(65);
  const [dialSize, setDialSize] = useState(0);
  const drag = useRef<{ y: number; size: number } | null>(null);
  const [dragging, setDragging] = useState(false);
  const didDrag = useRef(false);
  const en = getLanguage() === 'en';
  function moveDial(event: PointerEvent<HTMLElement>) {
    if (!drag.current) return;
    if (Math.abs(event.clientY - drag.current.y) > 4) didDrag.current = true;
    if (didDrag.current) setDialSize(Math.max(0, Math.min(1, drag.current.size + (event.clientY - drag.current.y) / 180)));
  }
  function endDial() {
    if (!drag.current) return;
    drag.current = null;
    setDragging(false);
    setDialSize(value => value >= .5 ? 1 : 0);
  }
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
      return days === 0 ? [{ ...item, days }] : [];
    }).sort((a, b) => a.days - b.days)
    .map(item => ({ id: item.id, title: item.name, detail: item.days === 0 ? tr('امروز') : item.days === 1 ? tr('فردا') : `${digits(item.days)} ${tr('روز دیگر')}`, page: 0, color: 'coral' }));
  const tasks: Row[] = canTasks ? readArray<Task>('extra-tasks', item => item && typeof item.id === 'string' && typeof item.title === 'string' && item.done === false).map(item => ({ id: item.id, title: item.title, page: 5, color: 'violet' })) : [];
  const habits: Row[] = canHabits ? loadHabits().filter(item => !item.startDate || item.startDate <= day).map(item => {
    const count = Math.min(item.target, Math.max(0, item.counts[day] || 0));
    return { id: item.id, title: item.title, time: habitTime(item) || undefined, completed: count >= item.target, detail: `${digits(count)} / ${digits(item.target)}`, page: 6, color: 'cyan' };
  }) : [];
  const events: Row[] = loadCalendarEvents().filter(item => item.date === day).sort((a, b) => a.time.localeCompare(b.time)).map(item => ({ id: item.id, title: item.title, time: item.time || undefined, detail: item.time ? digits(item.time) : undefined, page: 8, color: 'violet' }));
  const people: Row[] = loadPeople().flatMap(person => { const occurrence = personOccurrence(person, now); if (!occurrence) return []; const time = `${String(occurrence.getHours()).padStart(2, '0')}:${String(occurrence.getMinutes()).padStart(2, '0')}`; return [{ id: person.id, title: person.name, time, page: 1, color: 'coral' }]; });
  const { timed, next } = buildTodaySchedule([...events, ...habits, ...people], now.getHours() * 60 + now.getMinutes());
  const markers = groupClockMarkers(timed, markerGap);
  const clockTime = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`;
  const sections = [
    { title: en ? "Today's birthdays" : 'تولدهای امروز', empty: tr('تا یک هفته آینده تولدی نیست.'), icon: Cake, page: 0, rows: birthdays },
    { title: tr('برنامه‌های امروز'), empty: '', icon: CalendarDays, page: 8, rows: events.filter(row => !row.time) },
    
    ...(canTasks ? [{ title: tr('کارهای باز'), empty: tr('کار بازی ندارید.'), icon: CheckSquare, page: 5, rows: tasks }] : []),
    ...(canHabits ? [{ title: tr('عادت‌های امروز'), empty: tr('هنوز عادتی اضافه نشده است.'), icon: Flame, page: 6, rows: habits.filter(row => !row.time) }] : []),
  ];
  return <PageFrame icon={Sun} title={tr('امروز')} subtitle={formatJalaliDate(today.year, today.month, today.day)}>
    <div dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="today-screen">
    <TodayWeather active={active} now={now} enabled={weatherEnabled}>{weather => <div className={`today-clock${dragging ? ' is-dragging' : ''}`} style={{ width: `${65 + dialSize * 35}%` }} ref={dial}
      onPointerDown={event => { if ((event.target as HTMLElement).closest('button')) return; didDrag.current = false; drag.current = { y: event.clientY, size: dialSize }; setDragging(true); event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={moveDial} onPointerUp={endDial} onPointerCancel={endDial}>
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
      <div className="today-clock-center">{weather || <time className="today-clock-time" dir="ltr" dateTime={clockTime}>{digits(clockTime)}</time>}</div>
    </div>}</TodayWeather>
    <button type="button" className="today-dial-handle" aria-expanded={dialSize >= .5} aria-label={dialSize >= .5 ? (en ? 'Collapse clock' : 'کوچک کردن ساعت') : (en ? 'Expand clock' : 'بزرگ کردن ساعت')}
      onPointerDown={event => { didDrag.current = false; drag.current = { y: event.clientY, size: dialSize }; setDragging(true); event.currentTarget.setPointerCapture(event.pointerId); }}
      onPointerMove={moveDial} onPointerUp={endDial} onPointerCancel={endDial}
      onClick={event => { if (event.detail === 0 || !didDrag.current) setDialSize(value => value >= .5 ? 0 : 1); }}><span aria-hidden="true" />{dialSize >= .5 ? (en ? 'Collapse clock' : 'کوچک کردن ساعت') : (en ? 'Expand clock' : 'بزرگ کردن ساعت')}<ChevronDown size={15} aria-hidden="true" /></button>
    {next.length > 0 && <section className="today-next" aria-label={en ? 'Up next' : 'برنامه پیش رو'}><div className="today-next-label">{en ? 'Up next' : 'برنامه پیش رو'}</div>{next.map(row => <button type="button" key={`${row.page}-${row.id}`} onClick={event => open(routeFor(row), event.currentTarget)}><span className={`today-dot today-dot-${row.color}`} aria-hidden="true"/><span className="today-row-title" dir="auto">{row.title}</span><time dir="ltr" dateTime={row.time}>{digits(row.time)}</time></button>)}</section>}
    <ActivityProgressStrip includeTasks={canTasks} includeHabits={canHabits} onOpen={() => openProgress(document.activeElement instanceof HTMLElement ? document.activeElement : undefined)} />
    <button type="button" className="today-add bounce-button" data-today-add onClick={event => addEvent(event.currentTarget)}><Plus size={20} aria-hidden="true" />{tr('افزودن رویداد')}</button>
    {timed.some(row => !next.includes(row)) && <details className="today-section today-agenda" open>
      <summary>{tr('زمان‌بندی امروز')} <ChevronDown size={16} aria-hidden="true" /></summary>
      <ul>{timed.filter(row => !next.includes(row)).map(row => <li key={`${row.page}-${row.id}`}><button type="button" onClick={event => open(routeFor(row), event.currentTarget)}><span className={`today-dot today-dot-${row.color}`} aria-hidden="true" /><span className="today-row-title" dir="auto">{row.title}</span><time className="today-row-detail" dir="ltr" dateTime={row.time}>{digits(row.time)}</time></button></li>)}</ul>
    </details>}
    <div className="today-sections">{sections.filter(section => section.rows.length > 0).map(({ title, empty, icon: Icon, page, rows }) => <section key={page} className="today-section"><div className="today-section-header"><Icon size={17} aria-hidden="true" /><h2>{title}</h2><button type="button" aria-label={`${tr('مشاهده همه')}: ${title}`} onClick={event => openCollection(({ 0: 'birthdays', 5: 'tasks', 6: 'habits', 8: 'calendar' } as const)[page as 0 | 5 | 6 | 8], event.currentTarget)}>{tr('مشاهده همه')} <ChevronRight size={15} aria-hidden="true" className={getLanguage() === 'fa' ? 'rotate-180' : ''} /></button></div>{rows.length ? <ul>{rows.map(row => <li key={row.id}><button type="button" onClick={event => open(routeFor(row), event.currentTarget)}><span className={`today-dot today-dot-${row.color}`} aria-hidden="true" /><span className="today-row-title" dir="auto">{row.title}</span>{row.detail && <span className="today-row-detail">{row.completed && <>{tr('انجام شده')} · </>}{row.detail}</span>}</button></li>)}</ul> : <p className="today-empty">{empty}</p>}</section>)}</div>
    </div>
  </PageFrame>;
}

