// Juego de Globos: cada quien defiende sus globos de un color. En su turno, el jugador agita una botella,
// sale un color al azar (de los que siguen vivos) y revienta un globo de ese color.
// Todo es puro: el anfitrión decide con estas funciones y escribe el resultado.

export const COLORS = [
  { n: 1, hex: '#E53935', es: 'Rojo', en: 'Red' },
  { n: 2, hex: '#1E88E5', es: 'Azul', en: 'Blue' },
  { n: 3, hex: '#43A047', es: 'Verde', en: 'Green' },
  { n: 4, hex: '#FDD835', es: 'Amarillo', en: 'Yellow' },
  { n: 5, hex: '#8E24AA', es: 'Morado', en: 'Purple' },
  { n: 6, hex: '#FB8C00', es: 'Naranja', en: 'Orange' },
  { n: 7, hex: '#EC407A', es: 'Rosa', en: 'Pink' },
  { n: 8, hex: '#00ACC1', es: 'Turquesa', en: 'Turquoise' },
  { n: 9, hex: '#6D4C41', es: 'Café', en: 'Brown' },
  { n: 10, hex: '#546E7A', es: 'Gris', en: 'Grey' },
];
export const colorByN = n => COLORS.find(c => c.n === Number(n));
export const BOTTLES = 6;

const alive = s => s.order.filter(u => (s.balloons[u] || 0) > 0);

/** Estado inicial: orden de turnos al azar. rnd(k) devuelve un entero en [0, k). */
export function startState(uids, balloons, rnd) {
  const order = uids.slice();
  for (let i = order.length - 1; i > 0; i--) { const j = rnd(i + 1); [order[i], order[j]] = [order[j], order[i]]; }
  return { order, who: order[0], seq: 1, step: 'pick', balloons: Object.fromEntries(order.map(u => [u, balloons])), out: [], total: balloons };
}

/** Siguiente jugador vivo después de `from` (en el orden de turnos). */
export function nextAlive(s, from) {
  const n = s.order.length; const i = s.order.indexOf(from);
  for (let k = 1; k <= n; k++) { const u = s.order[(i + k) % n]; if ((s.balloons[u] || 0) > 0) return u; }
  return null;
}

/** Al agitar: sale el color de uno de los jugadores vivos, todos con la misma probabilidad. */
export function shake(s, bottle, rnd) {
  const live = alive(s);
  return { ...s, step: 'pop', bottle, target: live[rnd(live.length)] };
}

/** Reventar (o salvarse si salió el propio color y la regla es 'safe'). Devuelve el nuevo estado. */
export function pop(s, ownColor = 'pop') {
  const saved = s.target === s.who && ownColor === 'safe';
  const balloons = { ...s.balloons };
  if (!saved) balloons[s.target] = Math.max(0, (balloons[s.target] || 0) - 1);
  const out = !saved && balloons[s.target] === 0 ? [...s.out, s.target] : s.out;
  const t = { ...s, balloons, out, last: { who: s.who, target: s.target, saved, bottle: s.bottle } };
  const live = alive(t);
  if (live.length <= 1) return { ...t, step: 'over', winner: live[0] ?? s.who, target: null, bottle: null };
  return { ...t, who: nextAlive(t, s.who), seq: s.seq + 1, step: 'pick', target: null, bottle: null };
}

/** Saltar el turno de quien no está (sin reventar nada). */
export function skip(s) {
  return { ...s, who: nextAlive(s, s.who), seq: s.seq + 1, step: 'pick', target: null, bottle: null, last: { who: s.who, skipped: true } };
}

/** Clasificación final: el ganador, luego los que más aguantaron (los últimos en quedarse sin globos). */
export function standings(s) {
  const live = alive(s).sort((a, b) => s.balloons[b] - s.balloons[a]);
  return [...live, ...s.out.slice().reverse()];
}
