import { makeRoomCode } from '../logic/code.js';
import { secureSeed } from '../logic/rng.js';
import { DEFAULT_DECK } from '../logic/deck.js';
import { esc, toast, avatar } from './common.js';
import { THEMES, applyTheme, modeToggleHTML } from './theme.js';
import { parseMusic } from '../logic/music.js';
import { takePendingDeck } from './pending.js';

const MY_ROOMS = 'loteria-my-rooms';
const ERR = {
  'sala-no-existe': 'No encontramos esa sala. Revisa la clave.',
  'nombre-repetido': 'Ese nombre ya está en la sala. Usa otro o un sobrenombre.',
  'nombre-vacio': 'Escribe tu nombre o sobrenombre.',
};

export function renderHome(app, api, prefillCode, openCreate) {
  let mode = prefillCode ? 'join' : openCreate ? 'create' : 'menu';
  let deck = DEFAULT_DECK, deckNote = '', photo = null, busy = false, theme = 'navidad';
  const pending = takePendingDeck();
  if (pending) { deck = pending; mode = 'create'; deckNote = `Baraja: ${deck.meta.name} (${deck.meta.count} cartas) · hecha en el Creador`; }

  function draw() {
    app.innerHTML = `
      <header class="hero"><div class="row between"><span class="eyebrow">Para jugar en familia</span>${modeToggleHTML()}</div><h1>¡Lotería!</h1>
        <p class="hint">Un anfitrión canta las cartas y cada quien juega desde su teléfono.</p></header>
      ${mode === 'menu' ? `
        <div class="stack">
          <button id="create" class="btn btn-orange btn-big">Crear sala</button>
          <button id="join-open" class="btn btn-blue btn-big">Unirme a una sala</button>
          <a id="creator-open" class="btn btn-soft" href="#/mod">Crear mi baraja (MOD)</a>
        </div>` : ''}
      ${mode === 'create' ? `
        <form id="create-form" class="panel stack" novalidate>
          <h2>Nueva sala</h2>
          <label class="field">Reglas
            <select id="rule" class="input"><option value="cantina">De cantina: si no la marcas a tiempo, se pierde</option><option value="familiar">Familiares: queda bloqueada un turno y luego se puede marcar</option></select></label>
          <label class="field">Tema de la sala
            <select id="theme" class="input">${Object.entries(THEMES).map(([k, v]) => `<option value="${k}"${k === theme ? ' selected' : ''}>${v}</option>`).join('')}</select></label>
          <label class="field">Tableros por jugador (1 a 5)<input id="boards-per" class="input" type="number" min="1" max="5" value="1" inputmode="numeric"></label>
          <label class="field">Segundos del grito antes de voltear (0 a 10)<input id="grito" class="input" type="number" min="0" max="10" value="3" inputmode="numeric"></label>
          <label class="check"><input id="top5" type="checkbox" checked> Mostrar el top 5 en mi pantalla</label>
          <label class="check"><input id="trunca" type="checkbox"> Modo Papá Trunca: veo la siguiente carta y puedo barajearla</label>
          <label class="field">Música de fondo (opcional): pega un link de Spotify o YouTube<input id="music" class="input" type="url" inputmode="url" placeholder="https://open.spotify.com/playlist/…" autocomplete="off"></label>
          <p id="music-note" class="hint">Sonará en la pantalla del anfitrión. Cada jugador puede abrirla en su teléfono si quiere.</p>
          <label class="field">Baraja personalizada (MOD .zip, opcional)<input id="mod" class="input" type="file" accept=".zip,application/zip"></label>
          <p id="deck-note" class="hint">${esc(deckNote || `Baraja: ${deck.meta.name} (${deck.meta.count} cartas)`)}</p>
          <button id="create-room" class="btn btn-orange btn-big" type="submit" ${busy ? 'disabled' : ''}>Crear sala</button>
          <button id="back" class="btn btn-soft" type="button">Volver</button>
        </form>` : ''}
      ${mode === 'join' ? `
        <form id="join-form" class="panel stack" novalidate>
          <h2>Entrar a una sala</h2>
          <label class="field">Clave de la sala<input id="join-code" class="input code-input" maxlength="5" autocomplete="off" autocapitalize="characters" value="${esc(prefillCode)}"></label>
          <label class="field">Tu nombre o sobrenombre<input id="join-name" class="input" maxlength="20" autocomplete="nickname" value="${esc(localStorage.getItem('loteria-name') || '')}"></label>
          <div class="field"><span>Tu foto de hoy (opcional)</span>
            <div class="selfie-preview">${photo ? avatar({ photo }, 'avatar-lg') : avatar({ name: document.getElementById?.('join-name')?.value || '?' }, 'avatar-lg')}
              <label class="btn btn-soft btn-small">Tomar o elegir foto<input id="join-photo" class="sr-only" type="file" accept="image/*"></label></div></div>
          <button id="join" class="btn btn-blue btn-big" type="submit" ${busy ? 'disabled' : ''}>Entrar</button>
          <button id="back" class="btn btn-soft" type="button">Volver</button>
        </form>` : ''}`;
    bind();
  }

  function bind() {
    app.querySelector('#create')?.addEventListener('click', () => { mode = 'create'; draw(); });
    app.querySelector('#join-open')?.addEventListener('click', () => { mode = 'join'; draw(); });
    app.querySelector('#back')?.addEventListener('click', () => { mode = 'menu'; if (location.hash !== '#/') history.replaceState(null, '', '#/'); draw(); });
    app.querySelector('#mod')?.addEventListener('change', onMod);
    app.querySelector('#join-photo')?.addEventListener('change', onPhoto);
    app.querySelector('#create-form')?.addEventListener('submit', onCreate);
    app.querySelector('#theme')?.addEventListener('change', e => { theme = e.target.value; applyTheme(theme); });
    app.querySelector('#music')?.addEventListener('input', e => {
      const note = app.querySelector('#music-note'), v = e.target.value.trim(), m = parseMusic(v);
      if (!v) { note.className = 'hint'; note.textContent = 'Sonará en la pantalla del anfitrión. Cada jugador puede abrirla en su teléfono si quiere.'; }
      else if (m) { note.className = 'hint'; note.textContent = m.kind === 'spotify' ? 'Spotify listo. Ojo: sin sesión de Spotify en el navegador solo suenan 30 segundos de cada canción.' : 'YouTube listo: se repetirá en bucle.'; }
      else { note.className = 'warn'; note.textContent = 'Ese link no es de Spotify o YouTube. Copia el link de compartir de la canción o playlist.'; }
    });
    app.querySelector('#join-form')?.addEventListener('submit', onJoin);
  }

  async function onMod(e) {
    const f = e.target.files?.[0]; if (!f) { deck = DEFAULT_DECK; deckNote = ''; return; }
    const note = app.querySelector('#deck-note'), btn = app.querySelector('#create-room');
    note.textContent = 'Leyendo baraja…'; note.className = 'hint'; busy = true; btn.disabled = true;
    let r;
    try {
      const { loadMod } = await import('../media/mod-loader.js');
      r = await loadMod(f, (i, n) => { note.textContent = `Preparando cartas ${i} de ${n}…`; });
    } catch (err) { console.error(err); r = { ok: false, error: 'No se pudo leer la baraja. Intenta con otro archivo.' }; }
    finally { busy = false; btn.disabled = false; }
    if (!r.ok) { deck = DEFAULT_DECK; e.target.value = ''; note.textContent = r.error + ' Se usará la baraja clásica.'; note.className = 'warn'; deckNote = ''; return; }
    deck = r.deck; deckNote = `Baraja: ${deck.meta.name} (${deck.meta.count} cartas)` + (r.warning ? ` · ${r.warning}` : '');
    note.textContent = deckNote; note.className = r.warning ? 'warn' : 'hint';
  }

  async function onPhoto(e) {
    const f = e.target.files?.[0]; if (!f) return;
    try { const { compressSelfie } = await import('../media/images.js'); photo = await compressSelfie(f); }
    catch { toast('No pudimos leer esa foto. Prueba con otra.'); return; }
    const code = app.querySelector('#join-code').value, name = app.querySelector('#join-name').value;
    draw(); app.querySelector('#join-code').value = code; app.querySelector('#join-name').value = name;
  }

  async function onCreate(e) {
    e.preventDefault(); if (busy) return;
    const clamp = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    const config = {
      rule: app.querySelector('#rule').value === 'familiar' ? 'familiar' : 'cantina',
      boardsPerPlayer: clamp(app.querySelector('#boards-per').value, 1, 5, 1),
      gritoMs: clamp(app.querySelector('#grito').value, 0, 10, 3) * 1000,
      showTop5: app.querySelector('#top5').checked,
      trunca: app.querySelector('#trunca').checked,
      theme: THEMES[app.querySelector('#theme').value] ? app.querySelector('#theme').value : 'casual',
      ...(parseMusic(app.querySelector('#music').value) ? { music: app.querySelector('#music').value.trim().slice(0, 300) } : {}),
      seed: secureSeed(),
    };
    busy = true; app.querySelector('#create-room').disabled = true;
    try {
      // Limpia salas viejas de este anfitrión.
      const mine = JSON.parse(localStorage.getItem(MY_ROOMS) || '[]');
      await Promise.allSettled(mine.map(c => api.closeRoom(c)));
      api.cleanupStale().catch(() => {}); // salas abandonadas de cualquiera (más de 24 h)
      let code;
      for (let i = 0; i < 5; i++) { code = makeRoomCode(); if (!(await api.getRoom(code))) break; }
      await api.createRoom(code, { config, deck });
      localStorage.setItem(MY_ROOMS, JSON.stringify([code]));
      location.hash = `#/host/${code}`;
    } catch (err) { console.error(err); toast('No se pudo crear la sala. Revisa tu conexión.'); busy = false; draw(); }
  }

  async function onJoin(e) {
    e.preventDefault(); if (busy) return;
    const code = app.querySelector('#join-code').value.trim().toUpperCase();
    const name = app.querySelector('#join-name').value.trim();
    if (!/^[A-Z]{5}$/.test(code)) { toast('La clave tiene 5 letras.'); return; }
    if (!name) { toast(ERR['nombre-vacio']); return; }
    busy = true; app.querySelector('#join').disabled = true;
    try {
      await api.joinRoom(code, { name, photo });
      localStorage.setItem('loteria-name', name);
      location.hash = `#/play/${code}`;
    } catch (err) {
      toast(ERR[err.message] || 'No se pudo entrar. Revisa tu conexión.');
      busy = false; app.querySelector('#join').disabled = false;
    }
  }

  draw();
  return () => {};
}
