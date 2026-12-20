import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readingArea, visibleArea } from '../../src/content/scroll-target.ts';

test('reading candidates must substantially intersect the viewport', () => {
  assert.equal(visibleArea({ left: -50, right: 300, top: 50, bottom: 450 }, 250, 350), 75000);
  assert.equal(visibleArea({ left: 240, right: 700, top: 0, bottom: 500 }, 250, 350), 0);
});

test('target validation filters detached, tiny, non-scrollable, hidden and navigation candidates', (context) => {
  const host = {};
  Object.defineProperties(globalThis, {
    document: { configurable: true, value: { body: {}, scrollingElement: {} } },
    window: { configurable: true, value: { innerWidth: 1000, innerHeight: 800 } },
    getComputedStyle: { configurable: true, value: (node: { overflow: string }) => ({ overflowY: node.overflow }) },
    ShadowRoot: { configurable: true, value: class {} },
  });
  context.after(() => {
    for (const key of ['document', 'window', 'getComputedStyle', 'ShadowRoot']) Reflect.deleteProperty(globalThis, key);
  });
  const candidate = {
    isConnected: true, clientWidth: 500, clientHeight: 300, scrollHeight: 1500,
    overflow: 'hidden', parentElement: null,
    matches: () => false,
    getRootNode: () => document,
    checkVisibility: () => true,
    getBoundingClientRect: () => ({ left: 0, right: 500, top: 50, bottom: 350 }),
  };
  const area = (value: unknown) => readingArea(value as Element, host as HTMLElement);
  assert.equal(area(candidate), 150000);
  assert.equal(area({ ...candidate, isConnected: false }), 0);
  assert.equal(area({ ...candidate, clientWidth: 80 }), 0);
  assert.equal(area({ ...candidate, scrollHeight: 300 }), 0);
  assert.equal(area({ ...candidate, overflow: 'clip' }), 0);
  assert.equal(area({ ...candidate, checkVisibility: () => false }), 0);
  assert.equal(area({ ...candidate, parentElement: { ...candidate, matches: () => true } }), 0);
  assert.equal(area(host), 0);
});
