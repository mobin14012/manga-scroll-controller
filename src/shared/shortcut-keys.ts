const RESERVED = new Set([
  'Tab', 'Escape', 'Unidentified', 'Process', 'Compose', 'Dead',
  'Alt', 'AltGraph', 'Control', 'Shift', 'Meta', 'OS', 'Super', 'Hyper',
  'CapsLock', 'NumLock', 'ScrollLock', 'Fn', 'FnLock', 'Symbol', 'SymbolLock',
]);
const PRINTABLE = /^[^\p{C}\p{Z}]\p{M}*$/u;

export function normalizeShortcutKey(value: unknown): string | null {
  if (typeof value !== 'string' || value.length > 40 || RESERVED.has(value)) return null;
  if (value === ' ') return value;
  if (PRINTABLE.test(value)) return value.toLowerCase();
  return /^[A-Z][A-Za-z0-9]+$/.test(value) ? value : null;
}

export function shortcutKey(event: KeyboardEvent): string | null {
  if (!event.isTrusted || event.isComposing || event.ctrlKey || event.metaKey || event.altKey ||
      (event.shiftKey && !PRINTABLE.test(event.key))) return null;
  return normalizeShortcutKey(event.key);
}

export function shortcutLabel(key: string | null): string {
  if (key === null) return 'Unassigned';
  if (key === ' ') return 'Space';
  if (key.startsWith('Arrow')) return `${key.slice(5)} arrow`;
  return PRINTABLE.test(key) ? key.toUpperCase() : key.replace(/([a-z])([A-Z])/g, '$1 $2');
}
