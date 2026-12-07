import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import { getClientIdentifier } from './client-identifier';

afterEach(() => vi.unstubAllEnvs());
const request = (ip?: string) => new NextRequest('https://example.invalid', {
  headers: ip ? { 'x-real-ip': ip, 'x-forwarded-for': '203.0.113.200' } : {},
});
describe('production client identification', () => {
  it('ignores spoofable headers by default and shares a restrictive bucket', () => {
    vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('TRUSTED_CLIENT_IP_HEADER', '');
    expect(getClientIdentifier(request('192.0.2.1'))).toBe('production:shared');
    expect(getClientIdentifier(request('192.0.2.2'))).toBe('production:shared');
  });
  it('uses one IP only when trusted ingress is explicitly configured', () => {
    vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('TRUSTED_CLIENT_IP_HEADER', 'x-real-ip');
    expect(getClientIdentifier(request('192.0.2.1'))).toBe('ip:192.0.2.1');
    expect(getClientIdentifier(request('2001:0db8:0:0:0:0:0:1'))).toBe('ip:[2001:db8::1]');
  });
  it.each([undefined, 'not-an-ip', '192.0.2.1, 192.0.2.2', '192.0.2.1:3000'])('fails into the shared bucket for %s', ip => {
    vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('TRUSTED_CLIENT_IP_HEADER', 'x-real-ip');
    expect(getClientIdentifier(request(ip))).toBe('production:shared');
  });
  it('does not trust a configured forwarded chain', () => {
    vi.stubEnv('NODE_ENV', 'production'); vi.stubEnv('TRUSTED_CLIENT_IP_HEADER', 'x-forwarded-for');
    expect(getClientIdentifier(request('192.0.2.1'))).toBe('production:shared');
  });
  it('preserves the development bucket', () => {
    vi.stubEnv('NODE_ENV', 'development');
    expect(getClientIdentifier(request())).toBe('development:local');
  });
});
