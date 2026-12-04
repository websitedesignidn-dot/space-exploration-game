// Fuel: the resource that makes a route a decision. Every burn costs fuel, a scan
// costs a little, and fuel only comes back at home station or by mining a planet
// the ship lands on. A bad route strands the ship.

import { SHIP } from './config.js';

/** A fresh fuel tank, full. */
export function createFuel() {
  return { amount: SHIP.fuel, max: SHIP.fuel };
}

/** Fuel burned by `seconds` of full thrust. Returns the amount actually burned. */
export function fuelConsumption(seconds) {
  return SHIP.thrustFuelPerSecond * seconds;
}

/** Take `amount` of fuel out of the tank (never below zero). Returns what was taken. */
export function burnFuel(fuel, amount) {
  const taken = Math.min(fuel.amount, amount);
  fuel.amount -= taken;
  return taken;
}

/** Add `amount` of fuel, never above the tank's capacity. Returns what was added. */
export function addFuel(fuel, amount) {
  const added = Math.min(fuel.max - fuel.amount, amount);
  fuel.amount += added;
  return added;
}

/** Fill the tank completely, as docking at home station does. */
export function refuelAtHome(fuel) {
  fuel.amount = fuel.max;
}

/** True when the tank is empty: the ship is stranded. */
export function isOutOfFuel(fuel) {
  return fuel.amount <= 0;
}

/** True when the tank is low enough that the next leg is a gamble. */
export function isFuelLow(fuel) {
  return fuel.amount < fuel.max * 0.25;
}
