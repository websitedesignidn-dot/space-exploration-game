// Every tuning number and colour for Starlight Cartographer, in one place.
// The playfield is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** The mission clock: seconds of play before the window to chart the system closes. */
export const MISSION_SECONDS = 300;

/** How far the ship must be from a planet's centre to land on it (planet radius + this). */
export const LAND_MARGIN = 30;

/** How close the ship must be, and how slow, for a landing to count. */
export const LAND_MAX_SPEED = 150;

/** Scan range: a planet must be within this distance to be scanned. */
export const SCAN_RANGE = 430;

/** Fuel cost of one scan. */
export const SCAN_FUEL_COST = 2;

/** Fuel mined back when landing on a resource planet. */
export const LAND_FUEL_BONUS = 8;

export const SHIP = {
  radius: 13,
  /** Acceleration while thrusting, pixels per second squared. */
  thrust: 340,
  /** Top speed the ship is allowed to reach. */
  maxSpeed: 280,
  /** Fraction of velocity kept each second while coasting (drift you can feel). */
  drift: 0.82,
  /** Starting fuel. */
  fuel: 80,
  /** Fuel burned per second of full thrust. */
  thrustFuelPerSecond: 7,
};

export const PALETTE = {
  backdrop: '#05070f',
  star: '#ffd9a0',
  panel: '#101827',
  panelEdge: '#2b3a55',
  text: '#eef2f8',
  muted: '#9aa7bd',
  bright: '#ffd166',
  fuel: '#7ddf8a',
  fuelLow: '#ff6b5e',
  resource: '#6fd3ff',
  scan: '#b388ff',
  ship: '#ffcf5c',
  flame: '#ff8c42',
  log: '#c8d3e6',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'starlight-cartographer.best';
