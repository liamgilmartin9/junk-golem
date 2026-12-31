# Junk Golem

A small cleanup robot restores junk-covered planets, one planet at a time.

This is planet 1, **Rusty**, in first-person 3D. The shapes are plain blocks for now; the real look comes later.

## How to play

| | PC | Phone |
| --- | --- | --- |
| Look | Click the game, then move the mouse | Drag on the right side |
| Move | W A S D or arrow keys | Joystick on the left side |
| Collect | Left click, or hold it | Collect button, or hold it |
| Shop | E at your base, or the Shop button | Shop button |
| Free the mouse, close a menu | Esc | |

- Walk into junk, or aim the crosshair at it and collect. A gold ring means you can pick it up.
- Walk back onto the SQUISH pad to turn junk into cubes. The Home arrow shows the way.
- Spend cubes in the Shop on upgrades.
- Clean all 5 zones to turn Rusty green again.

## Upgrades

Your bot (keeps upgrades on every planet):

- Scoop: 15, 50, 200, 800 cubes. Opens bigger junk and the next zone.
- Belly: 10, 30, 90, 270, 800. Carry more.
- Wheels: 8, 25, 75, 225. Drive faster.
- Squisher: 20, 60, 180, 540. More cubes per load.
- Helper bots: 100, then double each time.

Rusty only:

- Windmill: 40, 120, 360. Free cubes over time.
- Magnet Arm: 100. Pulls nearby metal junk.

## Save and backup

Open Shop, then Save and backup:

- Save to file or Copy as text, to move your progress to another device.
- Load pasted text or Load from file. Your current game goes into the backup first.
- Restore backup swaps your current game with the backup. Starting over keeps a backup too.

## Run it

It's one file. Open `index.html` in a web browser. Progress saves in the browser.

- Add `?2d` to the address for the old view from above. It uses the same save.
- Add `?stats` to see frames per second, draw calls and triangles.

## Change it

`index.html` is made from the files in `src/`, `data/` and `vendor/`, so don't edit it directly. Change those, then run `npm run build`. It needs only Node, nothing to install.

- `data/upgrades.json`: upgrade names, costs, and what each level gives. The number of costs is the number of levels.
- `data/junk.json`: junk types: Scoop tier, cube value, Belly space, size, metal.
- `data/rusty.json`: Rusty's size, zones, junk counts, base, and windmill spots. Old saves list junk by position, so changing the map, counts, junk sizes or `layout` breaks old saves unless they are converted. A test fails if that happens.
- `data/bots.json`: how the golem and helper bots move and reach.
- `data/feel.json`: joystick size and timings.
- `data/view3d.json`: the 3D view: eye height, look speed, how far you can aim, junk heights, fog.
- `src/logic/`: the rules of the game, in small files. They get the game, the time and any randomness handed to them, and give back the new game.
- `src/`: the page, style, drawing, controls, messages and saving. These use the rules but don't contain any. The 3D view is in the files ending in `3d.js`.
- `vendor/three/`: Three.js, which draws the 3D. The build puts it inside `index.html`.

`npm test` checks the game, including that `index.html` is up to date. `npm run test:purity` (part of `npm test`) checks that the rule files don't touch the page, storage, timers, the clock or `Math.random`. `npm run test:break` checks the tests.
