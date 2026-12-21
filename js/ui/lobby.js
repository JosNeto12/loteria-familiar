import { esc, avatar, ruleLabel, toast, ICON } from './common.js';
import { modeToggleHTML } from './theme.js';
import { hostMusicHTML } from './music.js';
import { ownedBoards, allPlayers } from './state.js';
import { boardFor } from '../logic/boards.js';
import { cardIds, cardFace } from './common.js';

const MAX_BOARDS = 30;

export function hostLobbyHTML(room, code) {
  const players = allPlayers(room);
  const allReady = players.length > 0 && players.every(p => p.ready && ownedBoards(room, p.uid).length);
  const link = `${location.origin}${location.pathname}${location.search}#/join/${code}`;
  return `
    <header class="gamehead"><div class="row" style="min-width:0"><a class="icon-btn square" href="#/" aria-label="Volver al inicio">${ICON.back}</a><div class="titles"><span class="brand">Sala ${esc(code)}</span><span class="sub">Anfitrión · ${ruleLabel(room.config.rule)}</span></div></div><div class="head-right">${modeToggleHTML()}</div></header>
    <section class="panel stack" aria-label="Clave de la sala">
      <span class="eyebrow">Comparte esta clave</span>
      <div id="room-code" class="code-big">${esc(code)}</div>
      <button id="copy-link" class="btn btn-soft btn-small" data-link="${esc(link)}">${ICON.copy}Copiar link para invitar</button>
      <p class="hint">Baraja: ${esc(room.deck.meta.name)} · ${esc(room.deck.meta.count)} cartas · hasta ${esc(room.config.boardsPerPlayer)} ${room.config.boardsPerPlayer == 1 ? 'tablero' : 'tableros'} por jugador</p>
    </section>
    <section class="panel stack" aria-label="Jugadores">
      <div class="row between"><h2>Jugadores (${players.length})</h2></div>
      ${players.length ? players.map(p => `<div class="player" data-name="${esc(p.name)}">${avatar(p)}<span class="name">${esc(p.name)}</span>
        <span class="hint">${ownedBoards(room, p.uid).map(n => 'Nº ' + n).join(', ') || 'sin tablero'}</span>
        <span class="badge${p.ready ? ' is-ready' : ''}">${p.ready ? 'Listo' : 'Esperando'}</span>
        <button class="btn btn-soft btn-small kick" data-uid="${esc(p.uid)}" aria-label="Quitar a ${esc(p.name)} de la sala">Quitar</button></div>`).join('') : '<p class="hint">Todavía no entra nadie.</p>'}
    </section>
    <button id="start" class="btn btn-orange btn-big" ${allReady ? '' : 'disabled'}>Empezar</button>
    <p class="hint">${allReady ? '¡Todos listos!' : 'El botón se activa cuando todos eligen tablero y dan Listo. Si alguien se fue o entró dos veces, usa “Quitar”.'}</p>
    <div id="host-music">${hostMusicHTML(room.config.music)}</div>
    <button id="close-room" class="btn btn-soft">Cerrar sala</button>`;
}

export function bindHostLobby(app, api, code) {
  app.querySelector('#start')?.addEventListener('click', () => api.startGame(code));
  app.querySelectorAll('.kick').forEach(b => b.addEventListener('click', () => api.kickPlayer(code, b.dataset.uid)));
  app.querySelector('#copy-link')?.addEventListener('click', async e => {
    try { await navigator.clipboard.writeText(e.currentTarget.dataset.link); toast('Link copiado'); }
    catch { toast('No se pudo copiar. La clave es ' + code); }
  });
  app.querySelector('#close-room')?.addEventListener('click', async e => {
    const b = e.currentTarget;
    if (!b.dataset.armed) { b.dataset.armed = '1'; b.textContent = 'Toca otra vez para cerrar la sala'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = 'Cerrar sala'; } }, 4000); return; }
    await api.closeRoom(code); location.hash = '#/';
  });
}

export function playerLobbyHTML(room, uid, previewN, code) {
  const me = room.players[uid];
  const mine = ownedBoards(room, uid);
  const max = room.config.boardsPerPlayer;
  const claims = room.boardClaims || {};
  const nums = Array.from({ length: MAX_BOARDS }, (_, i) => i + 1).map(n => {
    const owner = claims['b' + n]; const isMine = owner === uid;
    const taken = owner && !isMine;
    return `<button class="board-num" data-n="${n}" aria-pressed="${isMine}" ${taken || me.ready ? 'disabled' : ''} aria-label="Tablero ${n}${taken ? ', ocupado' : ''}">${n}</button>`;
  }).join('');
  const pv = mine.includes(previewN) ? previewN : mine[0];
  const ids = cardIds(room.deck);
  return `
    <header class="gamehead"><div class="row" style="min-width:0"><a class="icon-btn square" href="#/" aria-label="Volver al inicio">${ICON.back}</a><div class="titles"><span class="brand">Sala ${esc(code)}</span><span class="sub">${ruleLabel(room.config.rule)}</span></div></div><div class="head-right">${modeToggleHTML()}</div></header>
    <section class="panel stack"><div class="row">${avatar(me)}<h2>Hola, ${esc(me.name)}</h2></div>
      <p class="hint">Elige ${max === 1 ? 'tu tablero' : `hasta ${max} tableros`} (${mine.length}/${max}). Los grises con borde punteado ya los tomó alguien.</p>
      <div class="board-picker">${nums}</div></section>
    ${pv ? `<section class="panel stack" aria-label="Vista previa"><h3 id="preview-title">Tablero Nº ${pv}</h3>
      <div style="display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:4px">${boardFor(room.config.seed, pv, ids).map(id => cardFace(room.deck.cards[id], id)).join('')}</div></section>` : ''}
    <button id="ready" class="btn ${me.ready ? 'btn-soft' : 'btn-blue'} btn-big" aria-pressed="${!!me.ready}" ${mine.length ? '' : 'disabled'}>${me.ready ? '¡Listo! (tocar para cambiar)' : 'Listo'}</button>`;
}

export function bindPlayerLobby(app, api, code, room, uid, setPreview) {
  const mine = ownedBoards(room, uid);
  app.querySelectorAll('.board-num').forEach(b => b.addEventListener('click', async () => {
    const n = Number(b.dataset.n);
    if (mine.includes(n)) { await api.releaseBoard(code, n); return; }
    const swap = mine.length >= room.config.boardsPerPlayer && room.config.boardsPerPlayer === 1;
    if (mine.length >= room.config.boardsPerPlayer && !swap) { toast(`Solo puedes tener ${room.config.boardsPerPlayer} tableros. Suelta uno primero.`); return; }
    b.disabled = true;
    const ok = await api.claimBoard(code, n);
    if (ok && swap) await api.releaseBoard(code, mine[0]);
    if (!ok) { toast(`Alguien ganó el tablero ${n}. Elige otro.`); b.disabled = false; }
    else setPreview(n);
  }));
  app.querySelector('#ready')?.addEventListener('click', () => api.setReady(code, !room.players[uid].ready));
}
