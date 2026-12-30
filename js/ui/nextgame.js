// Bloque del anfitrión al terminar: repetir el juego o pasar a otro, con los mismos jugadores.
import { L } from './i18n.js';
import { toast } from './common.js';
import { secureSeed } from '../logic/rng.js';
import { GAMES, nextConfig, nextDeck } from '../logic/nextgame.js';

const NAME = () => ({ loteria: L('Lotería', 'Lotería'), bingo: 'Bingo', globos: L('Globos', 'Balloons') });
const OPTS = () => ({
  loteria: [['cantina', L('Reglas de cantina', 'Cantina rules')], ['familiar', L('Reglas familiares', 'Family rules')]],
  bingo: [['line', L('Línea', 'Line')], ['full', L('Cartón lleno', 'Full card')]],
  globos: [['pop', L('Tu color: pierdes uno', 'Your color: lose one')], ['safe', L('Tu color: te salvas', 'Your color: safe')]],
});
const cur = room => room.config?.game || 'loteria';
const curOpt = (c, g) => { const s = (c.game || 'loteria') === g ? c : (c.saved?.[g] || {}); return g === 'loteria' ? s.rule : g === 'bingo' ? s.pattern : s.ownColor; };

export function nextGameHTML(room) {
  const g0 = cur(room);
  const order = [g0, ...GAMES.filter(g => g !== g0)];
  return `<section class="panel stack next-game" aria-label="${L('Seguir en la sala', 'Stay in the room')}">
    <div class="stack" style="gap:2px"><h2>${L('Seguir en la sala', 'Stay in the room')}</h2><p class="hint">${L('Mismos jugadores y misma clave. Escoge si repiten o cambian de juego.', 'Same players, same code. Choose to repeat or switch games.')}</p></div>
    <div class="next-grid">${order.map(g => `<div class="next-opt${g === g0 ? ' current' : ''}">
      <strong>${NAME()[g]}</strong>
      <select id="next-opt-${g}" class="input" aria-label="${L('Opción de', 'Option for')} ${NAME()[g]}">${OPTS()[g].map(([v, t]) => `<option value="${v}"${curOpt(room.config, g) === v ? ' selected' : ''}>${t}</option>`).join('')}</select>
      <button id="${g === g0 ? 'play-again' : 'next-' + g}" class="btn ${g === g0 ? 'btn-orange' : 'btn-blue'}${g === g0 ? ' btn-big' : ''}" data-game="${g}" type="button">${g === g0 ? L(`Repetir ${NAME()[g]}`, `Play ${NAME()[g]} again`) : L(`Jugar ${NAME()[g]}`, `Play ${NAME()[g]}`)}</button>
    </div>`).join('')}</div>
    <button id="new-room" class="btn btn-soft" type="button">${L('Salir y crear otra sala', 'Leave and create another room')}</button></section>`;
}

export function bindNextGame(app, api, code, room, before = () => {}) {
  app.querySelectorAll('.next-opt button[data-game]').forEach(b => b.addEventListener('click', async () => {
    const g = b.dataset.game; const opt = app.querySelector(`#next-opt-${g}`)?.value;
    app.querySelectorAll('.next-opt button').forEach(x => { x.disabled = true; });
    before();
    try { await api.continueRoom(code, { config: nextConfig(room.config, g, opt, secureSeed()), deck: nextDeck(room.config, room.deck, g), switching: g !== cur(room) }); }
    catch (e) { console.error(e); toast(L('No se pudo preparar la siguiente partida. Intenta de nuevo.', "Couldn't set up the next game. Try again.")); app.querySelectorAll('.next-opt button').forEach(x => { x.disabled = false; }); }
  }));
  app.querySelector('#new-room')?.addEventListener('click', () => { location.hash = '#/'; });
}

/** Si el anfitrión cambió de juego, cada pantalla se vuelve a abrir con el juego nuevo. */
export function watchGame() {
  let g0;
  return room => {
    const g = room?.config?.game || 'loteria';
    if (g0 === undefined) { g0 = g; return false; }
    if (g !== g0) { g0 = g; globalThis.dispatchEvent(new Event('gamechange')); return true; }
    return false;
  };
}
