import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clearPendingVerification, normalizeVerificationEmail, readPendingVerification, rememberVerificationEmail } from '../src/verification-state.ts';

function browser(run, unavailable = false) {
  const original = globalThis.window;
  const entries = new Map([['shopping-list-fixture', 'keep']]);
  globalThis.window = { sessionStorage: {
    getItem(key) { if (unavailable) throw new Error('storage disabled'); return entries.get(key) ?? null; },
    setItem(key, value) { if (unavailable) throw new Error('storage disabled'); entries.set(key, value); },
    removeItem(key) { if (unavailable) throw new Error('storage disabled'); entries.delete(key); },
  } };
  try { clearPendingVerification(); run(entries); }
  finally { clearPendingVerification(); if (original === undefined) delete globalThis.window; else globalThis.window = original; }
}

test('verification context stores only normalized email and bounded cooldown, preserving guest data', () => browser(entries => {
  const remembered = rememberVerificationEmail('  PERSON@EXAMPLE.INVALID  ', 60);
  assert.equal(remembered.email, 'person@example.invalid');
  assert.deepEqual(readPendingVerification(), remembered);
  const serialized = JSON.parse([...entries.values()].find(value => value !== 'keep'));
  assert.deepEqual(Object.keys(serialized).sort(), ['email', 'resendAt']);
  clearPendingVerification(); assert.equal(readPendingVerification(), null);
  assert.equal(entries.get('shopping-list-fixture'), 'keep');
}));

test('blocked browser storage retains context in memory for client navigation', () => browser(() => {
  rememberVerificationEmail('person@example.invalid');
  assert.equal(readPendingVerification().email, 'person@example.invalid');
  clearPendingVerification(); assert.equal(readPendingVerification(), null);
}, true));

test('corrupt email/cooldown storage is rejected and invalid addresses are never remembered', () => browser(entries => {
  assert.equal(normalizeVerificationEmail('invalid'), null);
  assert.equal(rememberVerificationEmail('invalid'), null);
  const key = 'grocery-deal-hunter:pending-verification:v1';
  for (const value of ['bad-json', '{"email":"invalid","resendAt":0}', '{"email":"a@example.invalid","resendAt":"bad"}',
    JSON.stringify({ email: 'a@example.invalid', resendAt: Date.now() + 999999999 })]) {
    entries.set(key, value); assert.equal(readPendingVerification(), null);
  }
}));
