import { readData } from './backupStorage';
import type { Product } from './billing';

export const destinations = ['reminders', 'today', 'plan'] as const;
export type Destination = typeof destinations[number];
export type PaidPage = Exclude<Product, 'full_version'>;
export type RecordRoute =
  | { kind: 'birthday' | 'person' | 'event' | 'task' | 'habit' | 'note' | 'list'; id: string }
  | { kind: 'prayer' }
  | { kind: 'routine'; id: string; date: string };
export type RecordEditorTarget = { id: string; onExit: () => void };
export const orderKey = 'birthday-reminder-navigation-order';

const parents: Record<string, Destination> = {
  reminders: 'reminders', birthdays: 'reminders', people: 'reminders', today: 'today',
  plan: 'plan', calendar: 'plan', prayer: 'plan', notes: 'plan', tasks: 'plan', habits: 'plan', lists: 'plan',
};
const paidPages = new Set<string>(['notes', 'tasks', 'habits', 'lists']);

export function storedOrder(): string[] {
  try {
    const value: unknown = JSON.parse(readData(orderKey) ?? 'null');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch { return []; }
}

export function destinationOrder(preference: string[], owns: (page: PaidPage) => boolean): Destination[] {
  const migrated = preference.flatMap(item => {
    const parent = Object.prototype.hasOwnProperty.call(parents, item) ? parents[item] : undefined;
    return parent && (!paidPages.has(item) || owns(item as PaidPage)) ? [parent] : [];
  });
  return [...new Set([...migrated, ...destinations])];
}

export function notificationRoute(extra: unknown): RecordRoute | null {
  if (!extra || typeof extra !== 'object') return null;
  const data = extra as Record<string, unknown>;
  if (data.kind === 'birthday' && typeof data.birthdayId === 'string' && data.birthdayId) return { kind: 'birthday', id: data.birthdayId };
  if (data.kind === 'contact' && typeof data.personId === 'string' && data.personId) return { kind: 'person', id: data.personId };
  if (data.kind === 'calendar' && typeof data.eventId === 'string' && data.eventId) return { kind: 'event', id: data.eventId };
  if (data.kind === 'habit' && typeof data.habitId === 'string' && data.habitId) return { kind: 'habit', id: data.habitId };
  if (data.kind === 'note' && typeof data.noteId === 'string' && data.noteId) return { kind: 'note', id: data.noteId };
  return null;
}
