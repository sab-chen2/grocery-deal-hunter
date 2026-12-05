import type { ShoppingItem } from './shopping-list';
import { MAX_QUANTITY } from './shopping-list.ts';

export function comparisonIssue(items: ShoppingItem[], zip: string, pendingLocation = false) {
  if (!/^\d{5}$/.test(zip)) return 'Apply a valid five-digit ZIP code before comparing.';
  if (pendingLocation) return 'Apply or cancel your location changes before comparing.';
  if (!items.length) return 'Add your essentials to get started.';
  if (items.some(item => !Number.isInteger(item.quantity) || item.quantity < 1 || item.quantity > MAX_QUANTITY)) return 'Use whole-number quantities from 1 to 999 before comparing.';
  if (items.some(item => !Number.isSafeInteger(item.productId))) return 'Choose a product and size for each custom item.';
  return null;
}
