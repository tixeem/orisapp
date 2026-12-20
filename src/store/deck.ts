export type Card = { q: string; a: string };

/** Paquet de cartes transmis à l'écran de révision (évite de tout passer dans l'URL). */
let deck: { title: string; cards: Card[] } = { title: '', cards: [] };

export function setDeck(title: string, cards: Card[]) {
  deck = { title, cards };
}

export function getDeck() {
  return deck;
}
