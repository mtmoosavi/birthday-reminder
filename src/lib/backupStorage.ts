export const backupKeys = ['birthday-reminders', 'birthday-reminder-settings', 'birthday-reminder-theme', 'birthday-reminder-navigation-order', 'remember-people', 'prayer-tracker', 'extra-notes', 'extra-tasks', 'extra-habits', 'extra-lists', 'calendar-events'] as const;
export type BackupKey = typeof backupKeys[number];
export type BackupData = Record<BackupKey, string | null>;

const generationKey = 'birthday-reminder-data-generation-v1';
export const dataChanged = 'birthday-reminder-data-changed';
let cachedRaw: string | null = null;
type Generation = { data: BackupData; remindersPending: boolean };
let cachedGeneration: Generation | null = null;

function generation() {
  const raw = localStorage.getItem(generationKey);
  if (raw !== cachedRaw) {
    const next = raw === null ? null : JSON.parse(raw) as Generation;
    cachedGeneration = next;
    cachedRaw = raw;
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
  } else localStorage.setItem(key, value);
  window.dispatchEvent(new Event(dataChanged));
}

export function hasPendingReminderRestore() {
  return generation()?.remindersPending === true;
}

export function clearPendingReminderRestore() {
  const current = generation();
  if (current?.remindersPending) commitGeneration({ ...current, remindersPending: false });
}
