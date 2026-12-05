import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadComponent, nodes } from './helpers/component-harness.mjs';

test('merged navigation retains applied-location links, eager logo and authentication control', () => {
  const harness = loadComponent('../app/layout.tsx', {
    'next/link': { default: 'link' }, './components/location-link': { default: 'location-link' },
    'next/image': { default: 'image' }, './components/auth-navigation': { default: 'auth-navigation' },
    'next/font/google': { Geist: () => ({ variable: 'sans' }), Geist_Mono: () => ({ variable: 'mono' }) },
    './globals.css': {},
  });
  const tree = harness.render(harness.exports.default, { children: null });
  assert.deepEqual(nodes(tree, node => node.type === 'location-link').map(node => node.props.href), ['/', '/shoppinglist']);
  assert.equal(nodes(tree, node => node.type === 'auth-navigation').length, 1);
  assert.equal(nodes(tree, node => node.type === 'image')[0].props.loading, 'eager');
});
