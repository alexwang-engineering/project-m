import { useEffect, useRef } from 'react';

/** Closes a menu on a click outside it, or on Escape. Extracted from components/Dashboard.tsx, which had this defined privately for its own dropdowns - shared here since components/search/SearchBox.tsx needs the identical behavior. */
export function useClickOutside<T extends HTMLElement>(onOutside: () => void) {
  const ref = useRef<T>(null);
  useEffect(() => {
    function handler(e: MouseEvent) {
      if (ref.current && !ref.current.contains(e.target as Node)) onOutside();
    }
    function onKey(e: KeyboardEvent) {
      if (e.key !== 'Escape') return;
      // Focus would be lost with the menu, so it goes back to what opened it.
      if (ref.current?.contains(document.activeElement))
        ref.current
          .querySelector<HTMLElement>('summary, input, button')
          ?.focus();
      onOutside();
    }
    document.addEventListener('mousedown', handler);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', handler);
      document.removeEventListener('keydown', onKey);
    };
  }, [onOutside]);
  return ref;
}
