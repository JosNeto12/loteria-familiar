import { isTV, qrSVG, joinLink } from './tv.js';
import { FREE, LETTERS } from '../logic/bingo.js';
import { esc, avatar, ruleLabel, toast, ICON, cardIds, cardFace, inviteHTML, bindInvite, cardImg, colorFor, initial, terms } from './common.js';
import { modeToggleHTML } from './theme.js';
import { L, langToggleHTML } from './i18n.js';
import { hostMusicHTML } from './music.js';
import { ownedBoards, allPlayers, isBingo, boardCells } from './state.js';
import { boardFor } from '../logic/boards.js';

const MAX_BOARDS = 30;

export const headerHTML = (code, sub) => `
  <header class="gamehead"><div class="row" style="min-width:0"><a class="icon-btn square" href="#/" aria-label="${L('Volver al inicio', 'Back to start')}">${ICON.back}</a>
    <div class="titles"><span class="brand">${L('Sala', 'Room')} ${esc(code)}</span><span class="sub">${sub}</span></div></div>
    <div class="head-right">${langToggleHTML()}${modeToggleHTML()}</div></header>`;

const winsTag = (room, uid) => { const w = room.wins?.[uid] || 0; return w ? `<span class="wins" title="${L('Partidas ganadas', 'Games won')}">${w} ${w === 1 ? L('victoria', 'win') : L('victorias', 'wins')}</span>` : ''; };

export function hostLobbyHTML(room, code) {
  const players = allPlayers(room);
  const allReady = players.length > 0 && players.every(p => p.ready && ownedBoards(room, p.uid).length);
  const n = room.config.boardsPerPlayer;
  return `
    ${headerHTML(code, `${L('Anfitrión', 'Host')} · ${isBingo(room) ? `Bingo · ${room.config.pattern === 'full' ? L('Cartón lleno', 'Full card') : L('Línea', 'Line')}` : ruleLabel(room.config.rule)}${room.round > 1 ? ` · ${L('Partida', 'Game')} ${room.round}` : ''}`)}
    <section class="panel stack" aria-label="${L('Clave de la sala', 'Room code')}">
      <span class="eyebrow">${L('Comparte esta clave', 'Share this code')}</span>
      <div id="room-code" class="code-big">${esc(code)}</div>
      <p class="hint">${L('Baraja', 'Deck')}: ${esc(room.deck.meta.name)} · ${esc(room.deck.meta.count)} ${terms(room).cards} · ${L('hasta', 'up to')} ${esc(n)} ${isBingo(room) ? (n == 1 ? L('cartón', 'card') : L('cartones', 'cards')) : (n == 1 ? L('tablero', 'board') : L('tableros', 'boards'))} ${L('por jugador', 'per player')}</p>
    </section>
    <section class="panel qr-panel" aria-label="${L('Únete con el código QR', 'Join with the QR code')}">${qrSVG(joinLink(code), L('Código QR para unirse', 'QR code to join'))}
      <div class="stack" style="gap:6px"><h2>${L('Escanea para jugar', 'Scan to play')}</h2><p class="hint">${L('Abre la cámara del teléfono, apunta al código y escribe tu nombre.', 'Open your phone camera, point it at the code and type your name.')}</p></div></section>
    ${isTV() ? '' : inviteHTML(code, L('Invitar jugadores', 'Invite players'))}
    <section class="panel stack" aria-label="${L('Jugadores', 'Players')}">
      <div class="row between"><h2>${L('Jugadores', 'Players')} (${players.length})</h2></div>
      ${players.length ? players.map(p => `<div class="player" data-name="${esc(p.name)}">${avatar(p)}<span class="name">${esc(p.name)} ${winsTag(room, p.uid)}</span>
        <span class="hint">${ownedBoards(room, p.uid).map(b => 'Nº ' + b).join(', ') || L('sin tablero', 'no board')}</span>
        <span class="badge${p.ready ? ' is-ready' : ''}">${p.ready ? L('Listo', 'Ready') : L('Esperando', 'Waiting')}</span>
        <button class="btn btn-soft btn-small kick" data-uid="${esc(p.uid)}" aria-label="${L('Quitar a', 'Remove')} ${esc(p.name)}">${L('Quitar', 'Remove')}</button></div>`).join('') : `<p class="hint">${L('Todavía no entra nadie.', 'Nobody has joined yet.')}</p>`}
    </section>
    <button id="start" class="btn btn-orange btn-big" ${allReady ? '' : 'disabled'}>${L('Empezar', 'Start')}${isTV() && allReady ? ` · ${L('pulsa OK', 'press OK')}` : ''}</button>
    <p class="hint">${allReady ? L('¡Todos listos!', 'Everyone is ready!') : L('El botón se activa cuando todos eligen tablero y dan Listo. Si alguien se fue o entró dos veces, usa “Quitar”.', 'The button turns on when everyone picks a board and taps Ready. If someone left or joined twice, use “Remove”.')}</p>
    <div id="host-music">${hostMusicHTML(room.config.music)}</div>
    <button id="close-room" class="btn btn-soft">${L('Cerrar sala', 'Close room')}</button>`;
}

export function bindHostLobby(app, api, code) {
  app.querySelector('#start')?.addEventListener('click', () => api.startGame(code));
  if (isTV()) app.querySelector('#start:not([disabled])')?.focus();
  app.querySelectorAll('.kick').forEach(b => b.addEventListener('click', () => api.kickPlayer(code, b.dataset.uid)));
  bindInvite(app);
  app.querySelector('#close-room')?.addEventListener('click', async e => {
    const b = e.currentTarget;
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = L('Toca otra vez para cerrar la sala', 'Tap again to close the room'); setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = L('Cerrar sala', 'Close room'); } }, 4000); return; }
    await api.closeRoom(code); location.hash = '#/';
  });
}

export function playerLobbyHTML(room, uid, previewN, code, editing) {
  const me = room.players[uid];
  const mine = ownedBoards(room, uid);
  const max = room.config.boardsPerPlayer;
  const claims = room.boardClaims || {};
  const ids = cardIds(room.deck);
  const bingo = isBingo(room); const T = terms(room);
  const miniBingo = n => `<span class="bthumb mini-bingo">${boardCells(room, n).map(c => `<i>${c === FREE ? '★' : room.deck.cards[c].n}</i>`).join('')}</span>`;
  const nums = Array.from({ length: MAX_BOARDS }, (_, i) => i + 1).map(n => {
    const owner = claims['b' + n]; const isMine = owner === uid;
    const taken = owner && !isMine;
    if (bingo) return `<button class="board-num" data-n="${n}" aria-pressed="${isMine}" ${taken || me.ready ? 'disabled' : ''} aria-label="${L('Cartón', 'Card')} ${n}${taken ? L(', ocupado', ', taken') : ''}">${miniBingo(n)}
      <span class="bmeta"><span class="bname">${L('Cartón', 'Card')}</span><span class="bno mono">#${String(n).padStart(2, '0')}</span></span>${taken ? `<span class="btaken">${L('Ocupado', 'Taken')}</span>` : ''}</button>`;
    const lead = room.deck.cards[boardFor(room.config.seed, n, ids)[0]];
    const img = cardImg(lead, true);
    return `<button class="board-num" data-n="${n}" aria-pressed="${isMine}" ${taken || me.ready ? 'disabled' : ''} aria-label="${L('Tablero', 'Board')} ${n}, ${esc(lead.name)}${taken ? L(', ocupado', ', taken') : ''}">
      <span class="bthumb" style="background:${img ? 'transparent' : colorFor(lead.n)}">${img ? `<img src="${img}" alt="" loading="lazy" decoding="async">` : `<span class="g">${esc(initial(lead.name.replace(/^(El|La|Los|Las)\s+/i, '')))}</span>`}</span>
      <span class="bmeta"><span class="bname">${esc(lead.name)}</span><span class="bno mono">#${String(n).padStart(2, '0')}</span></span>${taken ? `<span class="btaken">${L('Ocupado', 'Taken')}</span>` : ''}</button>`;
  }).join('');
  const pv = mine.includes(previewN) ? previewN : mine[0];
  const players = allPlayers(room);
  return `
    ${headerHTML(code, `${bingo ? `Bingo · ${room.config.pattern === 'full' ? L('Cartón lleno', 'Full card') : L('Línea', 'Line')}` : ruleLabel(room.config.rule)}${room.round > 1 ? ` · ${L('Partida', 'Game')} ${room.round}` : ''}`)}
    <section class="panel stack"><div class="row">${avatar(me)}<h2 style="flex:1">${L('Hola', 'Hi')}, ${esc(me.name)}</h2>
        <button id="edit-me" class="btn btn-soft btn-small" type="button" aria-expanded="${!!editing}">${L('Editar', 'Edit')}</button></div>
      ${editing ? `<form id="edit-form" class="stack" novalidate>
        <label class="field">${L('Nombre o sobrenombre', 'Name or nickname')}<input id="edit-name" class="input" maxlength="20" value="${esc(me.name)}"></label>
        <div class="row"><label class="btn btn-soft btn-small">${L('Cambiar foto', 'Change photo')}<input id="edit-photo" class="sr-only" type="file" accept="image/*"></label>
        <button id="edit-save" class="btn btn-blue btn-small" type="submit">${L('Guardar', 'Save')}</button></div></form>` : ''}
      </section>
    <section class="stack" aria-label="${bingo ? L('Escoge tu cartón', 'Pick your card') : L('Escoge tu tablero', 'Pick your board')}">
      <div class="row between" style="align-items:flex-end"><div class="stack" style="gap:2px"><h2>${bingo ? L('Escoge tu cartón', 'Pick your card') : L('Escoge tu tablero', 'Pick your board')}</h2>
        <span class="hint">${max === 1 ? '' : L(`Hasta ${max} · `, `Up to ${max} · `)}${L('Elegido', 'Picked')}: <strong style="color:var(--primary)">${mine.length ? mine.map(n => bingo ? '#' + String(n).padStart(2, '0') : esc(room.deck.cards[boardFor(room.config.seed, n, ids)[0]].name)).join(', ') : '—'}</strong></span></div>
        <button id="random-board" class="btn btn-soft btn-small" type="button" ${me.ready ? 'disabled' : ''}>${ICON.shuffle}${L('Azar', 'Random')}</button></div>
      <div class="board-picker">${nums}</div></section>
    ${pv ? `<section class="panel stack" aria-label="${L('Vista previa', 'Preview')}"><h3 id="preview-title">${bingo ? L('Cartón', 'Card') : L('Tablero', 'Board')} Nº ${pv}</h3>
      ${bingo ? `<div class="bingo-head" aria-hidden="true">${[...LETTERS].map(l => `<span class="b-${l}">${l}</span>`).join('')}</div><div class="bingo-preview">${boardCells(room, pv).map(c => `<span>${c === FREE ? '★' : room.deck.cards[c].n}</span>`).join('')}</div>`
        : `<div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px">${boardFor(room.config.seed, pv, ids).map(id => cardFace(room.deck.cards[id], id, true)).join('')}</div>`}</section>` : ''}
    <button id="ready" class="btn ${me.ready ? 'btn-soft' : 'btn-blue'} btn-big" aria-pressed="${!!me.ready}" ${mine.length ? '' : 'disabled'}>${me.ready ? L('¡Listo! (tocar para cambiar)', 'Ready! (tap to change)') : L('Listo', 'Ready')}</button>
    ${inviteHTML(code, L('Invita a más jugadores', 'Invite more players'))}
    <section class="panel stack" aria-label="${L('En la sala', 'In the room')}"><h3>${L('En la sala', 'In the room')} (${players.length})</h3>
      ${players.map(p => `<div class="player">${avatar(p)}<span class="name">${esc(p.name)} ${winsTag(room, p.uid)}</span><span class="badge${p.ready ? ' is-ready' : ''}">${p.ready ? L('Listo', 'Ready') : L('Esperando', 'Waiting')}</span></div>`).join('')}</section>`;
}

export function bindPlayerLobby(app, api, code, room, uid, setPreview, setEditing) {
  const mine = ownedBoards(room, uid);
  bindInvite(app);
  app.querySelectorAll('.board-num').forEach(b => b.addEventListener('click', async () => {
    const n = Number(b.dataset.n);
    if (mine.includes(n)) { await api.releaseBoard(code, n); return; }
    const swap = mine.length >= room.config.boardsPerPlayer && room.config.boardsPerPlayer === 1;
    if (mine.length >= room.config.boardsPerPlayer && !swap) { toast(L(`Solo puedes tener ${room.config.boardsPerPlayer} tableros. Suelta uno primero.`, `You can only have ${room.config.boardsPerPlayer} boards. Release one first.`)); return; }
    b.disabled = true;
    const ok = await api.claimBoard(code, n);
    if (ok && swap) await api.releaseBoard(code, mine[0]);
    if (!ok) { toast(L(`Alguien ganó el tablero ${n}. Elige otro.`, `Someone got board ${n} first. Pick another.`)); b.disabled = false; }
    else setPreview(n);
  }));
  app.querySelector('#ready')?.addEventListener('click', () => api.setReady(code, !room.players[uid].ready));
  app.querySelector('#random-board')?.addEventListener('click', () => {
    const free = [...app.querySelectorAll('.board-num:not([disabled])')].filter(b => b.getAttribute('aria-pressed') !== 'true');
    free[Math.floor(Math.random() * free.length)]?.click();
  });
  app.querySelector('#edit-me')?.addEventListener('click', () => setEditing(e => !e));
  let photo = null;
  app.querySelector('#edit-photo')?.addEventListener('change', async e => {
    const f = e.target.files?.[0]; if (!f) return;
    try { const { compressSelfie } = await import('../media/images.js'); photo = await compressSelfie(f); toast(L('Foto lista: toca Guardar', 'Photo ready: tap Save')); }
    catch { toast(L('No pudimos leer esa foto.', "We couldn't read that photo.")); }
  });
  app.querySelector('#edit-form')?.addEventListener('submit', async e => {
    e.preventDefault();
    const name = app.querySelector('#edit-name').value.trim();
    if (!name) { toast(L('Escribe tu nombre.', 'Type your name.')); return; }
    try { await api.joinRoom(code, { name, photo }); localStorage.setItem('loteria-name', name); setEditing(() => false); }
    catch (err) { toast(err.message === 'nombre-repetido' ? L('Ese nombre ya está en la sala.', 'That name is already taken.') : L('No se pudo guardar.', "Couldn't save.")); }
  });
}
