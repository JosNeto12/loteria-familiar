import { makeRoomCode } from '../logic/code.js';
import { secureSeed } from '../logic/rng.js';
import { DEFAULT_DECK } from '../logic/deck.js';
import { esc, toast, avatar, ICON } from './common.js';
import { isTV } from './tv.js';
import { slidePill, smoothDetails } from './fx.js';
import { brandHeaderHTML, brandName, brandSub, brandHero } from './brand.js';
import { THEMES, applyTheme, modeToggleHTML, themeLabel } from './theme.js';
import { parseMusic } from '../logic/music.js';
import { takePendingDeck } from './pending.js';
import { L, langToggleHTML } from './i18n.js';
import { fillWithClassic } from '../logic/deck.js';
import { bingoDeck } from '../logic/bingo.js';

const MY_ROOMS = 'loteria-my-rooms';
const ERR = () => ({
  'sala-no-existe': L('No encontramos esa sala. Revisa la clave.', "We couldn't find that room. Check the code."),
  'nombre-repetido': L('Ese nombre ya está en la sala. Usa otro o un sobrenombre.', 'That name is already in the room. Use another one or a nickname.'),
  'nombre-vacio': L('Escribe tu nombre o sobrenombre.', 'Type your name or nickname.'),
});

const musicHint = () => L('Sonará en la pantalla del anfitrión. Cada jugador puede abrirla en su teléfono si quiere.', "It plays on the host's screen. Each player can open it on their phone if they want.");

export function renderHome(app, api, prefillCode, openCreate, game = 'loteria', joinOnly = false) {
  const tv = isTV();
  let mode = (prefillCode || joinOnly) && !tv ? 'join' : 'create';
  const G = game;
  let deck = DEFAULT_DECK, deckNote = '', photo = null, busy = false, theme = 'navidad';
  const pending = takePendingDeck();
  if (pending && G === 'loteria') { deck = pending; mode = 'create'; deckNote = L(`Baraja: ${deck.meta.name} (${deck.meta.count} cartas) · hecha en el Creador`, `Deck: ${deck.meta.name} (${deck.meta.count} cards) · made in the Creator`); }

  let codePreview = makeRoomCode(), lastTab = null;
  function draw() {
    const tab = mode === 'join' ? 'join' : 'create';
    app.innerHTML = `
      ${brandHeaderHTML(theme, joinOnly ? 'portal' : G)}
      <section class="hero"><a class="hint back-link" href="#/">← ${L('Todos los juegos', 'All games')}</a><h1 class="brand-hero">${joinOnly ? L('¡Únete a la partida!', 'Join the game!') : brandHero(theme, G)}</h1>
        <p class="hint">${joinOnly ? L('Escribe tu nombre y la clave de 5 letras que te compartieron (o escanea el QR de la pantalla).', 'Type your name and the 5-letter code you were sent (or scan the QR on the screen).') : L('Crea una sala en segundos o entra con el código que te compartieron. Sin cuentas ni registros.', 'Create a room in seconds or join with the code you were sent. No accounts, no sign-up.')}</p></section>
      <section class="panel stack" style="gap:16px">
        ${joinOnly ? '' : tv ? `<div class="tv-note"><strong>${L('Modo TV', 'TV mode')}</strong> · ${L('Esta pantalla será el anfitrión. Los jugadores se unen con su teléfono escaneando el código QR, y con el botón OK del control se canta cada carta.', 'This screen will host. Players join with their phones by scanning the QR code, and the OK button on the remote calls each card.')}</div>` : `<div class="seg" role="tablist">
          <button id="create" class="seg-btn" role="tab" aria-selected="${tab === 'create'}" type="button">${L('Crear sala', 'Create room')}</button>
          <button id="join-open" class="seg-btn" role="tab" aria-selected="${tab === 'join'}" type="button">${L('Unirse a sala', 'Join room')}</button>
        </div>`}
      ${tab === 'create' ? `
        <form id="create-form" class="stack" style="gap:16px" novalidate>
          <div class="code-box"><div class="stack" style="gap:2px"><span class="label">${L('Código rápido de sala', 'Quick room code')}</span><span id="code-preview" class="code-mono">${esc(codePreview)}</span></div>
            <button id="new-code" class="btn btn-soft btn-small" type="button">${ICON.refresh}${L('Cambiar', 'Change')}</button></div>
          <label class="field">${L('Tema de la sala', 'Room theme')}
            <select id="theme" class="input">${Object.keys(THEMES).map(k => `<option value="${k}"${k === theme ? ' selected' : ''}>${themeLabel(k)}</option>`).join('')}</select></label>
          ${G === 'bingo' ? `<label class="field">${L('¿Cómo se gana?', 'How do you win?')}
            <select id="pattern" class="input"><option value="line">${L('Línea: fila, columna o diagonal', 'Line: row, column or diagonal')}</option><option value="full">${L('Cartón lleno', 'Full card')}</option></select></label>` : G === 'globos' ? `<label class="field">${L('Si te sale tu propio color…', 'If you get your own color…')}
            <select id="own-color" class="input"><option value="pop">${L('¡Ups! Revientas uno de tus globos', 'Oops! You pop one of your own')}</option><option value="safe">${L('Te salvas y pasa el turno', "You're safe and the turn passes")}</option></select></label>
          <label class="field">${L('Globos por jugador (3 a 10)', 'Balloons per player (3 to 10)')}<input id="balloons" class="input" type="number" min="3" max="10" value="8" inputmode="numeric"></label>
          <label class="field">${L('Premio (opcional): se ve al final del camino de globos', 'Prize (optional): shown at the end of the balloon path')}<input id="prize" class="input" maxlength="40" placeholder="${L('Ej. Una pizza 🍕', 'E.g. A pizza 🍕')}" autocomplete="off"></label>
          <label class="field">${L('Música de fondo (opcional): link de Spotify o YouTube', 'Background music (optional): Spotify or YouTube link')}<input id="music" class="input" type="url" inputmode="url" placeholder="https://open.spotify.com/playlist/…" autocomplete="off"></label>
          <p id="music-note" class="hint">${musicHint()}</p>` : `<label class="field">${L('Reglas', 'Rules')}
            <select id="rule" class="input"><option value="cantina">${L('De cantina: si no la marcas a tiempo, se pierde', "Cantina: if you don't mark it in time, it's lost")}</option><option value="familiar">${L('Familiares: queda bloqueada un turno y luego se puede marcar', 'Family: locked for one turn, then you can mark it')}</option></select></label>`}
          ${G === 'globos' ? '' : `<details id="more-opts" class="more"><summary>${G === 'bingo' ? L('Más opciones: cartones, tiempo, música, Papá Trunca', 'More options: cards, timing, music, Papá Trunca') : L('Más opciones: tableros, tiempo, música, baraja, Papá Trunca', 'More options: boards, timing, music, deck, Papá Trunca')}</summary>
            <div class="stack" style="gap:14px;padding-top:12px">
              <label class="field">${G === 'bingo' ? L('Cartones por jugador (1 a 5)', 'Cards per player (1 to 5)') : L('Tableros por jugador (1 a 5)', 'Boards per player (1 to 5)')}<input id="boards-per" class="input" type="number" min="1" max="5" value="1" inputmode="numeric"></label>
              <label class="field">${G === 'bingo' ? L('Segundos de suspenso antes de mostrar la bola (0 a 10)', 'Seconds of suspense before showing the ball (0 to 10)') : L('Segundos del grito antes de voltear (0 a 10)', 'Seconds of the call before flipping (0 to 10)')}<input id="grito" class="input" type="number" min="0" max="10" value="${G === 'bingo' ? 2 : 3}" inputmode="numeric"></label>
              <label class="check"><input id="top5" type="checkbox" checked> ${L('Ver el orden de todos los jugadores en mi pantalla', "See every player's standing on my screen")}</label>
              <label class="check trunca-opt"><input id="trunca" type="checkbox"> <span><strong>${L('Modo Papá Trunca', 'Papá Trunca mode')}</strong><br><span class="hint">${L('Veo la siguiente carta, a quién le sirve, y puedo barajearla. También se activa durante la partida.', 'I see the next card, who needs it, and can reshuffle it. It can also be turned on mid-game.')}</span></span></label>
              <label class="field">${L('Música de fondo (opcional): pega un link de Spotify o YouTube', 'Background music (optional): paste a Spotify or YouTube link')}<input id="music" class="input" type="url" inputmode="url" placeholder="https://open.spotify.com/playlist/…" autocomplete="off"></label>
              <p id="music-note" class="hint">${musicHint()}</p>
              ${G === 'loteria' ? `<label class="field">${L('Baraja personalizada (MOD .zip, opcional)', 'Custom deck (MOD .zip, optional)')}<input id="mod" class="input" type="file" accept=".zip,application/zip"></label>` : ''}
            </div></details>`}
          ${G === 'loteria' ? `<p id="deck-note" class="hint">${esc(deckNote || L(`Baraja: ${deck.meta.name} (${deck.meta.count} cartas)`, `Deck: ${deck.meta.name} (${deck.meta.count} cards)`))}</p>` : ''}
          <label class="check" id="fill-row" ${G === 'loteria' && deck.meta.count < 54 ? '' : 'hidden'}><input id="fill-classic" type="checkbox" checked> ${L('Completar con la baraja clásica hasta 54 cartas', 'Fill up to 54 cards with the classic deck')}</label>
          <button id="create-room" class="btn btn-blue btn-big" type="submit" ${busy ? 'disabled' : ''}>${ICON.cards}${L('Crear sala', 'Create room')}</button>
        </form>` : `
        <form id="join-form" class="stack" style="gap:16px" novalidate>
          <label class="field">${L('Tu apodo', 'Your nickname')}<input id="join-name" class="input" maxlength="20" autocomplete="nickname" placeholder="${L('Ej. Tía Lupita', 'E.g. Aunt Lupita')}" value="${esc(localStorage.getItem('loteria-name') || '')}"></label>
          <label class="field">${L('Código de la sala', 'Room code')}<input id="join-code" class="input code-input" maxlength="5" autocomplete="off" autocapitalize="characters" value="${esc(prefillCode)}"></label>
          <div class="field"><span>${L('Tu foto de hoy (opcional)', "Today's photo (optional)")}</span>
            <div class="selfie-preview">${photo ? avatar({ photo }, 'avatar-lg') : avatar({ name: localStorage.getItem('loteria-name') || '?' }, 'avatar-lg')}
              <label class="btn btn-soft btn-small">${L('Tomar o elegir foto', 'Take or pick a photo')}<input id="join-photo" class="sr-only" type="file" accept="image/*"></label></div></div>
          <button id="join" class="btn btn-blue btn-big" type="submit" ${busy ? 'disabled' : ''}>${ICON.cards}${L('Entrar a jugar', 'Join and play')}</button>
        </form>`}
      </section>
      ${tv || G !== 'loteria' || joinOnly ? '' : `<a id="creator-open" class="btn btn-soft" href="#/mod">${L('Crear mi baraja (MOD)', 'Make my own deck (MOD)')}</a>`}
      <p class="hint" style="text-align:center"><a id="tv-switch" href="?tv=${tv ? '0' : '1'}">${tv ? L('¿No es una TV? Usar modo normal', 'Not a TV? Use normal mode') : L('¿Vas a usar esta pantalla como TV? Activar modo TV', 'Using this screen as a TV? Turn on TV mode')}</a></p>`;
    bind();
  }

  function bind() {
    const seg = app.querySelector('.seg'); const tabIdx = mode === 'join' ? 1 : 0;
    if (seg) { slidePill(seg, lastTab, tabIdx); lastTab = tabIdx; }
    smoothDetails(app.querySelector('#more-opts'));
    if (tv) app.querySelector('#create-room')?.focus({ preventScroll: true });
    app.querySelector('#create')?.addEventListener('click', () => { if (mode !== 'create') { mode = 'create'; draw(); } });
    app.querySelector('#join-open')?.addEventListener('click', () => { if (mode !== 'join') { mode = 'join'; draw(); } });
    app.querySelector('#new-code')?.addEventListener('click', () => { codePreview = makeRoomCode(); app.querySelector('#code-preview').textContent = codePreview; });
    app.querySelector('#mod')?.addEventListener('change', onMod);
    app.querySelector('#join-photo')?.addEventListener('change', onPhoto);
    app.querySelector('#create-form')?.addEventListener('submit', onCreate);
    app.querySelector('#theme')?.addEventListener('change', e => { theme = e.target.value; applyTheme(theme); for (const [sel, fn] of [['.brand-name', brandName], ['.brand-sub', brandSub], ['.brand-hero', brandHero]]) { const el = app.querySelector(sel); if (el) el.textContent = fn(theme, G); } });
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
    prefillCode = code; draw(); app.querySelector('#join-code').value = code; app.querySelector('#join-name').value = name;
  }

  async function onCreate(e) {
    e.preventDefault(); if (busy) return;
    const clamp = (v, lo, hi, d) => { const n = parseInt(v, 10); return Number.isFinite(n) ? Math.min(hi, Math.max(lo, n)) : d; };
    const q = s => app.querySelector(s);
    const config = G === 'globos' ? {
      game: 'globos', ownColor: q('#own-color').value === 'safe' ? 'safe' : 'pop',
      balloons: clamp(q('#balloons').value, 3, 10, 8), boardsPerPlayer: 1,
      ...(q('#prize').value.trim() ? { prize: q('#prize').value.trim().slice(0, 40) } : {}),
    } : {
      ...(G === 'bingo' ? { game: 'bingo', pattern: q('#pattern').value === 'full' ? 'full' : 'line', rule: 'familiar' } : { rule: q('#rule').value === 'familiar' ? 'familiar' : 'cantina' }),
      boardsPerPlayer: clamp(q('#boards-per').value, 1, 5, 1),
      gritoMs: clamp(q('#grito').value, 0, 10, 3) * 1000,
      showTop5: q('#top5').checked,
      trunca: q('#trunca').checked,
    };
    Object.assign(config, {
      theme: THEMES[app.querySelector('#theme').value] ? app.querySelector('#theme').value : 'casual',
      ...(parseMusic(app.querySelector('#music').value) ? { music: app.querySelector('#music').value.trim().slice(0, 300) } : {}),
      seed: secureSeed(),
    });
    busy = true; app.querySelector('#create-room').disabled = true;
    try {
      // Limpia salas viejas de este anfitrión.
      const mine = JSON.parse(localStorage.getItem(MY_ROOMS) || '[]');
      await Promise.allSettled(mine.map(c => api.closeRoom(c)));
      api.cleanupStale().catch(() => {}); // salas abandonadas de cualquiera (más de 24 h)
      let code = codePreview;
      for (let i = 0; i < 5 && (await api.getRoom(code)); i++) code = makeRoomCode();
      const useDeck = G === 'bingo' ? bingoDeck() : G === 'globos' ? { meta: { name: 'Globos', count: 0 } } : deck.meta.count < 54 && app.querySelector('#fill-classic')?.checked ? fillWithClassic(deck) : deck;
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
