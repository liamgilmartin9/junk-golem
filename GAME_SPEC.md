# Junk Golem: game spec

Source of truth for the game. Describes the target 3D game; the current build is a third-person 3D greybox of Rusty with the prototype's rules. The 2D top-down prototype is still there with `?2d` in the address. Items marked "proposed" are starting choices the owner can change. Put all new tuning values in `data/*.json` once it exists.

## Identity and pitch

A small cleanup robot restores junk-covered planets, one planet at a time, clearing the junk and regrowing life from the samples hidden inside it.

Pillars:
- **Satisfying cleanup:** every tool makes junk pop, tumble, and squeeze in a way that feels physical.
- **Growing power:** each upgrade visibly changes how much the golem can clear.
- **Life comes back:** a dead brown world slowly fills with plants and creatures the player found and regrew.
- **Every planet stays home:** restored planets become prettier and keep helping future progress.

Scope: a solo, cozy browser game in third-person 3D, for PC and phone from the start. Finish the full loop on Rusty and Bog (clean, regrow, build, return later) before adding more planets.

Tech: Three.js in the browser, built into one playable `index.html` from source with Three.js bundled inside. Target 60 fps on a mid-range phone. Procedural geometry and Web Audio synth sound; no external model or texture files.

## Core loop

**Moment to moment:** dig into junk with a tool → fill the Belly → return to the SQUISH pad → junk becomes cubes, and cubes stack into towers near base → samples go to the lab/greenhouse → spend cubes in the Shop.

**Per planet:** start using the golem's own hands → buy Scoop upgrades to handle bigger junk and open the next zone → unlock better tools → clean 100% of the junk and regrow every required species → rain falls and the planet is fully restored → build on it and travel to the next planet.

**Across planets:** bot upgrades and tools carry over. Return to old planets to collect passive cubes, stock up on unique materials, craft parts, build helper bots for the next planet, and enjoy the regrown life. Take those supplies to the next, bigger planet.

Restoration = cleaning plus regrowing life. Proposed meter: a big "Planet % restored" bar, half weight on junk cleaned and half on required species regrown, with both parts shown underneath. Previous meters used floored percentages; keep showing 100% only when the goal is truly complete. Collecting a piece of junk counts it as cleaned when it is picked up.

## Life samples

The rare valuables buried in junk are small life samples, such as DNA samples and plant samples (seeds, spores).
- Digging reveals them. Rarer samples lie deeper and inside bigger piles. A scanner/magnet upgrade helps locate them, starting with Rusty's Magnet Arm.
- Proposed: samples go into a separate sample pouch and are delivered when the player returns to base, leaving the whole Belly free for junk.
- Bring them to the lab/greenhouse at base. A basic lab/greenhouse is available from the start (proposed), and grows larger with the planet.
- Each new sample regrows one species: plants first, then creatures. Regrown species appear visibly across the planet, advance glow-up stages, and decorate and populate the cozy home base.
- A collection log per planet (herbarium for plants, bestiary for creatures) shows found and still-missing species.
- Proposed: every required sample is placed in the planet's junk ahead of time, and every tool, including the blaster, keeps samples safe, so cleaning everything reveals every sample. Duplicate samples and exact placement rules: TBD, tune in data.
- Sample types and counts: TBD, tune in data.

## Controls

Every feature works with both PC and touch before it counts as done. Show the prompts for the input the player is using.

| PC action | Input |
| --- | --- |
| Move | WASD (arrow keys also work) |
| Turn the camera | Mouse (click the game to capture the mouse) |
| Zoom | Mouse wheel, or the on-screen + and - buttons |
| Use tool | Left click or hold left click |
| Swap tools | Number keys 1–9 |
| Interact, enter/exit digger | E |
| Pause, close menu | Esc (also releases the mouse) |
| Shop, collection log | Click their on-screen buttons |

| Phone action | Touch |
| --- | --- |
| Move | Left-side joystick |
| Turn the camera | Drag on the right side of the screen |
| Zoom | Pinch with two fingers, or the on-screen + and - buttons |
| Use tool | Tap or hold Use |
| Swap tools | Tool buttons or a previous/next tool button |
| Interact, enter/exit digger | Context button that appears when near something usable |
| Empty, shop, log, pause | On-screen buttons |
| Digging vehicle | Same joystick to drive and steer, drag to look |

- **Camera:** it orbits behind and slightly above the golem, and the golem turns to face where it moves. Zoom goes from close over the shoulder to far enough to see a whole zone. All the way in switches smoothly to first person and hides the golem's body. Zoom and follow are smooth. When junk or terrain comes between the camera and the golem, the camera moves in, and tips up over high junk, so the golem stays visible. The save remembers the zoom. Numbers are in `data/view3d.json`.
- **Aiming:** zoomed out, using a tool takes the junk in front of the golem within reach, and the crosshair shows which piece. In first person the player aims the crosshair.
- Support moving, looking, and using a tool at the same time on touch.
- Every touch button is at least 44×44 px. Keep controls inside the iPhone safe area. Support portrait and landscape.
- Walking onto the SQUISH pad empties the Belly automatically, as in the prototype.

## Tools and upgrades ladder

Collecting follows the feel of *A Game About Needle In A Haystack* and Roblox *Clean the Moon*: start small, dig through huge piles, and end with machines doing much of the work. Prototype numbers below are starting values.

Rusty's junk:

| Tier | Junk | Cube value | Belly space | Metal |
| --- | --- | --- | --- | --- |
| 0 | can | 1 | 1 | yes |
| 1 | box | 3 | 1 | no |
| 2 | tire, bike | 8 | 2 | yes |
| 3 | car | 25 | 4 | yes |
| 4 | Big Heap chunk | 80 | 8 | no |

The 2D prototype scattered about 158 pieces across Rusty. The 3D version uses larger diggable piles; new counts are TBD, tune in data.

Tool ladder, earlier tools remain usable:

| # | Tool | What it does | Cost and tuning |
| --- | --- | --- | --- |
| 1 | Golem's own little hands | Pick up cans one at a time | Starts unlocked |
| 2 | Scoop | Scoops a wider patch. Each Scoop upgrade is needed for the next junk tier and opens the next zone | 15, 50, 200, 800 cubes |
| 3 | Compactor/grab arm | Grabs big junk such as cars and chunks; the load swings with its weight. Handles big junk once the matching Scoop tier is owned (proposed) | TBD, tune in data |
| 4 | Junk blaster | Knocks piles apart into loose junk; has a cooldown | TBD, tune in data |
| 5 | Vacuum | Sucks up loose junk and builds heat; stops to cool when overheated. Upgrade suction, cooling, and tank separately | TBD, tune in data |
| 6 | Rideable digger | Vehicle that clears huge amounts quickly | TBD, tune in data |
| 7 | Helper bots | Collect junk and haul it to the SQUISH pad automatically | 100 cubes, then double each time |

Prototype helpers: maximum 6; they collect up to the player's tier, capped at tires and bikes. Helper bots built by factories add to this (see building).

Bot upgrades, kept on every planet:

| Upgrade | Costs (cubes) | Effect |
| --- | --- | --- |
| Scoop | 15, 50, 200, 800 | Tiers 0 → 4; opens bigger junk and the next zone |
| Belly | 10, 30, 90, 270, 800 | Capacity 5 → 10 → 20 → 40 → 80 → 160 |
| Wheels | 8, 25, 75, 225 | Prototype speeds 130 → 170 → 215 → 265 → 320; keep the same ratios in 3D |
| Squisher | 20, 60, 180, 540 | Multiplier 1 → 1.5 → 2.25 → 3.4 → 5 |
| Helper bot | 100, then doubles | See above |

SQUISH gives the cargo's cube value times the Squisher multiplier, rounded, minimum 1.

Rusty only:
- Windmill: 40, 120, 360 cubes. Each level makes 0.5 cubes per second and adds a windmill. These become the first cube farms.
- Magnet Arm: 100 cubes. Pulls nearby metal junk the player can carry. Extended to also detect buried samples; a scanner upgrade (TBD) improves range.

Proposed: newly unlocked tools carry over to every planet, like bot upgrades. Scanner upgrades for later planets: TBD. Every upgrade should change the look of the tool or bot slightly.

Cube towers: delivered cubes stack into towers near base. Proposed: towers show the total cubes ever made on that planet and stay standing when cubes are spent; group large totals into fewer rendered stacks for performance.

## Planets

Color script: start in warm, dry sepia and move to cooler, mistier worlds, so each new planet feels different. Restored versions of every planet gain fresh greens and life. Palettes and unique material names below are proposed.

### 1. Rusty
- Zones: Can Pile, Old Street, Scrap Fields, Car Dump, The Big Heap, with the SQUISH pad at the base in Can Pile.
- Before: hazy dusty orange and sepia. Ground #8A6A4A, deep piles #5C4030, rust #B4704A, sky and fog #D9B48C, shadows #5E7190.
- After: grass #6FAE4F, leaves #3F8F36, clear sky #A9CFE0; still keeps some warm earth and repaired cube towers.
- Unique material: **Tempered Scrap**.
- Cleanup ends with rain; Rusty turns green.

### 2. Bog
- Misty, cool, sunk junk in murky wetlands. Zones and junk: TBD.
- Before: mud #5F5A4E, stagnant water #4F6663, junk #77706A, sky and fog #A9B5AE, shadows #4E5578.
- After: clear blue-green pools #4E9C91, moss #5DAA62, pale sky #C5DDE0.
- Unique material: **Bog Resin**.

### 3. Later planets
- Names, zones, palettes, junk, samples, and materials: TBD. Give each its own palette and unique material, and make the next one contrast with the previous one.

Each planet has its own samples and species. Travel freely between unlocked planets from the ship at base (proposed).

## Restored-planet building

Fully restored planets open four building types. Payments are cubes, and upgrades also use materials where listed; costs and rates: TBD, tune in data.

| Building | What it does | How it helps progression |
| --- | --- | --- |
| Cozy home base | Decorate with finds; regrown plants fill the yard and creatures move back in | Shows off the collection log in the world and gives the player a place to return to; more species and decorations bring more creatures |
| Bot factory | Builds helper bots the player can take to the next planet | A head start on the next planet; upgrades build more or better helpers (TBD) |
| Cube farm | Windmills, gardens, and recyclers make cubes over time, including while the player is away | Steady income for the next planet. Regrown plant species improve gardens (proposed) |
| Workshop | Crafts tools and parts from that planet's unique materials | Makes stronger tools and parts needed for later planets |

- The player needs to go back. Each workshop on an old planet makes parts used on later planets, and reaching a new planet unlocks new recipes on old ones (proposed).
- Unique materials stay available after cleanup: cube farms and recyclers slowly produce that planet's material (proposed).
- Offline income: calculate from time since the last save. Cap: TBD, tune in data. A welcome-back summary shows cubes earned.
- Building placement: pick a building, preview it, then place or cancel, on both PC and touch. Keep paths, the SQUISH pad, and the lab/greenhouse clear.

Glow-up stages, driven by investment and regrown species (thresholds TBD, tune in data):

| Stage | Look |
| --- | --- |
| 0. Freshly restored | Rain has passed; bare soil, small sprouts, dusty patched buildings |
| 1. First growth | Grass patches, flowers, young plants, repaired paths and buildings |
| 2. Living town | Trees, gardens, small creatures, working farms, warm lights |
| 3. Thriving | Full forests, ponds, many creatures, vines and blossoms on buildings and cube towers, decorated home base |

Each stage visibly changes the whole planet as well as the upgraded building.

## Art direction

Mix R.E.P.O. and WALL-E: chunky, slightly goofy, lo-fi robots and junk in a vast, gentle, dusty world.

- **Readability first:** settle values and silhouettes before adding color or detail. Every tool, junk tier, and landmark should read as a black silhouette and in grayscale. Use 3 to 5 value groups.
- **Color budget:** about 60% quiet ground and sky, 30% shaped forms (piles, buildings, vegetation), 10% saturated accents. As a planet is restored, green becomes part of its background colors; keep the brightest greens for new growth.
- **Accents mean the same thing everywhere:** gold #F2B632 = cubes and ordinary loot; green = restored life and life samples (samples also have a small pulsing halo and a distinct shape); pale cyan #9AD7FF = scanner and magnet signals (proposed); saturated red-orange #FF5A36 = danger and overheating. Show warnings with icons and shapes as well as color. Keep environmental rust and dust muted so warnings stand out.
- **Proportions:** the golem is small and boxy with a wide body, big mitten hands, and a camera that follows from behind and slightly above. Cans sit below knee height; cars are several times the golem's size; The Big Heap towers overhead. Helper bots are smaller versions with their own eyes.
- **Robot character:** faded yellow body (same gold family, less saturated than cubes), mismatched patch panels, two large glowing eyes that blink, widen, and droop. Helpers keep their teal bodies. Its Belly visibly fills as cargo goes up. Show the whole golem and its tools in third person, and the player's hands and tools in first person. Show the golem's face in menus or at home base.
- **Shapes and materials:** simple procedural boxes, cylinders, and chunky blobs with slightly beveled edges, taper, tilt, and asymmetry. Use vertex colors, darker bases for contact shading, and mostly matte surfaces. Fine grain and a subtly low-resolution render give the lo-fi look; keep UI text crisp.
- **Junk motion:** heavy junk lags behind the hand, swings, and settles; light junk bounces. Simulate nearby active junk only.
- **World:** stacks of junk cubes form crooked towers on the horizon. Make the base towers or another tall landmark visible from most places so the player can find home.
- **Atmosphere:** tint fog to match the sky near the horizon. Distant layers get lighter, softer, and lower in contrast; keep the area where the player is working clear.
- **Performance:** merge or instance repeated junk, cubes, and plants. Keep lights and particles few.

Lighting moods:
- **Unrestored Rusty:** low warm sun, dusty haze, cool blue shadows, quiet and a little lonely.
- **Unrestored Bog:** soft overcast light, blue-grey mist, small warm pools of light near base.
- **Rain and restoration:** soft blue-grey rain, then clouds open and the sky clears as green spreads.
- **Restored home:** bright, clear daylight with warm light; warm windows and lanterns at home base against cool shadows.

Do:
- Use one shape language and one shading style across all planets.
- Tell small stories with a few props, such as a lone boot or a crooked bicycle.
- Keep the center of the screen clear for aiming.

Avoid:
- Realistic textures, tiny noisy details, and perfect grids of identical objects.
- Using accent colors as general decoration.
- Horror, monsters, and dark areas that hide the junk. R.E.P.O. informs the look and physics only.

## Game feel and juice

- **Pickup:** junk pops toward the hand with a small dust puff and a floating +value. Heavy grabs use a short hit-stop of about 40–80 ms; input stays responsive.
- **SQUISH:** the pad slams down, junk squashes flat and stretches into a cube, the cube bounces onto the tower. The cube counter ticks upward.
- **Unlocks and samples:** a brighter pop and a short chime for samples, more special for rare ones; regrown plants sprout with a small overshoot.
- **Zones and restoration:** a cleared zone bursts into green sprouts. Full restoration plays the rain and regreening sequence.
- **Upgrades:** the new tool or part snaps onto the bot with a cheerful eye reaction.
- **Sound:** synthesized metallic clinks for cans, heavier thuds for big junk, a crunch and thump for SQUISH, rising ticks for the counter, a whir and warning for vacuum heat. Vary pitch slightly. Layer a sharp hit over a low body. Ambience changes from wind and dust to rain and then creatures.
- **Settings:** reduce-motion option removes camera shake, head bob, hit-stop, and strong flashes, and replaces big pops with gentle fades. Also include mute and volume, and look sensitivity. Start audio after the first click or tap.

## Saves

- The prototype saves to localStorage under `junk-golem-v1` every 2 seconds, on purchases, and when the page is hidden. It also supports Claude's snapshot saving; keep that working in Claude Artifacts.
- Old saves must load. Version the save format and migrate every earlier version, preserving cubes, cargo, upgrades, cleaned progress, completed planets, and settings.
- Keep the original 2D save in the backup until migration succeeds. Old players keep their cleaning progress and unlocked zones when moved to the 3D world and start at base (proposed). Players who already finished Rusty keep it restored (proposed). When samples are added, give existing saves the samples corresponding to junk already cleaned (proposed).
- Export saves as a file and as copyable text; import either form. Works on iPhone and PC.
- Keep a backup slot. Save the current progress there before importing, migrating, or starting over, and let the player restore it.
- Validate imports before replacing anything. A bad import leaves the current save untouched and explains the problem in plain words.
- Starting over still asks for a second confirmation.

## Approved changes log

- 2026-12-31: Move from 2D top-down to first-person 3D; keep the core loop.
- 2026-12-31: Art direction is R.E.P.O. mixed with WALL-E.
- 2026-12-31: PC and phone touch controls from the start.
- 2026-12-31: Tool ladder inspired by *A Game About Needle In A Haystack* and *Clean the Moon*, with cube towers, rare finds, and a planet meter.
- 2026-12-31: Clean planets to 100%, then build a cozy home base, bot factories, cube farms, and workshops. Old planets require return visits and get progressively prettier.
- 2026-12-31: Rare finds are life samples used to regrow each planet. Restoration combines cleaning and regrowing life.
- 2027-01-01: The game can be added to an iPhone home screen, with its own icon (the golem's face) and full screen. Offline play is not included yet.
- 2027-01-01: Third-person camera with adjustable zoom replaces first person, on PC and phone. First person stays as the closest zoom. The golem has a visible body.

## Known bugs

## Out of scope for now / parked ideas

- Multiplayer, combat, enemies, and horror elements.
- Planets beyond Bog, until Rusty and Bog are complete.
- Full rigid-body physics for every piece of junk.
- Imported 3D models or texture packs.
- Controller support and online cloud saves.
- New ideas go here until the owner approves them.

## Acceptance checks

- [ ] The built `index.html` opens directly and plays as one file.
- [ ] A player can complete a full loop on Rusty using only PC controls, and again using only touch controls.
- [ ] Hands, Scoop, SQUISH pad, Shop, and zone unlocks work with the starting values above.
- [ ] Every later tool works, including blaster cooldown, vacuum overheating, driving the digger, and helpers hauling junk home.
- [ ] Samples are found, delivered, and regrown; species appear in the world and the collection log.
- [ ] Reaching 100% requires clearing all junk and regrowing all required species, then brings rain and unlocks building and travel.
- [ ] All four building types work on a restored planet, help on later planets, and advance visible glow-up stages; cube farms pay out while away.
- [ ] The planet looks and sounds as described in Art direction and Game feel; reduce motion works.
- [ ] A prototype `junk-golem-v1` save loads with its progress intact; export, import, and backup restore work.
- [ ] Runs near 60 fps on a mid-range phone with no console errors.
- [ ] Touch buttons are at least 44×44 px at 390×844.
