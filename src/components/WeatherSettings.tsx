import { useId, useRef, useState } from 'react';
import { CloudSun, MapPin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { getLanguage, tr } from '@/lib/language';
import { chooseWeatherCity, setShowWeatherOnToday, useWeatherPreferences, type WeatherCity } from '@/lib/weather';
import { WeatherCityPicker } from './WeatherCityPicker';

export function WeatherSettings() {
  const { saved, showOnToday } = useWeatherPreferences();
  const city = saved?.city;
  const [editing, setEditing] = useState(false);
  const editorId = useId();
  const cityButton = useRef<HTMLButtonElement>(null);

  function chooseCity(nextCity: WeatherCity | null) {
    chooseWeatherCity(nextCity);
    setEditing(false);
    cityButton.current?.focus();
  }

  return <section className="rounded-3xl bg-white/95 dark:bg-slate-900/95 backdrop-blur shadow-sm p-5 mb-4" dir={getLanguage() === 'fa' ? 'rtl' : 'ltr'} aria-labelledby="weather-settings-title">
    <h2 id="weather-settings-title" className="flex items-center gap-2 font-semibold text-slate-800 dark:text-slate-100">
      <CloudSun size={18} className="text-blue-700 dark:text-sky-300" aria-hidden="true" />{tr('آب‌وهوا')}
    </h2>
    <label className="mt-2 flex min-h-11 items-center justify-between gap-3 text-sm text-slate-700 dark:text-slate-200">
      {tr('نمایش آب‌وهوا در صفحه امروز')}
      <input type="checkbox" role="switch" checked={showOnToday} onChange={event => setShowWeatherOnToday(event.target.checked)} className="h-5 w-5 shrink-0 accent-blue-700 dark:accent-sky-300" />
    </label>
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-200 pt-3 dark:border-slate-700">
      <p className="flex min-w-0 items-center gap-2 text-sm text-slate-600 dark:text-slate-300">
        <MapPin size={16} className="shrink-0" aria-hidden="true" />
        {city ? <bdi className="break-all">{city.name}</bdi> : tr('شهری انتخاب نشده است.')}
      </p>
      <Button ref={cityButton} data-app-back={editing ? true : undefined} type="button" variant="outline" aria-expanded={editing} aria-controls={editorId} onClick={() => { if (editing) cityButton.current?.focus(); setEditing(value => !value); }}>
        {tr(city ? 'تغییر شهر' : 'انتخاب شهر')}
      </Button>
    </div>
    <div id={editorId} hidden={!editing} className="mt-3">
      {editing && <WeatherCityPicker city={city} onChoose={chooseCity} />}
    </div>
  </section>;
}
