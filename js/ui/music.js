import { parseMusic } from '../logic/music.js';
import { L } from './i18n.js';

// La música vive en un reproductor fijo FUERA de la pantalla del juego (#music-dock, junto a #app).
// Así nunca se saca ni se vuelve a poner en la página: si un <iframe> se mueve, el navegador lo recarga
// y YouTube/Spotify se detienen. Las pantallas solo dejan una marca (data-music) para decir qué poner.

let dock = null, dockRoom = null, dockUrl = null;

export function musicFrame(url, id = 'music-frame') {
  const m = parseMusic(url); if (!m) return '';
  const h = m.kind === 'spotify' ? 152 : 200;
  return `<iframe id="${id}" class="music-frame" src="${m.embed}" title="${L('Música de la sala', 'Room music')}" height="${h}"
    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
}

/** Marca para el anfitrión: el reproductor se abre solo (es la "bocina" de la sala). */
export function hostMusicHTML(url) { return parseMusic(url) ? `<span hidden data-music="${encodeURIComponent(url)}" data-role="host"></span>` : ''; }
/** Marca para jugadores: apagado por defecto (no está sincronizado y gasta datos); se puede abrir. */
export function playerMusicHTML(url) { return parseMusic(url) ? `<span hidden data-music="${encodeURIComponent(url)}" data-role="player"></span>` : ''; }

function ensureDock() {
  if (dock?.isConnected) return dock;
  dock = document.createElement('aside'); dock.id = 'music-dock'; dock.className = 'music-dock'; dock.setAttribute('aria-label', L('Música', 'Music'));
  document.body.appendChild(dock);
  dock.addEventListener('click', e => {
    const t = e.target.closest('#music-toggle'); if (!t) return;
    if (!dock.querySelector('#music-frame')) { dock.querySelector('.md-body').innerHTML = musicFrame(dockUrl) + hint(); dock.classList.add('open'); }
    else dock.classList.toggle('open');
    label();
  });
  return dock;
}
const hint = () => `<p class="hint">${L('Toca ▶ para empezar. Conecta este dispositivo a una bocina para que todos la escuchen.', 'Tap ▶ to start. Connect this device to a speaker so everyone can hear.')}</p>`;
function label() {
  const t = dock?.querySelector('#music-toggle'); if (!t) return;
  const open = dock.classList.contains('open'), has = !!dock.querySelector('#music-frame');
  document.body.classList.add('has-music'); document.body.classList.toggle('music-open', open);
  t.setAttribute('aria-expanded', String(open));
  t.innerHTML = `♪ ${!has ? L('Escuchar la música aquí', 'Play the music here') : open ? L('Ocultar reproductor', 'Hide player') : L('Música', 'Music')}`;
}

/** Después de dibujar una pantalla de sala: pone (o deja como está) el reproductor de esa sala. */
export function syncMusic(app, room) {
  const mark = app.querySelector('[data-music]');
  if (!mark) { if (dock && dockRoom !== room) closeMusic(); return; }
  const url = decodeURIComponent(mark.dataset.music), host = mark.dataset.role === 'host';
  ensureDock();
  if (dockUrl === url && dockRoom === room) return; // mismo reproductor: no se toca
  dockUrl = url; dockRoom = room;
  dock.innerHTML = `<button id="music-toggle" class="btn btn-soft btn-small md-toggle" type="button"></button><div class="md-body">${host ? musicFrame(url) + hint() : ''}</div>`;
  dock.classList.toggle('open', host);
  label();
}

/** Al salir de la sala, se quita el reproductor (y la música se detiene). */
export function closeMusic() { document.body.classList.remove('has-music', 'music-open'); dock?.remove(); dock = null; dockRoom = null; dockUrl = null; }
export const musicRoom = () => dockRoom;

/** Compatibilidad: dibuja la pantalla y luego sincroniza el reproductor fijo. */
export function preserveMusic(app, redraw) { redraw(); syncMusic(app, (location.hash.match(/#\/(?:host|play)\/([A-Z]{5})/) || [])[1] || null); }
