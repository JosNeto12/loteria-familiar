// Pantallas del juego de Globos (anfitrión y jugador). El anfitrión es el árbitro: recibe las jugadas
// (botella elegida, globo reventado), decide el color al azar y escribe el estado en rooms/$code/current.
import { esc, toast, avatar, ICON, keepAwake, inviteHTML, bindInvite, isFake } from './common.js';
import { headerHTML } from './lobby.js';
import { applyTheme } from './theme.js';
import { L } from './i18n.js';
import { hostMusicHTML, playerMusicHTML, preserveMusic } from './music.js';
import { isTV, isOkKey, qrSVG, joinLink } from './tv.js';
import { secureInt } from '../logic/rng.js';
import { COLORS, colorByN, BOTTLES, startState, shake, pop, skip, standings } from '../logic/globos.js';
import { ownedBoards, allPlayers } from './state.js';

const fast = () => isFake() && new URLSearchParams(location.search).has('fast');
const SHAKE_MS = () => (fast() ? 50 : 1400);      // lo que dura la agitada en el teléfono
const AUTO_POP_MS = () => (fast() ? 4000 : 25000); // si nadie revienta, el anfitrión revienta uno solo
const cname = c => (c ? L(c.es, c.en) : '');
const colorOf = (room, uid) => colorByN(ownedBoards(room, uid)[0]);
const stateOf = room => (room.current ? { out: [], ...room.current, order: Object.values(room.current.order || {}), out: Object.values(room.current.out || {}) } : null);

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
  let room = null, shaking = false, pickedBottle = null, lastBalloons = null, lastSeqSeen = null, autoPopTimer = null, musicOpen = false;
  const done = new Set();
  const wake = keepAwake();
  const onKey = e => {
    if (!asHost || !isTV() || !isOkKey(e) || !room) return;
    const t = e.target; if (t && t !== document.body && t.matches?.('button:not(#start):not(#play-again), a, input, select, textarea')) return;
    const btn = app.querySelector(room.status === 'lobby' ? '#start' : room.status === 'ended' ? '#play-again' : '#__none');
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  };
  window.addEventListener('keydown', onKey);
  let motionOn = false, lastMotion = 0;
  const onMotion = e => {
    const a = e.accelerationIncludingGravity || e.acceleration; if (!a) return;
    const m = Math.sqrt((a.x || 0) ** 2 + (a.y || 0) ** 2 + (a.z || 0) ** 2);
    if (m > 24 && Date.now() - lastMotion > 1500 && pickedBottle != null && !shaking) { lastMotion = Date.now(); doShake(); }
  };

  function render() {
    if (!room) { app.className = ''; app.innerHTML = `<div class="panel stack"><h2>${L('La sala ya no existe', 'This room no longer exists')}</h2><a class="btn btn-blue" href="#/">${L('Volver al inicio', 'Back to start')}</a></div>`; return; }
    applyTheme(room.config?.theme);
    if (asHost && room.host !== uid) { app.innerHTML = `<div class="panel stack"><h2>${L('Esta sala tiene otro anfitrión', 'This room has another host')}</h2><a class="btn btn-blue" href="#/join/${esc(code)}">${L('Unirme', 'Join')}</a></div>`; return; }
    if (!asHost && !room.players?.[uid]) { location.hash = `#/join/${code}`; return; }
    if (room.status === 'lobby') { lastBalloons = null; pickedBottle = null; app.className = asHost && isTV() ? 'tv-lobby' : ''; preserveMusic(app, () => { app.innerHTML = asHost ? hostLobbyHTML() : playerLobbyHTML(); }); bindLobby(); return; }
    if (room.status === 'ended') { app.className = ''; preserveMusic(app, () => { app.innerHTML = resultsHTML(); }); bindResults(); return; }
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
          if (s.step === 'pick' && Number.isInteger(c.bottle)) { await api.setGlobosState(code, shake(s, c.bottle, secureInt)); }
          else if (s.step === 'pop' && c.pop) { await applyPop(s); }
        }
      } finally { api.dismissClaim(code, u).catch(() => {}); }
    }
    // Si quien tiene el turno ya no está en la sala, se le salta.
    if (s.step === 'pick' && !room.players?.[s.who]) await api.setGlobosState(code, skip(s));
    clearTimeout(autoPopTimer);
    if (s.step === 'pop') { const seqNow = s.seq; autoPopTimer = setTimeout(() => { const t = stateOf(room); if (room?.status === 'playing' && t?.step === 'pop' && t.seq === seqNow) applyPop(t); }, AUTO_POP_MS()); }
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
    const whoP = room.players?.[s.who] || { name: '¿?' }; const whoC = colorOf(room, s.who);
    const tgtP = s.target ? room.players?.[s.target] : null; const tgtC = s.target ? colorOf(room, s.target) : null;
    if (lastSeqSeen !== s.seq) { lastSeqSeen = s.seq; pickedBottle = null; shaking = false; }
    // Sonido y animación cuando a alguien le revientan un globo.
    const popsNow = lastBalloons ? Object.keys(s.balloons).filter(u => s.balloons[u] < (lastBalloons[u] ?? 0)) : [];
    lastBalloons = { ...s.balloons };
    if (popsNow.length) popSound();

    let banner;
    if (s.step === 'pick') banner = myTurn ? L('¡Te toca! Escoge una botella y agítala', "Your turn! Pick a bottle and shake it") : L(`Le toca a ${whoP.name}: está escogiendo botella…`, `${whoP.name}'s turn: picking a bottle…`);
    else banner = s.target === s.who
      ? (room.config.ownColor === 'safe' ? L(`¡Salió su propio color! ${whoP.name} se salva`, `${whoP.name} got their own color and is safe!`) : L(`¡Ups! Salió el ${cname(tgtC)}: ${whoP.name} tiene que reventar uno suyo`, `Oops! ${cname(tgtC)}: ${whoP.name} has to pop one of their own`))
      : myTurn ? L(`¡Salió el ${cname(tgtC)}! Revienta un globo de ${tgtP?.name}`, `${cname(tgtC)}! Pop one of ${tgtP?.name}'s balloons`) : L(`¡Salió el ${cname(tgtC)}! ${whoP.name} va a reventar un globo de ${tgtP?.name}`, `${cname(tgtC)}! ${whoP.name} will pop one of ${tgtP?.name}'s balloons`);
    const lastMsg = lastText(s);

    const bottles = Array.from({ length: BOTTLES }, (_, i) => {
      const chosen = s.step === 'pop' ? s.bottle === i : pickedBottle === i;
      const liquid = s.step === 'pop' && s.bottle === i ? tgtC?.hex : undefined;
      return `<button class="bottle${chosen ? ' chosen' : ''}${chosen && (shaking) ? ' shaking' : ''}${s.step === 'pop' && s.bottle === i ? ' revealed' : ''}" data-b="${i}" ${myTurn && s.step === 'pick' && !shaking ? '' : 'disabled'} aria-label="${L('Botella', 'Bottle')} ${i + 1}">${bottleSVG(liquid)}</button>`;
    }).join('');
    const canPop = myTurn && s.step === 'pop' && !(s.target === s.who && room.config.ownColor === 'safe');
    const players = s.order.map(u => {
      const p = room.players?.[u] || { name: '¿?' }; const c = colorOf(room, u) || COLORS[9]; const n = s.balloons[u] || 0; const outP = n === 0;
      const isTarget = s.step === 'pop' && u === s.target;
      const balloons = Array.from({ length: s.total || room.config.balloons }, (_, i) => {
        const alive = i < n; const justPopped = !alive && i === n && popsNow.includes(u);
        return alive && canPop && isTarget ? `<button class="bl-btn" data-u="${esc(u)}" aria-label="${L('Reventar globo de', 'Pop balloon of')} ${esc(p.name)}">${balloonSVG(c.hex)}</button>`
          : `<span class="bl-slot${justPopped ? ' just-popped' : ''}">${balloonSVG(c.hex, !alive)}</span>`;
      }).join('');
      return `<div class="gp${u === s.who ? ' turn' : ''}${isTarget ? ' target' : ''}${outP ? ' out' : ''}" style="--c:${c.hex}" data-uid="${esc(u)}">
        <div class="gp-head">${avatar(p)}<span class="name">${esc(p.name)}${u === uid ? ` ${L('(Tú)', '(You)')}` : ''}</span><span class="mono gp-n">${n}</span></div>
        <div class="gp-balloons">${balloons}</div>${outP ? `<span class="gp-out">${L('Sin globos', 'Out')}</span>` : ''}</div>`;
    }).join('');
    preserveMusic(app, () => {
      app.innerHTML = `<div id="globos-game" class="stack">
        ${headerHTML(code, asHost ? `${L('Anfitrión', 'Host')} · ${sub()}` : sub())}
        <section class="panel stack g-stage" style="--c:${(s.step === 'pop' ? tgtC : whoC)?.hex || 'var(--primary)'}">
          <p id="g-banner" class="g-banner">${esc(banner)}</p>
          <div class="bottles${myTurn && s.step === 'pick' ? ' mine' : ''}">${bottles}</div>
          ${myTurn && s.step === 'pick' ? `<button id="shake" class="btn btn-orange btn-big" ${pickedBottle == null || shaking ? 'disabled' : ''}>${shaking ? L('Agitando…', 'Shaking…') : pickedBottle == null ? L('Toca una botella', 'Tap a bottle') : L('¡Agítala! (o sacude el teléfono)', 'Shake it! (or shake your phone)')}</button>` : ''}
          ${canPop && s.target === s.who ? `<p class="hint" style="text-align:center">${L('Toca uno de tus globos para reventarlo.', 'Tap one of your balloons to pop it.')}</p>` : ''}
          ${lastMsg ? `<p class="hint g-last">${esc(lastMsg)}</p>` : ''}
        </section>
        <div class="g-players">${players}</div>
        ${asHost ? `<button id="skip" class="btn btn-soft" type="button">${L('Saltar turno', 'Skip turn')} (${esc(whoP.name)})</button>${hostMusicHTML(room.config.music)}` : `<div id="player-music">${playerMusicHTML(room.config.music, musicOpen)}</div>`}
      </div>`;
    });
    app.querySelectorAll('.bottle:not([disabled])').forEach(b => b.addEventListener('click', () => { pickedBottle = Number(b.dataset.b); enableMotion(); renderGame(); }));
    app.querySelector('#shake')?.addEventListener('click', doShake);
    app.querySelectorAll('.bl-btn').forEach(b => b.addEventListener('click', async () => {
      b.disabled = true; b.classList.add('popping');
      try { await api.globosAction(code, { pop: 1, seq: s.seq }); } catch { toast(L('No se pudo reventar. Intenta de nuevo.', "Couldn't pop it. Try again.")); }
    }));
    app.querySelector('#skip')?.addEventListener('click', async e => { e.currentTarget.disabled = true; const t = stateOf(room); if (t) await api.setGlobosState(code, skip(t)); });
    app.querySelector('#player-music')?.addEventListener('click', e => { if (!e.target.closest('#music-toggle')) return; musicOpen = !musicOpen; app.querySelector('#player-music').innerHTML = playerMusicHTML(room.config.music, musicOpen); });
  }
  function lastText(s) {
    const l = s.last; if (!l) return '';
    const w = room.players?.[l.who]?.name || '¿?', t = room.players?.[l.target]?.name || '¿?';
    if (l.skipped) return L(`Se saltó el turno de ${w}.`, `${w}'s turn was skipped.`);
    if (l.saved) return L(`${w} sacó su propio color y se salvó.`, `${w} got their own color and was safe.`);
    if (l.who === l.target) return L(`${w} se reventó un globo propio.`, `${w} popped one of their own balloons.`);
    return L(`${w} le reventó un globo a ${t}.`, `${w} popped one of ${t}'s balloons.`);
  }
  async function enableMotion() {
    if (motionOn || typeof DeviceMotionEvent === 'undefined') return;
    try { if (typeof DeviceMotionEvent.requestPermission === 'function' && (await DeviceMotionEvent.requestPermission()) !== 'granted') return; } catch { return; }
    window.addEventListener('devicemotion', onMotion); motionOn = true;
  }
  function doShake() {
    const s = stateOf(room); if (shaking || pickedBottle == null || s?.who !== uid || s.step !== 'pick') return;
    shaking = true; renderGame();
    const bottle = pickedBottle, seqNow = s.seq;
    setTimeout(async () => {
      try { await api.globosAction(code, { bottle, seq: seqNow }); }
      catch { shaking = false; toast(L('No se pudo enviar. Intenta de nuevo.', "Couldn't send it. Try again.")); renderGame(); }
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
      ${asHost ? `${hostMusicHTML(room.config.music)}<button id="play-again" class="btn btn-orange btn-big">${L('Jugar de nuevo', 'Play again')}</button><button id="new-room" class="btn btn-soft">${L('Otro juego', 'Another game')}</button>`
        : `<p class="hint" style="text-align:center">${L('Espera: el anfitrión puede iniciar otra partida en esta misma sala.', 'Hold on: the host can start another game in this same room.')}</p><a class="btn btn-soft" href="#/">${L('Salir', 'Leave')}</a>`}`;
  }
  function bindResults() {
    app.querySelector('#play-again')?.addEventListener('click', async e => { e.currentTarget.disabled = true; done.clear(); await api.playAgain(code); });
    app.querySelector('#new-room')?.addEventListener('click', () => { location.hash = '#/'; });
    if (asHost && isTV()) app.querySelector('#play-again')?.focus();
  }

  const off = api.watchRoom(code, r => { room = r; render(); if (asHost && r) referee(); });
  if (isFake()) window.__globos = { state: () => stateOf(room) };
  return () => { off(); wake(); clearTimeout(autoPopTimer); window.removeEventListener('keydown', onKey); window.removeEventListener('devicemotion', onMotion); delete window.__globos; };
}
