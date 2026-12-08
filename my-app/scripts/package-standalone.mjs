import { cpSync, existsSync, mkdirSync, readdirSync, lstatSync, readFileSync } from 'node:fs';
import { parse } from 'dotenv';
import { resolve, relative, basename } from 'node:path';
import assert from 'node:assert/strict';

// A fresh destination prevents stale files from entering a release; never delete a prior artifact.
const source = resolve('.next/standalone');
const target = resolve('build/standalone');
assert(existsSync(`${source}/server.js`), 'Build standalone output first');
const checkOnly = process.argv.includes('--check');
assert(checkOnly || !existsSync(target), 'Use a clean build directory before packaging');
export function allowed(path) {
  return !path.split(/[\\/]/).some(part => /^(?:\.env.*|\.git|\.cache|tests?|fixtures?|docs|scripts|migrations|snapshots)$/.test(part))
    && !/\.(?:test|spec)\.[^.]+$|\.(?:pem|key|pfx)$|^SOURCES\.md$/i.test(basename(path));
}
const filter = root => path => allowed(relative(root, path));
if (!checkOnly) {
  cpSync(source, target, { recursive: true, dereference: true, filter: filter(source) });
  cpSync('public', `${target}/public`, { recursive: true, filter: path => {
    const name = relative(resolve('public'), path).replaceAll('\\', '/');
    return allowed(name) && name !== 'products/source' && !name.startsWith('products/source/');
  } });
  cpSync('.next/static', `${target}/.next/static`, { recursive: true });
  mkdirSync(`${target}/.next/cache`, { recursive: true });
}
let files = 0;
// Fail closed if a local secret was embedded by the build; never print the matched value.
const secrets = ['.env', '.env.local', '.env.production', '.env.production.local']
  .filter(existsSync).flatMap(file => Object.values(parse(readFileSync(file))))
  .filter(value => value.length >= 12);
function inspect(dir) {
  for (const item of readdirSync(dir)) {
    const path = `${dir}/${item}`;
    assert(allowed(relative(target, path)), 'Forbidden deployment file');
    assert(!lstatSync(path).isSymbolicLink(), 'Artifact must be relocatable');
    if (lstatSync(path).isDirectory()) inspect(path); else {
      const content = readFileSync(path);
      assert(!secrets.some(secret => content.includes(Buffer.from(secret))), 'Configured environment value embedded in artifact');
      files++;
    }
  }
}
inspect(target);
assert(existsSync(`${target}/node_modules/argon2/prebuilds/linux-x64/argon2.glibc.node`), 'Linux Argon2 binary missing');
console.log(`Standalone artifact checked: ${files} files; environment/test/tooling files excluded.`);
