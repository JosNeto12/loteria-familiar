// Arma baraja.json y la lista de archivos de un MOD a partir de lo que se llenó en el Creador.
import { MIN_CARDS } from './deck.js';
const EXT = { webp: 'webp', jpeg: 'jpg', jpg: 'jpg', png: 'png', gif: 'gif' };
const pad = n => String(n).padStart(2, '0');

/** meta: {name, author}; cards: [{name, grito, img?: dataURL}] → {json, files: {ruta: base64}} */
export function buildMod(meta, cards) {
  const files = {};
  const cartas = cards.map((c, i) => {
    const n = i + 1, out = { n, nombre: String(c.name ?? '').trim().slice(0, 40), grito: String(c.grito ?? '').trim().slice(0, 140) };
    const en = String(c.name_en ?? '').trim().slice(0, 40); if (en) out.nombre_en = en;
    const m = /^data:image\/([a-z]+);base64,(.+)$/.exec(c.img || '');
    if (m && EXT[m[1]]) { out.img = `cartas/${pad(n)}.${EXT[m[1]]}`; files[out.img] = m[2]; }
    return out;
  });
  return { json: { nombre: String(meta.name ?? '').trim().slice(0, 60), autor: String(meta.author ?? '').trim().slice(0, 60), cartas }, files };
}

export function modProblems(meta, cards) {
  if (!String(meta.name ?? '').trim()) return ['Ponle nombre a la baraja.'];
  if (cards.length < MIN_CARDS) return [`Faltan ${MIN_CARDS - cards.length} cartas: el mínimo es ${MIN_CARDS}.`];
  if (cards.length > 99) return [`Son ${cards.length} cartas: el máximo es 99.`];
  const i = cards.findIndex(c => !String(c.name ?? '').trim());
  if (i >= 0) return [`La carta ${i + 1} no tiene nombre.`];
  return [];
}
