import { items, loading, ROOM, FRIDGE, type Rect } from "../data/lab";
import { stages, rfPath, THICK, LOADER, bellowsPath, bellowsFolds, formatTemp, stageColor, attenuators } from "../data/fridge";

const root = document.querySelector<HTMLElement>("[data-lab]");
if (root) init(root);

function init(root: HTMLElement) {
  const all = <T extends Element>(s: string) => [...root.querySelectorAll<T>(s)];
  const one = <T extends Element>(s: string) => root.querySelector<T>(s)!;
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  const stacked = matchMedia("(max-width: 960px)");

  const box = one<HTMLElement>("[data-stage-box]");
  const scene = one<SVGSVGElement>("[data-scene]");
  const side = one<HTMLElement>("[data-side]");
  const back = one<HTMLButtonElement>("[data-back]");
  const tip = one<HTMLElement>("[data-tip]");
  const openers = all<HTMLButtonElement>("[data-open]");
  const things = all<SVGGElement>(".thing");
  const cables = all<SVGPathElement>(".cable");

  // --- Camera --------------------------------------------------------------
  // The view box always has the shape of the stage. On wide screens the side
  // panel covers the right 40%, so a selected thing is centred in the rest.
  interface Shot { rect: Rect; free: number }
  const shotFor = (rect: Rect, room = false): Shot => ({ rect, free: room || stacked.matches ? 1 : 0.6 });
  let to = shotFor(ROOM, true), t = 1, raf = 0;

  const frame = ({ rect, free }: Shot) => {
    const W = box.clientWidth, H = box.clientHeight;
    const s = Math.min((W * free) / rect.w, H / rect.h); // px per unit
    // Centre of the picture, in scene units.
    return { s, x: rect.x + rect.w / 2 + (W * (1 - free)) / 2 / s, y: rect.y + rect.h / 2 };
  };
  let from = frame(to), live = from;
  function look() {
    const a = from, b = frame(to), W = box.clientWidth, H = box.clientHeight;
    const k = t * t * (3 - 2 * t);
    const s = a.s * (b.s / a.s) ** k; // px per unit
    // Move the centre in step with the zoom, so the target does not drift.
    const m = Math.abs(b.s - a.s) < 1e-6 ? k : (1 / a.s - 1 / s) / (1 / a.s - 1 / b.s);
    live = { s, x: a.x + (b.x - a.x) * m, y: a.y + (b.y - a.y) * m };
    scene.setAttribute("viewBox", `${live.x - W / 2 / s} ${live.y - H / 2 / s} ${W / s} ${H / s}`);
    if (root.classList.contains("open")) placeTabs();
  }
  function fly(shot: Shot, ms = 950) {
    cancelAnimationFrame(raf);
    from = live; to = shot; t = 0;
    let t0: number | undefined;
    const step = (now: number) => {
      t0 ??= now;
      t = still.matches ? 1 : Math.min(1, (now - t0) / ms);
      look();
      if (t < 1) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  new ResizeObserver(() => {
    to = shotFor(current === "fridge" ? inside() : to.rect, to.rect === ROOM);
    look();
  }).observe(box);

  // --- Selecting things ----------------------------------------------------
  // The open fridge needs room for the plate labels on its right.
  // On small screens the text is relatively larger, and the Back button sits above.
  // Sample loading looks at the lower half, down to the loader's wheels.
  let view = 0;
  const inside = (): Rect => {
    const [w, above] = stacked.matches ? [690, 110] : [600, 13];
    const [top, bottom] = view === 3 ? [385, LOADER.floor + 6] : [0, 823];
    const y = view === 3 && !stacked.matches ? top : top - above;
    return { x: FRIDGE.x + 30 * FRIDGE.s, y: FRIDGE.y + y * FRIDGE.s, w: w * FRIDGE.s, h: (bottom - y) * FRIDGE.s };
  };
  let current: string | null = null;
  let timer = 0;

  function select(id: string | null, opener?: HTMLElement) {
    if (id === current) return;
    const last = current;
    current = id;
    showView(0);
    clearTimeout(timer);
    tip.hidden = true;
    root.dataset.view = id ? "item" : "room";
    back.hidden = side.hidden = !id;
    openers.forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.open === id)));
    things.forEach((g) => g.classList.toggle("sel", g.dataset.item === id));
    cables.forEach((c) => c.classList.toggle("hot", !!id && id !== "fridge" && c.dataset.links!.split(" ").includes(id)));
    all<HTMLElement>("[data-item-panel]").forEach((p) => (p.hidden = p.dataset.itemPanel !== id));
    root.classList.remove("inside", "open");
    showPart(null);

    if (!id) {
      fly(shotFor(ROOM, true));
      openers.find((b) => b.dataset.open === last)?.focus({ preventScroll: true });
      return;
    }
    side.scrollTop = 0;
    if (id === "fridge") {
      // Move in, then take the cans off.
      fly(shotFor(inside()), 1100);
      const wait = still.matches ? 0 : 750;
      timer = window.setTimeout(() => {
        root.classList.add("open");
        timer = window.setTimeout(() => { root.classList.add("inside"); placeTabs(); }, still.matches ? 0 : 1500);
      }, wait);
    } else {
      fly(shotFor(items.find((i) => i.id === id)!.view));
    }
    one<HTMLElement>(`[data-item-panel="${id}"] h3`).focus({ preventScroll: true });
    // Coming from the list below, bring the drawing back into sight.
    if (opener && box.getBoundingClientRect().top < 0) {
      root.scrollIntoView({ block: "start", behavior: still.matches ? "auto" : "smooth" });
    }
  }

  openers.forEach((b) => b.addEventListener("click", () => select(b.dataset.open!, b)));
  back.addEventListener("click", () => select(null));
  root.addEventListener("keydown", (e) => { if (e.key === "Escape" && current) select(null); });
  things.forEach((g) => {
    const id = g.dataset.item!;
    const name = items.find((i) => i.id === id)!.name;
    g.addEventListener("click", () => select(id));
    g.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse" || id === current) return void (tip.hidden = true);
      const r = box.getBoundingClientRect();
      tip.textContent = id === "fridge" ? "Open the fridge" : name;
      tip.hidden = false;
      const x = Math.min(e.clientX - r.left + 14, r.width - tip.offsetWidth - 8);
      tip.style.transform = `translate(${x}px, ${Math.max(8, e.clientY - r.top - 38)}px)`;
    });
    g.addEventListener("pointerleave", () => (tip.hidden = true));
  });

  // --- Inside the fridge: plates -------------------------------------------
  const tabs = all<HTMLButtonElement>("[data-tab]");
  const infos = all<HTMLElement>("[data-panel]");
  const plates = all<SVGGElement>(".plate");
  let plate = 5;

  function placeTabs() {
    const left = `${(FRIDGE.x + 464 * FRIDGE.s - live.x) * live.s + box.clientWidth / 2}px`;
    const top = (y: number) => (FRIDGE.y + y * FRIDGE.s - live.y) * live.s + box.clientHeight / 2;
    tabs.forEach((b, i) => {
      b.style.left = left;
      b.style.top = `${top(stages[i].y + THICK / 2)}px`;
    });
    // Keep the two loader labels apart when the bellows is squeezed up.
    const valveAt = top(LOADER.valve + 10), mid = (LOADER.bellows + LOADER.flange + sinks()) / 2;
    const bellowsAt = Math.max(top(mid), valveAt + 26);
    for (const [m, y] of [[markValve, valveAt], [markBellows, bellowsAt]] as const) { m.style.left = left; m.style.top = `${y}px`; }
    bellowsLine.setAttribute("d", `M320 ${mid}L464 ${LOADER.valve + 10 + (bellowsAt - valveAt) / live.s / FRIDGE.s}`);
  }
  function showPlate(i: number) {
    plate = Math.max(0, Math.min(stages.length - 1, i));
    tabs.forEach((b, k) => b.classList.toggle("on", k === plate));
    infos.forEach((p, k) => p.classList.toggle("on", k === plate));
    plates.forEach((p) => p.classList.toggle("on", Number(p.dataset.stage) === plate));
    one<HTMLButtonElement>('[data-step="-1"]').disabled = plate === 0;
    one<HTMLButtonElement>('[data-step="1"]').disabled = plate === stages.length - 1;
  }
  const pick = (i: number) => { showView(0); showPlate(i); };
  tabs.forEach((b, i) => b.addEventListener("click", () => pick(i)));
  plates.forEach((p) => p.addEventListener("click", () => { if (root.classList.contains("inside")) pick(Number(p.dataset.stage)); }));
  all<HTMLButtonElement>("[data-step]").forEach((b) => b.addEventListener("click", () => showPlate(plate + Number(b.dataset.step))));

  // --- Inside the fridge: Stages / Components / Wiring / Sample loading -----
  const views = all<HTMLButtonElement>("[data-view-tab]");
  function showView(k: number, focus = false) {
    views.forEach((b, i) => {
      b.setAttribute("aria-selected", String(i === k));
      b.tabIndex = i === k ? 0 : -1;
      one<HTMLElement>(`[data-pane="${i}"]`).hidden = i !== k;
    });
    if (k !== 1) showPart(null);
    if (focus) views[k].focus();
    if (k === view) return;
    const moved = k === 3 || view === 3;
    view = k;
    root.classList.toggle("loading", k === 3);
    if (moved) {
      restLoader();
      if (current === "fridge") fly(shotFor(inside()), 900);
    }
  }
  views.forEach((b, i) => {
    b.addEventListener("click", () => showView(i));
    b.addEventListener("keydown", (e) => {
      const d = e.key === "ArrowRight" ? 1 : e.key === "ArrowLeft" ? -1 : 0;
      if (d) { e.preventDefault(); showView((i + d + views.length) % views.length, true); }
    });
  });

  const partBtns = all<HTMLButtonElement>("[data-part-btn]");
  function showPart(id: string | null) {
    partBtns.forEach((b) => {
      const on = b.dataset.partBtn === id;
      b.setAttribute("aria-expanded", String(on));
      one<HTMLElement>(`#part-${b.dataset.partBtn}`).hidden = !on;
    });
    all<SVGElement>(".fridge-body [data-part]").forEach((g) => g.classList.toggle("dim", !!id && g.dataset.part !== id));
  }
  partBtns.forEach((b) => b.addEventListener("click", () => showPart(b.getAttribute("aria-expanded") === "true" ? null : b.dataset.partBtn!)));

  // --- Sample loading ------------------------------------------------------
  // lift: 0 probe down in the bellows, 1 docked. gate: 0 shut, 1 open.
  interface Rig { lift: number; gate: number; vac: number; temp: number }
  const rigs: Rig[] = [
    { lift: 0, gate: 0, vac: 0, temp: 300 },
    { lift: 0, gate: 0, vac: 1, temp: 300 },
    { lift: 0, gate: 1, vac: 1, temp: 300 },
    { lift: 0.96, gate: 1, vac: 1, temp: 4 },
    { lift: 1, gate: 1, vac: 1, temp: 1 },
    { lift: 1, gate: 1, vac: 1, temp: 0.008 },
  ];
  // Climb with a stop at each shield: [time, lift, sample temperature].
  const climb = [[0, 0, 300], [0.2, 0.3, 300], [0.34, 0.3, 50], [0.52, 0.6, 50], [0.66, 0.6, 4], [0.86, 0.96, 4], [1, 0.96, 4]];

  const probe = one<SVGGElement>(".probe");
  const bellows = one<SVGPathElement>("[data-bellows]"), folds = one<SVGPathElement>("[data-folds]");
  const bellowsLine = one<SVGPathElement>("[data-bellows-line]");
  const gate = one<SVGRectElement>("[data-gate]");
  const markValve = one<HTMLElement>('[data-mark="valve"]'), markBellows = one<HTMLElement>('[data-mark="bellows"]');
  const loadBtn = one<HTMLButtonElement>("[data-load]");
  const loadSay = one<HTMLElement>("[data-load-status]");
  const loadIntro = loadSay.textContent!;
  const loadSteps = all<HTMLButtonElement>("[data-load-step]");
  let rig = rigs[5], run = 0;
  function sinks() { return (1 - rig.lift) * LOADER.travel; }

  function drawRig(r: Rig) {
    rig = r;
    const flange = LOADER.flange + sinks();
    probe.setAttribute("transform", `translate(0 ${sinks()})`);
    bellows.setAttribute("d", bellowsPath(flange));
    folds.setAttribute("d", bellowsFolds(flange));
    gate.setAttribute("transform", `translate(${90 * r.gate} 0)`);
    root.querySelector<SVGGElement>(".lab .fridge-body")!.style.setProperty("--sample", stageColor(r.temp));
    one("[data-valve-state]").textContent = r.gate > 0.5 ? "open" : "closed";
    one("[data-bellows-state]").textContent = r.vac > 0.95 ? "vacuum" : r.vac > 0.05 ? "pumping" : "air";
    if (root.classList.contains("open")) placeTabs();
  }
  function markStep(i: number | null) {
    loadSteps.forEach((b, k) => (k === i ? b.setAttribute("aria-current", "step") : b.removeAttribute("aria-current")));
    loadSay.textContent = i === null ? loadIntro : loading[i].text;
  }
  function restLoader() {
    run++;
    loadBtn.disabled = false;
    drawRig(rigs[5]);
    markStep(null);
  }

  /** Animate from the present state to a step. Resolves false if something else took over. */
  function toStep(i: number, ms: number): Promise<boolean> {
    const mine = run, a = rig, b = rigs[i];
    const climbing = i === 3 && a.lift === 0 && a.gate === 1;
    markStep(i);
    return new Promise((done) => {
      if (still.matches) { drawRig(b); return done(true); }
      let t0: number | undefined;
      const step = (now: number) => {
        if (mine !== run) return done(false);
        t0 ??= now;
        const p = Math.min(1, (now - t0) / ms);
        // The probe never moves through a closed valve: it leaves first and enters last.
        const early = ease(p / 0.6), late = ease((p - 0.4) / 0.6), all = ease(p);
        const down = b.lift < a.lift, both = a.gate !== b.gate && a.lift !== b.lift;
        let lift = a.lift + (b.lift - a.lift) * (both ? (down ? ease(p / 0.7) : ease((p - 0.3) / 0.7)) : all);
        const shut = both ? (down ? ease((p - 0.7) / 0.3) : ease(p / 0.3)) : all;
        let temp = mix(a.temp, b.temp, both && !down ? late : both ? early : p);
        if (climbing) {
          const k = Math.max(1, climb.findIndex(([at]) => at >= p));
          const [p0, l0, T0] = climb[k - 1], [p1, l1, T1] = climb[k], q = (p - p0) / (p1 - p0);
          lift = l0 + (l1 - l0) * ease(q);
          temp = mix(T0, T1, q);
        } else if (i === 4 && !down) {
          // Push home until the connectors mate, then settle back a little.
          lift = p < 0.6 ? a.lift + (1.014 - a.lift) * ease(p / 0.6) : 1.014 - 0.014 * ease((p - 0.6) / 0.4);
        }
        drawRig(p < 1 ? { lift, temp, gate: a.gate + (b.gate - a.gate) * shut, vac: a.vac + (b.vac - a.vac) * all } : b);
        if (p < 1) requestAnimationFrame(step); else done(true);
      };
      requestAnimationFrame(step);
    });
  }
  const pause = (ms: number) => {
    const mine = run;
    return new Promise<boolean>((done) => setTimeout(() => done(mine === run), ms));
  };

  loadSteps.forEach((b, i) => b.addEventListener("click", () => { run++; loadBtn.disabled = false; toStep(i, 1800); }));
  loadBtn.addEventListener("click", async () => {
    run++;
    loadBtn.disabled = true;
    const plan = [[0, 1800, 2200], [1, 2200, 900], [2, 1000, 1500], [3, 5500, 200], [4, 1800, 1500], [5, 2500, 0]];
    for (const [i, ms, hold] of plan) {
      if (!(await toStep(i, ms))) return;
      if (!(await pause(still.matches ? 2500 : hold))) return;
    }
    loadBtn.disabled = false;
  });

  // --- Thermal photons on the input line -----------------------------------
  const base = stages.map((s) => s.temp);
  let temps = [...base];
  const db: Record<number, number> = { ...attenuators };
  const HF_OVER_K = (6.62607015e-34 * 6e9) / 1.380649e-23; // kelvin, at 6 GHz
  const bose = (T: number) => 1 / Math.expm1(HF_OVER_K / T);
  const fmt = (n: number) =>
    n >= 100 ? Math.round(n).toLocaleString("en-US")
    : n >= 1 ? n.toFixed(1)
    : n.toLocaleString("en-US", { maximumSignificantDigits: 1, maximumFractionDigits: 6 });

  function drawNoise() {
    let n = bose(temps[0]);
    const level = temps.map((T, i) => {
      const a = 10 ** ((db[i] ?? 0) / 10);
      return (n = n / a + (1 - 1 / a) * bose(T));
    });
    all<SVGTextElement>("[data-n]").forEach((e) => (e.textContent = fmt(level[Number(e.dataset.n)])));
    all<SVGGElement>("[data-db]").forEach((g) => {
      const i = Number(g.dataset.db);
      g.querySelector("[data-db-text]")!.textContent = db[i] ? `${db[i]} dB` : "none";
      g.setAttribute("aria-label", `Attenuator at ${formatTemp(base[i])}: ${db[i] ? `${db[i]} decibels` : "none"}. Press to change.`);
    });
    all<SVGElement>("[data-atten]").forEach((r) => (r.style.display = db[Number(r.dataset.atten)] ? "" : "none"));
  }
  all<SVGGElement>("[data-db]").forEach((g) => {
    const next = () => { const i = Number(g.dataset.db); db[i] = (db[i] + 10) % 40; drawNoise(); };
    g.addEventListener("click", next);
    g.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); next(); } });
  });

  // --- Cooldown ------------------------------------------------------------
  const coolBtn = one<HTMLButtonElement>("[data-cooldown]");
  const sendBtn = one<HTMLButtonElement>("[data-send]");
  const coolSay = one<HTMLElement>("[data-cool-status]");
  const pulseSay = one<HTMLElement>("[data-pulse-status]");
  const say = (e: HTMLElement, msg: string) => { if (e.textContent !== msg) e.textContent = msg; };
  const busy = (b: boolean) => (coolBtn.disabled = sendBtn.disabled = b);

  function drawTemps() {
    all<HTMLElement>("[data-temp]").forEach((e) => (e.textContent = formatTemp(temps[Number(e.dataset.temp)])));
    [...tabs, ...infos].forEach((e) => e.style.setProperty("--stage", stageColor(temps[Number(e.dataset.tab ?? e.dataset.panel)])));
    plates.forEach((p) => p.style.setProperty("--stage", stageColor(temps[Number(p.dataset.stage)])));
    drawNoise();
  }
  const ease = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  const mix = (a: number, b: number, x: number) => 10 ** (Math.log10(a) + (Math.log10(b) - Math.log10(a)) * ease(x));

  // The pulse tube takes everything below 50 K down to about 4 K. Only then can
  // the helium mixture condense and cool the lower three plates further.
  const tempsAt = (p: number) => {
    const first = p / 0.6, second = (p - 0.62) / 0.38;
    return base.map((goal, i) => {
      if (i === 0) return goal;
      if (i <= 2) return mix(300, goal, first * (i === 1 ? 1.35 : 1.1));
      return second <= 0 ? mix(300, 4, first - (i - 2) * 0.04) : mix(4, goal, second * (1.25 - (i - 3) * 0.1));
    });
  };
  coolBtn.addEventListener("click", () => {
    busy(true);
    const span = still.matches ? 0 : 9000;
    let t0: number | undefined;
    const step = (now: number) => {
      t0 ??= now;
      const p = span ? Math.min(1, (now - t0) / span) : 1;
      temps = p < 1 ? tempsAt(p) : [...base];
      drawTemps();
      say(coolSay,
        p < 0.6 ? "The pulse tube cools everything toward 4 K."
        : p < 1 ? "The helium mixture condenses and starts to circulate."
        : "Base temperature: 8 mK at the mixing chamber. A real cooldown takes about a day.");
      if (p < 1) requestAnimationFrame(step); else busy(false);
    };
    requestAnimationFrame(step);
  });

  // --- Microwave pulse -----------------------------------------------------
  const pulse = one<SVGGElement>(".pulse");
  const route = one<SVGPathElement>(".route");
  const len = route.getTotalLength();
  let toChip = 18;
  for (let k = 1; k <= 3; k++) toChip += Math.hypot(rfPath[k][0] - rfPath[k - 1][0], rfPath[k][1] - rfPath[k - 1][1]);

  sendBtn.addEventListener("click", () => {
    busy(true);
    pulse.style.display = "";
    const span = 9500;
    let t0: number | undefined, lastStop = -1;
    const step = (now: number) => {
      t0 ??= now;
      const p = Math.min(1, (now - t0) / span);
      // Linger at the chip for a tenth of the trip.
      const q = p < 0.45 ? p / 0.45 : p < 0.55 ? 1 : 1 + (p - 0.55) / 0.45;
      const pt = route.getPointAtLength(q <= 1 ? q * toChip : toChip + (q - 1) * (len - toChip));
      const down = q < 1;
      const level = Math.max(0, stages.findLastIndex((s) => pt.y >= s.y - 4));
      showPlate(level);
      const stop = down ? level : 11 - level;
      if (!still.matches || stop !== lastStop) pulse.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
      lastStop = stop;
      const size = down ? 1 - 0.09 * level : level <= 2 ? 1.25 : 0.55;
      pulse.querySelectorAll("circle").forEach((c, k) => c.setAttribute("r", String((k ? 7 : 17) * size)));
      const cut = db[level] ?? 0, name = stages[level].name;
      say(pulseSay,
        q === 1 ? "At the chip: the resonator takes in and reflects part of the signal."
        : down ? (cut ? `${name}: the attenuator takes off ${cut} dB of signal and noise.` : `${name}: on the way down.`)
        : level === 5 ? "Mixing chamber: the circulator passes the signal up and blocks noise coming down."
        : level > 2 ? `${name}: heading up with very little loss.`
        : level === 2 ? "4 K stage: the HEMT amplifier boosts the signal."
        : `${name}: on the way back to the instruments.`);
      if (p < 1) requestAnimationFrame(step);
      else { pulse.style.display = "none"; say(pulseSay, "Back in the rack, ready to compare with what went in."); busy(false); }
    };
    requestAnimationFrame(step);
  });

  drawTemps();
  drawRig(rig);
  showPlate(5);
  look();
}
