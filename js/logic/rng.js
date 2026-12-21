// Azar seguro (crypto) y PRNG con semilla para tableros deterministas.
const cryptoObj = globalThis.crypto;

/** Entero uniforme en [0, maxExclusive) sin sesgo de módulo. */
export function secureInt(maxExclusive) {
  if (!Number.isInteger(maxExclusive) || maxExclusive <= 0) throw new Error('maxExclusive inválido');
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive;
  const buf = new Uint32Array(1);
  for (;;) {
    cryptoObj.getRandomValues(buf);
    if (buf[0] < limit) return buf[0] % maxExclusive;
  }
}

/** Copia barajada con Fisher–Yates y azar seguro. */
export function secureShuffle(arr) {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = secureInt(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Semilla aleatoria de 32 bits. */
export function secureSeed() {
  const b = new Uint32Array(1); cryptoObj.getRandomValues(b); return b[0];
}

export function mulberry32(seed) {
  let s = seed >>> 0;
  return function () {
    s = (s + 0x6D2B79F5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Siguiente carta al azar entre las que quedan; evita repetir `exclude` si hay otra opción (para "Barajear"). */
export function pickNext(left, exclude) {
  if (!left.length) return null;
  const pool = left.length > 1 ? left.filter(c => c !== exclude) : left;
  return pool[secureInt(pool.length)];
}
