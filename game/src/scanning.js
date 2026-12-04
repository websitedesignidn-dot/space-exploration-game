// Scanning: the action that answers before the ship commits fuel. A scan reveals a
// planet's resource and anomaly while the ship is still far away, so the next move
// is chosen with the facts in hand instead of a guess.

import { SCAN_RANGE, SCAN_FUEL_COST } from './config.js';
import { distanceToSite } from './starMap.js';
import { burnFuel } from './fuel.js';

/** A fresh scan record: nothing revealed yet. */
export function createScans() {
  return { scanned: new Set(), lastScan: null };
}

/** True when `site` has been scanned. */
export function isScanned(scans, site) {
  return scans.scanned.has(site.id);
}

/**
 * Scan the nearest unscanned site within range. Costs fuel; reveals the site's
 * resource and anomaly and writes it into the discovery log. Returns the scanned
 * site, or null when nothing is in range or already scanned.
 */
export function scanForAnomaly(scans, ship, sites, fuel, logDiscovery) {
  let best = null;
  let bestDistance = Infinity;
  for (const site of sites) {
    if (site.resource === null) continue; // Home station needs no scan.
    if (scans.scanned.has(site.id)) continue;
    const d = distanceToSite(ship, site);
    if (d <= SCAN_RANGE && d < bestDistance) {
      bestDistance = d;
      best = site;
    }
  }
  if (best === null) return null;
  burnFuel(fuel, SCAN_FUEL_COST);
  scans.scanned.add(best.id);
  scans.lastScan = { site: best, distance: Math.round(bestDistance) };
  logDiscovery(`Scan: ${best.name} — ${best.anomaly}`);
  return best;
}
