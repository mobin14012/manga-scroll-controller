export type ReadingTarget = Element | Window;

const OVERFLOW = new Set(['auto', 'scroll', 'hidden', 'overlay']);
const CHROME = 'nav, aside, [role="navigation"], [role="menu"], [role="listbox"], [role="toolbar"], input, textarea, select, [contenteditable]:not([contenteditable="false"])';

export function parentOf(element: Element): Element | null {
  const root = element.getRootNode();
  return element.parentElement ?? (root instanceof ShadowRoot ? root.host : null);
}

export function visibleArea(rect: Pick<DOMRect, 'left' | 'right' | 'top' | 'bottom'>, width: number, height: number): number {
  const x = Math.min(width, rect.right) - Math.max(0, rect.left);
  const y = Math.min(height, rect.bottom) - Math.max(0, rect.top);
  return x >= 48 && y >= 48 ? x * y : 0;
}

export function readingArea(element: Element, host: HTMLElement): number {
  if (element === host || !element.isConnected || element === document.scrollingElement ||
      element.clientWidth < 128 || element.clientHeight < 96 ||
      element.scrollHeight - element.clientHeight <= 1) return 0;
  // Body overflow can be propagated to the viewport when the root itself does not specify it.
  if (element === document.body && getComputedStyle(document.documentElement).overflowY === 'visible') return 0;

  if (!OVERFLOW.has(getComputedStyle(element).overflowY) ||
      !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })) return 0;
  for (let ancestor: Element | null = element; ancestor; ancestor = parentOf(ancestor)) {
    if (ancestor === host || ancestor.matches(CHROME)) return 0;
  }
  return visibleArea(element.getBoundingClientRect(), window.innerWidth, window.innerHeight);
}

function scrollAncestor(element: Element | null, host: HTMLElement): Element | null {
  for (let current = element; current; current = parentOf(current)) {
    if (readingArea(current, host)) return current;
  }
  return null;
}

function largestReader(host: HTMLElement): Element | null {
  const scopes: (Document | ShadowRoot)[] = [document];
  let best: Element | null = null;
  let bestArea = 0;
  for (const scope of scopes) {
    for (const element of scope.querySelectorAll('*')) {
      if (element.shadowRoot) scopes.push(element.shadowRoot);
      const area = readingArea(element, host);
      if (area > bestArea) {
        best = element;
        bestArea = area;
      }
    }
  }
  return best;
}

export class ScrollTargets {
  private active: Element | null = null;
  private interaction: Element | null = null;
  private cached: Element | null = null;
  private dirty = true;
  private lastScan = -Infinity;
  private route = location.href;
  private scrollIntentUntil = 0;

  constructor(private readonly host: HTMLElement) {}

  start(signal: AbortSignal): void {
    const options = { signal, capture: true, passive: true };
    const fromPage = (event: Event) =>
      event.isTrusted && !event.composedPath().includes(this.host);
    const remember = (event: Event) => {
      if (!fromPage(event)) return;
      this.checkRoute();
      const element = event.composedPath()[0];
      if (!(element instanceof Element)) return;
      this.interaction = element;
      // Subsequent native scroll events reveal which ancestor actually consumed a gesture.
      this.scrollIntentUntil = performance.now() + 900;
      this.active = scrollAncestor(element, this.host) ?? this.active;
    };
    document.addEventListener('pointerdown', remember, options);
    document.addEventListener('wheel', remember, options);
    document.addEventListener('touchstart', remember, options);
    document.addEventListener('scroll', (event) => {
      if (!fromPage(event) || performance.now() > this.scrollIntentUntil) return;
      const element = event.target === document ? document.scrollingElement : event.target;
      if (element instanceof Element) {
        if (element === document.scrollingElement && element.scrollHeight > element.clientHeight + 1) {
          this.active = element;
        } else if (readingArea(element, this.host)) {
          this.active = element;
        }
      }
    }, options);
    window.addEventListener('resize', () => { this.dirty = true; }, options);
    window.addEventListener('pageshow', () => this.reset(), options);

    // Observe structural and visibility changes only while mounted; defer discovery until a press.
    const changes = new MutationObserver(() => { this.dirty = true; });
    changes.observe(document.documentElement, {
      childList: true, subtree: true, attributes: true,
      attributeFilter: ['class', 'style', 'hidden', 'aria-hidden', 'open'],
    });
    document.addEventListener('load', () => { this.dirty = true; }, options);
    signal.addEventListener('abort', () => { changes.disconnect(); this.reset(); }, { once: true });
  }

  get(): ReadingTarget {
    this.checkRoute();
    const root = document.scrollingElement;
    if (this.active === root && root && root.scrollHeight - root.clientHeight > 1) return root;
    if (this.active && readingArea(this.active, this.host)) return this.active;
    this.active = null;
    if (this.interaction?.isConnected) {
      this.active = scrollAncestor(this.interaction, this.host);
      if (this.active) return this.active;
    } else {
      this.interaction = null;
    }

    if (this.cached && !readingArea(this.cached, this.host)) {
      this.cached = null;
      this.lastScan = -Infinity;
      this.dirty = true;
    }
    // Active readers never require a scan; busy documents can only invalidate discovery periodically.
    const now = performance.now();
    if (this.dirty && now - this.lastScan >= 300) {
      this.cached = largestReader(this.host);
      this.lastScan = now;
      this.dirty = false;
    }
    return this.cached ?? root ?? window;
  }

  private checkRoute(): void {
    if (this.route !== location.href) {
      this.route = location.href;
      this.reset();
    }
  }

  private reset(): void {
    this.active = this.interaction = this.cached = null;
    this.scrollIntentUntil = 0;
    this.lastScan = -Infinity;
    this.dirty = true;
  }
}
