import { Capacitor } from '@capacitor/core';
import { nextRepeatingReminder, reminderSyncMessage, syncReminderFamily, type ReminderCandidate } from './reminderSync';
import { tr } from './language';

export type NoteRepeat = 'once' | 'daily' | 'weekly';
export type RemindableNote = { id: string; title: string; text: string; reminder?: string; reminderRepeat?: NoteRepeat; notificationId?: number };

export async function syncNoteReminders(notes: RemindableNote[], request = false): Promise<string | null> {
  const result = await syncReminderFamily('note', now => noteCandidates(notes, now), request);
  return reminderSyncMessage(result, {
    unsupported: 'یادآوری زمانی در نسخه نصب‌شده فعال می‌شود.',
    permission: 'برای یادآوری یادداشت‌ها، اجازه اعلان را فعال کنید.',
    failed: 'ثبت یادآوری یادداشت ممکن نشد؛ تنظیمات اعلان را بررسی کنید.',
  });
}

export function noteCandidates(notes: RemindableNote[], now: Date): ReminderCandidate[] {
  const android = Capacitor.getPlatform() === 'android';
  return notes.flatMap(note => {
    const at = note.reminder ? new Date(note.reminder) : null;
    const repeating = note.reminderRepeat === 'daily' || note.reminderRepeat === 'weekly';
    if (!note.notificationId || !at || !Number.isFinite(at.getTime()) || (!repeating && at <= now)) return [];
    const hour = at.getHours();
    const minute = at.getMinutes();
    const weekday = note.reminderRepeat === 'weekly' ? at.getDay() : undefined;
    const on = { hour, minute, ...(weekday === undefined ? {} : { weekday: weekday + 1 }) };
    return [{
      recordId: note.id, nextAt: repeating ? nextRepeatingReminder(now, hour, minute, weekday) : at.getTime(),
      notification: {
        id: note.notificationId, title: note.title || tr('یادآوری یادداشت'),
        body: note.text || note.title || tr('یادداشت خود را ببینید'),
        ...(android ? { channelId: 'notes', smallIcon: 'ic_stat_birthday' } : {}),
        schedule: repeating ? { on, allowWhileIdle: true } : { at, allowWhileIdle: true },
        extra: { kind: 'note', noteId: note.id },
      },
    }];
  });
}
