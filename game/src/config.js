// VOID CHART — configuration: the sector, the ship, and the six sites worth reaching.
// Every number the game balances on lives here, so tuning never touches the rules.

export const WORLD = {
  width: 3400,
  height: 2400,
  starCount: 420,
  seed: 7,
};

export const SHIP = {
  radius: 14,
  thrust: 260, // px/s^2
  turnRate: 3.4, // rad/s
  maxSpeed: 320,
  drag: 0.35, // per second, gentle drift instead of a dead stop
  fuelBurn: 3, // fuel per second of thrust
  fuelStart: 100,
  hullStart: 100,
  scanRange: 420,
  dockRange: 96,
  surveySeconds: 3,
};

export const VIEW = {
  width: 1280,
  height: 720,
  minimap: { x: 1052, y: 592, w: 200, h: 108 },
};

// The six sites of the Kestrel Reach. Each one pays different resources when
// surveyed, so the route a player picks is a real decision, not a checklist.
export const SITES = [
  {
    id: 'aurelia', name: 'Aurelia', kind: 'planet', x: 520, y: 480, radius: 74,
    color: '#e8a34c', dark: '#8a5a1e', ring: false,
    blurb: 'Desert world, glass dunes under a thin sky.',
    survey: { credits: 40, he3: 14, xeno: 0, relic: 0 },
    log: 'Aurelia surveyed: glass-dune plains hide helium-3 vents (+14 He-3, +40 cr).',
  },
  {
    id: 'brine', name: 'Brine', kind: 'planet', x: 2680, y: 620, radius: 88,
    color: '#4fa8d8', dark: '#1d5a80', ring: false,
    blurb: 'Ocean world, one endless storm sea.',
    survey: { credits: 30, he3: 8, xeno: 6, relic: 0 },
    log: 'Brine surveyed: storm-sea plankton blooms, xenocrystal reefs below (+6 Xeno, +8 He-3).',
  },
  {
    id: 'cinder', name: 'Cinder', kind: 'planet', x: 2980, y: 1850, radius: 66,
    color: '#d85a3a', dark: '#7a2413', ring: false,
    blurb: 'Volcanic world, rivers of slow fire.',
    survey: { credits: 50, he3: 18, xeno: 0, relic: 0 },
    log: 'Cinder surveyed: lava tubes vent pure helium-3 (+18 He-3, +50 cr).',
  },
  {
    id: 'verdant', name: 'Verdant', kind: 'planet', x: 700, y: 1950, radius: 80,
    color: '#5fbf6a', dark: '#2c6b34', ring: true,
    blurb: 'Jungle world, a green ring and louder life.',
    survey: { credits: 35, he3: 6, xeno: 10, relic: 0 },
    log: 'Verdant surveyed: ring debris seeds xenocrystal forests (+10 Xeno, +35 cr).',
  },
  {
    id: 'hollow-star', name: 'Hollow Star Station', kind: 'station', x: 1750, y: 950, radius: 46,
    color: '#c9d4e0', dark: '#5a6b7d', ring: false,
    blurb: 'Derelict station, lights still on, crew gone.',
    survey: { credits: 90, he3: 0, xeno: 0, relic: 1 },
    log: 'Hollow Star Station boarded: a Precursor relic in the vault (+1 Relic, +90 cr). Fuel refilled.',
  },
  {
    id: 'whisper-rift', name: 'Whisper Rift', kind: 'anomaly', x: 1750, y: 320, radius: 58,
    color: '#b678e8', dark: '#5b2a86', ring: false,
    blurb: 'An anomaly that hums your name in static.',
    survey: { credits: 60, he3: 0, xeno: 12, relic: 1 },
    log: 'Whisper Rift charted: the hum resolves into a star map (+1 Relic, +12 Xeno).',
  },
];

export const ASTEROIDS = {
  count: 46,
  belt: { x: 1500, y: 1500, rx: 620, ry: 380 }, // the belt between the inner worlds and Cinder
  minRadius: 10,
  maxRadius: 30,
};

export const COSTS = {
  scan: 2, // fuel per scan ping
  hitDamage: 14, // hull lost per asteroid hit
  flareWarningSeconds: 20, // a solar flare is announced, then it drains shields
};

export const SCORE = {
  perSite: 100,
  perCredit: 1,
  perHe3: 4,
  perXeno: 6,
  perRelic: 150,
  timeBonusPerSecondLeft: 0, // no clock: the score is what you found, not how fast
};
