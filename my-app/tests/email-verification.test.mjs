import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadComponent, nodes, text } from './helpers/component-harness.mjs';

function setup({ hash = '', search = '', stored = null, response = async () => new Response('{}', { status: 202 }) } = {}) {
  const originalFetch = globalThis.fetch;
  const requests = [], routes = [], remembered = [], scheduled = [];
  const fakeWindow = { location: { href: `https://groceries.example/verify-email${search}${hash}` },
    history: { state: { preserved: true }, replaceState(state, _, path) {
      assert.equal(state.preserved, true); this.path = path;
      fakeWindow.location.href = new URL(path, 'https://groceries.example').toString();
    } }, setTimeout(callback) { scheduled.push(callback); return scheduled.length; }, clearTimeout() {} };
  globalThis.fetch = async (...args) => { requests.push(args); return response(...args); };
  const harness = loadComponent('../app/components/email-verification.tsx', {
    'next/link': { default: 'link' }, 'next/navigation': { useRouter: () => ({ replace: path => routes.push(path) }) },
    '@/src/verification-state': {
      readPendingVerification: () => stored,
      normalizeVerificationEmail: input => input.trim().includes('@') ? input.trim().toLowerCase() : null,
      rememberVerificationEmail(email, seconds = 0) { remembered.push([email, seconds]); return { email, resendAt: Date.now() + seconds * 1000 }; },
      clearPendingVerification() { remembered.push('cleared'); },
    },
  }, '', { window: fakeWindow });
  const render = () => harness.render(harness.exports.VerificationFlow);
  render(); harness.flushEffects();
  return { harness, render, requests, routes, remembered, fakeWindow, scheduled,
    dispose() { harness.dispose(); globalThis.fetch = originalFetch; } };
}
const button = (tree, label) => nodes(tree, node => node.type === 'button' && text(node).includes(label))[0];

test('opening a valid email link scrubs its fragment and requires explicit confirmation', async () => {
  const fixture = setup({ hash: `#token=${'A'.repeat(43)}`, response: async () => new Response('{}', { status: 200 }) });
  try {
    let tree = fixture.render();
    assert.equal(fixture.fakeWindow.history.path, '/verify-email');
    assert.equal(fixture.requests.length, 0);
    assert.equal(text(tree).includes('A'.repeat(43)), false);
    fixture.harness.flushEffects(); tree = fixture.render();
    assert.ok(button(tree, 'Verify My Account')); // Strict-effect replay did not lose the in-memory token.
    await button(tree, 'Verify My Account').props.onClick();
    assert.equal(fixture.requests.length, 1); assert.equal(fixture.requests[0][0], '/api/auth/verify-email');
    const options = fixture.requests[0][1];
    assert.equal(options.method, 'POST'); assert.equal(options.cache, 'no-store');
    assert.equal(JSON.parse(options.body).token === 'A'.repeat(43), true);
    assert.deepEqual(fixture.routes, ['/verify-email/success']);
    assert.match(text(fixture.render()), /Email Verified Successfully/);
    assert.ok(fixture.remembered.includes('cleared'));
  } finally { fixture.dispose(); }
});

test('check-inbox view shows submitted address, spam reminder and sign-in action', () => {
  const fixture = setup({ stored: { email: 'submitted@example.invalid', resendAt: 0 } });
  try {
    const tree = fixture.render();
    assert.equal(nodes(tree, node => node.type === 'input')[0].props.value, 'submitted@example.invalid');
    assert.match(text(tree), /spam or junk/);
    assert.ok(nodes(tree, node => node.type === 'link' && node.props.href === '/login').length);
    assert.equal(fixture.requests.length, 0);
  } finally { fixture.dispose(); }
});

test('successful resend gives generic feedback and persists a server-backed cooldown', async () => {
  const fixture = setup({ stored: { email: 'submitted@example.invalid', resendAt: 0 } });
  try {
    await nodes(fixture.render(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
    const tree = fixture.render();
    assert.deepEqual(JSON.parse(fixture.requests[0][1].body), { email: 'submitted@example.invalid' });
    assert.match(text(tree), /If eligible/); assert.ok(button(tree, 'Resend in').props.disabled);
    assert.equal(fixture.remembered[0][1], 60);
  } finally { fixture.dispose(); }
});

test('a restored cooldown expires using the clock and prevents duplicate requests', async () => {
  const originalNow = Date.now;
  let now = 1_000_000; Date.now = () => now;
  const fixture = setup({ stored: { email: 'submitted@example.invalid', resendAt: now + 1000 } });
  try {
    let tree = fixture.render(); assert.ok(button(tree, 'Resend in 1s').props.disabled);
    await nodes(tree, node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
    assert.equal(fixture.requests.length, 0);
    fixture.harness.flushEffects(); now += 1001; fixture.scheduled.at(-1)(); tree = fixture.render();
    assert.equal(button(tree, 'Resend verification email').props.disabled, false);
  } finally { fixture.dispose(); Date.now = originalNow; }
});

test('resend respects Retry-After and always restores the loading state', async () => {
  let resolveResponse;
  const fixture = setup({ stored: { email: 'submitted@example.invalid', resendAt: 0 },
    response: () => new Promise(resolve => { resolveResponse = resolve; }) });
  try {
    const form = nodes(fixture.render(), node => node.type === 'form')[0];
    const pending = form.props.onSubmit({ preventDefault() {} });
    await form.props.onSubmit({ preventDefault() {} });
    assert.equal(fixture.requests.length, 1); assert.ok(button(fixture.render(), 'Requesting email...').props.disabled);
    resolveResponse(new Response('{}', { status: 429, headers: { 'Retry-After': '120' } })); await pending;
    const tree = fixture.render(); assert.match(text(tree), /Too many requests/);
    assert.ok(button(tree, 'Resend in 120s').props.disabled); assert.equal(fixture.remembered[0][1], 120);
  } finally { fixture.dispose(); }
});

for (const [name, response] of [['network', async () => { throw new Error('fixture failure'); }],
  ['server', async () => new Response('{}', { status: 503 })]]) {
  test(`resend ${name} failure preserves the email and permits retry`, async () => {
    const fixture = setup({ stored: { email: 'submitted@example.invalid', resendAt: 0 }, response });
    try {
      await nodes(fixture.render(), node => node.type === 'form')[0].props.onSubmit({ preventDefault() {} });
      const tree = fixture.render(); assert.ok(nodes(tree, node => node.props?.role === 'alert').length);
      assert.equal(nodes(tree, node => node.type === 'input')[0].props.value, 'submitted@example.invalid');
      assert.equal(button(tree, 'Resend verification email').props.disabled, false);
    } finally { fixture.dispose(); }
  });
}

for (const options of [{ hash: '#token=bad' }, { search: `?token=${'A'.repeat(43)}` }]) {
  test(`invalid link opens recovery without an automatic request (${options.hash ? 'fragment' : 'query'})`, () => {
    const fixture = setup(options);
    try {
      const tree = fixture.render(); assert.match(text(tree), /invalid, expired, or has already been used/);
      assert.ok(button(tree, 'Resend verification email')); assert.equal(fixture.requests.length, 0);
      assert.equal(fixture.fakeWindow.history.path, '/verify-email');
    } finally { fixture.dispose(); }
  });
}

test('expired/used verification responds with recovery and cannot resubmit the old token', async () => {
  const fixture = setup({ hash: `#token=${'A'.repeat(43)}`, response: async () => new Response('{}', { status: 400 }) });
  try {
    await button(fixture.render(), 'Verify My Account').props.onClick();
    assert.match(text(fixture.render()), /invalid, expired, or has already been used/);
    assert.equal(fixture.routes.length, 0); assert.equal(fixture.requests.length, 1);
  } finally { fixture.dispose(); }
});

test('verification network failure retains the in-memory token for a manual retry', async () => {
  let failed = true;
  const fixture = setup({ hash: `#token=${'A'.repeat(43)}`, response: async () => {
    if (failed) throw new Error('fixture'); return new Response('{}', { status: 200 });
  } });
  try {
    await button(fixture.render(), 'Verify My Account').props.onClick();
    assert.match(text(fixture.render()), /Unable to connect/); failed = false;
    await button(fixture.render(), 'Verify My Account').props.onClick();
    assert.deepEqual(fixture.routes, ['/verify-email/success']);
  } finally { fixture.dispose(); }
});

test('verification Retry-After disables repeat submissions while retaining the pending link', async () => {
  const originalNow = Date.now; Date.now = () => 1_000_000;
  const fixture = setup({ hash: `#token=${'A'.repeat(43)}`, response: async () => new Response('{}', { status: 429, headers: { 'Retry-After': '30' } }) });
  try {
    await button(fixture.render(), 'Verify My Account').props.onClick();
    const tree = fixture.render(); assert.ok(button(tree, 'Try again in 30s').props.disabled);
    await button(tree, 'Try again in 30s').props.onClick();
    assert.equal(fixture.requests.length, 1); assert.match(text(tree), /Too many verification attempts/);
  } finally { fixture.dispose(); Date.now = originalNow; }
});
