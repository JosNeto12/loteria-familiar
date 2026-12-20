export const parts = p => p.split('/').filter(Boolean);
export function getAt(tree, path) {
  let n = tree; for (const k of parts(path)) { if (n == null || typeof n !== 'object') return null; n = n[k]; }
  return n === undefined ? null : n;
}
/** Devuelve un árbol nuevo con value en path (null borra). */
export function setAt(tree, path, value) {
  const ks = parts(path);
  if (!ks.length) return value == null ? {} : clone(value);
  const root = { ...(tree || {}) }; let n = root;
  for (let i = 0; i < ks.length - 1; i++) {
    const k = ks[i]; n[k] = (n[k] && typeof n[k] === 'object') ? { ...n[k] } : {}; n = n[k];
  }
  const last = ks[ks.length - 1];
  if (value == null) delete n[last]; else n[last] = clone(value);
  return prune(root);
}
function prune(o) {
  if (o == null || typeof o !== 'object' || Array.isArray(o)) return o;
  for (const k of Object.keys(o)) {
    const v = prune(o[k]);
    if (v == null || (typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length === 0)) delete o[k]; else o[k] = v;
  }
  return o;
}
export const clone = v => v == null ? v : JSON.parse(JSON.stringify(v));
