import { useEffect, useState } from 'react';
import { Capacitor } from '@capacitor/core';
import { getLanguage, tr } from '@/lib/language';
import { widgetAccessChanged } from '@/lib/widgetBridge';
import { getWidgetAccess, loadWidgetPages, saveWidgetPages, widgetPages, type WidgetPage } from '@/lib/widgetSettings';

const labels: Record<WidgetPage, string> = { tasks: 'کارها', lists: 'لیست‌ها', habits: 'عادت‌ها', notes: 'یادداشت‌ها' };

export function WidgetSettings() {
  if (Capacitor.getPlatform() !== 'android') return null;
  return <AndroidWidgetSettings />;
}

function AndroidWidgetSettings() {
  const [pages, setPages] = useState(loadWidgetPages);
  const [entitled, setEntitled] = useState<boolean>();
  const [saveError, setSaveError] = useState(false);

  useEffect(() => {
    let check = 0;
    const refresh = () => {
      const attempt = ++check;
      void getWidgetAccess().then(access => { if (check === attempt) setEntitled(access.enabled); });
    };
    refresh();
    const timer = window.setInterval(refresh, 60_000);
    window.addEventListener(widgetAccessChanged, refresh);
    return () => {
      check++;
      window.clearInterval(timer);
      window.removeEventListener(widgetAccessChanged, refresh);
    };
  }, []);

  function changePage(page: WidgetPage, checked: boolean) {
    if (!entitled) return;
    const next = checked ? [...pages, page] : pages.filter(current => current !== page);
    try {
      saveWidgetPages(next);
      setPages(next);
      setSaveError(false);
    } catch { setSaveError(true); }
  }

  return <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5 mb-4" dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} aria-labelledby="widget-settings-title">
    <h2 id="widget-settings-title" className="font-semibold text-slate-800 dark:text-slate-100">{tr('ویجت صفحه اصلی')}</h2>
    <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{tr('ویجت همیشه بخش امروز را نشان می‌دهد. برای دیدن بخش‌های بیشتر، ارتفاع ویجت را افزایش دهید.')}</p>
    <fieldset disabled={!entitled} aria-describedby="widget-access" className="mt-3">
      <legend className="text-sm font-semibold text-slate-800 dark:text-slate-100">{tr('بخش‌های اضافی ویجت')}</legend>
      <p id="widget-access" className="mb-2 text-sm text-slate-600 dark:text-slate-300">{tr(entitled ? 'بخش‌های دلخواه را انتخاب کنید. عنوان موارد انتخابی ممکن است روی صفحه اصلی دیده شود.' : 'افزودن بخش‌ها با نسخه کامل امکان‌پذیر است.')}</p>
      <div className="grid grid-cols-2 gap-x-3">
        {widgetPages.map(page => <label key={page} className="flex min-h-11 items-center gap-2 text-sm text-slate-800 dark:text-slate-100">
          <input type="checkbox" className="h-5 w-5 shrink-0 accent-rose-600" checked={!!entitled && pages.includes(page)} onChange={event => changePage(page, event.target.checked)} />
          <span>{tr(labels[page])}</span>
        </label>)}
      </div>
    </fieldset>
    {saveError && <p role="status" className="text-sm text-rose-700 dark:text-rose-300">{tr('ذخیره تنظیمات ویجت ممکن نشد.')}</p>}
  </section>;
}
