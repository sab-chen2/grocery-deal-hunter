import { test } from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';

for (const scenario of [
  { name: 'production', mode: 'production', args: ['--to', 'test@example.invalid'], error: /only in development/ },
  { name: 'missing recipient', mode: 'development', args: [], error: /Usage:/ },
  { name: 'invalid recipient', mode: 'development', args: ['--to', 'invalid'], error: /Usage:/ },
  { name: 'unapproved noninteractive send', mode: 'development', args: ['--to', 'test@example.invalid'], error: /Interactive approval is required/ },
]) {
  test(`email test script rejects ${scenario.name} before sending`, () => {
    const result = spawnSync(process.execPath, [
      '--conditions=react-server', '--experimental-strip-types', 'scripts/test-email.mjs', ...scenario.args,
    ], {
      env: { ...process.env, NODE_ENV: scenario.mode,
        AZURE_COMMUNICATION_CONNECTION_STRING: 'invalid-fixture', AZURE_EMAIL_SENDER: 'sender@example.invalid' },
      encoding: 'utf8', timeout: 10_000,
    });
    assert.equal(result.status, 1);
    assert.match(result.stderr, scenario.error);
  });
}
