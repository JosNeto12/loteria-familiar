import { toastIn } from './fx.js';
import { joinLink } from './tv.js';
// Utilidades de interfaz: escape, toasts, carta, avatar, íconos.
import { L, cardTrans } from './i18n.js';
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const PALETTE = ['#F97316', '#2563EB', '#DB2777', '#15803D', '#A16207', '#7C3AED', '#0E7490', '#B91C1C'];
export const colorFor = n => PALETTE[(Number(n) || 0) % PALETTE.length];
/** Solo se aceptan imágenes en data:image (nunca URLs externas ni javascript:). */
export const safeImg = s => typeof s === 'string' && /^data:image\/(webp|png|jpeg|gif);base64,[A-Za-z0-9+/=]+$/.test(s) ? s : null;

/** Imagen de una carta: la subida (data:) o el dibujo incluido en el juego (cards/NN.webp). thumb = versión chica. */
const ART = /^cards\/(\d{2})\.webp$/;
export function cardImg(card, thumb = false) {
  const up = safeImg(card?.img); if (up) return up;
  const m = ART.exec(card?.art || ''); if (!m) return null;
  return thumb ? `cards/t/${m[1]}.webp` : card.art;
}

let toastTimer;
export function toast(msg, ms = 2600) {
  const t = document.getElementById('toast');
  const wasHidden = t.hidden; t.textContent = msg; t.hidden = false; if (wasHidden) toastIn(t);
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, ms);
}

/** Palabras que cambian entre lotería y bingo. */
export const terms = room => room?.config?.game === 'bingo'
  ? { claim: L('¡Bingo!', 'Bingo!'), call: L('¡Cantar Bingo!', 'Call Bingo!'), card: L('bola', 'ball'), cards: L('bolas', 'balls'), board: L('cartón', 'card'), next: L('Sacar siguiente bola', 'Draw next ball'), game: 'Bingo' }
  : { claim: L('¡Lotería!', 'Lotería!'), call: L('¡Cantar Lotería!', 'Call Lotería!'), card: L('carta', 'card'), cards: L('cartas', 'cards'), board: L('tablero', 'board'), next: L('Cantar siguiente carta', 'Call next card'), game: 'Lotería' };

/** Bola de bingo: letra arriba, número grande. */
export const ballFace = (card, id) => `<div class="ball b-${esc(card.name[0])}" role="img" aria-label="${esc(card.name)}" data-card-face="${esc(id)}"><span class="bl">${esc(card.name[0])}</span><span class="bn">${esc(card.n)}</span></div>`;

export function cardFace(card, id, thumb = false) {
  if (!card) return '';
  if (card.ball) return ballFace(card, id);
  const img = cardImg(card, thumb);
  const art = img ? `<img src="${img}" alt="" loading="lazy" decoding="async">` : `<span class="glyph" aria-hidden="true">${esc(initial(card.name.replace(/^(El|La|Los|Las)\s+/i, '')))}</span>`;
  const tr = cardTrans(card);
  return `<div class="lcard${img ? ' has-img' : ''}" role="img" aria-label="${esc(card.name)}${tr ? ' (' + esc(tr) + ')' : ''}, ${L('número', 'number')} ${esc(card.n)}" data-card-face="${esc(id)}">
    <span class="num">${esc(card.n)}</span><div class="art" style="background:${img ? '#fff' : colorFor(Number(card.n) || 0)}">${art}</div><span class="cname">${esc(card.name)}</span>${tr ? `<span class="ctrans">${esc(tr)}</span>` : ''}</div>`;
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
  share: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 13.5l6.8 4M15.4 6.5l-6.8 4"/></svg>',
  refresh: '<svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8 8 0 1 0-2.3 5.7"/><path d="M20 4v7h-7"/></svg>',
  cards: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="6" width="11" height="15" rx="2" transform="rotate(-8 8 13)"/><rect x="10" y="3" width="11" height="15" rx="2"/></svg>',
  shuffle: '<svg aria-hidden="true" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5M4 20L21 3M21 16v5h-5M15 15l6 6M4 4l5 5"/></svg>',
  copy: '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15V5a2 2 0 0 1 2-2h10"/></svg>',
};

export const ruleLabel = r => r === 'familiar' ? L('Reglas familiares', 'Family rules') : L('Reglas de cantina', 'Cantina rules');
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

/** Bloque para invitar: compartir (nativo), WhatsApp, copiar y el link a la vista. */
export function inviteHTML(code, title) {
  const link = joinLink(code);
  const msg = L(`¡Ven a jugar lotería! Sala ${code}: ${link}`, `Come play lotería! Room ${code}: ${link}`);
  return `<section class="panel stack invite" aria-label="${esc(title)}"><span class="eyebrow">${esc(title)}</span>
    <div class="invite-actions">
      <button id="share-link" class="btn btn-blue btn-small" type="button" data-link="${esc(link)}" data-msg="${esc(msg)}">${ICON.share}${L('Compartir link', 'Share link')}</button>
      <a id="whatsapp-link" class="btn btn-soft btn-small" href="https://wa.me/?text=${encodeURIComponent(msg)}" target="_blank" rel="noopener">WhatsApp</a>
      <button id="copy-link" class="btn btn-soft btn-small" type="button" data-link="${esc(link)}">${ICON.copy}${L('Copiar', 'Copy')}</button>
    </div>
    <label class="field"><span class="hint">${L('O copia el link a mano:', 'Or copy the link by hand:')}</span><input id="invite-link" class="input" readonly value="${esc(link)}"></label></section>`;
}
export function bindInvite(root) {
  root.querySelector('#share-link')?.addEventListener('click', async e => {
    const { link, msg } = e.currentTarget.dataset;
    if (navigator.share) { try { await navigator.share({ title: 'Lotería', text: msg, url: link }); return; } catch (err) { if (err?.name === 'AbortError') return; } }
    copyText(root, link);
  });
  root.querySelector('#copy-link')?.addEventListener('click', e => copyText(root, e.currentTarget.dataset.link));
  root.querySelector('#invite-link')?.addEventListener('focus', e => e.target.select());
}
async function copyText(root, text) {
  try { await navigator.clipboard.writeText(text); toast(L('Link copiado', 'Link copied')); }
  catch { const i = root.querySelector('#invite-link'); i?.focus(); i?.select(); toast(L('Mantén presionado el link para copiarlo', 'Long-press the link to copy it')); }
}
