import { parseMusic } from '../logic/music.js';

export function musicFrame(url, id = 'music-frame') {
  const m = parseMusic(url); if (!m) return '';
  const h = m.kind === 'spotify' ? 152 : 200;
  return `<iframe id="${id}" class="music-frame" src="${m.embed}" title="Música de la sala" height="${h}" loading="lazy"
    allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture" referrerpolicy="strict-origin-when-cross-origin"></iframe>`;
}

/** Panel del anfitrión: el reproductor siempre visible (es la "bocina" de la sala). */
export function hostMusicHTML(url) {
  if (!parseMusic(url)) return '';
  return `<section class="panel stack" aria-label="Música"><h3>Música</h3>${musicFrame(url)}
    <p class="hint">Toca ▶ para empezar. Conecta este dispositivo a una bocina para que todos la escuchen.</p></section>`;
}

/** Jugadores: apagado por defecto (no está sincronizado y gasta datos); se puede abrir. */
export function playerMusicHTML(url, open) {
  if (!parseMusic(url)) return '';
  return `<section class="stack" aria-label="Música"><button id="music-toggle" class="btn btn-soft btn-small" type="button" aria-expanded="${open}">${open ? 'Ocultar música' : 'Escuchar la música aquí'}</button>
    ${open ? musicFrame(url) : ''}</section>`;
}

/** Vuelve a usar el mismo reproductor al redibujar la pantalla, para que la música no se reinicie. */
export function preserveMusic(app, redraw) {
  const old = app.querySelector('#music-frame');
  redraw();
  const fresh = app.querySelector('#music-frame');
  if (old && fresh && old.src === fresh.src) fresh.replaceWith(old);
}
