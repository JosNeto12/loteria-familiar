import { esc, toast, ruleLabel, cardFace, avatar, cardIds, ICON, isFake, keepAwake, terms } from './common.js';
import { hostLobbyHTML, bindHostLobby, headerHTML } from './lobby.js';
import { rankingInput, evaluateClaim, coWinners, whoNeeds, missingCards, allPlayers } from './state.js';
import { secureInt, pickNext } from '../logic/rng.js';
import { ranking, FALSE_CLAIM_PENALTY } from '../logic/rules.js';
import { BOARD_SIZE } from '../logic/boards.js';
import { playReveal } from './reveal.js';
import { applyTheme } from './theme.js';
import { L, cardTrans, gritoFor } from './i18n.js';
import { hostMusicHTML, preserveMusic } from './music.js';
import { resultsHTML } from './results.js';
import { isTV, isOkKey } from './tv.js';

// Tiempo mínimo para marcar después del volteo, antes de poder sacar la siguiente carta (2 s de pista + 3 s).
const MIN_MARK_MS = isFake() && new URLSearchParams(location.search).has('fast') ? 0 : 5000;
const CO_WIN_WINDOW_MS = 1500;

export function renderHost(app, api, code) {
  let room, revealTurn = null, cancelReveal = () => {}, drawing = false, timer = null, winTimer = null;
  const processing = new Set();
  // Papá Trunca: la siguiente carta y el interruptor viven SOLO en este dispositivo (nunca en la base de datos).
  const NEXT_KEY = 'loteria-trunca-' + code, ON_KEY = 'loteria-trunca-on-' + code;
  const ss = { get: k => { try { return sessionStorage.getItem(k); } catch { return null; } }, set: (k, v) => { try { v == null ? sessionStorage.removeItem(k) : sessionStorage.setItem(k, v); } catch { /* sin almacenamiento */ } } };
  let nextCard = ss.get(NEXT_KEY);
  let truncaOn = null; // se inicializa con la opción de la sala (en la TV nunca: todos verían la siguiente carta)
  const setNext = id => { nextCard = id; ss.set(NEXT_KEY, id); };
  const off = api.watchRoom(code, r => { room = r; if (r && truncaOn === null) truncaOn = isTV() ? false : ss.get(ON_KEY) != null ? ss.get(ON_KEY) === '1' : !!r.config?.trunca; render(); if (r) processClaims(); });
  const wake = keepAwake();
  // Control remoto de la TV: OK = cantar la siguiente carta (o empezar en la sala de espera).
  const onKey = e => {
    if (!isTV() || !isOkKey(e) || !room) return;
    const t = e.target; const focused = t && t !== document.body && t.id !== 'draw' && t.id !== 'start' && t.matches?.('button, a, input, select, textarea, summary');
    if (focused) return; // el OK sobre otro botón hace lo de ese botón
    const btn = app.querySelector(room.status === 'playing' ? '#draw' : room.status === 'lobby' ? '#start' : '#play-again');
    if (btn && !btn.disabled) { e.preventDefault(); btn.click(); }
  };
  window.addEventListener('keydown', onKey);

  const modeLabel = () => room.config?.game === 'bingo' ? `Bingo · ${room.config.pattern === 'full' ? L('Cartón lleno', 'Full card') : L('Línea', 'Line')}` : ruleLabel(room.config.rule);

  function render() {
    clearTimeout(timer);
    if (!room) { app.className = ''; app.innerHTML = `<div class="panel stack"><h2>${L('Sala cerrada', 'Room closed')}</h2><a class="btn btn-blue" href="#/">${L('Crear otra', 'Create another')}</a></div>`; return; }
    applyTheme(room.config?.theme);
    if (room.host !== api.uid) { app.innerHTML = `<div class="panel stack"><h2>${L('Esta sala tiene otro anfitrión', 'This room has another host')}</h2><p>${L('Si eres jugador, entra con la clave.', "If you're a player, join with the code.")}</p><a class="btn btn-blue" href="#/join/${esc(code)}">${L('Unirme', 'Join')}</a></div>`; return; }
    if (room.status === 'lobby') { cancelReveal(); revealTurn = null; app.className = isTV() ? 'tv-lobby' : ''; preserveMusic(app, () => { app.innerHTML = hostLobbyHTML(room, code); }); bindHostLobby(app, api, code); return; }
    if (room.status === 'ended') {
      cancelReveal(); revealTurn = null; app.className = ''; clearTimeout(winTimer); winTimer = null;
      preserveMusic(app, () => {
        app.innerHTML = resultsHTML(room) + standingsHTML() + hostMusicHTML(room.config.music) +
          `<button id="play-again" class="btn btn-orange btn-big">${L('Jugar de nuevo', 'Play again')}</button>
           <p class="hint" style="text-align:center">${L('Misma sala y mismos jugadores: cada quien puede cambiar de tablero, nombre o foto.', 'Same room and players: everyone can change board, name or photo.')}</p>
           <button id="new-room" class="btn btn-soft">${L('Nueva sala', 'New room')}</button>`;
      });
      app.querySelector('#play-again').addEventListener('click', async e => { e.currentTarget.disabled = true; setNext(null); await api.playAgain(code); });
      // "Nueva sala" no borra esta: los jugadores siguen viendo el podio. Se limpia al crear la siguiente.
      app.querySelector('#new-room').addEventListener('click', () => { location.hash = '#/'; });
      return;
    }
    renderGame();
  }

  /** Marcador de partidas ganadas (se acumula con "Jugar de nuevo"). */
  function standingsHTML() {
    const ws = Object.entries(room.wins || {}).filter(([u]) => room.players?.[u]).sort((a, b) => b[1] - a[1]);
    if (!ws.length) return '';
    return `<section class="panel stack" aria-label="${L('Marcador', 'Scoreboard')}"><h3>${L('Marcador de la noche', "Tonight's scoreboard")}</h3>
      ${ws.map(([u, w]) => `<div class="player">${avatar(room.players[u])}<span class="name">${esc(room.players[u].name)}</span><strong class="mono">${w}</strong></div>`).join('')}</section>`;
  }

  function renderGame() {
    app.className = 'wide';
    const ids = cardIds(room.deck); const turn = room.turn || 0; const cur = room.current;
    const left = ids.filter(id => room.drawn?.[id] == null);
    const revealing = cur && api.serverNow() < cur.revealAt + MIN_MARK_MS;
    if (!app.querySelector('#host-game')) {
      revealTurn = undefined;
      preserveMusic(app, () => { app.innerHTML = `<div id="host-game" class="stack">
        ${headerHTML(code, `${L('Anfitrión', 'Host')} · ${modeLabel()}${room.round > 1 ? ` · ${L('Partida', 'Game')} ${room.round}` : ''}`)}
        <div class="host-grid">
          <section class="panel stack" aria-label="${L('Carta en turno', 'Current card')}">
            <div class="big-card"><div id="now-card">${cur ? '' : `<div class="empty-slot">${L(`Toca “${terms(room).next}” para empezar`, `Tap “${terms(room).next}” to start`)}</div>`}</div></div>
            <p id="host-grito" class="host-grito"></p>
            <p id="host-title" class="host-title"></p>
            <p id="host-trans" class="cardtrans" style="text-align:center"></p>
            <p id="host-count" class="hint" style="text-align:center"></p>
            <button id="draw" class="btn btn-blue btn-big">${terms(room).next}</button>
            <button id="end" class="btn btn-soft" hidden>${L('Terminar partida', 'End game')}</button>
            ${isTV() ? `<p class="hint tv-only" style="text-align:center">${L(`Pulsa OK en el control: ${terms(room).next.toLowerCase()}`, `Press OK on the remote: ${terms(room).next.toLowerCase()}`)}</p>` : ''}
            <label class="switch" ${isTV() ? 'hidden' : ''}><input id="trunca-toggle" type="checkbox" ${truncaOn ? 'checked' : ''}><span><strong>${L('Papá Trunca', 'Papá Trunca')}</strong> · ${L('ver la siguiente carta (solo tú)', 'see the next card (only you)')}</span></label>
          </section>
          <div class="stack">
            <section id="trunca-panel" class="panel stack" aria-label="Papá Trunca" ${truncaOn ? '' : 'hidden'}>
              <div class="row between"><h3>Papá Trunca</h3><span class="chip">${L('Solo tú lo ves', 'Only you see this')}</span></div>
              <div class="row" style="align-items:flex-start;gap:12px"><div id="next-card" style="width:84px;flex:none"></div>
                <div class="stack" style="flex:1"><span class="eyebrow">${L('Siguiente carta', 'Next card')}</span><p id="next-name" class="host-title" style="text-align:left;font-size:22px;line-height:28px"></p><div id="who-needs" class="hint"></div></div></div>
              <button id="reshuffle" class="btn btn-soft" type="button">${L('Barajear la siguiente', 'Reshuffle the next one')}</button>
              <details><summary class="hint" style="cursor:pointer;min-height:44px;display:flex;align-items:center">${L('Lo que le falta a cada jugador', 'What each player is missing')}</summary><div id="missing-list" class="stack hint"></div></details>
            </section>
            <section id="ranking-panel" class="panel stack" aria-label="${L('Cómo van los jugadores', 'How players are doing')}" ${room.config.showTop5 === false ? 'hidden' : ''}>
              <div class="row between"><h3>${L('Cómo van', 'Standings')}</h3><span class="hint" id="rank-n"></span></div><ol id="ranking" class="ranking"></ol></section>
            <section class="panel stack" aria-label="${L('Cartas que ya salieron', 'Cards already called')}"><h3>${L('Ya salieron', 'Already called')} (<span id="hist-n">0</span>)</h3><div id="history" class="history"></div></section>
            ${hostMusicHTML(room.config.music)}
          </div>
        </div></div>`; });
      app.querySelector('#draw').addEventListener('click', onDraw);
      app.querySelector('#reshuffle').addEventListener('click', () => { setNext(pickNext(leftCards(), nextCard)); renderGame(); });
      app.querySelector('#trunca-toggle').addEventListener('change', e => { truncaOn = e.target.checked; ss.set(ON_KEY, truncaOn ? '1' : '0'); app.querySelector('#trunca-panel').hidden = !truncaOn; renderGame(); });
      app.querySelector('#end').addEventListener('click', () => finish(null, 'exhausted'));
    }
    if (revealTurn !== (cur?.turn ?? null)) {
      cancelReveal();
      revealTurn = cur?.turn ?? null;
      if (cur) {
        const slot = app.querySelector('#now-card'); const card = room.deck.cards[cur.cardId];
        // El anfitrión ve la carta de inmediato (es quien canta) y el volteo acompaña a los jugadores.
        cancelReveal = playReveal(slot, { card, cardId: cur.cardId, revealAt: cur.revealAt, serverNow: () => api.serverNow(), onRevealed: () => setTimeout(() => room?.status === 'playing' && renderGame(), 0) });
        slot.dataset.card = cur.cardId;
        app.querySelector('#host-grito').textContent = gritoFor(card) || L('¡Corre y se va!', 'Here it comes!');
        app.querySelector('#host-title').textContent = card.name;
        app.querySelector('#host-trans').textContent = cardTrans(card);
      }
    }
    app.querySelector('#host-count').textContent = cur ? L(`${terms(room).card[0].toUpperCase() + terms(room).card.slice(1)} ${turn} de ${ids.length}`, `${terms(room).card[0].toUpperCase() + terms(room).card.slice(1)} ${turn} of ${ids.length}`) : L(`${ids.length} ${terms(room).cards} en total`, `${ids.length} ${terms(room).cards} in total`);
    const draw = app.querySelector('#draw');
    draw.disabled = drawing || !!revealing || left.length === 0;
    draw.innerHTML = left.length ? (revealing ? (api.serverNow() < cur.revealAt ? L('Volteando…', 'Flipping…') : L('Dando tiempo de marcar…', 'Giving time to mark…')) : `${ICON.next}<span>${terms(room).next}</span>`) : L(`Ya no quedan ${terms(room).cards}`, `No ${terms(room).cards} left`);
    app.querySelector('#end').hidden = left.length !== 0;
    if (isTV() && !draw.disabled && document.activeElement !== draw) draw.focus({ preventScroll: true });
    const hist = ids.filter(id => room.drawn?.[id] != null && id !== cur?.cardId).sort((a, b) => room.drawn[b] - room.drawn[a]);
    app.querySelector('#hist-n').textContent = hist.length;
    const he = app.querySelector('#history');
    if (he.dataset.n !== String(hist.length)) { he.dataset.n = hist.length; he.innerHTML = hist.map(id => cardFace(room.deck.cards[id], id, true)).join(''); }
    if (room.config.showTop5 !== false) renderRanking();
    if (truncaOn) renderTrunca(left);
    if (revealing) timer = setTimeout(renderGame, Math.max(50, cur.revealAt + MIN_MARK_MS - api.serverNow() + 30));
  }

  /** Todos los jugadores en orden, con barra de avance: lo que más emoción da. */
  function renderRanking() {
    const rows = ranking(rankingInput(room));
    app.querySelector('#rank-n').textContent = rows.length === 1 ? L('1 jugador', '1 player') : L(`${rows.length} jugadores`, `${rows.length} players`);
    const html = rows.map((e, i) => {
      const p = room.players[e.uid] || {}; const done = BOARD_SIZE - e.missing; const w = room.wins?.[e.uid] || 0;
      const tag = e.missing === 1 ? `<span class="hot">${L('¡A una!', 'One away!')}</span>` : e.missing === 2 ? `<span class="warm">${L('A dos', 'Two away')}</span>` : '';
      return `<li class="rank-row${e.missing <= 2 ? ' close' : ''}" data-uid="${esc(e.uid)}"><span class="pos mono">${i + 1}</span>${avatar(p)}
        <div class="rank-main"><div class="row between"><span class="name">${esc(p.name)}${w ? ` <span class="wins">${w}</span>` : ''}</span>${tag}</div>
          <div class="bar" role="img" aria-label="${done} ${L('de', 'of')} ${BOARD_SIZE}"><span style="width:${(done / BOARD_SIZE) * 100}%"></span></div></div>
        <span class="miss mono">${e.missing === 0 ? '✓' : e.missing}</span></li>`;
    }).join('');
    const el = app.querySelector('#ranking'); if (el.innerHTML !== html) el.innerHTML = html;
  }

  const leftCards = () => cardIds(room.deck).filter(id => room.drawn?.[id] == null);

  function renderTrunca(left) {
    if (nextCard && !left.includes(nextCard)) setNext(null);
    if (!nextCard && left.length) setNext(pickNext(left));
    const slot = app.querySelector('#next-card'); if (!slot) return;
    const card = nextCard && room.deck.cards[nextCard];
    if (slot.dataset.card !== (nextCard || '')) { slot.dataset.card = nextCard || ''; slot.innerHTML = card ? cardFace(card, nextCard, true) : `<div class="empty-slot">${L('Sin cartas', 'No cards')}</div>`; }
    app.querySelector('#next-name').textContent = card ? card.name : L(`Ya no quedan ${terms(room).cards}`, `No ${terms(room).cards} left`);
    const needs = card ? whoNeeds(room, nextCard) : [];
    const falta = n => n === 1 ? L('falta 1', '1 left') : L(`faltan ${n}`, `${n} left`);
    app.querySelector('#who-needs').innerHTML = !card ? '' : needs.length
      ? needs.map(n => `<div>${n.wins ? `<strong style="color:var(--secondary)">${L('¡Con esta gana', 'This one makes')} ${esc(n.name)}${L('!', ' win!')}</strong>` : `${L('Le sirve a', 'Helps')} <strong>${esc(n.name)}</strong> (${falta(n.missing)})`}</div>`).join('')
      : L('No le sirve a nadie.', "It doesn't help anyone.");
    app.querySelector('#reshuffle').disabled = left.length < 2;
    app.querySelector('#missing-list').innerHTML = allPlayers(room).map(p => {
      const miss = missingCards(room, p.uid);
      return `<div><strong>${esc(p.name)}</strong> (${miss.length}): ${miss.map(id => esc(room.deck.cards[id]?.name)).join(', ') || L('¡nada!', 'nothing!')}</div>`;
    }).join('');
  }

  async function onDraw() {
    if (drawing) return;
    const left = leftCards();
    if (!left.length) return;
    drawing = true; app.querySelector('#draw').disabled = true;
    const cardId = truncaOn && nextCard && left.includes(nextCard) ? nextCard : left[secureInt(left.length)];
    setNext(truncaOn ? pickNext(left.filter(id => id !== cardId)) : null);
    try { await api.drawCard(code, cardId, (room.turn || 0) + 1, api.serverNow() + (room.config.gritoMs ?? 3000)); }
    catch (e) { console.error(e); toast(e.message === 'turno-ocupado' ? L('Esa carta ya la sacó otra pantalla del anfitrión.', 'Another host screen already called that card.') : L('No se pudo sacar la carta. Revisa tu conexión.', "Couldn't call the card. Check your connection.")); }
    finally { drawing = false; if (room?.status === 'playing') renderGame(); }
  }

  async function processClaims() {
    if (room.status !== 'playing' || !room.claims) return;
    const claims = Object.entries(room.claims).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
    for (const [uid] of claims) {
      const key = `${room.round || 1}:${uid}:${room.turn}`;
      if (processing.has(key)) continue;
      processing.add(key);
      const verdict = evaluateClaim(room, uid);
      if (verdict === 'win') {
        // Espera un momento por si alguien más llenó con la misma carta (no gana solo el de mejor internet).
        if (!winTimer) winTimer = setTimeout(async () => { const ws = coWinners(room); await finish(ws[0], 'loteria', ws); }, CO_WIN_WINDOW_MS);
        continue;
      }
      if (verdict === 'blocked') { await api.dismissClaim(code, uid); continue; }
      await api.penalize(code, uid, (room.turn || 0) + FALSE_CLAIM_PENALTY);
      toast(L(`${room.players[uid]?.name || 'Alguien'} cantó ${terms(room).game.toLowerCase()} sin tenerlo completo.`, `${room.players[uid]?.name || 'Someone'} called ${terms(room).game.toLowerCase()} without having it.`));
    }
  }

  async function finish(winnerUid, reason, winners = winnerUid ? [winnerUid] : []) {
    const rows = ranking(rankingInput(room), winnerUid || undefined);
    // Los co-ganadores van primero en el podio.
    rows.sort((a, b) => (winners.includes(b.uid) ? 1 : 0) - (winners.includes(a.uid) ? 1 : 0));
    await api.writeResults(code, {
      winner: winnerUid || rows[0]?.uid || null, winners, reason,
      podium: rows.slice(0, 3).map(r => r.uid),
      order: rows.map(r => r.uid),
      missing: Object.fromEntries(rows.map(r => [r.uid, r.missing])),
    });
  }

  return () => { off(); cancelReveal(); clearTimeout(timer); clearTimeout(winTimer); wake(); window.removeEventListener('keydown', onKey); };
}
