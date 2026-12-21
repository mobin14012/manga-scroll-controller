import { normalizeShortcutKey } from './shortcut-keys.ts';

export interface Point {
  x: number;
  y: number;
}

export interface Settings {
  version: 1;
  scrollDistance: number;
  autoScrollSpeed: number;
  scrollMode: 'direct' | 'keyboard' | 'hybrid';
  autoRepeat: boolean;
  initialDelay: number;
  repeatInterval: number;
  smoothScrolling: boolean;
  position: Point | null;
  minimized: boolean;
  theme: 'dark' | 'light' | 'system';
  opacity: number;
  size: 'small' | 'normal' | 'large';
  shortcuts: Readonly<{ up: string | null; down: string | null }>;
}

export const DEFAULTS: Readonly<Settings> = Object.freeze({
  version: 1,
  scrollDistance: 80,
  autoScrollSpeed: 120,
  scrollMode: 'direct',
  autoRepeat: true,
  initialDelay: 350,
  repeatInterval: 100,
  smoothScrolling: false,
  position: null,
  minimized: false,
  theme: 'dark',
  opacity: 0.9,
  size: 'normal',
  shortcuts: Object.freeze({ up: null, down: null }),
});

export const LIMITS = {
  scrollDistance: [10, 1000],
  autoScrollSpeed: [25, 800],
  initialDelay: [150, 1500],
  repeatInterval: [50, 500],
  opacity: [0.75, 1],
} as const;

function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? value as Record<string, unknown>
    : {};
}

export function validateSettings(raw: unknown): Settings {
  const value = record(raw);
  // Unversioned/v0 settings used separate nullable coordinates and the same preference keys.
  if (value.version !== undefined && value.version !== 0 && value.version !== 1) {
    return { ...DEFAULTS };
  }
  const number = (key: keyof typeof LIMITS): number => {
    const input = value[key];
    const [min, max] = LIMITS[key];
    if (typeof input !== 'number' || !Number.isFinite(input) || input < min || input > max) {
      return DEFAULTS[key];
    }
    return key === 'opacity' ? Math.round(input * 100) / 100 : Math.round(input);
  };
  const option = <K extends 'scrollMode' | 'theme' | 'size'>(key: K, choices: Settings[K][]): Settings[K] => {
    const input = value[key] as Settings[K];
    return choices.includes(input) ? input : DEFAULTS[key];
  };
  const boolean = (key: 'autoRepeat' | 'smoothScrolling' | 'minimized'): boolean =>
    typeof value[key] === 'boolean' ? value[key] : DEFAULTS[key];
  const { x, y } = record(value.position);
  const shortcuts = record(value.shortcuts);
  const up = normalizeShortcutKey(shortcuts.up);
  const down = normalizeShortcutKey(shortcuts.down);
  const coordinate = (input: unknown): input is number =>
    typeof input === 'number' && Number.isFinite(input) && input >= 0 && input <= 100_000;

  return {
    version: 1,
    scrollDistance: number('scrollDistance'),
    autoScrollSpeed: number('autoScrollSpeed'),
    scrollMode: option('scrollMode', ['direct', 'keyboard', 'hybrid']),
    autoRepeat: boolean('autoRepeat'),
    initialDelay: number('initialDelay'),
    repeatInterval: number('repeatInterval'),
    smoothScrolling: boolean('smoothScrolling'),
    position: coordinate(x) && coordinate(y) ? { x, y } : null,
    minimized: boolean('minimized'),
    theme: option('theme', ['dark', 'light', 'system']),
    opacity: number('opacity'),
    size: option('size', ['small', 'normal', 'large']),
    shortcuts: { up, down: up === down ? null : down },
  };
}

export async function loadSettings(): Promise<Settings> {
  return validateSettings(await chrome.storage.local.get(Object.keys(DEFAULTS)));
}

export async function saveSettings(patch: Partial<Omit<Settings, 'version'>>): Promise<void> {
  const valid = validateSettings({ ...patch, version: 1 });
  const updates: Record<string, unknown> = { version: valid.version };
  for (const key of Object.keys(valid) as (keyof Settings)[]) {
    if (Object.hasOwn(patch, key)) updates[key] = valid[key];
  }
  // Write only the changed keys so a drag in one tab cannot overwrite a setting from another.
  await chrome.storage.local.set(updates);
}

export function watchSettings(onSettings: (settings: Settings) => void, onError: () => void): () => void {
  let revision = 0;
  const refresh = () => {
    const request = ++revision;
    void loadSettings().then(
      (settings) => { if (request === revision) onSettings(settings); },
      () => { if (request === revision) onError(); },
    );
  };
  const onChange: Parameters<typeof chrome.storage.onChanged.addListener>[0] = (changes, area) => {
    if (area === 'local' && Object.keys(changes).some((key) => Object.hasOwn(DEFAULTS, key))) refresh();
  };
  chrome.storage.onChanged.addListener(onChange);
  refresh();
  return () => {
    revision++;
    chrome.storage.onChanged.removeListener(onChange);
  };
}
