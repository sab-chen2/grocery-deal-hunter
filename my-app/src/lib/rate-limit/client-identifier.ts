import "server-only";

import type { NextRequest } from "next/server";
import { isIP } from 'node:net';

export function getClientIdentifier(
  request: NextRequest,
): string {
  if (process.env.NODE_ENV !== "production") {
    return "development:local";
  }

  // Enable only behind an ingress that overwrites this header and blocks direct access.
  if (process.env.TRUSTED_CLIENT_IP_HEADER === 'x-real-ip') {
    const ip = request.headers.get('x-real-ip')?.trim() ?? '';
    const family = isIP(ip);
    if (family) return `ip:${family === 6 ? new URL(`http://[${ip}]`).hostname : ip}`;
  }
  // Safe restrictive fallback: untrusted/missing headers cannot create fresh buckets.
  return 'production:shared';
}
