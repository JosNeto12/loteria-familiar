// Baraja por defecto: versos tradicionales (Don Clemente, 1887, dominio público) y versos nuevos al mismo estilo y validación de MODs.
const DEF_EN = [["The Rooster", "The one who crowed for Saint Peter will never crow again."], ["Grandma", "She cures your bellyache with a little tea and a lecture."], ["The Griddle", "Hot since early morning, for your brother's tortillas."], ["The Moon", "The lantern of those in love."], ["The Hat", "For the sun and for the rain, for dancing again and again."], ["The Guitar", "She weeps at the serenade when the sweetheart won't come out."], ["The Cactus", "They only visit the cactus when it has prickly pears."], ["The Ladder", "Take me up step by step, don't go jumping ahead."], ["The Sun", "The blanket of the poor."], ["The Bell", "And you underneath it, won't you ring it for me?"], ["The Fish", "The one who dies by its mouth, even if it were mute."], ["The Flowerpot", "Whoever is born a flowerpot never leaves the porch."], ["The Umbrella", "For the sun and for the rain."], ["The Star", "The sailors' guide."], ["The Drum", "Don't wrinkle, old hide, I want you for a drum."], ["The Watermelon", "Juan's big belly was a watermelon bellyache."], ["The Boat", "It sails and sails and never arrives."], ["The Crown", "The hat of kings."], ["The Dog", "A barking dog won't bite, but keeps you safe at night."], ["The Bottle", "The drunkard's tool."], ["The Tree", "Lean on a good tree and good shade will cover you."], ["The Hand", "The hand of a criminal."], ["The Heart", "Don't miss me, sweetheart, I'll be back on the bus."], ["The Key", "The one that opens the heart… and the front gate."], ["The Volcano", "Spits smoke and fire, like a mother-in-law in ire."], ["The Chair", "Have a seat, comadre, the gossip's getting hot."], ["The Bird", "You keep me hopping like a bird on a branch."], ["The Pot", "The whole family fits in the bean pot."], ["The Clock", "Tick, tock, you're running late."], ["The Ball", "It rolls and rolls all the way to the neighbor's house."], ["The Water Jug", "The jug goes to the well so often it breaks and soaks your skirt."], ["The Bicycle", "Two wheels and a pedal, and you'll reach the capital."], ["The Train", "It whistles and leaves, and won't come back."], ["The Rose", "Rosita, Rosaura, come, I love you now."], ["The Cat", "Seven lives and not one for working."], ["The Candle", "Goes out with the wind, lights up with a tale."], ["The Ring", "The ring of the promise nobody keeps."], ["The Cloud", "If it's dark, run and bring in the laundry."], ["The Mango", "The one that stains your Sunday shirt."], ["The Flag", "Green, white and red, the soldier's flag."], ["The Donkey", "Carries the load and never complains, like my old lady's husband."], ["The Broom", "Sweeps the house and scares off the visitors."], ["The Book", "Teaches without talking, puts you to sleep without singing."], ["The Frog", "Seeing the green frog, my sister got such a scare."], ["The Rocket", "It goes up with a bang and never comes back down."], ["The Piñata", "Hit it, hit it, hit it, don't lose your aim."], ["The Clown", "Makes you laugh though he cries inside."], ["The Cup", "The one for coffee, sweet bread and gossip."], ["The Shoe", "Pinches and won't forgive, like a bossy mother-in-law."], ["The Hammock", "It sways and sways, and whoever's in it sleeps for days."], ["The Corn", "With lime, salt and chili; whoever doesn't eat, too bad."], ["The Turtle", "Slow and careful, the patient one goes far."], ["The Lighthouse", "Lights the way for sailors when they lose their course."], ["The Lottery", "The one everyone wants to shout!"]];
const DEF = [
  ['El Gallo','El que le cantó a San Pedro no le volverá a cantar.'],
  ['La Abuela','La que te cura el empacho con un tecito y un sermón.'],
  ['El Comal','Calientito desde temprano, pa\' las tortillas de tu hermano.'],
  ['La Luna','El farol de los enamorados.'],
  ['El Sombrero','Pa\'l sol y pa\' la lluvia, pa\' bailar con la güera y la rubia.'],
  ['La Guitarra','La que llora en la serenata cuando la novia no sale.'],
  ['El Nopal','Al nopal lo van a ver nomás cuando tiene tunas.'],
  ['La Escalera','Súbeme paso a pasito, no quieras pegar brinquitos.'],
  ['El Sol','La cobija de los pobres.'],
  ['La Campana','Y tú bajo de ella, ¿qué no me la tocas?'],
  ['El Pescado','El que por la boca muere, aunque mudo fuere.'],
  ['La Maceta','El que nace pa\' maceta no sale del corredor.'],
  ['El Paraguas','Para el sol y para el agua.'],
  ['La Estrella','La guía de los marinos.'],
  ['El Tambor','No te arrugues, cuero viejo, que te quiero pa\' tambor.'],
  ['La Sandía','La barriga que Juan tenía era empacho de sandía.'],
  ['El Barco','Navega que navega, y nunca llega.'],
  ['La Corona','El sombrero de los reyes.'],
  ['El Perro','El que ladra no muerde, pero cuida que no te pierdes.'],
  ['La Botella','La herramienta del borracho.'],
  ['El Árbol','El que a buen árbol se arrima, buena sombra le cobija.'],
  ['La Mano','La mano de un criminal.'],
  ['El Corazón','No me extrañes, corazón, que regreso en el camión.'],
  ['La Llave','La que abre la puerta del corazón… y la del zaguán.'],
  ['El Volcán','El que echa humo y lumbre, como suegra de costumbre.'],
  ['La Silla','Siéntate, comadre, que el chisme está que arde.'],
  ['El Pájaro','Tú me traes a puros brincos, como pájaro en la rama.'],
  ['La Olla','En la olla de los frijoles cabe toda la familia.'],
  ['El Reloj','Tic, tac, que ya se te hizo tarde.'],
  ['La Pelota','La que rueda y rueda hasta la casa de la vecina.'],
  ['El Cántaro','Tanto va el cántaro al agua que se quiebra y te moja las enaguas.'],
  ['La Bicicleta','Dos ruedas y un pedal, y llegas a la capital.'],
  ['El Tren','El que pita y se va, y ya no regresará.'],
  ['La Rosa','Rosita, Rosaura, ven que te quiero ahora.'],
  ['El Gato','El que siete vidas tiene y ninguna pa\' trabajar.'],
  ['La Vela','La que se apaga con el viento y se prende con el cuento.'],
  ['El Anillo','El de la promesa que nadie cumple.'],
  ['La Nube','Si la ves negra, corre a recoger la ropa.'],
  ['El Mango','El que mancha la camisa de la misa.'],
  ['La Bandera','Verde, blanco y colorado, la bandera del soldado.'],
  ['El Burro','El que carga y no se queja, como el marido de mi vieja.'],
  ['La Escoba','La que barre la casa y espanta a la visita.'],
  ['El Libro','El que enseña sin hablar y te duerme sin cantar.'],
  ['La Rana','Al ver a la verde rana, qué susto se dio mi hermana.'],
  ['El Cohete','El que sube y truena, y no vuelve a la tierra.'],
  ['La Piñata','Dale, dale, dale, no pierdas el tino.'],
  ['El Payaso','El que te hace reír aunque llore por dentro.'],
  ['La Taza','La del cafecito con pan dulce y chisme.'],
  ['El Zapato','El que aprieta y no perdona, como la suegra mandona.'],
  ['La Hamaca','Se mece, se mece, y el que la ocupa no amanece.'],
  ['El Elote','Con limón, sal y chile, que el que no come se aguante.'],
  ['La Tortuga','Despacito y con cuidado, llega lejos el que ha esperado.'],
  ['El Faro','El que alumbra a los marinos cuando pierden el camino.'],
  ['La Lotería','¡La que todos quieren gritar!']
];
export const DEFAULT_DECK = {
  meta: { name: 'Baraja clásica', author: 'Lotería Familiar', count: DEF.length },
  cards: Object.fromEntries(DEF.map(([name, g], i) => ['c' + (i + 1), { n: i + 1, name, grito: g, name_en: DEF_EN[i][0], grito_en: DEF_EN[i][1], art: `cards/${String(i + 1).padStart(2, '0')}.webp` }])),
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
