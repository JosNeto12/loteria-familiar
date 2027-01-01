// Baraja por defecto: cantos elegidos por la familia (investigados y corregidos, dic. 2026) y validación de MODs.
const DEF_EN = [["The Rooster", "Cock-a-doodle-doo in the morning, the clock on the window."], ["Grandma", "White hair and a cane, the one who gives the blessing."], ["The Griddle", "Where the dough turns golden and the aroma makes us fall in love."], ["The Moon", "The lantern of lovers."], ["The Hat", "With its wide brim it gives shade and always adorns the traveler."], ["The Guitar", "Six strings on its belly, it plays at serenades and dances."], ["The Cactus", "Green and full of spines, it bears red, fine prickly pears."], ["The Ladder", "Climb me step by step, don't try to take little hops."], ["The Sun", "The blanket of the poor."], ["The Bell", "Ding, dong, dang in the sky, calling the whole town to mass."], ["The Fish", "It swims in the river non-stop, with scales to shine."], ["The Flowerpot", "Made of clay or painted bright, it always holds a flower."], ["The Umbrella", "For the sun and for the rain."], ["The Star", "The guide of sailors."], ["The Drum", "With two sticks it booms and always leads the parade."], ["The Watermelon", "Green on the outside, red on the inside, black seeds in the center."], ["The Boat", "Over the waves it sails and reaches a safe port."], ["The Crown", "Golden peaks and rubies for happy kings and queens."], ["The Dog", "Loyal friend who wags his tail and never leaves you alone."], ["The Bottle", "Made of glass or crystal, it holds water from the spring."], ["The Tree", "Strong trunk and green leaves, cool shade if you get lost."], ["The Hand", "Five fingers that greet and always help with work."], ["The Heart", "Beating away in the chest, for love well made."], ["The Key", "Small and made of metal, it opens the front door."], ["The Volcano", "Giant cone in the mountain range that puffs smoke into the earth."], ["The Chair", "Four legs and a backrest to sit down well rested."], ["The Bird", "Colorful feathers and a singing beak in the garden."], ["The Pot", "Black, round clay pot, cooking the broth right on time."], ["The Clock", "Two hands that go around and tell us the right time."], ["The Ball", "Round and bouncy, it rolls around every corner."], ["The Water Jug", "Fresh, round clay jug, keeping water deep inside."], ["The Bicycle", "With chain and handlebars, it takes you through the neighborhood."], ["The Train", "Iron centipede that whistles and travels along the tracks."], ["The Rose", "Red, fresh, and fragrant, well guarded by thorns."], ["The Cat", "Fine whiskers and a meow as it passes, likes the sun to rest."], ["The Candle", "It melts little by little while lighting up the little room."], ["The Ring", "Gold ring on the finger, a symbol of fearless love."], ["The Cloud", "White cotton in the sky that lets comfort fall."], ["The Mango", "Yellow and sweet, it drips right down your little arm."], ["The Flag", "Cloth in the wind on the pole that links us to our homeland."], ["The Donkey", "Long ears and slow pace, carries firewood at all times."], ["The Broom", "Long stick with bristles that gathers up all the crumbs."], ["The Book", "Pages full of stories that hold a thousand memories."], ["The Frog", "Bulging eyes and wet skin, hops cheerfully by the stream."], ["The Rocket", "Spark of fire that flies and fills us with colors."], ["The Piñata", "Seven paper points, full of honey-sweet treats."], ["The Clown", "Red nose and big shoes, makes you laugh from the heart."], ["The Cup", "Little porcelain ear for the morning coffee."], ["The Shoe", "One left and one right, they protect the well-made foot."], ["The Hammock", "Hung from two posts, it rocks dreams and hopes."], ["The Corn", "Tender cob on a stick, a sweet bite like no other."], ["The Turtle", "She carries her house on her back and walks very calmly."], ["The Lighthouse", "Tall tower facing the sea that turns to warn."], ["The Lottery", "With beans and cardboard, everyone wins wholeheartedly."]];
const DEF = [
  ['El Gallo', 'Quiquiriquí en la mañana, el reloj de la ventana.'],
  ['La Abuela', 'Cabello blanco y bastón, la que da la bendición.'],
  ['El Comal', 'Donde la masa se dora y el aroma nos enamora.'],
  ['La Luna', 'El farol de los enamorados.'],
  ['El Sombrero', 'Con su ala ancha da sombra y al viajero siempre adorna.'],
  ['La Guitarra', 'Seis cuerdas tiene su panza, suena en serenata y danza.'],
  ['El Nopal', 'Verde y lleno de espinas, da tunas rojas y finas.'],
  ['La Escalera', 'Súbeme paso a pasito, no quieras pegar brinquitos.'],
  ['El Sol', 'La cobija de los pobres.'],
  ['La Campana', 'Din, don, dan en el cielo, llama a misa a todo el pueblo.'],
  ['El Pescado', 'Nada en el río sin parar, con escamas para brillar.'],
  ['La Maceta', 'De barro o de color, siempre carga una flor.'],
  ['El Paraguas', 'Para el sol y para el agua.'],
  ['La Estrella', 'La guía de los marinos.'],
  ['El Tambor', 'Con dos palitos retumba y al desfile siempre alumbra.'],
  ['La Sandía', 'Verde por fuera, roja por dentro, semillas negras en el centro.'],
  ['El Barco', 'Sobre las olas navega y al puerto seguro llega.'],
  ['La Corona', 'Picos de oro y rubíes para reyes y reinas felices.'],
  ['El Perro', 'Fiel amigo que mueve la cola y nunca te deja a solas.'],
  ['La Botella', 'De vidrio o de cristal, guarda el agua del manantial.'],
  ['El Árbol', 'Tronco fuerte y hojas verdes, sombra fresca si te pierdes.'],
  ['La Mano', 'Cinco dedos que saludan y al trabajo siempre ayudan.'],
  ['El Corazón', 'Late que late en el pecho, por cariño bien hecho.'],
  ['La Llave', 'Chiquita y de metal, abre la puerta principal.'],
  ['El Volcán', 'Cono gigante en la sierra que escupe humo a la tierra.'],
  ['La Silla', 'Cuatro patas y un respaldo pa\' sentarse bien descansado.'],
  ['El Pájaro', 'Plumas de colores y pico cantarín en el jardín.'],
  ['La Olla', 'De barro negro y panzona, cocina el caldo a la hora.'],
  ['El Reloj', 'Dos agujas que dan vuelta y nos dicen la hora correcta.'],
  ['La Pelota', 'Redonda y saltarina, rueda por toda la esquina.'],
  ['El Cántaro', 'De barro fresco y redondo, guarda agua en el fondo.'],
  ['La Bicicleta', 'Con cadena y manubrio, te lleva al barrio y al suburbio.'],
  ['El Tren', 'Ciempiés de hierro que pita y por las vías transita.'],
  ['La Rosa', 'Roja, fresca y perfumada, con espinas bien guardada.'],
  ['El Gato', 'Bigotes finos y miau al pasar, le gusta el sol para descansar.'],
  ['La Vela', 'Se derrite despacito mientras alumbra el cuartito.'],
  ['El Anillo', 'Aro de oro en el dedo, símbolo de amor sin miedo.'],
  ['La Nube', 'Algodón blanco en el cielo que deja caer el consuelo.'],
  ['El Mango', 'Amarillo y dulcecito, te chorrea hasta el bracito.'],
  ['La Bandera', 'Tela al viento en el asta que a la patria nos enlaza.'],
  ['El Burro', 'Orejas largas y paso lento, carga leña en todo momento.'],
  ['La Escoba', 'Palo largo con espigas que junta todas las migas.'],
  ['El Libro', 'Páginas llenas de historias que guardan mil memorias.'],
  ['La Rana', 'Ojos saltones y piel mojada, salta alegre en la quebrada.'],
  ['El Cohete', 'Chispa de fuego que vuela y de colores nos llena.'],
  ['La Piñata', 'Siete picos de papel, llena de dulces de miel.'],
  ['El Payaso', 'Nariz roja y zapatón, hace reír de corazón.'],
  ['La Taza', 'Orejita de porcelana pa\'l café de la mañana.'],
  ['El Zapato', 'Uno izquierdo y uno derecho, cuidan el pie bien hecho.'],
  ['La Hamaca', 'Colgada de dos horcones, mece sueños y ilusiones.'],
  ['El Elote', 'Mazorca tierna en el palo, bocado dulce y sin igual.'],
  ['La Tortuga', 'Su casa lleva en la espalda y camina muy calmada.'],
  ['El Faro', 'Torre alta frente al mar que gira para avisar.'],
  ['La Lotería', 'Con frijoles y cartón, todos ganan de corazón.']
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
