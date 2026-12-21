// Utilidades de interfaz: escape, toasts, carta, avatar, íconos.
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PALETTE = ['#F97316', '#2563EB', '#DB2777', '#15803D', '#A16207', '#7C3AED', '#0E7490', '#B91C1C'];
export const colorFor = n => PALETTE[(Number(n) || 0) % PALETTE.length];
/** Solo se aceptan imágenes en data:image (nunca URLs externas ni javascript:). */
export const safeImg = s => typeof s === 'string' && /^data:image\/(webp|png|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : null;

let toastTimer;
export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

export function cardFace(card, id) {
  if (!card) return '';
  const img = safeImg(card.img);
  const art = img ? `<img src="${img}" alt="">` : `<span class="glyph" aria-hidden="true">${esc(initial(card.name.replace(/^(El|La|Los|Las)\s+/i, '')))}</span>`;
  return `<div class="lcard${img ? ' has-img' : ''}" role="img" aria-label="${esc(card.name)}, número ${esc(card.n)}" data-card-face="${esc(id)}">
    <span class="num">${esc(card.n)}</span><div class="art" style="background:${img ? '#fff' : colorFor(Number(card.n) || 0)}">${art}</div><span class="cname">${esc(card.name)}</span></div>`;
}

/** Primera letra visible (respeta emojis y acentos). */
export const initial = name => (Array.from(String(name || '').trim())[0] || '?').toLocaleUpperCase('es');

export function avatar(p, cls = '') {
  const img = safeImg(p?.photo);
  if (img) return `<img class="avatar ${cls}" src="${img}" alt="">`;
  const name = p?.name || '?';
  return `<span class="avatar ${cls}" aria-hidden="true" style="background:${colorFor(name.codePointAt(0))}">${esc(initial(name))}</span>`;
}

export const ICON = {
  check: '<svg aria-hidden="true" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>',
  back: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>',
  campaign: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10v4a1 1 0 0 0 1 1h3l5 4V5L7 9H4a1 1 0 0 0-1 1z"/><path d="M16 9a3 3 0 0 1 0 6M19 6.5a7 7 0 0 1 0 11"/></svg>',
  next: '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="currentColor"><path d="M6 5.5v13l9.5-6.5L6 5.5z"/><rect x="16.5" y="5.5" width="2.5" height="13" rx="1"/></svg>',
  bell: '<svg aria-hidden="true" width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>',
  lock: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg>',
  copy: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
};

export const ruleLabel = r => r === 'familiar' ? 'Reglas familiares' : 'Reglas de cantina';
export const cardIds = deck => Object.keys(deck?.cards || {}).sort((a, b) => deck.cards[a].n - deck.cards[b].n);
export const isFake = () => new URLSearchParams(location.search).has('fake');

/** Mantiene la pantalla encendida durante la partida (si el navegador lo permite). Devuelve cómo soltarlo. */
export function keepAwake() {
  let lock = null, on = true;
  const req = async () => { try { if (on && document.visibilityState === 'visible' && navigator.wakeLock) lock = await navigator.wakeLock.request('screen'); } catch { /* sin permiso o sin soporte */ } };
  const vis = () => { if (document.visibilityState === 'visible') req(); };
  document.addEventListener('visibilitychange', vis); req();
  return () => { on = false; document.removeEventListener('visibilitychange', vis); lock?.release?.().catch(() => {}); };
}
