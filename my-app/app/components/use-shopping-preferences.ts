'use client';

import { useCallback, useSyncExternalStore } from 'react';
import { defaultPreferences, parsePreferences, PREFERENCES_KEY } from '@/src/shopping-preferences';
import { invalidateShoppingPlan } from './use-shopping-plan';

let snapshot = { ...defaultPreferences, loaded: false, canSave: true };
const listeners = new Set<() => void>();
const serverSnapshot = snapshot;
function read() {
  try { snapshot = { ...parsePreferences(localStorage.getItem(PREFERENCES_KEY)), loaded: true, canSave: true }; }
  catch { snapshot = { ...snapshot, loaded: true, canSave: false }; }
}
function getSnapshot() { if (!snapshot.loaded) read(); return snapshot; }
function subscribe(listener: () => void) {
  listeners.add(listener);
  const sync = (event: StorageEvent) => {
    if (event.key === PREFERENCES_KEY || event.key === null) { read(); listeners.forEach(fn => fn()); }
  };
  window.addEventListener('storage', sync);
  return () => { listeners.delete(listener); window.removeEventListener('storage', sync); };
}
export function useShoppingPreferences() {
  const preferences = useSyncExternalStore(subscribe, getSnapshot, () => serverSnapshot);
  const update = useCallback((change: Partial<typeof defaultPreferences>) => {
    const current = getSnapshot();
    const validated = parsePreferences(JSON.stringify({ ...current, ...change }));
    const next = { ...current, ...validated };
    if (validated.zip !== current.zip || validated.radius !== current.radius || validated.coupons !== current.coupons) invalidateShoppingPlan();
    try { localStorage.setItem(PREFERENCES_KEY, JSON.stringify(validated)); next.canSave = true; }
    catch { next.canSave = false; }
    snapshot = next;
    listeners.forEach(fn => fn());
  }, []);
  return { ...preferences, update };
}
