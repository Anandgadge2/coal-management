'use client';

import { useEffect, useState } from 'react';

/**
 * Debounces a rapidly changing value (e.g. search/filter input) so expensive
 * filtering or network requests run only after the user pauses typing.
 */
export function useDebouncedValue<T>(value: T, delayMs = 250): T {
  const [debounced, setDebounced] = useState(value);

  useEffect(() => {
    const timer = window.setTimeout(() => setDebounced(value), delayMs);
    return () => window.clearTimeout(timer);
  }, [value, delayMs]);

  return debounced;
}
