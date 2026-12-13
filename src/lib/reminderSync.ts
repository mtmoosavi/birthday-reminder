import { Capacitor } from '@capacitor/core';
import { LocalNotifications, type LocalNotificationSchema, type PendingLocalNotificationSchema } from '@capacitor/local-notifications';
import { readData, type BackupKey } from './backupStorage';
import { tr } from './language';

const kinds = ['birthday', 'contact', 'habit', 'calendar', 'note'] as const;
export type ReminderKind = typeof kinds[number];
export type PermissionState = 'granted' | 'denied' | 'prompt' | 'unsupported';
export type ReminderSyncResult = {
  status: 'ok' | 'unsupported' | 'permission' | 'capacity' | 'failed';
  expected: number;
  selected: number;
  scheduled: number;
};

export type ReminderCandidate = {
  recordId: string;
  occurrence?: string | number;
  nextAt: number;
  notification: LocalNotificationSchema;
};

export type CandidateSource = (now: Date, pending: PendingLocalNotificationSchema[]) => ReminderCandidate[];
type Sources = Partial<Record<ReminderKind, CandidateSource>>;
type Entry = ReminderCandidate & { kind: ReminderKind; key: string };
type Results = Record<ReminderKind, ReminderSyncResult>;

const maxIosPending = 64;
const maxAndroidPerFamily = 500;
const maxNotificationId = 2_147_483_647;
const android = Capacitor.getPlatform() === 'android';
const ios = Capacitor.getPlatform() === 'ios';
let queue: Promise<unknown> = Promise.resolve();

export function runNotificationWork<T>(work: () => Promise<T>): Promise<T> {
  const next = queue.then(work, work);
  queue = next;
  return next;
}

export async function ensureNotificationPermission(): Promise<PermissionState> {
  if (!Capacitor.isNativePlatform()) return 'unsupported';
  try {
    let status = await LocalNotifications.checkPermissions();
    if (status.display !== 'granted') status = await LocalNotifications.requestPermissions();
    return (status.display as PermissionState) ?? 'prompt';
  } catch {
    return 'prompt';
  }
}

const channels = {
  birthday: { id: 'birthdays', name: 'یادآور تولد', importance: 5 },
  habit: { id: 'habits', name: 'یادآوری عادت‌ها', importance: 4 },
  calendar: { id: 'calendar', name: 'یادآوری تقویم', importance: 4 },
  note: { id: 'notes', name: 'یادآوری یادداشت‌ها', importance: 4 },
} as const;

export async function ensureReminderChannel(kind: keyof typeof channels): Promise<void> {
  if (!android) return;
  const { id, name, importance } = channels[kind];
  await LocalNotifications.createChannel({
    id, name: tr(name), importance, vibration: true,
    ...(kind === 'birthday' ? { visibility: 1, description: tr('یادآوری روز تولد عزیزان') } : {}),
  });
}

export async function syncReminderFamily(kind: ReminderKind, source: CandidateSource, request = false): Promise<ReminderSyncResult> {
  const initialData = storedFamilyData(kind);
  return runNotificationWork(async () => {
    const stored = ios || initialData !== storedFamilyData(kind) ? (await import('./reminderSources')).storedSources : undefined;
    const currentSource = stored && initialData !== storedFamilyData(kind) ? stored[kind] : source;
    const sources = { ...(ios ? stored : {}), [kind]: currentSource };
    return (await reconcile(sources, request ? kind : undefined))[kind];
  }).catch(failure);
}

export function syncAllReminders(request = false): Promise<Results> {
  return runNotificationWork(async () => {
    if (!Capacitor.isNativePlatform()) return reconcile({});
    const { storedSources } = await import('./reminderSources');
    return reconcile(storedSources, request ? 'all' : undefined);
  })
    .catch(() => makeResults(failure));
}

const storageKeys: Record<ReminderKind, BackupKey> = {
  birthday: 'birthday-reminders', contact: 'remember-people', habit: 'extra-habits',
  calendar: 'calendar-events', note: 'extra-notes',
};

function storedFamilyData(kind: ReminderKind) {
  try {
    return readData(storageKeys[kind]);
  } catch {
    return undefined;
  }
}

export function nextRepeatingReminder(now: Date, hour: number, minute: number, weekday?: number): number {
  const next = new Date(now);
  next.setHours(hour, minute, 0, 0);
  const daysUntil = weekday === undefined ? 0 : (weekday - now.getDay() + 7) % 7;
  if (daysUntil) next.setDate(next.getDate() + daysUntil);
  else if (next <= now) next.setDate(next.getDate() + (weekday === undefined ? 1 : 7));
  return next.getTime();
}

export function reminderSyncMessage(result: ReminderSyncResult, messages: Record<'unsupported' | 'permission' | 'failed', string>): string | null {
  if (result.status === 'ok' || (result.status === 'unsupported' && !result.expected)) return null;
  return tr(result.status === 'capacity' ? 'فضای اعلان برای همه یادآوری‌ها کافی نیست.' : messages[result.status]);
}

const failure = (): ReminderSyncResult => ({ status: 'failed', expected: 0, selected: 0, scheduled: 0 });
const makeResults = (result: (kind: ReminderKind) => ReminderSyncResult): Results => ({
  birthday: result('birthday'), contact: result('contact'), habit: result('habit'),
  calendar: result('calendar'), note: result('note'),
});

function pendingKind(entry: PendingLocalNotificationSchema): ReminderKind | undefined {
  const kind = entry.extra?.kind;
  if (kinds.includes(kind)) return kind;
  if (!kind && entry.extra?.birthdayId) return 'birthday';
}

function sameScheduledTime(nativeAt: Date | string | undefined, desiredAt: Date | undefined, storedAt: unknown): boolean {
  if (nativeAt == null || desiredAt == null) return nativeAt == null && desiredAt == null;
  const desiredSecond = Math.floor(desiredAt.getTime() / 1000);
  // Android serializes java.util.Date with a local time zone abbreviation, which
  // JavaScript can misinterpret or reject. Check the original time and the native clock.
  const javaDate = android && typeof nativeAt === 'string'
    ? /^(\w{3} \w{3} \d{2}) (\d{2}:\d{2}:\d{2}) \S+ (\d{4})$/.exec(nativeAt)
    : null;
  if (javaDate && typeof storedAt === 'number') {
    return Math.floor(storedAt / 1000) === desiredSecond &&
      `${javaDate[1]} ${javaDate[3]}` === desiredAt.toDateString() &&
      javaDate[2] === desiredAt.toTimeString().slice(0, 8);
  }
  return Math.floor(new Date(nativeAt).getTime() / 1000) === desiredSecond;
}

function sameNotification(pending: PendingLocalNotificationSchema, desired: LocalNotificationSchema): boolean {
  const left = pending.schedule;
  const right = desired.schedule;
  return pending.extra?.reminderKey === desired.extra?.reminderKey &&
    pending.title === desired.title && pending.body === desired.body &&
    pending.extra?.exactAlarm === desired.extra?.exactAlarm &&
    Number(pending.extra?.contactDue ?? 0) === Number(desired.extra?.contactDue ?? 0) &&
    Number(pending.extra?.contactAnchor ?? 0) === Number(desired.extra?.contactAnchor ?? 0) &&
    sameScheduledTime(left?.at, right?.at, pending.extra?.reminderAt) &&
    left?.on?.hour === right?.on?.hour && left?.on?.minute === right?.on?.minute && left?.on?.weekday === right?.on?.weekday;
}

async function exactAlarmSetting() {
  if (!android || typeof LocalNotifications.checkExactNotificationSetting !== 'function') return undefined;
  try {
    return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm;
  } catch {
    return undefined;
  }
}

async function waitForPending(matches: (pending: PendingLocalNotificationSchema[]) => boolean): Promise<PendingLocalNotificationSchema[]> {
  let { notifications } = await LocalNotifications.getPending();
  // The iOS bridge resolves before UNUserNotificationCenter completes its changes.
  for (const delay of ios ? [25, 75, 150] : []) {
    if (matches(notifications)) break;
    await new Promise(resolve => setTimeout(resolve, delay));
    ({ notifications } = await LocalNotifications.getPending());
  }
  return notifications;
}

async function cancelPending(entries: PendingLocalNotificationSchema[]): Promise<PendingLocalNotificationSchema[]> {
  const ids = new Set(entries.map(({ id }) => id));
  try {
    await LocalNotifications.cancel({ notifications: [...ids].map(id => ({ id })) });
  } catch {
    // The bridge can reject after cancelling some requests.
  }
  return waitForPending(pending => !pending.some(({ id }) => ids.has(id)));
}

async function reconcile(sources: Sources, request?: ReminderKind | 'all'): Promise<Results> {
  const native = Capacitor.isNativePlatform();
  const pending = native ? (await LocalNotifications.getPending()).notifications : [];
  const now = new Date();
  const results = makeResults(() => ({ status: native ? 'ok' : 'unsupported', expected: 0, selected: 0, scheduled: 0 }));
  const managed = new Set<ReminderKind>();
  const candidates = new Map<string, Entry>();
  for (const kind of kinds) {
    const source = sources[kind];
    if (!source) continue;
    let built: ReminderCandidate[];
    try {
      built = source(now, pending);
    } catch {
      results[kind].status = 'failed';
      continue;
    }
    managed.add(kind);
    for (const candidate of built) {
      if (!Number.isFinite(candidate.nextAt)) continue;
      const key = JSON.stringify([kind, candidate.recordId, candidate.occurrence]);
      candidates.set(key, { ...candidate, kind, key });
    }
  }
  const ordered = [...candidates.values()].sort((a, b) => a.nextAt - b.nextAt || a.key.localeCompare(b.key));
  for (const { kind } of ordered) results[kind].expected++;
  if (!native) return results;

  const isManaged = (item: PendingLocalNotificationSchema) => {
    const kind = pendingKind(item);
    return kind !== undefined && managed.has(kind);
  };
  const previous = pending.filter(isManaged);
  const unrelated = pending.filter(item => !isManaged(item));
  if (ordered.length) {
    const permission = request && (request === 'all' || results[request].expected)
      ? await ensureNotificationPermission() : (await LocalNotifications.checkPermissions()).display;
    if (permission !== 'granted') {
      for (const kind of managed) if (results[kind].expected) results[kind].status = 'permission';
      if (previous.length) {
        const remaining = await cancelPending(previous);
        for (const entry of remaining.filter(isManaged)) {
          const kind = pendingKind(entry);
          if (kind && !results[kind].expected) results[kind].status = 'failed';
        }
      }
      return results;
    }
  }

  const capacity = ios ? Math.max(0, maxIosPending - unrelated.length) : Infinity;
  const selected: Entry[] = [];
  for (const entry of ordered) {
    if (selected.length === capacity) break;
    const result = results[entry.kind];
    if (android && result.selected === maxAndroidPerFamily) continue;
    selected.push(entry);
    result.selected++;
  }
  const records = new Map(kinds.map(kind => [kind, new Set<string>()]));
  for (const entry of selected) records.get(entry.kind)?.add(entry.recordId);
  for (const entry of ordered) {
    if (!records.get(entry.kind)?.has(entry.recordId)) results[entry.kind].status = 'capacity';
  }

  const existingByKey = new Map(previous.map(item => [item.extra?.reminderKey, item]));
  const used = new Set(unrelated.map(({ id }) => id));
  const assignedIds = new Map<string, number>();
  // Reserve valid existing IDs before assigning IDs to new or colliding records.
  for (const entry of selected) {
    const old = existingByKey.get(entry.key);
    if (old && !used.has(old.id)) {
      assignedIds.set(entry.key, old.id);
      used.add(old.id);
    }
  }
  const exactAlarm = selected.length ? await exactAlarmSetting() : undefined;
  const desired = selected.map(entry => {
    let id = assignedIds.get(entry.key);
    if (id === undefined) {
      id = entry.notification.id;
      while (used.has(id)) id = id === maxNotificationId ? 1 : id + 1;
      used.add(id);
    }
    const at = entry.notification.schedule?.at;
    const extra = {
      ...entry.notification.extra, reminderKey: entry.key,
      ...(exactAlarm ? { exactAlarm } : {}),
      ...(android && at ? { reminderAt: at.getTime() } : {}),
    };
    return { ...entry, notification: { ...entry.notification, id, extra } };
  });
  const desiredById = new Map(desired.map(entry => [entry.notification.id, entry.notification]));
  const keptIds = new Set(previous.filter(item => {
    const next = desiredById.get(item.id);
    return next && sameNotification(item, next);
  }).map(item => item.id));
  const cancelled = previous.filter(({ id }) => !keptIds.has(id));
  const added = desired.filter(({ notification }) => !keptIds.has(notification.id));

  let actual = cancelled.length ? await cancelPending(cancelled) : pending;
  if (added.length) {
    const occupied = new Set(actual.map(({ id }) => id));
    const channelsNeeded = [...new Set(added.map(({ kind }) => kind))].filter(kind => kind !== 'contact');
    const channelResults = await Promise.allSettled(channelsNeeded.map(ensureReminderChannel));
    const unavailableChannels = new Set(channelsNeeded.filter((_, index) => channelResults[index].status === 'rejected'));
    const available = ios ? Math.max(0, maxIosPending - actual.length) : Infinity;
    const submissionTime = Date.now();
    const notifications = added
      .filter(({ kind, notification }) =>
        (kind === 'contact' || !unavailableChannels.has(kind)) &&
        !occupied.has(notification.id) &&
        (notification.schedule?.at?.getTime() ?? Infinity) > submissionTime)
      .slice(0, available)
      .map(({ notification }) => notification);
    if (notifications.length) {
      try {
        await LocalNotifications.schedule({ notifications });
      } catch {
        // The bridge can reject after applying some requests.
      }
      actual = await waitForPending(entries => {
        const byId = new Map(entries.map(item => [item.id, item]));
        return notifications.every(notification => {
          const item = byId.get(notification.id);
          return item && sameNotification(item, notification);
        });
      });
    }
  }
  const actualById = new Map(actual.filter(isManaged).map(item => [item.id, item]));
  for (const { kind, notification } of desired) {
    const item = actualById.get(notification.id);
    if (item && sameNotification(item, notification)) results[kind].scheduled++;
  }
  for (const [id, item] of actualById) {
    const next = desiredById.get(id);
    const kind = pendingKind(item);
    if (kind && (!next || !sameNotification(item, next))) results[kind].status = 'failed';
  }
  for (const kind of managed) {
    if (results[kind].scheduled < results[kind].selected) results[kind].status = 'failed';
  }
  return results;
}
