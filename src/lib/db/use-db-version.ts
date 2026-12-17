import { addDatabaseChangeListener } from 'expo-sqlite';
import { useEffect, useState } from 'react';

/**
 * A number that goes up whenever any row in the local database changes.
 * Read data during render and include this in the component, so it re-renders after writes:
 *   'use no memo'; // first line of the component, or the React Compiler caches the reads forever
 *   useDbVersion(); const summary = getDaySummary(today);
 */
export function useDbVersion(tables?: string[]) {
  const [version, setVersion] = useState(0);
  useEffect(() => {
    const sub = addDatabaseChangeListener((e) => {
      if (!tables || tables.includes(e.tableName)) setVersion((v) => v + 1);
    });
    return () => sub.remove();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tables?.join(',')]);
  return version;
}
