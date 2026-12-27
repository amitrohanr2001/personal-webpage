// Geometry and text for the dilution refrigerator. The drawing, the labels and
// the animation all read from here.

export interface Stage {
  id: string;
  name: string;
  temp: number; // K, typical
  y: number; // centre of the plate's top face
  rx: number;
  about: string;
  mine?: string;
}

export const VIEW = { x: 36, y: 0, w: 584, h: 816 };
export const CX = 250;
export const THICK = 9;

export const stages: Stage[] = [
  {
    id: "rt", name: "Room temperature", temp: 300, y: 78, rx: 205,
    about: "The network analyzer, signal generators and low-noise DC electronics sit out here. Every line to the sample starts at this plate.",
    mine: "I set up the instrumentation for both the DC and the RF measurements.",
  },
  {
    id: "50k", name: "50 K stage", temp: 50, y: 186, rx: 186,
    about: "The first stage of the pulse tube cooler. It intercepts most of the heat that would otherwise reach the colder plates through radiation, supports and wiring.",
  },
  {
    id: "4k", name: "4 K stage", temp: 4, y: 304, rx: 170,
    about: "The second stage of the pulse tube. Niobium and niobium nitride already superconduct at this temperature. The HEMT amplifier sits here and gives the returning signal its first gain.",
    mine: "High-electron-mobility transistors are also among the devices I measure.",
  },
  {
    id: "still", name: "Still", temp: 0.9, y: 418, rx: 140,
    about: "Helium-3 evaporates out of the helium mixture here and is pumped away, then cleaned, condensed and sent back down. That flow keeps the whole cycle running.",
  },
  {
    id: "cp", name: "Cold plate", temp: 0.1, y: 508, rx: 126,
    about: "Heat exchangers on either side of this plate use the cold helium-3 leaving the mixing chamber to cool the helium-3 coming in. The input line is attenuated here a second time.",
  },
  {
    id: "mxc", name: "Mixing chamber", temp: 0.01, y: 604, rx: 114,
    about: "Helium-3 crosses from a concentrated liquid into a dilute one. The crossing absorbs heat, and that is the cooling power at base temperature. Devices are mounted just below.",
    mine: "This is where I measure superconducting resonators, Josephson junctions, qubits, HEMTs and resonant tunneling diodes, down to single-photon drive powers.",
  },
];

export const ry = (s: Stage) => s.rx * 0.15;

/** Lowest visible point of a plate's front edge at horizontal position x. */
export const underside = (s: Stage, x: number) =>
  s.y + THICK + ry(s) * Math.sqrt(Math.max(0, 1 - ((x - CX) / s.rx) ** 2));

export const X = { rfIn: CX - 62, rfOut: CX + 62, dc: CX - 98, tube: CX + 118 };

const mxc = stages[5];
export const CAN = { top: 702, bottom: 804, r: 54 };
export const FEED = { y: 740, half: 18 };

/** Route of the microwave signal: down the input line, past the chip, back up. */
export const rfPath = [
  [X.rfIn, 34],
  [X.rfIn, 676],
  [CX - FEED.half, 676],
  [CX - FEED.half, FEED.y],
  [CX + FEED.half, FEED.y],
  [CX + FEED.half, 686],
  [X.rfOut, 686],
  [X.rfOut, 34],
] as const;

export const mxcUnder = (x: number) => underside(mxc, x);

/** Attenuators fitted by default, in dB, by stage index. */
export const attenuators: Record<number, number> = { 2: 20, 4: 20, 5: 20 };

/** Position of a temperature between 300 K (+1) and 10 mK (-1), on a log scale. */
export const warmth = (t: number) => {
  const lo = Math.log10(0.01), hi = Math.log10(300);
  return Math.max(-1, Math.min(1, ((Math.log10(t) - lo) / (hi - lo)) * 2 - 1));
};

export const stageColor = (t: number) => {
  const w = warmth(t);
  const pct = Math.round(Math.abs(w) * 100);
  return `color-mix(in oklab, var(${w > 0 ? "--t-warm" : "--t-cold"}) ${pct}%, var(--t-mid))`;
};

export const formatTemp = (t: number) => {
  if (t >= 9.95) return `${Math.round(t)} K`;
  if (t >= 0.995) return `${Number(t.toFixed(1))} K`;
  const mk = t * 1000;
  return `${mk >= 100 ? Math.round(mk / 10) * 10 : Math.round(mk)} mK`;
};
