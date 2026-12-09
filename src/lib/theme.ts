import { readData, writeData } from '@/lib/backupStorage';

export const themes = [
  { id: 'light', name: 'روشن کلاسیک', mode: 'light', colors: ['#fff7f5', '#be123c', '#c2410c'] },
  { id: 'dark', name: 'تیره کلاسیک', mode: 'dark', colors: ['#0b1220', '#fb7185', '#fb923c'] },
  { id: 'garden', name: 'باغ', mode: 'light', colors: ['#f0fdfa', '#0f766e', '#047857'] },
  { id: 'twilight', name: 'گرگ‌ومیش', mode: 'dark', colors: ['#0b1220', '#a5b4fc', '#c4b5fd'] },
  { id: 'kashikari', name: 'کاشی‌کاری', mode: 'light', colors: ['#faf6eb', '#1746a2', '#0f766e'] },
] as const;

export type ThemeId = typeof themes[number]['id'];
export type ThemeMode = 'light' | 'dark';
const KEY = 'birthday-reminder-theme';

export function isThemeId(value: unknown): value is ThemeId {
  return themes.some(theme => theme.id === value);
}

export function themeMode(id: ThemeId): ThemeMode {
  return themes.find(theme => theme.id === id)!.mode;
}

export function loadTheme(): ThemeId {
  try {
    const stored = readData(KEY);
    if (isThemeId(stored)) return stored;
  } catch { /* Use the system preference if storage is unavailable. */ }
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

export function saveTheme(id: ThemeId) {
  try { writeData(KEY, id); } catch { /* Keep the selection for this session. */ }
}

export function applyTheme(id: ThemeId) {
  const root = document.documentElement;
  const mode = themeMode(id);
  root.dataset.theme = id;
  root.classList.toggle('dark', mode === 'dark');
  root.style.colorScheme = mode;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', mode === 'dark' ? '#0f172a' : id === 'kashikari' ? '#1746a2' : id === 'garden' ? '#0f766e' : '#F43F5E');
}
