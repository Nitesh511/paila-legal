import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

import { dayKey } from './time';

/** Today's 'YYYY-MM-DD' that also changes after midnight (checked every minute and when the app comes back). */
export function useToday() {
  const [today, setToday] = useState(() => dayKey());
  useEffect(() => {
    const check = () => setToday((prev) => (dayKey() === prev ? prev : dayKey()));
    const timer = setInterval(check, 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && check());
    return () => {
      clearInterval(timer);
      sub.remove();
    };
  }, []);
  return today;
}
