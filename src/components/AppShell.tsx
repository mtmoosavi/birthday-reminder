import { readData, writeData } from '@/lib/backupStorage';
import { tr, getLanguage } from '@/lib/language';
import { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowDown, ArrowUp, Cake, CalendarDays, CheckSquare, Flame, HeartHandshake, ListChecks, MoonStar, NotebookPen, Settings, Sparkles, X } from 'lucide-react';
import { CalendarScreen } from './CalendarScreen';
import App from '@/App';
import { PeopleScreen } from './PeopleScreen';
import { PrayerScreen } from './PrayerScreen';
import { SharedBackground } from './SharedBackground';
import { ThemeToggle } from './ThemeToggle';
import { DetailHome, NotesScreen, TasksScreen } from './ExtraPages';
import { ExtraStore } from './ExtraStore';
import { HabitsScreen, ListsScreen } from './HabitsLists';
import { loadHabits, syncHabitReminders } from '@/lib/habits';
import { loadPeople, syncPeopleNotifications } from '@/lib/people';
import { applyTheme, loadTheme, saveTheme } from '@/lib/theme';
import { inventory, purchase, type BillingInventory, type Product } from '@/lib/billing';
import { loadAccess, redeemCode } from '@/lib/access';

const tabs = [{ id: 'birthdays', label: 'تولدها', icon: Cake }, { id: 'people', label: 'یادی از دیگران', icon: HeartHandshake }, { id: 'prayer', label: 'نماز', icon: MoonStar }, { id: 'store', label: 'صفحات بیشتر', icon: Sparkles }, { id: 'notes', label: 'یادداشت‌ها', icon: NotebookPen }, { id: 'tasks', label: 'کارها', icon: CheckSquare }, { id: 'habits', label: 'عادت‌ها', icon: Flame }, { id: 'lists', label: 'لیست‌ها', icon: ListChecks }, { id: 'calendar', label: 'تقویم', icon: CalendarDays }];
const orderKey = 'birthday-reminder-navigation-order';
const defaultOrder = tabs.map(tab => tab.id);
function loadOrder(): string[] {
  try {
    const stored: unknown = JSON.parse(readData(orderKey) || 'null');
    if (!Array.isArray(stored)) return [...defaultOrder];
    const known = stored.filter((id): id is string => typeof id === 'string' && defaultOrder.includes(id));
    return [...new Set([...known, ...defaultOrder])];
  } catch { return [...defaultOrder]; }
}

export function AppShell() {
  const [order, setOrder] = useState(loadOrder);
  const [active, setActive] = useState(() => { const first = loadOrder().find(id => defaultOrder.indexOf(id) < 4 || id === 'calendar'); return first ? defaultOrder.indexOf(first) : 0; });
  const [showSettings, setShowSettings] = useState(false);
  const [prayerVisited, setPrayerVisited] = useState(false);
  const [theme, setTheme] = useState(loadTheme);
  const touch = useRef<{ x: number; y: number } | null>(null);
  const [drag, setDrag] = useState(0);
  const [dragging, setDragging] = useState(false);
  const [detail, setDetail] = useState<(() => void) | null>(null);
  const [previewPages, setPreviewPages] = useState(false);
  const [purchases, setPurchases] = useState<BillingInventory | null>(null);
  const [access, setAccess] = useState<Product[]>([]);
  const [editingOrder, setEditingOrder] = useState(false);
  const interacted = useRef(false);
  const startup = useRef<Promise<[BillingInventory | null, Product[]]> | null>(null);
  const hold = useRef<{ timer: ReturnType<typeof setTimeout>; x: number; y: number } | null>(null);
  const suppressClick = useRef(false);
  const refreshPurchases = useCallback(async () => { const result = await inventory(); setPurchases(result); }, []);
  const buy = useCallback(async (product: Product) => { await purchase(product); await refreshPurchases(); }, [refreshPurchases]);
  const onDetail = useCallback((close: (() => void) | null) => setDetail(() => close), []);
  const canNotes = previewPages || !!(purchases?.owned.notes || purchases?.owned.full_version) || access.includes('notes') || access.includes('full_version');
  const canTasks = previewPages || !!(purchases?.owned.tasks || purchases?.owned.full_version) || access.includes('tasks') || access.includes('full_version');
  const canHabits = previewPages || !!(purchases?.owned.habits || purchases?.owned.full_version) || access.includes('habits') || access.includes('full_version');
  const canLists = previewPages || !!(purchases?.owned.lists || purchases?.owned.full_version) || access.includes('lists') || access.includes('full_version');
  const displayInventory: BillingInventory = { owned: { notes: !!purchases?.owned.notes || access.includes('notes'), tasks: !!purchases?.owned.tasks || access.includes('tasks'), habits: !!purchases?.owned.habits || access.includes('habits'), lists: !!purchases?.owned.lists || access.includes('lists'), full_version: !!purchases?.owned.full_version || access.includes('full_version') }, prices: purchases?.prices || {} };
  const visibleTabs = order.map(id => { const index = tabs.findIndex(tab => tab.id === id); return { ...tabs[index], index }; }).filter(({ index }) => index < 4 || index === 8 || [canNotes, canTasks, canHabits, canLists][index - 4]);
  const moveTab = (id: string, direction: -1 | 1) => setOrder(current => { const visible = current.filter(item => visibleTabs.some(tab => tab.id === item)); const index = visible.indexOf(id); const adjacent = visible[index + direction]; if (!adjacent) return current; const next = [...current]; const from = next.indexOf(id), to = next.indexOf(adjacent); [next[from], next[to]] = [next[to], next[from]]; return next; });
  const cancelHold = () => { if (hold.current) clearTimeout(hold.current.timer); hold.current = null; };
  useEffect(() => { try { writeData(orderKey, JSON.stringify(order)); } catch { /* Keep the current order for this session. */ } }, [order]);
  useEffect(() => {
    let mounted = true;
    startup.current ??= Promise.all([inventory().catch(() => null), loadAccess()]);
    void startup.current.then(([owned, codes]) => {
      if (!mounted) return;
      setPurchases(owned); setAccess(codes);
      if (!interacted.current) {
        const available = (id: string) => ['birthdays', 'people', 'prayer', 'store', 'calendar'].includes(id) || !!owned?.owned.full_version || codes.includes('full_version') || !!owned?.owned[id as Product] || codes.includes(id as Product);
        const first = loadOrder().find(available);
        if (first) setActive(defaultOrder.indexOf(first));
      }
    });
    const timer = window.setInterval(() => { void loadAccess().then(setAccess); }, 60_000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => () => cancelHold(), []);
  useEffect(() => { void syncPeopleNotifications(loadPeople()); }, []);
  useEffect(() => { void syncHabitReminders(loadHabits()); }, []);
  useEffect(() => { applyTheme(theme); saveTheme(theme); }, [theme]);
  useEffect(() => { window.scrollTo(0, 0); }, [active]);
  useEffect(() => { if (active === 2) setPrayerVisited(true); }, [active]);
  const startHold = (event: React.PointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) return;
    cancelHold();
    hold.current = { x: event.clientX, y: event.clientY, timer: setTimeout(() => { hold.current = null; suppressClick.current = true; setEditingOrder(true); }, 550) };
  };
  const moveHold = (event: React.PointerEvent<HTMLButtonElement>) => { if (hold.current && Math.hypot(event.clientX - hold.current.x, event.clientY - hold.current.y) > 10) cancelHold(); };
  const closeOrder = () => { setEditingOrder(false); window.setTimeout(() => { suppressClick.current = false; }, 300); };
  return <div dir="ltr" className="relative overflow-x-clip" onPointerDownCapture={() => { interacted.current = true; }} onKeyDownCapture={() => { interacted.current = true; }} onTouchStart={(event) => { const target = event.target as HTMLElement; if (showSettings || detail || editingOrder || target.closest('input, textarea, select, [data-no-swipe]')) return; touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY }; }} onTouchMove={(event) => { if (!touch.current) return; const dx = event.touches[0].clientX - touch.current.x; const dy = event.touches[0].clientY - touch.current.y; if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.3) { setDragging(true); setDrag((active === visibleTabs[0].index && dx > 0) || (active === visibleTabs[visibleTabs.length - 1].index && dx < 0) ? dx * .2 : dx); } }} onTouchEnd={() => { if (!touch.current) return; if (dragging && Math.abs(drag) > 60) setActive(current => { const position = visibleTabs.findIndex(tab => tab.index === current); return visibleTabs[Math.max(0, Math.min(visibleTabs.length - 1, position + (drag < 0 ? 1 : -1)))].index; }); touch.current = null; setDrag(0); setDragging(false); }} onTouchCancel={() => { touch.current = null; setDrag(0); setDragging(false); }}>
    <SharedBackground active={active}/>
    {!showSettings && <div dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="absolute top-6 inset-x-0 z-30 max-w-md mx-auto px-4 flex items-center justify-between"><button type="button" onClick={() => setShowSettings(true)} aria-label={tr("تنظیمات")} className="p-2.5 rounded-2xl bg-white/70 dark:bg-slate-900/70 backdrop-blur shadow-sm text-slate-500 dark:text-slate-400 hover:text-rose-500 dark:hover:text-rose-400 hover:bg-white dark:hover:bg-slate-800 transition-all active:scale-95"><Settings className="w-5 h-5"/></button><ThemeToggle mode={theme} onToggle={() => setTheme(theme === 'dark' ? 'light' : 'dark')}/></div>}
    <div className="relative overflow-hidden" style={{ touchAction: 'pan-y' }}><div className={`flex w-full items-start ${dragging ? '' : 'transition-[margin-left] duration-300 ease-out motion-reduce:transition-none'}`} style={{ marginLeft: showSettings ? '0' : `calc(-${order.indexOf(defaultOrder[active]) * 100}% + ${drag}px)` }}>
      <div className={`w-full shrink-0 ${!showSettings && active !== 0 ? 'h-0 invisible' : ''}`} style={{ order: showSettings ? -1 : order.indexOf(defaultOrder[0]) }} aria-hidden={!showSettings && active !== 0} {...{ inert: !showSettings && active !== 0 ? '' : undefined }}><App theme={theme} setTheme={setTheme} showSettings={showSettings} setShowSettings={setShowSettings}/></div>
      <div className={`w-full shrink-0 ${showSettings || active !== 1 ? 'h-0 invisible' : ''}`} style={{ order: order.indexOf(defaultOrder[1]) }} aria-hidden={showSettings || active !== 1} {...{ inert: showSettings || active !== 1 ? '' : undefined }}><PeopleScreen /></div>
      <div className={`w-full shrink-0 ${showSettings || active !== 2 ? 'h-0 invisible' : ''}`} style={{ order: order.indexOf(defaultOrder[2]) }} aria-hidden={showSettings || active !== 2} {...{ inert: showSettings || active !== 2 ? '' : undefined }}>{(prayerVisited || active === 2) && <PrayerScreen />}</div>
      <div className={`w-full shrink-0 ${showSettings || active !== 3 ? 'h-0 invisible' : ''}`} style={{ order: order.indexOf(defaultOrder[3]) }} aria-hidden={showSettings || active !== 3} {...{ inert: showSettings || active !== 3 ? '' : undefined }}><ExtraStore inventory={displayInventory} buy={buy} restore={refreshPurchases} redeem={async code => setAccess(await redeemCode(code))} openPreview={page => { setPreviewPages(true); setActive(({ notes: 4, tasks: 5, habits: 6, lists: 7 })[page]); }} /></div>
      <div className={`w-full shrink-0 ${showSettings || active !== 4 ? 'h-0 invisible' : ''}`} style={{ order: order.indexOf(defaultOrder[4]) }} aria-hidden={showSettings || active !== 4} {...{ inert: showSettings || active !== 4 ? '' : undefined }}>{canNotes && <NotesScreen onDetail={onDetail} />}</div><div className={`w-full shrink-0 ${showSettings || active !== 5 ? 'h-0 invisible' : ''}`} style={{ order: order.indexOf(defaultOrder[5]) }} aria-hidden={showSettings || active !== 5} {...{ inert: showSettings || active !== 5 ? '' : undefined }}>{canTasks && <TasksScreen onDetail={onDetail} />}</div>
      <div className={`w-full shrink-0 ${showSettings || active !== 6 ? 'h-0 invisible' : ''}`} style={{ order: order.indexOf(defaultOrder[6]) }} aria-hidden={showSettings || active !== 6} {...{ inert: showSettings || active !== 6 ? '' : undefined }}>{canHabits && <HabitsScreen onDetail={onDetail} />}</div><div className={`w-full shrink-0 ${showSettings || active !== 7 ? 'h-0 invisible' : ''}`} style={{ order: order.indexOf(defaultOrder[7]) }} aria-hidden={showSettings || active !== 7} {...{ inert: showSettings || active !== 7 ? '' : undefined }}>{canLists && <ListsScreen onDetail={onDetail} />}</div>
      <div className={`w-full shrink-0 ${showSettings || active !== 8 ? 'h-0 invisible' : ''}`} style={{ order: order.indexOf(defaultOrder[8]) }} aria-hidden={showSettings || active !== 8} {...{ inert: showSettings || active !== 8 ? '' : undefined }}><CalendarScreen /></div>
    </div></div>
    {!showSettings && <><nav data-no-swipe aria-label={tr("بخش‌های برنامه")} className={`fixed bottom-0 inset-x-0 z-40 flex justify-center pb-[max(1rem,env(safe-area-inset-bottom))] pointer-events-none transition-all duration-300 motion-reduce:transition-none ${detail ? 'opacity-0 translate-y-4 scale-75' : 'opacity-100 translate-y-0 scale-100'}`}><div className={`flex max-w-[calc(100vw-1rem)] items-center gap-1 overflow-x-auto rounded-full bg-white/80 dark:bg-slate-900/85 backdrop-blur-xl px-2 py-1 shadow-lg shadow-rose-200/60 dark:shadow-black/20 ${detail ? 'pointer-events-none' : 'pointer-events-auto'}`}>{visibleTabs.map(({ label, icon: Icon, index }) => <button key={label} type="button" aria-label={tr(label)} aria-current={active === index ? 'page' : undefined} onPointerDown={startHold} onPointerMove={moveHold} onPointerUp={cancelHold} onPointerCancel={cancelHold} onContextMenu={event => { event.preventDefault(); cancelHold(); suppressClick.current = true; setEditingOrder(true); }} onClick={() => { if (suppressClick.current) { suppressClick.current = false; return; } setActive(index); }} className={`w-9 h-10 shrink-0 flex items-center justify-center rounded-full bounce-button motion-reduce:transition-none ${active === index ? 'scale-110 bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-md' : 'text-slate-400 dark:text-slate-500'}`}><Icon className="w-4 h-4" strokeWidth={active === index ? 2.5 : 1.8}/></button>)}</div></nav>{editingOrder && <div data-no-swipe className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/50" onClick={closeOrder}><section dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} role="dialog" aria-modal="true" aria-labelledby="navigation-order-title" onClick={event => event.stopPropagation()} className="w-full max-w-md max-h-[85vh] overflow-y-auto rounded-t-3xl bg-white dark:bg-slate-900 p-5 shadow-xl"><div className="flex items-center justify-between"><h2 id="navigation-order-title" className="font-bold text-lg">{tr("ترتیب صفحه‌ها")}</h2><button type="button" onClick={closeOrder} aria-label={tr("بستن")} className="p-2 text-slate-500"><X className="w-5 h-5" /></button></div><p className="text-sm text-slate-500 dark:text-slate-400 mt-2 mb-4">{tr("برنامه با اولین صفحه این فهرست باز می‌شود.")}</p><ol className="space-y-2">{visibleTabs.map(({ id, label, icon: Icon }, position) => <li key={id} className="flex items-center gap-3 rounded-2xl bg-slate-50 dark:bg-slate-800 p-3"><Icon className="w-5 h-5 text-rose-500" /><span className="flex-1 text-sm">{tr(label)}{position === 0 && <span className="mr-2 text-xs text-rose-500">{tr("صفحه آغازین")}</span>}</span><button type="button" disabled={position === 0} onClick={() => moveTab(id, -1)} aria-label={`انتقال ${label} به بالا`} className="p-2 text-slate-500 disabled:opacity-25"><ArrowUp className="w-4 h-4" /></button><button type="button" disabled={position === visibleTabs.length - 1} onClick={() => moveTab(id, 1)} aria-label={`انتقال ${label} به پایین`} className="p-2 text-slate-500 disabled:opacity-25"><ArrowDown className="w-4 h-4" /></button></li>)}</ol><button type="button" onClick={closeOrder} className="w-full mt-4 rounded-2xl bg-gradient-to-l from-rose-500 to-orange-500 py-3 font-semibold text-white">{tr("انجام شد")}</button></section></div>}<DetailHome close={detail} /></>}
  </div>;
}
