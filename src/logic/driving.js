import { zoneAt, zonesWide } from './zones.js';

/** Step: moves and turns the golem, keeps it on the map, and notices a new zone. */
export function driveGolem(data, game, { move, dt }) {
  const { bodyRadius, turnSpeed } = data.bots.golem;
  const speed = data.upgrades.wheels.speed[game.save.wheels];
  let { x, y, a } = game.golem;
  if (move.x || move.y) {
    x += move.x * speed * dt; y += move.y * speed * dt;
    let turn = Math.atan2(move.y, move.x) - a;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn)); // the short way round
    a += turn * Math.min(1, dt * turnSpeed);
  }
  x = Math.max(bodyRadius, Math.min(zonesWide(data) - bodyRadius, x));
  y = Math.max(bodyRadius, Math.min(data.rusty.height - bodyRadius, y));

  const zone = zoneAt(data, x);
  const events = zone !== game.zone && game.zone >= 0 ? [{ type: 'enteredZone', zone }] : [];
  return { game: { ...game, golem: { x, y, a }, zone }, events };
}
