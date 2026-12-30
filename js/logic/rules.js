// Reglas puras del juego.
export const FALSE_CLAIM_PENALTY = 3;

export function canMark({ rule, drawnTurn, currentTurn, now, revealAt }) {
  if (drawnTurn == null) return { ok: false, reason: 'no-salio' };
  if (drawnTurn === currentTurn) {
    if (now < revealAt) return { ok: false, reason: 'no-revelada' };
    return { ok: true };
  }
  if (rule === 'familiar') {
    if (currentTurn === drawnTurn + 1) return { ok: false, reason: 'bloqueada' };
    return { ok: true };
  }
  return { ok: false, reason: 'tarde' };
}

export function missing(board, marked) {
  let n = 0; for (const c of board) if (!marked.has(c)) n++; return n;
}
export function isComplete(board, marked) { return missing(board, marked) === 0; }

export function canClaim({ blockedUntilTurn, currentTurn }) {
  return currentTurn > (blockedUntilTurn ?? 0);
}

export function ranking(players, winnerUid) {
  const rows = players.map(p => ({
    uid: p.uid,
    missing: p.missing ?? Math.min(...p.boards.map((b, i) => missing(b, p.marked[i] ?? new Set()))),
    lastMarkAt: p.lastMarkAt ?? Infinity,
  }));
  rows.sort((a, b) => {
    if (a.uid === winnerUid) return -1;
    if (b.uid === winnerUid) return 1;
    return a.missing - b.missing || a.lastMarkAt - b.lastMarkAt;
  });
  return rows.map(({ uid, missing }) => ({ uid, missing }));
}
