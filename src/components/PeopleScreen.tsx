import { tr, getLanguage } from '@/lib/language';
import { useState } from 'react';
import { Bell, ContactRound, Heart, HeartHandshake, House, Phone, Plus, Trash2, X } from 'lucide-react';
import { dialPerson, loadPeople, pickContact, readStoredPeople, savePeople, syncPeopleNotifications, type Person } from '@/lib/people';
import { PageFrame } from './PageFrame';

export function PeopleScreen() {
  const [people, setPeople] = useState(loadPeople);
  const [open, setOpen] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [kind, setKind] = useState<'call' | 'visit'>('call');
  const [interval, setInterval] = useState('7');
  const [message, setMessage] = useState('');
  const persist = (update: (current: Person[]) => Person[], request = false) => {
    let next: Person[];
    try {
      next = update(readStoredPeople());
      savePeople(next);
    } catch {
      setMessage('ذخیره تغییرات مخاطبین ممکن نشد.');
      return false;
    }
    setPeople(next);
    setMessage('');
    void syncPeopleNotifications(next, request);
    return true;
  };
  const add = () => {
    if (!name.trim() || (kind === 'call' && !phone.trim())) return;
    const person = { id: crypto.randomUUID(), name: name.trim(), phone: phone.trim(), kind, interval: Number(interval), lastContact: new Date().toISOString() };
    if (!persist(current => [...current, person], true)) return;
    setName(''); setPhone(''); setOpen(false);
  };
  const markContact = (person: Person) => {
    return persist(current => current.map(item => item.id === person.id ? { ...item, lastContact: new Date().toISOString() } : item));
  };
  const call = async (person: Person) => {
    try { await dialPerson(person.phone); if (person.kind !== 'visit') markContact(person); }
    catch { setMessage('باز کردن شماره‌گیر ممکن نشد.'); }
  };
  return <PageFrame icon={HeartHandshake} title={tr("یادی از دیگران")} subtitle={tr("گاهی یک احوال‌پرسی، یک دنیا دلگرمی است")}>
    {!open ? <button onClick={() => setOpen(true)} aria-label={tr("افزودن عزیزان")} className="fixed z-30 right-5 bottom-24 w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-lg shadow-rose-200 flex items-center justify-center transition-transform active:scale-95"><Plus className="w-6 h-6"/></button> : <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 p-5 shadow-xl shadow-rose-100 dark:shadow-none space-y-4"><div className="flex justify-between items-center"><h2 className="font-bold text-slate-800 dark:text-white">{tr("افزودن عزیزان")}</h2><button data-app-back onClick={() => setOpen(false)} aria-label={tr("بستن")}><X className="w-5 h-5 text-slate-400"/></button></div><button onClick={async () => { try { const contact = await pickContact(); setName(contact.name); setPhone(contact.phone); setMessage(''); } catch { setMessage('انتخاب مخاطب در این دستگاه در دسترس نیست؛ اطلاعات را دستی وارد کنید.'); } }} className="w-full flex justify-center items-center gap-2 rounded-2xl bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 py-3 text-sm font-medium"><ContactRound className="w-4 h-4"/> {tr(" انتخاب از مخاطبین")}</button><label className="block text-sm text-slate-600 dark:text-slate-300">{tr("نام")}<input value={name} onChange={(event) => setName(event.target.value)} className="mt-1 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent px-4 py-3" placeholder={tr("نام عزیزتان")} /></label><fieldset><legend className="text-sm text-slate-600 dark:text-slate-300 mb-2">{tr("چه چیزی یادت بماند؟")}</legend><div className="grid grid-cols-2 gap-2">{([{ value: 'call', label: 'تماس', Icon: Phone }, { value: 'visit', label: 'سر زدن', Icon: House }] as const).map(({ value, label, Icon }) => <button type="button" key={value} aria-pressed={kind === value} onClick={() => setKind(value)} className={`flex items-center justify-center gap-2 rounded-2xl border py-3 text-sm transition-all ${kind === value ? 'border-rose-300 bg-rose-50 text-rose-600 dark:bg-rose-500/15 dark:text-rose-300' : 'border-slate-200 dark:border-slate-700 text-slate-500'}`}><Icon className="w-4 h-4"/>{tr(label)}</button>)}</div></fieldset><label className="block text-sm text-slate-600 dark:text-slate-300">{tr("شماره تماس ")}{kind === 'visit' && tr('(اختیاری)')}<input type="tel" dir="ltr" value={phone} onChange={(event) => setPhone(event.target.value)} className="mt-1 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-transparent px-4 py-3 text-right" placeholder={tr("شماره تماس")} /></label><label className="block text-sm text-slate-600 dark:text-slate-300">{tr("یادآوری هر چند وقت یک‌بار؟")}<select value={interval} onChange={(event) => setInterval(event.target.value)} className="mt-1 w-full rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 px-4 py-3"><option value="1">{tr("هر روز")}</option><option value="7">{tr("هر هفته")}</option><option value="14">{tr("هر دو هفته")}</option><option value="30">{tr("هر ماه")}</option><option value="90">{tr("هر سه ماه")}</option></select></label><button disabled={!name.trim() || (kind === 'call' && !phone.trim())} onClick={add} className="w-full rounded-2xl bg-gradient-to-l from-rose-500 to-orange-500 text-white py-3 font-semibold shadow-lg shadow-rose-200 disabled:opacity-40">{tr("ذخیره و یادآوری")}</button></section>}
    {message && <p role="status" className="mt-3 text-sm text-rose-600 dark:text-rose-300">{tr(message)}</p>}
    <div className={`${open ? 'mt-6 ' : ''}space-y-3`}>{people.length === 0 && !open ? <div className="text-center py-16"><div className="relative inline-flex p-6 rounded-3xl bg-white/60 dark:bg-slate-900/60 backdrop-blur mb-4 shadow-lg shadow-rose-100"><Heart className="w-12 h-12 text-rose-300 dark:text-rose-400/70"/><div className="absolute -top-2 -right-2 text-amber-300 animate-twinkle"><Heart className="w-4 h-4 fill-current"/></div></div><h2 className="font-semibold text-slate-700 dark:text-slate-200 mb-1 text-lg">{tr("هنوز کسی اضافه نشده")}</h2><p className="text-sm text-slate-500 dark:text-slate-400">{tr("عزیزانت را اضافه کن تا یادت بمانند")}</p></div> : people.map((person) => <article key={person.id} className="flex items-center gap-3 p-4 rounded-3xl bg-white/90 dark:bg-slate-900/90 shadow-sm"><div className="w-12 h-12 rounded-2xl bg-rose-100 dark:bg-rose-500/20 text-rose-500 flex items-center justify-center"><Heart className="w-5 h-5"/></div><div className="flex-1 min-w-0"><h2 className="font-bold text-slate-800 dark:text-slate-100 truncate">{person.name}</h2><p className="text-xs text-slate-400 flex items-center gap-1 mt-1"><Bell className="w-3 h-3"/> {person.kind === 'visit' ? tr('سر زدن') : tr('تماس')} {tr(" · هر ")}{person.interval.toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US')} {tr(" روز")}</p></div>{person.kind === 'visit' && <button aria-label={`ثبت سر زدن به ${person.name}`} onClick={() => { if (markContact(person)) setMessage(`سر زدن به ${person.name} ثبت شد.`); }} className="p-3 rounded-2xl bg-amber-100 dark:bg-amber-500/20 text-amber-600 dark:text-amber-300"><House className="w-5 h-5"/></button>}{person.phone && <button aria-label={`تماس با ${person.name}`} onClick={() => void call(person)} className="p-3 rounded-2xl bg-emerald-100 dark:bg-emerald-500/20 text-emerald-600 dark:text-emerald-300"><Phone className="w-5 h-5"/></button>}<button aria-label={`حذف ${person.name}`} onClick={() => persist(current => current.filter(item => item.id !== person.id))} className="p-2 text-slate-300 hover:text-rose-500"><Trash2 className="w-4 h-4"/></button></article>)}</div>
    <p className="text-center mt-6 text-xs text-slate-400">{tr("یادآوری‌ها در نسخه نصب‌شده برنامه فعال هستند.")}</p>
  </PageFrame>;
}
