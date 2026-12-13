export const backupKeys = ['birthday-reminders', 'birthday-reminder-settings', 'birthday-reminder-theme', 'birthday-reminder-navigation-order', 'remember-people', 'prayer-tracker', 'extra-notes', 'extra-tasks', 'extra-habits', 'extra-lists', 'calendar-events'] as const;
export type BackupKey = typeof backupKeys[number];
export type BackupData = Record<BackupKey, string | null>;

const generationKey = 'birthday-reminder-data-generation-v1';
export const dataChanged = 'birthday-reminder-data-changed';
let cachedRaw: string | null = null;
type Generation = { data: BackupData; remindersPending: boolean };
let cachedGeneration: Generation | null = null;
// In-flight reminder work only lives for this JS session. The pending flag
// itself is stored with the restored records so a restart can resume it.
let reminderRevision = 0;
const reminderKeys = new Set<BackupKey>(['birthday-reminders', 'birthday-reminder-settings', 'remember-people', 'extra-notes', 'extra-habits', 'calendar-events']);

function generation() {
  const raw = localStorage.getItem(generationKey);
  if (raw !== cachedRaw) {
    const next = raw === null ? null : JSON.parse(raw) as Generation;
    cachedGeneration = next;
    cachedRaw = raw;
    reminderRevision++;
  }
  return cachedGeneration;
}

export function readData(key: BackupKey) {
  const current = generation();
  return current ? current.data[key] : localStorage.getItem(key);
}

export function captureData(): BackupData {
  return Object.fromEntries(backupKeys.map(key => [key, readData(key)])) as BackupData;
}

function commitGeneration(next: Generation) {
  const raw = JSON.stringify(next);
  localStorage.setItem(generationKey, raw);
  cachedGeneration = next;
  cachedRaw = raw;
}

export function replaceData(data: BackupData, remindersPending = false) {
  commitGeneration({ data: { ...data }, remindersPending });
  reminderRevision++;
  for (const key of backupKeys) {
    try { localStorage.removeItem(key); } catch {}
  }
  window.dispatchEvent(new Event(dataChanged));
}

export function writeData(key: BackupKey, value: string) {
  if (readData(key) === value) return;
  const current = generation();
  if (current) {
    commitGeneration({ ...current, data: { ...current.data, [key]: value } });
    if (reminderKeys.has(key) && !(current.data[key] === null && value === '[]')) reminderRevision++;
  } else localStorage.setItem(key, value);
  window.dispatchEvent(new Event(dataChanged));
}

export function pendingReminderRevision(): number | null {
  return generation()?.remindersPending ? reminderRevision : null;
}

export function hasPendingReminderRestore() {
  return pendingReminderRevision() !== null;
}

export function clearPendingReminderRestore(revision: number): boolean {
  const current = generation();
  // A previous asynchronous attempt must not acknowledge a newer restore.
  if (!current?.remindersPending || reminderRevision !== revision) return false;
  commitGeneration({ ...current, remindersPending: false });
  return true;
}
