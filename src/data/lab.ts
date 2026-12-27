// Everything clickable in the lab room: where it is, and what to say about it.
// Text may contain simple HTML (sub, sup, a).

export interface Rect { x: number; y: number; w: number; h: number }
export interface Item {
  id: string;
  name: string;
  group: "Fridge system" | "Instrument rack" | "Desk";
  view: Rect; // what the camera frames, in scene units
  what: string;
  mine?: string;
  more?: { href: string; text: string };
}

/** Where the fridge drawing sits in the room. */
export const FRIDGE = { x: 605, y: 186, s: 0.62 };
export const ROOM: Rect = { x: 30, y: 52, w: 1540, h: 806 };

/** Rack units, top to bottom. */
export const RACK = { x: 990, y: 250, w: 240, h: 540 };
export const units = {
  vna: { x: 1005, y: 270, w: 210, h: 74 },
  qrc: { x: 1005, y: 358, w: 210, h: 90 },
  qsm: { x: 1005, y: 462, w: 210, h: 90 },
  qswitch: { x: 1005, y: 566, w: 210, h: 64 },
  lnf: { x: 1005, y: 646, w: 100, h: 66 },
  mc: { x: 1115, y: 646, w: 100, h: 66 },
};
const unitView = (u: Rect): Rect => ({ x: 980, y: u.y + u.h / 2 - 130, w: 260, h: 260 });

export const items: Item[] = [
  {
    id: "fridge", name: "Dilution refrigerator", group: "Fridge system",
    view: { x: 590, y: 150, w: 340, h: 650 },
    what: "",
  },
  {
    id: "ghs", name: "Gas handling system", group: "Fridge system",
    view: { x: 190, y: 300, w: 230, h: 500 },
    what: "Stores the helium-3 and helium-4 mixture and moves it through the fridge. Pumps draw helium-3 off the still, cold traps clean it, and it returns to condense and cool again.",
    mine: "I commissioned it with the rest of the LD-250.",
  },
  {
    id: "control", name: "Control unit", group: "Fridge system",
    view: { x: 385, y: 455, w: 165, h: 345 },
    what: "Runs the pumps, valves and heaters, and reads the thermometer on every plate.",
    mine: "I commissioned the system down to a base temperature of 8 mK.",
  },
  {
    id: "compressor", name: "Pulse tube compressor", group: "Fridge system",
    view: { x: 30, y: 545, w: 200, h: 265 },
    what: "Sends high-pressure helium to the pulse tube on top of the fridge. That takes the upper plates to 50 K and 4 K without any liquid helium.",
    mine: "I commissioned it with the rest of the LD-250.",
  },
  {
    id: "vna", name: "Copper Mountain two-port VNA", group: "Instrument rack",
    view: unitView(units.vna),
    what: "Sends a microwave tone down the fridge and compares it with what comes back. The ratio is the transmission, S<sub>21</sub>.",
    mine: "I use it for coplanar waveguide resonators made from MBE-grown Ta, TaN, TiN and NbN films. The best reach an internal quality factor of about 10<sup>6</sup> at single-photon power and 5 × 10<sup>6</sup> at high power.",
    more: { href: "#resonators", text: "Try the resonator model" },
  },
  {
    id: "qrc", name: "Qblox QRC", group: "Instrument rack",
    view: unitView(units.qrc),
    what: "A combined readout and control module. It makes the microwave pulses that drive a qubit, and digitizes the readout signal that returns.",
    mine: "I'm setting it up now for pulsed measurements: Rabi, T<sub>1</sub>, T<sub>2</sub>* and echo T<sub>2</sub>.",
  },
  {
    id: "qsm", name: "Qblox QSM", group: "Instrument rack",
    view: unitView(units.qsm),
    what: "The Quantum Source and Measurement module. Eight DC channels, each able to source and measure voltage or current.",
    mine: "DC work is the other half of my measurements: current–voltage curves of all-nitride Josephson junctions against temperature and magnetic field, and of JJ-FETs.",
    more: { href: "#junctions", text: "About the junctions" },
  },
  {
    id: "qswitch", name: "Quantum Machines QSwitch", group: "Instrument rack",
    view: unitView(units.qswitch),
    what: "A box of relays between the instruments and the fridge. Software connects any of 24 DC lines to any of eight BNC ports, or grounds them to protect the device.",
    mine: "At the cold end of these lines are the circuit-board sample holders I designed, which let me measure many devices in one cooldown.",
  },
  {
    id: "lnf", name: "LNF power supply", group: "Instrument rack",
    view: unitView(units.lnf),
    what: "Biases the cryogenic HEMT amplifier on the 4 K plate, the first gain the returning signal gets.",
    mine: "Part of the RF readout chain I set up.",
  },
  {
    id: "mc", name: "Mini-Circuits power supply", group: "Instrument rack",
    view: unitView(units.mc),
    what: "Powers the amplifiers that boost the signal again at room temperature, once it is out of the fridge.",
    mine: "Part of the RF readout chain I set up.",
  },
  {
    id: "computer", name: "Lab computer", group: "Desk",
    view: { x: 1262, y: 395, w: 315, h: 410 },
    what: "Controls the instruments, records the data and runs the analysis.",
    mine: "I write the measurement code in Python with QCoDeS, and fit the results with NumPy and SciPy. Fitting quality factors against power and temperature is how I separate the loss channels.",
    more: { href: "#resonators", text: "See what those fits describe" },
  },
];

/** Hardware inside the fridge. General descriptions, to be made specific later. */
export const parts = [
  { id: "atten", name: "Attenuators", text: "They weaken the signal on its way down and absorb the hot noise that travels with it. Here they sit at 4 K, the cold plate and the mixing chamber." },
  { id: "circ", name: "Circulator", text: "It passes the signal up toward the amplifier and diverts noise coming back down, away from the device." },
  { id: "hemt", name: "HEMT amplifier", text: "The first gain after the device. At 4 K it adds little noise of its own. The LNF supply in the rack powers it." },
  { id: "dc", name: "DC lines and filters", text: "They carry bias currents, gate voltages and voltage signals. They are cooled at every plate and filtered at the bottom." },
  { id: "holder", name: "Sample holder", text: "A cryogenic circuit board that carries the chip and fans out its connections. I designed and validated these for millikelvin DC measurements." },
];
