import { getBackend } from './net/select.js';
import { renderHome } from './ui/home.js';
import { renderHost } from './ui/host.js';
import { renderPlayer } from './ui/player.js';
import { renderCreator } from './ui/creator.js';
import { toast } from './ui/common.js';
import { applyTheme } from './ui/theme.js';
import { L } from './ui/i18n.js';
import { isTV } from './ui/tv.js';

if (isTV()) document.documentElement.dataset.tv = '1';

const app = document.getElementById('app');
let cleanup = () => {};

async function route() {
  cleanup(); cleanup = () => {};
  applyTheme('navidad');
  app.className = ''; app.innerHTML = `<p class="hint">${L('Cargando…', 'Loading…')}</p>`;
  let api;
  try { api = await getBackend(); }
  catch (e) { console.error(e); app.innerHTML = `<div class="panel stack"><h2>${L('Sin conexión', 'No connection')}</h2><p>${L('No pudimos conectar con el servidor del juego. Revisa tu internet y recarga la página.', "We couldn't reach the game server. Check your internet and reload the page.")}</p></div>`; return; }
  const [, kind, code] = (location.hash || '#/').split('/');
  const c = (code || '').toUpperCase();
  const okCode = /^[A-Z]{5}$/.test(c);
  if (kind === 'host' && okCode) cleanup = renderHost(app, api, c);
  else if (isTV() && (kind === 'play' || kind === 'join')) { toast(L('En la TV solo se puede ser anfitrión. Únete desde tu teléfono.', 'On a TV you can only host. Join from your phone.')); cleanup = renderHome(app, api, '', true); }
  else if (kind === 'play' && okCode) cleanup = renderPlayer(app, api, c);
  else if (kind === 'mod') cleanup = renderCreator(app);
  else cleanup = renderHome(app, api, kind === 'join' && okCode ? c : '', kind === 'create');
}
window.addEventListener('hashchange', route);
window.addEventListener('langchange', route);
const FRIENDLY = () => [[/permission.denied/i, L('Esa acción ya no se permite (quizá la carta ya cambió).', "That action isn't allowed anymore (the card may have changed).")], [/network|offline|disconnected/i, L('Sin conexión. Revisa tu internet.', 'No connection. Check your internet.')], [/turno-ocupado/, L('Esa carta ya la sacó otra pantalla del anfitrión.', 'Another host screen already called that card.')]];
window.addEventListener('unhandledrejection', e => {
  console.error(e.reason);
  const msg = String(e.reason?.code || e.reason?.message || '');
  toast((FRIENDLY().find(([re]) => re.test(msg)) || [, L('Algo falló. Intenta de nuevo.', 'Something went wrong. Try again.')])[1]);
});
route();
