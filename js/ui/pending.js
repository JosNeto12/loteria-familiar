// Baraja hecha en el Creador, lista para usarse al crear la siguiente sala (solo en memoria).
let deck = null;
export const setPendingDeck = d => { deck = d; };
export const takePendingDeck = () => { const d = deck; deck = null; return d; };
