# Junk Golem: working rules

Read `GAME_SPEC.md` before starting. It is the source of truth for design. If this file and the spec disagree, ask the owner. Explain changes in plain words; the owner is not a professional programmer and reviews PRs in GitHub Mobile.

## Commands

- `npm test`: run all tests with zero dependencies.
- `npm run test:purity`: scan `src/logic/` and fail if a rule file uses the DOM, storage, timers, the clock, or `Math.random`. `npm test` includes it.
- `npm run test:break`: plant bugs one at a time in a temporary copy and confirm the tests catch each one. A missed bug fails the run.
- `npm run simulate`: play whole games with made-up players and report how long progress takes. `npm run simulate -- 5` plays five per player. `--no-crunch` and `--no-sweep` switch those off to compare.
- `npm run build`: build one playable `index.html` from source and copy it to `dist/`.

`index.html` at the root is built from `src/` and `data/` and committed, so the game opens directly. After changing either folder, run `npm run build` and commit the result; a test fails if it is out of date.

## Layout intent

- Game data and tuning numbers live in `data/*.json`. Change balance there.
- Game rules live in small pure logic files in `src/logic/`. They receive time, state, and randomness as inputs and make no DOM, storage, timer, clock, or random calls.
- Keep rendering, input, audio, and saving in separate files. Phone and PC input both feed the same game actions.
- Edit the source files and rebuild; the built `index.html` is generated output once the build script exists.
- Bundle Three.js into the single playable file.

## Guardrails

- Preserve existing features and approved design. Ask the owner before changing them, and put new ideas under parked ideas in `GAME_SPEC.md`.
- Keep old saves loading, including the prototype's `junk-golem-v1` save. Add a migration and a test for every save format change.
- Ask before adding any dependency other than Three.js.
- One milestone per PR. Leave the game playable at the end of each PR.
- Every feature must work with both phone touch and PC controls before it is done.
- When an approved design change happens, update `GAME_SPEC.md` and its approved changes log in the same PR.
- Use procedural geometry and Web Audio synth sound. Ask before replacing them with external assets.

## The look ladder

Every upgrade must be seen, not only felt in numbers. This rule is permanent, and covers everything that can be upgraded now or later: tools, gear, the golem, vehicles, belts, machines, and buildings.

- Use the shared look ladder: Scrap, Salvaged, Refined, Advanced, Legendary. Its looks, and which level has which look, are in `data/lookladder.json`. The rules are in `src/logic/look-ladder.js`, and the shared paint, glow, moment and Shop line in `src/ladder3d.js`. Don't make a second system.
- Every new upgrade gets its levels in `data/lookladder.json`. A test fails if one is missing. Something with few levels may skip looks.
- Each look changes the shape, not only the color. Check it as a black outline at phone size: open the game with `?looks` and press Sheet.
- Things with moving limbs (astronaut, golem, vehicles) tag the parts of an upgrade with its name, see `wears()` in `src/figures3d.js`. Only those parts fly in.
- Each model stays one merged piece, moved by the shared paint. Glow uses no real lights, and particles stay under the limit in the data.
- The PR shows a screenshot of every look of each new item, and its level table.

## Verification

Match the checks to the change:
- **Rules, saves, and progression:** run the full `npm test` and `npm run test:break`, plus `npm run build` once it exists. Add tests for new rules and make sure a planted bug in each new rule is caught.
- **Visual and feel:** run `npm run build` and the core tests (the main loop, loading a save, and starting the game), and take phone-size and desktop screenshots. Keep draw calls within about +10% of the previous version; report before and after counts.

Break checks must leave the working files unchanged.

## Visual PRs

- Include before and after screenshots at 390×844 and on desktop (1280×720 or similar), from the same viewpoints.
- Add a short self-critique against the art direction in `GAME_SPEC.md`: values and silhouettes, 60-30-10 color balance, accent meanings, fog and lighting, and readability on a phone. Fix what you find or say why it remains.

## Milestones

1. Tests and break checks for the existing prototype.
2. Save export and import, with a backup slot.
3. Move game data into `data/*.json` and add the build script.
4. Move rules into pure logic files and add automated purity checks.
5. 3D greybox of Rusty with both PC and touch controls, including migration of old saves. First-person at first, now third-person with zoom.

Milestones 1–5, A and B are done, and so is the astronaut player with the Junk Golem companion (an approved design change after B). In code and text, `player` is the astronaut and "golem" is the companion. Next, in this order, one PR each:

- **A. Pacing and economy rebalance, with a run simulator (done).** Tune prices, values, and junk counts in `data/*.json` on the current map and tools.
- **B. Round planet map with regions (done; balance for the longer walks comes in its own build).** Walk all the way around Rusty; regions replace the five strip zones; old saves move over.
- **C. Longer tool ladder.** The income and tools build (1 of 2) already has the compactor arm, junk blaster and vacuum as tools that sweep wider and stronger, with regions gated by tool power. Still to come: their special powers (crushing, cooldown, heat). Vehicles replace the rideable diggers, in three builds: 1, the Garage, parts and the junk rover, is done. 2 is the vacuum truck, and 3 the digger mech with the core of Junk Mountain.
- **D. Buried past reveal and log fragments.** Ruins under the junk, fragments in the log, and the surface part of Restoration %. The life part joins the meter when samples are built (proposed).
- **E. Automation.** Build 1 of 2 is done, before C and D at the owner's request: extractors, tier 1 belts, compactors, windmills, a power grid that trips, and the Production screen. Build 2: faster belts, sorter, smelter, the golem as foreman, extra golems. Splitters and drones with routes stay in the plan.

After E, as separate milestones (order proposed): life samples with lab/greenhouse and collection log; restored-planet building; Bog; art. Visual work in A–E still follows the art direction.

The simulator plays many complete runs with fixed seeds. Proposed steps: milestone A built it for hand-only play, E added a sensible factory (sloppy automation is still to come), and runs across several planets come with Bog. Run it again and retune at the end of B, C, D, and E, and check the results against Pacing in `GAME_SPEC.md`. Report time to first upgrade, time per region and planet, and gaps between rewards, plus sample discovery and whether returning to old planets stays worthwhile once those exist. Tune values in `data/*.json`.

## Review Block

End every PR with this block, in plain words:

### Review Block
- **What changed:**
- **Tests run and results:**
- **Try on a phone:**
- **Try on PC:**
- **Couldn't check:**
- **Risks:**
