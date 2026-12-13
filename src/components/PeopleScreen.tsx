import { tr, digits } from '@/lib/language';
import { useEffect, useState } from 'react';
import { Bell, ContactRound, HeartHandshake, House, Phone, Plus, Trash2 } from 'lucide-react';
import { dataChanged } from '@/lib/backupStorage';
import { localDay } from '@/lib/habits';
import { dialPerson, loadPeople, pickContact, readStoredPeople, savePeople, syncPeopleNotifications, type Person } from '@/lib/people';
import { TimePicker } from './TimePicker';

const field = 'mt-1 w-full min-h-11 rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent px-3 py-2';
const action = 'rounded-2xl bg-white/90 dark:bg-slate-900/90 p-3 text-sm font-semibold text-rose-600 dark:text-rose-300';
const intervals = [[1, 'هر روز'], [7, 'هر هفته'], [14, 'هر دو هفته'], [30, 'هر ماه'], [90, 'هر سه ماه']] as const;

export function PeopleList({ onOpen, onAdd, showEmpty = false }: {
  onOpen: (id: string, trigger: HTMLElement) => void;
  onAdd: (trigger: HTMLElement) => void;
  showEmpty?: boolean;
}) {
  const [people, setPeople] = useState(loadPeople);
  const [message, setMessage] = useState('');
  useEffect(() => {
    const refresh = () => setPeople(loadPeople());
    window.addEventListener(dataChanged, refresh);
    return () => window.removeEventListener(dataChanged, refresh);
  }, []);
  const mark = (person: Person) => {
    try {
      const now = new Date();
      const next = readStoredPeople().map(item => item.id === person.id ? { ...item, lastContact: now.toISOString(), completedDays: [...new Set([...(Array.isArray(item.completedDays) ? item.completedDays : []), localDay(now)])] } : item);
      savePeople(next);
      setMessage(tr('ارتباط ثبت شد.'));
      void syncPeopleNotifications(next);
    } catch { setMessage(tr('ذخیره تغییرات مخاطبین ممکن نشد.')); }
  };
  const call = async (person: Person) => {
    try { await dialPerson(person.phone); if (person.kind !== 'visit') mark(person); }
    catch { setMessage(tr('باز کردن شماره‌گیر ممکن نشد.')); }
  };
  if (!people.length && !showEmpty) return null;
  return <section className="space-y-3" aria-labelledby="people-list-title">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h2 id="people-list-title" className="text-base font-bold">{tr('یادی از دیگران')}</h2>
      {showEmpty && <button type="button" className={action} onClick={event => onAdd(event.currentTarget)}><Plus size={16} className="inline me-1" />{tr('افزودن عزیزان')}</button>}
    </div>
    {!people.length && <p className="py-3 text-sm text-slate-600 dark:text-slate-400">{tr('هنوز کسی اضافه نشده')}</p>}
    {people.map(person => <article key={person.id} className="flex flex-wrap items-center gap-2 rounded-3xl bg-white/90 dark:bg-slate-900/90 p-3 shadow-sm">
      <button type="button" className="min-w-36 min-h-11 flex-1 flex items-center gap-3 text-start" onClick={event => onOpen(person.id, event.currentTarget)}>
        <HeartHandshake size={22} className="shrink-0 text-rose-500" aria-hidden="true" />
        <span className="min-w-0"><strong dir="auto" className="block break-words">{person.name}</strong><span className="flex flex-wrap items-center gap-1 text-xs text-slate-600 dark:text-slate-400"><Bell size={12} aria-hidden="true"/>{tr(person.kind === 'visit' ? 'سر زدن' : 'تماس')} · {tr(intervals.find(([number]) => number === person.interval)?.[1] ?? 'هر')} {intervals.some(([number]) => number === person.interval) ? '' : `${digits(person.interval)} ${tr('روز')}`}{person.time && <bdi dir="ltr"> · {digits(person.time)}</bdi>}</span></span>
      </button>
      {person.kind === 'visit' && <button type="button" aria-label={`${tr('ثبت سر زدن')} · ${person.name}`} className="grid min-w-11 min-h-11 place-items-center rounded-2xl bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300" onClick={() => mark(person)}><House size={18} aria-hidden="true" /></button>}
      {person.phone && <button type="button" aria-label={`${tr('تماس')} · ${person.name}`} className="grid min-w-11 min-h-11 place-items-center rounded-2xl bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300" onClick={() => void call(person)}><Phone size={18} aria-hidden="true" /></button>}
    </article>)}
    {message && <p role="status" className="text-sm text-rose-600 dark:text-rose-300">{message}</p>}
  </section>;
}

export function PersonEditor({ person, onClose }: { person?: Person; onClose: () => void }) {
  const [draft, setDraft] = useState<Person>(() => ({
    id: crypto.randomUUID(), name: '', phone: '', kind: 'call', interval: 7, lastContact: '', firstContact: localDay(), time: '09:00', ...person,
  }));
  const [scheduled, setScheduled] = useState(!person || !!person.firstContact);
  const [message, setMessage] = useState('');
  const update = (change: Partial<Person>) => setDraft(current => ({ ...current, ...change }));
  const save = (remove: boolean) => {
    const records = readStoredPeople();
    if (person && !records.some(item => item.id === person.id)) throw new Error('missing');
    if (remove) return records.filter(item => item.id !== draft.id);
    const saved = { ...draft, name: draft.name.trim(), phone: draft.phone.trim() };
    if (!scheduled) {
      delete saved.firstContact;
      delete saved.time;
    }
    return person ? records.map(item => item.id === draft.id ? saved : item) : [...records, saved];
  };
  const persist = (remove = false) => {
    try {
      const next = save(remove);
      savePeople(next);
      void syncPeopleNotifications(next, !remove);
      onClose();
    } catch { setMessage(tr('ذخیره تغییرات مخاطبین ممکن نشد.')); }
  };
  const valid = !!draft.name.trim() && (!scheduled || (!!draft.firstContact && !!draft.time));
  return <form className="rounded-3xl bg-white/95 dark:bg-slate-900/95 p-5 space-y-4 shadow-sm" onSubmit={event => { event.preventDefault(); if (valid) persist(); }}>
    <label className="block text-sm">{tr('نام یا عنوان')}<input autoComplete="off" className={field} value={draft.name} onChange={event => update({ name: event.target.value })} required /></label>
    <fieldset className="flex flex-wrap gap-3 text-sm"><legend className="mb-2">{tr('چه چیزی یادت بماند؟')}</legend>
      {(['call', 'visit'] as const).map(kind => <label key={kind} className="flex min-h-11 items-center gap-2 rounded-2xl border border-slate-200 dark:border-slate-700 p-2"><input type="radio" name="check-in-kind" checked={(draft.kind ?? 'call') === kind} onChange={() => update({ kind })} className="accent-rose-600" />{tr(kind === 'call' ? 'تماس' : 'سر زدن')}</label>)}
    </fieldset>
    <button type="button" className="min-h-11 text-sm font-semibold text-rose-700 dark:text-rose-300" onClick={async () => {
      try { const contact = await pickContact(); update({ name: contact.name, phone: contact.phone }); setMessage(''); }
      catch { setMessage(tr('انتخاب مخاطب در این دستگاه در دسترس نیست؛ اطلاعات را دستی وارد کنید.')); }
    }}><ContactRound size={16} className="inline me-2" />{tr('انتخاب از مخاطبین')}</button>
    <label className="block text-sm">{tr('شماره تماس')} {tr('(اختیاری)')}<input type="tel" dir="ltr" autoComplete="off" value={draft.phone} onChange={event => update({ phone: event.target.value })} className={field} /></label>
    {person && !person.firstContact && <label className="flex min-h-11 gap-2 items-center text-sm"><input type="checkbox" checked={scheduled} onChange={event => setScheduled(event.target.checked)} className="accent-rose-600" />{tr('انتخاب زمان شروع')}</label>}
    {scheduled && <>
      <label className="block text-sm">{tr('تاریخ شروع')}<input type="date" required dir="ltr" className={field} value={draft.firstContact ?? ''} onChange={event => update({ firstContact: event.target.value })} /></label>
      <TimePicker label={tr('ساعت')} value={draft.time ?? '09:00'} onChange={time => update({ time })} />
    </>}
    <label className="block text-sm">{tr('یادآوری هر چند وقت یک‌بار؟')}<select className={`${field} bg-white dark:bg-slate-900`} value={draft.interval} onChange={event => update({ interval: Number(event.target.value) })}>
      {!intervals.some(([days]) => days === draft.interval) && <option value={draft.interval}>{digits(draft.interval)} {tr('روز')}</option>}
      {intervals.map(([days, label]) => <option key={days} value={days}>{tr(label)}</option>)}
    </select></label>
    {message && <p role="alert" className="text-sm text-rose-700 dark:text-rose-300">{message}</p>}
    <button type="submit" disabled={!valid} className="w-full min-h-11 rounded-2xl bg-rose-700 px-4 py-2 text-white font-semibold disabled:opacity-50">{tr('ذخیره و یادآوری')}</button>
    {person && <button type="button" className="min-h-11 text-sm text-rose-700 dark:text-rose-300" onClick={() => { if (window.confirm(`${tr('این احوال‌پرسی و یادآورهای آن حذف شود؟')}\n${person.name}`)) persist(true); }}><Trash2 size={16} className="inline me-2" />{tr('حذف یادآور')}</button>}
  </form>;
}
