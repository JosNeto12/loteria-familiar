// Temas por ocasión (los elige el anfitrión para toda la sala) y modo claro/oscuro (lo elige cada quien en su dispositivo).
export const THEMES = {
  casual: 'Casual',
  navidad: 'Navideño',
  finanio: 'Fin de año',
  cumple: 'Cumpleaños',
};
import { L } from './i18n.js';
export const themeLabel = k => ({ casual: L('Casual', 'Casual'), navidad: L('Navideño', 'Christmas'), finanio: L('Fin de año', "New Year's Eve"), cumple: L('Cumpleaños', 'Birthday') }[k] || k);
const MODE_KEY = 'loteria-mode';
const mq = typeof matchMedia === 'function' ? matchMedia('(prefers-color-scheme: dark)') : null;

export function getModePref() { try { return localStorage.getItem(MODE_KEY) || 'auto'; } catch { return 'auto'; } }
function resolved() { const p = getModePref(); return p === 'auto' ? (mq?.matches ? 'dark' : 'light') : p; }

export function applyTheme(theme) {
  const t = THEMES[theme] ? theme : 'casual';
  document.documentElement.dataset.theme = t;
  applyMode();
}
export function applyMode() {
  const m = resolved();
  document.documentElement.dataset.mode = m;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#FFF7ED';
  document.querySelectorAll('#mode-toggle').forEach(b => {
    b.setAttribute('aria-pressed', String(m === 'dark'));
    b.setAttribute('aria-label', m === 'dark' ? L('Cambiar a modo claro', 'Switch to light mode') : L('Cambiar a modo oscuro', 'Switch to dark mode'));
    b.innerHTML = m === 'dark' ? SUN : MOON;
  });
}
export function toggleMode() {
  const next = resolved() === 'dark' ? 'light' : 'dark';
  try { localStorage.setItem(MODE_KEY, next); } catch { /* sin almacenamiento: solo esta vez */ }
  applyMode();
}
mq?.addEventListener?.('change', () => { if (getModePref() === 'auto') applyMode(); });

const MOON = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const SUN = '<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>';
export const modeToggleHTML = () => `<button id="mode-toggle" class="icon-btn" type="button">${resolved() === 'dark' ? SUN : MOON}</button>`;

/** Delegación global: el botón de modo funciona en cualquier pantalla. */
document.addEventListener('click', e => { if (e.target.closest?.('#mode-toggle')) toggleMode(); });
