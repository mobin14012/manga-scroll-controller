import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';

const HOST = '#manga-scroll-controller-extension-host';

export function installedBrowser(name) {
  const override = process.env[`MSC_${name.toUpperCase()}_PATH`];
  if (override) return override;
  const application = name === 'Chrome'
    ? ['Google', 'Chrome', 'Application', 'chrome.exe']
    : ['BraveSoftware', 'Brave-Browser', 'Application', 'brave.exe'];
  return [process.env.ProgramFiles, process.env['ProgramFiles(x86)'], process.env.LOCALAPPDATA]
    .filter(Boolean).map((base) => join(base, ...application)).find(existsSync);
}

export async function eventually(check, description, timeout = 4000) {
  const deadline = Date.now() + timeout;
  do {
    try {
      const value = await check();
      if (value) return value;
    } catch (error) {
      if (Date.now() >= deadline) throw error;
    }
    await wait(25);
  } while (Date.now() < deadline);
  throw new Error(`Timed out: ${description}`);
}

export async function launchBrowser(executable, extensionPath) {
  const opencode = join(tmpdir(), 'opencode');
  const profile = await mkdtemp(join(existsSync(opencode) ? opencode : tmpdir(), 'msc-'));
  const args = [
    '--remote-debugging-pipe', '--enable-unsafe-extension-debugging', `--user-data-dir=${profile}`,
    '--no-first-run', '--no-default-browser-check', '--disable-background-networking',
    '--disable-sync', '--disable-component-update', '--disable-search-engine-choice-screen',
    '--disable-brave-welcome-screen', '--window-size=1120,850',
  ];
  if (process.env.MSC_HEADED !== '1') args.push('--headless=new');
  const child = spawn(executable, [...args, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe', 'pipe', 'pipe'] });
  const pending = new Map();
  const tabChildren = new Map();
  const errors = [];
  let nextId = 0;
  let buffer = '';
  let stderr = '';
  child.stderr.setEncoding('utf8');
  child.stderr.on('data', (data) => { stderr = (stderr + data).slice(-2000); });
  const exited = new Promise((resolve) => {
    child.once('close', resolve);
    child.once('error', resolve);
  });
  void exited.then(() => {
    for (const request of pending.values()) request.reject(new Error(`Browser exited: ${stderr}`));
  });
  child.stdio[3].on('error', () => {}); // A broken pipe is reported by the browser exit handler.
  child.stdio[4].setEncoding('utf8');
  child.stdio[4].on('data', (data) => {
    buffer += data;
    const lines = buffer.split('\0');
    buffer = lines.pop();
    for (const line of lines) {
      const message = JSON.parse(line);
      if (message.method === 'Runtime.exceptionThrown') {
        const { exceptionDetails } = message.params;
        errors.push(exceptionDetails.exception?.description ?? exceptionDetails.text);
      }
      if (message.method === 'Target.attachedToTarget' && message.params.targetInfo.type === 'page') {
        tabChildren.set(message.sessionId, message.params.targetInfo.targetId);
      }
      const request = pending.get(message.id);
      if (request) {
        if (message.error) request.reject(new Error(`${request.method}: ${message.error.message}`));
        else request.resolve(message.result);
      }
    }
  });

  function send(method, params = {}, sessionId) {
    const id = ++nextId;
    return new Promise((resolve, reject) => {
      const finish = (callback) => (value) => {
        clearTimeout(timer);
        pending.delete(id);
        callback(value);
      };
      const timer = setTimeout(() => finish(reject)(new Error(`CDP timeout: ${method}\n${stderr}`)), 6000);
      pending.set(id, { method, resolve: finish(resolve), reject: finish(reject) });
      child.stdio[3].write(`${JSON.stringify({ id, method, params, sessionId })}\0`);
    });
  }

  async function close() {
    try {
      await Promise.race([send('Browser.close'), wait(2000)]);
    } catch {
      // The browser may already have exited after a failed start.
    }
    if (await Promise.race([exited.then(() => false), wait(2000, true)])) child.kill();
    await exited;
    await rm(profile, { recursive: true, force: true, maxRetries: 6, retryDelay: 100 });
  }

  try {
    const { product } = await send('Browser.getVersion');
    const { id } = await send('Extensions.loadUnpacked', { path: extensionPath });

    async function attach(targetId) {
      const { sessionId } = await send('Target.attachToTarget', { targetId, flatten: true });
      const call = (method, params) => send(method, params, sessionId);
      await call('Runtime.enable');
      const evaluate = async (expression) => {
        const result = await call('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
        if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);
        return result.result.value;
      };
      return { call, evaluate, targetId };
    }

    async function page(url = 'about:blank') {
      const { targetId: actionId } = await send('Target.createTarget', { url: 'about:blank', forTab: true });
      const { sessionId } = await send('Target.attachToTarget', { targetId: actionId, flatten: true });
      await send('Target.setAutoAttach', {
        autoAttach: true, waitForDebuggerOnStart: false, flatten: true, filter: [{ type: 'page' }],
      }, sessionId);
      const targetId = await eventually(() => tabChildren.get(sessionId), 'page target inside new browser tab');
      const tab = await attach(targetId);
      let cursor = { x: 0, y: 0 };
      async function move(x, y, held = false) {
        cursor = { x, y };
        await tab.call('Input.dispatchMouseEvent', {
          type: 'mouseMoved', ...cursor, button: held ? 'left' : 'none', buttons: held ? 1 : 0,
        });
      }
      async function mouse(type) {
        await tab.call('Input.dispatchMouseEvent', {
          type, ...cursor, button: 'left', buttons: type === 'mousePressed' ? 1 : 0, clickCount: 1,
        });
      }
      async function center(selector) {
        const box = await tab.evaluate(`(() => {
          const {left, top, width, height} = document.querySelector(${JSON.stringify(selector)}).getBoundingClientRect();
          return {x:left+width/2,y:top+height/2};
        })()`);
        await move(box.x, box.y);
      }
      async function box(selector) {
        const { root } = await tab.call('DOM.getDocument', { depth: 1, pierce: true });
        const { nodeId } = await tab.call('DOM.querySelector', { nodeId: root.nodeId, selector: HOST });
        if (!nodeId) return null;
        const { node } = await tab.call('DOM.describeNode', { nodeId, depth: -1, pierce: true });
        const shadow = node.shadowRoots[0];
        const find = (descendant) => {
          if (selector === 'section' && descendant.nodeName === 'SECTION') return descendant;
          const index = descendant.attributes?.indexOf('id') ?? -1;
          if (index !== -1 && `#${descendant.attributes[index + 1]}` === selector) return descendant;
          for (const child of descendant.children ?? []) {
            const match = find(child);
            if (match) return match;
          }
        };
        const found = find(shadow);
        if (!found) return null;
        const result = await tab.call('DOM.getBoxModel', { backendNodeId: found.backendNodeId }).catch(() => null);
        if (!result) return null;
        const [left, top, right, , , bottom] = result.model.border;
        return { left, top, right, bottom, x: (left + right) / 2, y: (top + bottom) / 2 };
      }
      async function control(selector) {
        const rect = await eventually(() => box(selector), `control ${selector} to be visible`);
        await move(rect.x, rect.y);
        return rect;
      }
      async function click(selector, inController = true) {
        await (inController ? control(selector) : center(selector));
        await mouse('mousePressed');
        await mouse('mouseReleased');
      }
      async function goto(url) {
        await tab.call('Page.navigate', { url });
        await eventually(() => tab.evaluate(`location.href === ${JSON.stringify(url)} && document.readyState === 'complete'`), url);
      }
      await goto(url);
      return { ...tab, actionId, move, mouse, control, click, box, goto };
    }

    return {
      send, attach, id, page, close, errors, product,
      activate: (tab) => send('Target.activateTarget', { targetId: tab.targetId }),
      trigger: (tab) => send('Extensions.triggerAction', { id, targetId: tab.actionId }),
      findTarget: async (matches) => (await send('Target.getTargets')).targetInfos.find(matches),
    };
  } catch (error) {
    await close();
    throw error;
  }
}
