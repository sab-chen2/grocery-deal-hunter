import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { Script } from 'node:vm';
import ts from 'typescript';
const require = createRequire(import.meta.url);
const jsx = require('react/jsx-runtime');

// Exercise the actual TSX event handlers without a DOM; native keyboard behavior needs a browser check.
export function loadComponent(path, dependencies = {}, extra = '', environment = {}) {
  let values = [], cursor = 0, effects = [], refs = [], refCursor = 0;
  const subscriptions = new Map();
  const hooks = {
    useState(initial) {
      const index = cursor++;
      if (!(index in values)) values[index] = typeof initial === 'function' ? initial() : initial;
      return [values[index], value => { values[index] = typeof value === 'function' ? value(values[index]) : value; }];
    },
    useEffect(effect) { effects.push(effect); },
    useRef(initial) { const index = refCursor++; return refs[index] ??= { current: initial }; }, useCallback: fn => fn,
    useSyncExternalStore(subscribe, getSnapshot) { if (!subscriptions.has(subscribe)) subscriptions.set(subscribe, subscribe(() => {})); return getSnapshot(); },
  };
  const testModule = { exports: {} };
  const source = ts.transpileModule(readFileSync(new URL(path, new URL('../', import.meta.url)), 'utf8'), {
    compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2020 },
  }).outputText;
  const imports = { react: hooks, 'react/jsx-runtime': jsx, ...dependencies };
  new Script(`(function(require,module,exports,window,localStorage){${source}\n${extra}\n})`).runInThisContext()(
    name => { if (!(name in imports)) throw new Error(`Unexpected import: ${name}`); return imports[name]; }, testModule, testModule.exports, environment.window, environment.localStorage,
  );
  return { exports: testModule.exports, flushEffects() { const pending = effects; effects = []; pending.forEach(effect => effect()); }, dispose() { subscriptions.forEach(cleanup => cleanup()); }, render(component, props, state) { if (state) values = state; cursor = 0; refCursor = 0; effects = []; return component(props); } };
}
export function nodes(tree, predicate) {
  if (Array.isArray(tree)) return tree.flatMap(child => nodes(child, predicate));
  if (!tree || typeof tree !== 'object') return [];
  return [...(predicate(tree) ? [tree] : []), ...nodes(tree.props?.children, predicate)];
}
export function text(tree) {
  if (Array.isArray(tree)) return tree.map(text).join('');
  if (tree === null || tree === undefined || typeof tree === 'boolean') return '';
  if (typeof tree !== 'object') return String(tree);
  return text(tree.props?.children);
}
