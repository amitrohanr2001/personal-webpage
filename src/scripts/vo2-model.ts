// Random-field Ising model of the vanadium dioxide transition, plus the
// resistance of the resulting pattern. No DOM code, so it can be tested alone.

export const N = 56; // patches per side
const SIGMA = 2.2; // spread of the random fields, in units of the coupling
const T0 = 68; // °C, centre of the transition
const WIDTH = 2.8; // °C per unit of field
const CONTRAST = 1000; // insulator / metal resistance at T0
const ACTIVATION = 0.25 / 8.617e-5; // kelvin, weak slope of the insulating phase

export class Film {
  field = new Float64Array(N * N);
  metal = new Uint8Array(N * N);
  private v = new Float64Array(N * N);

  constructor(random: () => number = Math.random) {
    for (let i = 0; i < N * N; i++) {
      const r = Math.sqrt(-2 * Math.log(1 - random()));
      this.field[i] = SIGMA * r * Math.cos(2 * Math.PI * random());
    }
    for (let i = 0; i < N * N; i++) this.v[i] = 1 - (Math.floor(i / N) + 0.5) / N;
  }

  private neighbours(i: number): number[] {
    const x = i % N, y = (i - x) / N;
    // Open top and bottom (the electrodes), periodic from side to side.
    const out = [y * N + ((x + 1) % N), y * N + ((x + N - 1) % N)];
    if (y > 0) out.push(i - N);
    if (y < N - 1) out.push(i + N);
    return out;
  }

  /** Relax every patch at temperature t (°C). A flip can set off its neighbours. */
  setTemperature(t: number): number {
    const h = (t - T0) / WIDTH;
    let flips = 0;
    const queue = Array.from({ length: N * N }, (_, i) => i);
    while (queue.length) {
      const i = queue.pop()!;
      const nb = this.neighbours(i);
      let local = h + this.field[i];
      for (const j of nb) local += this.metal[j] ? 1 : -1;
      const want = local > 0 ? 1 : 0;
      if (want !== this.metal[i]) {
        this.metal[i] = want;
        flips++;
        queue.push(...nb);
      }
    }
    return flips;
  }

  get metalFraction() {
    let n = 0;
    for (const m of this.metal) n += m;
    return n / (N * N);
  }

  /** Resistance from the top electrode to the bottom one, metal patch = 1. */
  resistance(t: number): number {
    const kelvin = t + 273.15;
    const ins = CONTRAST * Math.exp(ACTIVATION * (1 / kelvin - 1 / (T0 + 273.15)));
    const r = (i: number) => (this.metal[i] ? 1 : ins);
    const n = N * N;
    const right = new Float64Array(n), down = new Float64Array(n), diag = new Float64Array(n), b = new Float64Array(n);
    for (let i = 0; i < n; i++) {
      const x = i % N, y = (i - x) / N, e = y * N + ((x + 1) % N);
      right[i] = 2 / (r(i) + r(e));
      diag[i] += right[i]; diag[e] += right[i];
      if (y < N - 1) { down[i] = 2 / (r(i) + r(i + N)); diag[i] += down[i]; diag[i + N] += down[i]; }
      if (y === 0) { diag[i] += 2 / r(i); b[i] = 2 / r(i); } // electrode at 1 V
      if (y === N - 1) diag[i] += 2 / r(i); // electrode at 0 V
    }
    const mul = (p: Float64Array, out: Float64Array) => {
      for (let i = 0; i < n; i++) out[i] = diag[i] * p[i];
      for (let i = 0; i < n; i++) {
        const x = i % N, e = i - x + ((x + 1) % N);
        out[i] -= right[i] * p[e]; out[e] -= right[i] * p[i];
        if (i + N < n) { out[i] -= down[i] * p[i + N]; out[i + N] -= down[i] * p[i]; }
      }
    };
    // Conjugate gradient, starting from the previous solution.
    const v = this.v, res = new Float64Array(n), z = new Float64Array(n), p = new Float64Array(n), ap = new Float64Array(n);
    mul(v, ap);
    let rz = 0, b2 = 0;
    for (let i = 0; i < n; i++) {
      res[i] = b[i] - ap[i]; z[i] = res[i] / diag[i]; p[i] = z[i];
      rz += res[i] * z[i]; b2 += (b[i] * b[i]) / diag[i];
    }
    for (let k = 0; k < 3000 && rz > 1e-12 * b2; k++) {
      mul(p, ap);
      let pap = 0;
      for (let i = 0; i < n; i++) pap += p[i] * ap[i];
      const a = rz / pap;
      let next = 0;
      for (let i = 0; i < n; i++) { v[i] += a * p[i]; res[i] -= a * ap[i]; z[i] = res[i] / diag[i]; next += res[i] * z[i]; }
      const beta = next / rz;
      rz = next;
      for (let i = 0; i < n; i++) p[i] = z[i] + beta * p[i];
    }
    let current = 0;
    for (let x = 0; x < N; x++) current += (2 / r(x)) * (1 - v[x]);
    return 1 / current;
  }
}
