// Carta boca abajo con grito → volteo sincronizado en revealAt (hora del servidor).
import { cardFace } from './common.js';
import { slamFlip } from './fx.js';

/** Pinta la revelación en slot. Llama onRevealed() al voltear. Devuelve cancelador. */
export function playReveal(slot, { card, cardId, revealAt, serverNow, onRevealed, thumb = false }) {
  slot.innerHTML = `<div class="flip"><div class="face back" aria-hidden="true">¿?</div><div class="face front" aria-hidden="true">${cardFace(card, cardId, thumb)}</div></div>`;
  const flip = slot.firstElementChild;
  const wait = Math.max(0, revealAt - serverNow());
  const go = () => { slamFlip(flip, slot); flip.classList.add('flipped'); flip.querySelector('.front').removeAttribute('aria-hidden'); slot.dataset.card = cardId; onRevealed?.(); };
  slot.removeAttribute('data-card');
  if (wait === 0) { flip.style.transition = 'none'; go(); return () => {}; }
  const t = setTimeout(go, wait);
  return () => clearTimeout(t);
}
