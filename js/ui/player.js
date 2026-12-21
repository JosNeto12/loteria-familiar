import { esc, toast, ruleLabel, ICON, avatar, isFake, safeImg, keepAwake } from './common.js';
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

export function renderPlayer(app, api, code) {
  const uid = api.uid;
  let room = null, preview = null, activeBoard = null, revealTurn = null, cancelReveal = () => {};
  let lastPenalty = null, claimedTurn = null, pending = new Set(), musicOpen = false;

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
      app.innerHTML = `<div id="game" class="stack">
        <header class="gamehead"><div class="row">${avatar(me)}<div class="stack" style="gap:2px"><span class="eyebrow">Sala ${esc(code)}</span><span class="brand">¡Lotería!</span></div></div><div class="head-right"><span class="chip">${ruleLabel(room.config.rule)}</span>${modeToggleHTML()}</div></header>
        <section class="now" aria-label="Carta en turno"><div id="now-card" class="slot"></div>
          <div class="stack" style="gap:6px;min-width:0;flex:1"><span class="eyebrow" id="count"></span><p class="grito" id="grito"></p><span class="hint" id="now-hint"></span></div></section>
        <div id="tabs" class="tabs" role="tablist"></div>
        <div class="row between"><h3 id="board-title"></h3><span class="hint" id="missing" style="color:var(--blue);font-family:var(--display);font-size:16px"></span></div>
        <div id="board" role="tabpanel"></div>
        <p id="penalty-note" class="warn" hidden></p>
        <button id="bell" class="btn btn-blue btn-big">${ICON.bell}<span>¡LOTERÍA!</span></button>
        <div id="player-music">${playerMusicHTML(room.config.music, musicOpen)}</div></div>`;
      bindMusic();
      app.querySelector('#board').addEventListener('click', e => { const t = e.target.closest('.tile'); if (t) onTile(t.dataset.card, Number(app.querySelector('#board').dataset.board)); });
      app.querySelector('#tabs').addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) { activeBoard = Number(t.dataset.b); renderGame(); } });
      app.querySelector('#bell').addEventListener('click', onBell);
    }
    if (revealTurn !== (cur?.turn ?? null)) {
      cancelReveal();
      revealTurn = cur?.turn ?? null;
      const slot = app.querySelector('#now-card');
      if (cur) {
        const card = room.deck.cards[cur.cardId];
        app.querySelector('#grito').textContent = card.grito ? `“${card.grito}”` : '';
        app.querySelector('#now-hint').textContent = 'Volteando…';
        cancelReveal = playReveal(slot, {
          card, cardId: cur.cardId, revealAt: cur.revealAt, serverNow: () => api.serverNow(),
          onRevealed: () => { const h = app.querySelector('#now-hint'); if (h) h.textContent = '¡Búscala en tu tablero!'; },
        });
      } else slot.innerHTML = '<div class="empty-slot">Esperando la primera carta</div>';
    }
    const falta = n => n === 1 ? 'falta 1' : `faltan ${n}`;
    app.querySelector('#count').textContent = cur ? `Carta ${turn} de ${room.deck.meta.count}` : '';
    const tabsHTML = v.boards.length > 1 ? v.boards.map(b => `<button class="tab" role="tab" data-b="${b.n}" aria-controls="board" aria-selected="${b.n === activeBoard}">Tablero ${b.n} · ${falta(b.missing)}</button>`).join('') : '';
    const tabs = app.querySelector('#tabs'); if (tabs.innerHTML !== tabsHTML) tabs.innerHTML = tabsHTML;
    app.querySelector('#board-title').textContent = `Tu tablero · Nº ${board.n}`;
    app.querySelector('#missing').textContent = board.missing ? `Te ${falta(board.missing)}` : '¡Lleno!';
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
        return `<button class="tile" data-card="${esc(id)}">${img ? `<img class="timg" src="${img}" alt="">` : ''}<span class="tn">${esc(c.n)}</span><span class="tname">${esc(c.name)}</span><span class="extra"></span></button>`;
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
    if (marked) { cls += ' marked'; state = 'marcada'; }
    else if (d != null && d !== turn) {
      if (room.config.rule === 'cantina') { cls += ' missed'; extra = `<span class="lock">${ICON.lock}</span>`; state = 'perdida'; }
      else if (turn === d + 1) { cls += ' blocked'; extra = `<span class="lock">${ICON.lock}</span>`; state = 'bloqueada un turno'; }
      else { cls += ' current'; extra = '<span class="flag">Pendiente</span>'; state = 'pendiente'; }
    }
    if (!marked && cur?.cardId === id) { cls += ' current'; extra = '<span class="flag">¡Salió!</span>'; state = 'en turno'; }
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

  return () => { off(); cancelReveal(); wake(); delete window.__forceClaim; };
}
