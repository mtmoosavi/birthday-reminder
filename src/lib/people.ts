import { readData, writeData } from '@/lib/backupStorage';
import { Capacitor, registerPlugin } from '@capacitor/core';
import type { PendingLocalNotificationSchema } from '@capacitor/local-notifications';
import { syncReminderFamily, type ReminderCandidate } from './reminderSync';
import { getLanguage, tr } from './language';

export interface Person {
  id: string;
  name: string;
  phone: string;
  kind?: 'call' | 'visit';
  interval: number;
  lastContact: string;
}

const KEY = 'remember-people';
const Contacts = registerPlugin<{ pick(): Promise<{ name: string; phone: string }>; dial(options: { phone: string }): Promise<void> }>('PeopleContacts');

export function readStoredPeople(): Person[] {
  const people: unknown = JSON.parse(readData(KEY) ?? '[]');
  if (!Array.isArray(people)) throw new Error('Invalid stored contacts');
  return people.filter(person => person && typeof person.id === 'string' && typeof person.name === 'string' && typeof person.phone === 'string' && Number.isInteger(person.interval) && person.interval > 0 && typeof person.lastContact === 'string');
}

export function loadPeople(): Person[] {
  try {
    return readStoredPeople();
  } catch { return []; }
}

export function savePeople(people: Person[]) {
  writeData(KEY, JSON.stringify(people));
}

export async function pickContact() {
  if (Capacitor.getPlatform() === 'android') return Contacts.pick();
  const picker = (navigator as Navigator & { contacts?: { select(properties: string[], options: { multiple: boolean }): Promise<Array<{ name?: string[]; tel?: string[] }>> } }).contacts;
  if (!picker) throw new Error('unsupported');
  const [contact] = await picker.select(['name', 'tel'], { multiple: false });
  if (!contact) throw new Error('cancelled');
  return { name: contact.name?.[0] || '', phone: contact.tel?.[0] || '' };
}

export async function dialPerson(phone: string) {
  if (Capacitor.getPlatform() === 'android') await Contacts.dial({ phone });
  else window.location.href = `tel:${encodeURIComponent(phone)}`;
}

export function syncPeopleNotifications(people: Person[], request = false) {
  return syncReminderFamily('contact', (now, pending) => contactCandidates(people, now, pending), request);
}

export function contactCandidates(people: Person[], now: Date, pending: PendingLocalNotificationSchema[]): ReminderCandidate[] {
  const english = getLanguage() === 'en';
  const anchors = new Map(pending.filter(item => item.extra?.kind === 'contact').map(item => [item.extra?.personId, item.extra]));
  return people.flatMap(person => {
    const due = new Date(person.lastContact);
    due.setDate(due.getDate() + person.interval);
    due.setHours(9, 0, 0, 0);
    const contactDue = due.getTime();
    if (!Number.isFinite(contactDue) || !Number.isInteger(person.interval) || person.interval <= 0) return [];

    const previous = anchors.get(person.id);
    // Keep the same overdue alert on repeat syncs, including permission recovery.
    const contactAnchor = previous?.contactDue === contactDue && Number.isFinite(previous.contactAnchor)
      ? Number(previous.contactAnchor)
      : due <= now ? Math.ceil(now.getTime() / 1000) * 1000 + 60_000 : contactDue;
    const first = new Date(contactAnchor);
    const firstIndex = Math.max(0, Math.floor((now.getTime() - contactAnchor) / (person.interval * 86_400_000)) - 1);
    let hash = 0;
    for (const char of person.id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
    const candidates: ReminderCandidate[] = [];
    for (let index = firstIndex; candidates.length < 8; index++) {
      const at = new Date(first);
      at.setDate(at.getDate() + index * person.interval);
      const nextAt = at.getTime();
      if (!Number.isFinite(nextAt)) break;
      if (at <= now) continue;
      candidates.push({
        recordId: person.id, occurrence: index, nextAt,
        notification: {
          id: 1_000_000_000 + (Math.abs(hash) % 125_000_000) * 8 + index % 8,
          title: english ? `💛 Check in with ${person.name}` : `💛 یادی از ${person.name}`,
          body: person.kind === 'visit' ? tr('وقتشه بهش سر بزنی.') : tr('وقتشه احوالش رو بپرسی.'),
          schedule: { at, allowWhileIdle: true },
          extra: { kind: 'contact', personId: person.id, contactDue, contactAnchor },
        },
      });
    }
    return candidates;
  });
}
