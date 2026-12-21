import { DEFAULTS, LIMITS, saveSettings, watchSettings } from '../shared/settings.ts';
import type { Settings } from '../shared/settings.ts';
import { shortcutKey, shortcutLabel } from '../shared/shortcut-keys.ts';
import type { VisibilityResult } from '../shared/messages.ts';

const byId = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const form = byId<HTMLFormElement>('preferences');
const status = byId('save-status');
const modeNote = byId('mode-note');
const visibility = byId<HTMLButtonElement>('visibility');
const visibilityNote = byId('visibility-note');
const preset = byId<HTMLSelectElement>('preset');
const numbers = ['scrollDistance', 'initialDelay', 'repeatInterval', 'opacity', 'autoScrollSpeed'] as const;
const checks = ['autoRepeat', 'smoothScrolling'] as const;
const selects = ['scrollMode', 'theme', 'size'] as const;
const directions = ['up', 'down'] as const;
type ShortcutDirection = typeof directions[number];
const shortcutStatus = byId('shortcut-status');
let settings: Settings = { ...DEFAULTS };
let visible = false;
let saveRevision = 0;
let recording: ShortcutDirection | null = null;

const modeNotes = {
  direct: 'Scrolls the reading area directly. Recommended for most pages.',
  keyboard: 'Sends arrow-key events to compatible readers. These events are not physical keystrokes.',
  hybrid: 'Tries the reader’s arrow-key controls first, then scrolls directly if no movement is detected.',
};

function showOpacity(value: number): void {
  byId<HTMLOutputElement>('opacity-value').value = `${Math.round(value * 100)}%`;
}

function renderShortcuts(): void {
  for (const direction of directions) {
    const key = settings.shortcuts[direction];
    const button = byId<HTMLButtonElement>(`shortcut-${direction}`);
    const caption = recording === direction ? 'Press a key…' : shortcutLabel(key);
    button.textContent = caption;
    button.setAttribute('aria-label', `Scroll ${direction}: ${caption}`);
    button.toggleAttribute('data-recording', recording === direction);
    byId<HTMLButtonElement>(`clear-${direction}`).disabled = key === null;
  }
}

function recordShortcut(direction: ShortcutDirection | null, message = ''): void {
  recording = direction;
  shortcutStatus.textContent = message;
  renderShortcuts();
}

function render(preferences: Settings): void {
  settings = preferences;
  for (const key of [...numbers, ...selects]) {
    byId<HTMLInputElement | HTMLSelectElement>(key).value = String(settings[key]);
  }
  for (const key of checks) byId<HTMLInputElement>(key).checked = settings[key];
  const value = String(settings.scrollDistance);
  preset.value = [...preset.options].some((option) => option.value === value) ? value : '';
  byId<HTMLInputElement>('initialDelay').disabled = !settings.autoRepeat;
  byId<HTMLInputElement>('repeatInterval').disabled = !settings.autoRepeat;
  modeNote.textContent = modeNotes[settings.scrollMode];
  showOpacity(settings.opacity);
  for (const control of form.querySelectorAll<HTMLFieldSetElement | HTMLButtonElement>('fieldset, button')) {
    control.disabled = false;
  }
  renderShortcuts();
}

async function save(patch: Partial<Settings>, message = 'Saved'): Promise<void> {
  const request = ++saveRevision;
  status.textContent = 'Saving…';
  try {
    await saveSettings(patch);
    if (request === saveRevision) status.textContent = message;
  } catch {
    if (request === saveRevision) {
      render(settings);
      status.textContent = 'Could not save. Try again.';
    }
  }
}

for (const key of numbers) {
  const input = byId<HTMLInputElement>(key);
  const [min, max] = LIMITS[key];
  input.min = String(min);
  input.max = String(max);
  input.addEventListener('change', () => {
    const value = input.valueAsNumber;
    if (!input.validity.valid || !Number.isFinite(value)) {
      input.value = String(settings[key]);
      showOpacity(settings.opacity);
      status.textContent = `Enter a value from ${min} to ${max}.`;
      return;
    }
    void save({ [key]: value });
  });
}
byId<HTMLInputElement>('opacity').addEventListener('input', (event) => {
  showOpacity((event.currentTarget as HTMLInputElement).valueAsNumber);
});
for (const key of checks) {
  const input = byId<HTMLInputElement>(key);
  input.addEventListener('change', () => { void save({ [key]: input.checked }); });
}
for (const key of selects) {
  const input = byId<HTMLSelectElement>(key);
  input.addEventListener('change', () => { void save({ [key]: input.value }); });
}
preset.addEventListener('change', () => { void save({ scrollDistance: Number(preset.value) }); });
byId('reset-position').addEventListener('click', () => { void save({ position: null }, 'Position reset'); });
byId('reset-settings').addEventListener('click', () => {
  recordShortcut(null);
  void save(DEFAULTS, 'Defaults restored');
});
form.addEventListener('submit', (event) => event.preventDefault());

for (const direction of directions) {
  const button = byId<HTMLButtonElement>(`shortcut-${direction}`);
  button.addEventListener('click', () => {
    if (recording === direction) recordShortcut(null);
    else recordShortcut(direction, 'Press one key, or press Escape to cancel.');
  });
  button.addEventListener('blur', () => {
    if (recording === direction) recordShortcut(null);
  });
  byId(`clear-${direction}`).addEventListener('click', () => {
    recordShortcut(null);
    void save({ shortcuts: { ...settings.shortcuts, [direction]: null } }, `Scroll ${direction} shortcut cleared`);
  });
}

form.addEventListener('keydown', (event) => {
  if (!recording || !event.isTrusted || event.key === 'Tab') return;
  event.preventDefault();
  if (event.repeat) return;
  if (event.key === 'Escape') return recordShortcut(null, 'Key assignment canceled.');
  const key = shortcutKey(event);
  if (key === null) {
    shortcutStatus.textContent = 'Use a single key without Ctrl, Alt, or Windows/Command.';
    return;
  }
  const direction = recording;
  const other = direction === 'up' ? 'down' : 'up';
  if (settings.shortcuts[other] === key) {
    shortcutStatus.textContent = `${shortcutLabel(key)} already scrolls ${other}. Choose another key.`;
    return;
  }
  recordShortcut(null);
  void save({ shortcuts: { ...settings.shortcuts, [direction]: key } }, `Scroll ${direction} set to ${shortcutLabel(key)}`);
}, { capture: true });

const stopWatching = watchSettings((preferences) => {
  render(preferences);
  if (saveRevision === 0) status.textContent = 'Changes save automatically.';
}, () => { status.textContent = 'Could not load preferences. Reopen settings to try again.'; });
window.addEventListener('pagehide', stopWatching, { once: true });

const tab = new URLSearchParams(location.search).get('tab');
const tabId = tab === null ? NaN : Number(tab);
async function setVisibility(command: 'status' | 'show' | 'hide'): Promise<void> {
  visibility.disabled = true;
  try {
    const result: VisibilityResult = await chrome.runtime.sendMessage({ type: 'visibility', tabId, command });
    if ('error' in result) {
      visibilityNote.textContent = result.error;
      return;
    }
    visible = result.visible;
    visibilityNote.textContent = 'Applies to the page that opened these settings.';
    visibility.textContent = visible ? 'Hide controller' : 'Show controller';
    visibility.hidden = false;
  } catch {
    visibilityNote.textContent = 'This page is no longer available. Open settings from the controller again.';
  } finally {
    visibility.disabled = false;
  }
}
if (Number.isSafeInteger(tabId) && tabId >= 0) {
  visibility.addEventListener('click', () => { void setVisibility(visible ? 'hide' : 'show'); });
  void setVisibility('status');
}
