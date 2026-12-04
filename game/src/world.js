// The world: one mission in the Velora system. Chart every resource site, bring the
// resource home, and come back to Haven before the fuel or the clock runs out.
// Landing on a planet charts it and mines its resource; scanning reveals it first.

import {
  FIELD, STEP, MISSION_SECONDS, LAND_MARGIN, LAND_MAX_SPEED, LAND_FUEL_BONUS,
} from './config.js';
import { createRandom } from './random.js';
import { SITES, STAR, TOTAL_YIELD, distanceToSite } from './starMap.js';
import { createShip, stepShip, canLandOn, shipSpeed } from './navigation.js';
import { createFuel, burnFuel, addFuel, refuelAtHome, isOutOfFuel, fuelConsumption } from './fuel.js';
import { createScans, scanForAnomaly, isScanned } from './scanning.js';
import { createDiscoveryLog, logDiscovery } from './discoveryLog.js';

export const EVENT_SCAN = 1;
export const EVENT_LAND = 2;
export const EVENT_WIN = 4;
export const EVENT_LOSE = 8;
export const EVENT_REFUEL = 16;

export const HOME_ID = 'haven';

/** The five resource sites the mission must chart (home station is not charted). */
export const CHART_SITES = SITES.filter((site) => site.id !== HOME_ID);

/** A fresh mission state. */
export function createWorld(random) {
  const home = SITES.find((site) => site.id === HOME_ID);
  const stars = [];
  for (let i = 0; i < 170; i += 1) {
    stars.push({
      x: random() * FIELD.width,
      y: random() * FIELD.height,
      size: 0.6 + random() * 1.8,
      twinkle: random() * Math.PI * 2,
    });
  }
  return {
    random,
    stars,
    ship: createShip(home.x, home.y + home.radius + 26),
    fuel: createFuel(),
    scans: createScans(),
    log: createDiscoveryLog(),
    charted: new Set(),
    resource: 0,
    timeLeft: MISSION_SECONDS,
    timeUsed: 0,
    status: 'playing',
    loseReason: null,
    /** True while the ship sits docked at home (set on arrival, cleared on leaving). */
    docked: false,
    /** Last landing, for the banner: { site, text, timer }. */
    landedBanner: null,
    /** Scan pulse for the renderer: { x, y, timer }. */
    scanPulse: null,
    /** True once every resource site is charted. */
    allCharted: false,
  };
}

/** Reset a world to a fresh mission (same seed, same starfield). */
export function resetWorld(world) {
  const fresh = createWorld(world.random);
  Object.assign(world, fresh);
}

/** Resource still out there, uncollected. */
export function resourceRemaining(world) {
  return TOTAL_YIELD - world.resource;
}

/** How many of the five resource sites are charted. */
export function chartedCount(world) {
  return world.charted.size;
}

/** True when the ship is docked at home and the mission is complete. */
export function missionComplete(world) {
  return world.status === 'won';
}

/**
 * Land on a site the ship is close and slow enough for. Charts the site, mines its
 * resource (and a little fuel), or refuels at home. Returns the site, or null.
 */
export function landOnPlanet(world, site) {
  if (world.status !== 'playing') return null;
  if (!canLandOn(world.ship, site, LAND_MARGIN, LAND_MAX_SPEED)) return null;
  if (site.id === HOME_ID) {
    refuelAtHome(world.fuel);
    if (!world.docked) {
      logDiscovery(world.log, 'Docked at Haven — tanks refilled.');
      world.landedBanner = { site, text: 'DOCKED AT HAVEN — FUEL FULL', timer: 2.5 };
    }
    world.docked = true;
    if (world.allCharted) {
      world.status = 'won';
      logDiscovery(world.log, 'Mission complete — every site charted, crew home.');
      return site;
    }
    return site;
  }
  if (world.charted.has(site.id)) {
    world.landedBanner = { site, text: `${site.name.toUpperCase()} ALREADY CHARTED`, timer: 1.5 };
    return site;
  }
  world.charted.add(site.id);
  world.resource += site.yield;
  addFuel(world.fuel, LAND_FUEL_BONUS);
  logDiscovery(world.log, `Landed on ${site.name} — found ${site.yield} ${site.resource}.`);
  world.landedBanner = {
    site,
    text: `DISCOVERED: ${site.yield} ${site.resource.toUpperCase()} ON ${site.name.toUpperCase()}`,
    timer: 3,
  };
  if (world.charted.size === CHART_SITES.length) {
    world.allCharted = true;
    logDiscovery(world.log, 'All sites charted — return to Haven!');
  }
  return site;
}

/**
 * Advance the mission one fixed step. `input` is { tx, ty, scan, land }.
 * Returns event flags (EVENT_SCAN, EVENT_LAND, EVENT_WIN, EVENT_LOSE, EVENT_REFUEL).
 */
export function stepWorld(world, input, dt = STEP) {
  if (world.status !== 'playing') return 0;
  let events = 0;
  world.timeLeft -= dt;
  world.timeUsed += dt;
  if (world.timeLeft <= 0) {
    world.timeLeft = 0;
    world.status = 'lost';
    world.loseReason = 'time';
    logDiscovery(world.log, 'Mission clock ran out — the window closed.');
    return EVENT_LOSE;
  }
  if (world.landedBanner !== null) {
    world.landedBanner.timer -= dt;
    if (world.landedBanner.timer <= 0) world.landedBanner = null;
  }
  if (world.scanPulse !== null) {
    world.scanPulse.timer -= dt;
    if (world.scanPulse.timer <= 0) world.scanPulse = null;
  }

  stepShip(world.ship, { x: input.tx, y: input.ty }, dt, (seconds) => burnFuel(world.fuel, fuelConsumption(seconds)));

  if (input.scan) {
    const scanned = scanForAnomaly(world.scans, world.ship, SITES, world.fuel, (text) => logDiscovery(world.log, text));
    if (scanned !== null) {
      events |= EVENT_SCAN;
      world.scanPulse = { x: scanned.x, y: scanned.y, timer: 0.9 };
    }
  }

  if (input.land) {
    let target = null;
    let bestDistance = Infinity;
    for (const site of SITES) {
      const d = distanceToSite(world.ship, site);
      if (d < bestDistance) {
        bestDistance = d;
        target = site;
      }
    }
    if (target !== null && canLandOn(world.ship, target, LAND_MARGIN, LAND_MAX_SPEED)) {
      const before = world.fuel.amount;
      const landed = landOnPlanet(world, target);
      if (landed !== null) {
        events |= EVENT_LAND;
        if (landed.id === HOME_ID) events |= EVENT_REFUEL;
        if (world.status === 'won') events |= EVENT_WIN;
      }
      void before;
    }
  }

  // Docking at home by drifting in slow also refuels (no button needed at home).
  // It fires once per docking, not once per step, so the log stays readable.
  const home = SITES.find((site) => site.id === HOME_ID);
  const nearHome = world.status === 'playing' && canLandOn(world.ship, home, LAND_MARGIN, LAND_MAX_SPEED);
  if (nearHome && !world.docked) {
    world.docked = true;
    refuelAtHome(world.fuel);
    events |= EVENT_REFUEL;
    if (world.allCharted) {
      world.status = 'won';
      events |= EVENT_WIN;
      logDiscovery(world.log, 'Mission complete — every site charted, crew home.');
    } else {
      logDiscovery(world.log, 'Docked at Haven — tanks refilled.');
      world.landedBanner = { site: home, text: 'DOCKED AT HAVEN — FUEL FULL', timer: 2.5 };
    }
  } else if (!nearHome) {
    world.docked = false;
  }

  if (world.status === 'playing' && isOutOfFuel(world.fuel)) {
    world.status = 'lost';
    world.loseReason = 'fuel';
    logDiscovery(world.log, 'Fuel exhausted — the ship drifts, stranded.');
    events |= EVENT_LOSE;
  }
  return events;
}

/** The site the ship is close enough to land on right now, or null. */
export function landableSite(world) {
  for (const site of SITES) {
    if (canLandOn(world.ship, site, LAND_MARGIN, LAND_MAX_SPEED)) return site;
  }
  return null;
}

/** The nearest unscanned site within scan range, or null. */
export function scannableSite(world) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of SITES) {
    if (isScanned(world.scans, site)) continue;
    const d = distanceToSite(world.ship, site);
    if (d < bestDistance) {
      bestDistance = d;
      best = site;
    }
  }
  return best;
}
