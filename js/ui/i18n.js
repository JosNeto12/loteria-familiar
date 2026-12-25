// Idioma por dispositivo (español / inglés). L('texto', 'text') elige según el idioma de ESTE teléfono.
const KEY = 'loteria-lang';
let lang = (() => {
  try { const s = localStorage.getItem(KEY); if (s === 'es' || s === 'en') return s; } catch { /* sin almacenamiento */ }
  const n = (globalThis.navigator?.language || 'es').toLowerCase();
  return n.startsWith('en') ? 'en' : 'es';
})();
export const getLang = () => lang;
export const L = (es, en) => (lang === 'en' && en != null ? en : es);
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'es';
  try { localStorage.setItem(KEY, lang); } catch { /* solo esta vez */ }
  if (globalThis.document) { document.documentElement.lang = lang; globalThis.dispatchEvent(new Event('langchange')); }
}
export const setLangForTest = l => { lang = l; };
export const langToggleHTML = () => `<button id="lang-toggle" class="icon-btn lang-btn" type="button" aria-label="${lang === 'en' ? 'Cambiar a español' : 'Switch to English'}">${lang === 'en' ? 'ES' : 'EN'}</button>`;
if (globalThis.document) {
  document.documentElement.lang = lang;
  document.addEventListener('click', e => { if (e.target.closest?.('#lang-toggle')) setLang(lang === 'en' ? 'es' : 'en'); });
}
/** Traducción de una carta: el nombre siempre en español; en inglés se agrega debajo. */
export const cardTrans = c => (lang === 'en' && c?.name_en ? c.name_en : '');
export const gritoFor = c => (lang === 'en' && c?.grito_en ? c.grito_en : c?.grito) || '';
