import { useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode, type TouchEvent } from 'react';
import { App as NativeApp } from '@capacitor/app';
import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { Bell, Cake, CalendarDays, ChevronLeft, ChevronRight, HeartHandshake, Settings, Sun } from 'lucide-react';
import App from '@/App';
import { getLanguage, tr } from '@/lib/language';
import { dataChanged, readData, writeData, type BackupKey } from '@/lib/backupStorage';
import { adjacentPage, lockSwipeAxis, swipeStep, type SwipeAxis, type SwipePoint } from '@/lib/pageSwipe';
import { destinationOrder, destinations, notificationRoute, orderKey, storedOrder, type Destination, type PaidPage, type RecordRoute } from '@/lib/navigation';
import { applyTheme, loadTheme, saveTheme, type ThemeId } from '@/lib/theme';
import { inventory, purchase, type BillingInventory, type Product } from '@/lib/billing';
import { loadAccess, redeemCode } from '@/lib/access';
import { localDay } from '@/lib/habits';
import { loadCalendarEvents } from '@/lib/calendar';
import { loadBirthdays } from '@/lib/birthdayStorage';
import { loadSettings } from '@/lib/settings';
import { loadPeople } from '@/lib/people';
import { NavigationBar } from './NavigationBar';
import { SettingsBackContext } from './SettingsNavigation';
import type { SettingsPage } from './SettingsScreen';
import { TodayScreen } from './TodayScreen';
import { CalendarEventEditor, CalendarScreen } from './CalendarScreen';
import { PeopleList, PersonEditor } from './PeopleScreen';
import { PrayerScreen } from './PrayerScreen';
import { SharedBackground } from './SharedBackground';
import { NotesScreen, TasksScreen } from './ExtraPages';
import { ExtraStore } from './ExtraStore';
import { HabitsScreen, ListsScreen } from './HabitsLists';
import { AddMenu, DailyPlan, LockedPage, Notebook, PersonalReminders, RemindersHeader, type AddKind, type ReminderFilter } from './Destinations';
import { ActivityProgressScreen } from './PlanTracking';
import { PageFrame } from './PageFrame';

const tabDefinitions = {
  reminders: { label: 'یادآورها', icon: Bell },
  today: { label: 'امروز', icon: Sun },
  plan: { label: 'برنامه روزانه', icon: CalendarDays },
};
const recordKeys: Record<PaidPage, BackupKey> = {
  notes: 'extra-notes', tasks: 'extra-tasks', habits: 'extra-habits', lists: 'extra-lists',
};
const paidComponents = { notes: NotesScreen, tasks: TasksScreen, habits: HabitsScreen, lists: ListsScreen };

type Layer =
  | { kind: 'add'; includeEvent: boolean }
  | { kind: 'birthday' | 'person'; id?: string }
  | { kind: 'event'; id?: string; date?: string; personal?: boolean }
  | { kind: 'calendar' | 'prayer'; date: string }
  | { kind: 'paid'; page: PaidPage; id?: string }
  | { kind: 'notebook' | 'progress' | 'missing' };
type Origin = { trigger?: HTMLElement; scrollX: number; scrollY: number };
type Entry = { key: number; route: Layer; origin: Origin };
type PageHistory = { owner: string; trail: number[]; settings: boolean };

function currentFocus() {
  return document.activeElement instanceof HTMLElement && document.activeElement !== document.body ? document.activeElement : undefined;
}
function captureOrigin(trigger?: HTMLElement): Origin {
  return { trigger: trigger ?? currentFocus(), scrollX: window.scrollX, scrollY: window.scrollY };
}
function recordExists(key: BackupKey, id: string) {
  try {
    const data: unknown = JSON.parse(readData(key) ?? '[]');
    return Array.isArray(data) && data.some(record => record?.id === id);
  } catch { return false; }
}

export function AppShell() {
  const [preference, setPreference] = useState(storedOrder);
  const [active, setActive] = useState<Destination>(() => destinationOrder(preference, () => false)[0]);
  const [filter, setFilter] = useState<ReminderFilter>('all');
  const [planDate, setPlanDate] = useState(localDay);
  const [theme, setThemeState] = useState(loadTheme);
  const setTheme = (id: ThemeId) => { saveTheme(id); setThemeState(id); };
  const [, refreshLanguage] = useState(0);
  const [inventoryReady, setInventoryReady] = useState(false);
  const [purchases, setPurchases] = useState<BillingInventory | null>(null);
  const [access, setAccess] = useState<Product[]>([]);
  const interacted = useRef(false);
  const startup = useRef<Promise<[BillingInventory | null, Product[]]> | null>(null);
  const grants = (product: Product) => !!purchases?.owned[product] || access.includes(product);
  const owns = (page: PaidPage) => grants(page) || grants('full_version');
  const order = destinationOrder(preference, owns);
  const displayInventory: BillingInventory = {
    owned: { notes: grants('notes'), tasks: grants('tasks'), habits: grants('habits'), lists: grants('lists'), full_version: grants('full_version') },
    prices: purchases?.prices ?? {},
  };
  const refreshPurchases = useCallback(async () => { const result = await inventory(); setPurchases(result); }, []);
  const buy = useCallback(async (product: Product) => { await purchase(product); await refreshPurchases(); }, [refreshPurchases]);

  const shell = useRef<HTMLDivElement>(null);
  const [stack, setStack] = useState<Entry[]>([]);
  const stackRef = useRef<Entry[]>([]);
  const sequence = useRef(0);
  const historyOwner = useRef(crypto.randomUUID());
  const historyEntries = useRef(new Map<number, Entry>());
  const returning = useRef<Origin | null>(null);
  const closing = useRef(false);
  const activeDetail = useRef<(() => void) | null>(null);
  const [birthdayEditor, setBirthdayEditor] = useState<HTMLDivElement | null>(null);
  const [settingsPhase, setSettingsPhase] = useState<'closed' | 'open' | 'closing'>('closed');
  const showSettings = settingsPhase !== 'closed';
  const [settingsContainer, setSettingsContainer] = useState<HTMLDivElement | null>(null);
  const [settingsStart, setSettingsStart] = useState<SettingsPage>('list');
  const [storePreview, setStorePreview] = useState<PaidPage>();
  const settingsBack = useRef<(() => void) | null>(null);
  const settingsOrigin = useRef<Origin | null>(null);
  const queuedNative = useRef<(() => void) | null>(null);
  const top = stack[stack.length - 1];

  const touch = useRef<{ id: number; start: SwipePoint; axis: SwipeAxis } | null>(null);
  const ignoreClickUntil = useRef(0);
  const [drag, setDrag] = useState<number | null>(null);
  const resetSwipe = () => { touch.current = null; setDrag(null); };

  const focusHeading = (selector: string) => {
    requestAnimationFrame(() => {
      const scope = shell.current?.querySelector<HTMLElement>(selector);
      const element = scope?.querySelector<HTMLElement>('h1, [data-layer-title], input, [data-layer-back]');
      if (!element) return;
      if (element.matches('h1, [data-layer-title]')) element.tabIndex = -1;
      element.focus({ preventScroll: true });
    });
  };
  const restoreOrigin = (origin: Origin) => {
    window.scrollTo(origin.scrollX, origin.scrollY);
    if (origin.trigger?.isConnected && origin.trigger.getClientRects().length && !origin.trigger.closest('[inert]')) {
      origin.trigger.focus({ preventScroll: true });
    } else focusHeading(stackRef.current.length ? '[data-layer-active]' : '[data-page-active]');
  };
  const pushHistory = (trail: Entry[], settings = false, replace = false) => {
    const state: PageHistory = { owner: historyOwner.current, trail: trail.map(entry => entry.key), settings };
    if (replace) window.history.replaceState(state, '');
    else window.history.pushState(state, '');
  };
  const updateStack = (next: Entry[]) => { stackRef.current = next; setStack(next); };
  const showLayer = (route: Layer, trigger?: HTMLElement, replace = false) => {
    if (closing.current) return;
    interacted.current = true;
    resetSwipe();
    const previous = stackRef.current;
    const entry: Entry = {
      key: ++sequence.current, route,
      origin: replace && previous.length ? previous[previous.length - 1].origin : captureOrigin(trigger),
    };
    const next = [...(replace ? previous.slice(0, -1) : previous), entry];
    historyEntries.current.set(entry.key, entry);
    pushHistory(next, false, replace);
    activeDetail.current = null;
    updateStack(next);
  };
  const hideLayer = () => {
    if (closing.current || !stackRef.current.length) return;
    closing.current = true;
    window.history.back();
  };
  const changeSettings = (show: boolean, trigger?: HTMLElement, initial: SettingsPage = 'list', preview?: PaidPage) => {
    if (show) {
      if (showSettings || closing.current) return;
      interacted.current = true;
      settingsOrigin.current = captureOrigin(trigger);
      resetSwipe();
      setSettingsStart(initial);
      setStorePreview(preview);
      pushHistory(stackRef.current, true);
      setSettingsPhase('open');
    } else if (settingsPhase === 'open' && !closing.current) {
      closing.current = true;
      window.history.back();
    }
  };
  const finishSettings = () => setSettingsPhase('closing');
  const closeModal = (keyboard: boolean) => {
    const dialogs = [...document.querySelectorAll<HTMLDialogElement>('dialog[open]')];
    const dialog = dialogs.find(item => item.contains(document.activeElement)) ?? dialogs[dialogs.length - 1];
    if (dialog) {
      if (!keyboard && dialog.dispatchEvent(new Event('cancel', { cancelable: true, bubbles: true }))) dialog.close();
      return keyboard ? 'native' : 'closed';
    }
    const overlays = [...document.querySelectorAll<HTMLElement>('[role="dialog"][aria-modal="true"]')];
    const overlay = overlays.reverse().find(item => item.getClientRects().length && !item.closest('[inert], [hidden]'));
    const dismiss = overlay?.querySelector<HTMLButtonElement>('button[data-app-back]');
    if (dismiss) { dismiss.click(); return 'closed'; }
    return null;
  };
  const back = useRef<(keyboard: boolean) => boolean>(() => false);
  const onPop = useRef<(event: PopStateEvent) => void>(() => {});
  useLayoutEffect(() => {
    back.current = keyboard => {
      const modal = closeModal(keyboard);
      if (modal) return modal === 'closed';
      if (closing.current || settingsPhase === 'closing') return true;
      if (showSettings) { settingsBack.current?.(); return true; }
      if (activeDetail.current) { activeDetail.current(); return true; }
      if (stackRef.current.length) { hideLayer(); return true; }
      const cancel = shell.current?.querySelector<HTMLButtonElement>('nav button[data-app-back]')
        ?? shell.current?.querySelector<HTMLButtonElement>('[data-page-active] button[data-app-back]');
      if (cancel) { cancel.click(); return true; }
      return false;
    };
    onPop.current = event => {
      const state = event.state as PageHistory | null;
      const trail = state?.owner === historyOwner.current ? state.trail : [];
      if (settingsPhase === 'open') {
        if (closing.current) { closing.current = false; finishSettings(); }
        else {
          pushHistory(stackRef.current, true);
          if (!closeModal(false)) settingsBack.current?.();
        }
        return;
      }
      if (state?.owner === historyOwner.current && state.settings) {
        // Forward to a closed Settings entry should leave the current app surface usable.
        pushHistory(stackRef.current, false, true);
        return;
      }
      const previous = stackRef.current;
      if (!closing.current && previous.length > trail.length) {
        if (closeModal(false)) { pushHistory(previous); return; }
        if (activeDetail.current) {
          pushHistory(previous);
          activeDetail.current();
          return;
        }
      }
      closing.current = false;
      const next = trail.flatMap(key => {
        const entry = historyEntries.current.get(key);
        return entry ? [entry] : [];
      });
      returning.current = previous.length > next.length ? previous[next.length].origin : null;
      activeDetail.current = null;
      updateStack(next);
    };
  });
  useLayoutEffect(() => {
    if (returning.current) {
      const origin = returning.current;
      returning.current = null;
      restoreOrigin(origin);
    } else if (top) focusHeading('[data-layer-active]');
  }, [top?.key]);
  useLayoutEffect(() => {
    if (!settingsContainer) return;
    if (settingsPhase === 'closed') {
      const saved = settingsOrigin.current;
      settingsOrigin.current = null;
      if (saved) restoreOrigin(saved);
      const pending = queuedNative.current;
      queuedNative.current = null;
      pending?.();
      return;
    }
    const exiting = settingsPhase === 'closing';
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || !settingsContainer.animate) {
      if (exiting) setSettingsPhase('closed');
      return;
    }
    const frames = [{ opacity: 0, translate: '0 12px' }, { opacity: 1, translate: '0 0' }];
    const animation = settingsContainer.animate(exiting ? frames.reverse() : frames, {
      duration: 200, easing: exiting ? 'ease-in' : 'ease-out', fill: exiting ? 'forwards' : 'none',
    });
    if (exiting) void animation.finished.then(() => setSettingsPhase('closed'), () => {});
    return () => animation.cancel();
  }, [settingsContainer, settingsPhase]);

  const navigate = (destination: Destination) => {
    interacted.current = true;
    if (destination !== active) {
      setActive(destination);
      window.scrollTo(0, 0);
    }
    focusHeading('[data-page-active]');
  };
  const openRecord = (target: RecordRoute, trigger?: HTMLElement) => {
    if (target.kind === 'prayer') { showLayer({ kind: 'prayer', date: active === 'plan' ? planDate : localDay() }, trigger); return; }
    if (target.kind === 'routine') { showLayer({ kind: 'missing' }, trigger); return; }
    if (target.kind === 'birthday') { showLayer({ kind: 'birthday', id: target.id }, trigger); return; }
    if (target.kind === 'person') { showLayer({ kind: 'person', id: target.id }, trigger); return; }
    if (target.kind === 'event') { showLayer({ kind: 'event', id: target.id }, trigger); return; }
    const pages = { task: 'tasks', habit: 'habits', note: 'notes', list: 'lists' } as const;
    showLayer({ kind: 'paid', page: pages[target.kind], id: target.id }, trigger);
  };
  const nativeOpen = useRef<(target: RecordRoute | 'today') => void>(() => {});
  useLayoutEffect(() => {
    nativeOpen.current = target => {
      const open = () => {
        if (target === 'today') { navigate('today'); return; }
        const current = stackRef.current[stackRef.current.length - 1]?.route;
        if ('id' in target && current && 'id' in current && target.id === current.id) return;
        openRecord(target);
      };
      if (showSettings) {
        queuedNative.current = open;
        changeSettings(false);
      } else open();
    };
  });
  useEffect(() => {
    const keyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.defaultPrevented && !event.repeat && back.current(true)) event.preventDefault();
    };
    const popState = (event: PopStateEvent) => onPop.current(event);
    window.addEventListener('keydown', keyDown);
    window.addEventListener('popstate', popState);
    const listeners = Capacitor.isNativePlatform() ? [
      NativeApp.addListener('appUrlOpen', ({ url }) => { if (url === 'birthday-reminder://today') nativeOpen.current('today'); }),
      LocalNotifications.addListener('localNotificationActionPerformed', ({ notification }) => {
        const target = notificationRoute(notification.extra);
        if (target) nativeOpen.current(target);
      }),
    ] : [];
    let mounted = true;
    if (Capacitor.isNativePlatform()) void NativeApp.getLaunchUrl().then(launch => {
      if (mounted && launch?.url === 'birthday-reminder://today') nativeOpen.current('today');
    }).catch(() => {});
    if (Capacitor.getPlatform() === 'android') listeners.push(NativeApp.addListener('backButton', ({ canGoBack }) => {
      if (back.current(false)) return;
      if (canGoBack) window.history.back();
      else void NativeApp.minimizeApp();
    }));
    return () => {
      mounted = false;
      window.removeEventListener('keydown', keyDown);
      window.removeEventListener('popstate', popState);
      for (const listener of listeners) void listener.then(handle => handle.remove()).catch(() => {});
    };
  }, []);
  useEffect(() => {
    let mounted = true;
    startup.current ??= Promise.all([inventory().catch(() => null), loadAccess()]);
    void startup.current.then(([owned, codes]) => {
      if (!mounted) return;
      setPurchases(owned);
      setAccess(codes);
      setInventoryReady(true);
      if (!interacted.current) {
        const next = destinationOrder(storedOrder(), page => !!owned?.owned[page] || !!owned?.owned.full_version || codes.includes(page) || codes.includes('full_version'));
        setActive(next[0]);
      }
    });
    const timer = window.setInterval(() => { void loadAccess().then(codes => { if (mounted) setAccess(codes); }); }, 60_000);
    return () => { mounted = false; window.clearInterval(timer); };
  }, []);
  useEffect(() => {
    const language = () => refreshLanguage(value => value + 1);
    const data = () => {
      setThemeState(loadTheme());
      const next = storedOrder();
      setPreference(previous => previous.join('\0') === next.join('\0') ? previous : next);
    };
    window.addEventListener('birthday-reminder-language-changed', language);
    window.addEventListener(dataChanged, data);
    return () => { window.removeEventListener('birthday-reminder-language-changed', language); window.removeEventListener(dataChanged, data); };
  }, []);
  useEffect(() => { applyTheme(theme); }, [theme]);

  const reorder = (id: string, target: string) => {
    const next = [...order];
    const from = next.findIndex(item => item === id);
    const to = next.findIndex(item => item === target);
    if (from < 0 || to < 0 || from === to) return;
    interacted.current = true;
    next.splice(to, 0, ...next.splice(from, 1));
    try { writeData(orderKey, JSON.stringify(next)); } catch { /* Keep the session order. */ }
    setPreference(next);
  };
  const position = order.indexOf(active);
  const point = (finger: { clientX: number; clientY: number }, time: number): SwipePoint => ({ x: finger.clientX, y: finger.clientY, time });
  const startSwipe = (event: TouchEvent<HTMLDivElement>) => {
    if (event.touches.length !== 1) { resetSwipe(); return; }
    const target = event.target as Element;
    if (showSettings || top || target.closest('input, textarea, select, [contenteditable], [data-no-swipe], dialog, [role="dialog"]')) return;
    const finger = event.touches[0];
    if (Capacitor.getPlatform() === 'android' && (finger.clientX < 24 || finger.clientX > window.innerWidth - 24)) return;
    touch.current = { id: finger.identifier, start: point(finger, event.timeStamp), axis: null };
  };
  const moveSwipe = (event: TouchEvent<HTMLDivElement>) => {
    const gesture = touch.current;
    if (!gesture) return;
    if (event.touches.length !== 1 || event.touches[0].identifier !== gesture.id) { resetSwipe(); return; }
    const current = point(event.touches[0], event.timeStamp);
    gesture.axis = lockSwipeAxis(gesture.axis, gesture.start, current);
    if (gesture.axis !== 'horizontal') return;
    const distance = current.x - gesture.start.x;
    const hasNeighbor = adjacentPage(position, order.length, distance < 0 ? 1 : -1) !== position;
    setDrag(hasNeighbor ? distance : distance * .18);
  };
  const endSwipe = (event: TouchEvent<HTMLDivElement>) => {
    const gesture = touch.current;
    if (!gesture) return;
    const finger = Array.from(event.changedTouches).find(item => item.identifier === gesture.id);
    resetSwipe();
    if (!finger || event.touches.length || showSettings || top) return;
    const step = swipeStep(gesture.axis, gesture.start, point(finger, event.timeStamp));
    if (!step) return;
    ignoreClickUntil.current = performance.now() + 350;
    const target = order[adjacentPage(position, order.length, step)];
    if (target !== active) navigate(target);
  };

  const openCollection = (collection: 'birthdays' | 'people' | 'calendar' | 'tasks' | 'habits', trigger?: HTMLElement) => {
    if (collection === 'birthdays' || collection === 'people') {
      setFilter(collection === 'people' ? 'others' : 'all');
      navigate('reminders');
    } else if (collection === 'calendar') showLayer({ kind: 'calendar', date: localDay() }, trigger);
    else showLayer({ kind: 'paid', page: collection }, trigger);
  };
  const openPerson = (id: string, trigger: HTMLElement) => openRecord({ kind: 'person', id }, trigger);
  const openEvent = (id: string, trigger: HTMLElement) => openRecord({ kind: 'event', id }, trigger);
  const addPerson = (trigger: HTMLElement) => showLayer({ kind: 'person' }, trigger);
  const openPaid = (page: PaidPage, trigger?: HTMLElement) => showLayer({ kind: 'paid', page }, trigger);
  const addKind = (kind: AddKind, trigger: HTMLElement) => {
    if (kind === 'birthday' || kind === 'person') {
      if (active === 'reminders' && filter === 'mine') setFilter('all');
      showLayer({ kind }, trigger, true);
    } else {
      if (kind === 'personal' && active === 'reminders' && filter === 'others') setFilter('mine');
      showLayer({ kind: 'event', personal: kind === 'personal', date: localDay() }, trigger, true);
    }
  };
  const tabs = order.map(id => ({ ...tabDefinitions[id], id, index: destinations.indexOf(id) }));
  const body = (id: Destination, content: ReactNode) => <div key={id} className={`w-full shrink-0 ${active !== id ? 'h-0 page-inactive' : ''}`} style={{ order: order.indexOf(id) }} data-page-active={active === id ? '' : undefined} aria-hidden={active !== id} {...{ inert: active !== id ? '' : undefined }}>{content}</div>;

  const renderLayer = (entry: Entry) => {
    const route = entry.route;
    const unavailable = <PageFrame icon={Bell} title={tr('این مورد پیدا نشد')} subtitle={tr('ممکن است حذف شده باشد.')}>{null}</PageFrame>;
    const article = (icon: typeof Bell, title: string, content: ReactNode) => <PageFrame icon={icon} title={tr(title)} subtitle="">{content}</PageFrame>;
    switch (route.kind) {
      case 'add': return <AddMenu includeEvent={route.includeEvent} onPick={addKind} />;
      case 'birthday':
        if (route.id && !loadBirthdays(loadSettings()).some(item => item.id === route.id)) return unavailable;
        return article(Cake, route.id ? 'ویرایش تولد' : 'تولد جدید', <div ref={setBirthdayEditor} />);
      case 'person': {
        const person = route.id ? loadPeople().find(item => item.id === route.id) : undefined;
        return route.id && !person ? unavailable : article(HeartHandshake, route.id ? 'ویرایش احوال‌پرسی' : 'احوال‌پرسی', <PersonEditor person={person} onClose={hideLayer} />);
      }
      case 'event': {
        const event = route.id ? loadCalendarEvents().find(item => item.id === route.id) : undefined;
        return route.id && !event ? unavailable : article(CalendarDays, route.personal || event?.kind === 'personal' ? 'یادآور شخصی' : 'رویداد تقویم', <CalendarEventEditor record={event} date={route.date ?? localDay()} personal={route.personal} onClose={hideLayer} />);
      }
      case 'calendar': return <CalendarScreen initialDate={route.date} onPick={date => { setPlanDate(date); hideLayer(); }} onOpen={openEvent} onAdd={(date, trigger) => showLayer({ kind: 'event', date }, trigger)} />;
      case 'prayer': return <PrayerScreen date={route.date} />;
      case 'notebook': return <Notebook owns={owns} onOpen={openPaid} />;
      case 'progress': return <ActivityProgressScreen includeHabits={owns('habits')} includeTasks={owns('tasks')} />;
      case 'paid': {
        if (!owns(route.page)) return <LockedPage page={route.page} pending={!inventoryReady} onStore={trigger => changeSettings(true, trigger, 'shop', route.page)} />;
        if (route.id && !recordExists(recordKeys[route.page], route.id)) return unavailable;
        const Screen = paidComponents[route.page];
        return <Screen target={route.id ? { id: route.id, onExit: hideLayer } : undefined} onDetail={close => { if (stackRef.current[stackRef.current.length - 1]?.key === entry.key) activeDetail.current = close; }} />;
      }
      case 'missing': return unavailable;
    }
  };

  const blocked = showSettings || !!top;
  const birthdayRoute = top?.route.kind === 'birthday' ? top.route : undefined;
  const RTLBack = getLanguage() === 'fa' ? ChevronRight : ChevronLeft;
  return <div ref={shell} dir="ltr" className="relative overflow-x-clip app-safe-inline" onPointerDownCapture={() => { interacted.current = true; }} onKeyDownCapture={() => { interacted.current = true; }}>
    <SharedBackground active={active === 'plan' ? 2 : active === 'reminders' ? 0 : 9} />
    <div data-no-swipe aria-hidden={blocked} {...{ inert: blocked ? '' : undefined }} dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="absolute top-[max(1.5rem,var(--app-safe-top))] inset-x-0 z-30 max-w-md mx-auto px-4 flex justify-end pointer-events-none">
      <button type="button" data-settings-button aria-label={tr('تنظیمات')} title={tr('تنظیمات')} onClick={event => changeSettings(true, event.currentTarget)} className="app-settings-button pointer-events-auto"><Settings size={18} aria-hidden="true" /></button>
    </div>
    <div className="relative overflow-clip" aria-hidden={blocked} {...{ inert: blocked ? '' : undefined }} style={{ touchAction: 'pan-y pinch-zoom' }} onPointerDownCapture={() => { ignoreClickUntil.current = 0; }} onTouchStart={startSwipe} onTouchMove={moveSwipe} onTouchEnd={endSwipe} onTouchCancel={resetSwipe} onClickCapture={event => { if (event.detail && performance.now() < ignoreClickUntil.current) { event.preventDefault(); event.stopPropagation(); } }}>
      <div className={`flex w-full items-start ${drag === null ? 'transition-[margin-left] duration-200 ease-out motion-reduce:transition-none' : ''}`} style={{ marginLeft: `calc(${-position * 100}% + ${drag ?? 0}px)` }}>
        {body('reminders', <SettingsBackContext.Provider value={settingsBack}><App
          settingsContainer={settingsContainer} settingsStart={settingsStart} theme={theme} setTheme={setTheme}
          showSettings={showSettings} setShowSettings={changeSettings} shop={<ExtraStore initialPreview={storePreview} inventory={displayInventory} buy={buy} restore={refreshPurchases} redeem={async code => setAccess(await redeemCode(code))} />}
          remindersHeader={<RemindersHeader filter={filter} onFilter={setFilter} onAdd={trigger => showLayer({ kind: 'add', includeEvent: false }, trigger)} />}
          remindersFooter={<div className="mt-5 space-y-5">{filter !== 'mine' && <PeopleList onOpen={openPerson} onAdd={addPerson} showEmpty={filter === 'others'} />}{filter !== 'others' && <PersonalReminders showEmpty={filter === 'mine'} onOpen={openEvent} />}</div>}
          showBirthdays={filter !== 'mine'} editorContainer={birthdayEditor} editorRequest={birthdayRoute && top ? { key: top.key, id: birthdayRoute.id, onExit: hideLayer } : undefined}
          onEditBirthday={(id, trigger) => openRecord({ kind: 'birthday', id }, trigger)}
        /></SettingsBackContext.Provider>)}
        {body('today', <TodayScreen active={!showSettings && active === 'today'} canTasks={owns('tasks')} canHabits={owns('habits')} open={openRecord} openCollection={openCollection} openProgress={trigger => showLayer({ kind: 'progress' }, trigger)} addEvent={trigger => showLayer({ kind: 'add', includeEvent: true }, trigger)} />)}
        {body('plan', <DailyPlan date={planDate} owns={owns} onCalendar={trigger => showLayer({ kind: 'calendar', date: planDate }, trigger)}
          onNotebook={trigger => showLayer({ kind: 'notebook' }, trigger)} onPrayer={trigger => showLayer({ kind: 'prayer', date: planDate }, trigger)}
          onPaid={openPaid} onOpenEvent={openEvent} onOpenHabit={id => openRecord({ kind: 'habit', id }, currentFocus())}
          onAddEvent={trigger => showLayer({ kind: 'event', date: planDate }, trigger)} />)}
      </div>
    </div>
    <NavigationBar tabs={tabs} active={destinations.indexOf(active)} hidden={blocked} onSelect={index => navigate(destinations[index])} onReorder={reorder} />
    {stack.map(entry => {
      const visible = top?.key === entry.key && !showSettings;
      return <div key={entry.key} data-layer-active={visible ? '' : undefined} aria-hidden={!visible} {...{ inert: !visible ? '' : undefined }} dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'}
        className={`detail-enter app-safe-inline fixed inset-0 z-40 overflow-x-hidden overflow-y-auto overscroll-contain bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950 ${visible ? '' : 'invisible'}`}>
        <div className="absolute top-[max(1.5rem,var(--app-safe-top))] inset-x-0 z-20 max-w-md mx-auto px-4 flex justify-end pointer-events-none">
          <button type="button" data-layer-back aria-label={tr('بازگشت')} onClick={hideLayer} className="app-settings-button pointer-events-auto"><RTLBack size={20} aria-hidden="true" /></button>
        </div>
        {renderLayer(entry)}
      </div>;
    })}
    <div ref={setSettingsContainer} hidden={!showSettings} aria-hidden={settingsPhase === 'closing'} {...{ inert: settingsPhase === 'closing' ? '' : undefined }} className="app-safe-inline fixed inset-0 z-[60] overflow-x-hidden overflow-y-auto overscroll-contain bg-gradient-to-br from-rose-100 via-orange-50 to-amber-100 dark:from-slate-950 dark:via-slate-900 dark:to-slate-950" />
  </div>;
}
