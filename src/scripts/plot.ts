// Small helpers shared by the interactive plots.
const NS = "http://www.w3.org/2000/svg";

export function el(parent: Element, tag: string, attrs: Record<string, string | number>, text?: string) {
  const node = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, String(v));
  if (text !== undefined) node.textContent = text;
  parent.append(node);
  return node as SVGElement;
}

export const path = (pts: [number, number][]) =>
  pts.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");

const SUPS: Record<string, string> = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
export const power = (n: number) => (n === 0 ? "1" : n === 1 ? "10" : `10${[...String(n)].map((c) => SUPS[c]).join("")}`);

/** 1234567 -> "1.2 × 10⁶" */
export function sci(v: number) {
  let e = Math.floor(Math.log10(v));
  let m = v / 10 ** e;
  if (m >= 9.95) { m = 1; e += 1; }
  return `${m.toFixed(1)} × ${power(e)}`;
}

/** Calls move(x) with the pointer's position in viewBox units while it is over the plot. */
export function track(svg: SVGSVGElement, move: (x: number) => void, leave: () => void) {
  const at = (e: PointerEvent) => {
    const box = svg.getBoundingClientRect();
    move(((e.clientX - box.left) / box.width) * svg.viewBox.baseVal.width);
  };
  svg.addEventListener("pointermove", at);
  svg.addEventListener("pointerdown", at);
  svg.addEventListener("pointerleave", leave);
}
