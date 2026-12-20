// Carga un MOD (.zip con baraja.json + imágenes) y devuelve una baraja lista para la sala.
import { validateDeck } from '../logic/deck.js';
import { compressCard } from './images.js';

const JSZIP_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
function loadJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  return new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = JSZIP_URL;
    s.onload = () => res(window.JSZip); s.onerror = () => rej(new Error('No se pudo cargar el lector de .zip'));
    document.head.appendChild(s);
  });
}

export async function loadMod(file, onProgress = () => {}) {
  let JSZip, zip;
  try { JSZip = await loadJSZip(); }
  catch { return { ok: false, error: 'No se pudo cargar el lector de .zip (revisa tu internet).' }; }
  try { zip = await JSZip.loadAsync(file); }
  catch { return { ok: false, error: 'El archivo no es un .zip válido.' }; }
  const names = Object.keys(zip.files).filter(n => !zip.files[n].dir && !n.startsWith('__MACOSX'));
  const jsonPath = names.find(n => /(^|\/)baraja\.json$/i.test(n) && n.split('/').length <= 2);
  if (!jsonPath) return validateDeck(null);
  const prefix = jsonPath.slice(0, jsonPath.length - 'baraja.json'.length);
  let json;
  try { json = JSON.parse(await zip.file(jsonPath).async('string')); }
  catch { return { ok: false, error: 'baraja.json tiene un error de formato' }; }
  const files = new Set(names.filter(n => n.startsWith(prefix)).map(n => n.slice(prefix.length)));
  const r = validateDeck(json, files);
  if (!r.ok) return r;
  const cards = Object.values(r.deck.cards); let i = 0;
  for (const c of cards) {
    if (c.imgPath) {
      try { const blob = await zip.file(prefix + c.imgPath).async('blob'); c.img = await compressCard(blob); } catch { return { ok: false, error: `No se pudo leer la imagen ${c.imgPath}` }; }
      delete c.imgPath;
    }
    onProgress(++i, cards.length);
  }
  return r;
}
