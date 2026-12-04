// The discovery log: every thing the ship found, in the order it found it, shown on
// screen so the mission's story is visible at a glance.

/** A fresh, empty log. */
export function createDiscoveryLog() {
  return { entries: [] };
}

/** Add one line to the log. */
export function logDiscovery(log, text) {
  log.entries.push(text);
}

/** The most recent `count` entries, oldest first. */
export function recentDiscoveries(log, count) {
  return log.entries.slice(-count);
}

/** How many discoveries the log holds. */
export function discoveryCount(log) {
  return log.entries.length;
}
