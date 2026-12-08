import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rememberRecovery, readRecovery, clearRecovery } from '../src/password-recovery-state.ts';

test('recovery storage retains only email/cooldown and preserves verification/guest state', () => {
  const previous = globalThis.window;
  const values = new Map([['guest-shopping', 'preserved']]);
  globalThis.window = { sessionStorage: { setItem: (k, v) => values.set(k, v), getItem: k => values.get(k), removeItem: k => values.delete(k) } };
  try {
    rememberRecovery(' USER@example.invalid ', 60); assert.equal(readRecovery().email, 'user@example.invalid');
    const stored = JSON.parse([...values].find(([key]) => key !== 'guest-shopping')[1]);
    assert.deepEqual(Object.keys(stored).sort(), ['email', 'resendAt']);
    clearRecovery(); assert.deepEqual([...values], [['guest-shopping', 'preserved']]);
  } finally { globalThis.window = previous; }
});
test('blocked storage uses memory; invalid input is rejected and cooldown is capped', () => {
  const previous = globalThis.window;
  globalThis.window = { sessionStorage: { setItem() { throw new Error('blocked'); }, getItem() { throw new Error('blocked'); }, removeItem() { throw new Error('blocked'); } } };
  try {
    assert.equal(rememberRecovery('bad', 60), null);
    const before = Date.now(); rememberRecovery('fixture@example.invalid', 99999);
    const pending = readRecovery(); assert.equal(pending.email, 'fixture@example.invalid');
    assert.ok(pending.resendAt <= Date.now() + 3600_000); assert.ok(pending.resendAt >= before + 3600_000);
    clearRecovery(); assert.equal(readRecovery(), null);
  } finally { globalThis.window = previous; }
});
