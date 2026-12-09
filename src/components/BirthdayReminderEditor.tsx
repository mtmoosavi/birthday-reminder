import { TimePicker } from './TimePicker';
import { useState } from 'react';
import { digits, getLanguage, tr } from '@/lib/language';
import { formatTime, type ReminderSettings } from '@/lib/settings';

export function reminderSummary(reminder: ReminderSettings) {
  if (!reminder.enabled) return tr('یادآوری خاموش است');
  if (!reminder.daysBefore.length) return tr('زمانی انتخاب نشده است');
  const offsets = [...new Set(reminder.daysBefore)].sort((a, b) => b - a).map(day => day === 0 ? tr('روز تولد') : getLanguage() === 'fa' ? `${digits(day)} روز قبل` : `${day} ${day === 1 ? 'day' : 'days'} before`);
  return getLanguage() === 'fa' ? `${offsets.join('، ')}، ساعت ${digits(formatTime(reminder.hour, reminder.minute))}` : `${offsets.join(', ')} at ${formatTime(reminder.hour, reminder.minute)}`;
}

export function BirthdayReminderEditor({ value, onChange }: { value: ReminderSettings; onChange: (next: ReminderSettings) => void }) {
  const [customOffset, setCustomOffset] = useState('');
  return <div className="space-y-4">
    <TimePicker label={tr('ساعت اعلان')} value={formatTime(value.hour, value.minute)} onChange={time => { const [hour, minute] = time.split(':').map(Number); onChange({ ...value, hour, minute }); }} />
    <p className="text-sm">{tr('زمان‌های یادآوری')}</p>
    <div className="flex flex-wrap gap-2">{[...new Set([0, 1, 3, 7, 14, 30, ...value.daysBefore])].sort((a, b) => a - b).map(offset => <button type="button" key={offset} aria-pressed={value.daysBefore.includes(offset)} onClick={() => onChange({ ...value, daysBefore: value.daysBefore.includes(offset) ? value.daysBefore.filter(day => day !== offset) : [...value.daysBefore, offset] })} className={`rounded-xl px-3 py-2 text-sm ${value.daysBefore.includes(offset) ? 'bg-rose-500 text-white' : 'bg-slate-100 dark:bg-slate-800'}`}>{offset === 0 ? tr('روز تولد') : `${digits(offset)} ${tr('روز قبل')}`}</button>)}</div>
    <div className="flex gap-2"><input type="number" min="1" max="365" value={customOffset} onChange={event => setCustomOffset(event.target.value)} placeholder={tr('تعداد روز دلخواه')} aria-label={tr('تعداد روز دلخواه')} className="min-w-0 flex-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-transparent p-2" /><button type="button" onClick={() => { const offset = Number(customOffset); if (Number.isInteger(offset) && offset >= 1 && offset <= 365) { onChange({ ...value, daysBefore: [...new Set([...value.daysBefore, offset])] }); setCustomOffset(''); } }} className="rounded-xl bg-rose-100 dark:bg-rose-500/20 px-4 text-rose-600">{tr('افزودن')}</button></div>
    {!value.daysBefore.length && <p className="text-xs text-rose-500">{tr('حداقل یک زمان یادآوری انتخاب کنید.')}</p>}
  </div>;
}
