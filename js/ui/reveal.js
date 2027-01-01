// Carta boca abajo con grito → volteo sincronizado en revealAt (hora del servidor).
import { cardFace } from './common.js';
import { slamFlip, dropBall } from './fx.js';

// Bombo de bingo (gira mientras se anuncia la bola).
const CAGE = `<svg class="cage" viewBox="0 0 100 100" aria-hidden="true"><g class="cage-spin"><circle cx="50" cy="50" r="40" fill="none" stroke="currentColor" stroke-width="4"/>${[0, 30, 60, 90, 120, 150].map(a => `<line x1="50" y1="10" x2="50" y2="90" stroke="currentColor" stroke-width="2" opacity=".55" transform="rotate(${a} 50 50)"/>`).join('')}${[['#1E88E5', 38, 40], ['#E53935', 60, 35], ['#7CB342', 45, 62], ['#FB8C00', 63, 58], ['#8E24AA', 32, 56]].map(([c, x, y]) => `<circle cx="${x}" cy="${y}" r="7" fill="${c}"/>`).join('')}</g><circle cx="50" cy="50" r="5" fill="currentColor"/></svg>`;

/** Pinta la revelación en slot. Llama onRevealed() al voltear. Devuelve cancelador. */
export function playReveal(slot, { card, cardId, revealAt, serverNow, onRevealed, thumb = false }) {
  const ball = !!card?.ball; // Bingo: la bola cae del bombo en vez de voltear una carta
  slot.innerHTML = ball
    ? `<div class="flip ball-drop"><div class="face back" aria-hidden="true">${CAGE}</div><div class="face front" aria-hidden="true">${cardFace(card, cardId, thumb)}</div></div>`
    : `<div class="flip"><div class="face back" aria-hidden="true"></div><div class="face front" aria-hidden="true">${cardFace(card, cardId, thumb)}</div></div>`;
  const flip = slot.firstElementChild;
  const wait = Math.max(0, revealAt - serverNow());
  const go = () => { if (ball) { flip.classList.add('flipped'); dropBall(flip.querySelector('.front'), wait > 0); } else slamFlip(flip, slot); flip.classList.add('flipped'); flip.querySelector('.front').removeAttribute('aria-hidden'); slot.dataset.card = cardId; onRevealed?.(); };
  slot.removeAttribute('data-card');
  if (wait === 0) { flip.style.transition = 'none'; go(); return () => {}; }
  const t = setTimeout(go, wait);
  return () => clearTimeout(t);
}
