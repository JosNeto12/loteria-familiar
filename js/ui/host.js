import { esc, toast, ruleLabel, cardFace, avatar, cardIds, ICON } from './common.js';
import { hostLobbyHTML, bindHostLobby } from './lobby.js';
import { rankingInput, evaluateClaim, coWinners, whoNeeds, missingCards, allPlayers } from './state.js';
import { isFake, keepAwake } from './common.js';
import { secureInt, pickNext } from '../logic/rng.js';
import { ranking, FALSE_CLAIM_PENALTY } from '../logic/rules.js';
import { playReveal } from './reveal.js';
import { applyTheme, modeToggleHTML } from './theme.js';
import { hostMusicHTML, preserveMusic } from './music.js';
import { resultsHTML } from './results.js';

// Tiempo mínimo para marcar después del volteo, antes de poder sacar la siguiente carta.
const MIN_MARK_MS = isFake() && new URLSearchParams(location.search).has('fast') ? 0 : 5000; // 3 s de grito aparte + 2 s de pista + margen
const CO_WIN_WINDOW_MS = 1500;

export function renderHost(app, api, code) {
  let room, revealTurn = null, cancelReveal = () => {}, drawing = false, timer = null, winTimer = null;
  const processing = new Set();
  // Papá Trunca: la siguiente carta vive SOLO en este dispositivo (nunca en la base de datos).
  const NEXT_KEY = 'loteria-trunca-' + code;
  let nextCard = (() => { try { return sessionStorage.getItem(NEXT_KEY); } catch { return null; } })();
  const setNext = id => { nextCard = id; try { id ? sessionStorage.setItem(NEXT_KEY, id) : sessionStorage.removeItem(NEXT_KEY); } catch { /* sin almacenamiento */ } };
  const off = api.watchRoom(code, r => { room = r; render(); if (r) processClaims(); });
  const wake = keepAwake();

  function render() {
    clearTimeout(timer);
    if (!room) { app.className = ''; app.innerHTML = '<div class="panel stack"><h2>Sala cerrada</h2><a class="btn btn-blue" href="#/">Crear otra</a></div>'; return; }
    applyTheme(room.config?.theme);
    if (room.host !== api.uid) { app.innerHTML = '<div class="panel stack"><h2>Esta sala tiene otro anfitrión</h2><p>Si eres jugador, entra con la clave.</p><a class="btn btn-blue" href="#/join/' + esc(code) + '">Unirme</a></div>'; return; }
    if (room.status === 'lobby') { app.className = ''; preserveMusic(app, () => { app.innerHTML = hostLobbyHTML(room, code); }); bindHostLobby(app, api, code); return; }
    if (room.status === 'ended') {
      cancelReveal(); revealTurn = null; app.className = '';
      preserveMusic(app, () => { app.innerHTML = resultsHTML(room) + hostMusicHTML(room.config.music) + '<button id="new-room" class="btn btn-orange btn-big">Nueva sala</button>'; });
      // No se borra la sala: los jugadores siguen viendo el podio. Se limpia al crear la siguiente sala.
      app.querySelector('#new-room').addEventListener('click', () => { location.hash = '#/'; });
      return;
    }
    renderGame();
  }

  function renderGame() {
    app.className = 'wide';
    const ids = cardIds(room.deck); const turn = room.turn || 0; const cur = room.current;
    const left = ids.filter(id => room.drawn?.[id] == null);
    const revealing = cur && api.serverNow() < cur.revealAt + MIN_MARK_MS;
    if (!app.querySelector('#host-game')) {
      revealTurn = undefined;
      preserveMusic(app, () => { app.innerHTML = `<div id="host-game" class="stack">
        <header class="gamehead"><div class="titles"><span class="brand">Sala ${esc(code)}</span><span class="sub">Anfitrión · ${ruleLabel(room.config.rule)}</span></div><div class="head-right">${modeToggleHTML()}</div></header>
        <div class="host-grid">
          <section class="panel stack" aria-label="Carta en turno">
            <div class="big-card"><div id="now-card">${cur ? '' : '<div class="empty-slot">Toca “Sacar carta” para empezar</div>'}</div></div>
            <p id="host-grito" class="host-grito"></p>
            <p id="host-title" class="host-title"></p>
            <p id="host-count" class="hint" style="text-align:center"></p>
            <button id="draw" class="btn btn-blue btn-big">Cantar siguiente carta</button>
            <button id="end" class="btn btn-soft" hidden>Terminar partida</button>
          </section>
          <div class="stack">
            ${room.config.trunca ? `<section id="trunca-panel" class="panel stack" aria-label="Papá Trunca">
              <div class="row between"><h3>Papá Trunca</h3><span class="chip">Solo tú lo ves</span></div>
              <div class="row" style="align-items:flex-start;gap:12px"><div id="next-card" style="width:84px;flex:none"></div>
                <div class="stack" style="flex:1"><span class="eyebrow">Siguiente carta</span><p id="next-name" class="host-title" style="text-align:left;font-size:22px;line-height:28px"></p><div id="who-needs" class="hint"></div></div></div>
              <button id="reshuffle" class="btn btn-soft" type="button">Barajear la siguiente</button>
              <details><summary class="hint" style="cursor:pointer;min-height:44px;display:flex;align-items:center">Lo que le falta a cada jugador</summary><div id="missing-list" class="stack hint"></div></details>
            </section>` : ''}
            <section id="top5-panel" class="panel stack" aria-label="Primeros lugares" hidden><h3>Van ganando</h3><ol id="top5" class="top5"></ol></section>
            <section class="panel stack" aria-label="Cartas que ya salieron"><h3>Ya salieron (<span id="hist-n">0</span>)</h3><div id="history" class="history"></div></section>
            ${hostMusicHTML(room.config.music)}
          </div>
        </div></div>`; });
      app.querySelector('#draw').addEventListener('click', onDraw);
      app.querySelector('#reshuffle')?.addEventListener('click', () => { const left = leftCards(); setNext(pickNext(left, nextCard)); renderGame(); });
      app.querySelector('#end').addEventListener('click', () => finish(null, 'exhausted'));
    }
    if (revealTurn !== (cur?.turn ?? null)) {
      cancelReveal();
      revealTurn = cur?.turn ?? null;
      if (cur) {
        const slot = app.querySelector('#now-card');
        // El anfitrión ve la carta de inmediato (es quien canta) y el volteo para acompañar a los jugadores.
        cancelReveal = playReveal(slot, { card: room.deck.cards[cur.cardId], cardId: cur.cardId, revealAt: cur.revealAt, serverNow: () => api.serverNow(), onRevealed: () => setTimeout(() => room?.status === 'playing' && renderGame(), 0) });
        slot.dataset.card = cur.cardId;
        app.querySelector('#host-grito').textContent = room.deck.cards[cur.cardId].grito || '¡Corre y se va!';
        app.querySelector('#host-title').textContent = room.deck.cards[cur.cardId].name;
      }
    }
    app.querySelector('#host-count').textContent = cur ? `Carta ${turn} de ${ids.length}` : `${ids.length} cartas en la baraja`;
    const draw = app.querySelector('#draw');
    draw.disabled = drawing || !!revealing || left.length === 0;
    draw.innerHTML = left.length ? (revealing ? (api.serverNow() < cur.revealAt ? 'Volteando…' : 'Dando tiempo de marcar…') : `${ICON.next}<span>Cantar siguiente carta</span>`) : 'Ya no quedan cartas';
    app.querySelector('#end').hidden = left.length !== 0;
    const hist = ids.filter(id => room.drawn?.[id] != null && id !== cur?.cardId).sort((a, b) => room.drawn[b] - room.drawn[a]);
    app.querySelector('#hist-n').textContent = hist.length;
    const he = app.querySelector('#history');
    if (he.dataset.n !== String(hist.length)) { he.dataset.n = hist.length; he.innerHTML = hist.map(id => cardFace(room.deck.cards[id], id)).join(''); }
    const tp = app.querySelector('#top5-panel'); tp.hidden = !room.config.showTop5;
    if (room.config.showTop5) {
      const top = ranking(rankingInput(room)).slice(0, 5);
      app.querySelector('#top5').innerHTML = top.map((e, i) => `<li>${i + 1}. ${avatar(room.players[e.uid])}<span>${esc(room.players[e.uid]?.name)}</span><span class="hint">· ${e.missing === 1 ? 'falta 1' : `faltan ${e.missing}`}</span></li>`).join('');
    }
    if (room.config.trunca) renderTrunca(left);
    if (revealing) timer = setTimeout(renderGame, Math.max(50, cur.revealAt + MIN_MARK_MS - api.serverNow() + 30));
  }

  const leftCards = () => cardIds(room.deck).filter(id => room.drawn?.[id] == null);

  function renderTrunca(left) {
    if (nextCard && !left.includes(nextCard)) setNext(null);
    if (!nextCard && left.length) setNext(pickNext(left));
    const slot = app.querySelector('#next-card'); if (!slot) return;
    const card = nextCard && room.deck.cards[nextCard];
    if (slot.dataset.card !== (nextCard || '')) { slot.dataset.card = nextCard || ''; slot.innerHTML = card ? cardFace(card, nextCard) : '<div class="empty-slot">Sin cartas</div>'; }
    app.querySelector('#next-name').textContent = card ? card.name : 'Ya no quedan cartas';
    const needs = card ? whoNeeds(room, nextCard) : [];
    app.querySelector('#who-needs').innerHTML = !card ? '' : needs.length
      ? needs.map(n => `<div>${n.wins ? '<strong style="color:var(--secondary)">¡Con esta gana ' + esc(n.name) + '!</strong>' : `Le sirve a <strong>${esc(n.name)}</strong> (le ${n.missing === 1 ? 'falta 1' : `faltan ${n.missing}`})`}</div>`).join('')
      : 'No le sirve a nadie.';
    app.querySelector('#reshuffle').disabled = left.length < 2;
    app.querySelector('#missing-list').innerHTML = allPlayers(room).map(p => {
      const miss = missingCards(room, p.uid);
      return `<div><strong>${esc(p.name)}</strong> (${miss.length}): ${miss.map(id => esc(room.deck.cards[id]?.name)).join(', ') || '¡nada!'}</div>`;
    }).join('');
  }

  async function onDraw() {
    if (drawing) return;
    const left = leftCards();
    if (!left.length) return;
    drawing = true; app.querySelector('#draw').disabled = true;
    const cardId = room.config.trunca && nextCard && left.includes(nextCard) ? nextCard : left[secureInt(left.length)];
    if (room.config.trunca) setNext(pickNext(left.filter(id => id !== cardId)));
    try { await api.drawCard(code, cardId, (room.turn || 0) + 1, api.serverNow() + (room.config.gritoMs ?? 3000)); }
    catch (e) { console.error(e); toast(e.message === 'turno-ocupado' ? 'Esa carta ya la sacó otra pantalla del anfitrión.' : 'No se pudo sacar la carta. Revisa tu conexión.'); }
    finally { drawing = false; if (room?.status === 'playing') renderGame(); }
  }

  async function processClaims() {
    if (room.status !== 'playing' || !room.claims) return;
    const claims = Object.entries(room.claims).sort((a, b) => (a[1].at || 0) - (b[1].at || 0));
    for (const [uid] of claims) {
      const key = uid + ':' + room.turn;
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
      toast(`${room.players[uid]?.name || 'Alguien'} cantó lotería sin tener el tablero lleno.`);
    }
  }

  async function finish(winnerUid, reason, winners = winnerUid ? [winnerUid] : []) {
    const rows = ranking(rankingInput(room), winnerUid || undefined);
    // Los co-ganadores van primero en el podio.
    rows.sort((a, b) => (winners.includes(b.uid) ? 1 : 0) - (winners.includes(a.uid) ? 1 : 0));
    await api.writeResults(code, {
      winner: winnerUid || rows[0]?.uid || null, winners, reason,
      podium: rows.slice(0, 3).map(r => r.uid),
      missing: Object.fromEntries(rows.map(r => [r.uid, r.missing])),
    });
  }

  return () => { off(); cancelReveal(); clearTimeout(timer); clearTimeout(winTimer); wake(); };
}
