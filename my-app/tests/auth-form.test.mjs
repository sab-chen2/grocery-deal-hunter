import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadComponent, nodes, text } from './helpers/component-harness.mjs';

test('auth form distinguishes forbidden addresses from server outages and preserves entered fields', async () => {
  const originalFetch = globalThis.fetch;
  const OriginalFormData = globalThis.FormData;
  try {
    globalThis.FormData = class { constructor() { return new OriginalFormData(); } };
    for (const mode of ['signup', 'login']) {
      for (const status of [403, 500]) {
        globalThis.fetch = async () => new Response('{}', { status });
        const harness = loadComponent('../app/components/auth-form.tsx', {
          'next/link': { default: 'link' },
          'next/navigation': { useRouter: () => ({ push() {} }) },
          '@/src/verification-state': { rememberVerificationEmail() {} },
          '@/src/lib/auth/validation': { readCredentials: () => ({ email: 'test@example.invalid', password: 'fixture-password' }) },
        });
        const render = () => harness.render(harness.exports.default, { mode });
        const form = nodes(render(), node => node.type === 'form')[0];
        await form.props.onSubmit({ preventDefault() {}, currentTarget: { reset() { assert.fail('Failed submissions must preserve entered fields'); } } });
        const tree = render();
        const message = text(nodes(tree, node => node.props?.role === 'alert')[0]);
        assert.match(message, status === 403 ? /address could not be verified/ : /temporarily unavailable/);
        assert.equal(nodes(tree, node => node.props?.type === 'submit')[0].props.disabled, false);
      }
    }
  } finally {
    globalThis.fetch = originalFetch;
    globalThis.FormData = OriginalFormData;
  }
});

for (const mode of ['signup', 'login']) {
  test(`${mode} directs pending verification to the dedicated page without storing a password`, async () => {
    const originalFetch = globalThis.fetch, OriginalFormData = globalThis.FormData;
    const routes = [], remembered = [];
    let resets = 0;
    try {
      globalThis.FormData = class { constructor() { return new OriginalFormData(); } };
      globalThis.fetch = async () => new Response(JSON.stringify({ code: 'EMAIL_UNVERIFIED' }), { status: mode === 'signup' ? 200 : 403 });
      const harness = loadComponent('../app/components/auth-form.tsx', {
        'next/link': { default: 'link' }, 'next/navigation': { useRouter: () => ({ push: path => routes.push(path) }) },
        '@/src/verification-state': { rememberVerificationEmail: (...args) => remembered.push(args) },
        '@/src/lib/auth/validation': { readCredentials: () => ({ email: 'submitted@example.invalid', password: 'fixture-password' }) },
      });
      const tree = harness.render(harness.exports.default, { mode });
      await nodes(tree, node => node.type === 'form')[0].props.onSubmit({ preventDefault() {}, currentTarget: { reset() { resets++; } } });
      assert.deepEqual(routes, ['/verify-email']);
      assert.deepEqual(remembered[0], mode === 'signup' ? ['submitted@example.invalid', 60] : ['submitted@example.invalid']);
      assert.equal(resets, mode === 'signup' ? 1 : 0);
    } finally { globalThis.fetch = originalFetch; globalThis.FormData = OriginalFormData; }
  });
}
