// Pantallas del juego de Globos (anfitrión y jugador). El anfitrión es el árbitro: recibe las jugadas
// (botella elegida, globo reventado), decide el color al azar y escribe el estado en rooms/$code/current.
import { esc, toast, avatar, ICON, keepAwake, inviteHTML, bindInvite, isFake } from './common.js';
import { headerHTML } from './lobby.js';
import { applyTheme } from './theme.js';
import { L } from './i18n.js';
import { hostMusicHTML, playerMusicHTML, preserveMusic } from './music.js';
import { isTV, isOkKey, qrSVG, joinLink } from './tv.js';
import { secureInt } from '../logic/rng.js';
import { COLORS, colorByN, bottleCols, canOpen, startState, shake, pop, skip, standings } from '../logic/globos.js';
import { ownedBoards, allPlayers } from './state.js';
import { nextGameHTML, bindNextGame, watchGame } from './nextgame.js';
import { shakeBottle, popIn, inflatePop, burst, celebrateOnce, countText } from './fx.js';

const fast = () => isFake() && new URLSearchParams(location.search).has('fast');
const SHAKE_MS = () => (fast() ? 50 : 2000);      // la botella se agita 2 s antes de abrirse
const SAFE_MS = () => (fast() ? 300 : 2500);      // cuánto se ve "te salvaste" antes de pasar el turno
const FLASH_MS = () => (fast() ? 300 : 1600);     // el "¡PUM!" que se ve después de reventar
const AUTO_POP_MS = () => (fast() ? 4000 : 25000); // si nadie revienta, el anfitrión revienta uno solo
const cname = c => (c ? L(c.es, c.en) : '');
const colorOf = (room, uid) => colorByN(ownedBoards(room, uid)[0]);
// Firebase guarda los arreglos como objetos (y quita los vacíos): aquí se normalizan.
const stateOf = room => {
  const c = room.current; if (!c) return null;
  const opened = {}; for (const [k, v] of Object.entries(c.opened || {})) if (v) opened[k] = true;
  return { ...c, order: Object.values(c.order || {}), out: Object.values(c.out || {}), bottles: Object.values(c.bottles || {}), opened };
};

// ---------- Dibujos ----------
export function balloonSVG(hex, popped = false) {
  if (popped) return `<svg class="balloon popped" viewBox="0 0 40 56" aria-hidden="true"><g fill="${hex}" opacity=".55"><path d="M20 10l3 7 7-2-4 6 7 4-8 1 2 8-7-5-6 6 1-8-8-1 7-4-4-6 7 2z"/></g></svg>`;
  return `<svg class="balloon" viewBox="0 0 40 56" aria-hidden="true"><path d="M20 2C10 2 4 10 4 19c0 11 9 19 16 21 7-2 16-10 16-21C36 10 30 2 20 2z" fill="${hex}"/>
    <ellipse cx="13" cy="13" rx="4" ry="6" fill="#fff" opacity=".35"/><path d="M17 40l3 4 3-4z" fill="${hex}"/><path d="M20 44c-3 4 3 6 0 11" stroke="#888" stroke-width="1.2" fill="none"/></svg>`;
}
export function bottleSVG(liquid = 'url(#mix)') {
  return `<svg class="bottle-svg" viewBox="0 0 48 96" aria-hidden="true"><defs><linearGradient id="mix" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="#E53935"/><stop offset=".25" stop-color="#FDD835"/><stop offset=".5" stop-color="#43A047"/><stop offset=".75" stop-color="#1E88E5"/><stop offset="1" stop-color="#8E24AA"/></linearGradient></defs>
    <rect x="18" y="2" width="12" height="8" rx="2" fill="#8D6E63"/><path d="M19 10h10v14c0 4 13 8 13 22v40a8 8 0 0 1-8 8H14a8 8 0 0 1-8-8V46c0-14 13-18 13-22z" fill="#fff" fill-opacity=".35" stroke="currentColor" stroke-opacity=".35" stroke-width="2"/>
    <path d="M8 52h32v34a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6z" fill="${liquid}" opacity=".85"/><path d="M12 30c-2 6-3 12-3 20" stroke="#fff" stroke-opacity=".6" stroke-width="3" stroke-linecap="round" fill="none"/></svg>`;
}

// ---------- Sonido (sin archivos) ----------
let actx;
function popSound() {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const len = 0.18 * actx.sampleRate, buf = actx.createBuffer(1, len, actx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 4);
    const src = actx.createBufferSource(), g = actx.createGain(); g.gain.value = 0.9; src.buffer = buf; src.connect(g).connect(actx.destination); src.start();
  } catch { /* sin audio */ }
}

// ---------- Pantalla ----------
export function renderGlobos(app, api, code, asHost) {
  const uid = api.uid;
  let room = null, shaking = false, pickedBottle = null, lastBalloons = null, lastSeqSeen = null, autoPopTimer = null, musicOpen = false, flashUntil = 0, flashTimer = null, shakeStart = 0, fxPopSeq = null, fxFlashSeq = null, fxWinRound = null;
  const done = new Set();
  const wake = keepAwake();
  const onKey = e => {
    if (!asHost || !isTV() || !isOkKey(e) || !room) return;
    const t = e.target; if (t && t !== document.body && t.matches?.('button:not(#start):not(#play-again), a, input, select, textarea')) return;
    const btn = app.querySelector(room.status === 'lobby' ? '#start' : room.status === 'ended' ? '#play-again' : '#__none');
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  };
  window.addEventListener('keydown', onKey);


  function render() {
    if (!room) { app.className = ''; app.innerHTML = `<div class="panel stack"><h2>${L('La sala ya no existe', 'This room no longer exists')}</h2><a class="btn btn-blue" href="#/">${L('Volver al inicio', 'Back to start')}</a></div>`; return; }
    applyTheme(room.config?.theme);
    if (asHost && room.host !== uid) { app.innerHTML = `<div class="panel stack"><h2>${L('Esta sala tiene otro anfitrión', 'This room has another host')}</h2><a class="btn btn-blue" href="#/join/${esc(code)}">${L('Unirme', 'Join')}</a></div>`; return; }
    if (!asHost && !room.players?.[uid]) { location.hash = `#/join/${code}`; return; }
    if (room.status === 'lobby') { lastBalloons = null; pickedBottle = null; app.className = asHost && isTV() ? 'tv-lobby' : ''; preserveMusic(app, () => { app.innerHTML = asHost ? hostLobbyHTML() : playerLobbyHTML(); }); bindLobby(); return; }
    if (room.status === 'ended') { app.className = ''; preserveMusic(app, () => { app.innerHTML = resultsHTML(); }); bindResults(); celebrateOnce(app, `${code}:${room.round || 1}`); return; }
    renderGame();
  }

  // ---------- Sala de espera ----------
  const sub = () => `${L('Globos', 'Balloons')} · ${room.config.balloons} ${L('globos', 'balloons')}${room.round > 1 ? ` · ${L('Partida', 'Game')} ${room.round}` : ''}`;
  const chip = c => c ? `<span class="color-chip" style="--c:${c.hex}"></span>${esc(cname(c))}` : `<span class="hint">${L('sin color', 'no color')}</span>`;
  function hostLobbyHTML() {
    const ps = allPlayers(room);
    const okAll = ps.length >= 2 && ps.every(p => p.ready && colorOf(room, p.uid));
    return `${headerHTML(code, `${L('Anfitrión', 'Host')} · ${sub()}`)}
      <section class="panel stack"><span class="eyebrow">${L('Comparte esta clave', 'Share this code')}</span><div id="room-code" class="code-big">${esc(code)}</div></section>
      <section class="panel qr-panel">${qrSVG(joinLink(code), L('Código QR para unirse', 'QR code to join'))}<div class="stack" style="gap:6px"><h2>${L('Escanea para jugar', 'Scan to play')}</h2><p class="hint">${L('Cada quien escoge su color y defiende sus globos.', 'Everyone picks a color and defends their balloons.')}</p></div></section>
      ${isTV() ? '' : inviteHTML(code, L('Invitar jugadores', 'Invite players'))}
      <section class="panel stack"><h2>${L('Jugadores', 'Players')} (${ps.length})</h2>
        ${ps.length ? ps.map(p => `<div class="player">${avatar(p)}<span class="name">${esc(p.name)}</span><span class="hint">${chip(colorOf(room, p.uid))}</span>
          <span class="badge${p.ready ? ' is-ready' : ''}">${p.ready ? L('Listo', 'Ready') : L('Esperando', 'Waiting')}</span>
          <button class="btn btn-soft btn-small kick" data-uid="${esc(p.uid)}">${L('Quitar', 'Remove')}</button></div>`).join('') : `<p class="hint">${L('Todavía no entra nadie.', 'Nobody has joined yet.')}</p>`}</section>
      <button id="start" class="btn btn-orange btn-big" ${okAll ? '' : 'disabled'}>${L('Empezar', 'Start')}${isTV() && okAll ? ` · ${L('pulsa OK', 'press OK')}` : ''}</button>
      <p class="hint">${okAll ? L('¡Todos listos!', 'Everyone is ready!') : L('Se necesitan al menos 2 jugadores, cada uno con su color y en Listo.', 'You need at least 2 players, each with a color and Ready.')}</p>
      <div id="host-music">${hostMusicHTML(room.config.music)}</div>
      <button id="close-room" class="btn btn-soft">${L('Cerrar sala', 'Close room')}</button>`;
  }
  function playerLobbyHTML() {
    const me = room.players[uid]; const mine = colorOf(room, uid); const claims = room.boardClaims || {};
    return `${headerHTML(code, sub())}
      <section class="panel stack"><div class="row">${avatar(me)}<h2 style="flex:1">${L('Hola', 'Hi')}, ${esc(me.name)}</h2></div>
        <p class="hint">${L(`Escoge tu color. Tendrás ${room.config.balloons} globos de ese color: ¡que no te los revienten!`, `Pick your color. You'll get ${room.config.balloons} balloons of that color: don't let them get popped!`)}</p></section>
      <section class="stack" aria-label="${L('Escoge tu color', 'Pick your color')}"><h2>${L('Escoge tu color', 'Pick your color')}</h2>
        <div class="color-picker">${COLORS.map(c => {
          const owner = claims['b' + c.n]; const isMine = owner === uid; const taken = owner && !isMine;
          return `<button class="color-opt" data-n="${c.n}" style="--c:${c.hex}" aria-pressed="${isMine}" ${taken || me.ready ? 'disabled' : ''} aria-label="${esc(cname(c))}${taken ? L(', ocupado', ', taken') : ''}">${balloonSVG(c.hex)}<span>${esc(cname(c))}</span>${taken ? `<span class="btaken">${esc(room.players[owner]?.name || L('Ocupado', 'Taken'))}</span>` : ''}</button>`;
        }).join('')}</div></section>
      <button id="ready" class="btn ${me.ready ? 'btn-soft' : 'btn-blue'} btn-big" aria-pressed="${!!me.ready}" ${mine ? '' : 'disabled'}>${me.ready ? L('¡Listo! (tocar para cambiar)', 'Ready! (tap to change)') : L('Listo', 'Ready')}</button>
      ${inviteHTML(code, L('Invita a más jugadores', 'Invite more players'))}
      <section class="panel stack"><h3>${L('En la sala', 'In the room')} (${allPlayers(room).length})</h3>
        ${allPlayers(room).map(p => `<div class="player">${avatar(p)}<span class="name">${esc(p.name)}</span><span class="hint">${chip(colorOf(room, p.uid))}</span><span class="badge${p.ready ? ' is-ready' : ''}">${p.ready ? L('Listo', 'Ready') : L('Esperando', 'Waiting')}</span></div>`).join('')}</section>
      <div id="player-music">${playerMusicHTML(room.config.music, musicOpen)}</div>`;
  }
  function bindLobby() {
    bindInvite(app);
    app.querySelector('#start')?.addEventListener('click', onStart);
    if (asHost && isTV()) app.querySelector('#start:not([disabled])')?.focus();
    app.querySelectorAll('.kick').forEach(b => b.addEventListener('click', () => api.kickPlayer(code, b.dataset.uid)));
    app.querySelector('#close-room')?.addEventListener('click', async e => { e.currentTarget.disabled = true; await api.closeRoom(code); location.hash = '#/'; });
    app.querySelector('#ready')?.addEventListener('click', () => api.setReady(code, !room.players[uid].ready));
    app.querySelectorAll('.color-opt').forEach(b => b.addEventListener('click', async () => {
      const n = Number(b.dataset.n); const mine = ownedBoards(room, uid);
      try {
        if (mine.includes(n)) { await api.releaseBoard(code, n); return; }
        for (const m of mine) await api.releaseBoard(code, m);
        if (!(await api.claimBoard(code, n))) toast(L('Ese color ya lo ganó alguien más.', 'Someone else just took that color.'));
      } catch { toast(L('No se pudo elegir el color. Intenta de nuevo.', "Couldn't pick that color. Try again.")); }
    }));
    app.querySelector('#player-music')?.addEventListener('click', e => { if (!e.target.closest('#music-toggle')) return; musicOpen = !musicOpen; app.querySelector('#player-music').innerHTML = playerMusicHTML(room.config.music, musicOpen); });
  }
  async function onStart(e) {
    e.currentTarget.disabled = true;
    const uids = allPlayers(room).filter(p => p.ready && colorOf(room, p.uid)).map(p => p.uid);
    await api.setGlobosState(code, startState(uids, room.config.balloons, secureInt));
    await api.startGame(code);
  }

  // ---------- Árbitro (solo anfitrión) ----------
  async function referee() {
    if (room.status !== 'playing') return;
    const s = stateOf(room); if (!s) return;
    for (const [u, c] of Object.entries(room.claims || {})) {
      const key = `${room.round || 1}:${u}:${c.seq}:${c.bottle ?? 'p'}`;
      if (done.has(key)) continue; done.add(key);
      try {
        if (u === s.who && c.seq === s.seq) {
          if (s.step === 'pick' && canOpen(s, c.bottle)) { await api.setGlobosState(code, shake(s, c.bottle)); }
          else if (s.step === 'pop' && c.pop) { await applyPop(s); }
        }
      } finally { api.dismissClaim(code, u).catch(() => {}); }
    }
    // Si quien tiene el turno ya no está en la sala, se le salta.
    if (s.step === 'pick' && !room.players?.[s.who]) await api.setGlobosState(code, skip(s));
    clearTimeout(autoPopTimer);
    if (s.step === 'pop') {
      // Si salió su propio globo y la regla es salvarse, no hay nada que reventar: se pasa el turno tras verlo.
      const safeSelf = s.target === s.who && room.config.ownColor === 'safe';
      const seqNow = s.seq;
      autoPopTimer = setTimeout(() => { const t = stateOf(room); if (room?.status === 'playing' && t?.step === 'pop' && t.seq === seqNow) applyPop(t); }, safeSelf ? SAFE_MS() : AUTO_POP_MS());
    }
  }
  async function applyPop(s) {
    const t = pop(s, room.config.ownColor);
    await api.setGlobosState(code, t);
    if (t.step === 'over') {
      const order = standings(t);
      await api.writeResults(code, { reason: 'globos', winner: t.winner, winners: [t.winner], podium: order.slice(0, 3), order, balloons: t.balloons });
    }
  }

  // ---------- Partida ----------
  function renderGame() {
    const s = stateOf(room); if (!s) { app.innerHTML = `<p class="hint">${L('Preparando…', 'Getting ready…')}</p>`; return; }
    app.className = 'wide';
    const myTurn = !asHost && s.who === uid;
    const P = u => room.players?.[u] || { name: '¿?' };
    const C = u => colorOf(room, u) || COLORS[9];
    if (lastSeqSeen !== s.seq) { if (lastSeqSeen != null && s.last && !s.last.skipped) flashUntil = Date.now() + FLASH_MS(); lastSeqSeen = s.seq; pickedBottle = null; shaking = false; }
    const popsNow = lastBalloons ? Object.keys(s.balloons).filter(u => s.balloons[u] < (lastBalloons[u] ?? 0)) : [];
    lastBalloons = { ...s.balloons };
    if (popsNow.length) popSound();
    const canPop = myTurn && s.step === 'pop' && !(s.target === s.who && room.config.ownColor === 'safe');
    const meOut = !asHost && room.players?.[uid] && s.order.includes(uid) && !(s.balloons[uid] > 0);

    // Orden de turnos (a un lado): sorteado en cada partida.
    const turnList = `<aside class="g-turns" aria-label="${L('Orden de turnos', 'Turn order')}"><h3>${L('Turnos', 'Turns')}</h3><ol>${s.order.map(u => {
      const n = s.balloons[u] || 0;
      return `<li class="${u === s.who ? 'now' : ''}${n ? '' : ' out'}" style="--c:${C(u).hex}">${avatar(P(u))}<span class="name">${esc(P(u).name)}${u === uid ? ` ${L('(Tú)', '(You)')}` : ''}</span><span class="mono gn"><span class="gn-n" data-u="${esc(u)}">${n}</span><span class="dot"></span></span></li>`;
    }).join('')}</ol></aside>`;

    // Tablero de botellas: una por globo, ya asignadas.
    // En el teléfono: tablero casi cuadrado. En la pantalla del anfitrión: filas largas al fondo, como en la mesa.
    const cols = asHost ? Math.min(s.bottles.length, Math.max(8, Math.ceil(s.bottles.length / 2))) : bottleCols(s.bottles.length);
    const bottles = `<div class="bottle-board" style="--cols:${cols}">${s.bottles.map((owner, i) => {
      const opened = !!s.opened[i]; const live = s.step === 'pop' && s.bottle === i;
      const chosen = pickedBottle === i;
      const liquid = opened || live ? C(owner).hex : undefined;
      return `<button class="bottle${opened ? ' opened' : ''}${chosen ? ' chosen' : ''}${chosen && shaking ? ' shaking' : ''}${live ? ' revealed' : ''}" data-b="${i}" ${myTurn && s.step === 'pick' && !shaking && !opened ? '' : 'disabled'} aria-label="${L('Botella', 'Bottle')} ${i + 1}${opened ? L(' (abierta)', ' (opened)') : ''}">${bottleSVG(liquid)}</button>`;
    }).join('')}</div>`;

    const whoN = P(s.who).name;
    let banner;
    if (meOut) banner = L('Te quedaste sin globos: mira cómo termina la partida', "You're out of balloons: watch how the game ends");
    else if (s.step === 'pick') banner = myTurn ? (shaking ? L('Agitando la botella…', 'Shaking the bottle…') : L('¡Te toca! Escoge una botella', 'Your turn! Pick a bottle')) : L(`Le toca a ${whoN}: está escogiendo botella…`, `${whoN}'s turn: picking a bottle…`);
    else banner = L(`¡Botella abierta! Trae un globo de ${P(s.target).name}`, `Bottle opened! It holds one of ${P(s.target).name}'s balloons`);

    // Camino al premio (pantalla del anfitrión): un carril de globos por jugador que llega al premio.
    const lanes = `<section class="g-path" aria-label="${L('Camino al premio', 'Path to the prize')}"><div class="lanes" style="--n:${s.order.length}">${s.order.map(u => {
      const n = s.balloons[u] || 0;
      return `<div class="lane${u === s.who ? ' now' : ''}${n ? '' : ' out'}" style="--c:${C(u).hex}"><div class="lane-head">${avatar(P(u))}<span class="name">${esc(P(u).name)}</span></div>
        <div class="lane-balloons">${Array.from({ length: s.total }, (_, i) => `<span class="${i < n ? '' : 'gone'}${i === n && popsNow.includes(u) ? ' just-popped' : ''}">${balloonSVG(C(u).hex, i >= n)}</span>`).join('')}</div></div>`;
    }).join('')}</div><div class="prize">🏆 ${esc(room.config.prize || L('El premio', 'The prize'))}</div></section>`;

    // Pantalla de reventar (y el "¡PUM!" después).
    let overlay = '';
    if (s.step === 'pop') {
      const t = s.target, tc = C(t);
      const self = t === s.who; const safe = self && room.config.ownColor === 'safe';
      const title = self ? (safe ? L(`¡Era su propio globo! ${whoN} se salva`, `It was their own balloon! ${whoN} is safe`) : L(`¡Ups! Era un globo de ${whoN}`, `Oops! It was ${whoN}'s own balloon`)) : L(`¡Salió un globo de ${P(t).name}!`, `It's one of ${P(t).name}'s balloons!`);
      overlay = `<div class="pop-screen" style="--c:${tc.hex}" role="dialog" aria-label="${L('Reventar globo', 'Pop the balloon')}"><div class="pop-card">
        <span class="eyebrow">${esc(cname(tc))}</span><h2>${esc(title)}</h2>
        ${canPop ? `<button id="pop-big" class="pop-big" aria-label="${L('Reventar el globo', 'Pop the balloon')}">${balloonSVG(tc.hex)}</button><p class="hint">${L('¡Tócalo para reventarlo!', 'Tap it to pop it!')}</p>`
          : `<div class="pop-big idle">${balloonSVG(tc.hex)}</div><p class="hint">${safe ? L('Pasa al siguiente turno…', 'Moving to the next turn…') : L(`${whoN} lo va a reventar…`, `${whoN} is about to pop it…`)}</p>`}
      </div></div>`;
    } else if (Date.now() < flashUntil && s.last && !s.last.skipped) {
      const l = s.last; const tc = C(l.target);
      overlay = `<div class="pop-screen flash" style="--c:${tc.hex}" aria-live="polite"><div class="pop-card"><div class="pop-big">${balloonSVG(tc.hex, !l.saved)}</div><h2>${l.saved ? L('¡A salvo!', 'Safe!') : '¡PUM!'}</h2><p>${esc(lastText(s))}</p></div></div>`;
      clearTimeout(flashTimer); flashTimer = setTimeout(() => { if (room?.status === 'playing') renderGame(); }, Math.max(50, flashUntil - Date.now()));
    }

    preserveMusic(app, () => {
      app.innerHTML = `<div id="globos-game" class="stack${asHost ? ' host' : ''}">
        ${headerHTML(code, asHost ? `${L('Anfitrión', 'Host')} · ${sub()}` : sub())}
        <div class="g-layout">${turnList}
          <div class="stack g-main">
            <section class="panel stack g-stage" style="--c:${C(s.step === 'pop' ? s.target : s.who).hex}">
              <p id="g-banner" class="g-banner">${esc(banner)}</p>
              ${bottles}
              <p class="hint g-count">${L(`${s.bottles.length - Object.keys(s.opened).length} botellas sin abrir`, `${s.bottles.length - Object.keys(s.opened).length} bottles left`)}</p>
            </section>
            ${asHost ? lanes : ''}
          </div></div>
        ${asHost ? `<button id="skip" class="btn btn-soft" type="button">${L('Saltar turno', 'Skip turn')} (${esc(whoN)})</button>${hostMusicHTML(room.config.music)}` : `<div id="player-music">${playerMusicHTML(room.config.music, musicOpen)}</div>`}
      </div>${overlay}`;
    });
    // Movimientos: botella agitándose, pantalla de reventar y "¡PUM!" (también en los carriles del anfitrión).
    if (shaking && pickedBottle != null) shakeBottle(app.querySelector(`.bottle[data-b="${pickedBottle}"]`), SHAKE_MS(), Date.now() - shakeStart);
    popsNow.forEach(u => { const el = app.querySelector(`.gn-n[data-u="${CSS.escape(u)}"]`); if (el) { el.dataset.n = s.balloons[u] + 1; countText(el, String(s.balloons[u])); } });
    if (s.step === 'pop' && fxPopSeq !== s.seq) { fxPopSeq = s.seq; popIn(app.querySelector('.pop-card')); }
    if (overlay.includes('flash') && fxFlashSeq !== s.seq) { fxFlashSeq = s.seq; const big = app.querySelector('.pop-screen.flash .pop-big'); if (big && !s.last?.saved) burst(big, C(s.last.target).hex, 22); }
    app.querySelectorAll('.lane-balloons .just-popped').forEach(el => burst(el, getComputedStyle(el.closest('.lane')).getPropertyValue('--c'), 10));
    app.querySelectorAll('.bottle:not([disabled])').forEach(b => b.addEventListener('click', () => doShake(Number(b.dataset.b))));
    app.querySelector('#pop-big')?.addEventListener('click', async e => {
      const btn = e.currentTarget; btn.disabled = true; btn.classList.add('popping'); inflatePop(btn.querySelector('.balloon'), C(s.target).hex);
      try { await api.globosAction(code, { pop: 1, seq: s.seq }); } catch { btn.disabled = false; toast(L('No se pudo reventar. Intenta de nuevo.', "Couldn't pop it. Try again.")); }
    });
    app.querySelector('#skip')?.addEventListener('click', async e => { e.currentTarget.disabled = true; const t = stateOf(room); if (t) await api.setGlobosState(code, skip(t)); });
    app.querySelector('#player-music')?.addEventListener('click', e => { if (!e.target.closest('#music-toggle')) return; musicOpen = !musicOpen; app.querySelector('#player-music').innerHTML = playerMusicHTML(room.config.music, musicOpen); });
  }
  function lastText(s) {
    const l = s.last; if (!l) return '';
    const w = room.players?.[l.who]?.name || '¿?', t = room.players?.[l.target]?.name || '¿?';
    if (l.skipped) return L(`Se saltó el turno de ${w}.`, `${w}'s turn was skipped.`);
    if (l.saved) return L(`${w} sacó su propio globo y se salvó.`, `${w} got their own balloon and was safe.`);
    if (l.who === l.target) return L(`${w} se reventó un globo propio.`, `${w} popped one of their own balloons.`);
    return L(`${w} le reventó un globo a ${t}.`, `${w} popped one of ${t}'s balloons.`);
  }
  /** Tocar una botella: se agita 2 segundos y luego se abre. */
  function doShake(bottle) {
    const s = stateOf(room); if (shaking || s?.who !== uid || s.step !== 'pick' || !canOpen(s, bottle)) return;
    pickedBottle = bottle; shaking = true; shakeStart = Date.now(); renderGame();
    const seqNow = s.seq;
    setTimeout(async () => {
      try { await api.globosAction(code, { bottle, seq: seqNow }); }
      catch { shaking = false; pickedBottle = null; toast(L('No se pudo abrir la botella. Intenta de nuevo.', "Couldn't open the bottle. Try again.")); renderGame(); }
    }, SHAKE_MS());
  }

  // ---------- Resultados ----------
  function resultsHTML() {
    const r = room.results || {}; const ps = room.players || {}; const order = Object.values(r.order || {}); const pod = order.slice(0, 3);
    const win = ps[r.winner];
    const left = u => { const n = r.balloons?.[u] ?? 0; return n === 1 ? L('le quedó 1 globo', '1 balloon left') : n ? L(`le quedaron ${n} globos`, `${n} balloons left`) : L('sin globos', 'no balloons'); };
    return `<section class="panel stack" style="text-align:center"><span class="eyebrow">${L('Fin de la partida', 'Game over')}${room.round > 1 ? ` · ${L('Partida', 'Game')} ${room.round}` : ''}</span>
        <h1>${win ? L(`¡Ganó ${esc(win.name)}!`, `${esc(win.name)} wins!`) : L('¡Fin!', 'The end!')}</h1>
        <div id="podium">${pod.map((u, i) => `<div class="place" data-place="${i + 1}">${avatar(ps[u] || { name: '?' }, i === 0 ? 'avatar-lg' : '')}<span class="name">${esc(ps[u]?.name || '¿?')}</span><span class="hint">${left(u)}</span><div class="step">${i + 1}.º</div></div>`).join('')}</div>
        ${order.length > 3 ? `<div id="full-ranking" class="stack" style="gap:0;text-align:left"><h3 style="margin:8px 0 4px">${L('Clasificación', 'Standings')}</h3>${order.slice(3).map((u, i) => `<div class="rank-row"><span class="mono pos">${i + 4}.º</span>${avatar(ps[u] || {})}<span class="name">${esc(ps[u]?.name || '¿?')}</span><span class="hint">${left(u)}</span></div>`).join('')}</div>` : ''}
      </section>
      ${asHost ? `${hostMusicHTML(room.config.music)}${nextGameHTML(room)}`
        : `<p class="hint" style="text-align:center">${L('Espera: el anfitrión puede iniciar otra partida en esta misma sala.', 'Hold on: the host can start another game in this same room.')}</p><a class="btn btn-soft" href="#/">${L('Salir', 'Leave')}</a>`}`;
  }
  function bindResults() {
    if (asHost) bindNextGame(app, api, code, room, () => done.clear());
    if (asHost && isTV()) app.querySelector('#play-again')?.focus();
  }

  const changed = watchGame();
  const off = api.watchRoom(code, r => { if (changed(r)) return; room = r; render(); if (asHost && r) referee(); });
  if (isFake()) window.__globos = { state: () => stateOf(room) };
  return () => { off(); wake(); clearTimeout(autoPopTimer); clearTimeout(flashTimer); window.removeEventListener('keydown', onKey); delete window.__globos; };
}
