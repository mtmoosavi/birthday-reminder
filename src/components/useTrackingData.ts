import { useEffect, useState } from 'react';
import { dataChanged } from '@/lib/backupStorage';
import { localDay } from '@/lib/trackingDates';

export function useTrackingData<T>(load: () => T): T {
  const [value, setValue] = useState(load);
  useEffect(() => {
    const refresh = () => setValue(load());
    window.addEventListener(dataChanged, refresh);
    window.addEventListener('storage', refresh);
    refresh();
    return () => {
      window.removeEventListener(dataChanged, refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [load]);
  return value;
}

export function useLocalTrackingDay(): string {
  const [today, setToday] = useState(localDay);
  useEffect(() => {
    const update = () => setToday(localDay());
    const timer = window.setInterval(update, 30_000);
    document.addEventListener('visibilitychange', update);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, []);
  return today;
}
