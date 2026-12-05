// VOID CHART — the screenshot scenes behind ?shot=start|play|end|charted.
// Each one plays the real rules forward from a fresh sector, steered by an
// autopilot that flies the same way a player does (waypoint, dock, survey),
// so the frame is what a real game looks like and one seed always gives it.

import { ASTEROIDS, SHIP } from './config.js';
import { EVENT_OVER, EVENT_WIN, SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE, SCREEN_WIN, createWorld, dist, resetWorld, stepWorld } from './world.js';

const STEP = 1 / 60;
const START_SECONDS = 5;
const PLAY_SECONDS = 34;
const END_LIMIT_SECONDS = 420;

// The belt, padded: the autopilot routes around it instead of through it.
const BELT = {
  x: ASTEROIDS.belt.x, y: ASTEROIDS.belt.y,
  rx: ASTEROIDS.belt.rx + 130, ry: ASTEROIDS.belt.ry + 130,
};

/** Does the segment from a to b cross the (padded) belt ellipse? */
function crossesBelt(a, b) {
  // Sample the segment: cheap, and exact enough for a route choice.
  for (let t = 0; t <= 1; t += 0.05) {
    const x = a.x + (b.x - a.x) * t;
    const y = a.y + (b.y - a.y) * t;
    const v = ((x - BELT.x) / BELT.rx) ** 2 + ((y - BELT.y) / BELT.ry) ** 2;
    if (v < 1) return true;
  }
  return false;
}

/** A point on the padded belt's edge at angle `theta` from its centre. */
function beltEdge(theta) {
  return {
    x: BELT.x + Math.cos(theta) * BELT.rx * 1.12,
    y: BELT.y + Math.sin(theta) * BELT.ry * 1.12,
  };
}

/**
 * Waypoints from the ship to a site: straight, or a walk around the belt's
 * edge from the entry angle to the exit angle, the short way round.
 */
function routeTo(world, site) {
  const from = { x: world.ship.x, y: world.ship.y };
  // Approach from the ship's side, just outside the dock ring.
  const dx = from.x - site.x;
  const dy = from.y - site.y;
  const d = Math.hypot(dx, dy) || 1;
  const to = {
    x: site.x + (dx / d) * (site.radius + 16),
    y: site.y + (dy / d) * (site.radius + 16),
  };
  if (!crossesBelt(from, to)) return [to];
  // Entry and exit angles where the straight line meets the belt.
  let entry = null;
  let exit = null;
  for (let t = 0; t <= 1; t += 0.02) {
    const x = from.x + (to.x - from.x) * t;
    const y = from.y + (to.y - from.y) * t;
    const inside = ((x - BELT.x) / BELT.rx) ** 2 + ((y - BELT.y) / BELT.ry) ** 2 < 1;
    if (inside && entry === null) entry = Math.atan2(y - BELT.y, x - BELT.x);
    if (inside) exit = Math.atan2(y - BELT.y, x - BELT.x);
  }
  if (entry === null || exit === null) return [to];
  let diff = exit - entry;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  const steps = Math.max(2, Math.ceil(Math.abs(diff) / 0.5));
  const waypoints = [];
  for (let i = 0; i <= steps; i += 1) {
    waypoints.push(beltEdge(entry + (diff * i) / steps));
  }
  waypoints.push(to);
  return waypoints;
}

/** Turn `input` into a braking burn: point against the velocity and thrust. */
function brakeInput(world, input) {
  const ship = world.ship;
  const want = Math.atan2(-ship.vy, -ship.vx);
  let diff = want - ship.angle;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  input.left = diff < -0.08;
  input.right = diff > 0.08;
  input.thrust = Math.abs(diff) < 0.5;
  input.waypoint = null;
}

/**
 * Fly the ship to `site` and survey it. Returns true when the survey landed.
 * `maxSeconds` bounds the leg so a stuck pilot cannot spin forever.
 */
function flyAndSurvey(world, site, maxSeconds) {
  const waypoints = routeTo(world, site);
  let wp = 0;
  let dockHeld = 0;
  const limit = Math.round(maxSeconds / STEP);
  for (let i = 0; i < limit; i += 1) {
    const input = { left: false, right: false, thrust: false, scan: false, dock: false, waypoint: waypoints[wp] };
    const dSite = dist(world.ship.x, world.ship.y, site.x, site.y);
    const speed = Math.hypot(world.ship.vx, world.ship.vy);
    if (wp === waypoints.length - 1 && dSite < SHIP.dockRange + 30) {
      input.dock = true;
      if (speed > 25 && !world.surveyTarget) brakeInput(world, input);
      else if (!world.surveyTarget) input.waypoint = { x: site.x, y: site.y }; // creep in until the dock catches
      else input.waypoint = null;
      dockHeld += 1;
    } else {
      const target = waypoints[wp];
      if (dist(world.ship.x, world.ship.y, target.x, target.y) < 60 && wp < waypoints.length - 1) wp += 1;
    }
    const events = stepWorld(world, STEP, input);
    if (site.surveyed) return true;
    if (events & (EVENT_OVER | EVENT_WIN)) return site.surveyed;
    if (dockHeld > 60 * 12) return false; // waited 12s docked without a survey
  }
  return site.surveyed;
}

/** Survey every site, nearest first — the route the end scene flies. */
function surveyAll(world) {
  const order = [...world.sites].sort(
    (a, b) => dist(world.ship.x, world.ship.y, a.x, a.y) - dist(world.ship.x, world.ship.y, b.x, b.y),
  );
  // The station first when it is near: its tanks refill the ship for the rest.
  const station = order.find((s) => s.kind === 'station');
  if (station) {
    order.splice(order.indexOf(station), 1);
    order.unshift(station);
  }
  for (const site of order) {
    if (world.screen === SCREEN_OVER || world.screen === SCREEN_WIN) break;
    flyAndSurvey(world, site, 75);
  }
}

/**
 * Set `world` to the named scene and return the screen to draw over it.
 * start: the title over a live sector. play: mid-flight after one survey.
 * end: the wreck after a hard run. charted: the win screen, all six surveyed.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'play') {
    world.screen = SCREEN_PLAY;
    const aurelia = world.sites.find((s) => s.id === 'aurelia');
    flyAndSurvey(world, aurelia, 60);
    // Then fly toward Brine and stop mid-flight, log and HUD full.
    const brine = world.sites.find((s) => s.id === 'brine');
    const waypoints = routeTo(world, brine);
    let wp = 0;
    const limit = Math.round(PLAY_SECONDS / STEP);
    for (let i = 0; i < limit; i += 1) {
      const target = waypoints[wp];
      if (dist(world.ship.x, world.ship.y, target.x, target.y) < 60 && wp < waypoints.length - 1) wp += 1;
      const input = { left: false, right: false, thrust: false, scan: false, dock: false, waypoint: waypoints[wp] };
      const events = stepWorld(world, STEP, input);
      if (events & (EVENT_OVER | EVENT_WIN)) break;
      if (dist(world.ship.x, world.ship.y, brine.x, brine.y) < 320) break; // stop close: Brine fills the frame
    }
    return { screen: SCREEN_PLAY };
  }
  if (name === 'end') {
    world.screen = SCREEN_PLAY;
    // A hurried run: survey Verdant, then blunder straight through the belt
    // toward Cinder, back and forth through the rock, until the hull gives out.
    const verdant = world.sites.find((s) => s.id === 'verdant');
    flyAndSurvey(world, verdant, 60);
    const cinder = world.sites.find((s) => s.id === 'cinder');
    const beltCentre = { x: ASTEROIDS.belt.x, y: ASTEROIDS.belt.y };
    let legToCinder = false;
    const limit = Math.round(240 / STEP);
    for (let i = 0; i < limit; i += 1) {
      const target = legToCinder ? { x: cinder.x, y: cinder.y } : beltCentre;
      const input = { left: false, right: false, thrust: false, scan: false, dock: false, waypoint: target };
      const events = stepWorld(world, STEP, input);
      if (events & EVENT_OVER) break;
      if (dist(world.ship.x, world.ship.y, target.x, target.y) < 80) legToCinder = !legToCinder;
      if (cinder.surveyed && legToCinder === false) break;
    }
    return { screen: world.screen === SCREEN_OVER ? SCREEN_OVER : SCREEN_PLAY };
  }
  if (name === 'charted') {
    world.screen = SCREEN_PLAY;
    surveyAll(world);
    return { screen: world.screen === SCREEN_WIN ? SCREEN_WIN : SCREEN_PLAY };
  }
  // start (default): a few quiet seconds, title over the live sector.
  for (let i = 0; i < START_SECONDS / STEP; i += 1) {
    stepWorld(world, STEP, { left: false, right: false, thrust: false, scan: false, dock: false, waypoint: null });
  }
  return { screen: SCREEN_TITLE };
}

export { createWorld };
