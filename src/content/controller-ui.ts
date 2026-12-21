import styles from './styles.css';

const SVG = 'http://www.w3.org/2000/svg';
const ICONS = {
  up: 'm5 14 7-7 7 7',
  down: 'm5 10 7 7 7-7',
  auto: 'm8 5 11 7-11 7z',
  drag: 'M5 9h14M5 15h14',
  settings: 'M4 7h16M4 17h16M9 4v6m6 4v6',
  minimize: 'M6 12h12',
  restore: 'm7 9 5-5 5 5M7 15l5 5 5-5',
};

function button(icon: keyof typeof ICONS, label: string, text?: string): HTMLButtonElement {
  const control = document.createElement('button');
  control.type = 'button';
  control.id = icon;
  control.title = label;
  control.setAttribute('aria-label', label);
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(SVG, 'path');
  path.setAttribute('d', ICONS[icon]);
  svg.append(path);
  control.append(svg);
  if (text) control.append(text);
  return control;
}

export function createUI(host: HTMLElement) {
  const root = host.attachShadow({ mode: 'closed' });
  const sheet = new CSSStyleSheet();
  sheet.replaceSync(styles);
  root.adoptedStyleSheets = [sheet];

  const panel = document.createElement('section');
  panel.setAttribute('aria-label', 'Manga Scroll Controller');
  const expanded = document.createElement('div');
  expanded.id = 'expanded';
  const tools = document.createElement('div');
  tools.className = 'tools';

  const drag = button('drag', 'Move controller');
  drag.title = 'Drag to move, or use the arrow keys';
  const settings = button('settings', 'Open scroll settings');
  settings.setAttribute('aria-haspopup', 'dialog');
  const minimize = button('minimize', 'Minimize controller');
  minimize.setAttribute('aria-controls', expanded.id);
  const restore = button('restore', 'Restore scroll controller');
  restore.setAttribute('aria-controls', expanded.id);
  restore.setAttribute('aria-expanded', 'false');
  const up = button('up', 'Scroll up', 'UP');
  const down = button('down', 'Scroll down', 'DOWN');
  const auto = button('auto', 'Auto scroll', 'AUTO');
  function showAutoState(running: boolean): void {
    auto.setAttribute('aria-pressed', String(running));
    auto.title = running ? 'Stop auto scroll' : 'Start auto scroll';
    auto.querySelector('path')?.setAttribute('d', running ? 'M9 5v14m6-14v14' : ICONS.auto);
  }
  showAutoState(false);
  const status = document.createElement('div');
  status.id = 'status';
  status.className = 'status';
  status.setAttribute('role', 'status');
  status.hidden = true;

  tools.append(drag, settings, minimize);
  expanded.append(tools, up, down, auto, status);
  panel.append(expanded, restore);
  root.append(panel);
  // Isolate bubbling control events without interfering with ordinary page input.
  for (const event of ['pointerdown', 'pointerup', 'pointermove', 'pointercancel', 'click', 'dblclick',
    'mousedown', 'mouseup', 'keydown', 'keyup', 'touchstart', 'touchend', 'touchmove', 'wheel']) {
    panel.addEventListener(event, (input) => input.stopPropagation());
  }
  return { root, panel, expanded, status, drag, settings, minimize, restore, up, down, auto, showAutoState };
}
