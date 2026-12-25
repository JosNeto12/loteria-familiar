import { makeRoomCode } from '../logic/code.js';
import { secureSeed } from '../logic/rng.js';
import { DEFAULT_DECK } from '../logic/deck.js';
import { esc, toast, avatar } from './common.js';
import { THEMES, applyTheme, modeToggleHTML, themeLabel } from './theme.js';
import { parseMusic } from '../logic/music.js';
import { takePendingDeck } from './pending.js';
import { L, langToggleHTML } from './i18n.js';
import { fillWithClassic } from '../logic/deck.js';

const MY_ROOMS = 'loteria-my-rooms';
const ERR = () => ({
  'sala-no-existe': L('No encontramos esa sala. Revisa la clave.', "We couldn't find that room. Check the code."),
  'nombre-repetido': L('Ese nombre ya está en la sala. Usa otro o un sobrenombre.', 'That name is already in the room. Use another one or a nickname.'),
  'nombre-vacio': L('Escribe tu nombre o sobrenombre.', 'Type your name or nickname.'),
});

const musicHint = () => L('Sonará en la pantalla del anfitrión. Cada jugador puede abrirla en su teléfono si quiere.', "It plays on the host's screen. Each player can open it on their phone if they want.");

export function renderHome(app, api, prefillCode, openCreate) {
  let mode = prefillCode ? 'join' : openCreate ? 'create' : 'menu';
  let deck = DEFAULT_DECK, deckNote = '', photo = null, busy = false, theme = 'navidad';
  const pending = takePendingDeck();
  if (pending) { deck = pending; mode = 'create'; deckNote = L(`Baraja: ${deck.meta.name} (${deck.meta.count} cartas) · hecha en el Creador`, `Deck: ${deck.meta.name} (${deck.meta.count} cards) · made in the Creator`); }

  function draw() {
    app.innerHTML = `
      <header class="hero"><div class="row between"><span class="eyebrow">${L('Para jugar en familia', 'A family game')}</span><div class="head-right">${langToggleHTML()}${modeToggleHTML()}</div></div><h1>¡Lotería!</h1>
        <p class="hint">${L('Un anfitrión canta las cartas y cada quien juega desde su teléfono.', 'A host calls the cards and everyone plays on their own phone.')}</p></header>
      ${mode === 'menu' ? `
        <div class="stack">
          <button id="create" class="btn btn-orange btn-big">${L('Crear sala', 'Create room')}</button>
          <button id="join-open" class="btn btn-blue btn-big">${L('Unirme a una sala', 'Join a room')}</button>
          <a id="creator-open" class="btn btn-soft" href="#/mod">${L('Crear mi baraja (MOD)', 'Make my own deck (MOD)')}</a>
        </div>` : ''}
      ${mode === 'create' ? `
        <form id="create-form" class="panel stack" novalidate>
          <h2>${L('Nueva sala', 'New room')}</h2>
          <label class="field">${L('Reglas', 'Rules')}
            <select id="rule" class="input"><option value="cantina">${L('De cantina: si no la marcas a tiempo, se pierde', "Cantina: if you don't mark it in time, it's lost")}</option><option value="familiar">${L('Familiares: queda bloqueada un turno y luego se puede marcar', 'Family: locked for one turn, then you can mark it')}</option></select></label>
          <label class="field">${L('Tema de la sala', 'Room theme')}
            <select id="theme" class="input">${Object.entries(THEMES).map(([k, v]) => `<option value="${k}"${k === theme ? ' selected' : ''}>${themeLabel(k)}</option>`).join('')}</select></label>
          <label class="field">${L('Tableros por jugador (1 a 5)', 'Boards per player (1 to 5)')}<input id="boards-per" class="input" type="number" min="1" max="5" value="1" inputmode="numeric"></label>
          <label class="field">${L('Segundos del grito antes de voltear (0 a 10)', 'Seconds of the call before flipping (0 to 10)')}<input id="grito" class="input" type="number" min="0" max="10" value="3" inputmode="numeric"></label>
          <label class="check"><input id="top5" type="checkbox" checked> ${L('Ver el orden de todos los jugadores en mi pantalla', "See every player's standing on my screen")}</label>
          <label class="check trunca-opt"><input id="trunca" type="checkbox"> <span><strong>${L('Modo Papá Trunca', 'Papá Trunca mode')}</strong><br><span class="hint">${L('Veo la siguiente carta, a quién le sirve, y puedo barajearla. También se activa durante la partida.', 'I see the next card, who needs it, and can reshuffle it. It can also be turned on mid-game.')}</span></span></label>
          <label class="field">${L('Música de fondo (opcional): pega un link de Spotify o YouTube', 'Background music (optional): paste a Spotify or YouTube link')}<input id="music" class="input" type="url" inputmode="url" placeholder="https://open.spotify.com/playlist/…" autocomplete="off"></label>
          <p id="music-note" class="hint">${musicHint()}</p>
          <label class="field">${L('Baraja personalizada (MOD .zip, opcional)', 'Custom deck (MOD .zip, optional)')}<input id="mod" class="input" type="file" accept=".zip,application/zip"></label>
          <p id="deck-note" class="hint">${esc(deckNote || L(`Baraja: ${deck.meta.name} (${deck.meta.count} cartas)`, `Deck: ${deck.meta.name} (${deck.meta.count} cards)`))}</p>
          <label class="check" id="fill-row" ${deck.meta.count < 54 ? '' : 'hidden'}><input id="fill-classic" type="checkbox" checked> ${L('Completar con la baraja clásica hasta 54 cartas', 'Fill up to 54 cards with the classic deck')}</label>
          <button id="create-room" class="btn btn-orange btn-big" type="submit" ${busy ? 'disabled' : ''}>${L('Crear sala', 'Create room')}</button>
          <button id="back" class="btn btn-soft" type="button">${L('Volver', 'Back')}</button>
        </form>` : ''}
      ${mode === 'join' ? `
        <form id="join-form" class="panel stack" novalidate>
          <h2>${L('Entrar a una sala', 'Join a room')}</h2>
          <label class="field">${L('Clave de la sala', 'Room code')}<input id="join-code" class="input code-input" maxlength="5" autocomplete="off" autocapitalize="characters" value="${esc(prefillCode)}"></label>
          <label class="field">${L('Tu nombre o sobrenombre', 'Your name or nickname')}<input id="join-name" class="input" maxlength="20" autocomplete="nickname" value="${esc(localStorage.getItem('loteria-name') || '')}"></label>
          <div class="field"><span>${L('Tu foto de hoy (opcional)', "Today's photo (optional)")}</span>
            <div class="selfie-preview">${photo ? avatar({ photo }, 'avatar-lg') : avatar({ name: document.getElementById?.('join-name')?.value || '?' }, 'avatar-lg')}
              <label class="btn btn-soft btn-small">${L('Tomar o elegir foto', 'Take or pick a photo')}<input id="join-photo" class="sr-only" type="file" accept="image/*"></label></div></div>
          <button id="join" class="btn btn-blue btn-big" type="submit" ${busy ? 'disabled' : ''}>${L('Entrar', 'Join')}</button>
          <button id="back" class="btn btn-soft" type="button">${L('Volver', 'Back')}</button>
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
      if (!v) { note.className = 'hint'; note.textContent = musicHint(); }
      else if (m) { note.className = 'hint'; note.textContent = m.kind === 'spotify' ? L('Spotify listo. Ojo: sin sesión de Spotify en el navegador solo suenan 30 segundos de cada canción.', 'Spotify ready. Note: without a Spotify login in the browser, only 30 seconds of each song play.') : L('YouTube listo: se repetirá en bucle.', 'YouTube ready: it will loop.'); }
      else { note.className = 'warn'; note.textContent = L('Ese link no es de Spotify o YouTube. Copia el link de compartir de la canción o playlist.', "That link isn't from Spotify or YouTube. Copy the song or playlist share link."); }
    });
    app.querySelector('#join-form')?.addEventListener('submit', onJoin);
  }

  async function onMod(e) {
    const f = e.target.files?.[0]; if (!f) { deck = DEFAULT_DECK; deckNote = ''; return; }
    const note = app.querySelector('#deck-note'), btn = app.querySelector('#create-room');
    note.textContent = L('Leyendo baraja…', 'Reading deck…'); note.className = 'hint'; busy = true; btn.disabled = true;
    let r;
    try {
      const { loadMod } = await import('../media/mod-loader.js');
      r = await loadMod(f, (i, n) => { note.textContent = L(`Preparando cartas ${i} de ${n}…`, `Preparing cards ${i} of ${n}…`); });
    } catch (err) { console.error(err); r = { ok: false, error: L('No se pudo leer la baraja. Intenta con otro archivo.', "Couldn't read the deck. Try another file.") }; }
    finally { busy = false; btn.disabled = false; }
    if (!r.ok) { deck = DEFAULT_DECK; e.target.value = ''; note.textContent = r.error + L(' Se usará la baraja clásica.', ' The classic deck will be used.'); note.className = 'warn'; deckNote = ''; app.querySelector('#fill-row').hidden = true; return; }
    deck = r.deck; deckNote = L(`Baraja: ${deck.meta.name} (${deck.meta.count} cartas)`, `Deck: ${deck.meta.name} (${deck.meta.count} cards)`) + (r.warning ? ` · ${r.warning}` : '');
    note.textContent = deckNote; note.className = r.warning ? 'warn' : 'hint';
    app.querySelector('#fill-row').hidden = deck.meta.count >= 54;
  }

  async function onPhoto(e) {
    const f = e.target.files?.[0]; if (!f) return;
    try { const { compressSelfie } = await import('../media/images.js'); photo = await compressSelfie(f); }
    catch { toast(L('No pudimos leer esa foto. Prueba con otra.', "We couldn't read that photo. Try another one.")); return; }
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
      const useDeck = deck.meta.count < 54 && app.querySelector('#fill-classic')?.checked ? fillWithClassic(deck) : deck;
      await api.createRoom(code, { config, deck: useDeck });
      localStorage.setItem(MY_ROOMS, JSON.stringify([code]));
      location.hash = `#/host/${code}`;
    } catch (err) { console.error(err); toast(L('No se pudo crear la sala. Revisa tu conexión.', "Couldn't create the room. Check your connection.")); busy = false; draw(); }
  }

  async function onJoin(e) {
    e.preventDefault(); if (busy) return;
    const code = app.querySelector('#join-code').value.trim().toUpperCase();
    const name = app.querySelector('#join-name').value.trim();
    if (!/^[A-Z]{5}$/.test(code)) { toast(L('La clave tiene 5 letras.', 'The code has 5 letters.')); return; }
    if (!name) { toast(ERR()['nombre-vacio']); return; }
    busy = true; app.querySelector('#join').disabled = true;
    try {
      await api.joinRoom(code, { name, photo });
      localStorage.setItem('loteria-name', name);
      location.hash = `#/play/${code}`;
    } catch (err) {
      toast(ERR()[err.message] || L('No se pudo entrar. Revisa tu conexión.', "Couldn't join. Check your connection."));
      busy = false; app.querySelector('#join').disabled = false;
    }
  }

  draw();
  return () => {};
}
