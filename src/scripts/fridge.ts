import { stages, rfPath, formatTemp, stageColor, attenuators } from "../data/fridge";

const root = document.querySelector<HTMLElement>("[data-fridge]");
if (root) init(root);

function init(root: HTMLElement) {
  const all = <T extends Element>(sel: string) => [...root.querySelectorAll<T>(sel)];
  const one = <T extends Element>(sel: string) => root.querySelector<T>(sel)!;
  const still = matchMedia("(prefers-reduced-motion: reduce)");

  const tabs = all<HTMLButtonElement>("[data-tab]");
  const panels = all<HTMLElement>("[data-panel]");
  const plates = all<SVGGElement>("[data-stage]");
  const status = one<HTMLElement>("[data-status]");
  const cooldownBtn = one<HTMLButtonElement>("[data-cooldown]");
  const sendBtn = one<HTMLButtonElement>("[data-send]");
  const pulse = one<SVGGElement>(".pulse");
  const route = one<SVGPathElement>(".route");

  const base = stages.map((s) => s.temp);
  let temps = [...base];
  const db: Record<number, number> = { ...attenuators };

  const say = (msg: string) => { if (status.textContent !== msg) status.textContent = msg; };

  // --- Stage selection -----------------------------------------------------
  function select(i: number, focus = false) {
    tabs.forEach((t, k) => {
      t.setAttribute("aria-selected", String(k === i));
      t.tabIndex = k === i ? 0 : -1;
    });
    panels.forEach((p, k) => p.classList.toggle("on", k === i));
    plates.forEach((p) => p.classList.toggle("on", Number(p.dataset.stage) === i));
    if (focus) tabs[i].focus();
  }
  tabs.forEach((t, i) => {
    t.addEventListener("click", () => select(i));
    t.addEventListener("keydown", (e) => {
      const to = { ArrowDown: i + 1, ArrowUp: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      select((to + tabs.length) % tabs.length, true);
    });
  });
  plates.forEach((p) => p.addEventListener("click", () => select(Number(p.dataset.stage))));

  // --- Wiring choice -------------------------------------------------------
  const radios = all<HTMLInputElement>('input[name="line"]');
  const setMode = (m: string) => {
    root.dataset.mode = m;
    radios.forEach((r) => (r.checked = r.value === m));
  };
  radios.forEach((r) => r.addEventListener("change", () => setMode(r.value)));
  setMode(radios.find((r) => r.checked)?.value ?? "rf");

  // --- Thermal photons on the input line -----------------------------------
  const HF_OVER_K = (6.62607015e-34 * 6e9) / 1.380649e-23; // kelvin, at 6 GHz
  const bose = (t: number) => 1 / Math.expm1(HF_OVER_K / t);
  const LO = -5, HI = 4;

  function photons() {
    let n = bose(temps[0]);
    return temps.map((t, i) => {
      const a = 10 ** ((db[i] ?? 0) / 10);
      n = n / a + (1 - 1 / a) * bose(t);
      return n;
    });
  }
  const fmt = (n: number) =>
    n >= 100 ? Math.round(n).toLocaleString("en-US")
    : n >= 1 ? n.toFixed(1)
    : n.toLocaleString("en-US", { maximumSignificantDigits: 1, maximumFractionDigits: 6 });

  function drawNoise() {
    const n = photons();
    all<HTMLElement>("[data-dot]").forEach((d) => {
      const x = Math.min(HI, Math.max(LO, Math.log10(n[Number(d.dataset.dot)])));
      d.style.left = `${((x - LO) / (HI - LO)) * 100}%`;
    });
    all<HTMLOutputElement>("[data-n]").forEach((o) => (o.value = fmt(n[Number(o.dataset.n)])));
    const end = n[5];
    one<HTMLElement>("[data-verdict]").textContent =
      end < 0.1
        ? `About ${fmt(end)} thermal photons reach the device, so a single microwave photon stands out clearly.`
        : end < 1
          ? `About ${fmt(end)} thermal photons reach the device. That is enough to blur a single-photon measurement.`
          : `About ${fmt(end)} thermal photons reach the device. A single microwave photon would be lost in the noise.`;
    all<SVGRectElement>("[data-atten]").forEach((r) => {
      r.style.display = db[Number(r.dataset.atten)] ? "" : "none";
    });
  }
  all<HTMLSelectElement>("[data-db]").forEach((s) => {
    const i = Number(s.dataset.db);
    db[i] = Number(s.value);
    s.addEventListener("change", () => { db[i] = Number(s.value); drawNoise(); });
  });

  // --- Temperatures --------------------------------------------------------
  function drawTemps() {
    all<HTMLElement>("[data-temp]").forEach((e) => (e.textContent = formatTemp(temps[Number(e.dataset.temp)])));
    [...tabs, ...panels].forEach((e) => {
      e.style.setProperty("--stage", stageColor(temps[Number(e.dataset.tab ?? e.dataset.panel)]));
    });
    plates.forEach((p) => p.style.setProperty("--stage", stageColor(temps[Number(p.dataset.stage)])));
    drawNoise();
  }

  let busy = false;
  const setBusy = (b: boolean) => {
    busy = b;
    cooldownBtn.disabled = sendBtn.disabled = b;
  };
  const ease = (x: number) => { const c = Math.min(1, Math.max(0, x)); return c * c * (3 - 2 * c); };
  const mix = (a: number, b: number, x: number) => 10 ** (Math.log10(a) + (Math.log10(b) - Math.log10(a)) * ease(x));

  // The pulse tube takes everything below 50 K down to about 4 K. Only then can
  // the helium mixture condense and cool the lower three plates further.
  function tempsAt(p: number) {
    const first = p / 0.6;
    const second = (p - 0.62) / 0.38;
    return base.map((goal, i) => {
      if (i === 0) return goal;
      if (i <= 2) return mix(300, goal, first * (i === 1 ? 1.35 : 1.1));
      return second <= 0 ? mix(300, 4, first - (i - 2) * 0.04) : mix(4, goal, second * (1.25 - (i - 3) * 0.1));
    });
  }

  function cooldown() {
    if (busy) return;
    setBusy(true);
    const span = still.matches ? 0 : 9000;
    let t0: number | undefined;
    const step = (now: number) => {
      t0 ??= now;
      const p = span ? Math.min(1, (now - t0) / span) : 1;
      temps = p < 1 ? tempsAt(p) : [...base];
      drawTemps();
      say(
        p < 0.6 ? "The pulse tube cools everything toward 4 K."
        : p < 1 ? "The helium mixture condenses and starts to circulate."
        : "Base temperature: 10 mK at the mixing chamber.",
      );
      if (p < 1) requestAnimationFrame(step);
      else setBusy(false);
    };
    requestAnimationFrame(step);
  }
  cooldownBtn.addEventListener("click", cooldown);

  // --- Microwave pulse -----------------------------------------------------
  const len = route.getTotalLength();
  const bottom = (() => {
    // Distance along the route at which the signal passes the resonator.
    let d = 0;
    for (let k = 1; k <= 3; k++) d += Math.hypot(rfPath[k][0] - rfPath[k - 1][0], rfPath[k][1] - rfPath[k - 1][1]);
    return d + 18;
  })();

  function send() {
    if (busy) return;
    setBusy(true);
    setMode("rf");
    pulse.style.display = "";
    const span = 9500;
    let t0: number | undefined;
    let lastStop = -1;
    const step = (now: number) => {
      t0 ??= now;
      const p = Math.min(1, (now - t0) / span);
      // Linger at the chip for a tenth of the trip.
      const q = p < 0.45 ? p / 0.45 : p < 0.55 ? 1 : 1 + (p - 0.55) / 0.45;
      let d = q <= 1 ? q * bottom : bottom + (q - 1) * (len - bottom);
      const pt = route.getPointAtLength(d);
      const down = q < 1;
      const level = Math.max(0, stages.findLastIndex((s) => pt.y >= s.y - 4));
      select(level);

      // With reduced motion the marker steps from stage to stage.
      if (still.matches) {
        const stop = down ? level : 11 - level;
        if (stop !== lastStop) { lastStop = stop; pulse.setAttribute("transform", `translate(${pt.x} ${pt.y})`); }
      } else {
        pulse.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
      }
      const size = down ? 1 - 0.09 * level : level <= 2 ? 1.25 : 0.55;
      pulse.querySelectorAll("circle").forEach((c, k) => c.setAttribute("r", String((k ? 7 : 17) * size)));

      const cut = db[level] ?? 0;
      say(
        q === 1 ? "At the chip: near its resonance, the resonator absorbs and reflects part of the signal."
        : down ? (cut ? `${stages[level].name}: the attenuator takes off ${cut} dB of signal and noise.` : `${stages[level].name}: on the way down.`)
        : level === 5 ? "Mixing chamber: the circulator passes the signal up and blocks noise coming down."
        : level > 2 ? `${stages[level].name}: heading up on a superconducting line, with very little loss.`
        : level === 2 ? "4 K stage: the HEMT amplifier boosts the signal by roughly 40 dB."
        : `${stages[level].name}: on the way back to the network analyzer.`,
      );
      if (p < 1) requestAnimationFrame(step);
      else {
        pulse.style.display = "none";
        say("Back at room temperature. Comparing it with what went in gives the transmission, S₂₁.");
        setBusy(false);
      }
    };
    requestAnimationFrame(step);
  }
  sendBtn.addEventListener("click", send);

  drawTemps();
  select(5);
}
