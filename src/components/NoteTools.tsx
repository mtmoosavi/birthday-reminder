import { tr, getLanguage } from '@/lib/language';
import { useEffect, useRef, useState } from 'react';
import { CheckSquare, ImagePlus, Mic, PenLine, RotateCcw, Square, Trash2 } from 'lucide-react';

export type NoteItem = { id: string; text: string; done: boolean; indent: boolean };
export type NoteAttachment = { id: string; kind: 'image' | 'audio'; data: string };
export type NoteExtras = { items?: NoteItem[]; attachments?: NoteAttachment[] };

type RecognitionResult = { isFinal: boolean; 0: { transcript: string } };
type Recognition = { lang: string; continuous: boolean; onresult: ((event: { results: ArrayLike<RecognitionResult>; resultIndex: number }) => void) | null; onerror: (() => void) | null; onend: (() => void) | null; start: () => void; stop: () => void };
type Detector = { detect: (image: HTMLImageElement) => Promise<Array<{ rawValue: string }>> };

const control = 'bounce-button rounded-xl bg-white dark:bg-slate-800 p-3 text-rose-500 shadow-sm';
const identifier = () => crypto.randomUUID();

export function NoteTools({ value, onChange, appendText, onBusyChange, children }: { value: NoteExtras; onChange: (value: NoteExtras) => void; appendText: (text: string) => void; onBusyChange: (busy: boolean) => void; children?: React.ReactNode }) {
  const items = value.items || [];
  const attachments = value.attachments || [];
  const [message, setMessage] = useState('');
  const [drawing, setDrawing] = useState(false);
  const [recording, setRecording] = useState(false);
  const [listening, setListening] = useState(false);
  const canvas = useRef<HTMLCanvasElement>(null);
  const drawingNow = useRef(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const recognition = useRef<Recognition | null>(null);
  const imageInput = useRef<HTMLInputElement>(null);
  const mounted = useRef(true);
  const currentValue = useRef(value);
  const changeValue = useRef(onChange);
  currentValue.current = value;
  changeValue.current = onChange;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; recognition.current?.stop(); if (recorder.current?.state === 'recording') { recorder.current.onstop = null; recorder.current.stop(); } stream.current?.getTracks().forEach(track => track.stop()); }; }, []);
  const updateItems = (next: NoteItem[]) => onChange({ ...value, items: next });
  const addAttachment = (kind: NoteAttachment['kind'], data: string) => {
    const current = currentValue.current;
    const existing = current.attachments || [];
    if (data.length > 1_000_000 || existing.reduce((size, item) => size + item.data.length, 0) + data.length > 2_000_000) { setMessage('حجم فایل زیاد است؛ فایل کوچک‌تری انتخاب کنید.'); return; }
    changeValue.current({ ...current, attachments: [...existing, { id: identifier(), kind, data }] });
    setMessage('');
  };
  const addFile = (file?: File) => {
    if (!file) return;
    if (!file.type.startsWith('image/')) { setMessage('لطفاً یک تصویر انتخاب کنید.'); return; }
    if (file.size > 700_000) { setMessage('حجم تصویر باید کمتر از ۷۰۰ کیلوبایت باشد.'); return; }
    const reader = new FileReader();
    reader.onload = () => { if (typeof reader.result === 'string') addAttachment('image', reader.result); };
    reader.onerror = () => setMessage('خواندن تصویر ممکن نشد.');
    reader.readAsDataURL(file);
  };
  const record = async () => {
    if (recorder.current && recording) { recorder.current.stop(); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') { setMessage('ضبط صدا در این دستگاه در دسترس نیست.'); return; }
    onBusyChange(true);
    try {
      const microphone = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { microphone.getTracks().forEach(track => track.stop()); return; }
      stream.current = microphone;
      const chunks: BlobPart[] = [];
      const media = new MediaRecorder(microphone);
      recorder.current = media;
      media.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
      media.onstop = () => { microphone.getTracks().forEach(track => track.stop()); stream.current = null; recorder.current = null; setRecording(false); const blob = new Blob(chunks, { type: media.mimeType }); if (blob.size > 700_000) { onBusyChange(false); setMessage('فایل صدا زیاد است؛ ضبط کوتاه‌تری انجام دهید.'); return; } const reader = new FileReader(); reader.onload = () => { if (typeof reader.result === 'string') addAttachment('audio', reader.result); onBusyChange(false); }; reader.onerror = () => { onBusyChange(false); setMessage('خواندن فایل صدا ممکن نشد.'); }; reader.readAsDataURL(blob); };
      media.start(); setRecording(true); setMessage('برای پایان ضبط، دوباره دکمه را بزنید.');
    } catch { stream.current?.getTracks().forEach(track => track.stop()); stream.current = null; onBusyChange(false); setMessage('دسترسی به میکروفون ممکن نشد.'); }
  };
  const transcribe = () => {
    if (listening) { recognition.current?.stop(); return; }
    const speechWindow = window as unknown as { SpeechRecognition?: new () => Recognition; webkitSpeechRecognition?: new () => Recognition };
    const Speech = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Speech) { setMessage('تبدیل گفتار به متن در این دستگاه در دسترس نیست.'); return; }
    try { const session = new Speech(); recognition.current = session; session.lang = getLanguage() === 'fa' ? 'fa-IR' : 'en-US'; session.continuous = true; session.onresult = event => { let text = ''; for (let index = event.resultIndex; index < event.results.length; index++) if (event.results[index].isFinal) text += event.results[index][0].transcript + ' '; if (text) appendText(text); }; session.onerror = () => setMessage('تبدیل گفتار به متن ممکن نشد.'); session.onend = () => { recognition.current = null; setListening(false); }; session.start(); setListening(true); setMessage('در حال گوش دادن؛ برای پایان دوباره بزنید.'); } catch { setMessage('تبدیل گفتار به متن ممکن نشد.'); }
  };
  const extractText = async (data: string) => {
    const DetectorClass = (window as unknown as { TextDetector?: new () => Detector }).TextDetector;
    if (!DetectorClass) { setMessage('خواندن متن تصویر در این دستگاه در دسترس نیست.'); return; }
    try { const image = new Image(); image.src = data; await image.decode(); const found = await new DetectorClass().detect(image); const text = found.map(item => item.rawValue).join('\n'); if (text) { appendText(text); setMessage('متن به یادداشت اضافه شد.'); } else setMessage('متنی در تصویر پیدا نشد.'); } catch { setMessage('خواندن متن تصویر ممکن نشد.'); }
  };
  const draw = (event: React.PointerEvent<HTMLCanvasElement>, start: boolean) => {
    const surface = canvas.current; if (!surface) return;
    const context = surface.getContext('2d'); if (!context) return;
    const bounds = surface.getBoundingClientRect(); const x = (event.clientX - bounds.left) * surface.width / bounds.width; const y = (event.clientY - bounds.top) * surface.height / bounds.height;
    if (start) { drawingNow.current = true; surface.setPointerCapture(event.pointerId); context.beginPath(); context.moveTo(x, y); }
    else if (drawingNow.current) { context.lineWidth = 3; context.lineCap = 'round'; context.strokeStyle = '#334155'; context.lineTo(x, y); context.stroke(); }
  };
  return <div className="space-y-4 pb-4">
    <div className="flex gap-2 overflow-x-auto pb-1"><button type="button" className={`${control} shrink-0`} aria-label={tr("افزودن مورد فهرست")} onClick={() => updateItems([...items, { id: identifier(), text: '', done: false, indent: false }])}><CheckSquare className="w-5 h-5" /></button><button type="button" className={`${control} shrink-0`} aria-label={tr("افزودن تصویر")} onClick={() => imageInput.current?.click()}><ImagePlus className="w-5 h-5" /></button><input ref={imageInput} type="file" accept="image/*" className="hidden" onChange={event => { addFile(event.target.files?.[0]); event.target.value = ''; }} /><button type="button" className={`${control} shrink-0`} aria-label={tr("نقاشی")} onClick={() => setDrawing(!drawing)}><PenLine className="w-5 h-5" /></button><button type="button" className={`${control} shrink-0`} aria-label={recording ? tr('پایان ضبط') : tr('ضبط صدا')} onClick={() => void record()}>{recording ? <Square className="w-5 h-5" /> : <Mic className="w-5 h-5" />}</button><button type="button" className={`${control} text-xs shrink-0`} onClick={transcribe}>{listening ? tr('پایان گفتار') : tr('گفتار به متن')}</button></div>
    {children}
    {items.map(item => <div key={item.id} className={`flex items-center gap-2 ${item.indent ? 'mr-7' : ''}`}><input type="checkbox" checked={item.done} aria-label={tr("انجام مورد")} onChange={event => updateItems(items.map(entry => entry.id === item.id ? { ...entry, done: event.target.checked } : entry))} className="w-5 h-5 accent-rose-500" /><input value={item.text} aria-label={tr("متن مورد")} placeholder={tr("مورد فهرست")} onChange={event => updateItems(items.map(entry => entry.id === item.id ? { ...entry, text: event.target.value } : entry))} className="min-w-0 flex-1 bg-transparent outline-none" /><button type="button" aria-label={item.indent ? tr('حذف تورفتگی') : tr('افزودن تورفتگی')} onClick={() => updateItems(items.map(entry => entry.id === item.id ? { ...entry, indent: !entry.indent } : entry))} className="text-xs text-rose-500">{item.indent ? '↤' : '↦'}</button><button type="button" aria-label={tr("حذف مورد")} onClick={() => updateItems(items.filter(entry => entry.id !== item.id))}><Trash2 className="w-4 h-4 text-slate-400" /></button></div>)}
    {items.length > 0 && <button type="button" onClick={() => updateItems(items.map(item => ({ ...item, done: false })))} className="flex items-center gap-1 text-sm text-slate-500"><RotateCcw className="w-4 h-4" /> {tr(" بازنشانی انتخاب‌ها")}</button>}
    {attachments.map(attachment => <div key={attachment.id} className="rounded-2xl bg-white dark:bg-slate-800 p-3">{attachment.kind === 'image' ? <><img src={attachment.data} alt={tr("تصویر یادداشت")} className="max-h-64 rounded-xl mx-auto" /><button type="button" onClick={() => void extractText(attachment.data)} className="mt-2 text-sm text-rose-500">{tr("خواندن متن تصویر")}</button></> : <audio controls src={attachment.data} className="w-full" />}<button type="button" aria-label={tr("حذف پیوست")} onClick={() => onChange({ ...value, attachments: attachments.filter(item => item.id !== attachment.id) })} className="mr-3 text-slate-400"><Trash2 className="w-4 h-4" /></button></div>)}
    {drawing && <div className="space-y-2"><canvas ref={canvas} width={600} height={360} className="w-full rounded-2xl bg-white touch-none" aria-label={tr("صفحه نقاشی")} onPointerDown={event => draw(event, true)} onPointerMove={event => draw(event, false)} onPointerUp={() => { drawingNow.current = false; }} onPointerCancel={() => { drawingNow.current = false; }} /><button type="button" className="text-sm text-rose-500" onClick={() => { if (canvas.current) addAttachment('image', canvas.current.toDataURL('image/png')); setDrawing(false); }}>{tr("افزودن نقاشی")}</button><button type="button" className="text-sm text-slate-500 mr-4" onClick={() => setDrawing(false)}>{tr("انصراف")}</button></div>}
    {message && <p role="status" className="text-xs text-slate-500">{tr(message)}</p>}
  </div>;
}
