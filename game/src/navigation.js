// Ship navigation: thrust with inertia, drift you can see, and the distance the ship
// has actually travelled. The ship never stops dead — it coasts, so every burn is a
// decision about where the ship will end up, not just where it is going.

import { FIELD, SHIP } from './config.js';

/** A fresh ship, docked at home. */
export function createShip(homeX, homeY) {
  return {
    x: homeX,
    y: homeY,
    vx: 0,
    vy: 0,
    /** Heading in radians, for drawing the ship silhouette. */
    angle: -Math.PI / 2,
    /** Total distance flown this mission, in pixels. */
    distanceFlown: 0,
    /** True while the main engine is burning this step. */
    thrusting: false,
    /** Direction of the current burn, for the flame. */
    thrustAngle: 0,
  };
}

/** Clamp a number into a range. Tested: below returns min, above returns max, inside returns itself. */
export function clamp(value, min, max) {
  return value < min ? min : value > max ? max : value;
}

/**
 * Advance the ship one fixed step. `thrust` is {x, y} in -1..1 (keyboard or mouse
 * steering); `fuel` is the fuel module's state, charged for the burn. Returns the
 * fuel burned this step.
 */
export function stepShip(ship, thrust, dt, burnFuel) {
  const magnitude = Math.hypot(thrust.x, thrust.y);
  let burned = 0;
  ship.thrusting = magnitude > 0.05;
  if (ship.thrusting) {
    const nx = thrust.x / (magnitude || 1);
    const ny = thrust.y / (magnitude || 1);
    const power = Math.min(1, magnitude);
    ship.vx += nx * SHIP.thrust * power * dt;
    ship.vy += ny * SHIP.thrust * power * dt;
    ship.thrustAngle = Math.atan2(ny, nx);
    ship.angle = ship.thrustAngle;
    burned = burnFuel(power * dt);
  }
  // Drift: velocity decays slowly, never instantly, so the ship coasts.
  const keep = Math.pow(SHIP.drift, dt);
  ship.vx *= keep;
  ship.vy *= keep;
  // Cap the speed.
  const speed = Math.hypot(ship.vx, ship.vy);
  if (speed > SHIP.maxSpeed) {
    ship.vx = (ship.vx / speed) * SHIP.maxSpeed;
    ship.vy = (ship.vy / speed) * SHIP.maxSpeed;
  }
  const nextX = ship.x + ship.vx * dt;
  const nextY = ship.y + ship.vy * dt;
  ship.distanceFlown += Math.hypot(nextX - ship.x, nextY - ship.y);
  // The map has edges: bounce softly off them instead of leaving the system.
  if (nextX < SHIP.radius) { ship.x = SHIP.radius; ship.vx = Math.abs(ship.vx) * 0.4; }
  else if (nextX > FIELD.width - SHIP.radius) { ship.x = FIELD.width - SHIP.radius; ship.vx = -Math.abs(ship.vx) * 0.4; }
  else ship.x = nextX;
  if (nextY < SHIP.radius) { ship.y = SHIP.radius; ship.vy = Math.abs(ship.vy) * 0.4; }
  else if (nextY > FIELD.height - SHIP.radius) { ship.y = FIELD.height - SHIP.radius; ship.vy = -Math.abs(ship.vy) * 0.4; }
  else ship.y = nextY;
  return burned;
}

/** Current speed in pixels per second. */
export function shipSpeed(ship) {
  return Math.hypot(ship.vx, ship.vy);
}

/** True when the ship is close enough and slow enough to land on `site`. */
export function canLandOn(ship, site, landMargin, landMaxSpeed) {
  const d = Math.hypot(site.x - ship.x, site.y - ship.y);
  return d <= site.radius + landMargin && shipSpeed(ship) <= landMaxSpeed;
}
