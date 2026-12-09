import { useEffect, useRef, useState } from 'react';
import { Clock3 } from 'lucide-react';
import { digits, getLanguage, tr } from '@/lib/language';
import { isDialogBackdropClick } from '@/lib/dialog';

export function TimePicker({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const drag = useRef<{ startY: number; scrollTop: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);
  const [open, setOpen] = useState(false);
  const [hour, setHour] = useState(0);
  const [minute, setMinute] = useState(0);
  const rtl = getLanguage() === 'fa';
  const pad = (number: number) => String(number).padStart(2, '0');

  useEffect(() => {
    if (!open || !dialog.current) return;
    dialog.current.showModal();
    const selected = dialog.current.querySelectorAll<HTMLElement>('[aria-pressed="true"]');
    selected.forEach(option => { if (option.parentElement) option.parentElement.scrollTop = option.offsetTop - option.parentElement.offsetTop - option.parentElement.clientHeight / 2 + option.clientHeight / 2; });
    selected[0]?.focus({ preventScroll: true });
    return () => { if (dialog.current?.open) dialog.current.close(); };
  }, [open]);

  const close = () => { setOpen(false); trigger.current?.focus(); };
  const show = () => {
    const [nextHour, nextMinute] = value.split(':').map(Number);
    setHour(Number.isInteger(nextHour) && nextHour >= 0 && nextHour < 24 ? nextHour : 9);
    setMinute(Number.isInteger(nextMinute) && nextMinute >= 0 && nextMinute < 60 ? nextMinute : 0);
    setOpen(true);
  };

  return <div className="time-picker-field">
    <span className="text-sm">{label}</span>
    <button ref={trigger} type="button" className="time-picker-trigger" onClick={show} aria-label={`${label}: ${digits(value)}`} aria-haspopup="dialog">
      <span dir="ltr">{digits(value)}</span><Clock3 size={19} aria-hidden="true" />
    </button>
    {open && <dialog ref={dialog} className="time-picker-dialog" dir={rtl ? 'rtl' : 'ltr'} aria-label={label} data-no-swipe onClick={event => { event.stopPropagation(); if (isDialogBackdropClick(event)) close(); }} onCancel={event => { event.preventDefault(); event.stopPropagation(); close(); }}>
      <h2 className="time-picker-title">{label}</h2>
      <div className="time-picker-columns" dir="ltr">
        {([[hour, setHour, 24, rtl ? 'ساعت' : 'Hour'], [minute, setMinute, 60, rtl ? 'دقیقه' : 'Minute']] as const).map(([selected, setSelected, count, columnLabel]) => <div key={columnLabel} className="time-picker-column">
          <span className="time-picker-column-label">{columnLabel}</span>
          <div className="time-picker-options" role="group" aria-label={columnLabel}
            onPointerDown={event => {
              if (event.pointerType !== 'mouse' || event.button !== 0) return;
              suppressClick.current = false;
              drag.current = { startY: event.clientY, scrollTop: event.currentTarget.scrollTop, moved: false };
            }}
            onPointerMove={event => {
              if (!drag.current || event.pointerType !== 'mouse') return;
              const distance = event.clientY - drag.current.startY;
              if (Math.abs(distance) > 4 && !drag.current.moved) {
                drag.current.moved = true;
                event.currentTarget.setPointerCapture(event.pointerId);
              }
              if (drag.current.moved) {
                event.preventDefault();
                event.currentTarget.scrollTop = drag.current.scrollTop - distance;
              }
            }}
            onPointerUp={() => { suppressClick.current = !!drag.current?.moved; drag.current = null; }}
            onPointerCancel={() => { drag.current = null; suppressClick.current = false; }}
            onClickCapture={event => { if (suppressClick.current) { event.preventDefault(); event.stopPropagation(); suppressClick.current = false; } }}
          >{Array.from({ length: count }, (_, number) => <button key={number} type="button" aria-pressed={selected === number} onClick={() => setSelected(number)}>{digits(pad(number))}</button>)}</div>
        </div>)}
      </div>
      <div className="time-picker-actions"><button type="button" onClick={close}>{tr('انصراف')}</button><button type="button" onClick={() => { onChange(`${pad(hour)}:${pad(minute)}`); close(); }}>{tr('ذخیره')}</button></div>
    </dialog>}
  </div>;
}
