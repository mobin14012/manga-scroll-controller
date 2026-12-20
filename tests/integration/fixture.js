const params = new URLSearchParams(location.search);
const kind = params.get('kind') ?? 'long';
const stage = document.getElementById('stage');
const notes = document.getElementById('notes');
const status = window.fixture = { kind, keys: [], inputKeys: 0, ordinary: 0 };

function sheets(node, prefix = 'Panel') {
  for (let index = 1; index <= 20; index++) {
    const article = document.createElement('article');
    article.className = 'sheet';
    article.textContent = `${prefix} ${index}`;
    node.append(article);
  }
  return node;
}

function reader(id, extraClass = '') {
  const node = document.createElement('div');
  node.id = id;
  node.className = `reader ${extraClass}`;
  node.tabIndex = 0;
  return sheets(node);
}

function decoy(tag, className) {
  const node = document.createElement(tag);
  node.className = className;
  stage.append(sheets(node, 'Decoy'));
}

if (kind === 'long' || kind === 'body') sheets(stage);
if (kind === 'body') document.documentElement.classList.add('body-scroller');
if (kind === 'images') {
  for (let index = 1; index <= 3; index++) {
    const image = document.createElement('img');
    image.className = 'manga';
    image.src = '/panel.svg';
    image.alt = `Manga test panel ${index}`;
    image.width = 450;
    image.height = 1400;
    stage.append(image);
  }
}
if (['nested', 'hidden', 'spa', 'keyboard', 'input'].includes(kind)) {
  stage.append(reader('reader', kind === 'hidden' ? 'hidden-scroll' : ''));
  decoy('div', 'decoy offscreen');
  decoy('nav', 'decoy nav');
  decoy('div', 'tiny');
  if (kind === 'nested') decoy('div', 'secondary');
}
if (kind === 'translate') {
  const container = document.createElement('div');
  container.className = 'translate-reader';
  const page = document.createElement('article');
  page.id = 'translated';
  page.className = 'sheet';
  page.textContent = 'A custom reader that moves without changing scroll offsets';
  container.append(page);
  stage.append(container);
  sheets(stage, 'Below the custom reader');
}
document.getElementById('ordinary').addEventListener('click', () => status.ordinary++);
document.getElementById('chapter').addEventListener('click', () => {
  history.pushState(null, '', `${location.pathname}${location.search}#chapter-2`);
  stage.replaceChildren(reader('reader-next'));
});
document.getElementById('fullscreen').addEventListener('click', () => {
  if (document.fullscreenElement) void document.exitFullscreen();
  else void stage.requestFullscreen();
});
notes.addEventListener('keydown', () => status.inputKeys++);
for (const type of ['keydown', 'keyup']) {
  document.addEventListener(type, (event) => {
    if (!event.key.startsWith('Arrow')) return;
    status.keys.push({ type, key: event.key, code: event.code, trusted: event.isTrusted, target: event.target.id });
    if (type !== 'keydown' || params.has('ignore')) return;
    const sign = event.key === 'ArrowDown' ? 1 : -1;
    if (kind === 'keyboard' || kind === 'input') {
      setTimeout(() => document.getElementById('reader').scrollBy({ top: sign * 36, behavior: 'instant' }), 36);
    }
    if (kind === 'translate') {
      setTimeout(() => document.getElementById('translated').style.transform = `translateY(${sign * -36}px)`, 36);
    }
  });
}
