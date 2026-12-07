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
