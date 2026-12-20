import { secureInt } from './rng.js';
const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
export function makeRoomCode() {
  let s = ''; for (let i = 0; i < 5; i++) s += ALPHA[secureInt(ALPHA.length)]; return s;
}
