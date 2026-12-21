const demo = document.querySelector('.demo');
const reader = demo.querySelector('.reader');
const controls = demo.querySelector('.demo-controller');
const progress = demo.querySelector('progress');
const auto = controls.querySelector('[data-auto]');
let held = null;
let timer;
let autoTimer;

function step(direction) {
  reader.scrollBy({ top: direction * 80, behavior: 'instant' });
}

function stop() {
  if (!held) return;
  const { button, pointer } = held;
  held = null;
  clearTimeout(timer);
  if (button.hasPointerCapture(pointer)) button.releasePointerCapture(pointer);
}

function stopAuto() {
  clearInterval(autoTimer);
  autoTimer = undefined;
  auto.setAttribute('aria-pressed', 'false');
}

function updateProgress() {
  const range = reader.scrollHeight - reader.clientHeight;
  progress.value = range > 0 ? reader.scrollTop * 100 / range : 0;
}

auto.addEventListener('click', () => {
  if (autoTimer !== undefined) return stopAuto();
  stop();
  auto.setAttribute('aria-pressed', 'true');
  autoTimer = setInterval(() => {
    if (reader.scrollTop >= reader.scrollHeight - reader.clientHeight - 1) return stopAuto();
    reader.scrollBy({ top: 3, behavior: 'instant' });
  }, 25);
});

for (const button of controls.querySelectorAll('[data-step]')) {
  const direction = Number(button.dataset.step);
  button.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || held) return;
    stopAuto();
    button.setPointerCapture(event.pointerId);
    held = { button, pointer: event.pointerId };
    step(direction);
    const repeat = () => {
      step(direction);
      timer = setTimeout(repeat, 100);
    };
    timer = setTimeout(repeat, 350);
  });
  button.addEventListener('pointermove', (event) => {
    if (held?.pointer !== event.pointerId) return;
    const { left, right, top, bottom } = button.getBoundingClientRect();
    if (event.clientX < left || event.clientX > right || event.clientY < top || event.clientY > bottom) stop();
  });
  button.addEventListener('lostpointercapture', (event) => {
    if (held?.pointer === event.pointerId) stop();
  });
  button.addEventListener('click', (event) => {
    if (event.detail !== 0) return;
    stopAuto();
    step(direction);
  });
}

demo.addEventListener('keydown', (event) => {
  if (event.key === 'Escape') stopAuto();
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
  const key = event.key.toLowerCase();
  if (key !== 'k' && key !== 'i') return;
  event.preventDefault();
  stopAuto();
  step(key === 'k' ? -1 : 1);
});

for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (event) => {
    if (held?.pointer === event.pointerId) stop();
  }, { capture: true });
}
window.addEventListener('blur', stop);
window.addEventListener('blur', stopAuto);
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    stop();
    stopAuto();
  }
});
reader.addEventListener('wheel', stopAuto, { passive: true });
reader.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);
controls.hidden = false;
progress.hidden = false;
demo.querySelector('[data-demo-hint]').hidden = false;
updateProgress();
