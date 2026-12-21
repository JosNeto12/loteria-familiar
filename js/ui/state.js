// Deriva el estado de juego de un jugador a partir del objeto sala.
import { boardFor } from '../logic/boards.js';
import { missing, isComplete, canClaim } from '../logic/rules.js';
import { bkey } from '../net/backend.js';
import { cardIds } from './common.js';

/** Tableros que de verdad son del jugador (según boardClaims, no según lo que diga su perfil). */
export function ownedBoards(room, uid) {
  const claims = room.boardClaims || {};
  const max = room.config?.boardsPerPlayer ?? 1;
  // Solo cuentan los primeros N tableros: reclamar de más (p. ej. desde la consola) no da ventaja.
  return Object.keys(claims).filter(k => claims[k] === uid).map(k => Number(k.slice(1))).sort((a, b) => a - b).slice(0, max);
}

/** Resultado de un ¡LOTERÍA!: 'win' (tablero lleno), 'false' (no lleno) o 'blocked' (está penalizado). */
export function evaluateClaim(room, uid) {
  if (!canClaim({ blockedUntilTurn: room.penalties?.[uid], currentTurn: room.turn || 0 })) return 'blocked';
  return playerView(room, uid).boards.some(b => isComplete(b.cards, b.marked)) ? 'win' : 'false';
}

export function playerView(room, uid) {
  const ids = cardIds(room.deck);
  const boards = ownedBoards(room, uid).map(n => {
    const cards = boardFor(room.config.seed, n, ids);
    const marks = room.marks?.[uid]?.[bkey(n)] || {};
    const marked = new Set(Object.keys(marks).filter(c => room.drawn?.[c] != null));
    return { n, cards, marked, missing: missing(cards, marked) };
  });
  return { boards, ids };
}

export function allPlayers(room) {
  return Object.entries(room.players || {}).map(([uid, p]) => ({ uid, ...p }));
}

/** Entrada para ranking(): tableros y marcas válidas de cada jugador. */
export function rankingInput(room) {
  return allPlayers(room).map(p => {
    const v = playerView(room, p.uid);
    return { uid: p.uid, boards: v.boards.map(b => b.cards), marked: v.boards.map(b => b.marked), lastMarkAt: p.lastMarkAt };
  }).filter(p => p.boards.length);
}

/** Todos los que cantaron con tablero lleno (y sin penalidad), del más temprano al más tarde. */
export function coWinners(room) {
  return Object.entries(room.claims || {}).sort((a, b) => (a[1].at || 0) - (b[1].at || 0))
    .map(([uid]) => uid).filter(uid => evaluateClaim(room, uid) === 'win');
}

/** Cartas que le faltan a un jugador en su tablero más avanzado. */
export function missingCards(room, uid) {
  const bs = playerView(room, uid).boards;
  if (!bs.length) return [];
  const best = bs.reduce((a, b) => (b.missing < a.missing ? b : a));
  return best.cards.filter(c => !best.marked.has(c));
}

/** A quién le sirve una carta (Papá Trunca): jugadores que la tienen sin marcar; wins = la llenaría. */
export function whoNeeds(room, cardId) {
  return allPlayers(room).flatMap(p => {
    const bs = playerView(room, p.uid).boards.filter(b => b.cards.includes(cardId) && !b.marked.has(cardId));
    if (!bs.length) return [];
    const missing = Math.min(...bs.map(b => b.missing));
    return [{ uid: p.uid, name: p.name, missing, wins: missing === 1 }];
  }).sort((a, b) => a.missing - b.missing);
}
