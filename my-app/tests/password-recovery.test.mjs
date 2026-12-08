import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadComponent, nodes, text } from './helpers/component-harness.mjs';
import { resetPasswordSchema } from '../src/lib/validation/password-reset.ts';

function setup({ hash = '', search = '', stored = null, response = async () => new Response('{}', { status: 202 }) } = {}) {
  const originalFetch = globalThis.fetch, OriginalFormData = globalThis.FormData;
  const requests = [], routes = [], remembered = [], timers = [];
  const fakeWindow = { location: { href: `https://groceries.example/reset-password${search}${hash}` },
    history: { state: { retained: true }, replaceState(state, _, path) { assert.equal(state.retained, true); fakeWindow.location.href = new URL(path, 'https://groceries.example').href; } },
    setTimeout(callback) { timers.push(callback); return timers.length; }, clearTimeout() {} };
  globalThis.fetch = async (...args) => { requests.push(args); return response(...args); };
  globalThis.FormData = class { constructor(form) { const data = new OriginalFormData(); for (const [key, value] of Object.entries(form.fields)) data.set(key, value); return data; } };
  const harness = loadComponent('../app/components/password-recovery.tsx', {
    'next/link': { default: 'link' }, 'next/navigation': { useRouter: () => ({ push: path => routes.push(path), replace: path => routes.push(path) }) },
    '@/src/verification-state': { normalizeVerificationEmail: value => value.trim().includes('@') ? value.trim().toLowerCase() : null },
    '@/src/password-recovery-state': { readRecovery: () => stored,
      rememberRecovery(email, seconds) { remembered.push({ email, seconds }); return { email, resendAt: Date.now() + seconds * 1000 }; }, clearRecovery() { remembered.push('cleared'); } },
    '@/src/lib/validation/password-reset': { resetPasswordSchema },
  }, '', { window: fakeWindow });
  const render = (reset = false, inbox = false) => harness.render(reset ? harness.exports.ResetPasswordForm : harness.exports.RecoveryRequest, { inbox });
  return { harness, render, requests, routes, remembered, fakeWindow, timers,
    dispose() { harness.dispose(); globalThis.fetch = originalFetch; globalThis.FormData = OriginalFormData; } };
}
const form = tree => nodes(tree, node => node.type === 'form')[0];
const submit = (tree, fields = { password: 'ChangedPassword123!', confirmPassword: 'ChangedPassword123!' }) => form(tree).props.onSubmit({ preventDefault() {}, currentTarget: { fields, reset() {} } });
const button = tree => nodes(tree, node => node.type === 'button' && node.props.type === 'submit')[0];

test('forgot password sends only on explicit submit, normalizes address and navigates generically', async () => {
  const f = setup();
  try {
    let tree = f.render(); assert.equal(f.requests.length, 0);
    nodes(tree, node => node.type === 'input')[0].props.onChange({ target: { value: '  USER@example.invalid  ' } });
    tree = f.render(); await submit(tree); tree = f.render();
    assert.equal(f.requests[0][0], '/api/auth/forgot-password');
    assert.deepEqual(JSON.parse(f.requests[0][1].body), { email: 'user@example.invalid' });
    assert.deepEqual(f.routes, ['/forgot-password/check-inbox']); assert.equal(f.remembered[0].seconds, 60);
    assert.equal(button(tree).props.disabled, true);
  } finally { f.dispose(); }
});
test('inbox displays address, spam reminder, generic success and sign-in recovery', async () => {
  const f = setup({ stored: { email: 'fixture@example.invalid', resendAt: 0 } });
  try {
    let tree = f.render(false, true); assert.equal(nodes(tree, node => node.type === 'input')[0].props.value, 'fixture@example.invalid');
    assert.match(text(tree), /spam/); assert.ok(nodes(tree, node => node.props?.href === '/login').length);
    await submit(tree); tree = f.render(false, true); assert.match(text(tree), /If we can reset/);
    assert.deepEqual(f.routes, []);
  } finally { f.dispose(); }
});
test('request loading blocks duplicate submissions and respects Retry-After', async () => {
  let resolve;
  const f = setup({ stored: { email: 'fixture@example.invalid', resendAt: 0 }, response: () => new Promise(done => { resolve = done; }) });
  try {
    const tree = f.render(); const pending = submit(tree); await submit(tree);
    assert.equal(f.requests.length, 1); assert.equal(button(f.render()).props.disabled, true);
    assert.match(text(f.render()), /Requesting link/);
    resolve(new Response('{}', { status: 429, headers: { 'Retry-After': '120' } })); await pending;
    assert.match(text(f.render()), /Try again in 120s/); assert.equal(f.remembered[0].seconds, 120);
  } finally { f.dispose(); }
});
test('restored request cooldown expires and never submits automatically', async () => {
  const now = Date.now; let current = 1_000_000; Date.now = () => current;
  const f = setup({ stored: { email: 'fixture@example.invalid', resendAt: current + 1000 } });
  try {
    const tree = f.render(); f.harness.flushEffects(); assert.ok(button(tree).props.disabled);
    await submit(tree); assert.equal(f.requests.length, 0);
    current += 1001; f.timers.at(-1)(); assert.equal(button(f.render()).props.disabled, false);
  } finally { f.dispose(); Date.now = now; }
});
for (const status of [503, 'network']) test(`request ${status} failure permits manual retry without losing address`, async () => {
  const f = setup({ stored: { email: 'fixture@example.invalid', resendAt: 0 }, response: async () => { if (status === 'network') throw new Error('fixture'); return new Response('{}', { status }); } });
  try { await submit(f.render()); const tree = f.render(); assert.ok(nodes(tree, node => node.props?.role === 'alert').length); assert.equal(button(tree).props.disabled, false); assert.equal(nodes(tree, node => node.type === 'input')[0].props.value, 'fixture@example.invalid'); }
  finally { f.dispose(); }
});
test('reset fragment is scrubbed, never rendered/stored, and not consumed on mount or effect replay', async () => {
  const f = setup({ hash: `#token=${'A'.repeat(43)}`, response: async () => new Response('{}', { status: 200 }) });
  try {
    f.render(true); f.harness.flushEffects(); let tree = f.render(true); f.harness.flushEffects();
    assert.equal(f.fakeWindow.location.href, 'https://groceries.example/reset-password'); assert.equal(f.requests.length, 0);
    assert.equal(text(tree).includes('A'.repeat(43)), false); assert.equal(f.remembered.length, 0);
    await submit(tree); tree = f.render(true);
    assert.equal(f.requests[0][0], '/api/auth/reset-password'); assert.equal(f.requests[0][1].method, 'POST');
    assert.equal(f.requests[0][1].cache, 'no-store'); assert.equal(JSON.parse(f.requests[0][1].body).token === 'A'.repeat(43), true);
    assert.deepEqual(f.routes, ['/reset-password/success']); assert.ok(f.remembered.includes('cleared')); assert.match(text(tree), /Password changed/);
    assert.ok(nodes(tree, node => node.props?.href === '/login').length);
  } finally { f.dispose(); }
});
test('reset validates matching/password length without making requests', async () => {
  const f = setup({ hash: `#token=${'A'.repeat(43)}` });
  try {
    await submit(f.render(true), { password: 'short', confirmPassword: 'short' });
    await submit(f.render(true), { password: 'ChangedPassword123!', confirmPassword: 'MismatchPassword123!' });
    assert.equal(f.requests.length, 0); assert.match(text(f.render(true)), /matching passwords/);
  } finally { f.dispose(); }
});
for (const options of [{}, { hash: '#token=bad' }, { search: `?token=${'A'.repeat(43)}` }]) test(`missing/malformed/query link offers recovery (${JSON.stringify(options).length})`, () => {
  const f = setup(options);
  try { const tree = f.render(true); f.harness.flushEffects(); assert.equal(form(tree), undefined); assert.equal(f.requests.length, 0); assert.ok(nodes(tree, node => node.props?.href === '/forgot-password').length); }
  finally { f.dispose(); }
});
test('expired or reused reset token offers recovery and cannot resubmit', async () => {
  const f = setup({ hash: `#token=${'A'.repeat(43)}`, response: async () => new Response('{}', { status: 400 }) });
  try { await submit(f.render(true)); assert.equal(form(f.render(true)), undefined); assert.match(text(f.render(true)), /expired/); assert.deepEqual(f.routes, []); }
  finally { f.dispose(); }
});
test('reset loading prevents duplicate submissions, then network error allows retry', async () => {
  let reject;
  const f = setup({ hash: `#token=${'A'.repeat(43)}`, response: () => new Promise((_, fail) => { reject = fail; }) });
  try {
    const tree = f.render(true), pending = submit(tree); await submit(tree); assert.equal(f.requests.length, 1);
    assert.equal(button(f.render(true)).props.disabled, true); reject(new Error('fixture')); await pending;
    assert.equal(button(f.render(true)).props.disabled, false); assert.match(text(f.render(true)), /Unable to connect/);
  } finally { f.dispose(); }
});
test('reset rate limit retains the link and respects retry cooldown', async () => {
  const f = setup({ hash: `#token=${'A'.repeat(43)}`, response: async () => new Response('{}', { status: 429, headers: { 'Retry-After': '120' } }) });
  try { await submit(f.render(true)); const tree = f.render(true); assert.equal(button(tree).props.disabled, true); assert.match(text(tree), /120s/); await submit(tree); assert.equal(f.requests.length, 1); }
  finally { f.dispose(); }
});
