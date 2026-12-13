import { readData, writeData } from '@/lib/backupStorage';
import { tr, getLanguage } from '@/lib/language';
import { useEffect, useState } from 'react';
import { ArrowRight, Check, ListChecks, Plus, Trash2, X } from 'lucide-react';
import { PageFrame } from './PageFrame';
import type { RecordEditorTarget } from '@/lib/navigation';

type ListItem = { id: string; text: string; done: boolean };
type Checklist = { id: string; title: string; items: ListItem[] };
const uuid = () => crypto.randomUUID();
const fab = 'fixed z-30 right-5 bottom-24 w-14 h-14 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white shadow-lg flex items-center justify-center';
const field = 'w-full rounded-2xl bg-white dark:bg-slate-800 px-4 py-3 outline-none text-slate-800 dark:text-slate-100';
const detail = 'detail-enter fixed inset-0 z-30 flex flex-col bg-orange-50 dark:bg-slate-950';

export { HabitsScreen } from './HabitsScreen';

export function ListsScreen({ onDetail, target }: { onDetail: (close: (() => void) | null) => void; target?: RecordEditorTarget }) {
  const [lists, setLists] = useState<Checklist[]>(() => { try { const value = JSON.parse(readData('extra-lists') || '[]'); return Array.isArray(value) ? value.filter(item => item && typeof item.id === 'string' && typeof item.title === 'string' && Array.isArray(item.items)) : []; } catch { return []; } });
  const [draft, setDraft] = useState<Checklist | null>(() => target ? lists.find(item => item.id === target.id) ?? null : null);
  const close = () => {
    if (draft?.title.trim()) {
      const saved = { ...draft, items: draft.items.filter(item => item.text.trim()) };
      const next = lists.some(list => list.id === draft.id) ? lists.map(list => list.id === draft.id ? saved : list) : [saved, ...lists];
      try { writeData('extra-lists', JSON.stringify(next)); } catch { setSaveError(true); return; }
      setLists(next);
    }
    setDraft(null); onDetail(null); target?.onExit();
  };
  const [saveError, setSaveError] = useState(false);
  useEffect(() => { if (draft) setSaveError(false); }, [draft]);
  useEffect(() => { if (draft) onDetail(() => close()); }, [draft]);
  return <><PageFrame icon={ListChecks} title={tr("لیست‌ها")} subtitle={tr("همه‌چیز را یک‌جا مرتب کن")}><div className="space-y-3">{lists.map(list => <article key={list.id} className="flex items-center gap-3 p-4 rounded-3xl bg-white/90 dark:bg-slate-900/90"><button className="flex-1 text-start" onClick={() => setDraft(list)}><strong className="block">{list.title}</strong><span className="text-xs text-slate-400">{list.items.filter(item => item.done).length.toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US')} {tr(" از ")}{list.items.length.toLocaleString(getLanguage() === 'fa' ? 'fa-IR' : 'en-US')} {tr(" مورد")}</span></button><button aria-label={`حذف ${list.title}`} onClick={() => { if (!window.confirm(tr('این لیست حذف شود؟'))) return; const next = lists.filter(item => item.id !== list.id); try { writeData('extra-lists', JSON.stringify(next)); setLists(next); } catch { setSaveError(true); } }}><Trash2 className="w-4 h-4 text-slate-400" /></button></article>)}</div>{saveError && !draft && <p role="alert" className="mt-3 text-sm text-rose-600 dark:text-rose-300">{tr('ذخیره لیست ممکن نشد.')}</p>}{!lists.length && <p className="text-center text-sm text-slate-400 mt-12">{tr("هنوز لیستی اضافه نشده است.")}</p>}</PageFrame>{!draft && <button className={fab} onClick={() => setDraft({ id: uuid(), title: '', items: [] })} aria-label={tr("افزودن لیست")}><Plus /></button>}{draft && <div dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} className={detail}><div className="w-full max-w-md mx-auto p-4"><button onClick={close} aria-label={tr("بازگشت")} className="p-2 text-slate-500"><ArrowRight className="ltr:rotate-180" /></button></div><div className="w-full max-w-md mx-auto px-6 pb-24 overflow-auto"><input value={draft.title} onChange={event => setDraft({ ...draft, title: event.target.value })} aria-label={tr("عنوان لیست")} placeholder={tr("عنوان لیست")} className={`${field} font-bold text-lg mb-4`} />{saveError && <p role="alert" className="mb-3 text-sm text-rose-600 dark:text-rose-300">{tr('ذخیره لیست ممکن نشد.')}</p>}<div className="space-y-2">{draft.items.map(item => <div key={item.id} className="flex gap-2 items-center rounded-2xl bg-white dark:bg-slate-800 p-3"><input type="checkbox" checked={item.done} aria-label={tr("انجام مورد")} onChange={event => setDraft({ ...draft, items: draft.items.map(current => current.id === item.id ? { ...current, done: event.target.checked } : current) })} className="accent-rose-500 w-5 h-5" /><input value={item.text} aria-label={tr("متن مورد")} placeholder={tr("مورد لیست")} onChange={event => setDraft({ ...draft, items: draft.items.map(current => current.id === item.id ? { ...current, text: event.target.value } : current) })} className="flex-1 min-w-0 bg-transparent outline-none" /><button aria-label={tr("حذف مورد")} onClick={() => setDraft({ ...draft, items: draft.items.filter(current => current.id !== item.id) })}><X className="w-4 h-4 text-slate-400" /></button></div>)}</div><button className="mt-4 flex gap-1 items-center text-sm text-rose-500" onClick={() => setDraft({ ...draft, items: [...draft.items, { id: uuid(), text: '', done: false }] })}><Plus className="w-4 h-4" />{tr("افزودن مورد")}</button><button className="mt-6 flex gap-1 items-center text-sm text-slate-500" onClick={() => setDraft({ ...draft, items: draft.items.map(item => ({ ...item, done: false })) })}><Check className="w-4 h-4" />{tr("پاک کردن همه علامت‌ها")}</button></div></div>}</>;
}
