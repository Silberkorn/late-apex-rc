import type { DriverInput } from '../sim/car';

/** Halten am Anschlag blättert weiter: erste Pause, danach Abstand je Schritt, s */
const HOLD = 0.5;
const REPEAT = 0.18;

/** Ein geöffneter Wert (`data-edit`) wird mit dem Lenkrad geändert statt verlassen. */
export const isEditing = (el: Element | null): el is HTMLElement => el instanceof HTMLElement && el.dataset.editing !== undefined;
export const adjust = (el: HTMLElement, direction: 1 | -1): void => void el.dispatchEvent(new CustomEvent('adjust', { detail: direction }));

/** Was sich anwählen lässt; Verstecktes würde den Umlauf anhalten. */
export const navItems = (root: HTMLElement): HTMLElement[] => [...root.querySelectorAll<HTMLElement>('[data-nav]:not([hidden])')];

/**
 * Menüs mit der Fernsteuerung bedienen: Lenkrad wählt, Gas bestätigt, Bremse geht
 * zurück. Nach jedem Druck muss der Hebel erst wieder in die Mitte.
 */
export class RadioNav {
  private steerArmed = false;
  private triggerArmed = false;
  private wait = 0;

  /** Bei jedem neuen Bildschirm, damit ein noch gezogener Gashebel nichts auslöst. */
  reset(): void {
    this.steerArmed = false;
    this.triggerArmed = false;
  }

  update(root: HTMLElement, input: DriverInput, dt: number): void {
    const focused = document.activeElement as HTMLElement | null;
    const current = focused && root.contains(focused) && focused.matches('[data-nav]') ? focused : null;
    if (Math.abs(input.steer) < 0.2) {
      this.steerArmed = true;
      this.wait = 0;
    }
    if (Math.abs(input.throttle) < 0.15) this.triggerArmed = true;
    if (this.steerArmed && Math.abs(input.steer) > 0.55) {
      if (this.wait <= 0) {
        const first = this.wait === 0;
        this.wait = first ? HOLD : REPEAT;
        this.step(root, current, input.steer > 0 ? 1 : -1);
      }
      // Nie genau 0: Das steht für „war in der Mitte“.
      this.wait = this.wait - dt || -1e-6;
    }
    if (this.triggerArmed && input.throttle > 0.6) {
      this.triggerArmed = false;
      if (current?.dataset.edit !== undefined) current.toggleAttribute('data-editing');
      else current?.click();
    } else if (this.triggerArmed && input.throttle < -0.6) {
      this.triggerArmed = false;
      if (isEditing(current)) current.removeAttribute('data-editing');
      else root.querySelector<HTMLElement>('[data-back]')?.click();
    }
  }

  private step(root: HTMLElement, current: HTMLElement | null, direction: 1 | -1): void {
    if (isEditing(current)) return adjust(current, direction);
    const items = navItems(root);
    if (!items.length) return;
    items[current ? (items.indexOf(current) + direction + items.length) % items.length : 0]!.focus();
  }
}
