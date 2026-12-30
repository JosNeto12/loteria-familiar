// Bingo de 75 bolas: B 1–15, I 16–30, N 31–45, G 46–60, O 61–75. Cartón 5×5 con el centro libre.
import { mulberry32 } from './rng.js';

export const LETTERS = 'BINGO';
export const FREE = 'free';
export const letterFor = n => LETTERS[Math.floor((n - 1) / 15)];
const ES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte', 'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const TENS = { 3: 'treinta', 4: 'cuarenta', 5: 'cincuenta', 6: 'sesenta', 7: 'setenta' };
export const numEs = n => n < 30 ? ES[n] : TENS[Math.floor(n / 10)] + (n % 10 ? ' y ' + ES[n % 10] : '');
const ONES = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
const TENS_EN = { 2: 'twenty', 3: 'thirty', 4: 'forty', 5: 'fifty', 6: 'sixty', 7: 'seventy' };
export const numEn = n => n < 20 ? ONES[n] : TENS_EN[Math.floor(n / 10)] + (n % 10 ? '-' + ONES[n % 10] : '');

/** Las 75 bolas como baraja (mismo formato que la lotería: así se reusan sorteo, marcas y reglas). */
export function bingoDeck() {
  const cards = {};
  for (let n = 1; n <= 75; n++) {
    const l = letterFor(n);
    cards['c' + n] = { n, ball: true, name: `${l}-${n}`, grito: `${l}… ¡${numEs(n)}!`, grito_en: `${l}… ${numEn(n)}!` };
  }
  return { meta: { name: 'Bingo 75', author: 'Juegos en Familia', count: 75 }, cards };
}

/** Cartón determinista: 25 casillas en orden de filas; la del centro es FREE. */
export function bingoBoard(seed, boardNo) {
  const rnd = mulberry32((seed ^ Math.imul(boardNo, 2654435761) ^ 0xb1b0) >>> 0);
  const cols = [];
  for (let c = 0; c < 5; c++) {
    const a = Array.from({ length: 15 }, (_, i) => c * 15 + i + 1);
    for (let i = 0; i < 5; i++) { const j = i + Math.floor(rnd() * (15 - i)); [a[i], a[j]] = [a[j], a[i]]; }
    cols.push(a.slice(0, 5));
  }
  const cells = [];
  for (let r = 0; r < 5; r++) for (let c = 0; c < 5; c++) cells.push(r === 2 && c === 2 ? FREE : 'c' + cols[c][r]);
  return cells;
}

/** Las 12 líneas que ganan en modo "línea": 5 filas, 5 columnas y 2 diagonales (índices de casilla). */
export const LINES = [
  ...[0, 1, 2, 3, 4].map(r => [0, 1, 2, 3, 4].map(c => r * 5 + c)),
  ...[0, 1, 2, 3, 4].map(c => [0, 1, 2, 3, 4].map(r => r * 5 + c)),
  [0, 6, 12, 18, 24], [4, 8, 12, 16, 20],
];

/** Cuántas casillas faltan para ganar. pattern: 'line' (cualquier línea) o 'full' (cartón lleno). */
export function bingoMissing(cells, marked, pattern = 'line') {
  const has = i => cells[i] === FREE || marked.has(cells[i]);
  if (pattern === 'full') return cells.reduce((n, _, i) => n + (has(i) ? 0 : 1), 0);
  return Math.min(...LINES.map(l => l.reduce((n, i) => n + (has(i) ? 0 : 1), 0)));
}
