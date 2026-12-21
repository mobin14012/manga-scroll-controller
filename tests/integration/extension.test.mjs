import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { setTimeout as wait } from 'node:timers/promises';
import { DEFAULTS } from '../../src/shared/settings.ts';
import { eventually, installedBrowser, launchBrowser } from './browser.mjs';
import { startServer } from './server.mjs';

const extensionPath = fileURLToPath(new URL('../../dist', import.meta.url));
const host = 'manga-scroll-controller-extension-host';
const oneHost = `document.querySelectorAll('#${host}').length`;
const y = 'window.scrollY';
const readerY = 'document.querySelector("#reader").scrollTop';

const keyEvents = {
  i: { key: 'i', code: 'KeyI', windowsVirtualKeyCode: 73, text: 'i' },
  k: { key: 'k', code: 'KeyK', windowsVirtualKeyCode: 75, text: 'k' },
  Escape: { key: 'Escape', code: 'Escape', windowsVirtualKeyCode: 27 },
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32, text: ' ' },
};

function sendKey(tab, name, type, extra = {}) {
  const { text, ...key } = keyEvents[name];
  return tab.call('Input.dispatchKeyEvent', { ...key, type, ...(type === 'keyDown' && { text }), ...extra });
}

async function tapKey(tab, key) {
  await sendKey(tab, key, 'keyDown');
  await sendKey(tab, key, 'keyUp');
}

for (const name of ['Chrome', 'Brave']) {
  const executable = installedBrowser(name);
  test(`${name}: production extension`, { skip: !executable && `${name} executable not found`, timeout: 105_000 }, async (suite) => {
    const { server, origin } = await startServer();
    suite.after(() => server.close());
    const browser = await launchBrowser(executable, extensionPath);
    suite.after(() => browser.close());
    suite.diagnostic(`${browser.product} via ${executable}`);
    const workerInfo = await eventually(() => browser.findTarget((target) =>
      target.type === 'service_worker' && target.url.startsWith(`chrome-extension://${browser.id}/`)), 'extension service worker');
    const worker = await browser.attach(workerInfo.targetId);
    const open = async (kind) => {
      const tab = await browser.page(`${origin}/?kind=${kind}`);
      await browser.activate(tab);
      await eventually(() => tab.evaluate('document.hasFocus()'), `reading tab focused on ${kind}`);
      await browser.trigger(tab);
      await eventually(() => tab.box('#down'), `extension to activate on ${kind}`);
      await tab.evaluate('new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))');
      return tab;
    };
    const expectOffset = (tab, expression, value) =>
      eventually(async () => Math.abs(await tab.evaluate(expression) - value) <= 1, `${expression} = ${value}`);
    const settings = (values) => worker.evaluate(`chrome.storage.local.set(${JSON.stringify({ ...DEFAULTS, ...values })})`);
    const readSettings = () => worker.evaluate('chrome.storage.local.get()');

    await suite.test('toolbar action, both directions, hold/release, exit, tabs, and no duplicate host', async () => {
      await settings({ initialDelay: 240, repeatInterval: 90 });
      const tab = await open('long&csp=1');
      assert.equal(await tab.evaluate(oneHost), 1);
      assert.equal(await tab.evaluate(`document.querySelector('#${host}').shadowRoot`), null);
      await tab.click('#ordinary', false);
      await eventually(() => tab.evaluate('fixture.ordinary === 1'), 'ordinary page click');
      await tab.click('#down');
      await expectOffset(tab, y, 80);
      await wait(280);
      await expectOffset(tab, y, 80);
      await tab.click('#up');
      await expectOffset(tab, y, 0);
      for (const [direction, sign] of [['#down', 1], ['#up', -1]]) {
        await tab.evaluate("window.scrollTo({top:800,behavior:'instant'})");
        await tab.control(direction);
        await tab.mouse('mousePressed');
        await expectOffset(tab, y, 800 + sign * 80);
        await eventually(async () => (await tab.evaluate(y) - 800) * sign >= 240, `repeated ${direction}`);
        await tab.mouse('mouseReleased');
        const stopped = await tab.evaluate(y);
        await wait(245);
        await expectOffset(tab, y, stopped);
      }
      await tab.control('#down');
      await tab.mouse('mousePressed');
      await tab.move(20, 30, true);
      const outside = await tab.evaluate(y);
      await wait(270);
      await expectOffset(tab, y, outside);
      await tab.mouse('mouseReleased');

      const touch = await tab.control('#down');
      const beforeTouch = await tab.evaluate(y);
      await tab.call('Input.dispatchTouchEvent', {
        type: 'touchStart', touchPoints: [{ x: touch.x, y: touch.y }],
      });
      await expectOffset(tab, y, beforeTouch + 80);
      await tab.call('Input.dispatchTouchEvent', { type: 'touchCancel', touchPoints: [] });
      await wait(285);
      await expectOffset(tab, y, beforeTouch + 80);

      const other = await browser.page(`${origin}/?kind=empty`);
      await browser.activate(tab);
      await tab.control('#down');
      await tab.mouse('mousePressed');
      await browser.activate(other);
      // An attached DevTools session can keep a background tab marked visible in a headed browser.
      await eventually(() => tab.evaluate('document.hidden || !document.hasFocus()'), 'inactive reading tab');
      const switched = await tab.evaluate(y);
      await wait(270);
      await browser.activate(tab);
      await tab.mouse('mouseReleased');
      await expectOffset(tab, y, switched);
      assert.equal(await other.evaluate(oneHost), 0);

      await tab.control('#down');
      await tab.mouse('mousePressed');
      await browser.trigger(tab);
      await eventually(async () => await tab.evaluate(oneHost) === 0, 'host removal');
      const closed = await tab.evaluate(y);
      await tab.mouse('mouseReleased');
      await wait(270);
      await expectOffset(tab, y, closed);
      await browser.trigger(tab);
      await tab.control('#down');
      assert.equal(await tab.evaluate(oneHost), 1);
    });

    await suite.test('largest reader, wheel-selected reader, hidden overflow, SPA replacement, long images, and empty pages', async () => {
      await settings();
      const nested = await open('nested');
      await nested.click('#down');
      await expectOffset(nested, readerY, 80);
      assert.equal(await nested.evaluate(y), 0);
      assert.equal(await nested.evaluate('document.querySelector("nav").scrollTop'), 0);
      const { x, yy } = await nested.evaluate(`(() => {
        const {left,top}=document.querySelector('.secondary').getBoundingClientRect();return {x:left+45, yy:top+15};
      })()`);
      await nested.call('Input.dispatchMouseEvent', { type: 'mouseWheel', x, y: yy, deltaY: 65, deltaX: 0 });
      const secondary = 'document.querySelector(".secondary").scrollTop';
      await eventually(() => nested.evaluate(secondary), 'native wheel movement in secondary reader');
      await wait(200);
      const first = await nested.evaluate(secondary);
      await nested.click('#down');
      await expectOffset(nested, secondary, first + 80);
      await expectOffset(nested, readerY, 80);

      const hidden = await open('hidden');
      await hidden.click('#down');
      await expectOffset(hidden, readerY, 80);
      assert.equal(await hidden.evaluate(y), 0);

      const body = await open('body');
      await body.click('#down');
      await expectOffset(body, 'document.body.scrollTop', 80);
      assert.equal(await body.evaluate(y), 0);

      const spa = await open('spa');
      await spa.click('#down');
      await expectOffset(spa, readerY, 80);
      await spa.click('#chapter', false);
      await spa.click('#down');
      await expectOffset(spa, 'document.querySelector("#reader-next").scrollTop', 80);
      assert.match(await spa.evaluate('location.hash'), /chapter-2/);
      assert.equal(await spa.evaluate(oneHost), 1);

      const images = await open('images');
      await eventually(() => images.evaluate('document.images[0].complete'), 'long fixture images');
      await images.click('#down');
      await expectOffset(images, y, 80);

      const empty = await open('empty');
      await empty.click('#down');
      await eventually(() => empty.box('#status'), 'no-scroll status');
      assert.equal(await empty.evaluate(y), 0);
      assert.equal(await empty.evaluate(oneHost), 1);
    });

    await suite.test('keyboard compatibility, asynchronous hybrid movement, hybrid fallback, and editable focus', async () => {
      await settings({ scrollMode: 'keyboard' });
      const keyboard = await open('keyboard');
      await keyboard.click('#reader', false);
      await keyboard.click('#down');
      await expectOffset(keyboard, readerY, 36);
      assert.deepEqual(await keyboard.evaluate('fixture.keys'), [
        { type: 'keydown', key: 'ArrowDown', code: 'ArrowDown', trusted: false, target: 'reader' },
        { type: 'keyup', key: 'ArrowDown', code: 'ArrowDown', trusted: false, target: 'reader' },
      ]);
      await keyboard.click('#up');
      await expectOffset(keyboard, readerY, 0);

      const input = await open('input');
      await input.click('#notes', false);
      await input.click('#down');
      await expectOffset(input, readerY, 36);
      assert.deepEqual(await input.evaluate('[fixture.inputKeys,document.activeElement.id,document.querySelector("#notes").value]'),
        [0, 'notes', 'leave this text alone']);

      await settings({ scrollMode: 'hybrid' });
      const hybrid = await open('keyboard');
      await hybrid.click('#down');
      await wait(175);
      await expectOffset(hybrid, readerY, 36);
      await hybrid.click('#up');
      await wait(175);
      await expectOffset(hybrid, readerY, 0);

      const translated = await open('translate');
      await translated.click('#down');
      await wait(175);
      assert.match(await translated.evaluate('document.querySelector("#translated").style.transform'), /-36px/);
      await expectOffset(translated, y, 0);

      const fallback = await open('keyboard&ignore=1');
      await fallback.click('#down');
      await expectOffset(fallback, readerY, 80);
      assert.equal(await fallback.evaluate('fixture.keys.length'), 2);
      await fallback.click('#down');
      await fallback.click('#down');
      await expectOffset(fallback, readerY, 240);
      await fallback.control('#down');
      await fallback.mouse('mousePressed');
      await browser.trigger(fallback);
      await eventually(async () => await fallback.evaluate(oneHost) === 0, 'hybrid host removal');
      await fallback.mouse('mouseReleased');
      await wait(350);
      await expectOffset(fallback, readerY, 240);
    });

    await suite.test('drag clamps at viewport edges, minimize and position survive reload, and settings work live', async () => {
      await settings();
      const tab = await open('nested');
      await tab.control('#drag');
      await tab.mouse('mousePressed');
      await tab.move(1, 1, true);
      await tab.mouse('mouseReleased');
      await eventually(async () => (await readSettings()).position?.x === 0, 'drag position to save');
      const placed = await tab.box('section');
      assert.equal(placed.left, 0);
      assert.equal(placed.top, 0);
      await tab.click('#minimize');
      await eventually(async () => (await readSettings()).minimized === true, 'minimized setting');
      await tab.control('#restore');
      await tab.call('Page.reload');
      await eventually(() => tab.evaluate(`document.readyState === 'complete' && ${oneHost} === 0`), 'page reload');
      assert.equal(await tab.evaluate(oneHost), 0);
      await browser.trigger(tab);
      await tab.control('#restore');
      const persisted = await tab.box('section');
      assert.equal(persisted.left, 0);
      assert.equal(persisted.top, 0);
      await tab.click('#restore');
      await tab.click('#settings');
      const popup = await eventually(() => browser.findTarget((target) =>
        target.type === 'page' && target.url.startsWith(`chrome-extension://${browser.id}/popup.html?tab=`)), 'settings window');
      const options = await browser.attach(popup.targetId);
      await eventually(() => options.evaluate('!document.querySelector("#visibility").hidden'), 'settings visibility command');
      await options.evaluate(`(() => {
        const select=document.querySelector('#preset');
        select.value='140';select.dispatchEvent(new Event('change',{bubbles:true}));
      })()`);
      await eventually(async () => (await readSettings()).scrollDistance === 140, 'new scroll distance saved by popup');
      await options.evaluate('document.querySelector("#visibility").click()');
      await eventually(async () => await tab.evaluate(oneHost) === 0, 'popup hides controller');
      await eventually(() => options.evaluate('document.querySelector("#visibility").textContent === "Show controller"'), 'show label');
      await options.evaluate('document.querySelector("#visibility").click()');
      await tab.control('#down');
      await browser.activate(tab);
      await tab.click('#down');
      await expectOffset(tab, readerY, 140);
      await options.evaluate('document.querySelector("#reset-position").click()');
      await eventually(async () => (await readSettings()).position === null, 'reset position saved');
      await options.evaluate('document.querySelector("#reset-settings").click()');
      await eventually(async () => (await readSettings()).scrollDistance === 80, 'defaults restored');
      await browser.send('Target.closeTarget', { targetId: popup.targetId });
    });

    await suite.test('custom Up and Down shortcuts record, persist, repeat, and leave editable inputs alone', async () => {
      await settings({ initialDelay: 240, repeatInterval: 90 });
      const tab = await open('nested');
      await tapKey(tab, 'i');
      assert.equal(await tab.evaluate(readerY), 0);
      await tab.click('#settings');
      const popup = await eventually(() => browser.findTarget((target) =>
        target.type === 'page' && target.url.startsWith(`chrome-extension://${browser.id}/popup.html?tab=`)), 'shortcut settings window');
      const options = await browser.attach(popup.targetId);
      const shortcuts = async (up, down) => eventually(async () => {
        const saved = (await readSettings()).shortcuts;
        return saved?.up === up && saved?.down === down;
      }, `shortcuts saved: ${up}, ${down}`);
      const record = (direction) => options.evaluate(`(() => {
        const button = document.querySelector('#shortcut-${direction}');
        button.focus();
        button.click();
      })()`);
      await eventually(() => options.evaluate('!document.querySelector("#visibility").hidden'), 'settings to load');
      await record('down');
      await tapKey(options, 'i');
      await shortcuts(null, 'i');
      await record('up');
      await tapKey(options, 'i');
      assert.match(await options.evaluate('document.querySelector("#shortcut-status").textContent'), /already scrolls down/);
      await tapKey(options, 'Escape');
      await shortcuts(null, 'i');
      await record('up');
      await tapKey(options, 'k');
      await shortcuts('k', 'i');
      await browser.activate(tab);
      await tapKey(tab, 'i');
      await expectOffset(tab, readerY, 80);
      await tapKey(tab, 'k');
      await expectOffset(tab, readerY, 0);

      await tab.evaluate(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'i', code: 'KeyI', bubbles: true }))`);
      await sendKey(tab, 'i', 'keyDown', { modifiers: 2, text: undefined });
      await sendKey(tab, 'i', 'keyUp', { modifiers: 2 });
      assert.equal(await tab.evaluate(readerY), 0);

      await sendKey(tab, 'i', 'keyDown');
      await expectOffset(tab, readerY, 80);
      await sendKey(tab, 'i', 'keyDown', { autoRepeat: true });
      await expectOffset(tab, readerY, 80);
      await eventually(async () => await tab.evaluate(readerY) >= 240, 'custom key repeats while held');
      await sendKey(tab, 'i', 'keyUp');
      const stopped = await tab.evaluate(readerY);
      await wait(270);
      await expectOffset(tab, readerY, stopped);

      await tab.click('#notes', false);
      await tab.evaluate('document.querySelector("#notes").select()');
      await tapKey(tab, 'i');
      assert.equal(await tab.evaluate('document.querySelector("#notes").value'), 'i');
      await expectOffset(tab, readerY, stopped);
      await tab.click('#minimize');
      await tapKey(tab, 'k');
      await expectOffset(tab, readerY, stopped - 80);

      await tab.call('Page.reload');
      await eventually(() => tab.evaluate(`document.readyState === 'complete' && ${oneHost} === 0`), 'reload before reactivation');
      await tapKey(tab, 'i');
      assert.equal(await tab.evaluate(readerY), 0);
      await browser.trigger(tab);
      await tab.control('#restore');
      await tapKey(tab, 'i');
      await expectOffset(tab, readerY, 80);
      await browser.send('Target.activateTarget', { targetId: popup.targetId });
      await options.evaluate('document.querySelector("#clear-down").click()');
      await shortcuts('k', null);
      await eventually(() => options.evaluate('document.querySelector("#shortcut-down").textContent === "Unassigned"'), 'clear label');
      await record('up');
      await tapKey(options, 'Space');
      await shortcuts(' ', null);
      await eventually(() => options.evaluate('document.querySelector("#shortcut-up").textContent === "Space"'), 'Space label');
      await browser.activate(tab);
      await tapKey(tab, 'i');
      await expectOffset(tab, readerY, 80);
      await tapKey(tab, 'Space');
      await expectOffset(tab, readerY, 0);
      await tab.evaluate('document.querySelector("#ordinary").focus()');
      await tapKey(tab, 'Space');
      assert.equal(await tab.evaluate('fixture.ordinary'), 1);
      await browser.send('Target.closeTarget', { targetId: popup.targetId });
    });

    await suite.test('hands-free auto scroll moves the reader and stops on request, at the end, and when hidden', async () => {
      await settings({ scrollMode: 'keyboard' });
      const tab = await open('nested');
      await tab.click('#settings');
      const popup = await eventually(() => browser.findTarget((target) =>
        target.type === 'page' && target.url.startsWith(`chrome-extension://${browser.id}/popup.html?tab=`)), 'auto-scroll settings');
      const options = await browser.attach(popup.targetId);
      await eventually(() => options.evaluate('document.querySelector("#autoScrollSpeed").value === "120"'), 'default auto-scroll speed');
      await options.evaluate(`(() => {
        const input = document.querySelector('#autoScrollSpeed');
        input.value = '540';
        input.dispatchEvent(new Event('change', { bubbles: true }));
      })()`);
      await eventually(async () => (await readSettings()).autoScrollSpeed === 540, 'auto-scroll speed saved');
      await browser.send('Target.closeTarget', { targetId: popup.targetId });
      await browser.activate(tab);

      const stopped = async () => {
        const offset = await tab.evaluate(readerY);
        await wait(220);
        await expectOffset(tab, readerY, offset);
      };
      await tab.click('#auto');
      await eventually(async () => await tab.evaluate(readerY) >= 100, 'continuous movement without a held button');
      assert.equal(await tab.evaluate(y), 0);
      assert.equal(await tab.evaluate('fixture.keys.length'), 0);
      await tab.click('#auto');
      await stopped();
      const pausedAt = await tab.evaluate(readerY);
      await tab.click('#auto');
      await eventually(async () => await tab.evaluate(readerY) >= pausedAt + 60, 'resume from current position');
      await tapKey(tab, 'Escape');
      await stopped();

      const end = await tab.evaluate(`(() => {
        const reader=document.querySelector('#reader');
        const end=reader.scrollHeight-reader.clientHeight;
        reader.scrollTo({ top:end-60, behavior:'instant' });
        return end;
      })()`);
      await tab.click('#auto');
      await expectOffset(tab, readerY, end);
      await eventually(() => tab.box('#status'), 'auto-scroll end message');
      await tab.evaluate('document.querySelector("#reader").scrollTo({top:100,behavior:"instant"})');
      await stopped();

      await tab.click('#auto');
      await eventually(async () => await tab.evaluate(readerY) >= 150, 'start after reaching the end');
      await browser.trigger(tab);
      await eventually(async () => await tab.evaluate(oneHost) === 0, 'controller off');
      await stopped();
      await browser.trigger(tab);
      await tab.control('#auto');
      await stopped();
    });

    await suite.test('fullscreen, browser zoom, viewport resize, and restricted-page feedback', async () => {
      await settings({ position: { x: 10000, y: 10000 } });
      const tab = await open('nested');
      const inside = async () => {
        const viewport = await tab.evaluate('({w:visualViewport.width,h:visualViewport.height})');
        const box = await tab.box('section');
        return box && box.left >= -1 && box.top >= -1 && box.right <= viewport.w + 1 && box.bottom <= viewport.h + 1;
      };
      assert.ok(await inside());
      await tab.click('#fullscreen', false);
      await eventually(() => tab.evaluate(`document.fullscreenElement?.contains(document.querySelector('#${host}'))`), 'fullscreen host reparent');
      await tab.click('#down');
      await expectOffset(tab, readerY, 80);
      await tab.evaluate('document.exitFullscreen()');
      await eventually(() => tab.evaluate(`document.querySelector('#${host}').parentElement === document.documentElement`), 'leave fullscreen');

      const readerTabId = await worker.evaluate(`(async () => {
        const [tab] = await chrome.tabs.query({active:true,lastFocusedWindow:true});
        await chrome.tabs.setZoom(tab.id, 1.5);
        return tab.id;
      })()`);
      assert.equal(await worker.evaluate(`chrome.tabs.getZoom(${readerTabId})`), 1.5);
      await eventually(inside, 'controller inside zoomed viewport');
      await tab.call('Emulation.setDeviceMetricsOverride', { width: 430, height: 320, deviceScaleFactor: 1, mobile: false });
      await eventually(inside, 'controller inside resized viewport');
      if (process.env.MSC_HEADED === '1') {
        await tab.call('Emulation.clearDeviceMetricsOverride');
        const { windowId } = await browser.send('Browser.getWindowForTarget', { targetId: tab.targetId });
        await browser.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'fullscreen' } });
        await eventually(async () => (await browser.send('Browser.getWindowBounds', { windowId })).bounds.windowState === 'fullscreen',
          'browser-window fullscreen');
        await eventually(inside, 'controller inside fullscreen browser window');
        await browser.send('Browser.setWindowBounds', { windowId, bounds: { windowState: 'normal' } });
      }

      const restricted = await browser.page('chrome://version/');
      await browser.trigger(restricted);
      const activeId = await worker.evaluate('chrome.tabs.query({active:true,lastFocusedWindow:true}).then(([tab])=>tab.id)');
      await eventually(() => worker.evaluate(`chrome.action.getBadgeText({tabId:${activeId}}).then(text=>text==='!')`), 'restricted badge');
      assert.match(await worker.evaluate(`chrome.action.getTitle({tabId:${activeId}})`), /does not allow extensions/i);
      assert.equal(await restricted.evaluate(oneHost), 0);
    });

    assert.deepEqual(browser.errors, [], 'unexpected browser/extension JavaScript exceptions');
  });
}
