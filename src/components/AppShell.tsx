import { readData, writeData } from '@/lib/backupStorage';
import { getLanguage, tr } from '@/lib/language';
import { useCallback, useEffect, useLayoutEffect, useRef, useState, type TouchEvent } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { Cake, CalendarDays, CheckSquare, Flame, HeartHandshake, ListChecks, MoonStar, NotebookPen, Settings, ShoppingBag, Sun } from 'lucide-react';
import { adjacentPage, lockSwipeAxis, swipeStep, type SwipeAxis, type SwipePoint } from '@/lib/pageSwipe';
import { NavigationBar } from './NavigationBar';
import { SettingsBackContext } from './SettingsNavigation';
import { TodayScreen } from './TodayScreen';
import { CalendarScreen, type TodayCalendarRequest } from './CalendarScreen';
import App from '@/App';
import { PeopleScreen } from './PeopleScreen';
import { PrayerScreen } from './PrayerScreen';
import { SharedBackground } from './SharedBackground';
import { DetailHome, NotesScreen, TasksScreen } from './ExtraPages';
import { ExtraStore } from './ExtraStore';
import { HabitsScreen, ListsScreen } from './HabitsLists';
import { applyTheme, loadTheme, saveTheme, type ThemeId } from '@/lib/theme';
import { inventory, purchase, type BillingInventory, type Product } from '@/lib/billing';
import { loadAccess, redeemCode } from '@/lib/access';

const tabs = [{ id: 'birthdays', label: 'تولدها', icon: Cake }, { id: 'people', label: 'یادی از دیگران', icon: HeartHandshake }, { id: 'prayer', label: 'نماز', icon: MoonStar }, { id: 'store', label: 'صفحات بیشتر', icon: ShoppingBag }, { id: 'notes', label: 'یادداشت‌ها', icon: NotebookPen }, { id: 'tasks', label: 'کارها', icon: CheckSquare }, { id: 'habits', label: 'عادت‌ها', icon: Flame }, { id: 'lists', label: 'لیست‌ها', icon: ListChecks }, { id: 'calendar', label: 'تقویم', icon: CalendarDays }, { id: 'today', label: 'امروز', icon: Sun }];
const orderKey = 'birthday-reminder-navigation-order';
const defaultOrder = tabs.map(tab => tab.id);
function loadOrder(): string[] {
  try {
    const stored: unknown = JSON.parse(readData(orderKey) || 'null');
    if (!Array.isArray(stored)) return [...defaultOrder.filter(id => id !== 'store'), 'store'];
    const known = stored.filter((id): id is string => typeof id === 'string' && defaultOrder.includes(id));
    return [...new Set([...known, ...defaultOrder])].filter(id => id !== 'store').concat('store');
  } catch { return [...defaultOrder.filter(id => id !== 'store'), 'store']; }
}

export function AppShell() {
  const [order, setOrder] = useState(loadOrder);
  const [active, setActive] = useState(() => { const first = loadOrder().find(id => defaultOrder.indexOf(id) < 4 || id === 'calendar' || id === 'today'); return first ? defaultOrder.indexOf(first) : 0; });
  const [settingsPhase, setSettingsPhase] = useState<'closed' | 'open' | 'closing'>('closed');
  const showSettings = settingsPhase !== 'closed';
  const [settingsContainer, setSettingsContainer] = useState<HTMLDivElement | null>(null);
  const settingsBack = useRef<(() => void) | null>(null);
  const origin = useRef<{ trigger: HTMLElement | null; scrollX: number; scrollY: number } | null>(null);
  const settingsPreview = useRef(false);
  const [calendarRequest, setCalendarRequest] = useState<TodayCalendarRequest | undefined>();
  const shell = useRef<HTMLDivElement>(null);
  const focus = (selector: string) => requestAnimationFrame(() => {
    const element = shell.current?.querySelector<HTMLElement>(selector);
    if (!element) return;
    if (element.matches('h1')) element.tabIndex = -1;
    element.focus({ preventScroll: true });
  });
  const navigate = (index: number) => {
    setActive(index);
    focus('[data-page-active] h1');
  };
  const changeSettings = (show: boolean, trigger?: HTMLElement) => {
    if (show) {
      if (showSettings) return;
      origin.current = { trigger: trigger ?? null, scrollX: window.scrollX, scrollY: window.scrollY };
      touch.current = null;
      setDrag(null);
      setSettingsPhase('open');
    } else if (settingsPhase === 'open') {
      setSettingsPhase('closing');
    }
  };
  const openTodayItem = (index: number) => {
    if (index === 8) setCalendarRequest({ add: false });
    navigate(index);
  };
  const addTodayEvent = () => { setCalendarRequest({ add: true }); setActive(8); };
  const returnToToday = () => { setActive(9); focus('[data-today-add]'); };
  const [theme, setThemeState] = useState(loadTheme);
  const setTheme = (id: ThemeId) => { setThemeState(id); saveTheme(id); };
  const touch = useRef<{ id: number; start: SwipePoint; axis: SwipeAxis } | null>(null);
  const ignoreClickUntil = useRef(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [detail, setDetail] = useState<(() => void) | null>(null);
  const [previewPages, setPreviewPages] = useState(false);
  const [purchases, setPurchases] = useState<BillingInventory | null>(null);
  const [access, setAccess] = useState<Product[]>([]);
  const [, refreshLanguage] = useState(0);
  const interacted = useRef(false);
  const startup = useRef<Promise<[BillingInventory | null, Product[]]> | null>(null);
  const refreshPurchases = useCallback(async () => { const result = await inventory(); setPurchases(result); }, []);
  const buy = useCallback(async (product: Product) => { await purchase(product); await refreshPurchases(); }, [refreshPurchases]);
  const onDetail = useCallback((close: (() => void) | null) => setDetail(() => close), []);
  const handleBack = useRef<(keyboard: boolean) => boolean>(() => false);
  useLayoutEffect(() => {
    handleBack.current = keyboard => {
      const dialogs = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')];
      const dialog = dialogs.find(item => item.contains(document.activeElement)) ?? dialogs[dialogs.length - 1];
      if (dialog) {
        // Escape already generates a native cancel event for modal dialogs.
        if (keyboard) return false;
        if (dialog.dispatchEvent(new Event('cancel', { cancelable: true, bubbles: true }))) dialog.close();
        return true;
      }
      const overlays = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')];
      const overlay = overlays.reverse().find(item => item.getClientRects().length && !item.closest('[inert]'));
      if (overlay) {
        overlay.querySelector<HTMLButtonElement>('button[data-app-back]')?.click();
        return true;
      }
      if (settingsPhase === 'closing') return true;
      if (showSettings) {
        settingsBack.current?.();
        return true;
      }
      if (detail) {
        detail();
        return true;
      }
      const cancel = shell.current?.querySelector<HTMLButtonElement>('nav button[data-app-back]')
        ?? shell.current?.querySelector<HTMLButtonElement>('[data-page-active] button[data-app-back]');
      if (cancel) {
        cancel.click();
        return true;
      }
      return false;
    };
  }, [detail, settingsPhase, showSettings]);
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.repeat && handleBack.current(true)) event.preventDefault();
    };
    window.addEventListener('keydown', onKeyDown);
    const listener = Capacitor.getPlatform() === 'android' ? NativeApp.addListener('backButton', ({ canGoBack }) => {
      if (handleBack.current(false)) return;
      if (canGoBack) window.history.back();
      else void NativeApp.minimizeApp();
    }) : null;
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      if (listener) void listener.then(handle => handle.remove());
    };
  }, []);
  useLayoutEffect(() => {
    if (!settingsContainer) return;
    if (settingsPhase === 'closed') {
      if (settingsPreview.current) {
        settingsPreview.current = false;
        focus('[data-page-active] h1');
        return;
      }
      const saved = origin.current;
      if (!saved) return;
      origin.current = null;
      window.scrollTo(saved.scrollX, saved.scrollY);
      const trigger = saved.trigger?.isConnected && saved.trigger.getClientRects().length ? saved.trigger : shell.current?.querySelector<HTMLElement>('[data-settings-button]');
      trigger?.focus({ preventScroll: true });
      return;
    }
    const exiting = settingsPhase === 'closing';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !settingsContainer.animate) {
      if (exiting) setSettingsPhase('closed');
      return;
    }
    const frames = [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }];
    const animation = settingsContainer.animate(exiting ? frames.reverse() : frames, {
      duration: 200,
      easing: exiting ? 'ease-in' : 'ease-out',
      fill: exiting ? 'forwards' : 'none',
    });
    if (exiting) void animation.finished.then(() => setSettingsPhase('closed'), () => {});
    return () => animation.cancel();
  }, [settingsContainer, settingsPhase]);
  const canNotes = previewPages || !!(purchases?.owned.notes || purchases?.owned.full_version) || access.includes('notes') || access.includes('full_version');
  const canTasks = previewPages || !!(purchases?.owned.tasks || purchases?.owned.full_version) || access.includes('tasks') || access.includes('full_version');
  const canHabits = previewPages || !!(purchases?.owned.habits || purchases?.owned.full_version) || access.includes('habits') || access.includes('full_version');
  const canLists = previewPages || !!(purchases?.owned.lists || purchases?.owned.full_version) || access.includes('lists') || access.includes('full_version');
  const displayInventory: BillingInventory = { owned: { notes: !!purchases?.owned.notes || access.includes('notes'), tasks: !!purchases?.owned.tasks || access.includes('tasks'), habits: !!purchases?.owned.habits || access.includes('habits'), lists: !!purchases?.owned.lists || access.includes('lists'), full_version: !!purchases?.owned.full_version || access.includes('full_version') }, prices: purchases?.prices || {} };
  const fullVersion = displayInventory.owned.full_version;
  const visibleTabs = order.map(id => { const index = tabs.findIndex(tab => tab.id === id); return { ...tabs[index], index }; }).filter(({ index }) => index === 3 ? !fullVersion : index < 3 || index >= 8 || [canNotes, canTasks, canHabits, canLists][index - 4]);
  const reorderTab = (id: string, target: string) => setOrder(current => { if (id === 'store' || target === 'store') return current; const next = [...current]; const from = next.indexOf(id), to = next.indexOf(target); if (from < 0 || to < 0) return current; next.splice(from, 1); next.splice(to, 0, id); return next; });
  useEffect(() => {
    if (fullVersion && active === 3 && !showSettings) {
      origin.current = { trigger: null, scrollX: 0, scrollY: 0 };
      setActive(0);
      setSettingsPhase('open');
    }
  }, [fullVersion, active, showSettings]);
  useEffect(() => { try { writeData(orderKey, JSON.stringify(order)); } catch { /* Keep the current order for this session. */ } }, [order]);
  useEffect(() => {
    let mounted = true;
    startup.current ??= Promise.all([inventory().catch(() => null), loadAccess()]);
    void startup.current.then(([owned, codes]) => {
      if (!mounted) return;
      setPurchases(owned); setAccess(codes);
      if (!interacted.current) {
        const available = (id: string) => id !== 'store' && (['birthdays', 'people', 'prayer', 'calendar', 'today'].includes(id) || !!owned?.owned.full_version || codes.includes('full_version') || !!owned?.owned[id as Product] || codes.includes(id as Product));
        const first = loadOrder().find(available);
        if (first) setActive(defaultOrder.indexOf(first));
      }
    });
    const timer = window.setInterval(() => { void loadAccess().then(setAccess); }, 60_000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    const update = () => refreshLanguage(value => value + 1);
    window.addEventListener('birthday-reminder-language-changed', update);
    return () => window.removeEventListener('birthday-reminder-language-changed', update);
  }, []);
  useEffect(() => { applyTheme(theme); }, [theme]);
  useEffect(() => { const update = () => setThemeState(loadTheme()); window.addEventListener('birthday-reminder-data-changed', update); return () => window.removeEventListener('birthday-reminder-data-changed', update); }, []);
  useEffect(() => { window.scrollTo(0, 0); }, [active]);
  const position = visibleTabs.findIndex(tab => tab.index === active);
  const resetSwipe = () => { touch.current = null; setDrag(null); };
  const readPoint = (finger: { clientX: number; clientY: number }, time: number) => ({ x: finger.clientX, y: finger.clientY, time });
  const startSwipe = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) { resetSwipe(); return; }
    const target = event.target as Element;
    if (showSettings || detail || target.closest('input, textarea, select, [contenteditable], [data-no-swipe], dialog, [role="dialog"]')) return;
    const finger = event.touches[0];
    // Keep Android's edge Back gesture out of horizontal tab paging.
    if (Capacitor.getPlatform() === 'android' && (finger.clientX < 24 || finger.clientX > window.innerWidth - 24)) return;
    touch.current = { id: finger.identifier, start: readPoint(finger, event.timeStamp), axis: null };
  };
  const moveSwipe = (event: TouchEvent<HTMLDivElement>) => {
    const gesture = touch.current;
    if (!gesture) return;
    if (event.touches.length !== 1) { resetSwipe(); return; }
    const finger = event.touches[0];
    if (finger.identifier !== gesture.id) { resetSwipe(); return; }
    const point = readPoint(finger, event.timeStamp);
    gesture.axis = lockSwipeAxis(gesture.axis, gesture.start, point);
    if (gesture.axis !== 'horizontal') return;
    const distance = point.x - gesture.start.x;
    const hasNeighbor = adjacentPage(position, visibleTabs.length, distance < 0 ? 1 : -1) !== position;
    setDrag(hasNeighbor ? distance : distance * .18);
  };
  const endSwipe = (event: TouchEvent<HTMLDivElement>) => {
    const gesture = touch.current;
    if (!gesture) return;
    const finger = Array.from(event.changedTouches).find(item => item.identifier === gesture.id);
    resetSwipe();
    if (!finger || event.touches.length || showSettings || detail) return;
    const step = swipeStep(gesture.axis, gesture.start, readPoint(finger, event.timeStamp));
    if (!step) return;
    ignoreClickUntil.current = performance.now() + 350;
    const target = visibleTabs[adjacentPage(position, visibleTabs.length, step)];
    if (target && target.index !== active) navigate(target.index);
  };
  return <div ref={shell} dir="ltr" className="relative overflow-x-clip">
    <SharedBackground active={active}/>
    {!detail && <div data-no-swipe aria-hidden={showSettings} {...{ inert: showSettings ? '' : undefined }} dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="absolute top-[max(1.5rem,env(safe-area-inset-top))] inset-x-0 z-30 max-w-md mx-auto px-4 flex justify-end pointer-events-none">
      <button type="button" data-settings-button aria-label={tr('تنظیمات')} title={tr('تنظیمات')} onClick={event => { interacted.current = true; changeSettings(true, event.currentTarget); }} className="app-settings-button pointer-events-auto"><Settings size={18} aria-hidden="true" /></button>
    </div>}
    <div className="relative overflow-clip" aria-hidden={showSettings} {...{ inert: showSettings ? '' : undefined }} style={{ touchAction: 'pan-y pinch-zoom' }} onPointerDownCapture={() => { interacted.current = true; ignoreClickUntil.current = 0; }} onKeyDownCapture={() => { interacted.current = true; }} onTouchStart={startSwipe} onTouchMove={moveSwipe} onTouchEnd={endSwipe} onTouchCancel={resetSwipe} onClickCapture={event => { if (event.detail && performance.now() < ignoreClickUntil.current) { event.preventDefault(); event.stopPropagation(); } }}>
    <div className={`flex w-full items-start ${drag === null ? 'transition-[margin-left] duration-200 ease-out motion-reduce:transition-none' : ''}`} style={{ marginLeft: `calc(${-Math.max(position, 0) * 100}% + ${drag ?? 0}px)` }}>
      <div className={`w-full shrink-0 ${active !== 0 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[0]) }} data-page-active={active === 0 ? '' : undefined} aria-hidden={active !== 0} {...{ inert: active !== 0 ? '' : undefined }}><SettingsBackContext.Provider value={settingsBack}><App settingsContainer={settingsContainer} theme={theme} setTheme={setTheme} showSettings={showSettings} setShowSettings={changeSettings} shop={<ExtraStore inventory={displayInventory} buy={buy} restore={refreshPurchases} redeem={async code => setAccess(await redeemCode(code))} openPreview={page => { setPreviewPages(true); origin.current = null; settingsPreview.current = true; changeSettings(false); setActive(({ notes: 4, tasks: 5, habits: 6, lists: 7 })[page]); }} />}/></SettingsBackContext.Provider></div>
      <div className={`w-full shrink-0 ${active !== 1 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[1]), display: visibleTabs.some(tab => tab.index === 1) ? undefined : 'none' }} data-page-active={active === 1 ? '' : undefined} aria-hidden={active !== 1} {...{ inert: active !== 1 ? '' : undefined }}><PeopleScreen /></div>
      <div className={`w-full shrink-0 ${active !== 2 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[2]), display: visibleTabs.some(tab => tab.index === 2) ? undefined : 'none' }} data-page-active={active === 2 ? '' : undefined} aria-hidden={active !== 2} {...{ inert: active !== 2 ? '' : undefined }}><PrayerScreen /></div>
      <div className={`w-full shrink-0 ${active !== 3 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[3]), display: visibleTabs.some(tab => tab.index === 3) ? undefined : 'none' }} data-page-active={active === 3 ? '' : undefined} aria-hidden={active !== 3} {...{ inert: active !== 3 ? '' : undefined }}><ExtraStore inventory={displayInventory} buy={buy} restore={refreshPurchases} redeem={async code => setAccess(await redeemCode(code))} openPreview={page => { setPreviewPages(true); setActive(({ notes: 4, tasks: 5, habits: 6, lists: 7 })[page]); }} /></div>
      <div className={`w-full shrink-0 ${active !== 4 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[4]), display: visibleTabs.some(tab => tab.index === 4) ? undefined : 'none' }} data-page-active={active === 4 ? '' : undefined} aria-hidden={active !== 4} {...{ inert: active !== 4 ? '' : undefined }}>{canNotes && <NotesScreen onDetail={onDetail} />}</div><div className={`w-full shrink-0 ${active !== 5 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[5]), display: visibleTabs.some(tab => tab.index === 5) ? undefined : 'none' }} data-page-active={active === 5 ? '' : undefined} aria-hidden={active !== 5} {...{ inert: active !== 5 ? '' : undefined }}>{canTasks && <TasksScreen onDetail={onDetail} />}</div>
      <div className={`w-full shrink-0 ${active !== 6 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[6]), display: visibleTabs.some(tab => tab.index === 6) ? undefined : 'none' }} data-page-active={active === 6 ? '' : undefined} aria-hidden={active !== 6} {...{ inert: active !== 6 ? '' : undefined }}>{canHabits && <HabitsScreen onDetail={onDetail} />}</div><div className={`w-full shrink-0 ${active !== 7 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[7]), display: visibleTabs.some(tab => tab.index === 7) ? undefined : 'none' }} data-page-active={active === 7 ? '' : undefined} aria-hidden={active !== 7} {...{ inert: active !== 7 ? '' : undefined }}>{canLists && <ListsScreen onDetail={onDetail} />}</div>
      <div className={`w-full shrink-0 ${active !== 8 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[8]), display: visibleTabs.some(tab => tab.index === 8) ? undefined : 'none' }} data-page-active={active === 8 ? '' : undefined} aria-hidden={active !== 8} {...{ inert: active !== 8 ? '' : undefined }}><CalendarScreen todayRequest={calendarRequest} onReturnToToday={returnToToday} /></div>
      <div className={`w-full shrink-0 ${active !== 9 ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(defaultOrder[9]), display: visibleTabs.some(tab => tab.index === 9) ? undefined : 'none' }} data-page-active={active === 9 ? '' : undefined} aria-hidden={active !== 9} {...{ inert: active !== 9 ? '' : undefined }}><TodayScreen active={!showSettings && active === 9 && visibleTabs.some(tab => tab.index === 9)} canTasks={canTasks} canHabits={canHabits} open={openTodayItem} addEvent={addTodayEvent} /></div>
    </div></div>
    <NavigationBar tabs={visibleTabs} active={active} hidden={showSettings || !!detail} onSelect={index => { interacted.current = true; navigate(index); }} onReorder={reorderTab} />
    {!showSettings && detail && <DetailHome close={detail} />}
    <div ref={setSettingsContainer} hidden={!showSettings} aria-hidden={settingsPhase === 'closing'} {...{ inert: settingsPhase === 'closing' ? '' : undefined }} className="fixed inset-0 z-[60] overflow-x-hidden overflow-y-auto overscroll-contain bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950" />
  </div>;
}
