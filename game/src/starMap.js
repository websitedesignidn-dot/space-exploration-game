// The Velora system: every planet and site worth reaching, with its own place on the
// map, its resource, and the anomaly a scan reveals. Names, colours and resources are
// original to this game. Going further from home costs more fuel and time, and pays more.

export const STAR = { name: 'Velora', x: 640, y: 360, radius: 46, colour: '#ffb347', glow: '#ff8c42' };

/** Resource kinds the ship can bring home. */
export const RESOURCE_IRON = 'iron ore';
export const RESOURCE_WATER = 'water ice';
export const RESOURCE_HELIUM = 'helium-3';
export const RESOURCE_CRYSTAL = 'frost crystals';
export const RESOURCE_EXOTIC = 'exotic matter';

/**
 * The six sites, in chart order from home. `yield` is the resource a landing brings in;
 * `anomaly` is what a scan reveals before the ship commits fuel to fly there.
 */
export const SITES = [
  {
    id: 'haven',
    name: 'Haven',
    kind: 'home station',
    x: 500, y: 300, radius: 22,
    colour: '#7ddf8a', ring: '#3f7d4a',
    resource: null, yield: 0,
    blurb: 'Home station. Refuel here.',
    anomaly: 'Docking cradles open — fuel is free at home.',
  },
  {
    id: 'cinderfall',
    name: 'Cinderfall',
    kind: 'volcanic rock',
    x: 828, y: 244, radius: 26,
    colour: '#e07840', ring: '#8a3d1c',
    resource: RESOURCE_IRON, yield: 24,
    blurb: 'A scorched rock world, rich in iron.',
    anomaly: 'Magnetic veins hum under the crust — iron ore, easy to lift.',
  },
  {
    id: 'verdant',
    name: 'Verdant',
    kind: 'ocean world',
    x: 958, y: 478, radius: 30,
    colour: '#4fb3e0', ring: '#2a6d94',
    resource: RESOURCE_WATER, yield: 30,
    blurb: 'A blue ocean world under thin cloud.',
    anomaly: 'Glacier shelves at the poles — water ice, clean and plentiful.',
  },
  {
    id: 'thistledown',
    name: 'Thistledown',
    kind: 'gas giant',
    x: 352, y: 528, radius: 34,
    colour: '#c9a86a', ring: '#8a6d3f',
    resource: RESOURCE_HELIUM, yield: 36,
    blurb: 'A banded gas giant, slow and heavy.',
    anomaly: 'Helium-3 drifts in the upper bands — skim it from the cloud tops.',
  },
  {
    id: 'frostmere',
    name: 'Frostmere',
    kind: 'ice world',
    x: 176, y: 296, radius: 24,
    colour: '#a8d8ea', ring: '#5d8fa8',
    resource: RESOURCE_CRYSTAL, yield: 42,
    blurb: 'A frozen world that glints like broken glass.',
    anomaly: 'Crystal fields sing in the wind — frost crystals, rare and light.',
  },
  {
    id: 'shimmer',
    name: 'The Shimmer',
    kind: 'anomaly',
    x: 1100, y: 520, radius: 18,
    colour: '#b388ff', ring: '#6d4fc2',
    resource: RESOURCE_EXOTIC, yield: 60,
    blurb: 'Something that is not a planet at all.',
    anomaly: 'The readings make no sense — exotic matter, worth the long burn.',
  },
];

/** Total resource the whole system can yield. */
export const TOTAL_YIELD = SITES.reduce((sum, site) => sum + site.yield, 0);

/** Distance in pixels between two points. */
export function distanceBetween(ax, ay, bx, by) {
  return Math.hypot(bx - ax, by - ay);
}

/** Distance from the ship's position to a site's centre. */
export function distanceToSite(ship, site) {
  return distanceBetween(ship.x, ship.y, site.x, site.y);
}

/** The nearest site to the ship, with its distance. */
export function nearestSite(ship, sites) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of sites) {
    const d = distanceToSite(ship, site);
    if (d < bestDistance) {
      bestDistance = d;
      best = site;
    }
  }
  return { site: best, distance: bestDistance };
}

/** The nearest resource site the ship has not charted yet, with its distance (home station is never a chart target). */
export function nearestUnchartedSite(ship, sites, charted) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of sites) {
    if (site.resource === null) continue;
    if (charted.has(site.id)) continue;
    const d = distanceToSite(ship, site);
    if (d < bestDistance) {
      bestDistance = d;
      best = site;
    }
  }
  return { site: best, distance: bestDistance };
}
