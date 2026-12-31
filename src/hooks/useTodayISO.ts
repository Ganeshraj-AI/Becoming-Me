import { useEffect, useState } from 'react';
import { getTodayISO } from '../utils/format';

/**
 * Returns today's local YYYY-MM-DD string and automatically rolls over
 * at local midnight or when the tab regains visibility.
 */
export function useTodayISO(): string {
  const [today, setToday] = useState<string>(() => getTodayISO());

  useEffect(() => {
    let timerId: number | undefined;

    const scheduleNextMidnight = () => {
      const now = new Date();
      const nextMidnight = new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() + 1,
        0,
        0,
        2
      );
      const ms = Math.max(1000, nextMidnight.getTime() - now.getTime());
      timerId = window.setTimeout(() => {
        setToday(getTodayISO());
        scheduleNextMidnight();
      }, ms);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        const current = getTodayISO();
        setToday((prev) => (prev === current ? prev : current));
      }
    };

    scheduleNextMidnight();
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      if (timerId !== undefined) window.clearTimeout(timerId);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  return today;
}
