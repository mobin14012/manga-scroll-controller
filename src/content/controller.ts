import { DEFAULTS, saveSettings, watchSettings } from '../shared/settings.ts';
import type { Point, Settings } from '../shared/settings.ts';
import { shortcutKey } from '../shared/shortcut-keys.ts';
import type { ControllerState } from '../shared/messages.ts';
import { createUI } from './controller-ui.ts';
import { clampPosition, DragManager } from './drag-manager.ts';
import { isEditing, ReaderKeyboard } from './keyboard-compatibility.ts';
import { PressRepeat } from './press-repeat.ts';
import { ScrollEngine } from './scroll-engine.ts';
import type { Direction } from './scroll-engine.ts';
import { ScrollTargets } from './scroll-target.ts';

class Controller {
  readonly host = document.createElement('div');
  private readonly lifecycle = new AbortController();
  private readonly ui = createUI(this.host);
  private readonly repeat = new PressRepeat();
  private readonly engine: ScrollEngine;
  private readonly drag: DragManager;
  private readonly unwatch: () => void;
  private settings: Settings = { ...DEFAULTS };
  private press: { pointer: number; button: HTMLButtonElement } | null = null;
  private heldKey: string | null = null;

  constructor() {
    this.host.id = 'manga-scroll-controller-extension-host';
    const { signal } = this.lifecycle;
    const options = { signal };
    const keyboard = new ReaderKeyboard(this.host);
    const targets = new ScrollTargets(this.host);
    this.engine = new ScrollEngine(targets, keyboard, this.host, (message) => this.announce(message), this.ui.showAutoState);
    this.drag = new DragManager(
      this.ui.drag, this.ui.panel, (point) => this.place(point), (position) => this.update({ position }), signal,
    );

    this.ui.panel.hidden = true;
    this.mount();
    targets.start(signal);
    keyboard.start(signal);
    this.bindScroll(this.ui.up, 'up');
    this.bindScroll(this.ui.down, 'down');
    this.bindShortcuts(signal);
    this.ui.auto.addEventListener('click', (event) => {
      if (!event.isTrusted) return;
      this.engine.cancel();
      this.stopPress();
      this.engine.toggleAuto(this.settings.autoScrollSpeed);
    }, options);
    for (const eventName of ['wheel', 'touchmove'] as const) {
      window.addEventListener(eventName, (event) => {
        if (event.isTrusted) this.engine.stopAuto();
      }, { signal, passive: true, capture: true });
    }
    window.addEventListener('keydown', (event) => {
      if (event.isTrusted && event.key === 'Escape') this.engine.stopAuto();
    }, { signal, capture: true });
    this.ui.minimize.addEventListener('click', (event) => {
      if (!event.isTrusted) return;
      this.pause();
      this.update({ minimized: true });
      this.ui.restore.focus({ preventScroll: true });
    }, options);
    this.ui.restore.addEventListener('click', (event) => {
      if (!event.isTrusted) return;
      this.update({ minimized: false });
      this.ui.down.focus({ preventScroll: true });
    }, options);
    this.ui.settings.addEventListener('click', (event) => {
      if (event.isTrusted) void this.openSettings();
    }, options);

    window.addEventListener('pointerup', (event) => {
      if (event.isTrusted && event.pointerId === this.press?.pointer) this.stopPress();
    }, { ...options, capture: true });
    window.addEventListener('pointercancel', (event) => {
      if (event.isTrusted && event.pointerId === this.press?.pointer) this.pause();
    }, { ...options, capture: true });
    window.addEventListener('blur', (event) => { if (event.isTrusted) this.pause(); }, options);
    window.addEventListener('pagehide', () => this.pause(), options);
    window.addEventListener('pageshow', () => this.mount(), options);
    document.addEventListener('visibilitychange', () => { if (document.hidden) this.pause(); }, options);
    document.addEventListener('fullscreenchange', () => { this.pause(); this.mount(); }, options);
    window.addEventListener('resize', () => this.place(), options);
    window.visualViewport?.addEventListener('resize', () => this.place(), options);
    window.visualViewport?.addEventListener('scroll', () => this.place(), options);

    this.unwatch = watchSettings((settings) => {
      const before = this.settings;
      if (settings.minimized !== before.minimized || settings.scrollMode !== before.scrollMode ||
          settings.autoRepeat !== before.autoRepeat || settings.scrollDistance !== before.scrollDistance ||
          settings.autoScrollSpeed !== before.autoScrollSpeed ||
          settings.initialDelay !== before.initialDelay || settings.repeatInterval !== before.repeatInterval ||
          settings.smoothScrolling !== before.smoothScrolling || settings.shortcuts.up !== before.shortcuts.up ||
          settings.shortcuts.down !== before.shortcuts.down) this.pause();
      this.settings = settings;
      this.ui.panel.hidden = false;
      this.render();
    }, () => {
      this.ui.panel.hidden = false;
      this.render();
      this.announce('Could not load settings');
    });
  }

  close(): void {
    this.pause();
    this.lifecycle.abort();
    this.unwatch();
    this.host.remove();
  }

  private mount(): void {
    const full = document.fullscreenElement;
    const parent = full && !full.matches('video, audio, iframe, img, object, embed, canvas')
      ? full : document.documentElement;
    if (parent && this.host.parentElement !== parent) parent.append(this.host);
    this.place();
  }

  private place(point = this.drag?.point ?? this.settings.position ?? undefined): Point {
    const view = window.visualViewport;
    const viewport = {
      x: view?.offsetLeft ?? 0, y: view?.offsetTop ?? 0,
      width: view?.width ?? window.innerWidth, height: view?.height ?? window.innerHeight,
    };
    const { panel } = this.ui;
    panel.style.maxWidth = `${Math.max(0, viewport.width)}px`;
    panel.style.maxHeight = `${Math.max(0, viewport.height)}px`;
    const { width, height } = panel.getBoundingClientRect();
    const position = clampPosition(point ?? {
      x: viewport.x + viewport.width - width - 20,
      y: viewport.y + (viewport.height - height) * 0.54,
    }, viewport, width, height);
    panel.style.left = `${position.x}px`;
    panel.style.top = `${position.y}px`;
    return position;
  }

  private update(patch: Partial<Omit<Settings, 'version'>>): void {
    this.settings = { ...this.settings, ...patch };
    this.render();
    void saveSettings(patch).catch(() => this.announce('Could not save settings'));
  }

  private render(): void {
    const { panel, expanded, restore } = this.ui;
    const { theme, size, opacity, minimized } = this.settings;
    panel.dataset.theme = theme;
    panel.dataset.size = size;
    panel.style.setProperty('--glass-opacity', String(opacity));
    panel.toggleAttribute('data-minimized', minimized);
    expanded.hidden = minimized;
    restore.hidden = !minimized;
    restore.setAttribute('aria-expanded', String(!minimized));
    this.place();
  }

  private announce(message: string): void {
    const { status, restore } = this.ui;
    if (status.textContent === message) return;
    status.hidden = !message;
    status.textContent = message;
    restore.title = message || 'Restore scroll controller';
    this.place();
  }

  private async openSettings(): Promise<void> {
    this.pause();
    try {
      const response = await chrome.runtime.sendMessage({ type: 'open-settings' });
      if (response?.ok) return;
    } catch {
      // The extension may have been reloaded since this document was activated.
    }
    this.announce('Could not open settings. Try reopening the controller.');
  }

  private bindScroll(button: HTMLButtonElement, direction: Direction): void {
    const options = { signal: this.lifecycle.signal };
    button.addEventListener('pointerdown', (event) => {
      if (!event.isTrusted || !event.isPrimary || event.button !== 0 || this.press || this.heldKey || this.drag.point) return;
      event.preventDefault();
      try { button.setPointerCapture(event.pointerId); } catch { return; }
      this.press = { pointer: event.pointerId, button };
      button.dataset.pressed = '';
      this.startPress(direction);
    }, options);
    button.addEventListener('pointermove', (event) => {
      if (!event.isTrusted || this.press?.pointer !== event.pointerId) return;
      const { left, right, top, bottom } = button.getBoundingClientRect();
      if ((event.buttons & 1) === 0 || event.clientX < left || event.clientX > right ||
          event.clientY < top || event.clientY > bottom) this.stopPress();
    }, options);
    for (const name of ['pointerleave', 'lostpointercapture'] as const) {
      button.addEventListener(name, (event) => {
        if (event.isTrusted && this.press?.pointer === event.pointerId) this.stopPress();
      }, options);
    }
    button.addEventListener('click', (event) => {
      if (event.isTrusted && event.detail === 0) this.engine.step(direction, this.settings, false);
    }, options);
  }

  private bindShortcuts(signal: AbortSignal): void {
    const options = { signal, capture: true };
    window.addEventListener('keydown', (event) => {
      const key = shortcutKey(event);
      if (key === null || this.ui.panel.hidden || !this.host.isConnected || document.hidden) return;
      const { up, down } = this.settings.shortcuts;
      const direction = key === up ? 'up' : key === down ? 'down' : null;
      if (!direction) return;
      const path = event.composedPath();
      if (isEditing(path)) return;
      if ((key === 'Enter' || key === ' ') && (path.includes(this.host) || path.some((target) =>
        target instanceof Element && target.matches('button, a[href], summary, [role="button"], [role="link"]')))) return;
      if (key.startsWith('Arrow') && this.ui.root.activeElement === this.ui.drag) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      if (event.repeat || this.heldKey || this.press || this.drag.point) return;
      this.heldKey = event.code || event.key;
      this.startPress(direction);
    }, options);
    window.addEventListener('keyup', (event) => {
      if (!event.isTrusted || this.heldKey !== (event.code || event.key)) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      this.stopPress();
    }, options);
    window.addEventListener('focusin', (event) => {
      if (this.heldKey && isEditing(event.composedPath())) this.stopPress();
    }, options);
  }

  private startPress(direction: Direction): void {
    this.repeat.start(this.settings, (repeated) => {
      if (!this.host.isConnected || document.hidden) this.pause();
      else this.engine.step(direction, this.settings, repeated);
    });
  }

  private stopPress(): void {
    this.heldKey = null;
    this.repeat.stop();
    this.engine.cancel(true);
    if (!this.press) return;
    const { pointer, button } = this.press;
    this.press = null;
    delete button.dataset.pressed;
    if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
  }

  private pause(): void {
    this.engine.stopAuto();
    this.engine.cancel();
    this.stopPress();
    this.drag.stop(false);
  }
}

// The marker lives in the extension's isolated JS world, rather than in page-owned markup.
const scope = globalThis as typeof globalThis & { mangaScrollControllerRegistered?: boolean };
if (!scope.mangaScrollControllerRegistered) {
  scope.mangaScrollControllerRegistered = true;
  let controller: Controller | undefined;
  let styled = false;
  chrome.runtime.onMessage.addListener((message, sender, respond) => {
    if (sender.id !== chrome.runtime.id || sender.tab ||
        !['status', 'toggle', 'show', 'hide'].includes(message?.command)) return;
    if (controller && !controller.host.isConnected) {
      controller.close();
      controller = undefined;
    }
    if (message.command !== 'status') {
      styled = true;
      const show = message.command === 'show' || message.command === 'toggle' && !controller;
      if (show && !controller && document.documentElement) controller = new Controller();
      if (!show && controller) {
        controller.close();
        controller = undefined;
      }
    }
    respond({ visible: Boolean(controller?.host.isConnected), styled } satisfies ControllerState);
  });
}
