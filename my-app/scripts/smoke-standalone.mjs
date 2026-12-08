import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { readdirSync, writeFileSync, unlinkSync, cpSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';

// This launches production code: require the CI-owned disposable DB, never local env files.
assert(process.env.CI === 'true', 'Standalone runtime smoke runs only in disposable CI');
const db = new URL(process.env.DATABASE_URL ?? '');
assert(['localhost', '127.0.0.1'].includes(db.hostname) && db.pathname === '/grocery_deal_hunter_test', 'Disposable CI database required');
// Relocate outside the checkout so missing dependencies cannot resolve from its node_modules.
const cwd = mkdtempSync(resolve(tmpdir(), 'grocery-standalone-'));
cpSync(resolve('build/standalone'), cwd, { recursive: true });
const require = createRequire(`${cwd}/package.json`);
for (const dependency of ['argon2', 'next']) assert(require.resolve(dependency).startsWith(cwd));
const argon2 = require('argon2');
const password = 'standalone-fixture-only';
const hash = await argon2.hash(password, { type: argon2.argon2id, memoryCost: 19456, timeCost: 2, parallelism: 1 });
assert(await argon2.verify(hash, password));
assert(!(await argon2.verify(hash, `${password}!`)));
writeFileSync(`${cwd}/.next/cache/smoke`, 'writable');
unlinkSync(`${cwd}/.next/cache/smoke`);
const port = '3197';
const child = spawn(process.execPath, ['server.js'], { cwd, stdio: 'ignore', env: {
  ...process.env, NODE_ENV: 'production', HOSTNAME: '0.0.0.0', PORT: port,
  APP_ORIGIN: 'https://staging.example.invalid', AZURE_COMMUNICATION_CONNECTION_STRING: '',
  AZURE_EMAIL_SENDER: '', geoapify_api: '',
} });
const base = `http://127.0.0.1:${port}`;
async function check(path, status, options) {
  const response = await fetch(base + path, { ...options, signal: AbortSignal.timeout(15000) });
  assert.equal(response.status, status, `Unexpected status: ${path}`);
  return response;
}
try {
  let ready = false;
  for (let i = 0; i < 60; i++) {
    if (child.exitCode !== null) throw new Error('Standalone server exited');
    try { await fetch(`${base}/login`); ready = true; break; } catch { await new Promise(r => setTimeout(r, 500)); }
  }
  assert(ready, 'Standalone server did not start');
  assert.equal((await (await check('/api/health', 200)).json()).db, 'ok'); // Actual Prisma query.
  await check('/api/auth/me', 401, { headers: { Cookie: 'session=standalone-invalid-session' } });
  await check('/api/auth/login', 403, { method: 'POST', headers: { Origin: base } });
  const logout = await check('/api/auth/logout', 200, { method: 'POST', headers: { Origin: 'https://staging.example.invalid' } });
  assert.match(logout.headers.get('set-cookie') ?? '', /Secure/i);
  assert.match(logout.headers.get('set-cookie') ?? '', /HttpOnly/i);
  await check('/api/pricing?zip=bad&radius=5', 400);
  await check('/api/pricing?zip=11201&radius=5', 503); // No live grocery provider or fake prices.
  const page = await (await check('/login', 200)).text();
  const scripts = [...page.matchAll(/(?:src|href)="([^" ]*\/_next\/static\/[^" ]+)"/g)].map(m => m[1].replaceAll('&amp;', '&'));
  assert(scripts.length > 0, 'Static JS/CSS links missing');
  for (const path of new Set(scripts)) await check(path, 200);
  const media = readdirSync(`${cwd}/.next/static/media`).filter(f => /\.woff2?$/.test(f));
  assert(media.length > 0, 'Built fonts missing');
  await check(`/_next/static/media/${media[0]}`, 200);
  await check('/products/yogurt.webp', 200);
  const image = await check('/_next/image?url=%2Fproducts%2Fyogurt.webp&w=640&q=75', 200);
  assert(image.headers.get('content-type')?.startsWith('image/'));
  const reset = await check('/reset-password', 200);
  assert.equal(reset.headers.get('referrer-policy'), 'no-referrer');
  console.log('Standalone smoke PASS: production startup/PORT, Argon2, Prisma health/session read, auth Origin, pricing fail-closed, JS/CSS/fonts/images and writable cache.');
} finally {
  if (child.exitCode === null) {
    const exited = new Promise(resolve => child.once('exit', resolve));
    child.kill('SIGTERM');
    await exited;
  }
  rmSync(cwd, { recursive: true, force: true });
}
