// API de sala sobre un adaptador Db (FirebaseDb o FakeDb). Ver docs del plan, "Modelo de datos".
export const bkey = n => 'b' + n;
const norm = s => s.trim().toLocaleLowerCase('es');

export class RoomApi {
  constructor(db) { this.db = db; }
  get uid() { return this.db.uid; }
  signIn() { return this.db.signIn(); }
  serverNow() { return this.db.serverNow(); }
  r(code, sub = '') { return `rooms/${code}${sub ? '/' + sub : ''}`; }
  getRoom(code) { return this.db.get(this.r(code)); }
  watchRoom(code, cb) { return this.db.onValue(this.r(code), cb); }

  async createRoom(code, { config, deck }) {
    const createdAt = this.db.serverTimestamp();
    // Sala e índice en una sola escritura: nunca queda una sala sin índice (que no se podría limpiar).
    await this.db.update('', { [`rooms/${code}`]: { host: this.uid, createdAt, status: 'lobby', config, deck, turn: 0 }, [`roomIndex/${code}`]: createdAt });
  }
  /** Borra salas abandonadas (más de 24 h). Devuelve cuántas borró. */
  async cleanupStale(limit = 10) {
    const codes = await this.db.staleRooms(this.db.serverNow() - 86400000, limit);
    let n = 0;
    for (const c of codes) { try { await this.closeRoom(c); n++; } catch { /* otra sesión ya la borró */ } }
    return n;
  }
  async kickPlayer(code, uid) {
    const claims = (await this.db.get(this.r(code, 'boardClaims'))) || {};
    const ops = { [`players/${uid}`]: null };
    for (const [k, v] of Object.entries(claims)) if (v === uid) ops[`boardClaims/${k}`] = null;
    await this.db.update(this.r(code), ops);
  }
  async joinRoom(code, { name, photo }) {
    const room = await this.getRoom(code);
    if (!room) throw new Error('sala-no-existe');
    const clean = name.trim().slice(0, 20);
    if (!clean) throw new Error('nombre-vacio');
    const players = room.players || {};
    if (Object.entries(players).some(([uid, p]) => uid !== this.uid && norm(p.name) === norm(clean))) throw new Error('nombre-repetido');
    const prev = players[this.uid] || {};
    await this.db.set(this.r(code, `players/${this.uid}`), {
      ...prev, name: clean, ...(photo ? { photo } : {}), ready: prev.ready || false,
      joinedAt: prev.joinedAt || this.db.serverTimestamp(),
    });
  }
  async claimBoard(code, n) {
    // Si ya es mío, no reescribo (las reglas solo permiten crear el reclamo).
    const { committed, value } = await this.db.transaction(this.r(code, `boardClaims/${bkey(n)}`), cur => cur == null ? this.uid : undefined);
    const ok = committed || value === this.uid;
    if (ok) {
      const p = await this.db.get(this.r(code, `players/${this.uid}/boards`)) || [];
      if (!p.includes(n)) await this.db.set(this.r(code, `players/${this.uid}/boards`), [...p, n].sort((a, b) => a - b));
    }
    return ok;
  }
  async releaseBoard(code, n) {
    const p = await this.db.get(this.r(code, `players/${this.uid}/boards`)) || [];
    await this.db.set(this.r(code, `players/${this.uid}/boards`), p.filter(x => x !== n));
    await this.db.set(this.r(code, `boardClaims/${bkey(n)}`), null);
  }
  setReady(code, ready) { return this.db.set(this.r(code, `players/${this.uid}/ready`), !!ready); }
  startGame(code) { return this.db.update(this.r(code), { status: 'playing' }); }
  async drawCard(code, cardId, turn, revealAt) {
    // Reserva el turno con una transacción: si otra pestaña del anfitrión ya lo sacó, no se duplica.
    const { committed } = await this.db.transaction(this.r(code, 'turn'), cur => (cur || 0) === turn - 1 ? turn : undefined);
    if (!committed) throw new Error('turno-ocupado');
    await this.db.update(this.r(code), { [`drawn/${cardId}`]: turn, current: { cardId, turn, revealAt } });
  }
  async mark(code, n, cardId) {
    await this.db.set(this.r(code, `marks/${this.uid}/${bkey(n)}/${cardId}`), true);
    await this.db.set(this.r(code, `players/${this.uid}/lastMarkAt`), this.db.serverTimestamp());
  }
  claimLoteria(code) { return this.db.set(this.r(code, `claims/${this.uid}`), { at: this.db.serverTimestamp() }); }
  async penalize(code, uid, untilTurn) {
    await this.db.set(this.r(code, `penalties/${uid}`), untilTurn);
    await this.db.set(this.r(code, `claims/${uid}`), null);
  }
  dismissClaim(code, uid) { return this.db.set(this.r(code, `claims/${uid}`), null); }
  /** Globos: el jugador en turno manda su jugada (botella o reventar); el anfitrión la valida y la aplica. */
  globosAction(code, action) { return this.db.set(this.r(code, `claims/${this.uid}`), { ...action, at: this.db.serverTimestamp() }); }
  setGlobosState(code, state) { return this.db.set(this.r(code, 'current'), state); }
  writeResults(code, results) { return this.db.update(this.r(code), { results, status: 'ended' }); }
  /** "Jugar de nuevo": limpia la partida, conserva jugadores y tableros, suma la victoria. */
  async playAgain(code) {
    const room = await this.getRoom(code); if (!room) return;
    const winners = room.results && room.results.reason !== 'exhausted' ? (room.results.winners?.length ? room.results.winners : [room.results.winner].filter(Boolean)) : [];
    const ops = { status: 'lobby', turn: 0, round: (room.round || 1) + 1, drawn: null, current: null, marks: null, claims: null, results: null, penalties: null };
    for (const uid of winners) ops[`wins/${uid}`] = (room.wins?.[uid] || 0) + 1;
    for (const uid of Object.keys(room.players || {})) ops[`players/${uid}/ready`] = false;
    await this.db.update(this.r(code), ops);
  }
  /** "Seguir en la sala" con otro juego (o el mismo): primero vuelve a la sala de espera y luego cambia el juego. */
  async continueRoom(code, { config, deck, switching }) {
    await this.playAgain(code);
    const room = await this.getRoom(code); if (!room) return;
    const ops = { config, deck };
    if (switching) for (const k of Object.keys(room.boardClaims || {})) ops[`boardClaims/${k}`] = null; // colores ≠ tableros
    await this.db.update(this.r(code), ops);
  }
  async closeRoom(code) { await this.db.set(this.r(code), null); await this.db.set(`roomIndex/${code}`, null); }
}
