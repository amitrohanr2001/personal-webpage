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
    about: "The top plate, open to the room. All 5 RF lines and 25 DC lines enter the fridge here.",
    mine: "I set up the supporting instruments, which now sit in the rack.",
  },
  {
    id: "50k", name: "50 K stage", temp: 50, y: 186, rx: 186,
    about: "The first stage of the pulse tube cooler. It intercepts most of the heat that would otherwise reach the colder plates through radiation, supports and wiring.",
  },
  {
    id: "4k", name: "4 K stage", temp: 4, y: 304, rx: 170,
    about: "The second stage of the pulse tube. Niobium and niobium nitride already superconduct at this temperature. The HEMT amplifier sits here and gives the returning signal its first gain.",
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
    id: "mxc", name: "Mixing chamber", temp: 0.008, y: 604, rx: 114,
    about: "Helium-3 crosses from a concentrated liquid into a dilute one. The crossing absorbs heat, and that is the cooling power at base temperature. Samples dock just below this plate.",
    mine: "Our base temperature is 8 mK. I measure resonators, Josephson junctions, JJ-FETs and HEMTs here.",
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

/** Bottom loader: gate valve, then a bellows down to the carriage that drives the probe. */
export const LOADER = { valve: 880, bellows: 908, flange: 944, travel: 220, base: 1182, floor: 1204 };

/** The bellows as a zigzag tube, for a given height of its lower end. */
export const bellowsPath = (bottom: number) => {
  const n = 15, h = (bottom - LOADER.bellows) / n;
  const side = (x: number, out: number) => Array.from({ length: n }, (_, k) =>
    [`${x + out} ${LOADER.bellows + (k + 0.5) * h}`, `${x} ${LOADER.bellows + (k + 1) * h}`]).flat();
  const right = side(CX + 60, 6), left = side(CX - 60, -6).reverse();
  return `M${CX - 60} ${LOADER.bellows}H${CX + 60}L${right.join("L")}L${left.join("L")}Z`;
};
export const bellowsFolds = (bottom: number) => {
  const n = 15, h = (bottom - LOADER.bellows) / n;
  return Array.from({ length: n - 1 }, (_, k) =>
    `M${CX - 60} ${LOADER.bellows + (k + 1) * h}A60 6 0 0 0 ${CX + 60} ${LOADER.bellows + (k + 1) * h}`).join("");
};

/** Route of the microwave signal: down the input line, past the chip, back up. */
export const rfPath = [
  [X.rfIn, 34],
  [X.rfIn, 664],
  [CX - FEED.half, 664],
  [CX - FEED.half, FEED.y],
  [CX + FEED.half, FEED.y],
  [CX + FEED.half, 672],
  [X.rfOut, 672],
  [X.rfOut, 34],
] as const;

export const mxcUnder = (x: number) => underside(mxc, x);

/** Attenuators fitted by default, in dB, by stage index. */
export const attenuators: Record<number, number> = { 2: 20, 4: 20, 5: 20 };

/** Position of a temperature between 300 K (+1) and 8 mK (-1), on a log scale. */
export const warmth = (t: number) => {
  const lo = Math.log10(0.008), hi = Math.log10(300);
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
