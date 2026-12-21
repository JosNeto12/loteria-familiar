import { getBackend } from './net/select.js';
import { renderHome } from './ui/home.js';
import { renderHost } from './ui/host.js';
import { renderPlayer } from './ui/player.js';
import { renderCreator } from './ui/creator.js';
import { toast } from './ui/common.js';
import { applyTheme } from './ui/theme.js';

const app = document.getElementById('app');
let cleanup = () => {};

async function route() {
  cleanup(); cleanup = () => {};
  applyTheme('navidad');
  app.className = ''; app.innerHTML = '<p class="hint">Cargando…</p>';
  let api;
  try { api = await getBackend(); }
  catch (e) { console.error(e); app.innerHTML = '<div class="panel stack"><h2>Sin conexión</h2><p>No pudimos conectar con el servidor del juego. Revisa tu internet y recarga la página.</p></div>'; return; }
  const [, kind, code] = (location.hash || '#/').split('/');
  const c = (code || '').toUpperCase();
  const okCode = /^[A-Z]{5}$/.test(c);
  if (kind === 'host' && okCode) cleanup = renderHost(app, api, c);
  else if (kind === 'play' && okCode) cleanup = renderPlayer(app, api, c);
  else if (kind === 'mod') cleanup = renderCreator(app);
  else cleanup = renderHome(app, api, kind === 'join' && okCode ? c : '', kind === 'create');
}
window.addEventListener('hashchange', route);
const FRIENDLY = [[/permission.denied/i, 'Esa acción ya no se permite (quizá la carta ya cambió).'], [/network|offline|disconnected/i, 'Sin conexión. Revisa tu internet.'], [/turno-ocupado/, 'Esa carta ya la sacó otra pantalla del anfitrión.']];
window.addEventListener('unhandledrejection', e => {
  console.error(e.reason);
  const msg = String(e.reason?.code || e.reason?.message || '');
  toast((FRIENDLY.find(([re]) => re.test(msg)) || [, 'Algo falló. Intenta de nuevo.'])[1]);
});
route();
