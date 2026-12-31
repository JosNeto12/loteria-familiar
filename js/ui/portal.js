// Portal "Juegos en Familia": escoge el juego o únete con una clave.
import { L } from './i18n.js';
import { isTV } from './tv.js';
import { brandHeaderHTML } from './brand.js';
import { applyTheme } from './theme.js';
import { balloonSVG } from './globos.js';
import { COLORS } from '../logic/globos.js';

const bingoArt = () => `<div class="art-bingo" aria-hidden="true">${['B', 'I', 'N', 'G', 'O'].map((l, i) => `<span class="ball-mini b-${l}" style="--i:${i}">${l}</span>`).join('')}</div>`;
const globosArt = () => `<div class="art-globos" aria-hidden="true">${[0, 1, 6, 2].map((c, i) => `<span style="--i:${i}">${balloonSVG(COLORS[c].hex)}</span>`).join('')}</div>`;

export function renderPortal(app) {
  applyTheme('navidad'); const tv = isTV();
  const games = [
    { id: 'loteria', title: L('Lotería', 'Lotería'), desc: L('Las 54 cartas de la familia, con verso y todo. Llena tu tablero y grita ¡Lotería!', "The family's 54 cards, verses and all. Fill your board and shout Lotería!"), art: `<img src="cards/t/01.webp" alt=""><img src="cards/t/04.webp" alt=""><img src="cards/t/09.webp" alt="">`, cls: 'art-loteria' },
    { id: 'bingo', title: 'Bingo', desc: L('El clásico de 75 bolas: cartón de 5×5 con centro libre. Gana con línea o con cartón lleno.', 'The 75-ball classic: 5×5 card with a free center. Win with a line or a full card.'), art: bingoArt(), cls: '' },
    { id: 'globos', title: L('Globos', 'Balloons'), desc: L('Cada quien cuida sus globos. Hay una botella por globo: abre una y revienta el globo que traiga. El último con globos se lleva el premio.', 'Everyone guards their balloons. There is one bottle per balloon: open one and pop the balloon inside. The last one with balloons wins the prize.'), art: globosArt(), cls: '' },
  ];
  app.className = '';
  app.innerHTML = `${brandHeaderHTML('navidad', 'portal')}
    <section class="hero"><h1>${L('¿A qué jugamos hoy?', 'What are we playing today?')}</h1>
      <p class="hint">${tv ? L('Esta pantalla será el anfitrión: escoge un juego y los demás se unen con el QR desde su teléfono.', 'This screen will host: pick a game and everyone joins with the QR from their phone.') : L('Escoge un juego para crear la sala, o únete con la clave que te compartieron. Sin cuentas ni registros.', 'Pick a game to create the room, or join with the code you were sent. No accounts, no sign-up.')}</p></section>
    <div class="game-grid">${games.map(g => `<a class="game-card" id="game-${g.id}" href="#/${g.id}"><div class="game-art ${g.cls}">${g.art}</div>
      <div class="stack" style="gap:4px"><h2>${g.title}</h2><p class="hint">${g.desc}</p></div><span class="btn btn-blue">${L('Crear sala', 'Create room')}</span></a>`).join('')}</div>
    ${tv ? '' : `<a id="join-any" class="btn btn-orange btn-big" href="#/join">${L('Unirme con una clave', 'Join with a code')}</a>`}
    <p class="hint" style="text-align:center"><a id="tv-switch" href="?tv=${tv ? '0' : '1'}">${tv ? L('¿No es una TV? Usar modo normal', 'Not a TV? Use normal mode') : L('¿Vas a usar esta pantalla como TV? Activar modo TV', 'Using this screen as a TV? Turn on TV mode')}</a></p>`;
  if (tv) app.querySelector('#game-loteria')?.focus();
  return () => {};
}
