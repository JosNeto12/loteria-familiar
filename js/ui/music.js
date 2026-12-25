import { parseMusic } from '../logic/music.js';
import { L } from './i18n.js';

export function musicFrame(url, id = 'music-frame') {
  const m = parseMusic(url); if (!m) return '';
  const h = m.kind === 'spotify' ? 152 : 200;
  return `<iframe id="${id}" class="music-frame" src="${m.embed}" title="${L('Música de la sala', 'Room music')}" height="${h}" loading="lazy"
    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
}

/** Panel del anfitrión: el reproductor siempre visible (es la "bocina" de la sala). */
export function hostMusicHTML(url) {
  if (!parseMusic(url)) return '';
  return `<section class="panel stack" aria-label="${L('Música', 'Music')}"><h3>${L('Música', 'Music')}</h3>${musicFrame(url)}
    <p class="hint">${L('Toca ▶ para empezar. Conecta este dispositivo a una bocina para que todos la escuchen.', 'Tap ▶ to start. Connect this device to a speaker so everyone can hear.')}</p></section>`;
}

/** Jugadores: apagado por defecto (no está sincronizado y gasta datos); se puede abrir. */
export function playerMusicHTML(url, open) {
  if (!parseMusic(url)) return '';
  return `<section class="stack" aria-label="${L('Música', 'Music')}"><button id="music-toggle" class="btn btn-soft btn-small" type="button" aria-expanded="${open}">${open ? L('Ocultar música', 'Hide music') : L('Escuchar la música aquí', 'Play the music here')}</button>
    ${open ? musicFrame(url) : ''}</section>`;
}

/** Vuelve a usar el mismo reproductor al redibujar la pantalla, para que la música no se reinicie. */
export function preserveMusic(app, redraw) {
  const old = app.querySelector('#music-frame');
  redraw();
  const fresh = app.querySelector('#music-frame');
  if (old && fresh && old.src === fresh.src) fresh.replaceWith(old);
}
