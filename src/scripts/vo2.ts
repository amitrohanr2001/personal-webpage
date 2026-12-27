import { Film, N } from "./vo2-model";
import { el, path, power, track } from "./plot";

const root = document.querySelector<HTMLElement>("[data-vo2]");
if (root) init(root);

function init(root: HTMLElement) {
  const LO = 56, HI = 80, STEP = 0.5;
  const get = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const slider = get<HTMLInputElement>("[data-t]");
  const sweepBtn = get<HTMLButtonElement>("[data-sweep]");
  const newBtn = get<HTMLButtonElement>("[data-new]");
  const canvas = get<HTMLCanvasElement>("[data-film]");
  canvas.width = canvas.height = N;
  const ctx = canvas.getContext("2d")!;
  const dark = matchMedia("(prefers-color-scheme: dark)");
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  // Plot frame
  const box = { l: 48, r: 510, t: 14, b: 284 };
  const svg = get<SVGSVGElement>("[data-loop]");
  const x = (t: number) => box.l + ((t - LO) / (HI - LO)) * (box.r - box.l);
  const y = (r: number) => box.b - (Math.log10(r) / 3.4) * (box.b - box.t);
  for (const e of [0, 1, 2, 3]) {
    el(svg, "line", { class: "grid", x1: box.l, x2: box.r, y1: y(10 ** e), y2: y(10 ** e) });
    el(svg, "text", { x: box.l - 8, y: y(10 ** e) + 4, "text-anchor": "end" }, power(e));
  }
  for (const t of [56, 60, 64, 68, 72, 76, 80]) el(svg, "text", { x: x(t), y: box.b + 18, "text-anchor": "middle" }, String(t));
  el(svg, "text", { x: (box.l + box.r) / 2, y: box.b + 40, "text-anchor": "middle" }, "Temperature (°C)");
  const heatLine = el(svg, "path", { class: "line", style: "stroke:var(--t-warm)" });
  const coolLine = el(svg, "path", { class: "line", style: "stroke:var(--t-cold)" });
  const cross = el(svg, "line", { class: "cross", y1: box.t, y2: box.b, visibility: "hidden" });
  const dot = el(svg, "circle", { class: "dot", r: 6, style: "fill:var(--ink)" });
  const tips = [0, 1].map(() => el(svg, "text", { class: "tip", visibility: "hidden" }));

  type Pt = [number, number];
  let film: Film;
  let heat: Pt[] = [], cool: Pt[] = [];
  let run = 0; // increases whenever earlier background work should stop

  function paint() {
    const css = getComputedStyle(root);
    const rgb = (v: string) => {
      ctx.fillStyle = css.getPropertyValue(v).trim();
      ctx.fillRect(0, 0, 1, 1);
      return ctx.getImageData(0, 0, 1, 1).data;
    };
    const on = rgb("--accent"), off = rgb("--wash");
    const img = ctx.createImageData(N, N);
    film.metal.forEach((m, i) => img.data.set(m ? on : off, i * 4));
    ctx.putImageData(img, 0, 0);
  }

  function show(t: number) {
    film.setTemperature(t);
    const r = film.resistance(t);
    paint();
    dot.setAttribute("cx", String(x(t)));
    dot.setAttribute("cy", String(y(r)));
    get("[data-out]").textContent = `${t.toFixed(1)} °C`;
    slider.setAttribute("aria-valuetext", `${t.toFixed(1)} degrees Celsius`);
    const rel = r >= 10 ? Math.round(r).toLocaleString("en-US") : r.toFixed(1);
    get("[data-readout]").textContent =
      `${Math.round(film.metalFraction * 100)}% of the film is metallic. Its resistance is ` +
      (rel === "1.0" ? "that of the pure metal." : `${rel} times that of the pure metal.`);
  }

  // Trace the full heating and cooling curves on a copy, a few points per frame.
  function traceLoop(source: Film) {
    const id = ++run;
    const copy = new Film();
    copy.field.set(source.field);
    const temps: [Pt[], number][] = [];
    heat = []; cool = [];
    for (let t = LO; t <= HI; t += STEP) temps.push([heat, t]);
    for (let t = HI; t >= LO; t -= STEP) temps.push([cool, t]);
    const work = () => {
      if (id !== run) return;
      const until = performance.now() + 10;
      while (temps.length && performance.now() < until) {
        const [curve, t] = temps.shift()!;
        copy.setTemperature(t);
        curve.push([t, copy.resistance(t)]);
      }
      heatLine.setAttribute("d", path(heat.map(([t, r]) => [x(t), y(r)])));
      coolLine.setAttribute("d", path(cool.map(([t, r]) => [x(t), y(r)])));
      if (temps.length) requestAnimationFrame(work);
    };
    work();
  }

  function newFilm() {
    film = new Film();
    slider.value = String(LO);
    traceLoop(film);
    show(LO);
  }

  let sweeping = 0;
  function stopSweep() {
    cancelAnimationFrame(sweeping);
    sweeping = 0;
    sweepBtn.textContent = "Heat, then cool";
  }
  function sweep() {
    if (sweeping) return stopSweep();
    sweepBtn.textContent = "Stop";
    film.metal.fill(0);
    const span = still.matches ? 16000 : 9000;
    let t0: number | undefined, last = -1;
    const step = (now: number) => {
      t0 ??= now;
      const p = Math.min(1, (now - t0) / span);
      const grid = still.matches ? 2 : 0.25;
      const t = Math.round((LO + (HI - LO) * (p < 0.5 ? 2 * p : 2 - 2 * p)) / grid) * grid;
      if (t !== last) { last = t; slider.value = String(t); show(t); }
      if (p < 1) sweeping = requestAnimationFrame(step);
      else stopSweep();
    };
    sweeping = requestAnimationFrame(step);
  }

  slider.addEventListener("input", () => { if (sweeping) stopSweep(); show(slider.valueAsNumber); });
  sweepBtn.addEventListener("click", sweep);
  newBtn.addEventListener("click", () => { if (sweeping) stopSweep(); newFilm(); });
  dark.addEventListener("change", paint);

  const hide = () => [cross, ...tips].forEach((e) => e.setAttribute("visibility", "hidden"));
  track(svg, (px) => {
    const t = LO + Math.round((((px - box.l) / (box.r - box.l)) * (HI - LO)) / STEP) * STEP;
    const h = heat.find((p) => p[0] === t), c = cool.find((p) => p[0] === t);
    if (t < LO || t > HI || !h || !c) return hide();
    cross.setAttribute("x1", String(x(t))); cross.setAttribute("x2", String(x(t))); cross.setAttribute("visibility", "visible");
    // The curves leave two corners empty: top right and bottom left.
    const corner = t > 70 ? { x: box.l + 10, y: box.b - 34, a: "start" } : { x: box.r, y: box.t + 26, a: "end" };
    const f = (r: number) => (r >= 10 ? Math.round(r).toLocaleString("en-US") : r.toFixed(1));
    [`Heating ${f(h[1])}`, `Cooling ${f(c[1])}`].forEach((text, k) => {
      tips[k].textContent = `${text} at ${t} °C`;
      tips[k].setAttribute("x", String(corner.x));
      tips[k].setAttribute("y", String(corner.y + k * 20));
      tips[k].setAttribute("text-anchor", corner.a);
      tips[k].setAttribute("visibility", "visible");
    });
  }, hide);

  newFilm();
}
