// Baraja por defecto (nombres y gritos propios, sin ilustraciones) y validación de MODs.
const DEF_EN = [["The Rooster", "The one who wakes up the neighborhood"], ["Grandma", "The one who knows every home remedy"], ["The Griddle", "Hot since early morning"], ["The Moon", "Lights the way for whoever comes home late"], ["The Hat", "For the sun and for dancing"], ["The Guitar", "The one that sings the serenade"], ["The Cactus", "Prickly but tasty"], ["The Ladder", "To go up without an elevator"], ["The Sun", "Keeps us warm for free"], ["The Bell", "Calls you to mass and to dinner"], ["The Fish", "Swims and never gets tired"], ["The Flowerpot", "Home of auntie's plant"], ["The Umbrella", "The one nobody gives back"], ["The Star", "Seen without a telescope"], ["The Drum", "Booms in the parade"], ["The Watermelon", "Green outside, red inside"], ["The Boat", "Travels with no road"], ["The Crown", "For the king of the block"], ["The Dog", "Guards the house"], ["The Bottle", "From Saturday's party"], ["The Tree", "Gives the neighbor some shade"], ["The Hand", "Waves at everyone"], ["The Heart", "Beats for the family"], ["The Key", "The one that always gets lost"], ["The Volcano", "Smokes without a cigarette"], ["The Chair", "Waiting on the porch"], ["The Bird", "Sings without rehearsing"], ["The Pot", "Sunday's beans"], ["The Clock", "Never late"], ["The Ball", "For the street match"], ["The Water Jug", "Keeps the water cool"], ["The Bicycle", "The one with two wheels"], ["The Train", "Whistles as it goes by"], ["The Rose", "The one they give in May"], ["The Cat", "Sleeps all day"], ["The Candle", "Lit when the power goes out"], ["The Ring", "The one of the promise"], ["The Cloud", "Brings the downpour"], ["The Mango", "Stains your shirt"], ["The Flag", "Waves in September"], ["The Donkey", "Carries without complaining"], ["The Broom", "Sweeps the yard"], ["The Book", "Teaches without talking"], ["The Frog", "Jumps in the puddle"], ["The Rocket", "Goes up and never comes down"], ["The Piñata", "Full of candy"], ["The Clown", "Makes the kids laugh"], ["The Cup", "Morning coffee"], ["The Shoe", "Always too tight"], ["The Hammock", "Nap time"], ["The Corn", "From the fair"], ["The Turtle", "Gets there, even if late"], ["The Lighthouse", "Guides you through the night"], ["The Lottery", "Everyone wants to shout it"]];
const DEF = [
  ['El Gallo','El que despierta a la colonia'],['La Abuela','La que sabe todos los remedios'],['El Comal','Caliente desde temprano'],
  ['La Luna','La que alumbra al que llega tarde'],['El Sombrero','Para el sol y para el baile'],['La Guitarra','La que canta en la serenata'],
  ['El Nopal','Con espinas pero sabroso'],['La Escalera','Para subir sin ascensor'],['El Sol','El que calienta sin cobrar'],
  ['La Campana','La que llama a misa y a la cena'],['El Pescado','El que nada y no se cansa'],['La Maceta','Donde vive la planta de la tía'],
  ['El Paraguas','El que nadie devuelve'],['La Estrella','La que se ve sin telescopio'],['El Tambor','El que suena en el desfile'],
  ['La Sandía','Verde por fuera, roja por dentro'],['El Barco','El que viaja sin carretera'],['La Corona','La del rey del barrio'],
  ['El Perro','El que cuida la casa'],['La Botella','La de la fiesta del sábado'],['El Árbol','El que da sombra al vecino'],
  ['La Mano','La que saluda a todos'],['El Corazón','El que late por la familia'],['La Llave','La que siempre se pierde'],
  ['El Volcán','El que humea sin fumar'],['La Silla','La que espera en el corredor'],['El Pájaro','El que canta sin ensayar'],
  ['La Olla','La de los frijoles del domingo'],['El Reloj','El que nunca llega tarde'],['La Pelota','La de la cascarita'],
  ['El Cántaro','El que guarda el agua fresca'],['La Bicicleta','La de las dos ruedas'],['El Tren','El que pita al pasar'],
  ['La Rosa','La que regalan en mayo'],['El Gato','El que duerme todo el día'],['La Vela','La que se prende cuando se va la luz'],
  ['El Anillo','El de la promesa'],['La Nube','La que trae el aguacero'],['El Mango','El que mancha la camisa'],
  ['La Bandera','La que ondea en septiembre'],['El Burro','El que carga sin quejarse'],['La Escoba','La que barre el patio'],
  ['El Libro','El que enseña sin hablar'],['La Rana','La que salta en el charco'],['El Cohete','El que sube y no baja'],
  ['La Piñata','La de los dulces'],['El Payaso','El que hace reír a los niños'],['La Taza','La del café de la mañana'],
  ['El Zapato','El que siempre aprieta'],['La Hamaca','La de la siesta'],['El Elote','El de la feria'],
  ['La Tortuga','La que llega aunque tarde'],['El Faro','El que guía en la noche'],['La Lotería','La que todos quieren gritar'],
];
export const DEFAULT_DECK = {
  meta: { name: 'Baraja clásica', author: 'Lotería Familiar', count: DEF.length },
  cards: Object.fromEntries(DEF.map(([name, g], i) => ['c' + (i + 1), { n: i + 1, name, grito: g + '…', name_en: DEF_EN[i][0], grito_en: DEF_EN[i][1] + '…', art: `cards/${String(i + 1).padStart(2, '0')}.webp` }])),
};

export const MIN_CARDS = 16, RECOMMENDED_CARDS = 30;

/** json: contenido de baraja.json; files: rutas presentes en el zip (si se valida un MOD con imágenes). */
export function validateDeck(json, files) {
  if (!json || typeof json !== 'object') return { ok: false, error: 'Falta baraja.json' };
  const cartas = Array.isArray(json.cartas) ? json.cartas : null;
  if (!cartas) return { ok: false, error: 'baraja.json no tiene la lista "cartas"' };
  if (cartas.length < MIN_CARDS) return { ok: false, error: `La baraja necesita al menos 16 cartas (tiene ${cartas.length})` };
  if (cartas.length > 99) return { ok: false, error: `La baraja admite hasta 99 cartas (tiene ${cartas.length})` };
  const seen = new Set(); const cards = {};
  for (const c of cartas) {
    const n = Number(c?.n);
    if (!Number.isInteger(n) || n < 1) return { ok: false, error: `Número inválido: ${c?.n}` };
    if (seen.has(n)) return { ok: false, error: `Número repetido: ${n}` };
    seen.add(n);
    const name = String(c.nombre ?? '').trim();
    if (!name) return { ok: false, error: `La carta ${n} no tiene nombre` };
    if (files && c.img && !files.has(c.img)) return { ok: false, error: `Falta la imagen ${c.img}` };
    const en = String(c.nombre_en ?? '').trim().slice(0, 40), gen = String(c.grito_en ?? '').trim().slice(0, 140);
    cards['c' + n] = { n, name: name.slice(0, 40), grito: String(c.grito ?? '').trim().slice(0, 140), ...(en ? { name_en: en } : {}), ...(gen ? { grito_en: gen } : {}), ...(c.img ? { imgPath: c.img } : {}) };
  }
  const deck = { meta: { name: String(json.nombre ?? 'Baraja personalizada').slice(0, 60), author: String(json.autor ?? '').slice(0, 60), count: cartas.length }, cards };
  return cartas.length < RECOMMENDED_CARDS ? { ok: true, deck, warning: 'Con menos de 30 cartas los tableros se parecen mucho' } : { ok: true, deck };
}

/** Completa una baraja corta con cartas de la clásica (sin repetir nombres) hasta tener 54. */
export function fillWithClassic(deck, target = DEFAULT_DECK.meta.count) {
  const cards = { ...deck.cards };
  const used = new Set(Object.values(cards).map(c => c.name.toLocaleLowerCase('es')));
  let n = Math.max(0, ...Object.values(cards).map(c => c.n));
  for (const c of Object.values(DEFAULT_DECK.cards)) {
    if (Object.keys(cards).length >= target) break;
    if (used.has(c.name.toLocaleLowerCase('es'))) continue;
    n++; cards['c' + n] = { ...c, n };
  }
  return { meta: { ...deck.meta, count: Object.keys(cards).length }, cards };
}
