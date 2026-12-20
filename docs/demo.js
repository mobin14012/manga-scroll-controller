const demo = document.querySelector('.demo');
const reader = demo.querySelector('.reader');
const controls = demo.querySelector('.demo-controller');
const progress = demo.querySelector('progress');
let held = null;
let timer;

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

function updateProgress() {
  const range = reader.scrollHeight - reader.clientHeight;
  progress.value = range > 0 ? reader.scrollTop * 100 / range : 0;
}

for (const button of controls.querySelectorAll('button')) {
  const direction = Number(button.dataset.step);
  button.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.button !== 0 || held) return;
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
    if (event.detail === 0) step(direction);
  });
}

demo.addEventListener('keydown', (event) => {
  if (event.ctrlKey || event.altKey || event.metaKey || event.isComposing) return;
  const key = event.key.toLowerCase();
  if (key !== 'k' && key !== 'i') return;
  event.preventDefault();
  step(key === 'k' ? -1 : 1);
});

for (const type of ['pointerup', 'pointercancel']) {
  window.addEventListener(type, (event) => {
    if (held?.pointer === event.pointerId) stop();
  }, { capture: true });
}
window.addEventListener('blur', stop);
document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
reader.addEventListener('scroll', updateProgress, { passive: true });
window.addEventListener('resize', updateProgress);
controls.hidden = false;
progress.hidden = false;
demo.querySelector('[data-demo-hint]').hidden = false;
updateProgress();
