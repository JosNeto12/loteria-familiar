import { getBackend } from './net/select.js';
import { renderHome } from './ui/home.js';
import { renderHost } from './ui/host.js';
import { renderPlayer } from './ui/player.js';
import { renderCreator } from './ui/creator.js';
import { renderPortal } from './ui/portal.js';
import { renderGlobos } from './ui/globos.js';
import { toast } from './ui/common.js';
import { applyTheme } from './ui/theme.js';
import { L } from './ui/i18n.js';
import { isTV } from './ui/tv.js';
import { pressable } from './ui/fx.js';
import { closeMusic, musicRoom } from './ui/music.js';

if (isTV()) document.documentElement.dataset.tv = '1';
pressable();

const app = document.getElementById('app');
let cleanup = () => {}, routeN = 0;

async function route() {
  cleanup(); cleanup = () => {};
  const myN = ++routeN;
  applyTheme('navidad');
  app.className = ''; app.innerHTML = `<p class="hint">${L('Cargando…', 'Loading…')}</p>`;
  let api;
  try { api = await getBackend(); if (myN !== routeN) return; }
  catch (e) { console.error(e); app.innerHTML = `<div class="panel stack"><h2>${L('Sin conexión', 'No connection')}</h2><p>${L('No pudimos conectar con el servidor del juego. Revisa tu internet y recarga la página.', "We couldn't reach the game server. Check your internet and reload the page.")}</p></div>`; return; }
  const [, kind, code] = (location.hash || '#/').split('/');
  const c = (code || '').toUpperCase();
  const okCode = /^[A-Z]{5}$/.test(c);
  const GAMES = ['loteria', 'bingo', 'globos'];
  // La música sigue sonando mientras se esté en la misma sala (aunque se redibuje o cambie el juego).
  if (!((kind === 'host' || kind === 'play') && okCode && musicRoom() === c)) closeMusic();
  if ((kind === 'host' || kind === 'play') && okCode) {
    if (kind === 'play' && isTV()) { toast(L('En la TV solo se puede ser anfitrión. Únete desde tu teléfono.', 'On a TV you can only host. Join from your phone.')); location.hash = '#/'; return; }
    let game = 'loteria';
    try { game = (await api.getRoom(c))?.config?.game || 'loteria'; } catch { /* se maneja en la pantalla */ }
    if (myN !== routeN) return; // cambió la ruta mientras se cargaba
    if (game === 'globos') cleanup = renderGlobos(app, api, c, kind === 'host');
    else cleanup = kind === 'host' ? renderHost(app, api, c) : renderPlayer(app, api, c);
  }
  else if (kind === 'mod') cleanup = renderCreator(app);
  else if (kind === 'join') {
    if (isTV()) { toast(L('En la TV solo se puede ser anfitrión. Únete desde tu teléfono.', 'On a TV you can only host. Join from your phone.')); cleanup = renderPortal(app); }
    else cleanup = renderHome(app, api, okCode ? c : '', false, 'loteria', true);
  }
  else if (GAMES.includes(kind)) cleanup = renderHome(app, api, '', true, kind);
  else if (kind === 'create') cleanup = renderHome(app, api, '', true, 'loteria');
  else cleanup = renderPortal(app);
}
window.addEventListener('hashchange', route);
window.addEventListener('langchange', route);
window.addEventListener('gamechange', route);
const FRIENDLY = () => [[/permission.denied/i, L('Esa acción ya no se permite (quizá la carta ya cambió).', "That action isn't allowed anymore (the card may have changed).")], [/network|offline|disconnected/i, L('Sin conexión. Revisa tu internet.', 'No connection. Check your internet.')], [/turno-ocupado/, L('Esa carta ya la sacó otra pantalla del anfitrión.', 'Another host screen already called that card.')]];
window.addEventListener('unhandledrejection', e => {
  console.error(e.reason);
  const msg = String(e.reason?.code || e.reason?.message || '');
  toast((FRIENDLY().find(([re]) => re.test(msg)) || [, L('Algo falló. Intenta de nuevo.', 'Something went wrong. Try again.')])[1]);
});
route();
