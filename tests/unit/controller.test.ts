import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { test } from 'node:test';
import { clampPosition } from '../../src/content/drag-manager.ts';
import { PressRepeat } from '../../src/content/press-repeat.ts';
import { signedDistance } from '../../src/content/scroll-engine.ts';
import { DEFAULTS } from '../../src/shared/settings.ts';

test('Up and Down apply the configured distance with the expected sign', () => {
  assert.equal(signedDistance('down', DEFAULTS.scrollDistance), 80);
  assert.equal(signedDistance('up', 1000), -1000);
  assert.equal(signedDistance('down', 10), 10);
});

test('dragging clamps to both edges, including a zoomed or undersized viewport', () => {
  const viewport = { x: 25, y: 40, width: 300, height: 200 };
  assert.deepEqual(clampPosition({ x: -10, y: 500 }, viewport, 70, 80), { x: 25, y: 160 });
  assert.deepEqual(clampPosition({ x: 400, y: -10 }, viewport, 70, 80), { x: 255, y: 40 });
  assert.deepEqual(clampPosition({ x: 50, y: 50 }, viewport, 400, 300), { x: 25, y: 40 });
});

test('a click moves once, holds wait before repeating, and every stop clears the timer', (context) => {
  context.mock.timers.enable({ apis: ['setTimeout'] });
  const repeat = new PressRepeat();
  const steps: boolean[] = [];
  const step = (repeated: boolean) => steps.push(repeated);
  repeat.start(DEFAULTS, step);
  repeat.stop();
  context.mock.timers.tick(1500);
  assert.deepEqual(steps, [false]);
  repeat.start(DEFAULTS, step);
  context.mock.timers.tick(349);
  assert.deepEqual(steps, [false, false]);
  context.mock.timers.tick(1);
  context.mock.timers.tick(100);
  assert.deepEqual(steps, [false, false, true, true]);
  repeat.start({ ...DEFAULTS, autoRepeat: false }, step);
  context.mock.timers.tick(1500);
  assert.deepEqual(steps, [false, false, true, true, false]);
  repeat.start(DEFAULTS, () => repeat.stop());
  context.mock.timers.tick(1500);
  assert.equal(steps.length, 5);
});

test('reinjection only registers one content-script message listener', () => {
  const bundle = readFileSync(new URL('../../dist/controller.js', import.meta.url), 'utf8');
  let registered = 0;
  const isolatedWorld = {
    chrome: { runtime: { onMessage: { addListener: () => { registered++; } } } },
  };
  runInNewContext(bundle, isolatedWorld);
  runInNewContext(bundle, isolatedWorld);
  assert.equal(registered, 1);
});
