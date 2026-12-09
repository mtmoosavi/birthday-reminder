export const weatherRefreshMs = 6 * 60 * 60_000;

const storageKey = 'birthday-reminder-weather-last-request';
let lastRequest = 0;

export function claimWeatherRequest(now = Date.now()) {
  try {
    const stored = Number(localStorage.getItem(storageKey));
    if (Number.isFinite(stored) && stored > lastRequest) lastRequest = stored;
  } catch {}
  if (lastRequest && now < lastRequest + weatherRefreshMs) return false;
  lastRequest = now;
  try { localStorage.setItem(storageKey, String(now)); } catch {}
  return true;
}
