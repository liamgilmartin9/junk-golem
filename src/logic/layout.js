import { BASE_FRAME, distanceBetween, frameAt, frameTowards, isNear, localSpot, placeFrom } from './planet.js';
import { borderBend, regionAt, regionCenter } from './regions.js';

/* Where the junk, rocks, plants and borders go. Saves list junk by position in this order:
   region by region, and type by type as in data/rusty.json. */

/** A place anywhere on the planet, all equally likely. */
function anyPlace(random) {
  const up = random() * 2 - 1, turn = random() * 2 * Math.PI, side = Math.sqrt(1 - up * up);
  return [side * Math.cos(turn), up, side * Math.sin(turn)];
}

/** Places near the base that stay free: [place, how far around it]. */
const keptFree = (data, more = 0) => [[BASE_FRAME.at, data.rusty.layout.clearAroundBase + more],
  ...data.rusty.windmillSpots.map(({ x, y }) => [placeFrom(data, BASE_FRAME, x, y), data.rusty.layout.clearAroundWindmills + more])];

/** Every piece of junk on a new planet, heaped in the piles of its region. */
export function layoutJunk(data, random) {
  const { layout, regions } = data.rusty, junk = [], free = keptFree(data);
  const heaps = regions.map(({ piles }) => piles.map(pile => ({ ...pile, frame: frameTowards(data, BASE_FRAME, pile), placed: new Map() })));
  /* The pieces in each heap are kept by the square they are in, so a new piece is only compared with the ones around it. */
  const square = 2 * Math.max(...Object.values(data.junk.types).map(type => type.radius)) * layout.closeness;
  const squareOf = (x, y) => `${Math.floor(x / square)},${Math.floor(y / square)}`;
  const crowded = ({ placed }, x, y, radius) => {
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      for (const j of placed.get(squareOf(x + a * square, y + b * square)) ?? []) if (Math.hypot(j.x - x, j.y - y) < (j.r + radius) * layout.closeness) return true;
    }
    return false;
  };
  function place(type, region) {
    const { radius } = data.junk.types[type], total = heaps[region].reduce((sum, { share }) => sum + share, 0);
    for (let k = 0; k < layout.triesPerPiece; k++) {
      let pick = random() * total;
      const heap = heaps[region].find(({ share }) => (pick -= share) < 0) ?? heaps[region][0];
      const a = random() * Math.PI * 2, d = Math.sqrt(random()) * heap.radius, x = Math.cos(a) * d, y = Math.sin(a) * d;
      if (crowded(heap, x, y, radius)) continue;
      const at = placeFrom(data, heap.frame, x, y);
      if (free.some(([spot, around]) => distanceBetween(data, spot, at) < around)) continue;
      const near = squareOf(x, y);
      heap.placed.set(near, [...heap.placed.get(near) ?? [], { x, y, r: radius }]);
      junk.push({ type, region, at, r: radius, rot: random() * 6.28, alive: 1 });
      return;
    }
    throw new Error(`No room for ${type} in ${regions[region].name}. Make a pile in data/rusty.json bigger.`);
  }
  regions.forEach((region, z) => region.junk.forEach(({ type, count }) => {
    for (let i = 0; i < count; i++) place(type, z);
  }));
  return junk;
}

/** Big things that stay: {at, region, shape, size, turn, r, height}. The player walks around them. They keep clear of each other, the base, the piles and the borders. */
export function layoutRocks(data, random) {
  const { landmark, layout, radius, regions } = data.rusty, rocks = [], taken = [];
  const take = (at, around) => taken.push({ at, cos: Math.cos(around / radius), sin: Math.sin(around / radius) });
  const ship = frameTowards(data, BASE_FRAME, landmark);
  rocks.push({ at: ship.at, region: regionAt(data, ship.at), shape: 'landmark', size: 1, turn: 0, r: landmark.footRadius, height: landmark.footHeight });
  for (const [at, around] of keptFree(data, 120)) take(at, around);
  for (const pile of regions.flatMap(({ piles }) => piles)) take(frameTowards(data, BASE_FRAME, pile).at, pile.radius + layout.gapAroundRocks);
  take(ship.at, landmark.footRadius + layout.gapAroundRocks);
  const wanted = regions.map(({ rocks: kinds }) => kinds.flatMap(kind => Array(kind.count).fill(kind)));
  for (let k = 0; k < layout.triesForRocks && wanted.some(list => list.length); k++) {
    const at = anyPlace(random), region = regionAt(data, at), [kind] = wanted[region], grow = random(), turn = random() * 6.28;
    if (!kind) continue;
    const size = kind.size[0] + (kind.size[1] - kind.size[0]) * grow, r = kind.radius * size;
    const cos = Math.cos(r / radius), sin = Math.sin(r / radius);
    if (taken.some(spot => isNear(at, spot.at, spot.cos * cos - spot.sin * sin))) continue; // the same as nearnessOf(around + r), but quicker
    const frame = frameAt(at), edge = r + layout.gapAtBorders;
    if (![0, 1, 2, 3, 4, 5, 6, 7].every(i => regionAt(data, placeFrom(data, frame, edge * Math.cos(i * Math.PI / 4), edge * Math.sin(i * Math.PI / 4))) === region)) continue;
    wanted[region].shift();
    rocks.push({ at, region, shape: kind.shape, size, turn, r, height: kind.height * size });
    take(at, r + layout.gapAroundRocks);
  }
  return rocks;
}
/** Plants, each with how clean its region must be (`th`) before it shows. */
export function layoutPlants(data, random) {
  return Array.from({ length: data.rusty.layout.plants }, (_, i) => {
    const at = anyPlace(random), th = random();
    return { at, region: regionAt(data, at), th, k: th > .8 ? 2 : th > .45 ? 1 : 0, c: ['#ffd84a', '#ff86b0', '#ffffff', '#9ad7ff'][i % 4], s: .7 + random() * .6 };
  });
}

/** Small stones all over the planet, just to look at. */
export const layoutStones = (data, random) => Array.from({ length: data.rusty.layout.stones }, () => ({ at: anyPlace(random), turn: random() * 3, size: random() }));

/** Every border, as spots along it: {at, east: along the border, sides: [the region on the left, the one on the right]}. */
export function layoutBorders(data, every) {
  const { radius, regions } = data.rusty, spots = [], step = every / radius * 180 / Math.PI;
  const add = (frame, next) => {
    const along = localSpot(data, frame, next), d = Math.hypot(along.x, along.y), x = along.x / d, y = along.y / d;
    const sides = [-1, 1].map(side => regionAt(data, placeFrom(data, frame, -y * 30 * side, x * 30 * side)));
    if (sides[0] !== sides[1]) spots.push({ at: frame.at, next, sides });
  };
  const circle = land => { // all around a round region
    const center = regionCenter(data, land), spot = bearing => frameTowards(data, center, { away: land.radius + borderBend(data, bearing), bearing });
    const turn = step / Math.sin(land.radius * Math.PI / 180);
    for (let bearing = 0; bearing < 360; bearing += turn) add(spot(bearing), spot(bearing + turn).at);
  };
  const line = land => { // from the base to the far side, where one part begins
    const spot = away => frameTowards(data, BASE_FRAME, { away, bearing: land.from + borderBend(data, away) });
    for (let away = step; away < 180 - step; away += step) add(spot(away), spot(away + step).at);
  };
  for (const { land } of regions) if (land.radius) circle(land); else line(land);
  return spots;
}

/** The ridges of packed scrap that close off regions: {at, region: the closed one, turn, size, r, height}. Each goes away when its region opens. */
export function layoutRidges(data, random) {
  const { regions, ridge } = data.rusty;
  return layoutBorders(data, ridge.every).flatMap(({ at, next, sides }) => {
    const [one, two] = sides.map(region => regions[region].needsScoop);
    if (one === two) return [];
    const inside = one > two ? -1 : 1, frame = frameAt(at), along = localSpot(data, frame, next), d = Math.hypot(along.x, along.y);
    const grow = random(), size = ridge.size[0] + (ridge.size[1] - ridge.size[0]) * grow, back = ridge.inside + random() * 20;
    return [{ at: placeFrom(data, frame, -along.y / d * back * inside, along.x / d * back * inside), region: sides[one > two ? 0 : 1], turn: random() * 6.28, size, r: 60 * size, height: ridge.height * size }];
  });
}
