import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Cloud, CloudDrizzle, CloudFog, CloudLightning, CloudMoon, CloudRain, CloudSnow, CloudSun, Moon, Plus, Sun } from 'lucide-react';
import { digits, tr } from '@/lib/language';
import { chooseWeatherCity, fetchCurrentWeather, saveCurrentWeather, useWeatherPreferences, weatherCondition, weatherMaxAgeMs, weatherRefreshMs, type WeatherCity } from '@/lib/weather';
import { WeatherCityPicker } from './WeatherCityPicker';
import { claimWeatherRequest } from '@/lib/weatherThrottle';

const conditions = {
  clear: [Sun, 'صاف'], partlyCloudy: [CloudSun, 'نیمه‌ابری'], cloudy: [Cloud, 'ابری'], fog: [CloudFog, 'مه‌آلود'],
  drizzle: [CloudDrizzle, 'نم‌نم باران'], rain: [CloudRain, 'بارانی'], snow: [CloudSnow, 'برفی'],
  thunderstorm: [CloudLightning, 'رعدوبرق'], unknown: [Cloud, 'وضعیت نامشخص'],
} as const;

export function TodayWeather({ active, now, enabled, children }: { active: boolean; now: Date; enabled: boolean; children: (weather: ReactNode) => ReactNode }) {
  const { saved, showOnToday } = useWeatherPreferences();
  const city = saved?.city;
  const [editing, setEditing] = useState(false);
  const [weatherStatus, setWeatherStatus] = useState<'idle' | 'loading' | 'error' | 'waiting'>('idle');
  const cityButton = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!active || !showOnToday || !enabled) setEditing(false);
  }, [active, showOnToday, enabled]);

  useEffect(() => {
    if (!enabled || !active || !showOnToday || !city) return;
    let request: AbortController | undefined;
    const update = async () => {
      if (request || document.hidden || !navigator.onLine) return;
      if (!claimWeatherRequest()) { setWeatherStatus('waiting'); return; }
      const controller = request = new AbortController();
      setWeatherStatus('loading');
      try {
        const current = await fetchCurrentWeather(city, controller.signal);
        if (controller.signal.aborted) return;
        saveCurrentWeather(city, current);
        setWeatherStatus('idle');
      } catch {
        if (!controller.signal.aborted) setWeatherStatus('error');
      } finally {
        request = undefined;
      }
    };
    void update();
    const timer = window.setInterval(update, 60_000);
    document.addEventListener('visibilitychange', update);
    window.addEventListener('online', update);
    return () => {
      request?.abort();
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
      window.removeEventListener('online', update);
    };
  }, [active, showOnToday, city, enabled]);

  function chooseCity(nextCity: WeatherCity | null) {
    chooseWeatherCity(nextCity);
    setEditing(false);
    cityButton.current?.focus();
  }

  if (!enabled || !showOnToday) return <>{children(null)}</>;

  const current = saved?.current && now.getTime() - saved.current.time < weatherMaxAgeMs ? saved.current : undefined;
  const stale = current && (weatherStatus === 'error' || now.getTime() - current.time > weatherRefreshMs * 2);
  const condition = current ? weatherCondition(current.code) : 'unknown';
  const [DayIcon, description] = conditions[condition];
  const Icon = current ? !current.isDay && condition === 'clear' ? Moon : !current.isDay && condition === 'partlyCloudy' ? CloudMoon : DayIcon : CloudSun;

  return <>
    {children(<section className="today-dial-weather" aria-label={tr('آب‌وهوا')}>
      <button ref={cityButton} type="button" className="today-dial-weather-button" aria-expanded={editing} aria-controls="today-weather-city" aria-label={tr(city ? 'تغییر شهر' : 'انتخاب شهر')} title={tr(city ? 'تغییر شهر' : 'انتخاب شهر')} onClick={() => setEditing(value => !value)}>
        <span className="today-dial-weather-icon" aria-hidden="true"><Icon size={36} />{!city && <Plus size={18} />}</span>
        {city ? <><bdi className="today-dial-city">{city.name}</bdi>{current && <strong dir="ltr">{digits(Math.round(current.temperature))}°C</strong>}</> : <span>{tr('انتخاب شهر')}</span>}
      </button>
      {city && <p role="status">{current ? <>{tr(description)}{stale && <> · {tr('آخرین وضعیت ذخیره‌شده')}</>}</> : tr(weatherStatus === 'error' ? 'آب‌وهوا در دسترس نیست.' : weatherStatus === 'waiting' ? 'آب‌وهوا در نوبت به‌روزرسانی بعدی دریافت می‌شود.' : 'در حال دریافت آب‌وهوا…')}</p>}
    </section>)}
    <div id="today-weather-city" className="today-weather" hidden={!editing}>{active && editing && <WeatherCityPicker city={city} onChoose={chooseCity} />}</div>
    {(city || editing) && <p className="today-weather-credit">{tr('داده‌های آب‌وهوا:')} <a href="https://www.weatherapi.com/" target="_blank" rel="noreferrer" dir="ltr">WeatherAPI.com</a></p>}
  </>;
}
