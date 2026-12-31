import type { DriverInput } from '../sim/car';

/** Eine Eingabequelle. Weitere (z. B. Lenkrad mit Pedalen) müssen nur das hier liefern. */
export interface InputSource {
  readonly label: string;
  read(dt: number): DriverInput;
}
