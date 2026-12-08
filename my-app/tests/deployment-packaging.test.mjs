import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { spawnSync } from 'node:child_process';

test('standalone packaging includes runtime/assets and excludes env, fixtures and migration tooling', () => {
  const dir = mkdtempSync(join(tmpdir(), 'standalone-package-'));
  const script = resolve('scripts/package-standalone.mjs');
  const put = path => { mkdirSync(join(dir, path, '..'), { recursive: true }); writeFileSync(join(dir, path), 'fixture'); };
  try {
    for (const path of ['server.js', '.env', '.env.production', 'tests/account.test.js', 'migrations/app/a.ts', 'node_modules/argon2/prebuilds/linux-x64/argon2.glibc.node']) put(`.next/standalone/${path}`);
    put('public/image.svg'); put('public/products/source/editable.svg'); put('.next/static/media/font.woff2');
    const result = spawnSync(process.execPath, [script], { cwd: dir, encoding: 'utf8' });
    assert.equal(result.status, 0, result.stderr);
    for (const path of ['server.js', 'public/image.svg', '.next/static/media/font.woff2', '.next/cache']) assert(existsSync(join(dir, 'build/standalone', path)));
    for (const path of ['.env', '.env.production', 'tests', 'migrations']) assert(!existsSync(join(dir, 'build/standalone', path)));
    assert(!existsSync(join(dir, 'build/standalone/public/products/source')));
    assert.notEqual(spawnSync(process.execPath, [script], { cwd: dir }).status, 0, 'Reject stale destinations');
    writeFileSync(join(dir, '.env'), 'SECRET=packaging-private-fixture');
    writeFileSync(join(dir, 'build/standalone/server.js'), 'packaging-private-fixture');
    const leaked = spawnSync(process.execPath, [script, '--check'], { cwd: dir, encoding: 'utf8' });
    assert.notEqual(leaked.status, 0, 'Reject embedded environment values');
    assert(!leaked.stderr.includes('packaging-private-fixture'), 'Do not disclose matched secret');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
