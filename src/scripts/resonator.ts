import { el, path, power, sci, track } from "./plot";

const root = document.querySelector<HTMLElement>("[data-resonator]");
if (root) init(root);

function init(root: HTMLElement) {
  const F0 = 6e9; // Hz
  const TANH = Math.tanh((6.62607015e-34 * F0) / (2 * 1.380649e-23 * 0.01));
  const N_CRIT = 10; // photon number where two-level systems begin to saturate
  const FIXED = 2e-7; // loss that does not depend on power

  const box = { l: 44, r: 430, t: 14, b: 236 };
  const get = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const input = (k: string) => get<HTMLInputElement>(`[data-in="${k}"]`);

  const qi = (n: number, tls: number) => 1 / ((tls * TANH) / Math.sqrt(1 + n / N_CRIT) + FIXED);
  const dB = (df: number, i: number, c: number) => {
    // S21 = 1 - (Ql/Qc) / (1 + 2i Ql df/f0)
    const l = 1 / (1 / i + 1 / c);
    const x = (2 * l * df) / F0, k = l / c, d = 1 + x * x;
    return 20 * Math.log10(Math.hypot(1 - k / d, (k * x) / d));
  };

  // Transmission plot
  const SPAN = 120e3; // Hz either side
  const FLOOR = -40;
  const dip = get<SVGSVGElement>("[data-dip]");
  const fx = (df: number) => box.l + ((df + SPAN) / (2 * SPAN)) * (box.r - box.l);
  const fy = (v: number) => box.t + (Math.min(0, Math.max(FLOOR, v)) / FLOOR) * (box.b - box.t);
  for (const v of [0, -10, -20, -30, -40]) {
    el(dip, "line", { class: "grid", x1: box.l, x2: box.r, y1: fy(v), y2: fy(v) });
    el(dip, "text", { x: box.l - 8, y: fy(v) + 4, "text-anchor": "end" }, String(v).replace("-", "−"));
  }
  for (const v of [-100, -50, 0, 50, 100]) {
    el(dip, "text", { x: fx(v * 1e3), y: box.b + 18, "text-anchor": "middle" }, String(v).replace("-", "−"));
  }
  el(dip, "text", { x: (box.l + box.r) / 2, y: box.b + 38, "text-anchor": "middle" }, "Offset from resonance (kHz)");
  const dipLine = el(dip, "path", { class: "line" });
  const dipCross = el(dip, "line", { class: "cross", y1: box.t, y2: box.b, visibility: "hidden" });
  const dipDot = el(dip, "circle", { class: "dot", r: 5, visibility: "hidden" });
  const dipTip = el(dip, "text", { class: "tip", visibility: "hidden" });

  // Quality factor plot
  const loss = get<SVGSVGElement>("[data-loss]");
  const lx = (e: number) => box.l + ((e + 1) / 8) * (box.r - box.l);
  const ly = (q: number) => box.b - ((Math.log10(q) - 5) / 2) * (box.b - box.t);
  for (const e of [5, 6, 7]) {
    el(loss, "line", { class: "grid", x1: box.l, x2: box.r, y1: ly(10 ** e), y2: ly(10 ** e) });
    el(loss, "text", { x: box.l - 8, y: ly(10 ** e) + 4, "text-anchor": "end" }, power(e));
  }
  for (const e of [0, 2, 4, 6]) {
    el(loss, "text", { x: lx(e), y: box.b + 18, "text-anchor": "middle" }, power(e));
  }
  el(loss, "text", { x: (box.l + box.r) / 2, y: box.b + 38, "text-anchor": "middle" }, "Mean photon number");
  el(loss, "line", { class: "ref", x1: lx(0), x2: lx(0), y1: box.t, y2: box.b });
  el(loss, "text", { x: lx(0) + 8, y: box.t + 10 }, "1 photon");
  const lossLine = el(loss, "path", { class: "line" });
  const lossCross = el(loss, "line", { class: "cross", y1: box.t, y2: box.b, visibility: "hidden" });
  const lossDot = el(loss, "circle", { class: "dot", r: 6 });
  const lossTip = el(loss, "text", { class: "tip", visibility: "hidden" });

  const photons = (n: number) => (n < 10 ? n.toFixed(1) : n < 1e4 ? Math.round(n).toLocaleString("en-US") : sci(n));
  let now = { n: 1, tls: 2e-6, qc: 2e5, qi: 1e6 };

  function draw() {
    const n = 10 ** input("n").valueAsNumber;
    const tls = 10 ** input("tls").valueAsNumber;
    const qc = 10 ** input("qc").valueAsNumber;
    now = { n, tls, qc, qi: qi(n, tls) };
    const ql = 1 / (1 / now.qi + 1 / qc);

    // Sample densely around the centre so that narrow dips stay smooth.
    const w = F0 / ql / 6, top = Math.asinh(SPAN / w);
    const pts: [number, number][] = [];
    for (let k = -160; k <= 160; k++) {
      const df = w * Math.sinh((k / 160) * top);
      pts.push([fx(df), fy(dB(df, now.qi, qc))]);
    }
    dipLine.setAttribute("d", path(pts));

    lossLine.setAttribute("d", path(Array.from({ length: 81 }, (_, k) => {
      const e = -1 + k / 10;
      return [lx(e), ly(qi(10 ** e, tls))] as [number, number];
    })));
    lossDot.setAttribute("cx", String(lx(Math.log10(n))));
    lossDot.setAttribute("cy", String(ly(now.qi)));

    get("[data-out=n]").textContent = photons(n);
    get("[data-out=tls]").textContent = sci(tls);
    get("[data-out=qc]").textContent = sci(qc);
    input("n").setAttribute("aria-valuetext", photons(n));
    input("tls").setAttribute("aria-valuetext", sci(tls));
    input("qc").setAttribute("aria-valuetext", sci(qc));
    get("[data-num=qi]").textContent = sci(now.qi);
    get("[data-num=qc]").textContent = sci(qc);
    get("[data-num=ql]").textContent = sci(ql);
    const bw = F0 / ql / 1e3;
    get("[data-num=bw]").textContent = `${bw >= 10 ? bw.toFixed(0) : bw.toFixed(1)} kHz`;

    get("[data-table]").replaceChildren(...[-1, 0, 1, 2, 3, 4, 5, 6, 7].map((e) => {
      const tr = document.createElement("tr");
      for (const t of [e < 0 ? "0.1" : (10 ** e).toLocaleString("en-US"), sci(qi(10 ** e, tls))]) {
        const td = document.createElement("td");
        td.textContent = t;
        tr.append(td);
      }
      return tr;
    }));
  }

  const hide = (...els: SVGElement[]) => els.forEach((e) => e.setAttribute("visibility", "hidden"));
  const place = (cross: SVGElement, tip: SVGElement, x: number, y: number, text: string) => {
    cross.setAttribute("x1", String(x)); cross.setAttribute("x2", String(x)); cross.setAttribute("visibility", "visible");
    const left = x > (box.l + box.r) / 2;
    tip.setAttribute("x", String(x + (left ? -10 : 10)));
    tip.setAttribute("y", String(Math.min(box.b - 8, Math.max(box.t + 26, y - 10))));
    tip.setAttribute("text-anchor", left ? "end" : "start");
    tip.textContent = text;
    tip.setAttribute("visibility", "visible");
  };
  track(dip, (x) => {
    if (x < box.l || x > box.r) return hide(dipCross, dipDot, dipTip);
    const df = ((x - box.l) / (box.r - box.l)) * 2 * SPAN - SPAN;
    const v = dB(df, now.qi, now.qc);
    dipDot.setAttribute("cx", String(x)); dipDot.setAttribute("cy", String(fy(v))); dipDot.setAttribute("visibility", "visible");
    place(dipCross, dipTip, x, fy(v), `${v.toFixed(1)} dB at ${(df / 1e3).toFixed(0)} kHz`.replaceAll("-", "−"));
  }, () => hide(dipCross, dipDot, dipTip));
  track(loss, (x) => {
    if (x < box.l || x > box.r) return hide(lossCross, lossTip);
    const n = 10 ** (((x - box.l) / (box.r - box.l)) * 8 - 1);
    const q = qi(n, now.tls);
    place(lossCross, lossTip, x, ly(q), `${sci(q)} at ${photons(n)} photons`);
  }, () => hide(lossCross, lossTip));

  for (const k of ["n", "tls", "qc"]) input(k).addEventListener("input", draw);
  draw();
}
