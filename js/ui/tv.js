// Modo TV: si la página se abre en una Smart TV, ese aparato solo puede ser anfitrión.
// La detección usa el user agent de los navegadores de TV conocidos. Se puede forzar con ?tv=1 o ?tv=0 (queda guardado).
import qrcode from '../vendor/qrcode.js';

const TV_UA = /smart-?tv|tizen|web0s|webos|netcast|hbbtv|googletv|google tv|android tv|crkey|bravia|aft[a-z]{1,3}\b|roku|vidaa|hisense|philipstv|nettv|viera|aquos|appletv|tvos|\btv\b|large screen/i;

/** ¿Es una TV? `ua` user agent, `search` query string, `store` almacenamiento (get/set). */
export function detectTV(ua = '', search = '', store = null) {
  const q = new URLSearchParams(search).get('tv');
  if (q === '1' || q === '0') { try { store?.setItem('loteria-tv', q); } catch { /* sin almacenamiento */ } return q === '1'; }
  let saved = null; try { saved = store?.getItem('loteria-tv'); } catch { /* sin almacenamiento */ }
  if (saved === '1' || saved === '0') return saved === '1';
  return TV_UA.test(ua);
}

let cached;
export function isTV() {
  if (cached === undefined) cached = typeof navigator !== 'undefined' && detectTV(navigator.userAgent, location.search, globalThis.localStorage);
  return cached;
}

/** QR en SVG (sin servicios externos). */
export function qrSVG(text, label = '') {
  const qr = qrcode(0, 'M'); qr.addData(text); qr.make();
  const n = qr.getModuleCount(), q = 4, size = n + q * 2; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (qr.isDark(r, c)) d += `M${c + q} ${r + q}h1v1h-1z`;
  return `<svg class="qr" viewBox="0 0 ${size} ${size}" role="img" aria-label="${label}" shape-rendering="crispEdges"><rect width="${size}" height="${size}" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}

/** Link para unirse, sin el parámetro tv (para que los teléfonos no se vuelvan TV). */
export function joinLink(code) {
  const sp = new URLSearchParams(location.search); sp.delete('tv');
  const s = sp.toString();
  return `${location.origin}${location.pathname}${s ? '?' + s : ''}#/join/${code}`;
}

/** Teclas del control remoto que cuentan como "OK". */
export const isOkKey = e => e.key === 'Enter' || e.key === ' ' || e.key === 'Select' || e.key === 'Accept' || e.key === 'MediaPlayPause' || e.keyCode === 13 || e.keyCode === 23 || e.keyCode === 179;
