'use client';

import { useEffect, useSyncExternalStore } from 'react';
import { SHOPPING_PLAN_KEY, planInputKey, planItemsKey, readConfirmedPlan, type PlanContext, type ShoppingPlan } from '../../src/shopping-plan';
import { SHOPPING_LIST_KEY, parseShoppingList } from '../../src/shopping-list';
import { PREFERENCES_KEY, parsePreferences } from '../../src/shopping-preferences';

const empty = { serialized: null as string | null, loaded: false, canSave: true };
let snapshot = empty;
const listeners = new Set<() => void>();
const notify = () => listeners.forEach(listener => listener());
function read() {
  try { snapshot = { serialized: localStorage.getItem(SHOPPING_PLAN_KEY), loaded: true, canSave: true }; }
  catch { snapshot = { ...snapshot, loaded: true, canSave: false }; }
}
function getSnapshot() { if (!snapshot.loaded) read(); return snapshot; }
function subscribe(listener: () => void) {
  listeners.add(listener);
  const sync = (event: StorageEvent) => {
    if (event.key === SHOPPING_PLAN_KEY || event.key === null) { read(); notify(); }
    // Clear, rather than resurrect, a saved plan when another tab edits comparison inputs.
    else if (event.key === SHOPPING_LIST_KEY && planItemsKey(parseShoppingList(event.oldValue)) !== planItemsKey(parseShoppingList(event.newValue))) invalidateShoppingPlan();
    else if (event.key === PREFERENCES_KEY && JSON.stringify(parsePreferences(event.oldValue)) !== JSON.stringify(parsePreferences(event.newValue))) invalidateShoppingPlan();
  };
  window.addEventListener('storage', sync);
  return () => { listeners.delete(listener); window.removeEventListener('storage', sync); };
}
export function invalidateShoppingPlan() {
  let canSave = true;
  try { localStorage.removeItem(SHOPPING_PLAN_KEY); } catch { canSave = false; }
  snapshot = { serialized: null, loaded: true, canSave }; notify();
}
function save(plan: ShoppingPlan) {
  const serialized = JSON.stringify(plan);
  let canSave = true;
  try { localStorage.setItem(SHOPPING_PLAN_KEY, serialized); } catch { canSave = false; }
  snapshot = { serialized, loaded: true, canSave }; notify();
}
export function useShoppingPlan(context: PlanContext | null) {
  const state = useSyncExternalStore(subscribe, getSnapshot, () => empty);
  const confirmed = context ? readConfirmedPlan(state.serialized, context) : null;
  const key = context ? planInputKey(context) : null;
  const invalid = Boolean(key && state.serialized && !confirmed);
  useEffect(() => {
    if (invalid) invalidateShoppingPlan();
  }, [invalid, key, state.serialized]);
  return { confirmed, canSave: state.canSave, loaded: state.loaded, save };
}
