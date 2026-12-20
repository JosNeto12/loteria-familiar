// Compresión de imágenes en el navegador: recorta/encaja y exporta WebP bajo un tamaño máximo.
export async function compressImage(blob, { w, h, maxBytes, fit = 'cover' }) {
  const bmp = await createImageBitmap(blob);
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  const s = fit === 'cover' ? Math.max(w / bmp.width, h / bmp.height) : Math.min(w / bmp.width, h / bmp.height);
  const dw = bmp.width * s, dh = bmp.height * s;
  if (fit === 'contain') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h); }
  ctx.drawImage(bmp, (w - dw) / 2, (h - dh) / 2, dw, dh);
  bmp.close?.();
  for (let q = 0.85; q >= 0.4; q -= 0.1) {
    const url = c.toDataURL('image/webp', q);
    if (url.length * 0.75 <= maxBytes) return url;
  }
  return c.toDataURL('image/jpeg', 0.5);
}
export const compressSelfie = f => compressImage(f, { w: 200, h: 200, maxBytes: 40000, fit: 'cover' });
export const compressCard = f => compressImage(f, { w: 600, h: 900, maxBytes: 120000, fit: 'contain' });
