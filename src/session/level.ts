import type { Relief } from '../sim/relief';
import type { Car } from '../sim/car';

/** So weit vor den Enden gilt das Auto schon als auf der Brücke: Seine Vorderräder sind früher dort als die Mitte, m */
const RUN_UP = 0.5;
/** Wer von der Seite über das Geländer kommt, landet nur auf der Platte, wenn er mindestens so hoch ist, m */
const BELOW = 0.04;

/**
 * Merkt sich, ob ein Auto auf oder unter der Brücke ist. Hinauf geht es nur über die
 * Enden oder durch die Luft. So springt der Boden unter den Rädern nie um eine Etage.
 */
export class Level {
  onDeck = false;
  private inside = false;

  constructor(private readonly relief: Relief, private readonly car: Car) {}

  /** Boden unter dem Auto */
  readonly ground = (x: number, y: number): number => this.relief.height(x, y, this.onDeck);

  /** Nach dem Umsetzen des Autos: Hier steht es, ob oben oder unten, sagt der Aufrufer. */
  place(onDeck: boolean): void {
    this.onDeck = onDeck;
    this.inside = onDeck;
  }

  /** In jedem Bild vor dem Fahren aufrufen */
  update(): void {
    const { car, relief } = this;
    const at = relief.alongDeck(car.x, car.y);
    const inside = at !== null && at.along > -RUN_UP && at.along < at.length + RUN_UP;
    if (!inside) this.onDeck = false;
    else if (!this.onDeck) {
      const deck = relief.deckHeight(car.x, car.y);
      this.onDeck = deck === null ? relief.edgeAt(car) < 0 : !this.inside && car.z > deck - BELOW;
    }
    this.inside = inside;
  }
}
