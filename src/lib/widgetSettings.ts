import { loadAccessGrants } from './access';
import { widget } from './widgetBridge';

export const widgetPagesChanged = 'birthday-reminder-widget-pages-changed';
export const widgetPages = ['tasks', 'lists', 'habits', 'notes'] as const;
export type WidgetPage = typeof widgetPages[number];
const key = 'birthday-reminder-widget-pages';

export function loadWidgetPages(): WidgetPage[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(key) || '[]');
    return Array.isArray(saved) ? widgetPages.filter(page => saved.includes(page)) : [];
  } catch { return []; }
}

export function saveWidgetPages(pages: WidgetPage[]) {
  localStorage.setItem(key, JSON.stringify(pages));
  window.dispatchEvent(new Event(widgetPagesChanged));
}

export async function getWidgetAccess() {
  const [store, grants] = await Promise.all([
    widget.getStoreAccess().catch(() => ({ fullVersion: false })),
    loadAccessGrants(),
  ]);
  const codeUntil = grants.reduce((latest, grant) => grant.scope === 'full_version'
    ? Math.max(latest, grant.expires ?? Number.MAX_SAFE_INTEGER) : latest, 0);
  return { enabled: store.fullVersion || codeUntil > Date.now(), codeUntil };
}
