// Checks the tests themselves. Plants one bug at a time in a temporary copy of
// the built game and confirms the right test fails. The real files are never
// edited. The tests read the right numbers from data/, so a wrong number planted
// in the built game shows that the tests notice when the two disagree.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const COPIED = ['index.html', 'package.json', 'test', 'src', 'data', 'scripts', 'vendor', 'public'];

// [the bug in plain words, code to find, broken code, start of the test that must fail,
//  file to plant it in (index.html if left out)]
const BUGS = [
  ['Scoop level 2 costs 340 instead of 3400', '"Scoop","costs":[400,3400,', '"Scoop","costs":[400,340,', 'scoop: costs'],
  ['Last Belly upgrade is cheaper', '54000,110000]', '54000,100000]', 'belly: costs'],
  ['First Wheels upgrade costs 90', '"costs":[80,', '"costs":[90,', 'wheels: costs'],
  ['Squisher level 3 costs 250', '"costs":[160,1100,2500,', '"costs":[160,1100,250,', 'squish: costs'],
  ['The second Golem grabber costs as much as the first belly bin', '"costs":[9000,16000]', '"costs":[9000,28000]', 'golemTier: costs'],
  ['Windmill level 2 costs 1500', '"costs":[4000,15000,', '"costs":[4000,1500,', 'wind: costs'],
  ['Magnet Arm is free', '"costs":[11000],', '"costs":[0],', 'magnet: costs'],
  ['Buying does not take cubes', 'cubes: save.cubes - upgradeCost(data, save, id), ', '', 'scoop: costs'],
  ['Shop sells without enough cubes', 'cost !== null && save.cubes >= cost', 'cost !== null', 'wheels: one cube short'],
  ['Shop button is off when you have exactly enough', 'cost !== null && save.cubes >= cost', 'cost !== null && save.cubes > cost', 'belly: costs'],
  ['Shop sells past the top level', 'cost !== null && save.cubes >= cost', 'save.cubes >= cost', 'belly: stops'],
  ['Golem wheels level 3 can be bought', '70000,100000]', '70000,100000,200000]', 'golemSpeed: stops'],
  ['Belly level 3 holds 11', '"capacity":[6,8,10,12,', '"capacity":[6,8,10,11,', 'Belly holds'],
  ['Belly can be overfilled by one', 'save.slots + data.junk.types[type].space <= bellyCapacity(data, save)', 'save.slots + data.junk.types[type].space <= bellyCapacity(data, save) + 1', 'Belly holds'],
  ['Belly stops one space early', 'save.slots + data.junk.types[type].space <= bellyCapacity(data, save)', 'save.slots + data.junk.types[type].space < bellyCapacity(data, save)', 'Belly holds'],
  ['Big junk fits in any free space', 'save.slots + data.junk.types[type].space <= bellyCapacity(data, save)', 'save.slots < bellyCapacity(data, save)', 'big junk needs'],
  ['Any Scoop picks up everything', 'data.junk.types[type].tier <= save.scoop', 'true', 'each Scoop level'],
  ['Scoop is one level too weak', 'data.junk.types[type].tier <= save.scoop', 'data.junk.types[type].tier < save.scoop', 'can: needs'],
  ['Cars need only Scoop level 2', '"car":{"tier":3', '"car":{"tier":2', 'car: needs'],
  ['Heap chunks are worth 80', '"value":800', '"value":80', 'chunk: needs'],
  ['Squisher level 2 multiplies by 3', '"multiplier":[1,1.5,2,', '"multiplier":[1,1.5,3,', 'SQUISH pays'],
  ['SQUISH ignores the multiplier', 'Math.round(value * data.upgrades.squish.multiplier[save.squish])', 'Math.round(value)', 'SQUISH pays'],
  ['SQUISH rounds down', 'Math.round(value * data.upgrades.squish.multiplier[save.squish])', 'Math.floor(value * data.upgrades.squish.multiplier[save.squish])', 'SQUISH pays'],
  ['SQUISH has no minimum of 1', 'Math.max(1, Math.round(value * data.upgrades.squish.multiplier[save.squish]))', 'Math.round(value * data.upgrades.squish.multiplier[save.squish])', 'SQUISH pays'],
  ['SQUISH does not empty the Belly', 'cargo: 0, slots: 0, crunched: [] } }', 'cargo: 0, crunched: [] } }', 'SQUISH pays'],
  ['SQUISH pad reaches twice as far', '< base.squishRadius', '< 2 * base.squishRadius', 'SQUISH works only'],
  ['SQUISH pays 1 cube for an empty Belly', '!onPad || !(carriedValue(save) > 0)', '!onPad', 'SQUISH works only'],
  ['Percent rounds to nearest, showing 100% early', 'Math.floor((1 - left / game.junk.length) * 100)', 'Math.round((1 - left / game.junk.length) * 100)', 'cleaned percent'],
  ['Picked-up junk is not counted', 'const next = { ...game, junk, regionLeft, patchLeft }', 'const next = { ...game, junk, patchLeft }', 'junk counts as cleaned'],
  ['A region is clean with one piece left', '&& regionLeft[region] === 0);', '&& regionLeft[region] <= 1);', 'a region is announced'],
  ['Rusty is finished after one clean region', 'cleared.every(Boolean)', 'cleared.some(Boolean)', 'a region is announced'],
  ['Finishing Rusty is not recorded', 'next.save = { ...game.save, done: 1 };', '', 'cleaning the last piece'],
  ['Old saves are looked up under a new name', "localStorage.getItem('junk-golem-v1')", "localStorage.getItem('junk-golem-v2')", 'a real junk-golem-v1 save'],
  ['Saves are written under a new name', "localStorage.setItem('junk-golem-v1'", "localStorage.setItem('junk-golem-v2'", 'the game saves by itself'],
  ['Loading brings all the junk back', "save.alive[i] === '1' ? 1 : 0", '1', 'a real junk-golem-v1 save'],
  ['Loading mixes up cleaned and uncleaned', "save.alive[i] === '1' ? 1 : 0", "save.alive[i] === '1' ? 0 : 1", 'a real junk-golem-v1 save'],
  ['Junk is laid out differently', '"seed":7', '"seed":8', 'the junk list matches'],
  ['An unreadable save crashes the game', 'catch(e){d=null}', 'catch(e){throw e}', 'an unreadable save'],
  ['Missing save fields are not filled in', 'Object.assign(freshSave(data), updateSave(data, { ...freshSave(data), ...saved, zoom: saved?.zoom, pz: saved?.pz }))', '(saved || freshSave(data))', 'a save with missing fields'],
  ['A junk list of the wrong length is used', 'save.alive && save.alive.length === game.junk.length', 'save.alive', 'a junk list of the wrong length'],
  ['Claude snapshot is ignored', 'let d=data&&data.state;', 'let d=null;', "Claude's snapshot"],
  ['The game never saves by itself', 'if(saveAcc>FEEL.autosaveSeconds)', 'if(false)', 'the game saves by itself'],
  ['Start over needs only one tap', 'if(!resetArm){', 'if(false){', 'Start over needs'],
  ['Start over keeps the junk cleaned', 'junk = game.junk.map(j => putBack(j, 1))', 'junk = game.junk', 'Start over needs'],
  ['Wheels level 1 is slower', '"speed":[130,144,', '"speed":[130,140,', 'Wheels drive'],
  ['Windmills make twice as much', 'dt * save.wind * data.upgrades.wind.cubesPerSecond', 'dt * save.wind', 'Windmills make'],
  ['The golem takes junk its grabber cannot hold', 'Math.min(save.scoop, data.upgrades.golemTier.tier[save.golemTier])', 'save.scoop', 'The golem collects cans'],
  ['The golem takes junk the Scoop cannot lift', 'Math.min(save.scoop, data.upgrades.golemTier.tier[save.golemTier])', 'data.upgrades.golemTier.tier[save.golemTier]', 'rule: the golem goes to the nearest', 'src/logic/companion.js'],
  ['The golem ignores the multiplier', 'squishPayout(data, game.save, game.save.golemCargo)', 'game.save.golemCargo', 'The golem collects cans'],
  ['Magnet pulls junk that is not metal', 'save.magnet && data.junk.types[junk.type].metal', 'save.magnet', 'Magnet Arm'],
  ['Loading a save keeps no backup', 'const warning=keepBackup(why);', "const warning='';", 'importing keeps the current progress'],
  ['Backup is made after the game is replaced', "const warning=keepBackup(why);\n  applySave(d);", 'applySave(d);const warning=keepBackup(why);', 'importing keeps the current progress'],
  ['Start over keeps no backup', "keepBackup('starting over');", '', 'Start over keeps the old progress'],
  ['An empty new game replaces a real backup', "if(!hasProgress(DATA,d))return'';", '', 'an empty new game never'],
  ['Backup is only in memory, not stored', "localStorage.setItem('junk-golem-backup',JSON.stringify(backup))", '0', 'Start over keeps the old progress'],
  ['Backup is not read when the game opens', "localStorage.getItem('junk-golem-backup')", "'null'", 'the backup is still there'],
  ['An unreadable backup is offered anyway', 'if(!backup||!validSave(DATA,backup.save,G.junk.length))backup=null;', '', 'with no backup, or an unreadable'],
  ['Backup is left out of the Claude snapshot', 'backup?{state:packSave(G),backup}:', '', 'the backup travels'],
  ['No warning when the backup cannot be stored', "it only lasts until you close the game.'", "'", 'if nothing can be stored'],
  ['Restore does not swap', "replaceGame(backup.save,'restoring a backup','Backup restored:')", '(applySave(backup.save),save())', 'Restore swaps'],
  ['Damaged saves are accepted', ' || !validSave(data, d.save, junkCount)) return', ') return', 'bad import (negative cubes)'],
  ['Cubes written as text are accepted', 'Number.isInteger(n) && ', '', 'bad import (cubes as text)'],
  ['Negative numbers are accepted', ' && n >= 0 && n <= max', ' && n <= max', 'bad import (negative cubes)'],
  ['Levels past the top are accepted', ' && n >= 0 && n <= max', ' && n >= 0', 'bad import (a Scoop level'],
  ['Overfull Bellies are accepted', ' && whole(d.slots, data.upgrades.belly.capacity[d.belly])', '', 'bad import (an overfull Belly)'],
  ['Short junk lists are accepted', ' && d.alive.length === junkCount', '', 'bad import (a junk list that is too short)'],
  ['Odd junk lists are accepted', '=== junkCount && /^[01]+$/.test(d.alive)', '=== junkCount', 'bad import (a junk list with odd'],
  ['Saves from newer versions are not recognised', 'd.version > SAVE_VERSION', 'false', 'bad import (a save from a newer game)'],
  ['Any JSON counts as a save', "!d || d.game !== 'junk-golem'", '!d', 'bad import (other JSON)'],
  ['Extra fields are kept', 'for (const k in freshSave(data)) save[k]', 'for (const k in d.save) save[k]', 'unknown extra fields'],
  ['Huge files are read', 'f.size>100000', 'false', 'a file that is huge'],
  ['Loaded save is not stored at once', 'applySave(d);save();renderBackup();', 'applySave(d);renderBackup();', 'Copy as text copies'],
  ['The golem of the old game stays after loading a save', '...game, save, ...bothAt(data, save), junk, regionLeft, cleared, patchLeft: countPatches(game.patches, junk), region: -1', '...game, save, player: playerAt(data, save), junk, regionLeft, cleared, patchLeft: countPatches(game.patches, junk), region: -1', 'save rule: loading replaces', 'src/logic/game.js'],
  ['Clean regions in a loaded save are forgotten', 'cleared = regionLeft.map(n => n === 0 ? 1 : 0)', 'cleared = game.cleared', 'regions already clean'],
  ['Copy fallback does not show the text', "t.value=text;t.focus()", 't.focus()', 'if copying is blocked'],
  ['Typing in the save box drives the player', "if(e.target.tagName==='TEXTAREA')return;", '', 'typing in the save box'],
  // The shop, regions and limits must follow the data files.
  ['Shop charges the price of the first level every time', 'data.upgrades[id].costs[upgradeLevel(save, id)]', 'data.upgrades[id].costs[0]', 'scoop: costs'],
  ['A piece of junk is missing from a region', '"type":"box","count":640', '"type":"box","count":639', 'Rusty starts with'],
  ['A region has the wrong kind of junk', '"type":"bike","count":250', '"type":"tire","count":250', 'Rusty starts with'],
  // The page around the rules.
  ['The touch joystick is ignored', 'joy?joy.move:moveFromKeys(keys)', 'moveFromKeys(keys)', 'view from above: dragging drives'],
  ['A frame skips the windmills', 'runGolem, runWindmills, runFactory', 'runGolem, runFactory', 'Windmills make'],
  ['The golem never moves', 'runGolem, runWindmills, runFactory', 'runWindmills, runFactory', 'The golem collects cans'],
  // The rule files on their own, found by the tests that use them directly.
  ['Diagonal keys drive faster', 'if (x || y) {', 'if (false) {', 'rule: keys and drags', 'src/logic/moves.js'],
  ['A long drag drives faster than full speed', 'if (m > radius)', 'if (false)', 'rule: keys and drags', 'src/logic/moves.js'],
  ['Driving ignores the frame time', 'move.x * speed * dt', 'move.x * speed', 'rule: driving uses', 'src/logic/driving.js'],
  ['Closed regions are open', 'region === here || regionOpen(data, game.save, region)', 'true', 'gates: no region opens', 'src/logic/driving.js'],
  ['Reloading gets the player past a closed border', '...back ?? frame', '...frame', 'gates: reloading', 'src/logic/game.js'],
  ['The player sticks to a closed border instead of sliding along it', 'of [0, 20, -20, 40, -40, 60, -60, 80, -80]', 'of [0]', 'rule: a closed region stops', 'src/logic/driving.js'],
  ['Nothing tells why the player stops at a border', "if (went.closed !== null) events.push({ type: 'regionClosed', region: went.closed });", '', 'rule: a closed region stops', 'src/logic/driving.js'],
  ['The player walks through rocks', 'if (d < touching) frame =', 'if (false) frame =', 'rule: the player walks around', 'src/logic/driving.js'],
  ['The player turns the long way round', 'turn = Math.atan2(Math.sin(turn), Math.cos(turn));', '', 'rule: the player turns', 'src/logic/driving.js'],
  ['Every frame announces the region', 'region !== game.region && ', '', 'rule: driving into another region', 'src/logic/driving.js'],
  ['Any Scoop level is one tier too strong', 'tier <= save.scoop', 'tier <= save.scoop + 1', 'rule: each Scoop level', 'src/logic/collecting.js'],
  ['The player drives through junk it cannot carry', 'if (!can && d < touching)', 'if (false)', 'rule: junk that is too big', 'src/logic/collecting.js'],
  ['A full Belly makes light junk a wall, so the player can be trapped', 'if (!can && d < touching)', 'if (d < touching)', 'rule: junk that is too big', 'src/logic/collecting.js'],
  ['The wrong reason is given for leaving junk', "can ? { type: 'bellyFull' }", "!can ? { type: 'bellyFull' }", 'rule: junk that is too big', 'src/logic/collecting.js'],
  ['Collecting changes the old state', 'const junk = game.junk.slice(), regionLeft', 'const junk = game.junk, regionLeft', 'rule: collecting picks up', 'src/logic/regions.js'],
  ['Collected junk takes no Belly space', 'slots: save.slots + space', 'slots: save.slots', 'rule: collecting picks up', 'src/logic/belly.js'],
  ['Belly capacity is one level behind', 'capacity[save.belly]', 'capacity[Math.max(0, save.belly - 1)]', 'rule: the Belly takes', 'src/logic/belly.js'],
  ['The magnet pushes junk away', '1 - step / d', '1 + step / d', 'rule: the Magnet Arm', 'src/logic/magnet.js'],
  ['The Magnet Arm does not extend the reach', 'data.upgrades.magnet.extraReach', '0', 'rule: the Magnet Arm', 'src/logic/magnet.js'],
  ['SQUISH always rounds up', 'Math.round(value', 'Math.ceil(value', 'rule: SQUISH pays', 'src/logic/squish.js'],
  ['SQUISH takes the cubes you had', 'cubes: game.save.cubes + cubes', 'cubes', 'rule: SQUISH empties', 'src/logic/earning.js'],
  ['Finishing the planet is announced again', '.every(Boolean) && !game.save.done', '.every(Boolean)', 'rule: taking junk', 'src/logic/regions.js'],
  // The golem.
  ['The golem goes to the farthest junk', 'rank === bestRank && nearness > nearest)', 'rank === bestRank && nearness < nearest)', 'rule: the golem goes to the nearest', 'src/logic/companion.js'],
  ['The golem fetches junk from closed regions', ' || !regionOpen(data, game.save, j.region)', '', 'rule: the golem goes to the nearest', 'src/logic/companion.js'],
  ['The golem snatches junk away from under the player', ' || isNear(j.at, player.at, nearnessOf(data, leaveForPlayer))', '', 'rule: the golem goes to the nearest', 'src/logic/companion.js'],
  ['The golem works on however far the player is', ' && isNear(j.at, player.at, nearnessOf(data, leash + extra))', '', 'rule: the golem goes on with its pile', 'src/logic/companion.js'],
  ['The golem keeps going to junk that is gone', 'if (target !== null && !canFetch(data, game, game.junk[target], tier, 150)) target = null;', '', 'rule: the golem picks something else', 'src/logic/companion.js'],
  ['The golem is paid again and again for one load', 'golemCargo: 0, golemPieces: 0 } }', 'golemPieces: 0 } }', 'rule: the golem fills its bin', 'src/logic/companion.js'],
  ['A bigger belly bin holds no more', 'pieces[save.golemCarry]', 'pieces[0]', 'rule: a bin that is not full', 'src/logic/companion.js'],
  ['Better golem wheels are no faster', 'speed[save.golemSpeed]', 'speed[0]', 'rule: a bin that is not full', 'src/logic/companion.js'],
  ['The golem is left behind by a fast player', 'const fast = Math.max(speed, data.upgrades.wheels.speed[game.save.wheels] * hurry);', 'const fast = speed;', 'rule: with nothing to do', 'src/logic/companion.js'],
  ['The golem walks straight into rocks', 'steerAround(data, game, c, straight, d)', '{ angle: straight, around: null, side: c.side }', 'rule: the golem walks around rocks', 'src/logic/companion.js'],
  ['The golem stays stuck for good', 'if (c.slow > stuckSeconds)', 'if (false)', 'rule: a golem that still gets stuck', 'src/logic/companion.js'],
  // Looks, species, and saves from when there were helper bots.
  ['Every species is open from the start', ' || speciesOpen(data, save, id))', ' || true)', 'looks: a species', 'src/logic/looks.js'],
  ['A look with a choice that does not exist is kept', '? look[part] : start]', '? look[part] : look?.[part] ?? start]', 'looks: a look with', 'src/logic/looks.js'],
  ['Helpers are lost in the move to the golem', 'Math.min(left, data.upgrades[id].costs.length); left', 'Math.min(left, 1); left', 'old helpers: every helper', 'src/logic/old-helpers.js'],
  ['Old saves never see the character creator', 'made: 0, look: startLook', 'made: 1, look: startLook', 'old helpers: a real save', 'src/logic/old-helpers.js'],
  ['Save files with helpers are refused', '[1, 2, 3, 4, 5].includes', '[1, 2, 3, 5].includes', 'old helpers: a real save', 'src/logic/save-format.js'],
  ['Looks that do not exist are accepted', "validLook(data, d, 'astronaut', d.look)", 'true', 'bad import (a look'],
  ['An overfull golem is accepted', ' && whole(d.golemPieces, data.upgrades.golemCarry.pieces[d.golemCarry])', '', 'save rule: only complete', 'src/logic/save-format.js'],
  ['Dressing up counts as progress', ", 'made', 'look', 'golemLook', 'built'", ", 'built'", 'looks: dressing up', 'src/logic/save-format.js'],
  ['Windmills lose part cubes', 'windmillCubes: made - cubes', 'windmillCubes: 0', 'rule: windmills pay', 'src/logic/windmills.js'],
  ['Buying gives two levels', 'upgradeLevel(save, id) + 1', 'upgradeLevel(save, id) + 2', 'rule: buying takes', 'src/logic/upgrades.js'],
  ['Time stands still', 'time: game.time + dt', 'time: game.time', 'rule: one frame', 'src/logic/game.js'],
  ['Starting over leaves the golem where it was', '...game, save, ...bothAt(data, save), junk, regionLeft: countLeft(data, junk)', '...game, save, player: playerAt(data, save), junk, regionLeft: countLeft(data, junk)', 'rule: starting over', 'src/logic/game.js'],
  ['Starting over forgets the looks', "look: fixLook(data, fresh, 'astronaut', look)", 'look: fresh.look', 'rule: starting over', 'src/logic/game.js'],
  ['Every seed gives the same numbers', 's = s + 0x6D2B79F5 | 0;', 's = 5;', 'rule: seeded randomness', 'src/logic/random.js'],
  ['Junk can overlap', '(j.r + radius) * layout.closeness', '1', 'rule: the layout', 'src/logic/layout.js'],
  ['Loading loses the player place', '...game, save, ...bothAt(data, save), junk, regionLeft, cleared', '...game, save, junk, regionLeft, cleared', 'save rule: a real old save', 'src/logic/game.js'],
  ['Migration drops what was saved', 'Object.assign(freshSave(data), updateSave(data, { ...freshSave(data), ...saved, zoom: saved?.zoom, pz: saved?.pz }))', 'freshSave(data)', 'save rule: missing fields', 'src/logic/save-format.js'],
  ['Driving around counts as progress', "'px', 'py', 'pz', 'seen'", "'seen'", 'save rule: a new game', 'src/logic/save-format.js'],
  ['A save is described by what is left', '(1 - d.alive', '(d.alive', 'save rule: a save is described', 'src/logic/save-format.js'],
  // The first-person rules.
  ['Looking up goes too far', 'Math.min(most, look.pitch + up)', 'look.pitch + up', 'rule: looking turns', 'src/logic/looking.js'],
  ['Forward ignores where the player looks', 'const cos = Math.cos(yaw), sin = Math.sin(yaw);', 'const cos = 1, sin = 0;', 'rule: forward goes', 'src/logic/looking.js'],
  ['Left and right are swapped', '-move.y * sin + move.x * cos', '-move.y * sin - move.x * cos', 'rule: forward goes', 'src/logic/looking.js'],
  ['The arrow shows with an empty Belly', '!(carriedValue(game.save) > 0) || ', '', 'rule: the arrow points', 'src/logic/looking.js'],
  ['The arrow ignores where the player looks', 'Math.atan2(dy, dx) - yaw', 'Math.atan2(dy, dx)', 'rule: the arrow points', 'src/logic/looking.js'],
  ['The base can be used from twice as far', '< data.view3d.interactRadius', '< 2 * data.view3d.interactRadius', 'rule: the base can be used', 'src/logic/looking.js'],
  ['Aiming reaches too far', 'if (Math.hypot(dx, dy) > j.r + aimReach) return;', '', 'rule: the crosshair finds', 'src/logic/aiming.js'],
  ['Aiming collects junk behind the player', 'if (ahead + half <= 0) return;', '', 'rule: collecting by aiming', 'src/logic/aiming.js'],
  ['Aiming ignores up and down', ', Math.max(0, Math.min(a, b) - junkHeight[j.type], -Math.max(a, b))', '', 'rule: the crosshair finds', 'src/logic/aiming.js'],
  ['Aiming forgives nothing', 'bestMiss = aimForgiveness', 'bestMiss = 0.001', 'rule: aiming forgives', 'src/logic/aiming.js'],
  ['The farther of two pieces is collected', 'ahead < bestAhead', 'ahead > bestAhead', 'rule: aiming forgives', 'src/logic/aiming.js'],
  ['Aiming ignores the Scoop level', "!canScoop(data, save, type) ? 'scoopTooSmall' : ", '', 'rule: collecting by aiming', 'src/logic/aiming.js'],
  ['Aiming ignores a full Belly', "!canCarry(data, save, type) ? 'bellyFull' : null", 'null', 'rule: collecting by aiming', 'src/logic/aiming.js'],
  ['Aiming collects for free', 'save: put.save', 'save: game.save', 'rule: collecting by aiming', 'src/logic/aiming.js'],
  ['A junk type has no height', ', "chunk": 120', '', 'every junk type has a height', 'data/view3d.json'],
  // The 3D view and its controls.
  ['?2d does nothing', '/[?&]2d\\b/.test(location.search)', 'false', 'the game opens in 3D'],
  ['No 3D graphics stops the game', "catch(e){view3d=false;toast(", "catch(e){throw e;toast(", 'without 3D graphics'],
  ['Collected junk stays on screen', 'if(j!==view.shownJunk[i])placeJunk(j,i)', '', 'PC: left click'],
  ['Keys ignore the view', 'moveWhereLooking(stick?stick.move:moveFromKeys(keys),look.yaw)', '(stick?stick.move:moveFromKeys(keys))', 'PC: W A S D'],
  ['The mouse looks without being captured', 'if(!captured)return;', '', 'PC: a click captures'],
  ['Keys stay stuck after Esc', 'else letGo();', '', 'PC: a click captures'],
  ['Clicking does not collect', 'if(captured||dragToLook())holdCollect(true);', '', 'PC: left click'],
  ['E opens the Shop anywhere', '!menuOpen()&&nearBase(DATA,G)', '!menuOpen()', 'PC: E opens'],
  ['The mouse stays captured in the Shop', '  freeMouseForMenus();\n', '', 'PC: E opens'],
  ['The player walks while the Shop is open', 'menuOpen()?{x:0,y:0}:', '', 'PC: E opens'],
  ['The touch stick does nothing in 3D', 'stick?stick.move:moveFromKeys(keys)', 'moveFromKeys(keys)', 'phone: the left side'],
  ['Dragging on the right does not look', 'VIEW.mouseRadiansPerPixel*1.6:VIEW.touchRadiansPerPixel', '0:0', 'phone: the left side'],
  ['A short tap on Sweep is missed', 'collectHeld=on;if(on)collectTap=true;', 'collectHeld=on;', 'phone: tapping Sweep'],
  ['Holding Sweep collects once', 'collectHeld&&!menuOpen()&&!building?heldFor+dt:0', '0', 'phone: tapping Sweep'],
  ['No words for junk that is too big', "scoopTooSmall:'Too big, upgrade Scoop'", "scoopTooSmall:''", 'junk that is too big'],
  ['The home arrow does not turn', "'rotate('+turn.toFixed(3)", "'rotate('+0", 'the home arrow'],
  ['Clean regions stay brown in 3D', 'c.setStyle(mix(green/50,z))', 'c.setStyle(mix(0,z))', 'a cleaned region turns'],
  ['The Collect button is tiny', 'width:92px;height:92px', 'width:30px;height:30px', 'touch buttons'],
  // The third-person camera, zoom and player.
  ['Zooming all the way in stops short of first person', 'return zoom > 0 ? minDistance', 'return zoom >= 0 ? minDistance', 'camera rule: zoom 0', 'src/logic/camera.js'],
  ['Zoom can go past the end', 'between(0, 100, zoom || 0)', 'zoom || 0', 'camera rule: zoom 0', 'src/logic/camera.js'],
  ['Pinching zooms the wrong way', '? -100 * speed', '? 100 * speed', 'camera rule: spreading', 'src/logic/camera.js'],
  ['Walking while looking counts as a pinch', 'one * two < 0 && ', '', 'camera rule: two fingers', 'src/logic/camera.js'],
  ['The camera stands in front of the player', 'x: player.x - back * cos', 'x: player.x + back * cos', 'camera rule: zoomed out', 'src/logic/camera.js'],
  ['The camera can tip over backwards', 'Math.max(-c.steepestDegrees * RADIANS, look.pitch - c.farTilt * distance / c.maxDistance - lift)', 'look.pitch - c.farTilt * distance / c.maxDistance - lift', 'camera rule: zoomed out', 'src/logic/camera.js'],
  ['The farthest zoom is too close to see a region', '"maxDistance": 1200', '"maxDistance": 600', 'camera rule: the farthest zoom', 'data/view3d.json'],
  ['Cleared junk blocks the camera', 'if (j.alive === 0 || !flat) continue;', 'if (!flat) continue;', 'camera rule: big junk', 'src/logic/camera.js'],
  ['Walls do not block the camera', 'if (enter > 0 && enter <= leave && enter < free) free = enter;', '', 'camera rule: big junk', 'src/logic/camera.js'],
  ['Low junk blocks the camera', 'heightAt(enter) < roof', 'true', 'camera rule: big junk', 'src/logic/camera.js'],
  ['The camera ends up inside the player next to high junk', 'if (free >= enough) return lift;', 'return 0;', 'camera rule: with junk or a wall', 'src/logic/camera.js'],
  ['Zoom jumps instead of gliding', 'ease(camera.distance, goal, c.zoomSmoothing, dt)', 'goal', 'camera rule: zooming is smooth', 'src/logic/camera.js'],
  ['The camera jerks up over high junk', 'ease(camera.lift, liftGoal, speed, dt)', 'wanted', 'camera rule: looking over high junk', 'src/logic/camera.js'],
  ['The player fades out for long next to high junk', '? c.squeezedLift : 1', '? 1 : 1', 'camera rule: with high junk suddenly', 'src/logic/camera.js'],
  ['Zoomed out, the player can look far up', 'look.pitch > highest ?', 'false ?', 'camera rule: looking far up', 'src/logic/camera.js'],
  ['The player reaches behind itself', '>= widest', '>= -1', 'rule: the player reaches', 'src/logic/reaching.js'],
  ['The player reaches any distance in front', 'if (gap > aimReach) return;', '', 'rule: the player reaches', 'src/logic/reaching.js'],
  ['Where the camera looks is ignored', ': faces(yaw) ? 1 : null', ': null', 'rule: in front of the player', 'src/logic/reaching.js'],
  ['Junk that is too big hides junk that is not', '(whyNot(data, save, j.type) ? 2 : 0)', '0', 'rule: the nearest piece', 'src/logic/reaching.js'],
  ['The farthest piece in front is chosen', 'gap < bestGap', 'gap > bestGap', 'rule: the nearest piece', 'src/logic/reaching.js'],
  ['Collecting in front is free', 'save: put.save', 'save: game.save', 'rule: collecting in front', 'src/logic/reaching.js'],
  ['The player does not turn to what it collects', 'game, player, save', 'game, save', 'rule: collecting in front', 'src/logic/reaching.js'],
  ['Version 1 save files are refused', 'if ([1, 2, 3, 4, 5].includes(d.version)) d =', 'if (false) d =', 'save rule: version 1', 'src/logic/save-format.js'],
  ['An old save file resets the zoom it has', 'd.zoom === undefined ?', 'true ?', 'save rule: version 1', 'src/logic/save-format.js'],
  ['Zooming counts as progress', '\'seen\', \'zoom\'', '\'seen\'', 'save rule: a new game', 'src/logic/save-format.js'],
  ['Backups from before the zoom are thrown away', 'if(backup)backup={...backup,save:updateSave(DATA,backup.save)};', '', 'backups and save files from before'],
  ['Start over forgets the zoom', 'G={...G,save:{...G.save,zoom}};lookAhead()', 'lookAhead()', 'Start over needs'],
  ['The mouse wheel does nothing', 'if(!menuOpen())zoomBy(', 'if(false)zoomBy(', 'PC: the mouse wheel'],
  ['Small wheel steps are lost', 'limitZoom(zoomExact+change)', 'limitZoom(G.save.zoom+Math.round(change))', 'the zoom is kept'],
  ['Pinching does nothing', 'if(before)zoomBy(', 'if(false)zoomBy(', 'phone: pinching zooms'],
  ['Pinching across the middle walks instead', 'if(isPinch(stick,lookFinger))', 'if(false)', 'phone: pinching zooms'],
  ['Holding + or - zooms only once', 'if(zoomHeld.wait<0)', 'if(false)', 'the + and - buttons'],
  ['+ and - are swapped', '[[\'zoomIn\',-1],[\'zoomOut\',1]]', '[[\'zoomIn\',1],[\'zoomOut\',-1]]', 'the + and - buttons'],
  ['The player body shows in first person', 'mesh.visible=seen>0;', 'mesh.visible=true;', 'PC: the mouse wheel'],
  ['The Belly does not fill up on screen', 'view.playerFill=Math.min(1,S.slots/cap())', 'view.playerFill=0', 'the player has a body'],
  ['The crosshair stays in the middle when zoomed out', '\'translate(\'+across.toFixed(1)', '\'translate(\'+(0).toFixed(1)', 'the crosshair sits'],
  ['Collecting needs the screen center when zoomed out', 'firstPerson()?collectAimed(DATA,G,look):collectInFront(DATA,G,look.yaw)', 'collectAimed(DATA,G,look)', 'the crosshair sits'],
  // The character creator, and what the figures show.
  ['Done does not store the new astronaut', 'closeCreator();save();', 'closeCreator();', 'creator: a new astronaut'],
  ['The creator opens every time', '...(who===\'astronaut\'?{made:1}:{})', '', 'creator: a new astronaut'],
  ['An old save file skips the creator', "$('shop').classList.remove('on');creatorIfNew()}}", '}}', 'creator: an old save file'],
  ['The game goes on while the creator is open', 'if(!making&&!', 'if(!', 'creator: the game waits'],
  ['Looks can be changed anywhere', "if(nearBase(DATA,G)){$('shop')", "if(true){$('shop')", 'creator: both can be restyled'],
  ['The preview keeps showing the old choices', 's.shown!==look', '!s.shown', 'creator: the preview'],
  ['Dragging does not turn the preview', 'studioTurn+=(e.clientX-studioDrag.x)*.012;', '', 'creator: the preview'],
  ['A new Scoop is not seen in the hands of the astronaut', "GEAR=['scoop','belly'", "GEAR=['belly'", 'buying a Scoop'],
  ['The best Scoop looks like the one before', 'scoopParts(scoop,', 'scoopParts(Math.min(scoop,3),', 'every tool and golem upgrade'],
  ['The bin of the golem always looks empty', 'loaded:S.golemPieces', 'loaded:0', 'the golem is drawn'],
  ['The roof of the base hides the player', 'boxes:roofs(p)', 'boxes:[]', 'under the SQUISH roof'],
  ['The zoom buttons are tiny', 'width:48px;height:48px', 'width:28px;height:28px', 'touch buttons'],
  ['The colors in the creator are tiny', '.swatch{width:44px;height:44px', '.swatch{width:24px;height:24px', 'touch buttons'],
  // Saving up for the next Scoop, and the pace.
  ['The Shop sells what leaves you stuck', ' || saveUpFor(data, game, id)) return null', ') return null', 'saving rule: the Shop never', 'src/logic/upgrades.js'],
  ['The Shop does not say what to save up for', "first?'Save up for '", "false?'Save up for '", 'saving rule: the Shop never'],
  ['The next unlock forgets the Belly it needs', '[...scoops, ...bellies].reduce', '[...scoops].reduce', 'saving rule: the next unlock', 'src/logic/saving-up.js'],
  ['Junk behind a wall counts as reachable', 'region < blocked ? types[type].value : 0', 'types[type].value', 'saving rule: junk behind', 'src/logic/saving-up.js'],
  ['A region does not pay for the next Scoop', '[400, 3400, 9000, 42000]', '[400, 3400, 90000, 420000]', 'each region pays', 'data/upgrades.json'],
  ['The first upgrade takes too long', '"can": { "tier": 0, "value": 1', '"can": { "tier": 0, "value": 0.2', 'pacing: the first upgrade', 'data/junk.json'],
  ['The planet is finished far too fast', '"speed": [130, 144, 158, 174, 191, 210]', '"speed": [260, 288, 316, 348, 382, 420]', 'pacing: by hand', 'data/upgrades.json'],
  // Saves from before Rusty got more junk.
  ['Old saves are not recognised', 'd.alive.length === count(data.oldrusty.junk.flat())', 'false', 'old Rusty: the junk', 'src/logic/old-rusty.js'],
  ['Partly clean regions turn up fully clean', 'Math.floor(pieces * from', 'Math.ceil(.5 + pieces * from', 'old Rusty: clean regions', 'src/logic/old-rusty.js'],
  ['Old top upgrades are no longer the top', 'Math.ceil(level * newTop / oldTop)', 'level', 'old Rusty: upgrades', 'src/logic/old-rusty.js'],
  ['A load that is too big stays', 'if (save.slots > capacity) save.slots = capacity;', '', 'old Rusty: upgrades', 'src/logic/old-rusty.js'],
  ['Old saves can be stuck without cubes', 'save.cubes += missing;', '', 'old Rusty: nobody', 'src/logic/old-rusty.js'],
  ['No copy of the old save is kept', "localStorage.setItem('junk-golem-old-rusty',JSON.stringify(d))", '0', 'a real junk-golem-v1 save'],
  // The round planet.
  ['The planet is too small', '"radius": 5586', '"radius": 4500', 'planet: walking all the way', 'data/rusty.json'],
  ['Walking bends off a straight line', 'turned = mix3(mix3(ahead, c, at, -s), cos, side, -sin)', 'turned = east', 'planet: walking straight', 'src/logic/planet.js'],
  ['The planet is flat to look around on', 'Math.atan2(side, up) / side', '1', 'planet: a frame stays', 'src/logic/planet.js'],
  ['Saved places are rough', 'SAVED_LENGTH = 10000', 'SAVED_LENGTH = 100', 'planet: a saved place', 'src/logic/planet.js'],
  ['The regions lie the wrong way around the planet', '(Math.atan2(y, x) / RADIANS + 360) % 360', '(-Math.atan2(y, x) / RADIANS + 360) % 360', 'regions: the five', 'src/logic/planet.js'],
  ['Scrap Canyon opens one Scoop early', '"Scrap Canyon", "needsScoop": 2', '"Scrap Canyon", "needsScoop": 1', 'regions: the five', 'data/rusty.json'],
  ['Rocks stand on junk', 'take(frameTowards(data, BASE_FRAME, pile).at, pile.radius + layout.gapAroundRocks);', '', 'layout: rocks stand', 'src/logic/layout.js'],
  ['Rocks stand across borders', 'if (![0, 1, 2, 3, 4, 5, 6, 7].every(', 'if (![].every(', 'layout: rocks stand', 'src/logic/layout.js'],
  ['Ridges stand outside the region they close', 'const inside = one > two ? -1 : 1', 'const inside = one > two ? 1 : -1', 'layout: every closed region', 'src/logic/layout.js'],
  ['The ship hides behind the planet', '"leastCloser": 0.1', '"leastCloser": 1', 'landmark: the ship', 'data/rusty.json'],
  ['The ship is not where it seems from close by', 'if (away <= realWithin) return { ...spot, away };', 'if (away <= realWithin) return { x: spot.x / 2, y: spot.y / 2, away };', 'landmark: the ship', 'src/logic/regions.js'],
  ['The ship is drawn where it really is', 'share<1?', 'false?', 'the crashed ship is on screen'],
  ['The ridge stays when its region opens', 'shows:ridgeStands', 'shows:()=>true', 'a closed region stops the player'],
  ['The name of a new region is not shown', "toast(REGIONS[e.region].name);regionMeter()", "regionMeter()", 'a closed region stops the player'],
  ['The map dot stays at the base', "s.left=50+50*one.x+'%'", "s.left='50%'", 'the meter and the map'],
  ['The meter does not fill up', "'linear-gradient(to right,#74c650 '+share", "'linear-gradient(to right,#74c650 '+0", 'the meter and the map'],
  ['Every region has the same ground color', 'mix(green/50,z)', 'mix(green/50,0)', 'a cleaned region turns'],
  ['The camera hangs still while the player goes around', 'here.matrix.copy(frameOnPlanet(p));', '', 'the camera stays upright'],
  // Saves from the flat map.
  ['Flat saves are not recognised', 'd.px !== undefined && d.pz === undefined', 'false', 'flat Rusty: every zone', 'src/logic/flat-rusty.js'],
  ['Moving to the planet loses the progress', '{ ...d, ...start }', '{ ...d, ...start, cubes: 0 }', 'flat Rusty: every zone', 'src/logic/flat-rusty.js'],
  ['No copy of the flat save is kept', "localStorage.setItem('junk-golem-flat-rusty',JSON.stringify(d))", '0', 'flat Rusty: files'],
  ['Flat save files are refused', '[1, 2, 3, 4, 5].includes', '[1, 2, 4, 5].includes', 'flat Rusty: files', 'src/logic/save-format.js'],
  ['Places off the planet are accepted', ' && Math.abs(Math.hypot(d.px, d.py, d.pz) - SAVED_LENGTH) < 2', '', 'save rule: only complete', 'src/logic/save-format.js'],
  // Rule files that reach outside.
  ['A rule reads the page', 'const { save } = game;', 'const { save } = game; document.title;', 'npm run test:purity', 'src/logic/windmills.js'],
  ['A rule stores something', 'const { save } = game;', "const { save } = game; localStorage.setItem('a', 1);", 'npm run test:purity', 'src/logic/windmills.js'],
  ['A rule starts a timer', 'const { save } = game;', 'const { save } = game; setTimeout(() => {}, 1);', 'npm run test:purity', 'src/logic/windmills.js'],
  ['A rule reads the clock', 'game.windmillCubes + dt', 'game.windmillCubes + Date.now()', 'npm run test:purity', 'src/logic/windmills.js'],
  ['A rule uses Math.random', 'Math.floor(made)', 'Math.floor(made + Math.random())', 'npm run test:purity', 'src/logic/windmills.js'],
  ['A rule hides Math.random', 'Math.floor(made)', "Math.floor(made + Math['random']())", 'npm run test:purity', 'src/logic/windmills.js'],
  ['A rule imports from outside src/logic/', "'./regions.js'", "'../regions.js'", 'npm run test:purity', 'src/logic/driving.js'],
  ['The purity check misses the page', "'document', ", '', 'the purity check catches the page', 'scripts/purity-check.js'],
  ['The purity check misses storage', "'localStorage', ", '', 'the purity check catches storage', 'scripts/purity-check.js'],
  ['The purity check misses timers', "'setTimeout', ", '', 'the purity check catches timers', 'scripts/purity-check.js'],
  ['The purity check misses the clock', "'Date', ", '', 'the purity check catches the clock', 'scripts/purity-check.js'],
  ['The purity check misses Math.random', "part.text === 'random'", 'false', 'the purity check catches Math.random', 'scripts/purity-check.js'],
  // The build.
  ['The build allows a rule file before one it needs', "|| SCRIPTS.indexOf(`logic/${from}`) > SCRIPTS.indexOf(file)", '', 'the build refuses', 'scripts/build-game.js'],
  ['The build allows two files to use the same name', '  checkNames(files);\n', '', 'the build refuses', 'scripts/build-game.js'],
  ['index.html was edited by hand', '<title>Junk Golem</title>', '<title>Junk Golem!</title>', 'the built index.html matches'],
  ['A data file was changed without rebuilding', '[400, 3400,', '[400, 3500,', 'the built index.html matches', 'data/upgrades.json'],
  ['A source file was changed without rebuilding', 'Math.floor(made)', 'Math.round(made)', 'the built index.html matches', 'src/logic/windmills.js'],
  ['The build forgets the copy in dist/', "['index.html', 'dist/index.html']", "['index.html']", 'npm run build writes', 'scripts/build.js'],
  ['The build forgets the icon and manifest', "fs.cpSync(path.join(ROOT, 'public'), path.join(ROOT, 'dist'), { recursive: true });", '', 'npm run build writes', 'scripts/build.js'],
  ['The home screen app keeps the browser bars', '"display": "fullscreen"', '"display": "browser"', 'home screen: the manifest', 'public/manifest.webmanifest'],
  ['iPhones open the home screen app inside Safari', '<meta name="apple-mobile-web-app-capable" content="yes">', '', 'home screen: the page tells', 'src/index.html'],
  ['The manifest asks for an icon that is not there', 'icons/icon-192.png', 'icons/icon-193.png', 'home screen: every icon', 'public/manifest.webmanifest'],
  ['The icon drawing was changed without saving new icons', "BODY = hex('#d9a93f')", "BODY = hex('#d9a93e')", 'home screen: the saved icons', 'scripts/make-icons.js'],
  ['Menu buttons sit under the iPhone home bar', 'calc(env(safe-area-inset-bottom) + 22px)', '22px', 'home screen: the HUD', 'src/style.css'],
  ['The build leaves the style in a separate file', '<style>\n{{style}}\n</style>', '<link href="style.css" rel="stylesheet">', 'the built game is one file', 'src/index.html'],
  // Typos in the data files.
  ['An upgrade costs less than the level before', '[40, 110, 260, 1400,', '[40, 110, 260, 140,', 'every upgrade has', 'data/upgrades.json'],
  ['A Belly size is missing', '27, 30]', '27]', 'Belly, Wheels, Squisher and the golem', 'data/upgrades.json'],
  ['A junk name is misspelled in a region', '"type": "bike"', '"type": "bkie"', 'regions use junk types', 'data/rusty.json'],
  ['A windmill has nowhere to stand', ', { "x": -210, "y": 0 }', '', 'there is a place', 'data/rusty.json'],
  // automation
  ['Building is open from the start', 'regionOpen(data, save, data.automation.unlockRegion)', 'true', 'building: it unlocks', 'src/logic/building.js'],
  ['The Shop says nothing when building opens', "unlocked()&&!could?'You can build machines now! Press Build':", '', 'Build and Production appear'],
  ['Building is free', 'pieces.reduce((cubes, { kind }) => cubes - data.automation.pieces[kind].cost, game.save.cubes)', 'game.save.cubes', 'building: it unlocks', 'src/logic/building.js'],
  ['Building works without enough cubes', "game.save.cubes < data.automation.pieces[kind].cost ? 'cubes' : null", 'null', 'building: it unlocks', 'src/logic/building.js'],
  ['Removing gives half back', 'refund = data.automation.pieces[kind].cost,', 'refund = data.automation.pieces[kind].cost / 2,', 'building: it unlocks', 'src/logic/building.js'],
  ['Two machines fit on one square', "if (bySquare.has(square)) return 'taken';", '', 'building: nothing on', 'src/logic/building.js'],
  ['Machines can stand in closed regions', "if (!regionOpen(data, game.save, regionAt(data, at))) return 'closed';", '', 'building: nothing on', 'src/logic/building.js'],
  ['Machines can stand inside rocks', "if (game.rocks.some(rock => near(rock.at, rock.r + room.aroundRocks))) return 'rock';", '', 'building: nothing on', 'src/logic/building.js'],
  ['Building works anywhere on the planet', "if (!near(BASE_FRAME.at, range.base) && !places.some(place => near(place, range.pieces))) return 'far';", '', 'building: nothing on', 'src/logic/building.js'],
  ['There is no limit to machines', 'built.length - belts + more > limits.machines', 'false', 'building: nothing on', 'src/logic/building.js'],
  ['Extractors work on single cans', "pileAround(data, game, at).length < data.automation.pieces.extractor.fewestJunk", 'false', 'building: an extractor needs', 'src/logic/building.js'],
  ['Compactors stand on top of junk', "(kind === 'compactor' || kind === 'windmill') && game", 'false && game', 'building: an extractor needs', 'src/logic/building.js'],
  ['Belts can run into each other', "problem ??= 'headOn'", 'problem ??= null', 'belts: what cannot work', 'src/logic/building.js'],
  ['Turning goes left', '(dir + 3) % 4', '(dir + 1) % 4', 'grid: turning', 'src/logic/build-grid.js'],
  ['The grid has a seam at the edges of the cube', 'const over = (way, k) => way ? way * (1 + 1e-7)', 'const over = (way, k) => way ? way * (1 - 1e-7)', 'grid: squares cover', 'src/logic/build-grid.js'],
  ['Extractors dig twice as fast', 'data.automation.pieces[kind].perMinute / 60', "data.automation.pieces[kind].perMinute / (kind === 'extractor' ? 30 : 60)", 'factory: junk goes', 'src/logic/factory.js'],
  ['Compactors pay twice', "earn(game, 'machines', cubes);", "earn(game, 'machines', 2 * cubes);", 'factory: junk goes', 'src/logic/factory.js'],
  ['Leftover time is lost, so slow phones make less', 't: Math.min(late, room[i]) *', 't: 0 *', 'factory: junk goes', 'src/logic/factory.js'],
  ['Extractors dig from the middle', 'farthest = Infinity;', 'farthest = -Infinity;', 'extractor: takes junk', 'src/logic/factory.js'],
  ['Extractors take what is too heavy', '(!liftable || canScoop(data, game.save, j.type))', 'true', 'extractor: takes junk', 'src/logic/factory.js'],
  ['One belt always goes first where two meet', '.sort((a, b) => line[b].wait - line[a].wait)', '', 'belts: never carry', 'src/logic/factory.js'],
  ['A belt that is full says nothing', "if (jammed) return { state: 'backedUp', why: next[i] === null ? 'noEnd' : 'fullAhead' };", '', 'jams: a belt', 'src/logic/factory.js'],
  ['A compactor without junk looks busy', "if (!one.has && (!feeders[i].length || one.wait >= notice.starved))", 'if (false)', 'status: every machine', 'src/logic/factory.js'],
  ['Too little power changes nothing', 'if (power.uses > power.makes)', 'if (false)', 'power: windmills make', 'src/logic/factory.js'],
  ['The power trips when it is exactly enough', 'if (power.uses > power.makes)', 'if (power.uses >= power.makes)', 'power: windmills make', 'src/logic/factory.js'],
  ['The switch works without enough power', 'game.save.tripped && uses <= makes ?', 'game.save.tripped ?', 'power: windmills make', 'src/logic/factory.js'],
  ['A tripped grid comes back by itself', '|| game.save.tripped) return { game, events };', ') return { game, events };', 'power: windmills make', 'src/logic/factory.js'],
  ['Windmills from the Shop give no power', 'makes: save.wind * shopWindmillMakes', 'makes: 0', 'power: windmills make', 'src/logic/factory-net.js'],
  ['The numbers per minute count from the start of the game', 'if (then && then.born === now.born) { from = then; since = mark.time; break; }', '', 'numbers: items per minute', 'src/logic/factory.js'],
  ['Extractors beside a belt are not counted', 'rate.in - (k ? rates[k - 1].out : 0)', '(k ? 0 : rate.in)', 'production: one line', 'src/logic/factory.js'],
  ['Every square of a belt gets its own line', "isBelt(next[i]) && belts(next[i]).length === 1", 'false', 'production: one line', 'src/logic/factory-net.js'],
  ['Removing a full belt loses its junk', "has ? earn(left, 'machines', squishPayout(data, game.save, data.junk.types[has].value)) : left", 'left', 'removing: junk', 'src/logic/building.js'],
  ['The player walks through machines', "if (kind === 'belt' || !isNear(frame.at, places[i], nearby)) return;", 'return;', 'the player walks around', 'src/logic/driving.js'],
  ['The player bumps into belts', "if (kind === 'belt' || !isNear(frame.at, places[i], nearby)) return;", 'if (!isNear(frame.at, places[i], nearby)) return;', 'the player walks around', 'src/logic/driving.js'],
  ['Junk on belts is lost when the game closes', 'newLine(save.built, save.carried, game.time)', 'newLine(save.built, [], game.time)', 'factory save: a running', 'src/logic/game.js'],
  ['A save with a broken factory is accepted', 'new Set(built.map(piece => piece?.square)).size === built.length', 'true', 'factory save: format 5', 'src/logic/save-format.js'],
  ['Starting over keeps the factory', 'cleared: game.cleared.map(() => 0), ...emptyFactory };', 'cleared: game.cleared.map(() => 0) };', 'factory save: a running', 'src/logic/game.js'],
  ['One windmill is too weak for one line', '"makes": 10', '"makes": 8', 'automation: one windmill', 'data/automation.json'],
  ['The mouse points at the wrong square', 'rayTo.set(x/width*2-1,', 'rayTo.set(x/width*2-.9,', 'with the mouse'],
  ['Letting go of the mouse builds nothing', 'else{pointAt(e);buildHere()}', 'else pointAt(e)', 'with the mouse'],
  ['A second finger still builds', 'b.press=b.point=b.square=null;return}', 'return}', 'with fingers'],
  ['The joystick builds instead of walking', '&&overStick(e))', '&&false)', 'with fingers'],
  ['The preview does not say what is wrong', 'text:problem?PROBLEMS[problem]:used', 'text:used', "the preview says why"],
  ['R does nothing', "if(key==='r')rotateBuild();", '', 'Rotate and R turn'],
  ['Esc leaves build mode at once', "if(key==='escape'){cancelBuild();return}", "if(key==='escape'){closeBuild();return}", 'right click, Esc'],
  ['The camera stays up after building', 'building=null;setZoom(zoom);', 'building=null;', 'right click, Esc'],
  ['A right click does not cancel', "if(far<6&&e.type!=='pointercancel')cancelBuild();", '', 'right click, Esc'],
  ['A drag with Remove takes away one piece', 'for(const s of gone)G=', 'for(const s of gone.slice(-1))G=', 'Remove gives all'],
  ['No warning when the power is out', "setClass('powerAlert','on',out);", '', 'too many machines'],
  ['The switch looks ready too early', "$('resetPower').disabled=short>0;", '', 'too many machines'],
  ['The Production screen leaves out belts', 'return [...machines, ...belts];', 'return machines;', 'the Production screen'],
  ['Esc closes build mode under the Production screen', 'if(building&&!menuOpen()){', 'if(building){', 'the Production screen'],
  ['Starting over stays in build mode', "keepBackup('starting over');closeBuild();", "keepBackup('starting over');", 'the factory is in the save'],

  // Cleaning: sweeping, crunching, patches, sounds and settings
  ['The sweep reaches behind the player', '<= half);', '<= 9);', 'sweep: pulls junk in front', 'src/logic/sweeping.js'],
  ['The sweep has no end', 'if (gap <= range) around', 'if (true) around', 'sweep: pulls junk in front', 'src/logic/sweeping.js'],
  ['The sweep lifts junk that is too big', ' || !canScoop(data, game.save, j.type)) return;', ') return;', 'sweep: pulls junk in front', 'src/logic/sweeping.js'],
  ['The sweep takes everything at once', 'wanted.slice(0, atOnce)', 'wanted', 'sweep: works with bare hands', 'src/logic/sweeping.js'],
  ['The sweep stays as weak as bare hands', 'levels[Math.min(save.scoop,', 'levels[Math.min(0,', 'sweep: works with bare hands', 'src/logic/sweeping.js'],
  ['The sweep pulls junk past the player', ', gap - reach + 1);', ', 999);', 'sweep: what is pulled', 'src/logic/sweeping.js'],
  ['The sweep also pulls what cannot be carried', 'found.filter(({ i }) => canCarry(data, game.save, game.junk[i].type))', 'found', 'sweep: with full cubes', 'src/logic/sweeping.js'],
  ['A walking phone player cannot steer the sweep', 'sweep.free && !standing ? game.player.a', 'false ? game.player.a', 'sweep: on a phone', 'src/logic/sweeping.js'],
  ['Swept junk stays moved in a new game', ', home: junk.home ?? junk.at }', ' }', 'sweep: junk that was pulled', 'src/logic/magnet.js'],
  ['Junk taken twice counts twice', '    if (!alive) continue;\n', '', 'many at once', 'src/logic/regions.js'],
  ['Patches are not counted down', 'regionLeft[region]--; patchLeft[patch]--;', 'regionLeft[region]--;', 'patches: clearing one', 'src/logic/regions.js'],
  ['The last patch of a region is announced too', ' && regionLeft[region] > 0) events.push({ type: \'patchCleared\'', ') events.push({ type: \'patchCleared\'', 'patches: clearing one', 'src/logic/regions.js'],
  ['A full Belly is never crunched', 'if (save.slots >= bellyCapacity(data, save) && canCrunch(data, save)) save = crunch(save);', '', 'crunch: a full Belly', 'src/logic/belly.js'],
  ['Crunching loses the value', 'crunched: [...save.crunched, save.cargo] }', 'crunched: [...save.crunched, 1] }', 'crunch: a full Belly', 'src/logic/belly.js'],
  ['There is no limit to the cubes carried', ' && save.crunched.length < data.cleaning.pack.cubes', '', 'crunch: the player carries', 'src/logic/belly.js'],
  ['The pad does not pay for cubes', 'squishPayout(data, save, carriedValue(save))', 'squishPayout(data, save, save.cargo)', 'crunch: SQUISH pays', 'src/logic/squish.js'],
  ['Cubes stay on the back after selling', 'slots: 0, crunched: [] } }', 'slots: 0 } }', 'crunch: SQUISH pays', 'src/logic/squish.js'],
  ['Saves from before the cubes are refused', 'if (d.version === 6) d =', 'if (false) d =', 'crunch: cubes are saved', 'src/logic/save-format.js'],
  ['Saves with broken cubes are accepted', ' && validCrunched(d)\n', '\n', 'crunch: cubes are saved', 'src/logic/save-format.js'],
  ['Cubes are forgotten when loading', 'crunched: validCrunched(save) ? save.crunched : []', 'crunched: []', 'crunch: cubes are saved', 'src/logic/save-format.js'],
  ['A pile gets far more patches than others', 'each = pile.length / shares[k]', 'each = 1 / shares[k]', 'patches: every piece', 'src/logic/patches.js'],
  ['Patches are scattered over the whole pile', 'junk[a].at[axis] - junk[b].at[axis] || a - b', 'a - b', 'patches: every piece', 'src/logic/patches.js'],
  ['Loaded games forget which patches are clear', 'cleared, patchLeft: countPatches(game.patches, junk), region: -1', 'cleared, region: -1', 'patches: which are clear', 'src/logic/game.js'],
  ['Clear patches glow', 'game.patchLeft[p] > 0 && game.patchLeft[p] <=', 'game.patchLeft[p] <', 'patches: only the last', 'src/logic/patches.js'],
  ['The pickup sound never starts low again', '? chain.count + 1 : 0', '? chain.count + 1 : chain.count + 1', 'pickup sounds', 'src/logic/chain.js'],
  ['Every pickup sounds the same', 'Math.min(count, pitchSteps.length - 1)', '0', 'pickup sounds', 'src/logic/chain.js'],
  ['Reduced motion still shakes', 'calm ? 0 : shake', 'shake', 'settings: sliders are kept', 'src/logic/settings.js'],
  ['Broken settings are used', 'n >= 0 && n <= 1', 'true', 'settings: sliders are kept', 'src/logic/settings.js'],
  ['Space does nothing', 'if(!e.repeat)holdCollect(true)', '', 'PC: holding Space'],
  ['The sweep goes on behind a menu', 'collectHeld&&!menuOpen()&&!building?', 'collectHeld?', 'phone: holding Sweep'],
  ['Clear patches stay brown', 'placeBlot(i,done?1:', 'placeBlot(i,done?0:', 'clearing a patch shows'],
  ['Loading celebrates old patches again', 'if(clear&&!fresh)', 'if(clear)', 'clearing a patch shows'],
  ['The air never clears up', 'cleanShown===null?goal:', 'cleanShown===null?0:0*', 'a clean region has'],
  ['Cubes don\'t show on the back', 'setScalar(i<cubes?1:.001)', 'setScalar(.001)', 'a full pack is crunched'],
  ['Settings are not kept', 'localStorage.setItem(\'junk-golem-feel\'', '(()=>{})(\'junk-golem-feel\'', 'settings: the sliders'],
  ['Sound starts before the first tap', 'addEventListener(type,wakeSound,true);', 'addEventListener(type,wakeSound,true);wakeSound();', 'sound starts'],
];

function listFiles(p) {
  if (!fs.statSync(p).isDirectory()) return [p];
  return fs.readdirSync(p).sort().flatMap(name => listFiles(path.join(p, name)));
}
function fingerprint() {
  const hash = createHash('sha256');
  for (const f of COPIED.flatMap(name => listFiles(path.join(ROOT, name)))) {
    hash.update(f).update(fs.readFileSync(f));
  }
  return hash.digest('hex');
}

/** Run some test files on a temporary copy, with one file changed if given; returns the names of passed and failed tests. */
async function testCopy(tests, changedFile, changedText) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'junk-golem-break-'));
  try {
    for (const name of COPIED) fs.cpSync(path.join(ROOT, name), path.join(dir, name), { recursive: true });
    if (changedFile) fs.writeFileSync(path.join(dir, changedFile), changedText);
    const child = spawn(process.execPath, ['--test', '--test-concurrency=1', '--test-reporter=tap', ...tests], { cwd: dir });
    let out = '';
    child.stdout.on('data', d => { out += d; });
    child.stderr.on('data', d => { out += d; });
    const code = await new Promise((done, fail) => child.on('close', done).on('error', fail));
    const names = word => [...out.matchAll(new RegExp(`^${word} \\d+ - (.*)$`, 'gm'))].map(m => m[1]);
    return { code, out, passed: names('ok'), failed: names('not ok') };
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
}

const before = fingerprint();

// Without any bug, everything must pass. This also learns which file holds each test.
const files = fs.readdirSync(path.join(ROOT, 'test')).filter(f => f.endsWith('.test.js')).map(f => `test/${f}`);
const clean = await Promise.all(files.map(async file => ({ file, ...await testCopy([file]) })));
for (const { code, passed, out } of clean) {
  if (code === 0 && passed.length) continue;
  console.error('The tests must pass before bugs can be planted. Run npm test first.\n' + out);
  process.exit(1);
}
const total = clean.reduce((sum, c) => sum + c.passed.length, 0);
console.log(`Unbroken copy: all ${total} tests pass. Planting ${BUGS.length} bugs, one at a time.\n`);

async function check([, find, replace, expected, target = 'index.html']) {
  const text = fs.readFileSync(path.join(ROOT, target), 'utf8');
  const count = text.split(find).length - 1;
  if (count !== 1) return `COULD NOT PLANT: code found ${count} times in ${target}, expected 1. Update this bug: ${find}`;
  const home = clean.find(c => c.passed.some(name => name.startsWith(expected)));
  if (!home) return `NO SUCH TEST: "${expected}..."`;
  const { passed, failed } = await testCopy([home.file], target, text.replace(find, () => replace));
  if (!passed.length) return `INVALID: every test in ${home.file} failed, so this bug breaks the whole game and proves nothing`;
  const hit = failed.find(name => name.startsWith(expected));
  if (hit) return null;
  return `MISSED: the test "${expected}..." did not fail` + (failed.length ? ` (failed instead: ${failed.join('; ')})` : '');
}

// Each bug has its own copy, so several can be checked at the same time.
const results = Array(BUGS.length);
let next = 0;
const workers = Math.max(1, Math.min(8, os.availableParallelism()));
await Promise.all(Array.from({ length: workers }, async () => {
  while (next < BUGS.length) {
    const i = next++;
    results[i] = await check(BUGS[i]);
  }
}));

let problems = 0;
BUGS.forEach(([name, , , expected], i) => {
  if (results[i]) problems++;
  console.log(results[i] ? `✖ ${name}\n    ${results[i]}` : `✔ caught: ${name}  [${expected}]`);
});

const unchanged = fingerprint() === before;
console.log(`\n${BUGS.length - problems} of ${BUGS.length} bugs caught.`);
console.log(unchanged ? 'Working files unchanged.' : '✖ WORKING FILES CHANGED during the check!');
process.exit(problems || !unchanged ? 1 : 0);
