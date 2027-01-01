// Movimientos de show (con Motion). Si Motion no carga o la persona pidió "reducir movimiento",
// todo sigue funcionando igual, solo que sin estas animaciones.
let M = null;
const ready = import('../vendor/motion.js').then(m => { M = m; return m; }).catch(() => null);
export const fxReady = ready;
const reduced = () => { try { return matchMedia('(prefers-reduced-motion: reduce)').matches; } catch { return false; } };
const on = () => !!M && !reduced();
const count = () => { globalThis.__fxRuns = (globalThis.__fxRuns || 0) + 1; };

/** 1. Carta cantada: se voltea con resorte y "azota" en la mesa. Devuelve true si animó. */
export function slamFlip(flip, slot) {
  if (!on() || !flip?.isConnected) return false;
  count();
  flip.style.transition = 'none';
  M.animate(flip, { rotateY: [0, 180] }, { type: M.spring, stiffness: 210, damping: 17, mass: 0.9 });
  M.animate(slot, { scale: [1.18, 0.94, 1.03, 1], y: [-26, 4, 0, 0] }, { duration: 0.55, ease: 'easeOut' });
  return true;
}

/** 3. Botella: se agita cada vez más rápido durante `ms` y al final da un brinquito. */
export function shakeBottle(el, ms = 2000, from = 0) {
  if (!on() || !el?.isConnected) return;
  count();
  const left = Math.max(0.1, (ms - from) / 1000);
  // Fotogramas cada vez más juntos = cada vez más rápido.
  const n = 14, times = [], rot = [], y = [];
  for (let i = 0; i <= n; i++) { const t = 1 - Math.pow(1 - i / n, 1.8); times.push(t); rot.push(i === n ? 0 : (i % 2 ? 1 : -1) * (8 + i * 1.6)); y.push(i === n ? 0 : -4 - i * 0.6); }
  M.animate(el, { rotate: rot, y }, { duration: left, times, ease: 'easeInOut' });
}

/** Aparición de la pantalla de reventar (resorte). */
export function popIn(card) {
  if (!on() || !card?.isConnected) return;
  count();
  M.animate(card, { scale: [0.6, 1], opacity: [0, 1] }, { type: M.spring, stiffness: 320, damping: 20 });
}

/** 4. Reventar: el globo se infla y explota en pedacitos de su color. */
export function inflatePop(balloon, color) {
  if (!on() || !balloon?.isConnected) return;
  count();
  M.animate(balloon, { scale: [1, 1.35, 0], opacity: [1, 1, 0] }, { duration: 0.35, times: [0, 0.75, 1], ease: 'easeIn' });
  setTimeout(() => burst(balloon, color), 260);
}

/** Pedacitos que salen volando desde el centro de `el`. */
export function burst(el, color, pieces = 16) {
  if (!on() || !el?.isConnected) return;
  count();
  const r = el.getBoundingClientRect(); const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
  for (let i = 0; i < pieces; i++) {
    const d = document.createElement('i'); d.className = 'fx-bit'; d.style.cssText = `left:${cx}px;top:${cy}px;background:${color}`;
    document.body.appendChild(d);
    const a = (i / pieces) * Math.PI * 2 + Math.random() * 0.4, dist = 60 + Math.random() * 90;
    M.animate(d, { x: [0, Math.cos(a) * dist], y: [0, Math.sin(a) * dist + 40], rotate: [0, Math.random() * 540 - 270], opacity: [1, 1, 0], scale: [1, 0.6] }, { duration: 0.75 + Math.random() * 0.3, ease: 'easeOut' })
      .then(() => d.remove(), () => d.remove());
  }
}

/** 5. Ganador: confeti, el podio sube por escalones (3.º, 2.º y 1.º) y los avatares caen con rebote. */
export function celebrate(root) {
  if (!on() || !root?.isConnected) return;
  count();
  const places = [3, 2, 1].map(n => root.querySelector(`#podium .place[data-place="${n}"]`)).filter(Boolean);
  places.forEach((p, i) => {
    const step = p.querySelector('.step'); const av = p.querySelector('.avatar');
    if (step) M.animate(step, { scaleY: [0, 1] }, { delay: 0.15 + i * 0.45, type: M.spring, stiffness: 180, damping: 14 });
    if (step) step.style.transformOrigin = 'bottom';
    if (av) M.animate(av, { y: [-120, 0], opacity: [0, 1] }, { delay: 0.35 + i * 0.45, type: M.spring, stiffness: 260, damping: 12 });
  });
  const cs = getComputedStyle(document.documentElement);
  const colors = ['--primary', '--secondary', '--gold', '--tertiary'].map(v => cs.getPropertyValue(v).trim()).filter(Boolean).concat(['#E53935', '#FDD835', '#1E88E5', '#43A047']);
  const W = innerWidth, H = innerHeight;
  for (let i = 0; i < 70; i++) {
    const d = document.createElement('i'); d.className = 'fx-confetti';
    d.style.cssText = `left:${Math.random() * W}px;top:-20px;background:${colors[i % colors.length]};width:${6 + Math.random() * 6}px;height:${10 + Math.random() * 8}px`;
    document.body.appendChild(d);
    M.animate(d, { y: [0, H + 40], x: [0, (Math.random() - 0.5) * 160], rotate: [0, Math.random() * 720 - 360] }, { duration: 2.2 + Math.random() * 1.6, delay: Math.random() * 0.9 + 0.8, ease: 'easeIn' })
      .then(() => d.remove(), () => d.remove());
  }
}

let lastWin = null;
/** Celebra una sola vez por partida (la pantalla se vuelve a dibujar con cada cambio de la sala). */
export function celebrateOnce(root, key) { if (lastWin === key) return; lastWin = key; celebrate(root); }

// ===== Detalles de interfaz (ideas de animate-ui, hechas aquí con Motion) =====

/** Pestañas: una píldora se desliza de la opción anterior a la elegida. */
export function slidePill(seg, from, to) {
  if (!seg) return;
  let pill = seg.querySelector('.seg-pill');
  if (!pill) { pill = document.createElement('span'); pill.className = 'seg-pill'; pill.setAttribute('aria-hidden', 'true'); seg.prepend(pill); }
  seg.classList.add('has-pill');
  const btns = seg.querySelectorAll('.seg-btn'); const b = btns[to]; if (!b) return;
  const place = el => ({ left: el.offsetLeft + 'px', width: el.offsetWidth + 'px' });
  if (!on() || from == null || from === to || !btns[from]) { Object.assign(pill.style, place(b)); return; }
  count();
  const a = btns[from];
  Object.assign(pill.style, place(b));
  M.animate(pill, { x: [a.offsetLeft - b.offsetLeft, 0], width: [a.offsetWidth + 'px', b.offsetWidth + 'px'] }, { type: M.spring, stiffness: 420, damping: 32 });
}

/** Contador animado: el número del texto sube o baja hasta el nuevo valor y da un saltito. */
const lastNums = new WeakMap();
export function countText(el, text) {
  if (!el) return;
  const m = /-?\d+/.exec(text); const n = m ? Number(m[0]) : null;
  const prev = lastNums.get(el) ?? (el.dataset.n != null ? Number(el.dataset.n) : null);
  lastNums.set(el, n);
  if (!on() || n == null || prev == null || prev === n) { if (el.textContent !== text) el.textContent = text; return; }
  count();
  const [pre, post] = [text.slice(0, m.index), text.slice(m.index + m[0].length)];
  M.animate(prev, n, { duration: 0.45, ease: 'easeOut', onUpdate: v => { el.textContent = pre + Math.round(v) + post; } });
  M.animate(el, { scale: [1, 1.25, 1] }, { duration: 0.35 });
}

/** <details> que se abre y se cierra suave. */
export function smoothDetails(d) {
  if (!d || d.dataset.smooth) return; d.dataset.smooth = '1';
  const sum = d.querySelector('summary'); const body = sum?.nextElementSibling; if (!body) return;
  sum.addEventListener('click', e => {
    if (!on()) return;
    e.preventDefault(); count();
    if (!d.open) {
      d.open = true;
      M.animate(body, { height: ['0px', body.scrollHeight + 'px'], opacity: [0, 1] }, { duration: 0.28, ease: 'easeOut' }).then(() => { body.style.height = ''; });
    } else {
      M.animate(body, { height: [body.scrollHeight + 'px', '0px'], opacity: [1, 0] }, { duration: 0.22, ease: 'easeIn' }).then(() => { d.open = false; body.style.height = ''; body.style.opacity = ''; });
    }
  });
}

/** Botones que se hunden al tocarlos y rebotan al soltar (un solo listener para toda la app). */
export function pressable(root = document) {
  const sel = '.btn, .seg-btn, .game-card, .color-opt, .board-num, .tile, .bottle';
  root.addEventListener('pointerdown', e => {
    const b = e.target.closest(sel); if (!b || b.disabled || !on()) return;
    M.animate(b, { scale: 0.95 }, { duration: 0.08 });
    const up = () => { M.animate(b, { scale: 1 }, { type: M.spring, stiffness: 500, damping: 15 }); removeEventListener('pointerup', up); removeEventListener('pointercancel', up); };
    addEventListener('pointerup', up); addEventListener('pointercancel', up);
  });
}

/** Aviso que entra deslizándose desde abajo. */
export function toastIn(t) {
  if (!on() || !t) return;
  count();
  M.animate(t, { y: [40, 0], opacity: [0, 1] }, { type: M.spring, stiffness: 380, damping: 26 });
}

/** Bingo: la bola cae del bombo, rebota y gira hasta quedar quieta. */
export function dropBall(el, animate = true) {
  if (!el || !animate) return;
  if (!on()) { el.classList.add('css-drop'); return; } // respaldo con CSS (o nada si se pidió reducir movimiento)
  count();
  M.animate(el, { y: [-320, 0], rotate: [-300, 0] }, { type: M.spring, stiffness: 150, damping: 10, mass: 1.1 });
  M.animate(el, { scaleY: [1, 1, 0.82, 1.06, 1], scaleX: [1, 1, 1.14, 0.97, 1] }, { duration: 0.7, times: [0, 0.32, 0.42, 0.6, 1] });
}
