// Creador de barajas (MOD): fotos + nombre + grito → .zip descargable o directo a una sala nueva.
import { esc, toast, cardFace, ICON } from './common.js';
import { L, langToggleHTML } from './i18n.js';
import { modeToggleHTML } from './theme.js';
import { buildMod, modProblems } from '../logic/modbuild.js';
import { validateDeck, RECOMMENDED_CARDS } from '../logic/deck.js';
import { setPendingDeck } from './pending.js';

let seq = 0;
const nameFromFile = f => f.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().slice(0, 40);

export function renderCreator(app) {
  const meta = { name: '', author: localStorage.getItem('loteria-name') || '' };
  let cards = [], busy = false;
  const warnLeave = e => { if (cards.length) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', warnLeave);

  app.innerHTML = `
    <header class="gamehead"><div class="row" style="min-width:0"><a class="icon-btn square" href="#/" aria-label="${L('Volver al inicio', 'Back to start')}">${ICON.back}</a><div class="titles"><span class="brand">${L('Mi baraja', 'My deck')}</span><span class="sub">${L('Creador de barajas', 'Deck creator')}</span></div></div>
      <div class="head-right">${langToggleHTML()}${modeToggleHTML()}</div></header>
    <section class="panel stack">
      <label class="field">${L('Nombre de la baraja', 'Deck name')}<input id="mod-name" class="input" maxlength="60" placeholder="${L('Lotería de la familia', 'Family lotería')}"></label>
      <label class="field">${L('Autor (opcional)', 'Author (optional)')}<input id="mod-author" class="input" maxlength="60" value="${esc(meta.author)}"></label>
      <p class="hint">${L('Sube las cartas que hiciste con la IA (ya con marco, número y nombre). Cada foto será una carta, en el orden en que aparezcan aquí. Si te faltan, al crear la sala puedes completar con la baraja clásica.', "Upload the cards you made with AI (with frame, number and name). Each photo becomes a card, in this order. If you're short, you can fill the rest with the classic deck when creating the room.")}</p>
      <div class="row" style="flex-wrap:wrap">
        <label class="btn btn-orange btn-small">${L('Agregar fotos', 'Add photos')}<input id="add-photos" class="sr-only" type="file" accept="image/*" multiple></label>
        <button id="add-blank" class="btn btn-soft btn-small" type="button">${L('Carta sin foto', 'Card without photo')}</button>
        <label class="btn btn-soft btn-small">${L('Abrir un MOD para editarlo', 'Open a MOD to edit')}<input id="open-mod" class="sr-only" type="file" accept=".zip,application/zip"></label>
      </div>
      <p id="progress" class="hint" aria-live="polite"></p>
    </section>
    <div id="mod-list" class="stack"></div>
    <section class="panel mod-bar" aria-label="${L('Guardar baraja', 'Save deck')}">
      <p class="hint"><span id="count"></span> <span id="problems" class="warn" aria-live="polite"></span></p>
      <div class="mod-actions">
        <button id="use-in-room" class="btn btn-orange btn-small" type="button">${L('Jugar con esta baraja', 'Play with this deck')}</button>
        <button id="download" class="btn btn-blue btn-small" type="button">${L('Descargar MOD', 'Download MOD')}</button>
      </div>
    </section>`;

  const $ = s => app.querySelector(s);
  $('#mod-name').addEventListener('input', e => { meta.name = e.target.value; status(); });
  $('#mod-author').addEventListener('input', e => { meta.author = e.target.value; });
  $('#add-photos').addEventListener('change', e => { addPhotos([...e.target.files]); e.target.value = ''; });
  $('#add-blank').addEventListener('click', () => { cards.push({ id: ++seq, name: '', grito: '' }); drawList(); });
  $('#open-mod').addEventListener('change', e => { openMod(e.target.files?.[0]); e.target.value = ''; });
  $('#download').addEventListener('click', download);
  $('#use-in-room').addEventListener('click', useInRoom);
  const list = $('#mod-list');
  list.addEventListener('input', e => {
    const row = e.target.closest('.mod-card'); const c = cards.find(x => x.id === Number(row?.dataset.id)); if (!c) return;
    if (e.target.matches('.mod-cname')) c.name = e.target.value;
    if (e.target.matches('.mod-grito')) c.grito = e.target.value;
    if (e.target.matches('.mod-cname-en')) c.name_en = e.target.value;
    status();
  });
  list.addEventListener('click', e => {
    const b = e.target.closest('button[data-act]'); if (!b) return;
    const i = cards.findIndex(x => x.id === Number(b.closest('.mod-card').dataset.id));
    if (b.dataset.act === 'del') cards.splice(i, 1);
    if (b.dataset.act === 'up' && i > 0) [cards[i - 1], cards[i]] = [cards[i], cards[i - 1]];
    if (b.dataset.act === 'down' && i < cards.length - 1) [cards[i + 1], cards[i]] = [cards[i], cards[i + 1]];
    drawList();
  });

  function drawList() {
    list.innerHTML = cards.map((c, i) => `
      <article class="panel mod-card" data-id="${c.id}" style="display:grid;grid-template-columns:72px minmax(0,1fr);gap:12px;align-items:start">
        <div>${cardFace({ n: i + 1, name: c.name || L('Sin nombre', 'No name'), img: c.img }, 'p' + c.id)}</div>
        <div class="stack" style="gap:8px">
          <label class="field">${L('Carta', 'Card')} ${i + 1} · ${L('nombre', 'name')}<input class="input mod-cname" maxlength="40" value="${esc(c.name)}"></label>
          <label class="field">${L('Nombre en inglés (opcional)', 'English name (optional)')}<input class="input mod-cname-en" maxlength="40" value="${esc(c.name_en || '')}" placeholder="The Sun of the House"></label>
          <label class="field">${L('Grito (opcional)', 'Call (optional)')}<input class="input mod-grito" maxlength="140" value="${esc(c.grito)}" placeholder="${L('El que alumbra la casa…', 'The one who lights up the house…')}"></label>
          <div class="row">
            <button class="btn btn-soft btn-small" data-act="up" type="button" aria-label="${L('Subir carta', 'Move up card')} ${i + 1}" ${i ? '' : 'disabled'}>${L('Subir', 'Up')}</button>
            <button class="btn btn-soft btn-small" data-act="down" type="button" aria-label="${L('Bajar carta', 'Move down card')} ${i + 1}" ${i < cards.length - 1 ? '' : 'disabled'}>${L('Bajar', 'Down')}</button>
            <button class="btn btn-soft btn-small" data-act="del" type="button" aria-label="${L('Quitar carta', 'Remove card')} ${i + 1}">${L('Quitar', 'Remove')}</button>
          </div></div></article>`).join('');
    status();
  }

  function status() {
    const probs = modProblems(meta, cards);
    $('#count').textContent = (cards.length === 1 ? L('1 carta', '1 card') : L(`${cards.length} cartas`, `${cards.length} cards`)) +
      (cards.length >= 16 && cards.length < RECOMMENDED_CARDS ? L(' · con menos de 30 los tableros se parecen mucho', ' · with fewer than 30, boards look alike') : '');
    $('#problems').textContent = probs.join(' ');
    $('#download').disabled = $('#use-in-room').disabled = busy || probs.length > 0;
  }

  async function addPhotos(files) {
    if (!files.length) return;
    busy = true; status();
    const { compressCard } = await import('../media/images.js');
    let i = 0, failed = 0;
    for (const f of files) {
      $('#progress').textContent = L(`Preparando foto ${++i} de ${files.length}…`, `Preparing photo ${i} of ${files.length}…`);
      try { cards.push({ id: ++seq, name: nameFromFile(f), grito: '', img: await compressCard(f) }); }
      catch { failed++; }
    }
    $('#progress').textContent = failed ? L(`No se pudieron leer ${failed} foto(s).`, `Couldn't read ${failed} photo(s).`) : '';
    busy = false; drawList();
  }

  async function openMod(file) {
    if (!file) return;
    busy = true; status(); $('#progress').textContent = 'Abriendo MOD…';
    const { loadMod } = await import('../media/mod-loader.js');
    const r = await loadMod(file, (i, n) => { $('#progress').textContent = `Leyendo cartas ${i} de ${n}…`; });
    busy = false;
    if (!r.ok) { $('#progress').textContent = r.error; status(); return; }
    meta.name = r.deck.meta.name; meta.author = r.deck.meta.author || meta.author;
    $('#mod-name').value = meta.name; $('#mod-author').value = meta.author;
    cards = Object.values(r.deck.cards).sort((a, b) => a.n - b.n).map(c => ({ id: ++seq, name: c.name, name_en: c.name_en || '', grito: c.grito, img: c.img }));
    $('#progress').textContent = ''; drawList();
  }

  function deckFromBuild() {
    const { json, files } = buildMod(meta, cards);
    const r = validateDeck(json, new Set(Object.keys(files)));
    if (!r.ok) return null;
    cards.forEach((c, i) => { const d = r.deck.cards['c' + (i + 1)]; delete d.imgPath; if (c.img) d.img = c.img; });
    return r.deck;
  }

  async function download() {
    if (modProblems(meta, cards).length) return;
    busy = true; status(); $('#progress').textContent = 'Armando el .zip…';
    try {
      const { loadJSZip } = await import('../media/jszip.js');
      const JSZip = await loadJSZip(); const zip = new JSZip();
      const { json, files } = buildMod(meta, cards);
      zip.file('baraja.json', JSON.stringify(json, null, 2));
      for (const [path, b64] of Object.entries(files)) zip.file(path, b64, { base64: true });
      const blob = await zip.generateAsync({ type: 'blob' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (meta.name.trim().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^A-Za-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'mi-baraja') + '.zip';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      $('#progress').textContent = L(`Listo: ${a.download}. Guárdalo para usarlo en otras partidas.`, `Done: ${a.download}. Keep it for other games.`);
    } catch (err) { console.error(err); $('#progress').textContent = L('No se pudo armar el .zip. Revisa tu internet e intenta de nuevo.', "Couldn't build the .zip. Check your internet and try again."); }
    finally { busy = false; status(); }
  }

  function useInRoom() {
    const deck = deckFromBuild(); if (!deck) { toast(L('Revisa las cartas antes de seguir.', 'Check the cards before continuing.')); return; }
    setPendingDeck(deck);
    window.removeEventListener('beforeunload', warnLeave);
    location.hash = '#/create';
  }

  status();
  return () => window.removeEventListener('beforeunload', warnLeave);
}
