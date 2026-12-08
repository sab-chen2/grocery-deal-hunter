import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

test('Prisma and Next load the same database with local-file precedence and shell overrides', () => {
  const directory = mkdtempSync(join(tmpdir(), 'grocery-env-test-'));
  try {
    writeFileSync(join(directory, '.env'), 'DATABASE_URL=base-fixture\n');
    writeFileSync(join(directory, '.env.local'), 'DATABASE_URL=local-fixture\nAPP_ORIGIN=http://localhost:3000\nRATE_LIMIT_SECRET=fixture-secret\n');
    // Execute the actual config with only the Prisma config builders stubbed; no DB connection.
    const script = `
      const fs = require('node:fs'), vm = require('node:vm');
      const ts = require('typescript');
      const source = ts.transpileModule(fs.readFileSync('prisma.config.ts', 'utf8'), {
        compilerOptions: { module: ts.ModuleKind.CommonJS }
      }).outputText;
      process.chdir(process.argv[1]);
      const module = { exports: {} };
      vm.runInNewContext(source, { process, exports: module.exports, require: name => {
        if (name === '@prisma/cli-engine') return { definePrismaConfig: value => value };
        if (name === '@prisma/orm-postgres/config') return { defineConfig: value => value };
        return require(name);
      }});
      const configured = module.exports.default.orm.db.connection;
      const next = require('@next/env').loadEnvConfig(process.cwd(), true).combinedEnv;
      console.log(JSON.stringify({ same: configured === next.DATABASE_URL,
        expected: configured === process.argv[2], origin: !!next.APP_ORIGIN, secret: !!next.RATE_LIMIT_SECRET }));
    `;
    for (const override of [false, true]) {
      const env = { ...process.env, NODE_ENV: 'development' };
      for (const key of ['DATABASE_URL', 'APP_ORIGIN', 'RATE_LIMIT_SECRET', '__NEXT_PROCESSED_ENV']) delete env[key];
      if (override) env.DATABASE_URL = 'shell-fixture';
      const result = spawnSync(process.execPath, ['-e', script, directory, override ? 'shell-fixture' : 'local-fixture'], { env, encoding: 'utf8' });
      assert.equal(result.status, 0, 'Environment fixture process must succeed');
      assert.deepEqual(JSON.parse(result.stdout), { same: true, expected: true, origin: true, secret: true });
    }
  } finally {
    rmSync(directory, { recursive: true, force: true });
  }
});
