// The screenshot scenes behind ?shot=start|flight|discovery|end. Each one plays the
// real rules forward from a fresh world for a fixed number of steps, steered by a
// simple autopilot (burn toward the nearest uncharted site, scan when one is in
// range, land when close and slow, refuel at Haven when the tank runs low), so the
// frame is what a real game looks like and the same seed always gives the same frame.

import { STEP, SHIP, SCAN_RANGE, LAND_MARGIN, LAND_MAX_SPEED } from './config.js';
import { SITES, distanceToSite, nearestUnchartedSite } from './starMap.js';
import { canLandOn, shipSpeed } from './navigation.js';
import { isScanned } from './scanning.js';
import { resetWorld, stepWorld, EVENT_LAND, EVENT_WIN } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY } from './render.js';

const START_SECONDS = 5;
const FLIGHT_SECONDS = 10;
const DISCOVERY_LIMIT_SECONDS = 240;
const END_LIMIT_SECONDS = 600;
const SAMPLE = STEP;

/** Pick what the autopilot flies toward: the nearest uncharted site, or home when the tank is low or everything is charted. */
function autopilotTarget(world) {
  const home = SITES.find((site) => site.id === 'haven');
  if (world.allCharted) return home;
  if (world.fuel.amount < 30) return home;
  const { site } = nearestUnchartedSite(world.ship, SITES, world.charted);
  return site ?? home;
}

/** The thrust the autopilot wants this step, plus scan and land when they apply. */
function autopilotInput(world) {
  const target = autopilotTarget(world);
  const ship = world.ship;
  const dx = target.x - ship.x;
  const dy = target.y - ship.y;
  const distance = Math.hypot(dx, dy);
  // Slow down as the target gets close, so the ship can land instead of flying past.
  // The autopilot flies gently on purpose: the start scene should still be early flight.
  const wantedSpeed = Math.min(150, Math.max(45, distance * 0.6));
  const wantedVx = (dx / (distance || 1)) * wantedSpeed;
  const wantedVy = (dy / (distance || 1)) * wantedSpeed;
  let ax = wantedVx - ship.vx;
  let ay = wantedVy - ship.vy;
  const accel = Math.hypot(ax, ay);
  let tx = 0;
  let ty = 0;
  if (accel > 8) {
    const power = Math.min(1, accel / 220);
    tx = (ax / accel) * power;
    ty = (ay / accel) * power;
  }
  // Scan the nearest unscanned resource site as soon as one is in range.
  let scan = false;
  for (const site of SITES) {
    if (site.resource === null) continue;
    if (!isScanned(world.scans, site) && distanceToSite(ship, site) <= SCAN_RANGE) {
      scan = true;
      break;
    }
  }
  // Land when close and slow enough.
  let land = false;
  for (const site of SITES) {
    if (canLandOn(ship, site, LAND_MARGIN, LAND_MAX_SPEED)) {
      land = true;
      break;
    }
  }
  return { tx, ty, scan, land };
}

/** Fly the autopilot for `seconds`, or until `stopWhen` says to stop. Returns the events seen. */
function flyFor(world, seconds, stopWhen) {
  let events = 0;
  const steps = Math.round(seconds / SAMPLE);
  for (let index = 0; index < steps; index += 1) {
    events |= stepWorld(world, autopilotInput(world), SAMPLE);
    if (stopWhen && stopWhen(world, events)) break;
    if (world.status !== 'playing') break;
  }
  return events;
}

/**
 * Set `world` to the named scene (start, flight, discovery or end; any other name is
 * start) and return the screen to draw over it and the best resource to show.
 */
export function stageShot(name, world) {
  resetWorld(world);
  if (name === 'flight') {
    flyFor(world, FLIGHT_SECONDS);
    return { screen: SCREEN_PLAY, best: world.resource };
  }
  if (name === 'discovery') {
    // Fly until the ship lands on its third site, so the discovery banner is up.
    flyFor(world, DISCOVERY_LIMIT_SECONDS, (state, events) => state.charted.size >= 3 && (events & EVENT_LAND) !== 0);
    return { screen: SCREEN_PLAY, best: world.resource };
  }
  if (name === 'end') {
    flyFor(world, END_LIMIT_SECONDS, (state, events) => (events & EVENT_WIN) !== 0);
    return { screen: world.status === 'won' ? SCREEN_OVER : SCREEN_PLAY, best: world.resource };
  }
  flyFor(world, START_SECONDS);
  return { screen: SCREEN_PLAY, best: world.resource };
}
