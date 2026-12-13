import { readData } from './backupStorage';
import { readScheduledBirthdays } from './birthdayStorage';
import { calendarCandidates, readStoredCalendarEvents } from './calendar';
import { habitCandidates, readStoredHabits } from './habits';
import { noteCandidates } from './noteReminders';
import { birthdayCandidates } from './notifications';
import { contactCandidates, readStoredPeople } from './people';
import type { CandidateSource, ReminderKind } from './reminderSync';
import { loadSettings } from './settings';

export const storedSources: Record<ReminderKind, CandidateSource> = {
  birthday: now => {
    const defaults = loadSettings();
    return birthdayCandidates(readScheduledBirthdays(defaults), defaults, now);
  },
  contact: (now, pending) => contactCandidates(readStoredPeople(), now, pending),
  habit: now => habitCandidates(readStoredHabits(), now),
  calendar: now => calendarCandidates(readStoredCalendarEvents(), now),
  note: now => {
    const stored: unknown = JSON.parse(readData('extra-notes') ?? '[]');
    if (!Array.isArray(stored)) throw new Error('Invalid stored notes');
    return noteCandidates(stored.filter(note => note && typeof note.id === 'string' && typeof note.title === 'string' && typeof note.text === 'string'), now);
  },
};
