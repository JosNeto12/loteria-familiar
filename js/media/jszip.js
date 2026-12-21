const JSZIP_URL = 'https://cdnjs.cloudflare.com/ajax/libs/jszip/3.10.1/jszip.min.js';
let p;
export function loadJSZip() {
  if (window.JSZip) return Promise.resolve(window.JSZip);
  return p ||= new Promise((res, rej) => {
    const s = document.createElement('script'); s.src = JSZIP_URL;
    s.onload = () => res(window.JSZip); s.onerror = () => { p = null; rej(new Error('No se pudo cargar el lector de .zip')); };
    document.head.appendChild(s);
  });
}
