import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { getLanguage, tr } from '@/lib/language';
import { searchWeatherCities, type WeatherCity } from '@/lib/weather';

export function WeatherCityPicker({ city, onChoose }: { city?: WeatherCity; onChoose: (city: WeatherCity | null) => void }) {
  const queryId = useId();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<WeatherCity[]>([]);
  const [status, setStatus] = useState<'idle' | 'loading' | 'done' | 'error'>('idle');
  const request = useRef<AbortController>();
  const searchField = useRef<HTMLInputElement>(null);

  useEffect(() => {
    searchField.current?.focus();
    return () => request.current?.abort();
  }, []);

  async function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (query.trim().length < 2 || status === 'loading') return;
    request.current?.abort();
    const controller = request.current = new AbortController();
    setResults([]);
    setStatus('loading');
    try {
      const cities = await searchWeatherCities(query, getLanguage(), controller.signal);
      if (controller.signal.aborted) return;
      setResults(cities);
      setStatus('done');
    } catch {
      if (!controller.signal.aborted) setStatus('error');
    }
  }

  return <div className="today-weather-editor" data-no-swipe>
    <form onSubmit={search}>
      <label className="sr-only" htmlFor={queryId}>{tr('نام شهر')}</label>
      <input ref={searchField} id={queryId} type="search" dir="auto" autoComplete="off" maxLength={80} value={query} placeholder={tr('نام شهر')} onChange={event => {
        request.current?.abort();
        setQuery(event.target.value);
        setResults([]);
        setStatus('idle');
      }} />
      <button type="submit" className="today-weather-action" disabled={query.trim().length < 2 || status === 'loading'}>{tr('جست‌وجو')}</button>
    </form>
    <p role="status">{status === 'loading' ? tr('در حال جست‌وجوی شهرها…') : status === 'error' ? tr('جست‌وجو انجام نشد. دوباره تلاش کنید.') : status === 'done' && !results.length ? tr('شهری پیدا نشد.') : ''}</p>
    {!!results.length && <ul>{results.map(result => <li key={result.id}><button type="button" onClick={() => onChoose(result)}><bdi>{result.name}</bdi>{result.region && <small><bdi>{result.region}</bdi></small>}</button></li>)}</ul>}
    {city && <button type="button" className="today-weather-action" onClick={() => onChoose(null)}>{tr('حذف شهر')}</button>}
  </div>;
}
