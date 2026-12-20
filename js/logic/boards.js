import { mulberry32 } from './rng.js';
export const BOARD_SIZE = 16;
/** Tablero determinista: mismo seed+número => mismas 16 cartas. */
export function boardFor(seed, boardNo, cardIds) {
  if (cardIds.length < BOARD_SIZE) throw new Error('Baraja con menos de 16 cartas');
  const rnd = mulberry32((seed ^ Math.imul(boardNo, 2654435761)) >>> 0);
  const a = cardIds.slice();
  for (let i = 0; i < BOARD_SIZE; i++) {
    const j = i + Math.floor(rnd() * (a.length - i));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a.slice(0, BOARD_SIZE);
}
