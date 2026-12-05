// VOID CHART — the world: one sector, one ship, six sites, a belt of rock,
// and the rules that turn flying into exploring.

import { ASTEROIDS, COSTS, SHIP, SITES, WORLD } from './config.js';
import { makeRng, range } from './random.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_OVER = 'over';
export const SCREEN_WIN = 'win';

export const EVENT_NONE = 0;
export const EVENT_SURVEYED = 1 << 0;
export const EVENT_OVER = 1 << 1;
export const EVENT_WIN = 1 << 2;
export const EVENT_HIT = 1 << 3;
export const EVENT_SCANNED = 1 << 4;
export const EVENT_FLARE = 1 << 5;

/** Build a fresh sector from a seed. The ship starts at the Kestrel gate, bottom centre. */
export function createWorld(seed = WORLD.seed) {
  const rng = makeRng(seed);
  const stars = [];
  for (let i = 0; i < WORLD.starCount; i += 1) {
    stars.push({
      x: rng() * WORLD.width,
      y: rng() * WORLD.height,
      r: range(rng, 0.6, 2.1),
      tw: range(rng, 0, Math.PI * 2),
      warm: rng() < 0.25,
    });
  }
  const asteroids = [];
  for (let i = 0; i < ASTEROIDS.count; i += 1) {
    const a = rng() * Math.PI * 2;
    const d = Math.sqrt(rng());
    asteroids.push({
      x: ASTEROIDS.belt.x + Math.cos(a) * d * ASTEROIDS.belt.rx,
      y: ASTEROIDS.belt.y + Math.sin(a) * d * ASTEROIDS.belt.ry,
      r: range(rng, ASTEROIDS.minRadius, ASTEROIDS.maxRadius),
      vx: range(rng, -9, 9),
      vy: range(rng, -7, 7),
      rot: rng() * Math.PI * 2,
      vr: range(rng, -0.4, 0.4),
      shade: range(rng, 0.55, 1),
    });
  }
  return {
    seed,
    time: 0,
    screen: SCREEN_TITLE,
    ship: {
      x: WORLD.width / 2, y: WORLD.height - 160,
      vx: 0, vy: 0, angle: -Math.PI / 2,
      fuel: SHIP.fuelStart, hull: SHIP.hullStart,
      thrusting: false,
    },
    sites: SITES.map((s) => ({ ...s, surveyed: false, known: false, scanPulse: 0 })),
    asteroids,
    stars,
    resources: { credits: 0, he3: 0, xeno: 0, relic: 0 },
    log: [],
    waypoint: null,
    surveyTarget: null,
    surveyProgress: 0,
    scanCooldown: 0,
    flareAt: 95, // seconds: the first solar flare warning
    flareActive: false,
    flareEndsAt: 0,
    message: '',
    messageAt: 0,
    score: 0,
  };
}

/** The ship's score: what it found, priced by rarity. */
export function computeScore(world) {
  const r = world.resources;
  const sites = world.sites.filter((s) => s.surveyed).length;
  return sites * 100 + r.credits + r.he3 * 4 + r.xeno * 6 + r.relic * 150;
}

/** Append a line to the discovery log (newest first, capped). */
export function addLog(world, text) {
  const mm = String(Math.floor(world.time / 60)).padStart(2, '0');
  const ss = String(Math.floor(world.time % 60)).padStart(2, '0');
  world.log.unshift(`T+${mm}:${ss} — ${text}`);
  if (world.log.length > 7) world.log.length = 7;
}

function setMessage(world, text) {
  world.message = text;
  world.messageAt = world.time;
}

/** Distance between two points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** The nearest site within `range` of the ship, or null. */
export function nearestSite(world, rangePx) {
  let best = null;
  let bestD = Infinity;
  for (const s of world.sites) {
    const d = dist(world.ship.x, world.ship.y, s.x, s.y);
    if (d < rangePx && d < bestD) {
      best = s;
      bestD = d;
    }
  }
  return best;
}

/**
 * Scan: reveal every site inside scan range (they show on the map and the
 * minimap), cost a little fuel. Scanning is how a blind sector becomes a chart.
 */
export function scan(world) {
  if (world.scanCooldown > 0 || world.ship.fuel <= 0) return EVENT_NONE;
  world.scanCooldown = 1.2;
  world.ship.fuel = Math.max(0, world.ship.fuel - COSTS.scan);
  let found = 0;
  for (const s of world.sites) {
    if (!s.known && dist(world.ship.x, world.ship.y, s.x, s.y) < SHIP.scanRange) {
      s.known = true;
      s.scanPulse = 1;
      found += 1;
    }
  }
  if (found > 0) {
    addLog(world, `Scan ping: ${found} site${found > 1 ? 's' : ''} revealed in range.`);
    setMessage(world, found === 1 ? 'Scan: 1 site revealed' : `Scan: ${found} sites revealed`);
    return EVENT_SCANNED;
  }
  setMessage(world, 'Scan: nothing new in range');
  return EVENT_SCANNED;
}

/** Begin a survey of the site the ship is docked beside. */
export function startSurvey(world, site) {
  if (!site || site.surveyed) return false;
  world.surveyTarget = site;
  world.surveyProgress = 0;
  setMessage(world, `Surveying ${site.name}… hold position`);
  return true;
}

/** Finish a survey: pay out the site's resources and log the discovery. */
function finishSurvey(world, site) {
  site.surveyed = true;
  site.known = true;
  const s = site.survey;
  world.resources.credits += s.credits;
  world.resources.he3 += s.he3;
  world.resources.xeno += s.xeno;
  world.resources.relic += s.relic;
  if (site.kind === 'station') world.ship.fuel = SHIP.fuelStart; // the derelict's tanks still work
  else world.ship.fuel = Math.min(SHIP.fuelStart, world.ship.fuel + 30); // local volatiles top the tanks up
  addLog(world, site.log);
  world.score = computeScore(world);
  world.surveyTarget = null;
  world.surveyProgress = 0;
  setMessage(world, `${site.name} surveyed — chart ${world.sites.filter((x) => x.surveyed).length}/6`);
  return EVENT_SURVEYED;
}

/**
 * One fixed step of the simulation. `input` is {left, right, thrust, scan,
 * dock, waypoint} from the keyboard/mouse layer. Returns an event bitmask.
 */
export function stepWorld(world, dt, input) {
  let events = EVENT_NONE;
  world.time += dt;
  const ship = world.ship;

  // Solar flare: announced, then it rattles the hull while it lasts.
  if (!world.flareActive && world.time >= world.flareAt) {
    world.flareActive = true;
    world.flareEndsAt = world.time + 12;
    addLog(world, 'SOLAR FLARE: radiation surge — hull taking damage, find cover behind a planet.');
    setMessage(world, 'SOLAR FLARE — seek a planet’s shadow');
    events |= EVENT_FLARE;
  }
  if (world.flareActive) {
    if (world.time >= world.flareEndsAt) {
      world.flareActive = false;
      world.flareAt = world.time + 110;
      addLog(world, 'Flare passed. The sector is quiet again.');
    } else {
      const sheltered = world.sites.some(
        (s) => s.kind === 'planet' && dist(ship.x, ship.y, s.x, s.y) < s.radius + 90,
      );
      if (!sheltered) ship.hull = Math.max(0, ship.hull - 1.6 * dt);
    }
  }

  // Steering: turn, then thrust with inertia and drag. Fuel is the real clock.
  if (input.left) ship.angle -= SHIP.turnRate * dt;
  if (input.right) ship.angle += SHIP.turnRate * dt;
  ship.thrusting = false;
  if (input.thrust && ship.fuel > 0) {
    ship.vx += Math.cos(ship.angle) * SHIP.thrust * dt;
    ship.vy += Math.sin(ship.angle) * SHIP.thrust * dt;
    ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * dt);
    ship.thrusting = true;
  } else if (input.waypoint) {
    // Autopilot: point at the waypoint and burn gently toward it.
    const dx = input.waypoint.x - ship.x;
    const dy = input.waypoint.y - ship.y;
    const d = Math.hypot(dx, dy);
    if (d > 24 && ship.fuel > 0) {
      const want = Math.atan2(dy, dx);
      let diff = want - ship.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      ship.angle += Math.max(-SHIP.turnRate * dt, Math.min(SHIP.turnRate * dt, diff));
      if (Math.abs(diff) < 0.6) {
        const power = Math.min(1, d / 240);
        ship.vx += Math.cos(ship.angle) * SHIP.thrust * power * dt;
        ship.vy += Math.sin(ship.angle) * SHIP.thrust * power * dt;
        ship.fuel = Math.max(0, ship.fuel - SHIP.fuelBurn * power * dt);
        ship.thrusting = true;
      }
    }
  }

  // Gravity: planets pull, gently, so a close pass bends the route. It stops
  // outside the dock ring, so a docked survey is never dragged off.
  for (const s of world.sites) {
    if (s.kind !== 'planet') continue;
    const dx = s.x - ship.x;
    const dy = s.y - ship.y;
    const d2 = dx * dx + dy * dy;
    const d = Math.sqrt(d2) || 1;
    if (d < s.radius * 6 && d > s.radius + 60) {
      const pull = (s.radius * 12000) / d2;
      ship.vx += (dx / d) * pull * dt;
      ship.vy += (dy / d) * pull * dt;
    }
  }

  // Drag and the speed cap, then move.
  const dragF = Math.max(0, 1 - SHIP.drag * dt);
  ship.vx *= dragF;
  ship.vy *= dragF;
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  ship.x += ship.vx * dt;
  ship.y += ship.vy * dt;
  ship.x = Math.max(20, Math.min(WORLD.width - 20, ship.x));
  ship.y = Math.max(20, Math.min(WORLD.height - 20, ship.y));

  // Asteroids drift, spin, and hurt.
  for (const a of world.asteroids) {
    a.x += a.vx * dt;
    a.y += a.vy * dt;
    a.rot += a.vr * dt;
    if (a.x < 900 || a.x > 2100) a.vx *= -1;
    if (a.y < 1100 || a.y > 1900) a.vy *= -1;
    const d = dist(ship.x, ship.y, a.x, a.y);
    if (d < a.r + SHIP.radius - 2) {
      ship.hull = Math.max(0, ship.hull - COSTS.hitDamage);
      ship.vx = (ship.x - a.x) / (d || 1) * 180;
      ship.vy = (ship.y - a.y) / (d || 1) * 180;
      a.x += (a.x - ship.x) / (d || 1) * 30;
      a.y += (a.y - ship.y) / (d || 1) * 30;
      addLog(world, `Hull strike in the belt — hull ${Math.round(ship.hull)}%.`);
      setMessage(world, 'Asteroid impact!');
      events |= EVENT_HIT;
    }
  }

  // Survey: hold still beside a site and the survey runs itself.
  if (world.surveyTarget) {
    const site = world.surveyTarget;
    const d = dist(ship.x, ship.y, site.x, site.y);
    if (d > SHIP.dockRange + 40 || speed > 60) {
      world.surveyTarget = null; // drifted off: the survey aborts
      setMessage(world, 'Survey aborted — hold position');
    } else {
      world.surveyProgress += dt / SHIP.surveySeconds;
      if (world.surveyProgress >= 1) events |= finishSurvey(world, site);
    }
  } else if (input.dock) {
    const site = nearestSite(world, SHIP.dockRange);
    if (site && !site.surveyed) startSurvey(world, site);
  }

  if (input.scan) events |= scan(world);
  if (world.scanCooldown > 0) world.scanCooldown -= dt;
  for (const s of world.sites) if (s.scanPulse > 0) s.scanPulse = Math.max(0, s.scanPulse - dt * 0.8);

  // Endings: stranded, wrecked, or the whole sector charted.
  if (ship.fuel <= 0 && speed < 5 && !world.surveyTarget) {
    world.screen = SCREEN_OVER;
    addLog(world, 'Out of fuel, adrift. The Kestrel Reach keeps its secrets.');
    return events | EVENT_OVER;
  }
  if (ship.hull <= 0) {
    world.screen = SCREEN_OVER;
    addLog(world, 'Hull breach — the Kestrel is lost.');
    return events | EVENT_OVER;
  }
  if (world.sites.every((s) => s.surveyed)) {
    world.screen = SCREEN_WIN;
    world.score = computeScore(world);
    addLog(world, `SECTOR CHARTED — all six sites surveyed. Final score ${world.score}.`);
    return events | EVENT_WIN;
  }
  return events;
}

/** Reset the world to a fresh sector with the same seed. */
export function resetWorld(world) {
  const fresh = createWorld(world.seed);
  for (const key of Object.keys(fresh)) world[key] = fresh[key];
}
