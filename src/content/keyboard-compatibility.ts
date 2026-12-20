import { parentOf } from './scroll-target.ts';
import type { Direction } from './scroll-engine.ts';

const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="combobox"], [role="spinbutton"]';

export function isEditing(path: EventTarget[]): boolean {
  return document.designMode === 'on' || path.some((target) => target instanceof Element && target.matches(EDITABLE));
}

function usable(element: Element, host: HTMLElement): boolean {
  if (!element.isConnected || element === document.body || element === document.documentElement) return false;
  for (let ancestor: Element | null = element; ancestor; ancestor = parentOf(ancestor)) {
    if (ancestor === host || ancestor.matches(EDITABLE)) return false;
  }
  return true;
}

export class ReaderKeyboard {
  private previous: Element | null = null;

  constructor(private readonly host: HTMLElement) {}

  start(signal: AbortSignal): void {
    document.addEventListener('focusin', (event) => {
      if (event.isTrusted && !event.composedPath().includes(this.host)) this.rememberFocus();
    }, { signal, capture: true });
    this.rememberFocus();
  }

  rememberFocus(): void {
    let focused = document.activeElement;
    while (focused?.shadowRoot?.activeElement) focused = focused.shadowRoot.activeElement;
    if (focused && focused !== this.host && focused !== document.body && focused !== document.documentElement) {
      this.previous = usable(focused, this.host) ? focused : null;
    }
  }

  dispatch(direction: Direction, reader: Element | null): void {
    this.rememberFocus();
    // A body/document target still reaches ordinary bubbling reader listeners without sending keys to inputs.
    const target = this.previous && usable(this.previous, this.host)
      ? this.previous
      : reader && usable(reader, this.host) ? reader : document.body ?? document;
    const key = direction === 'down' ? 'ArrowDown' : 'ArrowUp';
    const init = { key, code: key, bubbles: true, cancelable: true, composed: true };
    target.dispatchEvent(new KeyboardEvent('keydown', init));
    target.dispatchEvent(new KeyboardEvent('keyup', init));
  }
}
