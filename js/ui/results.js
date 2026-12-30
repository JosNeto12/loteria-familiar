import { esc, avatar } from './common.js';
import { L } from './i18n.js';

export function resultsHTML(room) {
  const r = room.results || {}; const players = room.players || {};
  const podium = (r.podium || []).slice(0, 3);
  const exhausted = r.reason === 'exhausted';
  const bingo = room.config?.game === 'bingo';
  const title = exhausted ? (bingo ? L('Se acabaron las bolas', 'Out of balls') : L('Se acabaron las cartas', 'Out of cards')) : (bingo ? '¡BINGO!' : '¡LOTERÍA!');
  const winners = !exhausted ? (r.winners?.length ? r.winners : r.winner ? [r.winner] : []) : [];
  const winner = winners.length && players[winners[0]];
  const falta = n => n === 1 ? L('Le faltó 1', 'Missed 1') : L(`Le faltaron ${n}`, `Missed ${n}`);
  const names = winners.map(u => `<strong>${esc(players[u]?.name || '¿?')}</strong>`).join(L(' y ', ' and '));
  return `
    <section class="panel stack" aria-label="${L('Resultados', 'Results')}" style="text-align:center">
      <span class="eyebrow">${L('Fin de la partida', 'Game over')}${room.round > 1 ? ` · ${L('Partida', 'Game')} ${room.round}` : ''}</span><h1>${title}</h1>
      ${winner ? `<p class="hint">${winners.length > 1 ? L('Empate: ganaron ', 'Tie: winners are ') + names : `${L('Ganó', 'Winner:')} ${names}`}</p>` : `<p class="hint">${L('Ganó quien tenía menos casillas por llenar.', 'Whoever had the fewest squares left wins.')}</p>`}
      <div id="podium">${podium.map((uid, i) => {
        const p = players[uid] || { name: '¿?' }; const miss = r.missing?.[uid] ?? 0;
        return `<div class="place" data-place="${i + 1}">${avatar(p, i === 0 ? 'avatar-lg' : '')}<span class="name">${esc(p.name)}</span>
          <span class="hint">${winners.includes(uid) ? (bingo ? L('¡Cantó bingo!', 'Called bingo!') : L('¡Llenó su tablero!', 'Filled the board!')) : falta(miss)}</span><div class="step">${i + 1}.º</div></div>`;
      }).join('')}</div>
      ${restHTML(r, players, falta)}
    </section>`;
}

/** Clasificación del 4.º lugar en adelante, bajo el podio. */
function restHTML(r, players, falta) {
  const order = (r.order?.length ? r.order : Object.keys(r.missing || {}).sort((a, b) => (r.missing[a] ?? 99) - (r.missing[b] ?? 99)))
    .filter(u => players[u] && !(r.podium || []).slice(0, 3).includes(u));
  if (!order.length) return '';
  return `<div id="full-ranking" class="stack" style="gap:0;text-align:left"><h3 style="margin:8px 0 4px">${L('Clasificación', 'Standings')}</h3>
    ${order.map((u, i) => `<div class="rank-row"><span class="mono pos">${i + 4}.º</span>${avatar(players[u])}<span class="name">${esc(players[u].name)}</span><span class="hint">${falta(r.missing?.[u] ?? 0)}</span></div>`).join('')}</div>`;
}
