import type { Point } from '../shared/settings.ts';

export interface Viewport extends Point {
  width: number;
  height: number;
}

export function clampPosition(position: Point, viewport: Viewport, width: number, height: number): Point {
  return {
    x: Math.min(Math.max(position.x, viewport.x), viewport.x + Math.max(0, viewport.width - width)),
    y: Math.min(Math.max(position.y, viewport.y), viewport.y + Math.max(0, viewport.height - height)),
  };
}

const KEYS: Record<string, Point> = {
  ArrowUp: { x: 0, y: -16 },
  ArrowDown: { x: 0, y: 16 },
  ArrowLeft: { x: -16, y: 0 },
  ArrowRight: { x: 16, y: 0 },
};

export class DragManager {
  private drag: { pointer: number; offset: Point } | null = null;
  point: Point | null = null;

  constructor(
    private readonly handle: HTMLButtonElement,
    private readonly panel: HTMLElement,
    private readonly place: (point?: Point) => Point,
    private readonly save: (point: Point) => void,
    signal: AbortSignal,
  ) {
    const options = { signal };
    handle.addEventListener('pointerdown', (event) => {
      if (!event.isTrusted || !event.isPrimary || event.button !== 0 || this.drag) return;
      event.preventDefault();
      const rect = panel.getBoundingClientRect();
      try { handle.setPointerCapture(event.pointerId); } catch { return; }
      this.drag = {
        pointer: event.pointerId,
        offset: { x: event.clientX - rect.left, y: event.clientY - rect.top },
      };
      panel.dataset.dragging = '';
    }, options);
    handle.addEventListener('pointermove', (event) => {
      if (!event.isTrusted || this.drag?.pointer !== event.pointerId) return;
      this.point = place({ x: event.clientX - this.drag.offset.x, y: event.clientY - this.drag.offset.y });
    }, options);
    handle.addEventListener('pointerup', (event) => {
      if (event.isTrusted && this.drag?.pointer === event.pointerId) this.stop(true);
    }, options);
    for (const eventName of ['pointercancel', 'lostpointercapture'] as const) {
      handle.addEventListener(eventName, (event) => {
        if (event.isTrusted && this.drag?.pointer === event.pointerId) this.stop(false);
      }, options);
    }
    handle.addEventListener('keydown', (event) => {
      const delta = KEYS[event.key];
      if (!event.isTrusted || !Object.hasOwn(KEYS, event.key)) return;
      event.preventDefault();
      const { left, top } = panel.getBoundingClientRect();
      save(place({ x: left + delta.x, y: top + delta.y }));
    }, options);
  }

  stop(commit: boolean): void {
    if (!this.drag) return;
    const { pointer } = this.drag;
    const point = this.point;
    this.drag = this.point = null;
    delete this.panel.dataset.dragging;
    if (this.handle.hasPointerCapture(pointer)) this.handle.releasePointerCapture(pointer);
    if (point) {
      if (commit) this.save(point);
      else this.place();
    }
  }
}
