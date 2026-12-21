import type { Settings } from '../shared/settings.ts';
import { parentOf } from './scroll-target.ts';
import type { ReadingTarget, ScrollTargets } from './scroll-target.ts';
import type { ReaderKeyboard } from './keyboard-compatibility.ts';

export type Direction = 'up' | 'down';
const HYBRID_WAIT = 110;

export function signedDistance(direction: Direction, distance: number): number {
  return direction === 'down' ? distance : -distance;
}

function scroller(target: ReadingTarget): Element | null {
  return target instanceof Element ? target : document.scrollingElement;
}

function scrollEnd(element: Element | null): number {
  return element
    ? element.scrollHeight - element.clientHeight
    : (document.documentElement?.scrollHeight ?? 0) - window.innerHeight;
}

function move(target: ReadingTarget, top: number, behavior: ScrollBehavior = 'instant'): void {
  const destination = target === document.scrollingElement ? window : target;
  destination.scrollBy({ top, left: 0, behavior });
}

function anchorAt(reader: Element | null, host: HTMLElement) {
  const rect = reader && reader !== document.scrollingElement ? reader.getBoundingClientRect() : null;
  const left = Math.max(0, rect?.left ?? 0);
  const top = Math.max(0, rect?.top ?? 0);
  const x = (left + Math.min(window.innerWidth - 1, rect?.right ?? window.innerWidth)) / 2;
  const y = (top + Math.min(window.innerHeight - 1, rect?.bottom ?? window.innerHeight)) / 2;
  const element = document.elementsFromPoint(x, y).find((candidate) => candidate !== host);
  return { x, y, element, rect: element?.getBoundingClientRect() };
}

function observeMovement(target: ReadingTarget, host: HTMLElement): () => boolean {
  const reader = scroller(target);
  const offsets = new Map<Element, number>();
  for (let element = reader; element; element = parentOf(element)) {
    offsets.set(element, element.scrollTop);
  }
  const root = document.scrollingElement;
  if (root && !offsets.has(root)) offsets.set(root, root.scrollTop);
  const { x, y, element, rect } = anchorAt(reader, host);
  const scrollY = window.scrollY;
  return () => {
    if (Math.abs(window.scrollY - scrollY) > 0.5) return true;
    for (const [candidate, offset] of offsets) {
      if (!candidate.isConnected || Math.abs(candidate.scrollTop - offset) > 0.5) return true;
    }
    if (!element || !rect) return false;
    // A reader may translate its panels or replace its chapter without changing any scroll offset.
    const now = element.getBoundingClientRect();
    return !element.isConnected || Math.abs(now.top - rect.top) > 0.5 ||
      Math.abs(now.left - rect.left) > 0.5 ||
      document.elementsFromPoint(x, y).find((candidate) => candidate !== host) !== element;
  };
}

export class ScrollEngine {
  private pending: { timer: number; repeated: boolean } | null = null;
  private readonly clicks: { direction: Direction; settings: Settings }[] = [];
  private autoFrame: number | null = null;

  constructor(
    private readonly targets: ScrollTargets,
    private readonly keyboard: ReaderKeyboard,
    private readonly host: HTMLElement,
    private readonly announce: (message: string) => void,
    private readonly showAutoState: (running: boolean) => void,
  ) {}

  toggleAuto(speed: number): void {
    if (this.autoFrame !== null) {
      this.stopAuto();
      return;
    }
    if (!this.host.isConnected || document.hidden) return;
    const target = this.targets.get();
    const element = scroller(target);
    const route = location.href;
    let offset = element?.scrollTop ?? window.scrollY;
    const end = scrollEnd(element);
    if (end <= 1) return this.announce('No scrollable area');
    if (offset >= end - 0.5) return this.announce('End of reading area');

    let previousFrame = performance.now();
    let lastMovement = previousFrame;
    let remaining = 0;
    const finish = (message: string) => {
      this.stopAuto();
      this.announce(message);
    };
    const animate = (time: number) => {
      if (!this.host.isConnected || document.hidden || route !== location.href || element?.isConnected === false) {
        this.stopAuto();
        return;
      }
      const current = element?.scrollTop ?? window.scrollY;
      if (current >= scrollEnd(element) - 0.5) return finish('End of reading area');
      if (current > offset) lastMovement = time;
      else if (time - lastMovement > 400) return finish('Auto scroll could not move this page');
      offset = current;
      // Keep fractional distance at low speeds and avoid jumping after a stalled frame.
      remaining += speed * Math.max(0, Math.min(50, time - previousFrame)) / 1000;
      previousFrame = time;
      const pixels = Math.floor(remaining);
      if (pixels > 0) {
        move(target, pixels);
        remaining -= pixels;
      }
      this.autoFrame = requestAnimationFrame(animate);
    };
    this.announce('');
    this.showAutoState(true);
    this.autoFrame = requestAnimationFrame(animate);
  }

  stopAuto(): void {
    if (this.autoFrame === null) return;
    cancelAnimationFrame(this.autoFrame);
    this.autoFrame = null;
    this.showAutoState(false);
  }

  step(direction: Direction, settings: Settings, repeated: boolean): void {
    if (!this.host.isConnected || document.hidden) return;
    this.stopAuto();
    const target = this.targets.get();
    if (settings.scrollMode === 'direct') {
      this.direct(target, direction, settings, repeated);
      return;
    }
    const reader = scroller(target);
    if (settings.scrollMode === 'keyboard') {
      this.announce('');
      this.keyboard.dispatch(direction, reader);
      return;
    }

    if (this.pending) {
      // Keep distinct clicks, but don't dispatch another key before the previous result is known.
      if (!repeated && this.clicks.length < 6) this.clicks.push({ direction, settings });
      return;
    }
    const moved = observeMovement(target, this.host);
    const route = location.href;
    this.announce('');
    this.pending = {
      repeated,
      timer: window.setTimeout(() => {
        this.pending = null;
        if (!this.host.isConnected || document.hidden || route !== location.href) {
          this.clicks.length = 0;
          return;
        }
        if (!moved()) this.direct(this.targets.get(), direction, settings, repeated);
        this.nextClick();
      }, HYBRID_WAIT),
    };
    this.keyboard.dispatch(direction, reader);
  }

  private nextClick(): void {
    const click = this.clicks.shift();
    if (click) this.step(click.direction, click.settings, false);
  }

  cancel(repeatsOnly = false): void {
    if (!repeatsOnly) this.clicks.length = 0;
    if (!this.pending || (repeatsOnly && !this.pending.repeated)) return;
    clearTimeout(this.pending.timer);
    this.pending = null;
    if (repeatsOnly) this.nextClick();
  }

  private direct(target: ReadingTarget, direction: Direction, settings: Settings, repeated: boolean): void {
    const element = scroller(target);
    const max = scrollEnd(element);
    const offset = element?.scrollTop ?? window.scrollY;
    if (max <= 1) return this.announce('No scrollable area');
    if (direction === 'up' ? offset <= 0.5 : offset >= max - 0.5) {
      return this.announce(direction === 'up' ? 'Start of reading area' : 'End of reading area');
    }
    this.announce('');
    const smooth = settings.smoothScrolling && !repeated && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    move(target, signedDistance(direction, settings.scrollDistance), smooth ? 'smooth' : 'instant');
  }
}
