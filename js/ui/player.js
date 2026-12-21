import { esc, toast, ruleLabel, ICON, avatar, isFake, safeImg, keepAwake, initial, colorFor } from './common.js';
import { playerLobbyHTML, bindPlayerLobby } from './lobby.js';
import { playerView } from './state.js';
import { canMark, canClaim, isComplete } from '../logic/rules.js';
import { playReveal } from './reveal.js';
import { applyTheme, modeToggleHTML } from './theme.js';
import { playerMusicHTML, preserveMusic } from './music.js';
import { resultsHTML } from './results.js';

const MSG = {
  'tarde': 'Llegaste tarde: esa casilla se perdió.',
  'bloqueada': 'Se te pasó: podrás marcarla el próximo turno.',
  'no-salio': 'Esa carta todavía no ha salido.',
  'no-revelada': 'Espera a que se voltee la carta.',
};

// La pista "¡Salió!" aparece 2 s después del volteo: primero cada quien busca la carta.
const HINT_MS = isFake() && new URLSearchParams(location.search).has('fast') ? 0 : 2000;

export function renderPlayer(app, api, code) {
  const uid = api.uid;
  let room = null, preview = null, activeBoard = null, revealTurn = null, cancelReveal = () => {};
  let lastPenalty = null, claimedTurn = null, pending = new Set(), musicOpen = false, hintTimers = [];

  const off = api.watchRoom(code, r => { room = r; render(); });
  const wake = keepAwake();
  if (isFake()) window.__forceClaim = () => api.claimLoteria(code);

  function render() {
    if (!room) { app.innerHTML = '<div class="panel stack"><h2>La sala ya no existe</h2><p>El anfitrión la cerró o la clave no es correcta.</p><a class="btn btn-blue" href="#/">Volver al inicio</a></div>'; return; }
    applyTheme(room.config?.theme);
    if (!room.players?.[uid]) { location.hash = `#/join/${code}`; return; }
    if (room.status === 'lobby') {
      preserveMusic(app, () => { app.innerHTML = playerLobbyHTML(room, uid, preview, code) + `<div id="player-music">${playerMusicHTML(room.config.music, musicOpen)}</div>`; });
      bindPlayerLobby(app, api, code, room, uid, n => { preview = n; });
      bindMusic();
      return;
    }
    if (room.status === 'ended') { cancelReveal(); revealTurn = null; app.innerHTML = resultsHTML(room) + '<a class="btn btn-soft" href="#/">Salir</a>'; return; }
    renderGame();
  }

  function renderGame() {
    const v = playerView(room, uid);
    if (!v.boards.length) { app.innerHTML = '<div class="panel"><p>No tienes tablero en esta partida. Espera la siguiente.</p></div>'; return; }
    if (!v.boards.some(b => b.n === activeBoard)) activeBoard = v.boards[0].n;
    const board = v.boards.find(b => b.n === activeBoard);
    const turn = room.turn || 0, cur = room.current;
    const penalty = room.penalties?.[uid] ?? 0;
    if (lastPenalty !== null && penalty > lastPenalty) toast(`¡Lotería falsa! No puedes cantar por ${penalty - turn} turnos.`, 4000);
    lastPenalty = penalty;
    // Solo cuentan marcas ya confirmadas por el servidor (evita penalidades injustas si la última llegó tarde).
    const anyComplete = v.boards.some(b => isComplete(b.cards, b.marked) && !b.cards.some(c => pending.has(b.n + ':' + c)));
    const bellOn = anyComplete && canClaim({ blockedUntilTurn: penalty, currentTurn: turn }) && claimedTurn !== turn;
    const me = room.players[uid];

    // El esqueleto se crea una vez; después solo se actualiza en su lugar (no se pierden toques).
    if (!app.querySelector('#game')) {
      cancelReveal(); revealTurn = null;
      app.innerHTML = `<div id="game" class="stack" style="gap:16px">
        <header class="gamehead"><div class="row" style="min-width:0"><a class="icon-btn square" href="#/" aria-label="Volver al inicio">${ICON.back}</a>
          <div class="titles"><span class="brand">Sala ${esc(code)}</span><span class="sub" id="head-sub"></span></div></div>
          <div class="head-right">${modeToggleHTML()}</div></header>
        <section class="now" aria-label="Carta cantada"><div id="now-card" class="slot"></div>
          <div class="info"><div class="row between"><span class="grito" id="grito-text"></span><span class="numtag" id="numtag"></span></div>
            <span class="cardtitle" id="card-title"></span><span class="before" id="before"></span></div></section>
        <div class="status"><span>Fichas: <strong id="fichas"></strong></span><span class="hint" id="players-n"></span></div>
        <div id="tabs" class="tabs" role="tablist"></div>
        <div id="board" role="tabpanel" aria-label="Tablero 4 por 4"></div>
        <p id="penalty-note" class="warn" hidden></p>
        <button id="bell" class="btn btn-orange btn-big">${ICON.campaign}<span>¡Cantar Lotería!</span></button>
        <div id="player-music">${playerMusicHTML(room.config.music, musicOpen)}</div></div>`;
      app.querySelector('#board').addEventListener('click', e => { const t = e.target.closest('.tile'); if (t) onTile(t.dataset.card, Number(app.querySelector('#board').dataset.board)); });
      app.querySelector('#tabs').addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) { activeBoard = Number(t.dataset.b); renderGame(); } });
      app.querySelector('#bell').addEventListener('click', onBell);
      bindMusic();
      app.querySelector('#board').addEventListener('click', e => { const t = e.target.closest('.tile'); if (t) onTile(t.dataset.card, Number(app.querySelector('#board').dataset.board)); });
      app.querySelector('#tabs').addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) { activeBoard = Number(t.dataset.b); renderGame(); } });
      app.querySelector('#bell').addEventListener('click', onBell);
    }
    if (revealTurn !== (cur?.turn ?? null)) {
      cancelReveal();
      hintTimers.forEach(clearTimeout); hintTimers = [];
      if (cur) for (const t of [cur.revealAt, cur.revealAt + HINT_MS]) {
        const ms = t - api.serverNow() + 30;
        if (ms > 0) hintTimers.push(setTimeout(() => { if (room?.status === 'playing') renderGame(); }, ms));
      }
      revealTurn = cur?.turn ?? null;
      const slot = app.querySelector('#now-card');
      if (cur) {
        const card = room.deck.cards[cur.cardId];
        const title = app.querySelector('#card-title'), num = app.querySelector('#numtag');
        app.querySelector('#grito-text').textContent = card.grito || '¡Corre y se va!';
        title.textContent = 'Volteando…'; num.textContent = '';
        cancelReveal = playReveal(slot, {
          card, cardId: cur.cardId, revealAt: cur.revealAt, serverNow: () => api.serverNow(),
          onRevealed: () => { if (title.isConnected) { title.textContent = card.name; num.textContent = '#' + String(card.n).padStart(2, '0'); } },
        });
      } else { slot.innerHTML = '<div class="empty-slot">Esperando</div>'; app.querySelector('#grito-text').textContent = 'Prepárate'; app.querySelector('#card-title').textContent = 'Aún no sale carta'; }
    }
    const falta = n => n === 1 ? 'falta 1' : `faltan ${n}`;
    const drawnIds = Object.keys(room.drawn || {}).filter(id => id !== cur?.cardId).sort((x, y) => room.drawn[y] - room.drawn[x]);
    app.querySelector('#before').textContent = drawnIds.length ? 'Antes: ' + drawnIds.slice(0, 3).map(id => room.deck.cards[id]?.name).join(' · ') : (cur ? `Carta ${turn} de ${room.deck.meta.count}` : '');
    app.querySelector('#head-sub').textContent = `Tablero #${String(board.n).padStart(2, '0')} · ${ruleLabel(room.config.rule)}`;
    app.querySelector('#fichas').textContent = `${board.cards.length - board.missing}/${board.cards.length}`;
    const np = Object.keys(room.players || {}).length;
    app.querySelector('#players-n').textContent = `${np} ${np === 1 ? 'jugador' : 'jugadores'} en sala`;
    const tabsHTML = v.boards.length > 1 ? v.boards.map(b => `<button class="tab" role="tab" data-b="${b.n}" aria-controls="board" aria-selected="${b.n === activeBoard}">Tablero ${b.n} · ${falta(b.missing)}</button>`).join('') : '';
    const tabs = app.querySelector('#tabs'); if (tabs.innerHTML !== tabsHTML) tabs.innerHTML = tabsHTML;
    patchBoard(app.querySelector('#board'), board, turn, cur);
    const blocked = penalty > 0 && turn <= penalty;
    const pn = app.querySelector('#penalty-note'); pn.hidden = !blocked;
    if (blocked) pn.textContent = `Bloqueado hasta la carta ${penalty + 1} por cantar lotería sin tener el tablero lleno.`;
    const bell = app.querySelector('#bell'); bell.disabled = !bellOn;
    bell.setAttribute('aria-label', bellOn ? 'Cantar lotería' : (penalty >= turn && penalty > 0 ? `Lotería bloqueada hasta la carta ${penalty + 1}` : 'Lotería: se activa al llenar el tablero'));
  }

  function bindMusic() {
    app.querySelector('#player-music')?.addEventListener('click', e => {
      if (!e.target.closest('#music-toggle')) return;
      musicOpen = !musicOpen; app.querySelector('#player-music').innerHTML = playerMusicHTML(room.config.music, musicOpen);
    });
  }

  function patchBoard(el, board, turn, cur) {
    if (el.dataset.board !== String(board.n) || el.children.length !== board.cards.length) {
      el.dataset.board = board.n;
      el.innerHTML = board.cards.map(id => {
        const c = room.deck.cards[id]; const img = safeImg(c.img);
        const art = img ? `<img src="${img}" alt="">` : `<span class="g" aria-hidden="true">${esc(initial(c.name.replace(/^(El|La|Los|Las)\s+/i, '')))}</span>`;
        return `<button class="tile" data-card="${esc(id)}"><span class="tn">${esc(String(c.n).padStart(2, '0'))}</span><span class="tart" style="background:${img ? 'transparent' : colorFor(c.n)}">${art}</span><span class="tname">${esc(c.name)}</span><span class="extra"></span></button>`;
      }).join('');
    }
    [...el.children].forEach(t => {
      const { cls, extra, state } = tileState(t.dataset.card, board, turn, cur);
      if (t.className !== cls) t.className = cls;
      const ex = t.querySelector('.extra'); if (ex.innerHTML !== extra) ex.innerHTML = extra;
      const c = room.deck.cards[t.dataset.card];
      const label = `${c.name}, número ${c.n}, ${state}`; if (t.getAttribute('aria-label') !== label) t.setAttribute('aria-label', label);
    });
  }

  function tileState(id, board, turn, cur) {
    const d = room.drawn?.[id];
    const marked = board.marked.has(id) || pending.has(board.n + ':' + id);
    let cls = 'tile', extra = '', state = 'sin salir';
    if (marked) { cls += ' marked'; extra = `<span class="token">${ICON.check}</span>`; state = 'marcada'; }
    else if (d != null && d !== turn) {
      if (room.config.rule === 'cantina') { cls += ' missed'; extra = `<span class="lock">${ICON.lock}</span>`; state = 'perdida'; }
      else if (turn === d + 1) { cls += ' blocked'; extra = `<span class="lock">${ICON.lock}</span>`; state = 'bloqueada un turno'; }
      else { cls += ' current'; extra = '<span class="flag">Pendiente</span>'; state = 'pendiente'; }
    }
    // Sin spoiler: la casilla no se ilumina hasta 2 s después del volteo.
    if (!marked && cur?.cardId === id && api.serverNow() >= cur.revealAt + HINT_MS) { cls += ' current'; extra = '<span class="flag">¡Salió!</span>'; state = 'en turno'; }
    return { cls, extra, state };
  }

  async function onTile(id, n) {
    const b = playerView(room, uid).boards.find(x => x.n === n);
    if (b.marked.has(id) || pending.has(n + ':' + id)) return;
    const r = canMark({ rule: room.config.rule, drawnTurn: room.drawn?.[id] ?? null, currentTurn: room.turn || 0, now: api.serverNow(), revealAt: room.current?.revealAt ?? 0 });
    if (!r.ok) { toast(MSG[r.reason]); return; }
    pending.add(n + ':' + id); renderGame();
    try { await api.mark(code, n, id); }
    catch { toast('No se pudo marcar: la carta ya había cambiado.'); }
    finally { pending.delete(n + ':' + id); renderGame(); }
  }

  async function onBell() {
    claimedTurn = room.turn; renderGame();
    toast('¡Cantaste lotería! El anfitrión está revisando…', 4000);
    try { await api.claimLoteria(code); } catch { claimedTurn = null; toast('No se pudo enviar. Intenta de nuevo.'); renderGame(); }
  }

  return () => { off(); cancelReveal(); wake(); hintTimers.forEach(clearTimeout); delete window.__forceClaim; };
}
