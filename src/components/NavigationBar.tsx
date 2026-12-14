import { useEffect, useRef, useState, type PointerEvent } from 'react';
import { ArrowDown, ArrowUp, Check, ListOrdered, X, type LucideIcon } from 'lucide-react';
import { digits, getLanguage, tr } from '@/lib/language';
import { isDialogBackdropClick } from '@/lib/dialog';

type Tab = { id: string; label: string; icon: LucideIcon; index: number };
const tabWidths: Record<string, string> = {
  reminders: 'max(78px, 3.2rem)', today: 'max(54px, 1.85rem)', plan: 'max(78px, 3.1rem)',
};
type Press = {
  id: string; pointer: number; startX: number; startY: number; x: number;
  scrollStart: number; mode: 'pending' | 'scroll' | 'drag';
};

export function NavigationBar({ tabs, active, hidden, onSelect, onReorder }: {
  tabs: Tab[];
  active: number;
  hidden: boolean;
  onSelect: (index: number) => void;
  onReorder: (id: string, target: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [drag, setDrag] = useState<{ id: string; offset: number } | null>(null);
  const [announcement, setAnnouncement] = useState('');
  const scroller = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const buttons = useRef(new Map<string, HTMLButtonElement>());
  const press = useRef<Press | null>(null);
  const hold = useRef<ReturnType<typeof setTimeout> | undefined>();
  const edgeFrame = useRef(0);
  const suppressClick = useRef(false);
  const activeId = tabs.find(tab => tab.index === active)?.id;
  const clearHold = () => clearTimeout(hold.current);
  const reset = () => {
    clearHold();
    cancelAnimationFrame(edgeFrame.current);
    press.current = null;
  };

  useEffect(() => () => reset(), []);
  useEffect(() => {
    if (!hidden) return;
    reset();
    setDrag(null);
    setEditing(false);
    if (dialog.current?.open) dialog.current.close();
  }, [hidden]);
  useEffect(() => {
    if (editing || hidden || !activeId) return;
    const strip = scroller.current;
    const button = buttons.current.get(activeId)?.getBoundingClientRect();
    if (!strip || !button) return;
    const bounds = strip.getBoundingClientRect();
    const inset = 5;
    const shift = button.left < bounds.left + inset ? button.left - bounds.left - inset
      : button.right > bounds.right - inset ? button.right - bounds.right + inset : 0;
    if (shift) strip.scrollLeft += shift;
  }, [activeId, editing, hidden, tabs.length]);

  const showOrder = () => {
    setAnnouncement('');
    if (!dialog.current?.open) dialog.current?.showModal();
  };
  const followPointer = (gesture: Press) => {
    const strip = scroller.current;
    if (strip) setDrag({ id: gesture.id, offset: gesture.x - gesture.startX + strip.scrollLeft - gesture.scrollStart });
  };
  const scrollAtEdge = () => {
    const strip = scroller.current;
    const gesture = press.current;
    if (!strip || gesture?.mode !== 'drag') return;
    const { left, right } = strip.getBoundingClientRect();
    const shift = gesture.x < left + 24 ? -5 : gesture.x > right - 24 ? 5 : 0;
    const before = strip.scrollLeft;
    const last = strip.lastElementChild as HTMLElement | null;
    const limit = last ? last.offsetLeft + last.offsetWidth + 4 - strip.clientWidth : 0;
    if (shift) strip.scrollLeft = Math.max(0, Math.min(limit, before + shift));
    if (before !== strip.scrollLeft) followPointer(gesture);
    edgeFrame.current = requestAnimationFrame(scrollAtEdge);
  };
  const begin = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (!event.isPrimary || event.button !== 0) return;
    const button = event.currentTarget;
    reset();
    suppressClick.current = false;
    const gesture: Press = { id, pointer: event.pointerId, startX: event.clientX, startY: event.clientY, x: event.clientX, scrollStart: scroller.current?.scrollLeft ?? 0, mode: 'pending' };
    press.current = gesture;
    button.setPointerCapture(event.pointerId);
    const pickUp = () => {
      if (press.current !== gesture) return;
      if (id === 'store') return;
      gesture.mode = 'drag';
      suppressClick.current = true;
      setEditing(true);
      followPointer(gesture);
      edgeFrame.current = requestAnimationFrame(scrollAtEdge);
      navigator.vibrate?.(15);
    };
    if (editing) pickUp();
    else hold.current = setTimeout(pickUp, 500);
  };
  const move = (event: PointerEvent<HTMLButtonElement>) => {
    const gesture = press.current;
    if (!gesture || event.pointerId !== gesture.pointer) return;
    gesture.x = event.clientX;
    const dx = gesture.x - gesture.startX;
    const dy = event.clientY - gesture.startY;
    if (gesture.mode === 'pending' && Math.hypot(dx, dy) > 9) {
      clearHold();
      suppressClick.current = true;
      if (Math.abs(dx) > Math.abs(dy)) gesture.mode = 'scroll';
      else { reset(); return; }
    }
    if (gesture.mode === 'scroll' && scroller.current) scroller.current.scrollLeft = gesture.scrollStart - dx;
    if (gesture.mode === 'drag') followPointer(gesture);
  };
  const end = (event: PointerEvent<HTMLButtonElement>, cancelled = false) => {
    const gesture = press.current;
    if (!gesture || event.pointerId !== gesture.pointer) return;
    if (!cancelled && gesture.mode === 'drag' && Math.abs(event.clientX - gesture.startX + (scroller.current?.scrollLeft ?? 0) - gesture.scrollStart) > 10) {
      const bounds = scroller.current?.getBoundingClientRect();
      const offset = gesture.x - gesture.startX + (scroller.current?.scrollLeft ?? 0) - gesture.scrollStart;
      let drop: { id: string; distance: number } | undefined;
      for (const tab of tabs) {
        const rect = buttons.current.get(tab.id)?.getBoundingClientRect();
        if (!rect || !bounds) continue;
        const center = rect.left + rect.width / 2 - (tab.id === gesture.id ? offset : 0);
        if (center < bounds.left || center > bounds.right) continue;
        const distance = Math.abs(event.clientX - center);
        if (!drop || distance < drop.distance) drop = { id: tab.id, distance };
      }
      if (drop && drop.id !== gesture.id) onReorder(gesture.id, drop.id);
    }
    reset();
    setDrag(null);
  };
  const done = () => {
    setEditing(false);
    if (activeId) buttons.current.get(activeId)?.focus({ preventScroll: true });
  };

  return <nav data-no-swipe dir="ltr" aria-label={tr('بخش‌های برنامه')} aria-hidden={hidden || undefined} {...{ inert: hidden ? '' : undefined }} className={`app-nav${hidden ? ' app-nav-hidden' : ''}`}>
    <div className="app-nav-bar">
      <div className="app-nav-strip no-scrollbar" ref={scroller}>
        {tabs.map(({ id, label, icon: Icon, index }, position) => <button
          key={id} type="button" title={tr(label)} aria-label={tr(label)} aria-current={active === index ? 'page' : undefined}
          ref={button => { if (button) buttons.current.set(id, button); else buttons.current.delete(id); }}
          onPointerDown={event => begin(event, id)} onPointerMove={move} onPointerUp={end}
          onLostPointerCapture={event => end(event, true)} onPointerCancel={event => end(event, true)}
          onContextMenu={event => { event.preventDefault(); if (!press.current || event.button === 2) showOrder(); }}
          onKeyDown={event => {
            if (event.key === 'ContextMenu' || (event.shiftKey && event.key === 'F10')) { event.preventDefault(); showOrder(); }
            if (editing && event.key === 'Escape') { event.preventDefault(); done(); }
            if (editing && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
              event.preventDefault();
              const target = tabs[position + (event.key === 'ArrowLeft' ? -1 : 1)];
              if (target) { onReorder(id, target.id); requestAnimationFrame(() => buttons.current.get(id)?.focus()); }
            }
          }}
          onClick={event => { if ((event.detail === 0 || !suppressClick.current) && !editing) onSelect(index); suppressClick.current = false; }}
          className={`app-nav-tab${editing && id !== 'store' && drag?.id !== id ? ' app-nav-wiggle' : ''}${drag?.id === id ? ' app-nav-dragging' : ''}`}
          style={{ flex: '0 0 auto', width: tabWidths[id], minWidth: '44px', height: 'auto', minHeight: '44px', borderRadius: '999px', transform: drag?.id === id ? `translateX(${drag.offset}px) scale(1.04)` : undefined, animationDelay: `${position * -65}ms` }}
        ><span className="flex w-full min-w-0 flex-col items-center justify-center gap-0.5 px-px py-1"><Icon size={20} strokeWidth={active === index ? 2.5 : 2} aria-hidden="true" /><span dir="auto" className="text-[0.625rem] font-semibold leading-tight [overflow-wrap:anywhere]">{tr(label)}</span></span></button>)}
      </div>
      {editing && <div className="app-nav-tools">
        <button type="button" className="app-nav-icon" title={tr('ترتیب صفحه‌ها')} aria-label={tr('ترتیب صفحه‌ها')} aria-haspopup="dialog" onClick={showOrder}><ListOrdered size={19} aria-hidden="true" /></button>
        <button type="button" data-app-back className="app-nav-icon" title={tr('انجام شد')} aria-label={tr('انجام شد')} onClick={done}><Check size={20} aria-hidden="true" /></button>
      </div>}
    </div>
    <dialog ref={dialog} dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className="app-nav-dialog" aria-labelledby="navigation-heading" onClick={event => { if (isDialogBackdropClick(event)) dialog.current?.close(); }}>
      <div className="app-nav-dialog-head">
        <h2 id="navigation-heading">{tr('ترتیب صفحه‌ها')}</h2>
        <button type="button" className="app-nav-icon" aria-label={tr('بستن')} onClick={() => dialog.current?.close()}><X size={20} aria-hidden="true" /></button>
      </div>
      <p>{tr('برنامه با اولین صفحه این فهرست باز می‌شود.')}</p>
      <ol className="app-nav-list">{tabs.map(({ id, label, icon: Icon }, position) => <li key={id} className="app-nav-edit-row">
        <Icon size={19} aria-hidden="true" /><span>{tr(label)}{position === 0 && <small className="app-nav-start">{tr('صفحه آغازین')}</small>}</span>
        {[-1, 1].map(step => {
          const target = tabs[position + step];
          const Arrow = step < 0 ? ArrowUp : ArrowDown;
          return <button type="button" key={step} className="app-nav-icon" aria-disabled={!target || id === 'store' || target.id === 'store'} aria-label={`${tr(step < 0 ? 'انتقال به بالا' : 'انتقال به پایین')}: ${tr(label)}`} onClick={event => {
            if (!target || id === 'store' || target.id === 'store') return;
            const button = event.currentTarget;
            onReorder(id, target.id);
            setAnnouncement(`${tr(label)} · ${tr('جایگاه')} ${digits(position + step + 1)} ${tr('از')} ${digits(tabs.length)}`);
            requestAnimationFrame(() => button.focus());
          }}><Arrow size={19} aria-hidden="true" /></button>;
        })}
      </li>)}</ol>
      <p className="sr-only" role="status">{announcement}</p>
      <button type="button" className="app-nav-dialog-action" onClick={() => { dialog.current?.close(); if (editing) done(); }}>{tr('انجام شد')}</button>
    </dialog>
  </nav>;
}
