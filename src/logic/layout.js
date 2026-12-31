/* Where the junk and plants go. Saves list junk by position in this order, so
   changing how this uses `random` would break old saves. */

/** Every piece of junk on a new planet. */
export function layoutJunk(data, random) {
  const { base, height, layout, windmillSpots, zones, zoneWidth } = data.rusty;
  const junk = [];
  /* pile: {x,y,radius} to heap junk there, or nothing to scatter it over the zone */
  function place(type, zone, pile) {
    const { radius } = data.junk.types[type];
    for (let k = 0; k < layout.triesPerPiece; k++) {
      let x, y;
      if (pile) {
        const a = random() * Math.PI * 2, d = Math.sqrt(random()) * pile.radius;
        x = pile.x + Math.cos(a) * d; y = pile.y + Math.sin(a) * d;
      } else {
        x = zone * zoneWidth + layout.sideMargin + random() * (zoneWidth - 2 * layout.sideMargin);
        y = layout.topMargin + random() * (height - 2 * layout.topMargin);
      }
      if (Math.hypot(x - base.x, y - base.y) < layout.clearAroundBase) continue;
      if (windmillSpots.some(m => Math.hypot(m.x - x, m.y - y) < layout.clearAroundWindmills)) continue;
      if (junk.some(j => Math.hypot(j.x - x, j.y - y) < j.r + radius + layout.gapBetweenJunk)) continue;
      junk.push({ type, zone, x, y, r: radius, rot: random() * 6.28, alive: 1 });
      return;
    }
  }
  zones.forEach((zone, z) => zone.junk.forEach(({ type, count, pile }) => {
    for (let i = 0; i < count; i++) place(type, z, pile);
  }));
  return junk;
}

/** Plants, each with how clean its zone must be (`th`) before it shows. */
export function layoutPlants(data, random) {
  const { height, layout, zones, zoneWidth } = data.rusty;
  const plants = [];
  for (let z = 0; z < zones.length; z++) {
    for (let i = 0; i < layout.plantsPerZone; i++) {
      const th = random();
      plants.push({
        z, x: z * zoneWidth + 15 + random() * (zoneWidth - 30), y: 25 + random() * (height - 50),
        th, k: th > .8 ? 2 : th > .45 ? 1 : 0, c: ['#ffd84a', '#ff86b0', '#ffffff', '#9ad7ff'][i % 4], s: .7 + random() * .6,
      });
    }
  }
  return plants;
}
