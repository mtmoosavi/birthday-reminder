import { readData, writeData } from '@/lib/backupStorage';
import { Capacitor, registerPlugin } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import { ensureChannel, ensureNotificationPermission } from './notifications';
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

export function loadPeople(): Person[] {
  try {
    const people = JSON.parse(readData(KEY) || '[]');
    return Array.isArray(people) ? people.filter((person) => person && typeof person.id === 'string' && typeof person.name === 'string' && typeof person.phone === 'string' && Number.isInteger(person.interval) && person.interval > 0 && typeof person.lastContact === 'string') : [];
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

let notificationQueue = Promise.resolve();

export function syncPeopleNotifications(people: Person[], request = false) {
  notificationQueue = notificationQueue.then(() => schedulePeopleNotifications(people, request));
  return notificationQueue;
}

async function schedulePeopleNotifications(people: Person[], request: boolean) {
  if (!Capacitor.isNativePlatform()) return;
  if (request && await ensureNotificationPermission() !== 'granted') return;
  try {
    await ensureChannel();
    const pending = await LocalNotifications.getPending();
    const old = pending.notifications.filter((notification) => notification.extra?.kind === 'contact');
    if (old.length) await LocalNotifications.cancel({ notifications: old.map(({ id }) => ({ id })) });
    const notifications = people.flatMap((person) => {
      let hash = 0;
      for (const char of person.id) hash = (hash * 31 + char.charCodeAt(0)) | 0;
      const when = new Date(person.lastContact);
      when.setDate(when.getDate() + person.interval);
      when.setHours(9, 0, 0, 0);
      if (when <= new Date()) when.setTime(Date.now() + 60_000);
      return Array.from({ length: 8 }, (_, index) => {
        const at = new Date(when);
        at.setDate(at.getDate() + index * person.interval);
        return { id: 1_000_000_000 + (Math.abs(hash) % 125_000_000) * 8 + index, title: getLanguage() === 'en' ? `💛 Check in with ${person.name}` : `💛 یادی از ${person.name}`, body: person.kind === 'visit' ? tr('وقتشه بهش سر بزنی.') : tr('وقتشه احوالش رو بپرسی.'), schedule: { at, allowWhileIdle: true }, extra: { kind: 'contact', personId: person.id } };
      });
    });
    notifications.sort((first, second) => first.schedule.at.getTime() - second.schedule.at.getTime());
    if (notifications.length) await LocalNotifications.schedule({ notifications: notifications.slice(0, Capacitor.getPlatform() === 'ios' ? 20 : 500) });
  } catch { /* Notification permission can be granted later. */ }
}
