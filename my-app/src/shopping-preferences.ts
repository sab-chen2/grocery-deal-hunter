export const PREFERENCES_KEY = 'grocery-deal-hunter:preferences:v1';
export const defaultPreferences = { zip: '11201', radius: 5, coupons: false };

export function resolveZip(urlZip: unknown, savedZip: unknown = defaultPreferences.zip) {
  if (typeof urlZip === 'string' && /^\d{5}$/.test(urlZip)) return urlZip;
  return typeof savedZip === 'string' && /^\d{5}$/.test(savedZip) ? savedZip : defaultPreferences.zip;
}

export function validateLocation(zip: string, radius: number) {
  if (!/^\d{5}$/.test(zip)) throw new Error('Enter a five-digit ZIP code.');
  if (![1, 5, 10].includes(radius)) throw new Error('Choose a radius of 1, 5, or 10 miles.');
  return { zip, radius };
}

export function parsePreferences(value: string | null) {
  try {
    const parsed = JSON.parse(value || '{}');
    return {
      zip: typeof parsed?.zip === 'string' && /^\d{5}$/.test(parsed.zip) ? parsed.zip : defaultPreferences.zip,
      radius: [1, 5, 10].includes(parsed?.radius) ? parsed.radius as number : defaultPreferences.radius,
      coupons: parsed?.coupons === true,
    };
  } catch { return defaultPreferences; }
}
