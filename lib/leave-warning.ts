import { useEffect } from 'react';

/** Asks before the tab is closed or reloaded while there is work that would be lost. Links inside the app are not covered: the router has no hook for that. */
export function useLeaveWarning(hasUnsavedWork: boolean): void {
  useEffect(() => {
    if (!hasUnsavedWork) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasUnsavedWork]);
}
