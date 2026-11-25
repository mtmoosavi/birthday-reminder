import { Capacitor, registerPlugin, type PluginListenerHandle } from '@capacitor/core';
import { rescheduleRestoredReminders, validateBackupData } from './backup';
import { backupKeys, captureData, dataChanged, replaceData, type BackupData } from './backupStorage';

export type DriveStatus = {
  account?: string; hasKey?: boolean; needsAuth?: boolean; paused?: boolean;
  hasSafety?: boolean;
  schedule?: 0 | 1 | 7; metered?: boolean; lastVerified?: number; lastAttempt?: number;
  status?: string; queued?: boolean; busy?: boolean; bytes?: number;
};
export type DriveSnapshot = { id: string; time: string; size: number };
type Manifest = { version: 1; createdAt: number; source: string; generation: string; count: number; lengths: number[]; data: BackupData };
const notesKey = 'extra-notes';
const arrays = backupKeys.filter(key => !['birthday-reminder-settings', 'birthday-reminder-theme', 'birthday-reminder-navigation-order', 'prayer-tracker'].includes(key));
const mediaType = /^(?:image|audio)\/[a-z0-9][a-z0-9.+-]{0,79}(?:;[a-z0-9_.+-]+=[a-z0-9_.+," -]+)?$/i;
const maxEntry = 1024 * 1024;
const localRestoreBudget = 16 * 1024 * 1024;

export const drive = registerPlugin<{
  status(): Promise<DriveStatus>;
  connect(): Promise<void>;
  disconnect(): Promise<void>;
  setupKey(options: { fa: boolean }): Promise<void>;
  configure(options: { days: number; metered: boolean }): Promise<void>;
  list(): Promise<{ entries: DriveSnapshot[] }>;
  deleteBackups(): Promise<void>;
  beginCapture(options: { manifest: string; safety: boolean }): Promise<{ id?: string; empty?: boolean }>;
  appendCapture(options: { id: string; data: string }): Promise<void>;
  finishCapture(options: { id: string; manual: boolean }): Promise<void>;
  stageRestore(options: { id: string; enterKey: boolean; fa: boolean }): Promise<{ manifest: Manifest }>;
  readAttachment(): Promise<{ data: string }>;
  prepareReplace(): Promise<void>;
  finishRestore(options: { committed: boolean }): Promise<void>;
  clearInterruptedRestore(): Promise<void>;
  cancel(): Promise<void>;
  addListener(event: 'progress', callback: (event: { bytes: number }) => void): Promise<PluginListenerHandle>;
}>('DriveBackup');

type Attachment = { id: string; kind: 'image' | 'audio'; data?: string; media?: { index: number; mime: string } };
type Note = { attachments?: Attachment[] };

function recordCount(data: BackupData) {
  const count = arrays.reduce((sum, key) => sum + JSON.parse(data[key] ?? '[]').length, 0)
    + Object.keys(JSON.parse(data['prayer-tracker'] ?? '{"days":{}}').days).length;
  if (!Number.isSafeInteger(count) || count < 0 || count > 100_000) throw new Error('too_large');
  return count;
}

function mediaMime(mime: string, kind: string) {
  return mediaType.test(mime) && mime.toLowerCase().startsWith(kind + '/');
}

function encodedLength(encoded: string) {
  if (!encoded || encoded.length % 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw new Error('invalid_backup');
  const length = encoded.length / 4 * 3 - (encoded.endsWith('==') ? 2 : encoded.endsWith('=') ? 1 : 0);
  if (length > maxEntry) throw new Error('too_large');
  return length;
}

export function packDriveData(original: BackupData) {
  validateBackupData(original);
  const data = Object.fromEntries(backupKeys.map(key => [key, original[key]])) as BackupData;
  const media: string[] = [];
  const lengths: number[] = [];
  if (data[notesKey] !== null) {
    const notes = JSON.parse(data[notesKey]) as Note[];
    for (const note of notes) {
      for (const attachment of note.attachments ?? []) {
        const value = attachment.data!;
        const separator = value.indexOf(',');
        const prefix = value.slice(0, separator);
        const mime = prefix.slice(5, -7);
        if (separator < 0 || !prefix.startsWith('data:') || !prefix.endsWith(';base64') || !mediaMime(mime, attachment.kind)) throw new Error('invalid_backup');
        const encoded = value.slice(separator + 1);
        if (media.length >= 8192) throw new Error('too_large');
        lengths.push(encodedLength(encoded));
        attachment.media = { index: media.length, mime };
        media.push(encoded);
        delete attachment.data;
      }
    }
    data[notesKey] = JSON.stringify(notes);
  }
  const manifest = { data, lengths, count: recordCount(original) };
  return { manifest, media };
}

export async function unpackDriveData(manifest: Manifest, read: () => Promise<string>): Promise<BackupData> {
  if (manifest.version !== 1 || !Number.isSafeInteger(manifest.createdAt) ||
      !Array.isArray(manifest.lengths) || manifest.lengths.length > 8192 ||
      Object.keys(manifest.data).length !== backupKeys.length ||
      backupKeys.some(key => !Object.prototype.hasOwnProperty.call(manifest.data, key))) throw new Error('invalid_backup');
  const data = { ...manifest.data };
  if (recordCount(data) !== manifest.count) throw new Error('invalid_backup');
  const notes = JSON.parse(data[notesKey] ?? '[]') as Note[];
  const references: Attachment[] = [];
  let estimatedSize = Object.values(data).reduce((sum, value) => sum + (value?.length ?? 0), 0);
  for (const note of notes) {
    for (const attachment of note.attachments ?? []) {
      const ref = attachment.media;
      if (!ref || ref.index !== references.length || typeof ref.mime !== 'string' ||
          !['image', 'audio'].includes(attachment.kind) || !mediaMime(ref.mime, attachment.kind) ||
          'data' in attachment) throw new Error('invalid_backup');
      const size = manifest.lengths[ref.index];
      if (!Number.isInteger(size) || size <= 0 || size > maxEntry) throw new Error('invalid_backup');
      estimatedSize += Math.ceil(size / 3) * 4;
      references.push(attachment);
    }
  }
  if (references.length !== manifest.lengths.length) throw new Error('invalid_backup');
  if (estimatedSize > localRestoreBudget) throw new Error('storage');
  for (const attachment of references) {
    const ref = attachment.media!;
    const encoded = await read();
    if (encodedLength(encoded) !== manifest.lengths[ref.index]) throw new Error('invalid_backup');
    attachment.data = `data:${ref.mime};base64,${encoded}`;
    delete attachment.media;
  }
  if (data[notesKey] !== null) data[notesKey] = JSON.stringify(notes);
  validateBackupData(data);
  return data;
}

let queue: Promise<unknown> = Promise.resolve();
let restoring = false;

async function capture(original: BackupData, manual: boolean, safety: boolean) {
  const { manifest, media } = packDriveData(original);
  const stage = await drive.beginCapture({ manifest: JSON.stringify(manifest), safety });
  if (stage.empty && manual) throw new Error('empty');
  if (!stage.id) return;
  for (const data of media) await drive.appendCapture({ id: stage.id, data });
  await drive.finishCapture({ id: stage.id, manual });
}

export function stageDriveBackup(manual = false) {
  const job = queue.catch(() => {}).then(async () => {
    if (restoring) { if (manual) throw new Error('busy'); return; }
    await capture(captureData(), manual, false);
  });
  queue = job;
  return job;
}

export function startDriveCapture() {
  if (Capacitor.getPlatform() !== 'android') return;
  let timer: ReturnType<typeof setTimeout>;
  const stage = async (retries = 4) => {
    try {
      const status = await drive.status();
      if (status.busy) throw new Error('busy');
      if (status.hasKey && status.schedule && !status.needsAuth && !status.paused) await stageDriveBackup();
    } catch (error) {
      if (retries && (error as Error).message === 'busy') timer = setTimeout(() => void stage(retries - 1), 20_000);
    }
  };
  const debounced = () => { clearTimeout(timer); timer = setTimeout(() => void stage(), 2500); };
  window.addEventListener(dataChanged, debounced);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') debounced();
    else { clearTimeout(timer); void stage(); }
  });
  debounced();
}

export type DrivePreview = { createdAt: number; source: string; count: number; attachments: number };
let staged: { data: BackupData; original: BackupData } | null = null;

export async function previewDriveRestore(id: string, enterKey: boolean, fa: boolean): Promise<DrivePreview> {
  if (restoring) throw new Error('busy');
  restoring = true;
  try {
    await queue.catch(() => {});
    const original = captureData();
    const { manifest } = await drive.stageRestore({ id, enterKey, fa });
    const data = await unpackDriveData(manifest, async () => (await drive.readAttachment()).data);
    staged = { data, original };
    return { createdAt: manifest.createdAt, source: manifest.source, count: manifest.count, attachments: manifest.lengths.length };
  } catch (error) {
    await discardDriveRestore().catch(() => {});
    throw error;
  }
}

export async function discardDriveRestore() {
  try { await drive.finishRestore({ committed: false }); }
  finally { staged = null; restoring = false; }
}

export async function commitDriveRestore() {
  if (!staged) throw new Error('invalid_backup');
  const original = captureData();
  if (backupKeys.some(key => original[key] !== staged!.original[key])) throw new Error('local_changed');
  await capture(original, false, true);
  await drive.prepareReplace();
  if (backupKeys.some(key => captureData()[key] !== original[key])) throw new Error('local_changed');
  try { replaceData(staged.data, true); }
  catch (error) {
    if (error instanceof DOMException && error.name === 'QuotaExceededError') throw new Error('storage');
    throw error;
  }
  staged = null;
  let finalized = true;
  try { await drive.finishRestore({ committed: true }); }
  catch { finalized = false; }
  const remindersRestored = await rescheduleRestoredReminders();
  return { finalized, remindersRestored };
}
