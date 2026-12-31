import type { DriverInput } from '../sim/car';

/**
 * Menüs mit der Fernsteuerung bedienen: Lenkrad wählt, Gas bestätigt, Bremse geht
 * zurück. Nach jedem Schritt muss der Hebel erst wieder in die Mitte.
 */
export class RadioNav {
  private steerArmed = false;
  private triggerArmed = false;

  /** Bei jedem neuen Bildschirm, damit ein noch gezogener Gashebel nichts auslöst. */
  reset(): void {
    this.steerArmed = false;
    this.triggerArmed = false;
  }

  update(root: HTMLElement, input: DriverInput): void {
    if (Math.abs(input.steer) < 0.2) this.steerArmed = true;
    if (Math.abs(input.throttle) < 0.15) this.triggerArmed = true;
    const items = [...root.querySelectorAll<HTMLElement>('[data-nav]')];
    if (this.steerArmed && Math.abs(input.steer) > 0.55 && items.length) {
      this.steerArmed = false;
      const current = items.indexOf(document.activeElement as HTMLElement);
      const next = current < 0 ? 0 : (current + Math.sign(input.steer) + items.length) % items.length;
      items[next]!.focus();
    }
    if (this.triggerArmed && input.throttle > 0.6) {
      this.triggerArmed = false;
      const el = document.activeElement as HTMLElement | null;
      if (el && root.contains(el) && el.matches('[data-nav]')) el.click();
    } else if (this.triggerArmed && input.throttle < -0.6) {
      this.triggerArmed = false;
      root.querySelector<HTMLElement>('[data-back]')?.click();
    }
  }
}
