import { ACTION_TITLE } from '../shared/messages.ts';
import type { ControllerCommand, ControllerState, VisibilityResult } from '../shared/messages.ts';

const pending = new Map<number, Promise<VisibilityResult>>();
const popupUrl = chrome.runtime.getURL('popup.html');
const restricted = 'This page does not allow extensions. Open a regular website and try again.';
const failed = 'Could not show the controller. Refresh the page and click the toolbar icon again.';

async function send(tabId: number, command: ControllerCommand, documentId?: string): Promise<ControllerState | undefined> {
  return chrome.tabs.sendMessage(tabId, { command }, documentId ? { documentId } : { frameId: 0 });
}

function eligible(url: string | undefined): boolean {
  if (!url) return false;
  const page = new URL(url);
  return ['http:', 'https:', 'file:'].includes(page.protocol) &&
    page.hostname !== 'chromewebstore.google.com' &&
    !(page.hostname === 'chrome.google.com' && page.pathname.startsWith('/webstore'));
}

async function feedback(tabId: number, text: string, title: string): Promise<void> {
  await Promise.allSettled([
    chrome.action.setBadgeText({ tabId, text }),
    chrome.action.setTitle({ tabId, title }),
  ]);
}

async function changeVisibility(tabId: number, command: ControllerCommand): Promise<VisibilityResult> {
  try {
    const tab = await chrome.tabs.get(tabId).catch(() => undefined);
    if (!tab) return { error: 'The reading tab has closed.' };
    const initial = await send(tabId, 'status').catch(() => undefined);
    if (command === 'status' || command === 'hide' && !initial?.visible) {
      return { visible: initial?.visible ?? false };
    }

    let documentId: string | undefined;
    if (!initial?.styled) {
      if (!eligible(tab.url)) return report(tabId, restricted);
      const [result] = await chrome.scripting.executeScript({
        target: { tabId, frameIds: [0] },
        files: ['controller.js'],
      });
      if (!result?.documentId) return report(tabId, failed);
      documentId = result.documentId;
      await chrome.scripting.insertCSS({
        target: { tabId, documentIds: [documentId] },
        files: ['host.css'],
        origin: 'USER',
      });
    }

    const state = await send(tabId, command, documentId);
    if (!state || (command === 'show' || command === 'toggle' && !initial?.visible) && !state.visible) {
      return report(tabId, failed);
    }
    await feedback(tabId, state.visible ? 'ON' : '', ACTION_TITLE);
    return { visible: state.visible };
  } catch (error) {
    const message = String(error);
    return report(tabId, /not allowed|cannot access|extensions gallery/i.test(message) ? restricted : failed);
  }
}

async function report(tabId: number, error: string): Promise<VisibilityResult> {
  await feedback(tabId, '!', error);
  return { error };
}

function enqueue(tabId: number, command: ControllerCommand): Promise<VisibilityResult> {
  const result = (pending.get(tabId) ?? Promise.resolve()).then(() => changeVisibility(tabId, command));
  pending.set(tabId, result);
  void result.then(() => { if (pending.get(tabId) === result) pending.delete(tabId); });
  return result;
}

chrome.action.onClicked.addListener((tab) => {
  if (tab.id !== undefined) void enqueue(tab.id, 'toggle');
});

chrome.tabs.onUpdated.addListener((tabId, change) => {
  if (change.status === 'loading') void feedback(tabId, '', ACTION_TITLE);
});

chrome.runtime.onMessage.addListener((message, sender, respond) => {
  if (sender.id !== chrome.runtime.id) return;
  if (message?.type === 'open-settings' && sender.frameId === 0 && sender.tab?.id !== undefined) {
    const url = `${popupUrl}?tab=${sender.tab.id}`;
    void chrome.windows.create({ url, type: 'popup', width: 440, height: 760 }).then(
      () => respond({ ok: true }),
      () => respond({ ok: false }),
    );
    return true;
  }

  if (message?.type !== 'visibility' || !sender.url ||
      sender.url.split(/[?#]/, 1)[0] !== popupUrl ||
      !Number.isInteger(message.tabId) || message.tabId < 0 ||
      !['status', 'show', 'hide'].includes(message.command)) return;
  void enqueue(message.tabId, message.command).then(respond);
  return true;
});
