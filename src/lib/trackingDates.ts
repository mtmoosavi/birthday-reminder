export function localDay(date = new Date()): string {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

export function parseLocalDay(key: unknown): Date | null {
  if (typeof key !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(key)) return null;
  const [year, month, day] = key.split('-').map(Number);
  const date = new Date(year, month - 1, day, 12);
  return localDay(date) === key ? date : null;
}

export function shiftLocalDay(key: string, offset: number): string {
  const date = parseLocalDay(key);
  if (!date) return '';
  date.setDate(date.getDate() + offset);
  return localDay(date);
}
