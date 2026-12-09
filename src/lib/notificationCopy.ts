import type { Language } from './language';

export function birthdayNotificationCopy({ name, note }: { name: string; note?: string }, offset: number, language: Language) {
  const displayName = `\u2068${name}\u2069`;
  if (language === 'en') return {
    title: offset === 0 ? `🎉 It's ${displayName}’s birthday!` : `🎂 ${displayName}’s birthday is coming up`,
    body: note?.trim() || (offset === 0 ? 'Wish them a happy birthday!' : offset === 1 ? 'Their birthday is tomorrow.' : `Their birthday is in ${offset} days.`),
  };
  return {
    title: offset === 0 ? `🎉 امروز تولد ${displayName} است!` : `🎂 تولد ${displayName} نزدیک است`,
    body: note?.trim() || (offset === 0 ? `امروز تولد ${displayName} است؛ تبریک بگو!` : offset === 1 ? `فردا تولد ${displayName} است.` : `${String(offset).replace(/\d/g, digit => '۰۱۲۳۴۵۶۷۸۹'[Number(digit)])} روز تا تولد ${displayName} باقی مانده.`),
  };
}
