import { esc, avatar } from './common.js';

export function resultsHTML(room) {
  const r = room.results || {}; const players = room.players || {};
  const podium = (r.podium || []).slice(0, 3);
  const title = r.reason === 'exhausted' ? 'Se acabaron las cartas' : '¡LOTERÍA!';
  const exhausted = r.reason === 'exhausted';
  const winners = !exhausted ? (r.winners?.length ? r.winners : r.winner ? [r.winner] : []) : [];
  const winner = winners.length && players[winners[0]];
  const falta = n => n === 1 ? 'Le faltó 1' : `Le faltaron ${n}`;
  return `
    <section class="panel stack" aria-label="Resultados" style="text-align:center">
      <span class="eyebrow">Fin de la partida</span><h1>${title}</h1>
      ${winner ? `<p class="hint">${winners.length > 1 ? 'Empate: ganaron ' + winners.map(u => `<strong>${esc(players[u]?.name || '¿?')}</strong>`).join(' y ') : `Ganó <strong>${esc(winner.name)}</strong>`}</p>` : '<p class="hint">Ganó quien tenía menos cartas por llenar.</p>'}
      <div id="podium">${podium.map((uid, i) => {
        const p = players[uid] || { name: '¿?' }; const miss = r.missing?.[uid] ?? 0;
        return `<div class="place" data-place="${i + 1}">${avatar(p, i === 0 ? 'avatar-lg' : '')}<span class="name">${esc(p.name)}</span>
          <span class="hint">${winners.includes(uid) ? '¡Llenó su tablero!' : falta(miss)}</span><div class="step">${i + 1}.º</div></div>`;
      }).join('')}</div>
    </section>`;
}
