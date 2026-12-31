// "Seguir en la sala": la siguiente partida puede ser el mismo juego o uno distinto, con los mismos jugadores.
import { DEFAULT_DECK } from './deck.js';
import { bingoDeck } from './bingo.js';

export const GAMES = ['loteria', 'bingo', 'globos'];
const gameOf = c => c?.game || 'loteria';

/** Ajustes propios de cada juego (se recuerdan en config.saved para cuando se vuelva a ese juego). */
const own = c => {
  const g = gameOf(c);
  if (g === 'globos') return { ownColor: c.ownColor, balloons: c.balloons, prize: c.prize };
  if (g === 'bingo') return { pattern: c.pattern, boardsPerPlayer: c.boardsPerPlayer, gritoMs: c.gritoMs, showTop5: c.showTop5, trunca: c.trunca };
  return { rule: c.rule, boardsPerPlayer: c.boardsPerPlayer, gritoMs: c.gritoMs, showTop5: c.showTop5, trunca: c.trunca };
};
const DEFAULTS = {
  loteria: { rule: 'cantina', boardsPerPlayer: 1, gritoMs: 3000, showTop5: true, trunca: false },
  bingo: { pattern: 'line', boardsPerPlayer: 1, gritoMs: 2000, showTop5: true, trunca: false },
  globos: { ownColor: 'pop', balloons: 8 },
};
const clean = o => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));

/** Config de la siguiente partida. opt: la opción principal elegida (regla, forma de ganar o propio color). */
export function nextConfig(prev, game, opt, seed) {
  const saved = { ...(prev.saved || {}), [gameOf(prev)]: clean(own(prev)) };
  const base = { ...DEFAULTS[game], ...(saved[game] || {}) };
  if (opt != null) {
    if (game === 'loteria') base.rule = opt === 'familiar' ? 'familiar' : 'cantina';
    if (game === 'bingo') base.pattern = opt === 'full' ? 'full' : 'line';
    if (game === 'globos') base.ownColor = opt === 'safe' ? 'safe' : 'pop';
  }
  const shared = clean({ theme: prev.theme, music: prev.music, seed });
  if (game === 'globos') return { ...shared, ...base, game, boardsPerPlayer: 1, saved };
  if (game === 'bingo') return { ...shared, ...base, game, rule: 'familiar', saved };
  return { ...shared, ...base, saved };
}

/** Baraja de la siguiente partida: la lotería conserva la baraja si se repite (p. ej. un MOD). */
export function nextDeck(prevConfig, prevDeck, game) {
  if (game === 'bingo') return bingoDeck();
  if (game === 'globos') return { meta: { name: 'Globos', count: 0 } };
  return gameOf(prevConfig) === 'loteria' && prevDeck?.cards ? prevDeck : DEFAULT_DECK;
}
