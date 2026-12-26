import { L, langToggleHTML } from './i18n.js';
import { modeToggleHTML } from './theme.js';
export const brandName = t => ({ navidad: L('Lotería Navideña', 'Christmas Lotería'), finanio: L('Lotería de Fin de Año', "New Year's Lotería"), cumple: L('Lotería de Cumpleaños', 'Birthday Lotería') }[t] || L('Lotería Familiar', 'Family Lotería'));
export const brandSub = t => ({ navidad: L('Edición Posada Familiar', 'Family party edition'), finanio: L('Últimas campanadas', 'The last chimes'), cumple: L('Sala de festejo', 'Party room') }[t] || L('Mesa abierta', 'Open table'));
export const brandHero = t => ({ navidad: L('¡Armemos la posada!', "Let's get the party going!"), finanio: L('¡Brindemos por la lotería!', "Let's toast to lotería!"), cumple: L('¡A cantar las mañanitas y la lotería!', "Sing happy birthday, then lotería!") }[t] || L('¡A echar la lotería!', "Let's play lotería!"));
const LOGO = '<svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="6" y="3" width="12" height="17" rx="2" transform="rotate(12 12 12)"/><path d="M9.5 9l2 2 3-3.5"/><path d="M3 20l3-3M4 14l2 1M8 21l1-2"/></svg>';
export const brandHeaderHTML = theme => `<header class="brandbar"><div class="row" style="min-width:0"><span class="logo">${LOGO}</span>
  <div class="titles"><span class="brand brand-name">${brandName(theme)}</span><span class="sub brand-sub">${brandSub(theme)}</span></div></div>
  <div class="head-right">${langToggleHTML()}${modeToggleHTML()}</div></header>`;
