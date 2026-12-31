import { locale } from '../i18n';

type Child = Node | string | null | false;
type Props = Record<string, unknown>;

const SVG_NS = 'http://www.w3.org/2000/svg';

function build(el: Element, props: Props, children: Child[]): void {
  for (const [key, value] of Object.entries(props)) {
    if (value === undefined || value === false || value === null) continue;
    if (key.startsWith('on') && typeof value === 'function') el.addEventListener(key.slice(2).toLowerCase(), value as EventListener);
    else el.setAttribute(key, value === true ? '' : String(value));
  }
  for (const c of children) if (c !== null && c !== false) el.append(c);
}

/** Kleiner Ersatz für ein UI-Framework: Element mit Attributen und Kindern. */
export function h<K extends keyof HTMLElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): HTMLElementTagNameMap[K] {
  const el = document.createElement(tag);
  build(el, props, children);
  return el;
}

export function svg<K extends keyof SVGElementTagNameMap>(tag: K, props: Props = {}, ...children: Child[]): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  build(el, props, children);
  return el;
}

export const number = (v: number, digits = 1): string => v.toLocaleString(locale(), { minimumFractionDigits: digits, maximumFractionDigits: digits });
