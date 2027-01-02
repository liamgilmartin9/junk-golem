# Junk Golem: game spec

Source of truth for the game. Describes the target 3D game; the current build is a third-person 3D greybox of Rusty as a small round planet with five regions, played as a customizable astronaut with a Junk Golem companion. The first part of automation works: extractors, belts, compactors, windmills for power, and a Production screen. Junk lies in layers, every region has its own sell pad, and five tools from bare hands to the vacuum sweep wider and stronger. Rideable diggers, special tool powers such as cooldown and heat, the buried past, and the rest of automation below are approved but not built yet; `CLAUDE.md` lists the build order. The 2D top-down prototype is still there with `?2d` in the address. Items marked "proposed" are starting choices the owner can change. All tuning values live in `data/*.json`; numbers here are targets or starting points.

## Identity and pitch

A small astronaut and their Junk Golem, a robot built from scrap, restore junk-covered planets, one planet at a time, clearing the junk and regrowing life from the samples hidden inside it.

Pillars:
- **Satisfying cleanup:** every tool makes junk pop, tumble, and squeeze in a way that feels physical.
- **Earned power:** better tools take real work to reach, and each one is a big, visible jump in how much the player can clear.
- **Life comes back:** a dead brown world slowly fills with plants and creatures the player found and regrew.
- **A buried past:** cleaning uncovers the world that was here before and why its people left.
- **Your crew:** the player makes their own astronaut and dresses up their own golem, and both show what they have earned.
- **Every planet stays home:** restored planets become prettier and keep helping future progress.

Scope: a solo, cozy browser game in third-person 3D, for PC and phone from the start. Finish the full loop on Rusty and Bog (clean, uncover, regrow, automate, build, return later) before adding more planets.

Tech: Three.js in the browser, built into one playable `index.html` from source with Three.js bundled inside. Target 60 fps on a mid-range phone. Procedural geometry and Web Audio synth sound; no external model or texture files.

## The player: an astronaut

- A small, chunky astronaut with a big, readable silhouette: a round helmet with a glowing visor, a backpack, and boots.
- Tools are held in the hands and visible in third person, so each tool upgrade changes what you see. Today: bare hands, Scoop, Compactor arm, Junk blaster and Vacuum, each with its own simple model and color. Every 10th level of tool power is a new tool. Tools are held out to the side and a bit too big, so the astronaut's own back never hides them. The Magnet Arm is a magnet in the other hand.
- The Backpack gets a new look at every 10th level, and a gold gauge on it shows how full it is. The Boots change at every 2nd level. Sell value shows on the squishers, not on the astronaut (see The look ladder).

### Character creator

Inspired by No Man's Sky, at a small scale. It opens on a new game, and later from the Shop while at the base.

| Choice | Options |
| --- | --- |
| Species | The ones unlocked so far (see below) |
| Body | 3 presets: Round, Sturdy, Slim |
| Suit colors | Main, second, and accent, from a curated palette of 12 |
| Helmet | 3 styles: Bubble, Porthole, Crest |
| Visor glow | 5 colors |
| Backpack | 2 styles: Twin tanks, Trunk and bedroll |

- A live preview turns by itself, and dragging turns it. Under it are the choices on a phone, and beside it on a wide screen.
- "Surprise me" picks at random from what is unlocked (proposed).
- Changes are free. Names, colors and presets are proposed, and live in `data/looks.json`. The palette leaves out the accent colors that mean something: cube gold, warning red-orange, scanner cyan, and bright life green.
- The game waits while the creator is open. The choices are in the save file.

### Species

Each planet has its own people. Restoring a planet unlocks its species in the creator, as a reward. One species can be played from the start.

| Species (names and looks proposed) | From | Look |
| --- | --- | --- |
| Nubbin | Playable from the start | Small and round, little round ears, two eyes |
| Tinkerkin | Rusty | Taller and narrower, long ears, long arms, three eyes |
| Bog's people | Bog | TBD |

Species data (name, proportions, head, and the colors that suit it, marked with a dot in the palette) is in `data/species.json`. Species change looks only, never speed or strength (proposed). Tinkerkin are the people who left Rusty in A buried past (proposed).

## The Junk Golem: a companion

In the game's text, "golem" now always means this companion, never the player.

- A cute, boxy robot built from junk. It follows the player from the start of the game (proposed: free, with its weakest parts).
- By itself it picks up junk near the player, carries it in its belly bin, and takes it to the nearest sell pad when the bin is full or nothing is left nearby. It earns the same sell value as the player.
- **Hauling:** when the player's pack is full, it comes over. The player hands it the load with G or the on-screen button, it carries that to the nearest pad, and comes back. It takes as much as its bin has room for. Golem power raises the bin and its speed.
- It never takes junk the player's own tool can't lift, never goes into a closed region, and leaves alone what is right next to the player (proposed).
- **Pack crunch:** when the player's Backpack is full, the golem crunches the load into one small cube on the player's back, and the Backpack is empty again. The player carries at most 3 cubes (`data/cleaning.json`). Only with 3 cubes and a full Backpack is there no more room. Cubes keep the value of their junk, and the sell value is paid at the pad. It works wherever the golem is (proposed).
- It goes on with its pile while the player walks home, and catches up when there is nothing to do, so it is never left behind (proposed).
- It walks around rocks. If it still gets stuck, it climbs over after a moment. Small junk in its way it simply drives over.
- It is the first step of automation. Later automation builds on it (see Automation).
- **Riding along:** it hops on the back of the player's vehicle when that is close. From there it grabs junk nearby, and driving onto a sell pad sells its bin too. It gets off to sell when its bin is full or the player hands it a load, and then catches up.
- It has its own ladder, Golem power, bought with cubes (see Tools and upgrades ladder). Every level gives a bigger bin and more speed, and every 10th level a new look (see The look ladder): also pincers and then long claws, a bigger belly bin with its load showing, chunky wheels and then tracks.
- **Customization**, free, from the Shop while at the base, and kept in the save: a body from 3 junk-built presets (Washing machine, Oil drum, Old TV), paint and trim from the same palette, eye glow, and one thing on top: an antenna, a traffic cone, or a little flag, or nothing.

Numbers for how it moves and works are in `data/bots.json`.

## Core loop

**Moment to moment:** dig into junk with a tool, layer by layer → uncover the ground and ruins beneath → fill the Backpack, while the golem fetches junk too → the golem crunches each full load into a cube to carry → hand it to the golem, or walk to the region's own sell pad → junk becomes cubes, and cubes stack into towers near base → samples go to the lab/greenhouse → spend cubes in the Shop.

**Per planet:** start with your own hands → earn a tool strong enough to open the next region → after about 2 hours, start building automation → work around the planet to its far side → clear 100% of the junk, uncover the whole surface, and regrow every required species → rain falls and the planet is fully restored → build on it and travel to the next planet.

**Across planets:** upgrades and tools carry over. The astronaut and the golem go along, and each restored planet adds a species to play. Return to old planets to collect passive cubes, stock up on unique materials, craft parts, build bots for the next planet, and enjoy the regrown life. Take those supplies to the next, bigger planet.

**Restoration %** is one big "Planet % restored" bar made of three parts, each shown underneath:

| Part | What it counts |
| --- | --- |
| Surface uncovered | Share of the planet's ground with no junk left on top |
| Junk cleared | Share of all junk removed, counted in units of junk, not in pieces. It counts when the player, the golem or a machine picks it up |
| Life regrown | Share of required species regrown from samples |

Proposed: each part is worth one third. Log fragments and ruins do not add to the %, so a missed fragment never blocks restoration. Round down, and show 100% only when all three parts are truly complete.

## Pacing

Progress is a slow, satisfying grind: upgrades are earned, and each step up is worth the wait.

| How the player cleans a full planet | Target time |
| --- | --- |
| By hand only (the player's own tools and vehicles, no automation) | About 6–8 hours |
| With sloppy automation | Between the two, about 5 hours (proposed) |
| With well-optimized automation | About 3–4 hours |

- The first upgrade comes within 2 minutes. Rewards then get further apart.
- Proposed gaps between rewards (an upgrade, tool, region, sample, ruin, or log fragment): about 5 minutes at most in the first 15 minutes, 10 minutes at most in the first 2 hours, and, decided by the owner, 10 minutes at most after that as well. A part, a vehicle and an upgrade for it count too.
- Each new tool is a big jump, not +10%. Proposed rule: on the junk it is made for, a new tool clears at least twice as fast as the one before. Smaller upgrades (Backpack, Boots, Sell value, Golem power, and levels of tool power) fill the gaps between tools.
- Times are active play. Time away does not count.
- The targets apply to every planet. Later planets are bigger and denser to balance the tools the player brings along (proposed).

Timeline for Rusty today, by hand only (the vacuum truck, the digger mech and the Mountain's core are still to come; with them it should end near 7 hours):

| Play time | What happens |
| --- | --- |
| Under 2 min | First upgrade |
| 0:15 | Scoop; Tire Swamp opens |
| 1:14 | Compactor arm; Scrap Canyon opens and automation unlocks |
| 1:23 | The junk rover is built |
| 2:51 | Junk blaster; Car Graveyard opens |
| 5:05 | Vacuum; Junk Mountain opens |
| 6:12 | Rusty fully restored |

How automation fits (proposed): after it unlocks at about 2 hours, sloppy automation makes total progress about 1.6 times as fast as by hand, and a good layout about 3.2 times as fast, double the sloppy one. On a 7-hour planet, that finishes in about 5 hours and about 3.5 hours.

All of these numbers go in `data/` and are tuned with a run simulator that plays many complete runs with fixed seeds. Run it with `npm run simulate`.

The current build, as measured by the simulator (fixed seed 1). The player in it is made up, so real times will differ:

| Player | Whole planet | Region clean at | Rover built | Longest wait after 2 hours | Going home to sell | First upgrade |
| --- | --- | --- | --- | --- | --- | --- |
| By hand, brisk (the 6–8 hour test uses this one) | 6:12 | 0:15, 1:14, 2:51, 5:05, 6:11 | 1:23 | 9.3 min | 11% | 18 s |
| By hand, in no hurry | 6:42 | 0:19, 1:30, 3:14, 5:34, 6:42 | 1:41 | 9.7 min | 12% | 19 s |
| By hand, always buys the cheapest thing | 6:07 | 0:16, 1:14, 2:42, 5:01, 6:07 | 1:21 | 8.4 min | 10% | 18 s |
| With golem upgrades and windmills | 5:39 | 0:16, 1:14, 2:41, 4:37, 5:39 | 1:26 | 8.7 min | 11% | 18 s |
| With a well-built factory from the third region on | 3:28 | 0:16, 2:38, 3:07, 3:28, 3:27 | 1:33 | 8.4 min | 18% | 18 s |

Cubes a minute of the brisk player. "Before" and "after" are around the move to that region:

| Region | Average there | Before moving | After moving |
| --- | --- | --- | --- |
| Rust Flats | 51 | | |
| Tire Swamp | 1.3M | 66 | 666 |
| Scrap Canyon | 390M | 4.88M | 17.3M |
| Car Graveyard | 213B | 2.58B | 13.1B |
| Junk Mountain | 14.3T | 955B | 2.45T |

Tests play whole games and fail when:
- cubes a minute drop when the player moves to a new region,
- walking home to sell is over 25% of the play time,
- the brisk player doesn't take 6–8 hours, Rust Flats doesn't take about 15 minutes, or a good factory doesn't take 3–4 hours,
- a sweep takes fewer than 4 bites a second in any region,
- the waits are too long: 4 minutes in the first 15, 10 in the first 2 hours, 10 after that,
- the rover comes long before or after the move to Scrap Canyon.

- **Pieces:** a bite is what makes junk pop, about 5 a second. A piece that is gone for good takes several bites, so about 1.6 pieces a second disappear.

- **Never stuck (proposed):** junk does not come back, so cubes could run out for good. The Shop does not sell an extra if that would leave too few cubes for the upgrade that opens the next junk, and says what to save up for. Junk that is left always pays for the next tool. If everything that can be reached is gone and the cubes still fall short, for example because Sell value was never bought, the golem finds the missing cubes.

## Life samples

The rare valuables buried in junk are small life samples, such as DNA samples and plant samples (seeds, spores).
- Digging reveals them. Rarer samples lie deeper and inside bigger piles. A scanner/magnet upgrade helps locate them, starting with Rusty's Magnet Arm.
- Proposed: samples go into a separate sample pouch and are delivered when the player returns to base, leaving the whole Backpack free for junk.
- Bring them to the lab/greenhouse at base. A basic lab/greenhouse is available from the start (proposed), and grows larger with the planet.
- Each new sample regrows one species: plants first, then creatures. Regrown species appear visibly across the planet, advance glow-up stages, and decorate and populate the cozy home base.
- A collection log per planet (herbarium for plants, bestiary for creatures) shows found and still-missing species. It also holds the planet's log fragments (see The buried past).
- Proposed: every required sample is placed in the planet's junk ahead of time, and every tool, including the blaster, keeps samples safe, so cleaning everything reveals every sample. Machines keep them safe too: a sample or log fragment picked up by a drone or belt waits for the player at base. Duplicate samples and exact placement rules: TBD, tune in data.
- Sample types and counts: TBD, tune in data.
- The glint and the rules for finding things already exist for vehicle parts (see Vehicles), made so samples can use them too.

## The buried past

People lived here once. Under the junk are the ruins of their world, and cleaning the surface reveals them.

- Ruins include roads, buildings, statues, and a crashed ship. They stay in place as landmarks once uncovered, and are part of the restored planet too.
- Big ruins show early hints, such as a statue's hand or a rooftop sticking out of a pile, so the player wants to dig there (proposed).
- Ruins are not junk: tools never damage or collect them (proposed).
- Hidden **log fragments** tell, piece by piece, why the planet was abandoned. Each is a short note of one to three sentences that can be read again in the collection log.
- Proposed: 15 fragments on Rusty, three per region. They read well in any order, and the last one in Junk Mountain's core completes the story. The log shows which regions still hide some.
- Tone (proposed): gentle, a little sad, and hopeful. No horror, and no bodies.

Proposed ruins on Rusty:

| Region | What is underneath |
| --- | --- |
| Rust Flats | A small town square with a dry fountain |
| Tire Swamp | A road with street lamps, shops, and houses |
| Scrap Canyon | Farm walls, a greenhouse frame, and a statue of a gardener |
| Car Graveyard | A highway, a bridge, and a parking tower |
| Junk Mountain | The crashed colony ship, and the monument it came down beside |

Proposed story for Rusty: the people made new things faster than they could mend old ones, and the dumps grew until they reached the town. They built little cleanup golems, too late. The last colony ship, overloaded with junk, came down on the far side; everyone walked away from it, and they left on other ships. Before going, they hid seeds and samples in the piles for whoever stayed behind to clean. That is why there is life in the junk, and why there is a golem.

## Controls

Every feature works with both PC and touch before it counts as done. Show the prompts for the input the player is using.

| PC action | Input |
| --- | --- |
| Move | WASD (arrow keys also work) |
| Turn the camera | It follows by itself. Or the mouse (click the game to capture the mouse) |
| Face home | H |
| Zoom | Mouse wheel, or the on-screen + and - buttons |
| Use tool | Click takes one piece. Hold the left button or Space to sweep |
| Swap tools | Number keys 1–9 |
| Build | B or the Build button. Click to place, drag for belts, R to turn, right click or Esc to go back a step. 1 to 4 pick a piece, 5 or X removes. Hold the right button to look around |
| Production screen | P or the Production button |
| Use the nearest thing | E. The screen shows one prompt, for the nearest: open the Shop or the Garage, get in a vehicle, build a sell pad. While driving: get out |
| Drive | WASD steers toward where you push, like walking. There is no reverse. The mouse turns the camera |
| Boost | Hold Shift |
| Sweep from the seat | The same as on foot: Space or the left button |
| Call the last vehicle, reset the one you drive | C, R, or the button |
| Buy the best thing on offer | Q or the gold button on the screen |
| Hand a full load to the golem | G or the button on the screen |
| Pause, close menu | Esc (also releases the mouse) |
| Shop, collection log | Click their on-screen buttons |

| Phone action | Touch |
| --- | --- |
| Move | Left-side joystick |
| Turn the camera | It follows by itself. Or drag on the right side of the screen |
| Face home | Tap the Home arrow |
| Zoom | Pinch with two fingers, or the on-screen + and - buttons |
| Use tool | Sweep button: tap takes one piece, hold sweeps |
| Swap tools | Tool buttons or a previous/next tool button |
| Use the nearest thing | A button that appears: Enter, Open Garage |
| Empty, shop, log, pause | On-screen buttons |
| Buy the best thing on offer, hand a full load to the golem, build a sell pad | A button that appears when it is possible |
| Build | Build button. Slide a finger to see the preview and lift to place, drag for belts, with Rotate, Cancel, Remove and Done buttons. Two fingers look around and zoom |
| Production screen | Production button |
| Drive | Same joystick, drag to look. Big Boost and Exit buttons, and a Reset button |
| Call the last vehicle | Call button, when it is not close |

- **Camera:** it orbits behind and slightly above the astronaut, who turns to face where they move. Zoom goes from close over the shoulder to far enough to see the area around them and the planet's curve. Regions are now much bigger than the picture, so the small round map shows the whole planet. "Up" is always away from the planet's center, so the camera tilts smoothly as the astronaut walks around and never flips. All the way in switches smoothly to first person and hides the astronaut's body. Zoom and follow are smooth. When junk or terrain comes between the camera and the astronaut, the camera moves in, and tips up over high junk, so they stay visible. The save remembers the zoom. Numbers are in `data/view3d.json`.
- **Auto-follow:** while the player moves, the camera turns by itself, only to the left and right.
  - Movement stays relative to the camera. So how fast it turns depends on how far to the side the player pushes: not at all straight ahead or straight back, gently on diagonals, most sideways, where the player walks in a wide, steady circle. Tiny pushes don't count, and the speed has a limit.
  - Moving the camera by hand takes over at once. 1.5 seconds after the last real movement it eases back in. A resting finger, holding Sweep, or a bump of the mouse doesn't count.
  - While sweeping it turns at a quarter of the speed on a phone, and not at all with a mouse.
  - It is off in first person, build mode and menus. Settings has a switch and a speed, 50% to 150%. With reduced motion it turns more gently.
  - Vehicles use the same rules with their own numbers in `data/vehicles.json`: the rover swings wider, and the camera turns faster at high speed.
- **Home arrow:** always there away from a pad, smaller with an empty Backpack. It points to the nearest pad, or the spot for a new one, and shows how long it takes to get there, walking or at the speed of the vehicle. Tapping it or H swings the camera to face that way in half a second, or at once with reduced motion. Then pushing forward goes there. Moving the camera stops the swing.
- **In a vehicle** the camera goes 1.7 times as far back, with the same zoom, and never into first person. The picture gets a little wider with speed, but not with reduced motion.
- **Aiming:** zoomed out, using a tool takes the junk in front of the astronaut within reach, and the crosshair shows which piece. In first person the player aims the crosshair.
- **Sweeping:** holding pulls in the junk inside a fan in front of the astronaut. With a mouse the fan points where the camera looks. On a phone, walking steers it. Standing still it also follows the camera, or turns to the nearest junk if there is none that way (proposed).
- Support moving, looking, and using a tool at the same time on touch.
- Every touch button is at least 44×44 px. Keep controls inside the iPhone safe area. Support portrait and landscape.
- Walking onto the SQUISH pad empties the Backpack automatically, as in the prototype.

## Tools and upgrades ladder

Collecting follows the feel of *A Game About Needle In A Haystack* and Roblox *Clean the Moon*: start small, dig through huge piles, and work slowly up to machines that clear in seconds what once took minutes. All numbers below are today's, from `data/`.

Regions start small and grow hugely. Every piece on the ground holds a lot of junk, and a tool takes one bite out of it at a time:

| Region | Opens at tool power | Junk in all layers under a piece | Layers in a pile | Worth of 1 junk | Sell pad costs | All junk |
| --- | --- | --- | --- | --- | --- | --- |
| Rust Flats | 0 | 60 | 5 | 1 | the base pad | 48 thousand |
| Tire Swamp | 10 | 18,000 | 8 | 2 | 4,400 | 22 million |
| Scrap Canyon | 20 | 900,000 | 9 | 4 | 3.2M | 860 million |
| Car Graveyard | 30 | 50 million | 10 | 9 | 2B | 34 billion |
| Junk Mountain | 40 | 170 million | 10 | 25 | 2T | 92 billion |

- **Worth:** 100 junk from Rust Flats is 1 cube, before Sell value. Each region is worth 2 to 3 times the one before, so pushing outward always raises income.
- **Layers:** each pile has several layers. Clearing one makes the next rise up, lower and thinner, with more ground showing, until the last one is gone. Then the patch is done. About as many pieces are on the screen as before layers.
- **Percent:** the region's % is shown large and the planet's small, both in units of junk. Junk Mountain holds most of the planet, so the planet's % stays very low until then.
- **Milestones:** each region gives 7 small boosts, at 10, 25, 40, 50, 75, 90 and 100% clean. Each is 1.1x, and 1.25x at 50 and 90%. They raise the Backpack, Sell value or Golem power in turn (proposed).

**Sell pads:** each region after the first has a place for a small SQUISH pad near its entrance. Clearing the region's first patch unlocks it. The player builds it standing there, and it works exactly like the pad at the base. The Home arrow points to the nearest pad. The Shop and the never-stuck rule keep enough cubes for the next tool.

Junk gets denser and heavier the farther it is from base: bigger types, deeper piles, and tighter packing that weaker tools cannot dig into. The current build shows at most 4,210 pieces across Rusty, heaped close together, and the layers under them hold the rest. Only junk that is too big blocks the way: with a full Backpack the player can always walk home (proposed).

Tool ladder. Earlier tools stay usable. **Tool power** is the number that opens regions: the best tool owned sets it (power levels are proposed).

| Tool power level | Tool | What it does | Opens |
| --- | --- | --- | --- |
| 0 | Your own hands | Pick up cans one at a time, or sweep in a few at a time | Rust Flats |
| 10 | Scoop | Sweeps wider, farther and faster, and takes boxes | Tire Swamp |
| 20 | Compactor arm | Takes tires and bikes. Later: crushes big junk smaller, and the load swings with its weight (proposed) | Scrap Canyon |
| 30 | Junk blaster | Takes cars. Later: breaks packed piles into loose junk, with a cooldown | Car Graveyard |
| 40 | Vacuum | Takes everything. Later: builds heat and stops to cool; upgrade suction, cooling, and tank separately | Junk Mountain |
| Later | Vacuum truck and digger mech | Vehicles that clear huge amounts quickly and cut the hardest-packed junk, see Vehicles | Junk Mountain, core |

Each tool has its own held model, color, fan, sweeping particles and hum (`data/tools.json`):

| Tool | Color | Fan | Reach | Pieces at once | Bites a second |
| --- | --- | --- | --- | --- | --- |
| Hands | Cream | 60° | 85 | 3 | 4 |
| Scoop | Copper | 75° | 115 | 5 | 4.5 |
| Compactor arm | Pink | 90° | 145 | 7 | 5 |
| Junk blaster | Violet | 105° | 175 | 10 | 5.5 |
| Vacuum | Teal | 120° | 205 | 14 | 6 |

- **The fan only grows with a new tool**, and the Vacuum has the widest one. Levels in between, and all levels after it, clear more junk with every bite instead.
- **Unlock moment:** buying a new tool spins it in front of the player, with its name and its new numbers next to the old ones. A tap, click or key closes it. With reduced motion it stands still.
- The HUD shows the tool, its level, and cubes a minute. Cubes a minute is what the junk picked up in the last minute is worth, so it shows income before selling too (proposed).
- **Sweep** is not the Vacuum: it works with every tool. The Magnet Arm stays useful: it pulls metal from all around, without holding anything.
- Tools carry over to every planet, like bot upgrades (proposed). On later planets, stronger parts from workshops raise tool power further, so their regions still have to be earned (proposed).
- Every upgrade changes how things look, see The look ladder.

Upgrades for the astronaut and the golem, kept on every planet (today's values, `data/upgrades.json`). Most levels multiply by 1.3, and every 10th level is a big jump of 3 with a new look:

| Upgrade | Levels | Starts at | First and last price | What it raises |
| --- | --- | --- | --- | --- |
| Tool power (once called Scoop) | 44 | 3 | 2, 570T | Junk in every bite. Every 10th level is a new tool and opens a region |
| Backpack (once called Belly) | 40 | 50 | 1, 10T | Junk in a full load |
| Sell value (once called Squisher) | 31 | 1x | 19, 220T | Cubes for the same junk |
| Golem power | 40 | 150 | 10, 54T | The golem's bin, and 2.5 speed a level |
| Boots (once called Wheels) | 8 | 130 | 60, 290M | 10 more speed a level, never multiplied |

With the windmills and the Magnet Arm these are 167 levels, and the rover adds 57.

- **Buying:** when something can be bought, a gold button on the main screen buys the best offer with one tap: a new tool first, then the cheapest upgrade. In the Shop, "Buy max" buys as many levels as the cubes allow.
- **Numbers:** every price and every amount stays under 1 quadrillion, so they stay exact. Cubes stop at 999,999,999,999,999. Large numbers are shortened: K, M, B, T.

A pad gives the load's junk, times its region's worth, times Sell value, divided by 100. Parts of a cube are kept for the next time.

Rusty only (today's values):
- Windmill: 3 levels for 2,000, 600,000 and 180M cubes, which make 2, 200 and 20,000 cubes a second, and also 4 power each. Later, windmills make only power while the planet is being cleaned, then become the first cube farms once it is restored (proposed).
- Magnet Arm: 50,000 cubes. Pulls nearby metal junk the player can carry. Extended to also detect buried samples and log fragments (fragments proposed); a scanner upgrade (TBD) improves range. Scanner upgrades for later planets: TBD.
- Golden can (not built yet): a rare find. Its bonus follows from the current income, never a fixed number of cubes.

Cube towers: delivered cubes stack into towers near base. Proposed: towers show the total cubes ever made on that planet and stay standing when cubes are spent; group large totals into fewer rendered stacks for performance.

## The look ladder

Every upgrade is seen, not only felt in numbers. Everything that can be upgraded goes up the same five looks, and so must everything new: vehicles, belts, machines, and buildings. The looks, and which level has which look, are in `data/lookladder.json`. Each new item shows all its looks in its PR.

| Look | Shape and material | Motion and effects |
| --- | --- | --- |
| Scrap | Rusty, crooked, taped | Turns in jerks, a few small warm sparks |
| Salvaged | Patched and straightened, fresh paint | Steadier |
| Refined | Clean panels, pipes, small lamps | Smooth, light steam |
| Advanced | Some polished metal, lines of light, floating or turning parts | Smooth, a soft hum |
| Legendary | An energy core, and still a few odd old parts | Floating motes, a soft glow seen from far |

From which level each look starts:

| Upgrade | Scrap | Salvaged | Refined | Advanced | Legendary | In the game |
| --- | --- | --- | --- | --- | --- | --- |
| Sell value (all squishers) | 0 | 4 | 10 | 18 | 26 | Yes |
| Tool power (each tool is one look) | 0 | 10 | 20 | 30 | 40 | Yes |
| Backpack | 0 | 10 | 20 | 30 | 40 | Yes |
| Golem power | 0 | 10 | 20 | 30 | 40 | Yes |
| Boots | 0 | 2 | 4 | 6 | 8 | Yes |
| Windmill | 1 | | 2 | | 3 | Yes |
| Magnet Arm | | | 1 | | | Yes |
| Rover: Engine | 0 | 4 | 8 | 12 | 16 | Yes |
| Rover: Cargo bed | 0 | 4 | 8 | 12 | 17 | Yes |
| Rover: Boost | 0 | 3 | 7 | 11 | 15 | Yes |

- **Squishers:** the one at the base and the sell pads of the regions always have the same look. The ones in the regions are smaller. From a crank crusher, to a flywheel with a belt, a boiler with chimneys, rams with floating rings, and four claws around a spinning core with cubes that circle it. The roof, the press and the sign stay at the same height.
- **Tools:** each tool is one look and keeps its own color. Halfway to the next tool, at level 5, 15, 25 and 35, it gets one small extra part, with a message but no name.
- **Backpack:** a can on a stick, then a pipe frame with a bedroll, two chimneys, two wings with lines of light, and four claw arms with a core below. The two tanks and the gauge stay.
- **Boots:** taped rags, steel toes, clean ones with a sole that bends up, glowing soles with back fins, and rings that float around the ankles.
- **Golem:** tape and a bent pipe, then a rolled tarp and shoulder plates, two chimneys with lamps, a floating ring around its top, and a core over its bin held by four claws. Its face, colors and the thing on its head stay free.
- **Rover:** each track changes its own parts. Engine: wheels, mudguards, bumper and the engine. Cargo bed: the sides, then a rack, side wings, and four claws. Boost: pipes, a tank with chimneys, a jet, and a big turbine. The paint stays readable.
- **Windmill:** a crooked pole, a lattice tower with six blades, and three legs with a core and light along the blades. Windmills the player builds have the same look. **Magnet Arm:** clean, with a small lamp.
- **Glow** has the color of the item, or the one the player chose for the visor. The squishers, rover and windmills use the visor's, tools their own color, and the golem its eyes. Gold, green, scanner blue and warning red-orange keep their meanings.
- **A new look is a moment:** parts fly in and bolt on for about a second, with a soft flash, a sound, and the name of the look. It never stops walking or sweeping. A tap on the name, Enter or Esc skips it. If the player can't see the item, or a menu is open, it waits until they can. Buying many levels at once plays one moment, for the best look. Two different ones wait for each other. In first person, the ones on the astronaut wait until the player zooms out. A new tool keeps its own unlock moment instead. Loading a save never plays any. With reduced motion the new look is just there, with its name.
- **Shop and Garage:** show the look now, a picture of the next one, and how many levels it takes.
- **Checking:** `?looks` in the address adds buttons that step through the looks without changing the game, and a sheet with all of them side by side, also as black outlines.

## Vehicles

The player builds vehicles from parts found in the junk, at the Garage beside the base. They replace the "rideable diggers" that used to be at the top of the tool ladder. Numbers are in `data/vehicles.json`.

| Vehicle | For | Arrives | State |
| --- | --- | --- | --- |
| Junk rover | Racing between regions, with a bed that carries more | Early in Scrap Canyon | Built |
| Vacuum truck | Clearing wide fields while driving | Partway through Car Graveyard | Yes |
| Digger mech | Cars, chunks, and the core of Junk Mountain, in giant bites | Early in Junk Mountain | The build after that |

- **Parts:** each part lies in one pile of its region. That pile glints, and the map shows it once the region is open. It is never pure luck: after a set number of clear patches there, the part turns up anyway. Patches cleared by the golem or machines count too.

| Part of the rover | Region | Turns up after at most |
| --- | --- | --- |
| Balloon wheels | Rust Flats | 18 clear patches |
| Moped engine | Tire Swamp | 12 |
| Mattress springs | Tire Swamp | 25 |

- **Garage:** it shows a blueprint with found and missing parts, and where to look for each. Building needs all parts and cubes, and is only possible there. Upgrades can be bought anywhere, also through the Shop. Like the Shop, it never lets the player spend the cubes needed for the tool that opens the next junk.
- **Rules:** a vehicle is a circle on the ground, so it never flips over. It slides along rocks, small junk never stops it, it fits between all rocks, and it reaches every sell pad. Suspension, bounce and tilt are only for show. Driving onto a sell pad sells the load.
- **Junk rover:** costs 30M cubes, drives 600 (the best Boots walk 210), and reaches the far side in about 30 seconds. The boost is 1.5x for 3 seconds and refills in 6.

| Upgrade | Levels | From, to | First and last price | Changes (see The look ladder) |
| --- | --- | --- | --- | --- |
| Engine | 19 | 600, 733 | 30M, 470T | Engine and wheels, then six wheels |
| Cargo bed | 20 | 30%, 106% more room while driving | 42M, 290T | Higher sides, a rack, drums |
| Boost | 18 | 1.5x, 2x | 75M, 570T | More and bigger exhaust pipes |

- **Sweeping from the seat** works with the tool in hand. Someone who gets out with a full bed keeps the load, and can pick up more after selling (proposed).
- **Truck and mech:** their power will be the current tool power times a number for the vehicle, so tool upgrades always matter. On foot stays useful in tight spots.
- **Call** brings the last vehicle to the player. **Reset** puts a stuck one on free ground.
- **Customization**, free, at the base, saved for each vehicle: paint and trim from the same palette, a racing stripe, star or lightning decal, and a bobblehead golem, traffic cone or flag on the hood.
- Nothing can be built right in front of the Garage. Machines that already stand there stay.

## Automation

A small factory game on top of the cleanup, like *Satisfactory* at a tiny scale. Skill matters: bad layouts jam or starve, and good ones roughly double income compared with sloppy ones.

- **Built so far (build 1 of 2):** extractors, belts, compactors, windmills, the power grid, jams, and the Production screen. Next: faster belts, the sorter and splitter, more machines, and the golem as foreman. The table below is the whole plan.
- **Unlock:** after the first stretch of playing by hand. Today: when the third region (Scrap Canyon) opens, after about an hour. Once the longer tool ladder is there, this may move to the compactor arm (proposed).
- **Goal of a layout:** bring loose junk from where it lies to the SQUISH pad, quickly and sorted, within the power budget.

| Part | What it does |
| --- | --- |
| Extractor (built) | Stands on a big pile and puts its junk on the belt in front of it, from the outside in, until the last layer of the pile is gone. Only junk the player's tool can lift |
| Conveyor belt (tier 1 built) | Carries junk at a fixed rate. A full belt backs up. Two belts that meet take turns |
| Splitter | Shares one belt evenly between two or three |
| Sorter | Sends a chosen junk type one way and the rest another |
| Compactor machine (built) | Squishes junk from belts into cubes, which go straight to the player, with the same sell value as the SQUISH pad. Slow, so it can become the bottleneck. Different from the player's compactor arm. Pressing bales for the pad can come with more machines (proposed) |
| Junk drone | Picks up loose junk and follows a route the player sets, from a pickup area to a belt or the SQUISH pad |
| Windmill (built) | Makes steady power |
| Recycler | Turns junk fed into it into power, so that junk earns no cubes |

Proposed rules:
- **Power (built):** every machine except plain belts uses some all the time, also without work. There is one grid for the whole planet, without wires. Using more than is made trips it: everything stops, belts too, until the player removes a machine or adds power and then switches it back on.
- **Jams (built):** a full belt stops what feeds it, and a machine without junk stands still. A small sign over it says "Backed up" or "Starved".
- **SQUISH pad:** it takes only so much junk per minute from belts. Bales fit more value through.
- **The player still leads:** machines take only loose junk of types the player can already handle. They never open regions, break packed piles, or find ruins on their own.
- **The Junk Golem comes first:** it is the player's own companion and stays one. Drones are simpler robots from the same scrap family, and do one fixed job. Without a route, a drone collects near base. Bot factories on restored planets build them. The old plan, that helper bots become drones, is gone, because the golem took over the helpers' levels (proposed).
- **Building (built):** pieces snap to a grid that follows the planet, and give a full refund when removed, so trying a new layout is free. Near the base, or near anything already built, so a row of pieces reaches far away. Compactors and windmills need clear ground; extractors and belts stand over the junk, and the extractor clears that first. The player walks around machines and steps over belts.
- **While away (built):** automation pauses when the game is closed. Only cube farms on restored planets earn while away.
- **Later planets:** designs carry over but machines stay where they were built, and automation opens again partway through each planet, to keep its pacing.
- **Limits (built):** at most 40 machines and 300 belt squares, to keep the game smooth on phones.

**Simple numbers for min-maxing:** every machine shows junk per minute in and out. Base shows totals: junk per minute, cubes per minute, and power used out of power available. A machine that is jammed, starved, or short of power shows an icon and says which in plain words. Today's numbers are in `data/automation.json`:

| Piece | Cubes | Rate | Power |
| --- | --- | --- | --- |
| Extractor | 1200 | 8 pieces a minute | uses 4 |
| Belt, for each square | 20 | 40 pieces a minute | none |
| Compactor | 1500 | 24 pieces a minute | uses 6 |
| Windmill | 500 | | makes 10 |

Prices are multiplied by region, so a machine is always a serious purchase there: 10,000 in Scrap Canyon, 5M in Car Graveyard and 1B in Junk Mountain (1,000 in Tire Swamp). Belts and compactors count digs: one dig of an extractor is worth more junk in later regions (`digsByRegion`), and with it the cubes.

So one windmill runs one extractor and one compactor, three extractors fill a compactor, and a fourth one jams it. The Production screen shows every machine and every belt with pieces per minute in and out over the last minute, the power, and cubes per minute from the machines next to what the player and golem make by hand.

## Planets

Each planet is a small round world the player can walk all the way around.

- Gravity pulls toward the center, and "down" is always under the player's feet. There are no edges or invisible walls.
- Base and the SQUISH pad are on one side. Junk gets denser and heavier with distance, and the hardest region is on the far side.
- Regions are gated by tool power. The barrier is the junk itself: piles packed too hard for weaker tools, with a sign showing the tool needed (proposed). Today every 10th level of tool power, with a new tool, opens the next region, and a low ridge of packed scrap with signs marks a closed border. The ridge goes away when the region opens.
- Walking all the way around Rusty at starting speed takes about 4–5 minutes, today 4:30. `radius` in `data/rusty.json` sets it.
- The Home arrow points along the shortest open way back (proposed).

Color script: start in warm, dry sepia and move to cooler, mistier worlds, so each new planet feels different. Restored versions of every planet gain fresh greens and life. Palettes and unique material names below are proposed.

### 1. Rusty
- Regions, from base to the far side. Names, colors, and the far side for Junk Mountain are approved; the rest of the layout is proposed:

| Region | Where | Main junk | Ground | On the horizon | Tool power level today | Tool later |
| --- | --- | --- | --- | --- | --- | --- |
| Rust Flats | Around base and the SQUISH pad | Cans | Warm rust | Low flat hills and leaning pylons | 0 | Hands |
| Tire Swamp | A third of the planet's middle | Boxes and cans | Muddy olive | Tire towers and half-sunk giant tires | 10 | Scoop |
| Scrap Canyon | A third of the middle | Tires, bikes, and boxes | Cold steel blue-grey | High cliffs and slabs of sheet metal | 20 | Compactor arm |
| Car Graveyard | A third of the middle, between base and Junk Mountain | Cars and tires | Faded paint | Crooked stacks of cars, and noses in the ground | 30 | Junk blaster |
| Junk Mountain | The far side | Cars, chunks, and deep fine scrap | Dark iron | Peaks and girders, and the crashed colony ship | 40 | Vacuum, and later diggers for the core |

- Landmark: a huge crashed **colony ship** juts out of Junk Mountain, with one faint warm light at its top. It is the planet's finale destination, and can be seen over the horizon from most of the planet. To manage that on such a small round world, it is drawn closer than it is when it is far away, and sinks out of sight only near the exact opposite point (proposed). From close by it stands where it really is.

- Before: hazy dusty orange and sepia. Ground #8A6A4A, deep piles #5C4030, rust #B4704A, sky and fog #D9B48C, shadows #5E7190.
- After: grass #6FAE4F, leaves #3F8F36, clear sky #A9CFE0; still keeps some warm earth and repaired cube towers.
- Unique material: **Tempered Scrap**.
- Cleanup ends with rain; Rusty turns green.
- Its species, the Tinkerkin, can then be played (name and look proposed).

### 2. Bog
- Misty, cool, sunk junk in murky wetlands. Regions, junk, ruins, and its own story: TBD.
- Before: mud #5F5A4E, stagnant water #4F6663, junk #77706A, sky and fog #A9B5AE, shadows #4E5578.
- After: clear blue-green pools #4E9C91, moss #5DAA62, pale sky #C5DDE0.
- Unique material: **Bog Resin**.

### 3. Later planets
- Names, regions, palettes, junk, samples, ruins, stories, and materials: TBD. Give each its own palette and unique material, and make the next one contrast with the previous one.

Each planet has its own samples, species, and buried past. Travel freely between unlocked planets from the ship at base (proposed).

## Restored-planet building

Fully restored planets open four building types. Payments are cubes, and upgrades also use materials where listed; costs and rates: TBD, tune in data.

| Building | What it does | How it helps progression |
| --- | --- | --- |
| Cozy home base | Decorate with finds; regrown plants fill the yard and creatures move back in | Shows off the collection log in the world and gives the player a place to return to; more species and decorations bring more creatures |
| Bot factory | Builds junk drones the player can take to the next planet | A head start on the next planet; upgrades build more or better drones (TBD) |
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

Mix R.E.P.O. and WALL-E: chunky, slightly goofy, lo-fi robots and junk in a gentle, dusty world that feels big next to a tiny astronaut and their golem.

- **Readability first:** settle values and silhouettes before adding color or detail. Every tool, junk tier, and landmark should read as a black silhouette and in grayscale. Use 3 to 5 value groups.
- **Color budget:** about 60% quiet ground and sky, 30% shaped forms (piles, buildings, vegetation), 10% saturated accents. As a planet is restored, green becomes part of its background colors; keep the brightest greens for new growth.
- **Accents mean the same thing everywhere:** gold #F2B632 = cubes and ordinary loot; green = restored life and life samples (samples also have a small pulsing halo and a distinct shape); pale cyan #9AD7FF = scanner and magnet signals (proposed); saturated red-orange #FF5A36 = danger and overheating. Show warnings with icons and shapes as well as color. Keep environmental rust and dust muted so warnings stand out.
- **Proportions:** the astronaut is small and chunky, with a helmet almost as big as the body, big mittens and boots, and a camera that follows from behind and slightly above. The golem comes up to about their chin. Cans come up to about their waist; cars are several times their size; Junk Mountain towers overhead.
- **Astronaut character:** smooth round shapes, so they stand out from the boxy junk. The glowing visor with simple dark eyes is the face. The backpack's gauge fills as cargo goes up. Show the whole astronaut and their tools in third person, and the hands and tools in first person (first person shows neither yet).
- **Golem character:** boxy and made of recognizable junk. It starts in faded yellow (same gold family, less saturated than cubes) with mismatched patch panels. Two large glowing eyes that blink, widen, and droop.
- **The two together:** round and pale next to square and yellow, so they can be told apart at far zoom at a glance, with the starting looks.
- **Shapes and materials:** simple procedural boxes, cylinders, and chunky blobs with slightly beveled edges, taper, tilt, and asymmetry. Use vertex colors, darker bases for contact shading, and mostly matte surfaces. Shiny metal is allowed on a few parts of Refined, Advanced and Legendary things only, so it stays special. Even Legendary still looks built from junk: polished and lovingly repaired, with a few odd old parts left on. Fine grain and a subtly low-resolution render give the lo-fi look; keep UI text crisp.
- **Junk motion:** heavy junk lags behind the hand, swings, and settles; light junk bounces. Simulate nearby active junk only.
- **World:** the planet is small, so the horizon is close and visibly curved. Crooked towers of junk cubes and half-buried ruins rise over it as the player walks. Every region has a tall landmark, and the Home arrow covers places where the base towers are out of sight.
- **Ruins:** calm, pale shapes with rounder, more careful lines than the junk, so they read as made and lived in (proposed).
- **Atmosphere:** tint fog to match the sky near the horizon. Distant layers get lighter, softer, and lower in contrast; keep the area where the player is working clear.
- **Performance:** merge or instance repeated junk, cubes, and plants. Keep lights and particles few. Skip drawing what is hidden behind the planet.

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

- **Pickup:** junk squashes, stretches and flies into the Backpack, which bounces, with a small dust puff, a tiny camera nudge and a floating number that adds up during quick pickups: how much junk went into the Backpack. Every quick pickup in a row sounds a bit higher, until a short pause. Heavy grabs use a short hit-stop of about 40–80 ms; input stays responsive.
- **SQUISH:** the pad slams down, junk squashes flat and stretches into a cube, the cube bounces onto the tower. The cube counter ticks upward. The press of the squisher comes down with every sale, faster for a better look.
- **Unlocks and samples:** a brighter pop and a short chime for samples, more special for rare ones; regrown plants sprout with a small overshoot.
- **Patches:** each region is split into 30 small patches, built around where the junk lies (`data/cleaning.json`). The last 3 pieces of a patch glow in scanner blue. A patch is done when its last layer is gone. Clearing it plays a chime, a ring runs over the ground, grass comes up, and a message says "Patch cleared, Tire Swamp 34%". Junk the golem or machines take counts too. The save has the layers left in each patch.
- **Before and after:** where junk is gone the ground shows soil, and a clear patch turns green. The whole region also goes from rust through soil to green, its haze gets thinner, and its sky goes from dusty orange through cream to blue. Colors are in `data/view3d.json`.
- **Uncovering:** the last junk slides off a ruin with a soft rumble and a puff of dust; a log fragment gets its own quiet chime (proposed).
- **Automation:** belts tick along, bales thump, and a smooth-running line sounds steady while a jammed one sputters (proposed).
- **Regions and restoration:** a cleared region bursts into green sprouts. Full restoration plays the rain and regreening sequence.
- **Upgrades:** the new tool or part snaps onto the astronaut or golem, with a cheerful eye reaction from the golem.
- **Sound:** synthesized metallic clinks for cans, heavier thuds for big junk, a crunch and thump for SQUISH, rising ticks for the counter, a whir and warning for vacuum heat. Vary pitch slightly. Layer a sharp hit over a low body. Ambience changes from wind and dust to rain and then creatures.
- **Settings:** reduce-motion option removes camera shake, head bob, hit-stop, and strong flashes, and replaces big pops with gentle fades. Also include mute and volume, and look sensitivity. Start audio after the first click or tap. Today Settings, opened from the Shop, has a Camera part with auto-follow and its speed, and a Feel part with screen shake, sound volume (0 is mute) and reduced motion, which starts as the device asks. They belong to the device, not the save. Look sensitivity is still to come.

## Saves

- The prototype saves to localStorage under `junk-golem-v1` every 2 seconds, on purchases, and when the page is hidden. It also supports Claude's snapshot saving; keep that working in Claude Artifacts.
- Old saves must load. Version the save format and migrate every earlier version, preserving cubes, cargo, upgrades, cleaned progress, completed planets, and settings.
- Keep the original 2D save in the backup until migration succeeds. Old players keep their cleaning progress and unlocked zones when moved to the 3D world and start at base (proposed). On the round planet, each old zone is now a region with exactly the same pieces cleared: Can Pile is Rust Flats, Old Street is Tire Swamp, Scrap Fields is Scrap Canyon, Car Dump is Car Graveyard, and The Big Heap is Junk Mountain. The player starts at base, and a copy of the flat save is kept in the browser under `junk-golem-flat-rusty` (proposed). Players who already finished Rusty keep it restored (proposed). When samples and log fragments are added, give existing saves the ones corresponding to junk already cleaned (proposed).
- Saves keep every cube and upgrade level they own when prices change. Saves from before milestone A, when Rusty had 158 pieces, keep each zone's share of cleared junk. Their upgrades move up to match the longer lists, so a top level stays the top. They get extra cubes if they would be too poor for the next Scoop, and a copy of the old save is kept in the browser under `junk-golem-old-rusty` (proposed). When the longer tool ladder arrives, a save with Scoop level 3 or higher gets the compactor arm, and one with level 4 also gets the blaster, so nobody is locked out of junk they could already collect (proposed). Owned windmills carry into automation (proposed).
- Save format 5 adds the astronaut's and golem's looks, the golem's levels, and what is in its bin. Helper bots from older saves become golem levels: the first two are grabber levels, the next two belly bin levels, and the last two wheel levels. Each helper is worth exactly the cubes it cost. An old save opens the character creator once, with the starting choices picked.
- Save format 6 adds the factory: what stands where, the junk on the belts, and whether the power is out. Older saves start without one.
- Save format 7 adds the crunched cubes on the player's back. Older saves start with none.
- Save format 8 adds the layers left in each pile, half-eaten pieces, sell pads, milestones, and Golem power, and moves everything to the big numbers:
  - Each patch keeps the share of its pieces that was left. Clean regions stay clean.
  - The old Scoop levels become tool power 10, 20, 30 and 40. Other upgrades keep their share of their ladder, and are at least good enough for the newest open region. The golem's three ladders become one.
  - Cubes keep their worth next to the price of the next tool, and never get fewer. What was being carried is sold.
  - Machines stay where they are. Junk on the belts is sold.
  - A copy of the old save stays in the browser under `junk-golem-before-layers`.
- Save format 9 adds the found parts, and the vehicles with their levels, looks and places. In older saves, parts of regions that are already cleaned far enough wait in the Garage. Nothing else changes, so there is no extra copy.
- Starting over keeps the looks as the starting choices in the creator, but a species has to be unlocked again (proposed).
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
- 2027-01-01: Redesign after the owner's Rusty playtest, because progression was far too quick and upgrades felt given, not earned:
  - Pacing: a full planet takes about 6–8 hours by hand, about 3–4 with well-optimized automation, and in between with sloppy automation. First upgrade within 2 minutes, then rewards further apart. Numbers live in `data/` and are tuned by simulation.
  - Longer, steeper tool ladder: hands, scoop, compactor arm, junk blaster, vacuum, rideable diggers. Each is a big jump. Junk gets denser and heavier farther from base.
  - Each planet is a small round world to walk all the way around. Regions gated by tool power replace the five strip zones.
  - Ruins lie under the junk, and hidden log fragments tell why the planet was abandoned. Restoration % counts surface uncovered, junk cleared, and life regrown.
  - Automation with skill: belts, splitters, sorters, compactors, drones with routes, and a limited power budget, unlocked after the first few hours.
  - Everything else already approved stays.

- 2027-01-01: Milestone A built the slower pacing on the current map and tools, with a run simulator. Proposed with it: the Shop keeps enough cubes for the next unlock, and junk the golem could lift no longer blocks it when the Belly is full.
- 2027-01-01: Milestone B turned Rusty into a round planet, 4–5 minutes around instead of the proposed 2. New region names and looks: Rust Flats, Tire Swamp, Scrap Canyon, Car Graveyard, and Junk Mountain on the far side, where a crashed colony ship is the landmark and finale. Balancing prices for the longer walks is a separate build.
- 2027-01-01: The player is a customizable astronaut, and the Junk Golem is their customizable robot companion:
  - A character creator with species, body, suit colors, helmet, visor and backpack, on a new game and later at the base. Each restored planet unlocks its people.
  - The golem replaces the helper bots for now, and is the first step of automation. It follows, fetches small junk, and has its own levels. Old saves turn their helpers into golem levels.
  - Tools are held in the hands, and upgrades can be seen on both figures.
  - "Golem" in the game's text now means the companion. Belly is called Backpack, and Wheels are called Boots (names proposed).
- 2027-01-01: Automation build 1 of 2, inspired by *Satisfactory*: extractors, belts, compactors, windmills, a power grid, jams, and a Production screen, on PC and phone. Changed from the earlier plan:
  - Using too much power trips the whole grid until it is switched back on, instead of slowing everything down.
  - It unlocks with the third region, and not with the compactor arm.
  - Compactors make cubes directly, so a factory can stand at a far pile without a long way home.
- 2027-01-02: Game feel of cleaning, build 1 of 3:
  - Hold to sweep, from bare hands on, and better with every Scoop level. A tap still takes one piece.
  - Pack crunch: the golem turns a full load into a cube to carry, at most 3.
  - Patches that turn green one by one, with the last pieces glowing. The haze and sky clear up as a region gets cleaner.
  - Juicier pickups, the first sounds, and a Feel part in the new Settings.
  - Changed the same day by the income and tools build below: the fan grows with the tool, and not with every level.
  - Still to come: build 2, big junk that breaks apart and a full-pack rush. Build 3, a rare golden can and golem reactions.
- 2027-01-02: Income always rises and tools can be felt, build 1 of 2, after the owner felt poorer the farther they went:
  - Regions start small and grow hugely, junk in later regions is worth more, and every region has its own sell pad.
  - Piles have 5 to 10 layers.
  - 167 upgrade levels, mostly 1.3x, with a 3x jump every 10 levels. Cubes, prices and loads are big numbers, under 1 quadrillion.
  - The golem takes a full load from the player and brings it to the nearest pad. Golem power replaces its three ladders.
  - The tools are Hands, Scoop, Compactor arm, Junk blaster and Vacuum, one for each region, with an unlock moment. Their special powers come later.
  - Milestone boosts, a buy button, Buy max, and cubes a minute on the screen.
  - Tests fail when income drops at a move, or walking home takes over 25% of the time.
  - Still to come, build 2: no more picking up junk by walking over it, only tiny bits with a later Magnet upgrade.

- 2027-01-02: Vehicles, build 1 of 3, requested by the owner. They replace the rideable diggers:
  - Parts that glint in the junk, a Garage at the base, and the junk rover with a boost, a cargo bed, three upgrades and its own paint shop. The golem rides along.
  - E uses the nearest thing and shows one prompt. Shift boosts. Call and Reset buttons.
  - The longest wait for a reward after the first 2 hours is now 10 minutes at most. Prices of Tool power, Backpack and Sell value changed a little for that.
  - Still to come: build 2, the vacuum truck. Build 3, the digger mech, and a core in Junk Mountain that only it can break, sized so a full planet by hand takes about 7 hours.

- 2027-01-02: The look ladder, build 1 of 2, requested by the owner, so every upgrade is seen:
  - Five shared looks, from Scrap to Legendary, with a moment for each new one. It is now a rule for everything that can be upgraded.
  - The squisher at the base and the sell pads go up it with Sell value. This replaces the gold rings on the mast. Region pads are now small squishers on four legs.
  - The art direction allows shiny metal on a few parts.
  - Still to come, build 2: tools, golem, Backpack, Boots, rover, Windmill and Magnet Arm. Done, see below.
- 2027-01-02: The look ladder, build 2 of 2. Every upgrade in the game is now on it:
  - Five looks for the Backpack, Boots, golem and each of the rover's three tracks, three for the Windmill, one for the Magnet Arm. Each tool is one look, with one extra part halfway to the next.
  - Boots change at levels 2, 4, 6 and 8, instead of 4 and 8. The rover's tracks have five looks instead of four. Windmills the player builds look like the ones from the Shop.
  - A new look of the golem or rover waits until the player sees it.
  - The astronaut puts the tool down in the character creator, because the bigger ones hid it.
- 2027-01-02: The camera follows by itself, after the owner's playtest: walking to Tire Swamp and back meant turning it by hand all the time. On foot and in the rover, with a switch and a speed in Settings. The Home arrow is always there, shows the time to get there, and turns the camera home with a tap or H.

## Known bugs

- Standing in the middle of a tight pile of cars, the camera sometimes has no room and comes so close that one car fills the screen (about 1 in 20 spots). It was there before the round planet too. Walking on or zooming all the way in fixes it.

## Out of scope for now / parked ideas

- Racing, and fighting with vehicles. Vehicles that reshape the ground wait for the second map build.
- Multiplayer, combat, enemies, and horror elements.
- Planets beyond Bog, until Rusty and Bog are complete.
- Full rigid-body physics for every piece of junk.
- Imported 3D models or texture packs.
- Controller support and online cloud saves.
- New ideas go here until the owner approves them.

## Acceptance checks

- [ ] The built `index.html` opens directly and plays as one file.
- [ ] A player can complete a full loop on Rusty using only PC controls, and again using only touch controls.
- [ ] A new game and an old save each open the character creator once; both the astronaut and the golem can be changed at the base, and their looks survive closing the game.
- [ ] The golem follows, collects and delivers by itself, and never stays stuck; restoring a planet unlocks its species.
- [ ] Hands, Scoop, SQUISH pad, Shop, and region unlocks work with the values in `data/`.
- [ ] Simulated runs meet the Pacing targets: first upgrade within 2 minutes, a full planet in about 6–8 hours by hand, about 3–4 with well-optimized automation, and in between with sloppy automation.
- [ ] The player can walk all the way around Rusty in any direction, with steady gravity and camera, and no region opens without the right tool power.
- [ ] Clearing junk uncovers the ruins, and every log fragment can be found and read again in the log.
- [ ] Belts, splitters, sorters, compactor machines, drones, and power work; a bad layout visibly jams or starves, a good one earns about double a sloppy one, and the rates shown match what really happens.
- [ ] Each vehicle's parts can be found, and it can be built, upgraded, painted, driven, left, called and reset, on PC and phone, and is still there after closing the game.
- [ ] Every later tool works, including blaster cooldown, vacuum overheating, driving the truck and the mech, and drones hauling junk home.
- [ ] Samples are found, delivered, and regrown; species appear in the world and the collection log.
- [ ] Reaching 100% requires clearing all junk, uncovering the whole surface, and regrowing all required species, then brings rain and unlocks building and travel.
- [ ] All four building types work on a restored planet, help on later planets, and advance visible glow-up stages; cube farms pay out while away.
- [ ] The planet looks and sounds as described in Art direction and Game feel; reduce motion works.
- [ ] A prototype `junk-golem-v1` save loads with its progress intact; export, import, and backup restore work.
- [ ] Runs near 60 fps on a mid-range phone with no console errors.
- [ ] Touch buttons are at least 44×44 px at 390×844.
