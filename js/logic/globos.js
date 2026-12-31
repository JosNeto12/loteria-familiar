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
const shuffle = (a, rnd) => { for (let i = a.length - 1; i > 0; i--) { const j = rnd(i + 1); [a[i], a[j]] = [a[j], a[i]]; } return a; };

/** Columnas del tablero de botellas: casi cuadrado (32 botellas → 6 columnas). */
export const bottleCols = n => Math.max(1, Math.ceil(Math.sqrt(n)));

/** Estado inicial. Hay tantas botellas como globos; cada botella ya trae el globo de un jugador (sorteado por partida).
 *  El orden de turnos también se sortea en cada partida. rnd(k) devuelve un entero en [0, k). */
export function startState(uids, balloons, rnd) {
  const order = shuffle(uids.slice(), rnd);
  const bottles = shuffle(order.flatMap(u => Array(balloons).fill(u)), rnd);
  return { order, who: order[0], seq: 1, step: 'pick', balloons: Object.fromEntries(order.map(u => [u, balloons])), out: [], total: balloons, bottles, opened: {} };
}

/** Siguiente jugador vivo después de `from` (en el orden de turnos). */
export function nextAlive(s, from) {
  const n = s.order.length; const i = s.order.indexOf(from);
  for (let k = 1; k <= n; k++) { const u = s.order[(i + k) % n]; if ((s.balloons[u] || 0) > 0) return u; }
  return null;
}

/** ¿Se puede abrir esta botella? */
export const canOpen = (s, b) => Number.isInteger(b) && b >= 0 && b < s.bottles.length && !s.opened?.[b];

/** Abrir una botella: sale el globo que ya traía. */
export function shake(s, bottle) {
  if (!canOpen(s, bottle)) return s;
  return { ...s, step: 'pop', bottle, target: s.bottles[bottle] };
}

/** Reventar (o salvarse si salió el propio color y la regla es 'safe'). Devuelve el nuevo estado. */
export function pop(s, ownColor = 'pop') {
  const saved = s.target === s.who && ownColor === 'safe';
  const balloons = { ...s.balloons };
  if (!saved) balloons[s.target] = Math.max(0, (balloons[s.target] || 0) - 1);
  const out = !saved && balloons[s.target] === 0 ? [...s.out, s.target] : s.out;
  const opened = { ...(s.opened || {}), [s.bottle]: true };
  const t = { ...s, balloons, out, opened, last: { who: s.who, target: s.target, saved, bottle: s.bottle } };
  const live = alive(t);
  const left = t.bottles.some((_, i) => !opened[i]);
  if (live.length <= 1 || !left) {
    const top = live.sort((a, b) => balloons[b] - balloons[a])[0];
    return { ...t, step: 'over', winner: top ?? s.who, target: null, bottle: null };
  }
  return { ...t, who: nextAlive(t, s.who), seq: s.seq + 1, step: 'pick', target: null, bottle: null };
}

/** Saltar el turno de quien no está (sin abrir botella). */
export function skip(s) {
  return { ...s, who: nextAlive(s, s.who), seq: s.seq + 1, step: 'pick', target: null, bottle: null, last: { who: s.who, skipped: true } };
}

/** Clasificación final: el ganador, luego los que más aguantaron (los últimos en quedarse sin globos). */
export function standings(s) {
  const live = alive(s).sort((a, b) => s.balloons[b] - s.balloons[a]);
  if (s.winner && live.includes(s.winner)) live.splice(live.indexOf(s.winner), 1), live.unshift(s.winner);
  return [...live, ...s.out.slice().reverse()];
}
