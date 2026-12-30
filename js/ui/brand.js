import { L, langToggleHTML } from './i18n.js';
import { modeToggleHTML } from './theme.js';
const GAME = () => ({ loteria: [L('Lotería', 'Lotería')], bingo: ['Bingo'], globos: [L('Globos', 'Balloons')] });
export function brandName(t, game = 'loteria') {
  if (game === 'portal') return L('Juegos en Familia', 'Family Games');
  if (game === 'loteria') return ({ navidad: L('Lotería Navideña', 'Christmas Lotería'), finanio: L('Lotería de Fin de Año', "New Year's Lotería"), cumple: L('Lotería de Cumpleaños', 'Birthday Lotería') }[t] || L('Lotería Familiar', 'Family Lotería'));
  const g = GAME()[game][0];
  return ({ navidad: L(`${g} Navideño${game === 'globos' ? 's' : ''}`, `Christmas ${g}`), finanio: L(`${g} de Fin de Año`, `New Year's ${g}`), cumple: L(`${g} de Cumpleaños`, `Birthday ${g}`) }[t] || L(`${g} en Familia`, `Family ${g}`));
}
export const brandSub = (t, game) => game === 'portal' ? L('Lotería · Bingo · Globos', 'Lotería · Bingo · Balloons') : ({ navidad: L('Edición Posada Familiar', 'Family party edition'), finanio: L('Últimas campanadas', 'The last chimes'), cumple: L('Sala de festejo', 'Party room') }[t] || L('Mesa abierta', 'Open table'));
export function brandHero(t, game = 'loteria') {
  if (game === 'bingo') return L('¡A cantar bingo!', "Let's play bingo!");
  if (game === 'globos') return L('¡Que no te revienten los globos!', "Don't let them pop your balloons!");
  return ({ navidad: L('¡Armemos la posada!', "Let's get the party going!"), finanio: L('¡Brindemos por la lotería!', "Let's toast to lotería!"), cumple: L('¡A cantar las mañanitas y la lotería!', "Sing happy birthday, then lotería!") }[t] || L('¡A echar la lotería!', "Let's play lotería!"));
}
const LOGO = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="17" rx="2" transform="rotate(12 12 12)"/><path d="M9.5 9l2 2 3-3.5"/><path d="M3 20l3-3M4 14l2 1M8 21l1-2"/></svg>';
export const brandHeaderHTML = (theme, game = 'loteria') => `<header class="brandbar"><div class="row" style="min-width:0"><span class="logo">${LOGO}</span>
  <div class="titles"><span class="brand brand-name">${brandName(theme, game)}</span><span class="sub brand-sub">${brandSub(theme, game)}</span></div></div>
  <div class="head-right">${langToggleHTML()}${modeToggleHTML()}</div></header>`;
