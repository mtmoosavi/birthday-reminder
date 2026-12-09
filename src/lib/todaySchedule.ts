const minutesPerDay = 24 * 60;
const timePattern = /^([01]\d|2[0-3]):[0-5]\d$/;

export function clockHourProximity(hour: number, minute: number) {
  const difference = Math.abs(hour * 60 - minute);
  return Math.max(0, 1 - Math.min(difference, minutesPerDay - difference) / 120);
}

export function buildTodaySchedule<T extends { time?: string; completed?: boolean }>(rows: T[], currentMinute: number) {
  const timed = rows.flatMap(row => {
    if (!row.time || !timePattern.test(row.time) || row.completed) return [];
    const [hour, minute] = row.time.split(':').map(Number);
    return [{ ...row, time: row.time, minute: hour * 60 + minute }];
  }).sort((first, second) => first.minute - second.minute);

  const next = timed.find(row => row.minute >= currentMinute);
  return { timed, next: next ? timed.filter(row => row.minute === next.minute) : [] };
}

export function groupClockMarkers<T extends { minute: number }>(timed: T[], minimumGap: number) {
  const groups: T[][] = [];
  for (const row of timed) {
    const last = groups[groups.length - 1];
    if (last && row.minute - last[last.length - 1].minute < minimumGap) last.push(row);
    else groups.push([row]);
  }
  const first = groups[0];
  const last = groups[groups.length - 1];
  if (last && last !== first && first[0].minute + minutesPerDay - last[last.length - 1].minute < minimumGap) {
    first.unshift(...groups.pop()!);
  }
  return groups.map(rows => ({ minute: rows[0].minute, count: rows.length }));
}
