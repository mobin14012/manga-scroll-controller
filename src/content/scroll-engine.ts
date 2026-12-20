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

  constructor(
    private readonly targets: ScrollTargets,
    private readonly keyboard: ReaderKeyboard,
    private readonly host: HTMLElement,
    private readonly announce: (message: string) => void,
  ) {}

  step(direction: Direction, settings: Settings, repeated: boolean): void {
    if (!this.host.isConnected || document.hidden) return;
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
    const max = element
      ? element.scrollHeight - element.clientHeight
      : (document.documentElement?.scrollHeight ?? 0) - window.innerHeight;
    const offset = element?.scrollTop ?? window.scrollY;
    if (max <= 1) return this.announce('No scrollable area');
    if (direction === 'up' ? offset <= 0.5 : offset >= max - 0.5) {
      return this.announce(direction === 'up' ? 'Start of reading area' : 'End of reading area');
    }
    this.announce('');
    const smooth = settings.smoothScrolling && !repeated && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    const options: ScrollToOptions = { top: signedDistance(direction, settings.scrollDistance), left: 0, behavior: smooth ? 'smooth' : 'instant' };
    if (target === document.scrollingElement) window.scrollBy(options);
    else target.scrollBy(options);
  }
}
