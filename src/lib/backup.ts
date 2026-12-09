import { Capacitor, registerPlugin } from '@capacitor/core';
import { loadSettings } from './settings';
import { isThemeId } from './theme';
import { syncScheduledNotifications, type Birthday } from './notifications';
import { loadPeople, syncPeopleNotifications } from './people';
import { loadHabits, syncHabitReminders } from './habits';
import { loadCalendarEvents, syncCalendarReminders } from './calendar';
import { syncNoteReminders, type RemindableNote } from './noteReminders';
import { backupKeys as keys, captureData, clearPendingReminderRestore, hasPendingReminderRestore, readData, replaceData, type BackupData, type BackupKey } from './backupStorage';

export type Backup = { format: 'birthday-reminder-backup'; version: 1; createdAt: string; data: BackupData };
const lastBackupKey = 'birthday-reminder-last-backup';
const maxSize = 16 * 1024 * 1024;
const documents = registerPlugin<{ save(options: { content: string; name: string }): Promise<void>; open(): Promise<{ content: string }> }>('BackupDocuments');
const object = (value: unknown): value is Record<string, unknown> => !!value && typeof value === 'object' && !Array.isArray(value);
const item = (value: unknown) => object(value) && typeof value.id === 'string' && typeof value.text === 'string' && typeof value.done === 'boolean';
const reminder = (value: unknown) => object(value) && typeof value.enabled === 'boolean' && Array.isArray(value.daysBefore) && value.daysBefore.every(day => typeof day === 'number' && Number.isFinite(day)) && Number.isInteger(value.hour) && Number.isInteger(value.minute);

function validRecord(key: BackupKey, value: unknown): boolean {
  if (!object(value) || typeof value.id !== 'string') return false;
  if (key === 'birthday-reminders') return typeof value.name === 'string' && Number.isFinite(value.year) && Number.isFinite(value.month) && Number.isFinite(value.day) && (value.note === undefined || typeof value.note === 'string') && (value.reminder === undefined || reminder(value.reminder)) && (value.reminderMode === undefined || value.reminderMode === 'default' || value.reminderMode === 'off' || (value.reminderMode === 'custom' && reminder(value.reminder)));
  if (key === 'remember-people') return typeof value.name === 'string' && typeof value.phone === 'string' && Number.isInteger(value.interval) && typeof value.lastContact === 'string';
  if (key === 'extra-notes') return typeof value.title === 'string' && typeof value.text === 'string' && (value.items === undefined || (Array.isArray(value.items) && value.items.every(item))) && (value.attachments === undefined || (Array.isArray(value.attachments) && value.attachments.every(attachment => object(attachment) && typeof attachment.id === 'string' && (attachment.kind === 'image' || attachment.kind === 'audio') && typeof attachment.data === 'string')));
  if (key === 'extra-tasks') return typeof value.title === 'string' && typeof value.text === 'string' && typeof value.done === 'boolean' && Array.isArray(value.subtasks) && value.subtasks.every(item);
  if (key === 'extra-habits') return typeof value.title === 'string' && Number.isInteger(value.notificationId) && typeof value.target === 'number' && value.target > 0 && object(value.counts);
  if (key === 'extra-lists') return typeof value.title === 'string' && Array.isArray(value.items) && value.items.every(item);
  if (key === 'calendar-events') return typeof value.title === 'string' && typeof value.date === 'string' && typeof value.time === 'string' && Number.isInteger(value.notificationId);
  return false;
}

export function createBackup(): Backup {
  const data = captureData();
  return { format: 'birthday-reminder-backup', version: 1, createdAt: new Date().toISOString(), data };
}

export function parseBackup(text: string): Backup {
  if (new Blob([text]).size > maxSize) throw new Error('invalid_backup');
  const value: unknown = JSON.parse(text);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('invalid_backup');
  const backup = value as Record<string, unknown>;
  if (backup.format !== 'birthday-reminder-backup' || backup.version !== 1 || typeof backup.createdAt !== 'string' || !Number.isFinite(Date.parse(backup.createdAt)) || !backup.data || typeof backup.data !== 'object' || Array.isArray(backup.data)) throw new Error('invalid_backup');
  validateBackupData(backup.data);
  return backup as Backup;
}

export function validateBackupData(value: unknown): asserts value is BackupData {
  if (!object(value)) throw new Error('invalid_backup');
  const data = value;
  for (const key of keys) {
    if (!Object.prototype.hasOwnProperty.call(data, key) || (data[key] !== null && typeof data[key] !== 'string')) throw new Error('invalid_backup');
    if (data[key] === null) continue;
    if (key === 'birthday-reminder-theme') { if (!isThemeId(data[key])) throw new Error('invalid_backup'); continue; }
    const parsed: unknown = JSON.parse(data[key] as string);
    if (key === 'birthday-reminder-settings' || key === 'prayer-tracker') {
      if (!object(parsed) || (key === 'prayer-tracker' && (typeof parsed.start !== 'string' || !object(parsed.days)))) throw new Error('invalid_backup');
    } else if (!Array.isArray(parsed)) throw new Error('invalid_backup');
    if (Array.isArray(parsed) && key !== 'birthday-reminder-navigation-order' && parsed.some(value => !validRecord(key, value))) throw new Error('invalid_backup');
    if (key === 'birthday-reminder-navigation-order' && Array.isArray(parsed) && parsed.some(item => typeof item !== 'string')) throw new Error('invalid_backup');
  }
}

export function getLastBackup(): string | null { return localStorage.getItem(lastBackupKey); }

export async function exportBackup(): Promise<'saved' | 'download'> {
  const backup = parseBackup(JSON.stringify(createBackup()));
  const content = JSON.stringify(backup);
  if (new Blob([content]).size > maxSize) throw new Error('too_large');
  const name = `birthday-reminder-${backup.createdAt.slice(0, 10)}.json`;
  if (Capacitor.getPlatform() === 'android') {
    await documents.save({ content, name });
    localStorage.setItem(lastBackupKey, backup.createdAt);
    return 'saved';
  }
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' }));
  const link = document.createElement('a'); link.href = url; link.download = name; link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return 'download';
}

export async function openNativeBackup(): Promise<Backup> {
  const { content } = await documents.open();
  return parseBackup(content);
}

export async function restoreBackup(backup: Backup): Promise<boolean> {
  const checked = parseBackup(JSON.stringify(backup));
  replaceData(checked.data, Capacitor.isNativePlatform());
  return rescheduleRestoredReminders();
}

export async function rescheduleRestoredReminders(): Promise<boolean> {
  let remindersRestored = true;
  if (Capacitor.isNativePlatform()) {
    const readArray = <T,>(key: BackupKey): T[] => JSON.parse(readData(key) || '[]') as T[];
    try { await syncScheduledNotifications(readArray<Birthday>('birthday-reminders'), loadSettings()); } catch { remindersRestored = false; }
    try { await syncPeopleNotifications(loadPeople()); } catch { remindersRestored = false; }
    try { if (await syncHabitReminders(loadHabits())) remindersRestored = false; } catch { remindersRestored = false; }
    try { if (await syncNoteReminders(readArray<RemindableNote>('extra-notes'))) remindersRestored = false; } catch { remindersRestored = false; }
    try { if (await syncCalendarReminders(loadCalendarEvents())) remindersRestored = false; } catch { remindersRestored = false; }
  }
  if (remindersRestored) {
    try { clearPendingReminderRestore(); } catch {}
  }
  return remindersRestored;
}

export async function resumeReminderRestore() {
  if (Capacitor.isNativePlatform() && hasPendingReminderRestore()) await rescheduleRestoredReminders();
}
