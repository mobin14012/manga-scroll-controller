import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DEFAULTS, loadSettings, saveSettings, validateSettings } from '../../src/shared/settings.ts';

test('invalid, missing, and unknown future settings fall back safely', () => {
  assert.deepEqual(validateSettings(undefined), DEFAULTS);
  assert.deepEqual(validateSettings({ version: 20, theme: 'light' }), DEFAULTS);
  assert.deepEqual(validateSettings({
    version: 1, scrollDistance: 1001, opacity: Infinity, scrollMode: 'custom-script',
    autoRepeat: 'false', initialDelay: null, repeatInterval: 20, size: 'huge',
    position: { x: -1, y: 100 },
  }), DEFAULTS);
});

test('v0 settings migrate and valid custom values round-trip', () => {
  assert.deepEqual(validateSettings({ version: 0, position: { x: null, y: null }, scrollDistance: 140 }),
    { ...DEFAULTS, scrollDistance: 140 });
  const saved = {
    ...DEFAULTS, scrollMode: 'hybrid', theme: 'light', size: 'large', scrollDistance: 1000,
    opacity: 0.75, autoRepeat: false, minimized: true, position: { x: 24, y: 52 },
  };
  assert.deepEqual(validateSettings(saved), saved);
});

test('shortcuts are optional, case-insensitive for letters, and unique across directions', () => {
  assert.deepEqual(validateSettings({ version: 1, scrollDistance: 140 }), { ...DEFAULTS, scrollDistance: 140 });
  assert.deepEqual(validateSettings({ shortcuts: { up: 'ArrowUp', down: 'I' } }).shortcuts,
    { up: 'ArrowUp', down: 'i' });
  assert.deepEqual(validateSettings({ shortcuts: { up: 'I', down: 'i' } }).shortcuts, { up: 'i', down: null });
  assert.deepEqual(validateSettings({ shortcuts: { up: 'Ctrl+I', down: 'Tab' } }).shortcuts, DEFAULTS.shortcuts);
  assert.deepEqual(validateSettings({ shortcuts: { up: 'F8', down: ' ' } }).shortcuts, { up: 'F8', down: ' ' });
});

test('auto-scroll speed is validated without changing existing preferences', () => {
  assert.equal(validateSettings({ autoScrollSpeed: 25 }).autoScrollSpeed, 25);
  assert.equal(validateSettings({ autoScrollSpeed: 800 }).autoScrollSpeed, 800);
  assert.equal(validateSettings({ autoScrollSpeed: 801, scrollDistance: 30 }).autoScrollSpeed, 120);
  assert.equal(validateSettings({ autoScrollSpeed: 0, scrollDistance: 30 }).scrollDistance, 30);
});

test('storage writes merge by preference key and never store unexpected keys', async (context) => {
  const storage: Record<string, unknown> = {};
  Object.defineProperty(globalThis, 'chrome', {
    configurable: true,
    value: { storage: { local: {
      get: async (keys: string[]) => Object.fromEntries(keys.filter((key) => key in storage).map((key) => [key, storage[key]])),
      set: async (values: Record<string, unknown>) => Object.assign(storage, values),
    } } },
  });
  context.after(() => { Reflect.deleteProperty(globalThis, 'chrome'); });
  await Promise.all([saveSettings({ scrollDistance: 220 }), saveSettings({ position: { x: 21, y: 200 } })]);
  await saveSettings({ opacity: 0.5, injected: 'unexpected' } as Parameters<typeof saveSettings>[0]);
  assert.equal(Object.hasOwn(storage, 'injected'), false);
  assert.deepEqual(await loadSettings(), { ...DEFAULTS, scrollDistance: 220, position: { x: 21, y: 200 } });
  await saveSettings(DEFAULTS);
  assert.deepEqual(await loadSettings(), DEFAULTS);
});
