(() => {
  'use strict';
  const stage = document.querySelector('.visual-stage');
  const model = stage?.querySelector('[data-model]');
  const controls = document.querySelector('.showcase-controls');
  const hint = document.querySelector('.showcase-hint');
  const status = document.querySelector('[data-view-status]');
  if (!stage || !model || !controls || !hint || !status ||
      !window.CSS?.supports('transform-style', 'preserve-3d')) return;

  const initial = { x: 12, y: -19 };
  let x = initial.x, y = initial.y, drag = null, pending = 0;
  const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
  const paint = () => {
    pending = 0;
    model.style.setProperty('--rx', x.toFixed(1) + 'deg');
    model.style.setProperty('--ry', y.toFixed(1) + 'deg');
  };
  const requestPaint = () => { if (!pending) pending = requestAnimationFrame(paint); };
  const move = (nx, ny) => {
    x = clamp(nx, -27, 34);
    y = clamp(ny, -46, 46);
    requestPaint();
  };
  const announce = (reset = false) => {
    const horizontal = Math.round(y), vertical = Math.round(x);
    status.textContent = reset ? 'Vista original restablecida.' :
      'Vista: ' + (horizontal === 0 ? 'de frente' : Math.abs(horizontal) + ' grados a la ' + (horizontal < 0 ? 'izquierda' : 'derecha')) +
      ', ' + (vertical === 0 ? 'sin inclinación' : Math.abs(vertical) + ' grados de inclinación ' + (vertical < 0 ? 'hacia abajo' : 'hacia arriba')) + '.';
  };
  const turn = direction => {
    const offsets = { left: [0, -12], right: [0, 12], up: [9, 0], down: [-9, 0] };
    if (direction === 'reset') { move(initial.x, initial.y); announce(true); return; }
    const offset = offsets[direction];
    if (offset) { move(x + offset[0], y + offset[1]); announce(); }
  };

  stage.classList.add('is-interactive');
  stage.tabIndex = 0;
  stage.setAttribute('role', 'group');
  stage.setAttribute('aria-label', 'Muestrario tridimensional');
  stage.setAttribute('aria-describedby', 'showcase-hint');
  controls.hidden = false;
  hint.hidden = false;
  controls.addEventListener('click', event => {
    const button = event.target.closest('[data-turn]');
    if (button) turn(button.dataset.turn);
  });
  stage.addEventListener('keydown', event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    const direction = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Home: 'reset', Escape: 'reset' }[event.key];
    if (direction) { event.preventDefault(); turn(direction); }
  });

  stage.addEventListener('pointerdown', event => {
    if (drag || !event.isPrimary || event.button !== 0) return;
    drag = { id: event.pointerId, px: event.clientX, py: event.clientY, x, y, active: false };
    stage.setPointerCapture(event.pointerId);
  });
  stage.addEventListener('pointermove', event => {
    if (event.pointerId !== drag?.id) return;
    const dx = event.clientX - drag.px, dy = event.clientY - drag.py;
    if (!drag.active) {
      if (Math.hypot(dx, dy) < 6 || (event.pointerType === 'touch' && Math.abs(dx) < Math.abs(dy))) return;
      drag.active = true;
      stage.classList.add('is-dragging');
    }
    move(drag.x - dy * .30, drag.y + dx * .40);
  });
  const finish = event => {
    if (event.pointerId !== drag?.id) return;
    const moved = drag.active;
    drag = null;
    stage.classList.remove('is-dragging');
    if (moved) announce();
  };
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    stage.addEventListener(event, finish);
  }
})();
