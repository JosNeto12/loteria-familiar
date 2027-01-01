import { FALSE_CLAIM_PENALTY } from '../logic/rules.js';
import { esc, toast, ruleLabel, ICON, isFake, keepAwake, initial, colorFor, cardImg, avatar, terms } from './common.js';
import { FREE, LETTERS } from '../logic/bingo.js';
import { BOARD_SIZE } from '../logic/boards.js';
import { playerLobbyHTML, bindPlayerLobby, headerHTML } from './lobby.js';
import { playerView, isBingo } from './state.js';
import { canMark, canClaim, isComplete } from '../logic/rules.js';
import { playReveal } from './reveal.js';
import { applyTheme } from './theme.js';
import { L, cardTrans, gritoFor } from './i18n.js';
import { playerMusicHTML, preserveMusic } from './music.js';
import { resultsHTML } from './results.js';
import { watchGame } from './nextgame.js';
import { celebrateOnce, countText } from './fx.js';

const MSG = () => ({
  'tarde': L('Llegaste tarde: esa casilla se perdió.', 'Too late: that square is lost.'),
  'bloqueada': L('Se te pasó: podrás marcarla el próximo turno.', 'You missed it: you can mark it next turn.'),
  'no-salio': L('Esa carta todavía no ha salido.', "That card hasn't been called yet."),
  'no-revelada': L('Espera a que se voltee la carta.', 'Wait for the card to flip.'),
});

// La pista "¡Salió!" aparece 2 s después del volteo: primero cada quien busca la carta.
const HINT_MS = isFake() && new URLSearchParams(location.search).has('fast') ? 0 : 2000;

export function renderPlayer(app, api, code) {
  const uid = api.uid;
  let room = null, preview = null, activeBoard = null, revealTurn = null, cancelReveal = () => {};
  let lastPenalty = null, claimedTurn = null, pending = new Set(), musicOpen = false, hintTimers = [], editing = false;

  const changed = watchGame();
  const off = api.watchRoom(code, r => { if (changed(r)) return; room = r; render(); });
  const wake = keepAwake();
  if (isFake()) window.__forceClaim = () => api.claimLoteria(code);

  function resetRound() { cancelReveal(); revealTurn = null; claimedTurn = null; lastPenalty = null; pending = new Set(); activeBoard = null; hintTimers.forEach(clearTimeout); hintTimers = []; }

  function render() {
    if (!room) { app.innerHTML = `<div class="panel stack"><h2>${L('La sala ya no existe', 'This room no longer exists')}</h2><p>${L('El anfitrión la cerró o la clave no es correcta.', 'The host closed it or the code is wrong.')}</p><a class="btn btn-blue" href="#/">${L('Volver al inicio', 'Back to start')}</a></div>`; return; }
    applyTheme(room.config?.theme);
    if (!room.players?.[uid]) { location.hash = `#/join/${code}`; return; }
    if (room.status === 'lobby') {
      resetRound();
      preserveMusic(app, () => { app.innerHTML = playerLobbyHTML(room, uid, preview, code, editing) + `<div id="player-music">${playerMusicHTML(room.config.music, musicOpen)}</div>`; });
      bindPlayerLobby(app, api, code, room, uid, n => { preview = n; }, f => { editing = f(editing); render(); });
      bindMusic();
      return;
    }
    if (room.status === 'ended') {
      resetRound();
      app.innerHTML = resultsHTML(room) + `<p class="hint" style="text-align:center">${L('Espera: el anfitrión puede iniciar otra partida en esta misma sala.', 'Hold on: the host can start another game in this same room.')}</p><a class="btn btn-soft" href="#/">${L('Salir', 'Leave')}</a>`;
      celebrateOnce(app, `${code}:${room.round || 1}`);
      return;
    }
    renderGame();
  }

  function renderGame() {
    const v = playerView(room, uid);
    if (!v.boards.length) { app.innerHTML = `<div class="panel"><p>${L('No tienes tablero en esta partida. Espera la siguiente.', "You don't have a board in this game. Wait for the next one.")}</p></div>`; return; }
    if (!v.boards.some(b => b.n === activeBoard)) activeBoard = v.boards[0].n;
    const board = v.boards.find(b => b.n === activeBoard);
    const turn = room.turn || 0, cur = room.current;
    const penalty = room.penalties?.[uid] ?? 0;
    if (lastPenalty !== null && penalty > lastPenalty) toast(L(`¡Lotería falsa! No puedes cantar por ${penalty - turn} turnos.`, `False lotería! You can't call for ${penalty - turn} turns.`), 4000);
    lastPenalty = penalty;
    // Solo cuentan marcas ya confirmadas por el servidor (evita penalidades injustas si la última llegó tarde).
    const anyComplete = v.boards.some(b => b.missing === 0 && !b.cards.some(c => pending.has(b.n + ':' + c)));
    const bellOn = anyComplete && canClaim({ blockedUntilTurn: penalty, currentTurn: turn }) && claimedTurn !== turn;

    // El esqueleto se crea una vez; después solo se actualiza en su lugar (no se pierden toques).
    if (!app.querySelector('#game')) {
      cancelReveal(); revealTurn = null;
      app.innerHTML = `<div id="game" class="stack" style="gap:16px">
        ${headerHTML(code, '<span id="head-sub"></span>')}
        <div class="play-grid">
          <aside class="stack side">
            <section class="now" aria-label="${L('Carta cantada', 'Called card')}"><div id="now-card" class="slot"></div>
              <div class="info"><div class="row between"><span class="grito" id="grito-text"></span><span class="numtag" id="numtag"></span></div>
                <span class="cardtitle" id="card-title"></span><span class="cardtrans" id="card-trans"></span><span class="before" id="before"></span></div></section>
            <section class="panel stack desk-only players-box" aria-label="${L('Jugadores en sala', 'Players in the room')}"><div class="row between"><h3>${L('Jugadores en sala', 'Players in the room')}</h3><strong class="mono" id="pl-n"></strong></div><div id="players-list"></div></section>
          </aside>
          <div class="stack main">
            <div class="board-head desk-only"><div class="stack" style="gap:2px"><h2 id="board-name"></h2><span class="hint">${L('Toca cada carta cuando salga', 'Tap each card when it is called')} · ${L('Marcadas', 'Marked')}: <strong class="mono" id="fichas-d" style="color:var(--primary)"></strong></span></div></div>
            <div class="status mob-only"><span>${L('Fichas', 'Marked')}: <strong id="fichas"></strong></span><span class="hint" id="players-n"></span></div>
            <div id="tabs" class="tabs" role="tablist"></div>
            ${isBingo(room) ? `<div class="bingo-head" aria-hidden="true">${[...LETTERS].map(l => `<span class="b-${l}">${l}</span>`).join('')}</div>` : ''}
            <div id="board" class="${isBingo(room) ? 'bingo' : ''}" role="tabpanel" aria-label="${isBingo(room) ? L('Cartón de bingo 5 por 5', '5 by 5 bingo card') : L('Tablero 4 por 4', '4 by 4 board')}"></div>
            <p id="penalty-note" class="warn" hidden></p>
            <button id="bell" class="btn btn-orange btn-big">${ICON.campaign}<span>${terms(room).call}</span></button>
            ${rulesBoxHTML(room.config)}
            <div id="player-music">${playerMusicHTML(room.config.music, musicOpen)}</div>
          </div>
        </div></div>`;
      app.querySelector('#board').addEventListener('click', e => { const t = e.target.closest('.tile'); if (t) onTile(t.dataset.card, Number(app.querySelector('#board').dataset.board)); });
      app.querySelector('#tabs').addEventListener('click', e => { const t = e.target.closest('.tab'); if (t) { activeBoard = Number(t.dataset.b); renderGame(); } });
      app.querySelector('#bell').addEventListener('click', onBell);
      bindMusic();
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
      const title = app.querySelector('#card-title'), num = app.querySelector('#numtag'), trans = app.querySelector('#card-trans');
      if (cur) {
        const card = room.deck.cards[cur.cardId];
        app.querySelector('#grito-text').textContent = gritoFor(card) || L('¡Corre y se va!', 'Here it comes!');
        title.textContent = isBingo(room) ? L('Girando el bombo…', 'Spinning the cage…') : L('Volteando…', 'Flipping…'); num.textContent = ''; trans.textContent = '';
        cancelReveal = playReveal(slot, {
          card, cardId: cur.cardId, revealAt: cur.revealAt, serverNow: () => api.serverNow(), thumb: true,
          onRevealed: () => { if (title.isConnected) { title.textContent = card.name; trans.textContent = cardTrans(card); num.textContent = '#' + String(card.n).padStart(2, '0'); } },
        });
      } else { slot.innerHTML = `<div class="empty-slot">${L('Esperando', 'Waiting')}</div>`; app.querySelector('#grito-text').textContent = L('Prepárate', 'Get ready'); title.textContent = L('Aún no sale carta', 'No card yet'); trans.textContent = ''; }
    }
    const falta = n => n === 1 ? L('falta 1', '1 left') : L(`faltan ${n}`, `${n} left`);
    const drawnIds = Object.keys(room.drawn || {}).filter(id => id !== cur?.cardId).sort((x, y) => room.drawn[y] - room.drawn[x]);
    app.querySelector('#before').textContent = drawnIds.length ? L('Antes: ', 'Before: ') + drawnIds.slice(0, 3).map(id => room.deck.cards[id]?.name).join(' · ') : (cur ? L(`${isBingo(room) ? 'Bola' : 'Carta'} ${turn} de ${room.deck.meta.count}`, `${isBingo(room) ? 'Ball' : 'Card'} ${turn} of ${room.deck.meta.count}`) : '');
    app.querySelector('#head-sub').textContent = isBingo(room) ? `Bingo · ${L('Cartón', 'Card')} #${String(board.n).padStart(2, '0')} · ${room.config.pattern === 'full' ? L('Cartón lleno', 'Full card') : L('Línea', 'Line')}` : `${L('Tablero', 'Board')} #${String(board.n).padStart(2, '0')} · ${ruleLabel(room.config.rule)}`;
    const total = isBingo(room) ? (room.config.pattern === 'full' ? 24 : 5) : board.cards.length;
    const fichas = isBingo(room) && room.config.pattern !== 'full' ? `${L('faltan', 'left')} ${board.missing}` : `${total - board.missing}/${total}`;
    countText(app.querySelector('#fichas'), fichas); countText(app.querySelector('#fichas-d'), fichas);
    app.querySelector('#board-name').textContent = isBingo(room) ? `${L('Tu cartón', 'Your card')} #${String(board.n).padStart(2, '0')}` : `${L('Tu tablero', 'Your board')}: ${room.deck.cards[board.cards[0]]?.name || '#' + board.n}`;
    renderPlayersBox();
    const np = Object.keys(room.players || {}).length;
    app.querySelector('#players-n').textContent = np === 1 ? L('1 jugador en sala', '1 player in the room') : L(`${np} jugadores en sala`, `${np} players in the room`);
    const tabsHTML = v.boards.length > 1 ? v.boards.map(b => `<button class="tab" role="tab" data-b="${b.n}" aria-controls="board" aria-selected="${b.n === activeBoard}">${L('Tablero', 'Board')} ${b.n} · ${falta(b.missing)}</button>`).join('') : '';
    const tabs = app.querySelector('#tabs'); if (tabs.innerHTML !== tabsHTML) tabs.innerHTML = tabsHTML;
    patchBoard(app.querySelector('#board'), board, turn, cur);
    const blocked = penalty > 0 && turn <= penalty;
    const pn = app.querySelector('#penalty-note'); pn.hidden = !blocked;
    if (blocked) pn.textContent = L(`Bloqueado hasta la carta ${penalty + 1} por cantar lotería sin tener el tablero lleno.`, `Blocked until card ${penalty + 1} for calling lotería without a full board.`);
    const bell = app.querySelector('#bell'); bell.disabled = !bellOn;
    bell.setAttribute('aria-label', bellOn ? L('Cantar lotería', 'Call lotería') : (blocked ? L(`Lotería bloqueada hasta la carta ${penalty + 1}`, `Lotería blocked until card ${penalty + 1}`) : L('Lotería: se activa al llenar el tablero', 'Lotería: turns on when your board is full')));
  }

  function rulesBoxHTML(cfg) {
    if (cfg.game === 'bingo') return bingoRulesHTML(cfg);
    const fam = cfg.rule === 'familiar', bp = cfg.boardsPerPlayer || 1, sec = Math.round((cfg.gritoMs ?? 3000) / 1000);
    const li = [
      fam ? L('Si no marcas la carta a tiempo, queda bloqueada un turno y después la puedes marcar.', "If you don't mark a card in time, it's locked for one turn and then you can mark it.")
          : L('Si no marcas la carta antes de que salga la siguiente, la pierdes.', "If you don't mark a card before the next one is called, you lose it."),
      L(`Gana quien llene su tablero de 16 cartas y cante ¡Lotería!`, 'Whoever fills their 16-card board and calls Lotería! wins.'),
      L(`Si cantas Lotería sin tener el tablero lleno, no puedes volver a cantar por ${FALSE_CLAIM_PENALTY} cartas.`, `Call Lotería without a full board and you can't call again for ${FALSE_CLAIM_PENALTY} cards.`),
      bp > 1 ? L(`Cada jugador puede jugar hasta ${bp} tableros.`, `Each player can play up to ${bp} boards.`) : L('Un tablero por jugador.', 'One board per player.'),
      sec ? L(`Primero se canta el verso y ${sec} s después se voltea la carta.`, `The verse is sung first and the card flips ${sec} s later.`) : L('La carta se voltea al instante.', 'The card flips right away.'),
    ];
    return `<section id="rules-box" class="panel stack rules-box" aria-label="${L('Reglas de esta sala', 'Rules for this room')}"><h3>${ruleLabel(cfg.rule)}</h3><ul>${li.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`;
  }

  function bingoRulesHTML(cfg) {
    const li = [
      cfg.pattern === 'full' ? L('Gana quien llene todo su cartón y cante ¡Bingo!', 'Whoever fills the whole card and calls Bingo! wins.')
        : L('Gana quien complete una línea (fila, columna o diagonal) y cante ¡Bingo!', 'Whoever completes a line (row, column or diagonal) and calls Bingo! wins.'),
      L('El centro es libre: ya cuenta como marcado.', 'The center is free: it already counts as marked.'),
      L('Si se te pasa una bola, espera una bola más y luego la puedes marcar.', 'If you miss a ball, wait one more ball and then you can mark it.'),
      L(`Si cantas Bingo sin tenerlo, no puedes volver a cantar por ${FALSE_CLAIM_PENALTY} bolas.`, `Call Bingo without having it and you can't call again for ${FALSE_CLAIM_PENALTY} balls.`),
      (cfg.boardsPerPlayer || 1) > 1 ? L(`Cada jugador puede jugar hasta ${cfg.boardsPerPlayer} cartones.`, `Each player can play up to ${cfg.boardsPerPlayer} cards.`) : L('Un cartón por jugador.', 'One card per player.'),
    ];
    return `<section id="rules-box" class="panel stack rules-box" aria-label="${L('Reglas de esta sala', 'Rules for this room')}"><h3>${cfg.pattern === 'full' ? L('Bingo · cartón lleno', 'Bingo · full card') : L('Bingo · línea', 'Bingo · line')}</h3><ul>${li.map(t => `<li>${esc(t)}</li>`).join('')}</ul></section>`;
  }

  function renderPlayersBox() {
    const size = isBingo(room) ? (room.config.pattern === 'full' ? 24 : 5) : BOARD_SIZE;
    const ps = Object.entries(room.players || {}).map(([u, p]) => {
      const bs = playerView(room, u).boards; const best = bs.length ? Math.min(...bs.map(b => b.missing)) : size;
      return { u, p, done: size - best };
    }).sort((a, b) => b.done - a.done);
    app.querySelector('#pl-n').textContent = ps.length;
    const html = ps.map(({ u, p, done }) => `<div class="pl-row">${avatar(p)}<span class="name">${esc(p.name)}${u === uid ? ` ${L('(Tú)', '(You)')}` : ''}</span><strong class="mono">${done}/${size}</strong></div>`).join('');
    const el = app.querySelector('#players-list'); if (el.innerHTML !== html) el.innerHTML = html;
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
        if (id === FREE) return `<div class="tile free" data-free="1" aria-label="${L('Casilla libre', 'Free space')}"><span class="star">★</span><span class="tname">${L('Libre', 'Free')}</span></div>`;
        const c = room.deck.cards[id];
        if (c.ball) return `<button class="tile ball-tile b-${esc(c.name[0])}" data-card="${esc(id)}"><span class="bnum">${esc(c.n)}</span><span class="extra"></span></button>`; const img = cardImg(c, true); const tr = cardTrans(c);
        const art = img ? `<img src="${img}" alt="" decoding="async">` : `<span class="g" aria-hidden="true">${esc(initial(c.name.replace(/^(El|La|Los|Las)\s+/i, '')))}</span>`;
        return `<button class="tile${img ? ' has-img' : ''}" data-card="${esc(id)}"><span class="tn">${esc(String(c.n).padStart(2, '0'))}</span><span class="tart" style="background:${img ? 'transparent' : colorFor(c.n)}">${art}</span><span class="tname">${esc(c.name)}</span>${tr ? `<span class="ttrans">${esc(tr)}</span>` : ''}<span class="extra"></span></button>`;
      }).join('');
    }
    [...el.children].forEach(t => {
      if (t.dataset.free) return;
      const st = tileState(t.dataset.card, board, turn, cur); const { extra, state } = st;
      const keep = ['has-img', 'ball-tile', ...[...LETTERS].map(l => 'b-' + l)].filter(k => t.classList.contains(k));
      const cls = [st.cls, ...keep].join(' ');
      if (t.className !== cls) t.className = cls;
      const ex = t.querySelector('.extra'); if (ex.innerHTML !== extra) ex.innerHTML = extra;
      const c = room.deck.cards[t.dataset.card]; const tr = cardTrans(c);
      const label = `${c.name}${tr ? ' (' + tr + ')' : ''}, ${L('número', 'number')} ${c.n}, ${state}`; if (t.getAttribute('aria-label') !== label) t.setAttribute('aria-label', label);
    });
  }

  function tileState(id, board, turn, cur) {
    const d = room.drawn?.[id];
    const marked = board.marked.has(id) || pending.has(board.n + ':' + id);
    let cls = 'tile', extra = '', state = L('sin salir', 'not called');
    // Sin spoiler: la carta en turno sigue gris hasta que se ilumina (2 s después del volteo).
    const hinted = cur?.cardId === id && api.serverNow() >= cur.revealAt + HINT_MS;
    if (!marked && (d == null || (d === turn && !hinted))) cls += ' unseen';
    if (marked) { cls += ' marked'; extra = `<span class="token">${ICON.check}</span>`; state = L('marcada', 'marked'); }
    else if (d != null && d !== turn) {
      if (room.config.rule === 'cantina') { cls += ' missed'; extra = `<span class="lock">${ICON.lock}</span>`; state = L('perdida', 'lost'); }
      else if (turn === d + 1) { cls += ' blocked'; extra = `<span class="lock">${ICON.lock}</span>`; state = L('bloqueada un turno', 'locked for one turn'); }
      else { cls += ' current'; extra = `<span class="flag">${L('Pendiente', 'Pending')}</span>`; state = L('pendiente', 'pending'); }
    }
    // Sin spoiler: la casilla no se ilumina hasta 2 s después del volteo.
    if (!marked && hinted) { cls += ' current'; extra = `<span class="flag">${L('¡Salió!', "It's out!")}</span>`; state = L('en turno', 'called now'); }
    return { cls, extra, state };
  }

  async function onTile(id, n) {
    const b = playerView(room, uid).boards.find(x => x.n === n);
    if (b.marked.has(id) || pending.has(n + ':' + id)) return;
    const r = canMark({ rule: room.config.rule, drawnTurn: room.drawn?.[id] ?? null, currentTurn: room.turn || 0, now: api.serverNow(), revealAt: room.current?.revealAt ?? 0 });
    if (!r.ok) { toast(MSG()[r.reason]); return; }
    pending.add(n + ':' + id); renderGame();
    try { await api.mark(code, n, id); }
    catch { toast(L('No se pudo marcar: la carta ya había cambiado.', "Couldn't mark it: the card had already changed.")); }
    finally { pending.delete(n + ':' + id); renderGame(); }
  }

  async function onBell() {
    if (claimedTurn === room.turn) return;
    claimedTurn = room.turn; renderGame();
    toast(isBingo(room) ? L('¡Cantaste bingo! El anfitrión está revisando…', 'You called bingo! The host is checking…') : L('¡Cantaste lotería! El anfitrión está revisando…', 'You called lotería! The host is checking…'), 4000);
    try { await api.claimLoteria(code); } catch { claimedTurn = null; toast(L('No se pudo enviar. Intenta de nuevo.', "Couldn't send it. Try again.")); renderGame(); }
  }

  return () => { off(); cancelReveal(); wake(); hintTimers.forEach(clearTimeout); delete window.__forceClaim; };
}
