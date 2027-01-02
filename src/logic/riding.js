import { freeSpot, rollOver } from './driving.js';
import { distanceBetween } from './planet.js';
import { playerRadius, topSpeed, trackPower, vehicleKind } from './vehicle-ladder.js';

/* Vehicles: getting in and out, driving, calling and resetting. To the rules a vehicle is a circle on the ground, so it can't flip over.
   Bouncing and leaning are only for show (src/vehicles3d.js). While driving, the player is where the vehicle is.
     save.driving: the vehicle the player sits in, or ''. save.last: the one that was used last, or ''
     game.parked: {name: {at, east, a}} for the others
     game.drive: {speed: now, fuel: boost left from 0 to 1, boosting, aim: which way the player sweeps from the seat} */

export const STANDING = { speed: 0, fuel: 1, boosting: false, aim: 0 };

const turnTo = angle => Math.atan2(Math.sin(angle), Math.cos(angle)); // the short way round
const shareOf = (low, high, n) => Math.max(low, Math.min(high, n));

/** Step: drives. It turns towards where the stick points, as walking does, and always goes the way it faces. */
export function driveVehicle(data, game, { move, boost, dt }) {
  const { driving } = game.save;
  if (!driving) return { game, events: [] };
  const { boost: tank, slowDown, speedUp, turnSpeed, turningSpeed } = vehicleKind(data, driving), push = Math.min(1, Math.hypot(move.x, move.y));
  let { boosting, fuel, speed } = game.drive, { player } = game;
  boosting = Boolean(boost) && push > 0 && fuel > 0 && (boosting || fuel >= tank.startsAt);
  fuel = shareOf(0, 1, fuel + (boosting ? -dt / tank.seconds : dt / tank.refillSeconds));

  const turn = push ? turnTo(Math.atan2(move.y, move.x) - player.a) : 0, a = player.a + shareOf(-turnSpeed * dt, turnSpeed * dt, turn);
  // In a sharp turn it slows down, so it comes around in a small circle.
  const goal = push * topSpeed(data, game.save, driving) * (boosting ? trackPower(data, game.save, driving, 'power') : 1) * Math.max(turningSpeed, Math.cos(turn));
  speed = goal + (speed - goal) * Math.exp(-dt * (goal > speed ? speedUp : slowDown));
  if (!push && speed < 4) speed = 0;

  const went = speed ? rollOver(data, game, player, a, speed * dt, playerRadius(data, game.save)) : { frame: player, region: game.region, closed: null };
  const events = [], { region } = went;
  if (went.closed !== null) events.push({ type: 'regionClosed', region: went.closed });
  if (region !== game.region && game.region >= 0) events.push({ type: 'enteredRegion', region });
  player = { at: went.frame.at, east: went.frame.east, a };
  return { game: { ...game, player, region, drive: { ...game.drive, boosting, fuel, speed } }, events };
}

/** The vehicle that is close enough to get into, or null: {id, away}. */
export function vehicleNear(data, { parked, player, save }) {
  if (save.driving) return null;
  const near = Object.keys(parked).map(id => ({ id, away: distanceBetween(data, parked[id].at, player.at) })).filter(({ away }) => away < data.vehicles.enterWithin);
  return near.sort((a, b) => a.away - b.away)[0] ?? null;
}

/** Getting in. Returns {game, events}, like the steps in game.js. */
export function enterVehicle(data, game, id) {
  const { driving } = game.save, spot = game.parked[id];
  if (driving || !spot || distanceBetween(data, spot.at, game.player.at) >= data.vehicles.enterWithin) return { game, events: [] };
  return { game: { ...game, player: spot, drive: { ...STANDING, aim: spot.a }, save: { ...game.save, driving: id, last: id } }, events: [{ type: 'gotIn', vehicle: id }] };
}

/** Getting out, on free ground beside it. */
export function exitVehicle(data, game) {
  const { driving } = game.save, { player } = game, { bodyRadius } = data.bots.player;
  if (!driving) return { game, events: [] };
  const beside = freeSpot(data, game, player, vehicleKind(data, driving).radius + bodyRadius + 2, bodyRadius, data.vehicles.enterWithin - 1) ?? player;
  return {
    game: { ...game, player: { at: beside.at, east: beside.east, a: player.a }, drive: STANDING, parked: { ...game.parked, [driving]: player }, save: { ...game.save, driving: '' } },
    events: [{ type: 'gotOut', vehicle: driving }],
  };
}

/** Could the last vehicle be called? Not when it is right here. */
export const canCall = (data, { parked, player, save }) => !save.driving && Boolean(parked[save.last]) && distanceBetween(data, parked[save.last].at, player.at) > data.vehicles.callFrom;
/** Brings the last vehicle to the player, onto free ground. */
export function callVehicle(data, game) {
  const { player, save: { last } } = game;
  if (!canCall(data, game)) return { game, events: [] };
  const { radius } = vehicleKind(data, last), spot = freeSpot(data, game, player, radius + data.bots.player.bodyRadius + 8, radius, data.vehicles.callFrom - 1);
  if (!spot) return { game, events: [{ type: 'noRoom' }] };
  return { game: { ...game, parked: { ...game.parked, [last]: { ...spot, a: player.a } } }, events: [{ type: 'vehicleCame', vehicle: last, at: spot.at }] };
}

/** Puts the vehicle back on free ground, standing still. */
export function resetVehicle(data, game) {
  if (!game.save.driving) return { game, events: [] };
  const spot = freeSpot(data, game, game.player, 0, playerRadius(data, game.save)) ?? game.player;
  return { game: { ...game, player: { at: spot.at, east: spot.east, a: game.player.a }, drive: { ...game.drive, speed: 0, boosting: false } }, events: [{ type: 'vehicleReset' }] };
}
