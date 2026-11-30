export const PREFERENCES_KEY = 'grocery-deal-hunter:preferences:v1';
export const defaultPreferences = { zip: '11201', coupons: false };

export function parsePreferences(value: string | null) {
  try {
    const parsed = JSON.parse(value || '{}');
    return {
      zip: typeof parsed?.zip === 'string' && /^\d{5}$/.test(parsed.zip) ? parsed.zip : defaultPreferences.zip,
      coupons: parsed?.coupons === true,
    };
  } catch { return defaultPreferences; }
}
