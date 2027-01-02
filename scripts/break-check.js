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
  ['Buying does not take cubes', 'cubes: save.cubes - upgradeCost(data, save, id), ', '', 'scoop: every level'],
  ['Shop sells without enough cubes', 'cost !== null && save.cubes >= cost', 'cost !== null', 'wheels: one cube short'],
  ['Shop button is off when you have exactly enough', 'cost !== null && save.cubes >= cost', 'cost !== null && save.cubes > cost', 'belly: every level'],
  ['Shop sells past the top level', 'cost !== null && save.cubes >= cost', 'save.cubes >= cost', 'belly: stops'],
  ['Cars need only Scoop level 2', '"car":{"tier":3', '"car":{"tier":2', 'car: needs'],
  ['A region is clean with one piece left', '&& regionLeft[region] === 0);', '&& regionLeft[region] <= 1);', 'a region is announced'],
  ['Rusty is finished after one clean region', 'cleared.every(Boolean)', 'cleared.some(Boolean)', 'a region is announced'],
  ['Old saves are looked up under a new name', "localStorage.getItem('junk-golem-v1')", "localStorage.getItem('junk-golem-v2')", 'a real junk-golem-v1 save'],
  ['Saves are written under a new name', "localStorage.setItem('junk-golem-v1'", "localStorage.setItem('junk-golem-v2'", 'the game saves by itself'],
  ['Junk is laid out differently', '"seed":7', '"seed":8', 'the junk list matches'],
  ['An unreadable save crashes the game', 'catch(e){d=null}', 'catch(e){throw e}', 'an unreadable save'],
  ['Claude snapshot is ignored', 'let d=data&&data.state;', 'let d=null;', "Claude's snapshot"],
  ['The game never saves by itself', 'if(saveAcc>FEEL.autosaveSeconds)', 'if(false)', 'the game saves by itself'],
  ['Start over needs only one tap', 'if(!resetArm){', 'if(false){', 'Start over needs'],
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
  ['Short junk lists are accepted', ' && d.alive.length === junkCount', '', 'bad import (a junk list that is too short)'],
  ['Odd junk lists are accepted', '=== junkCount && /^[01]+$/.test(d.alive)', '=== junkCount', 'bad import (a junk list with odd'],
  ['Saves from newer versions are not recognised', 'd.version > SAVE_VERSION', 'false', 'bad import (a save from a newer game)'],
  ['Any JSON counts as a save', "!d || d.game !== 'junk-golem'", '!d', 'bad import (other JSON)'],
  ['Extra fields are kept', 'Object.keys(fresh).map(k => [k, whole[k]])', 'Object.keys(whole).map(k => [k, whole[k]])', 'save rule: exported text', 'src/logic/save-format.js'],
  ['Huge files are read', 'f.size>100000', 'false', 'a file that is huge'],
  ['Loaded save is not stored at once', 'applySave(d);save();renderBackup();', 'applySave(d);renderBackup();', 'Copy as text copies'],
  ['Copy fallback does not show the text', "t.value=text;t.focus()", 't.focus()', 'if copying is blocked'],
  ['Typing in the save box drives the player', "if(e.target.tagName==='TEXTAREA')return;", '', 'typing in the save box'],
  // The shop, regions and limits must follow the data files.
  ['A piece of junk is missing from a region', '"type":"box","count":640', '"type":"box","count":639', 'Rusty starts with'],
  ['A region has the wrong kind of junk', '"type":"bike","count":250', '"type":"tire","count":250', 'Rusty starts with'],
  // The page around the rules.
  ['The touch joystick is ignored', 'joy?joy.move:moveFromKeys(keys)', 'moveFromKeys(keys)', 'view from above: dragging drives'],
  ['A frame skips the windmills', 'runGolem, runWindmills, runFactory', 'runGolem, runFactory', 'Windmills make'],
  ['The golem never moves', 'runGolem, runWindmills, runFactory', 'runWindmills, runFactory', 'The golem collects what'],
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
  ['The player drives through junk it cannot carry', 'if (!can && d < touching)', 'if (false)', 'rule: junk that is too big', 'src/logic/collecting.js'],
  ['A full Belly makes light junk a wall, so the player can be trapped', 'if (!can && d < touching)', 'if (d < touching)', 'rule: junk that is too big', 'src/logic/collecting.js'],
  ['The wrong reason is given for leaving junk', "can ? { type: 'bellyFull' }", "!can ? { type: 'bellyFull' }", 'rule: junk that is too big', 'src/logic/collecting.js'],
  ['Collecting changes the old state', 'const junk = game.junk.slice(), regionLeft', 'const junk = game.junk, regionLeft', 'rule: collecting picks up', 'src/logic/regions.js'],
  ['The magnet pushes junk away', '1 - step / d', '1 + step / d', 'rule: the Magnet Arm', 'src/logic/magnet.js'],
  ['The Magnet Arm does not extend the reach', 'data.upgrades.magnet.extraReach', '0', 'rule: the Magnet Arm', 'src/logic/magnet.js'],
  ['Finishing the planet is announced again', '.every(Boolean) && !game.save.done', '.every(Boolean)', 'rule: taking junk', 'src/logic/regions.js'],
  // The golem.
  ['The golem goes to the farthest junk', 'rank === bestRank && nearness > nearest)', 'rank === bestRank && nearness < nearest)', 'rule: the golem goes to the nearest', 'src/logic/companion.js'],
  ['The golem fetches junk from closed regions', ' || !regionOpen(data, game.save, j.region)', '', 'rule: the golem goes to the nearest', 'src/logic/companion.js'],
  ['The golem snatches junk away from under the player', ' || isNear(j.at, player.at, nearnessOf(data, leaveForPlayer))', '', 'rule: the golem goes to the nearest', 'src/logic/companion.js'],
  ['The golem works on however far the player is', ' && isNear(j.at, player.at, nearnessOf(data, leash + extra))', '', 'rule: the golem goes on with its pile', 'src/logic/companion.js'],
  ['The golem walks straight into rocks', 'steerAround(data, game, c, straight, d)', '{ angle: straight, around: null, side: c.side }', 'rule: the golem walks around rocks', 'src/logic/companion.js'],
  ['The golem stays stuck for good', 'if (c.slow > stuckSeconds)', 'if (false)', 'rule: a golem that still gets stuck', 'src/logic/companion.js'],
  // Looks, species, and saves from when there were helper bots.
  ['Every species is open from the start', ' || speciesOpen(data, save, id))', ' || true)', 'looks: a species', 'src/logic/looks.js'],
  ['A look with a choice that does not exist is kept', '? look[part] : start]', '? look[part] : look?.[part] ?? start]', 'looks: a look with', 'src/logic/looks.js'],
  ['Old saves never see the character creator', 'made: 0, look: startLook', 'made: 1, look: startLook', 'old helpers: a real save', 'src/logic/old-helpers.js'],
  ['Looks that do not exist are accepted', "validLook(data, d, 'astronaut', d.look)", 'true', 'bad import (a look'],
  ['Windmills lose part cubes', 'windmillCubes: made - cubes', 'windmillCubes: 0', 'rule: windmills pay', 'src/logic/windmills.js'],
  ['Buying gives two levels', 'upgradeLevel(save, id) + 1', 'upgradeLevel(save, id) + 2', 'rule: buying takes', 'src/logic/upgrades.js'],
  ['Time stands still', 'time: game.time + dt', 'time: game.time', 'rule: one frame', 'src/logic/game.js'],
  ['Starting over forgets the looks', "look: fixLook(data, fresh, 'astronaut', look)", 'look: fresh.look', 'rule: starting over', 'src/logic/game.js'],
  ['Every seed gives the same numbers', 's = s + 0x6D2B79F5 | 0;', 's = 5;', 'rule: seeded randomness', 'src/logic/random.js'],
  ['Junk can overlap', '(j.r + radius) * layout.closeness', '1', 'rule: the layout', 'src/logic/layout.js'],
  ['Driving around counts as progress', "'px', 'py', 'pz', 'seen'", "'seen'", 'save rule: a new game', 'src/logic/save-format.js'],
  // The first-person rules.
  ['Looking up goes too far', 'Math.min(most, look.pitch + up)', 'look.pitch + up', 'rule: looking turns', 'src/logic/looking.js'],
  ['Forward ignores where the player looks', 'const cos = Math.cos(yaw), sin = Math.sin(yaw);', 'const cos = 1, sin = 0;', 'rule: forward goes', 'src/logic/looking.js'],
  ['Left and right are swapped', '-move.y * sin + move.x * cos', '-move.y * sin - move.x * cos', 'rule: forward goes', 'src/logic/looking.js'],
  ['The base can be used from twice as far', '< data.view3d.interactRadius', '< 2 * data.view3d.interactRadius', 'rule: the base can be used', 'src/logic/looking.js'],
  ['Aiming reaches too far', 'if (Math.hypot(dx, dy) > j.r + aimReach) return;', '', 'rule: the crosshair finds', 'src/logic/aiming.js'],
  ['Aiming collects junk behind the player', 'if (ahead + half <= 0) return;', '', 'rule: collecting by aiming', 'src/logic/aiming.js'],
  ['Aiming ignores up and down', ', Math.max(0, Math.min(a, b) - junkHeight[j.type], -Math.max(a, b))', '', 'rule: the crosshair finds', 'src/logic/aiming.js'],
  ['Aiming forgives nothing', 'bestMiss = aimForgiveness', 'bestMiss = 0.001', 'rule: aiming forgives', 'src/logic/aiming.js'],
  ['The farther of two pieces is collected', 'ahead < bestAhead', 'ahead > bestAhead', 'rule: aiming forgives', 'src/logic/aiming.js'],
  ['Aiming ignores the Scoop level', "!canScoop(data, save, type) ? 'scoopTooSmall' : ", '', 'rule: collecting by aiming', 'src/logic/aiming.js'],
  ['A junk type has no height', ', "chunk": 120', '', 'every junk type has a height', 'data/view3d.json'],
  // The 3D view and its controls.
  ['?2d does nothing', '/[?&]2d\\b/.test(location.search)', 'false', 'the game opens in 3D'],
  ['No 3D graphics stops the game', "catch(e){view3d=false;toast(", "catch(e){throw e;toast(", 'without 3D graphics'],
  ['Collected junk stays on screen', 'if(j!==view.shownJunk[i])placeJunk(j,i)', '', 'PC: left click'],
  ['Keys ignore the view', 'moveWhereLooking(screenMove(),look.yaw)', 'screenMove()', 'PC: W A S D'],
  ['The mouse looks without being captured', 'if(!captured)return;', '', 'PC: a click captures'],
  ['Keys stay stuck after Esc', 'else letGo();', '', 'PC: a click captures'],
  ['Clicking does not collect', 'if(captured||dragToLook())holdCollect(true);', '', 'PC: left click'],
  ['E opens the Shop anywhere', 'if (nearBase(data, game)) add(', 'if (true) add(', 'PC: E opens'],
  ['The mouse stays captured in the Shop', '  freeMouseForMenus();\n', '', 'PC: E opens'],
  ['The player walks while the Shop is open', 'menuOpen()?{x:0,y:0}:', '', 'PC: E opens'],
  ['The touch stick does nothing in 3D', 'stick?stick.move:moveFromKeys(keys)', 'moveFromKeys(keys)', 'phone: the left side'],
  ['Dragging on the right does not look', 'VIEW.mouseRadiansPerPixel*1.6:VIEW.touchRadiansPerPixel', '0:0', 'phone: the left side'],
  ['A short tap on Sweep is missed', 'collectHeld=on;if(on)collectTap=true;', 'collectHeld=on;', 'phone: tapping Sweep'],
  ['Holding Sweep collects once', 'collectHeld&&!menuOpen()&&!building?heldFor+dt:0', '0', 'phone: tapping Sweep'],
  ['The home arrow does not turn', "'rotate('+turn.toFixed(3)", "'rotate('+0", 'the home arrow'],
  ['Clean regions stay brown in 3D', 'c.setStyle(mix(green/50,z))', 'c.setStyle(mix(0,z))', 'a cleaned region turns'],
  ['The Collect button is tiny', 'width:92px;height:92px', 'width:30px;height:30px', 'touch buttons'],
  // The camera that turns by itself, and the way home.
  ['Pulling straight back spins the camera', 'still = y > 0 ? backDegrees : straightDegrees', 'still = 0', 'follow rule: a wobbly thumb', 'src/logic/camera-follow.js'],
  ['Tiny pushes of the stick turn the camera', 'if (size <= deadZone) return 0;', '', 'follow rule: a wobbly thumb', 'src/logic/camera-follow.js'],
  ['Diagonals turn as fast as sideways', 'Math.sin(share * Math.PI / 2) ** sideCurve', 'Math.sign(share)', 'follow rule: straight ahead', 'src/logic/camera-follow.js'],
  ['The camera turns the wrong way', 'return Math.sign(x) * Math.sin', 'return -Math.sign(x) * Math.sin', 'follow rule: straight ahead', 'src/logic/camera-follow.js'],
  ['There is no limit to how fast it turns', 'Math.min(n.mostDegrees, fastest * speed * (calm ? n.calmShare : 1))', '(fastest * speed * (calm ? n.calmShare : 1))', 'follow rule: it starts gently', 'src/logic/camera-follow.js'],
  ['Reduced motion turns just as fast', '(calm ? n.calmShare : 1)', '1', 'follow rule: the slider', 'src/logic/camera-follow.js'],
  ['The camera keeps drifting after letting go', 'if (!goal && Math.abs(rate) < 0.5 * RADIANS) rate = 0;', '', 'follow rule: letting go', 'src/logic/camera-follow.js'],
  ['It starts to turn with a jerk', 'let rate = goal + (follow.rate - goal) * left;', 'let rate = goal;', 'follow rule: holding any way', 'src/logic/camera-follow.js'],
  ['It fights the hand that turns it', 'wait: resumeSeconds, hand', 'wait: 0, hand', 'follow rule: moving the camera', 'src/logic/camera-follow.js'],
  ['It comes back at once after the wait', 'Math.min(most, follow.strength + dt / base.easeInSeconds)', 'most', 'follow rule: moving the camera', 'src/logic/camera-follow.js'],
  ['Tiny bumps stop it', 'Math.hypot(hand.x, hand.y) < (mouse ? bump.mouse : bump.touch)', 'false', 'follow rule: a resting finger', 'src/logic/camera-follow.js'],
  ['It turns while sweeping', 'sweep ? base.sweep[sweep] : 1', '1', 'follow rule: while sweeping', 'src/logic/camera-follow.js'],
  ['The rover turns the camera like on foot', '{ ...base, ...data.vehicles.camera.follow }', 'base', 'follow rule: a vehicle', 'src/logic/camera-follow.js'],
  ['The swing home stops half way', 'if (calm || age >= base.homeSeconds) return { yaw: yaw + home', 'if (calm || age >= base.homeSeconds) return { yaw: yaw', 'home rule: the swing', 'src/logic/camera-follow.js'],
  ['Dragging does not stop the swing', 'wait: resumeSeconds, hand, swing: null', 'wait: resumeSeconds, hand, swing: follow.swing', 'home rule: dragging', 'src/logic/camera-follow.js'],
  ['It follows in first person too', '&&free&&!firstPerson()', '&&free', 'in the game: it is off'],
  ['It follows in build mode too', 'free=!menuOpen()&&!building;', 'free=!menuOpen();', 'in the game: it is off'],
  ['The switch in the settings does nothing', 'on:feel.follow&&', 'on:', 'in the game: it is off'],
  ['H does nothing', "if(key==='h')swingHome();", '', 'in the game: the Home arrow'],
  ['Tapping the Home arrow does nothing', ",['home',swingHome]", '', 'in the game: the Home arrow'],
  ['H swings the camera behind a menu', 'camFollow.swing!==null&&free?', 'camFollow.swing!==null?', 'in the game: dragging stops'],
  ['The way home ignores the rover', 'save.driving ? topSpeed(data, save, save.driving) : bootSpeed(data, save)', 'bootSpeed(data, save)', 'rule: the way home', 'src/logic/looking.js'],
  ['The Home arrow stays on the pad', 'return pad.away > pad.radius ?', 'return true ?', 'rule: the arrow points home', 'src/logic/looking.js'],
  ['A follow speed that makes no sense is kept', "speed >= least && speed <= most ? speed", 'true ? speed', 'settings: sliders', 'src/logic/settings.js'],

  // The third-person camera, zoom and player.
  ['Zooming all the way in stops short of first person', 'return zoom > 0 ? Math.min', 'return zoom >= 0 ? Math.min', 'camera rule: zoom 0', 'src/logic/camera.js'],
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
  ['The roof of the base hides the player', 'boxes:roofs(p)', 'boxes:[]', 'under the SQUISH roof'],
  ['The zoom buttons are tiny', 'width:48px;height:48px', 'width:28px;height:28px', 'touch buttons'],
  ['The colors in the creator are tiny', '.swatch{width:44px;height:44px', '.swatch{width:24px;height:24px', 'touch buttons'],
  // Saving up for the next Scoop, and the pace.
  ['The Shop sells what leaves you stuck', ' || saveUpFor(data, game, id)) return null', ') return null', 'saving rule: the Shop never', 'src/logic/upgrades.js'],
  ['The Shop does not say what to save up for', "first?'Save up for '", "false?'Save up for '", 'saving rule: the Shop never'],
  // Saves from before Rusty got more junk.
  ['Old saves are not recognised', 'd.alive.length === count(data.oldrusty.junk.flat())', 'false', 'old Rusty: the junk', 'src/logic/old-rusty.js'],
  ['Partly clean regions turn up fully clean', 'Math.floor(pieces * from', 'Math.ceil(.5 + pieces * from', 'old Rusty: clean regions', 'src/logic/old-rusty.js'],
  ['Old top upgrades are no longer the top', 'Math.ceil(level * newTop / oldTop)', 'level', 'old Rusty: upgrades', 'src/logic/old-rusty.js'],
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
  ['The map dot stays at the base', "s.left=50+50*one.x+'%';s.top=50+50*one.y+'%';s.transform", "s.left='50%';s.top=50+50*one.y+'%';s.transform", 'the meter and the map'],
  ['The meter does not fill up', "'linear-gradient(to right,#74c650 '+share", "'linear-gradient(to right,#74c650 '+0", 'the meter and the map'],
  ['Every region has the same ground color', 'mix(green/50,z)', 'mix(green/50,0)', 'a cleaned region turns'],
  ['The camera hangs still while the player goes around', 'here.matrix.copy(frameOnPlanet(p));', '', 'the camera stays upright'],
  // Saves from the flat map.
  ['Flat saves are not recognised', 'd.px !== undefined && d.pz === undefined', 'false', 'flat Rusty: every zone', 'src/logic/flat-rusty.js'],
  ['Moving to the planet loses the progress', '{ ...d, ...start }', '{ ...d, ...start, cubes: 0 }', 'flat Rusty: files, backups', 'src/logic/flat-rusty.js'],
  ['No copy of the flat save is kept', "localStorage.setItem('junk-golem-flat-rusty',JSON.stringify(d))", '0', 'flat Rusty: files'],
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
  ['A junk name is misspelled in a region', '"type": "bike"', '"type": "bkie"', 'every region needs', 'data/rusty.json'],
  ['A windmill has nowhere to stand', ', { "x": -210, "y": 0 }', '', 'there is a place', 'data/rusty.json'],
  // automation
  ['Building is open from the start', 'regionOpen(data, save, data.automation.unlockRegion)', 'true', 'building: it unlocks', 'src/logic/building.js'],
  ['Two machines fit on one square', "if (bySquare.has(square)) return 'taken';", '', 'building: nothing on', 'src/logic/building.js'],
  ['Machines can stand in closed regions', "if (!regionOpen(data, game.save, regionAt(data, at))) return 'closed';", '', 'building: nothing on', 'src/logic/building.js'],
  ['Machines can stand inside rocks', "if (game.rocks.some(rock => near(rock.at, rock.r + room.aroundRocks))) return 'rock';", '', 'building: nothing on', 'src/logic/building.js'],
  ['Building works anywhere on the planet', "if (!near(BASE_FRAME.at, range.base) && !places.some(place => near(place, range.pieces))) return 'far';", '', 'building: nothing on', 'src/logic/building.js'],
  ['There is no limit to machines', 'built.length - belts + more > limits.machines', 'false', 'building: nothing on', 'src/logic/building.js'],
  ['Extractors work on single cans', "pileAround(data, game, at).length < data.automation.pieces.extractor.fewestJunk", 'false', 'building: an extractor needs', 'src/logic/building.js'],
  ['Belts can run into each other', "problem ??= 'headOn'", 'problem ??= null', 'belts: what cannot work', 'src/logic/building.js'],
  ['Turning goes left', '(dir + 3) % 4', '(dir + 1) % 4', 'grid: turning', 'src/logic/build-grid.js'],
  ['The grid has a seam at the edges of the cube', 'const over = (way, k) => way ? way * (1 + 1e-7)', 'const over = (way, k) => way ? way * (1 - 1e-7)', 'grid: squares cover', 'src/logic/build-grid.js'],
  ['Extractors dig twice as fast', 'data.automation.pieces[kind].perMinute / 60', "data.automation.pieces[kind].perMinute / (kind === 'extractor' ? 30 : 60)", 'factory: junk goes', 'src/logic/factory.js'],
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
  ['The player walks through machines', "if (kind === 'belt' || !isNear(frame.at, places[i], nearby)) return;", 'return;', 'the player walks around', 'src/logic/driving.js'],
  ['The player bumps into belts', "if (kind === 'belt' || !isNear(frame.at, places[i], nearby)) return;", 'if (!isNear(frame.at, places[i], nearby)) return;', 'the player walks around', 'src/logic/driving.js'],
  ['A save with a broken factory is accepted', 'new Set(built.map(piece => piece?.square)).size === built.length', 'true', 'factory save: format 5', 'src/logic/save-format.js'],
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
  ['The sweep pulls junk past the player', ', gap - reach + 1);', ', 999);', 'sweep: what is pulled', 'src/logic/sweeping.js'],
  ['A walking phone player cannot steer the sweep', 'sweep.free && (!standing || game.save.driving) ? game.player.a', 'false ? game.player.a', 'sweep: on a phone', 'src/logic/sweeping.js'],
  ['A pile gets far more patches than others', 'each = pile.length / shares[k]', 'each = 1 / shares[k]', 'patches: every piece', 'src/logic/patches.js'],
  ['Patches are scattered over the whole pile', 'junk[a].at[axis] - junk[b].at[axis] || a - b', 'a - b', 'patches: every piece', 'src/logic/patches.js'],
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
  // The long ladders, what things are worth, and the numbers on the screen.
  ['Tool power level 2 costs ten times as much', 'costs.push(neat(cost, 2));', 'costs.push(neat(i === 1 ? 10 * cost : cost, 2));', 'scoop: every level'],
  ['The last Backpack level cannot be bought', 'upgradeLevel(save, id) >= topLevel(data, id) ?', "upgradeLevel(save, id) >= topLevel(data, id) - (id === 'belly' ? 1 : 0) ?", 'belly: every level'],
  ['Shop charges the price of the first level every time', 'upgradeCosts(data, id)[upgradeLevel(save, id)]', 'upgradeCosts(data, id)[0]', 'scoop: every level'],
  ['The big jump every 10 levels is gone', '(i + 1) % every ? most : big', 'true ? most : big', 'the Backpack shows', 'src/logic/ladder.js'],
  ['Boots multiply, so walking runs out of control', '"start": 130, "each": 10', '"start": 130', 'the ladders are', 'data/upgrades.json'],
  ['There are far too few levels', '"levels": 40, "start": 50', '"levels": 4, "start": 50', 'the ladders are', 'data/upgrades.json'],
  ['An upgrade gets cheaper again', '"first": 60, "grows": [9]', '"first": 60, "grows": [0.9]', 'every upgrade has', 'data/upgrades.json'],
  ['The last tool power level costs more than anyone can have', '2.44, 2.12, 3.94]', '2.44, 2.12, 4.6]', 'numbers: every cost', 'data/upgrades.json'],
  ['Cubes can go past the most the game can count', 'Math.min(most, game.save.cubes + cubes)', 'game.save.cubes + cubes', 'numbers: every cost', 'src/logic/earning.js'],
  ['A tool picks up what is too big for it', 'data.junk.types[type].tier <= toolTier(data, save)', 'true', 'car: needs', 'index.html'],
  ['A tool is one step too weak', 'data.junk.types[type].tier <= toolTier(data, save)', 'data.junk.types[type].tier < toolTier(data, save)', 'can: needs'],
  ['A new tool comes one level late', 'Math.floor(level / data.tools.levelsEach)', 'Math.floor(Math.max(0, level - 1) / data.tools.levelsEach)', 'box: needs'],
  ['A region opens with the wrong tool', '"needsScoop": 20', '"needsScoop": 10', 'regions: the five', 'data/rusty.json'],
  ['Junk in Scrap Canyon is worth less than in Tire Swamp', '"needsScoop": 20, "worth": 4', '"needsScoop": 20, "worth": 1', 'region worth:', 'data/rusty.json'],
  ['What a region is worth is ignored', 'units * data.rusty.regions[region].worth }', 'units }', 'region worth:', 'src/logic/belly.js'],
  ['The sell value is ignored', 'worth * sellValue(data, save) / data', 'worth / data', 'SQUISH pays'],
  ['Parts of cubes are lost', 'Math.round((exact - cubes) * 100)', '0', 'SQUISH pays'],
  ['SQUISH does not empty the Backpack', 'save: { ...game.save, cargo: 0, slots: 0 } }', 'save: { ...game.save, cargo: 0 } }', 'rule: SQUISH empties', 'src/logic/squish.js'],
  ['SQUISH pad reaches twice as far', 'pad.away >= pad.radius', 'pad.away >= 2 * pad.radius', 'SQUISH works only'],
  ['SQUISH takes the cubes you had', 'game.save.cubes + cubes)', 'cubes)', 'rule: SQUISH empties', 'src/logic/earning.js'],
  ['Selling to the machines counts as sold by hand', "sell(data, game, 'machines', one.worth)", "sell(data, game, 'hand', one.worth)", 'factory: junk goes', 'src/logic/factory.js'],
  ['Percent shows 100% with junk left', 'share < 1 ? Math.min(99,', 'true ? Math.min(100,', 'short numbers:', 'src/logic/numbers.js'],
  ['Short numbers round up', 'Math.floor(n / (one / 10 ** digits))', 'Math.round(n / (one / 10 ** digits))', 'short numbers:', 'src/logic/numbers.js'],
  ['Picked-up junk is not counted', 'regionLeft[region] -= here + deeper;', '', 'junk counts as cleaned'],
  ['Finishing Rusty is not recorded', 'next.save = { ...next.save, done: 1 };', '', 'cleaning the last piece'],
  ['The Backpack can be overfilled', 'Math.max(0, carryLimit(data, save) - save.slots)', 'Math.max(0, carryLimit(data, save) + 50 - save.slots)', 'the Backpack shows'],
  ['The Backpack stops one short', 'Math.max(0, carryLimit(data, save) - save.slots)', 'Math.max(0, carryLimit(data, save) - 1 - save.slots)', 'the Backpack shows'],
  ['Every bite takes the same, however strong the tool', 'toolPower(data, game.save), roomLeft', '3, roomLeft', 'a bite takes', 'index.html'],
  ['A strong tool bites again and again in one moment', 'chew >= 1 && game.junk[i].alive', 'game.junk[i].alive', 'rule: only so many bites', 'src/logic/collecting.js'],
  ['Collected junk takes no room', 'slots: save.slots + units', 'slots: save.slots', 'rule: collecting picks up', 'src/logic/belly.js'],
  ['Boots level 1 is slower', 'each ? exact + each', 'each ? exact + each / 2', 'Boots walk'],
  ['Windmills make twice as much', 'dt * data.upgrades.wind.cubesPerSecond[save.wind]', '2 * dt * data.upgrades.wind.cubesPerSecond[save.wind]', 'Windmills make'],
  // Layers and milestones.
  ['Piles have one layer', '"worth": 1, "layers": 5', '"worth": 1, "layers": 1', 'layers: each pile', 'data/rusty.json'],
  ['The next layer does not rise', 'if (!below) {', 'if (true) {', 'layers: clearing one', 'src/logic/regions.js'],
  ['The next layer is as wide as the one before', 'pieces.slice(0, count)', 'pieces.slice(-count)', 'layers: a strong bite', 'src/logic/piles.js'],
  ['The last layer is as big as the first', '"lastShare": 0.5', '"lastShare": 1', 'layers: each pile', 'data/cleaning.json'],
  ['Strong bites never reach the layers below', 'Math.min(piles[patch].below, most - here)', '0', 'layers: a strong bite', 'src/logic/regions.js'],
  ['A strong bite takes more than there is', 'Math.min(piles[patch].below, most - here)', 'most - here', 'layers: a strong bite', 'src/logic/regions.js'],
  ['A piece taken twice counts twice', 'if (!alive || !(most >= 1)) continue;', '', 'layers: a strong bite', 'src/logic/regions.js'],
  ['Pieces are not counted down', 'if (gone) patchLeft[patch]--;', '', 'layers: clearing one', 'src/logic/regions.js'],
  ['The last patch of a region is announced too', "if (regionLeft[region] > 0) events.push({ type: 'patchCleared'", "events.push({ type: 'patchCleared'", 'patches: clearing one', 'src/logic/regions.js'],
  ['Milestones give nothing', 'what === id ? p * times : p', 'p', 'milestones: each is reached', 'src/logic/ladder.js'],
  ['A milestone can be reached again and again', 'reached++] })', 'reached++] }) && (reached = milestones.length)', 'milestones: each is reached', 'src/logic/regions.js'],
  ['Milestone boosts are far too strong', '{ "percent": 10, "what": "belly", "times": 1.1 }', '{ "percent": 10, "what": "belly", "times": 2 }', 'milestones: 7 in each', 'data/cleaning.json'],
  // Sell pads.
  ['Sell pads unlock with the region, not with its first patch', ' && game.piles[p].layers === 0)', ')', 'sell pads: a cleared patch', 'src/logic/pads.js'],
  ['Sell pads can be built from anywhere', "if (!atPadSpot(data, game, region)) return 'far';", '', 'sell pads: a cleared patch', 'src/logic/pads.js'],
  ['Sell pads are free', 'cubes: save.cubes - data.rusty.regions[region].pad.cost', 'cubes: save.cubes', 'sell pads: a cleared patch', 'src/logic/pads.js'],
  ['Sell pads work before they are built', 'save.pads[region] ? [{', 'padSpot(data, region) ? [{', 'sell pads: a cleared patch', 'src/logic/pads.js'],
  ['A sell pad can leave the player stuck', "> 0 ? 'saveUp' : null", "> 0 ? null : null", 'sell pads: building one', 'src/logic/pads.js'],
  ['Machines can stand on a sell pad', ' || data.rusty.regions.some(({ pad }, region) => pad && near(padSpot(data, region).at, data.cleaning.pads.clearAround))', '', 'sell pads: one for each', 'src/logic/building.js'],
  ['Sell pads cost a fortune', '"cost": 4400 ', '"cost": 4400000 ', 'sell pads: one for each', 'data/rusty.json'],
  ['E does not build a sell pad', "if(thing.kind==='pad')buildPadHere();", '', 'PC (E): a sell pad'],
  ['Nobody says that a sell pad can be built', "first?'You can build", "false?'You can build", 'clearing the first patch'],
  // Hauling by the golem.
  ['The golem takes more than its bin holds', 'Math.min(save.slots, golemRoom(data, save) - save.golemUnits)', 'save.slots', 'hauling: the golem takes', 'src/logic/hauling.js'],
  ['Handing over keeps the load on the back', 'slots: save.slots - units, cargo: save.cargo - worth,', '', 'hauling: the golem takes', 'src/logic/hauling.js'],
  ['The golem takes a load from any distance', "> data.cleaning.haul.nearby ? 'far' : null", "> Infinity ? 'far' : null", 'hauling: the golem takes', 'src/logic/hauling.js'],
  ['The golem always goes to the base', 'homing ? nearestPad(data, game.save, c.at)', 'homing ? nearestPad(data, { ...game.save, pads: [] }, c.at)', 'hauling: the golem carries', 'src/logic/companion.js'],
  ['G does nothing', "if(key==='g')giveToGolem();", '', 'PC (G): a full load'],
  ['Golem power does not make it faster', 'data.upgrades.golem.speed.each * level', '0', 'Golem power: every level', 'src/logic/ladder.js'],
  ['Golem power does not make the bin bigger', "powerOfUpgrade(data, save, 'golem', level)", "powerOfUpgrade(data, save, 'golem', 0)", 'Golem power: every level', 'src/logic/ladder.js'],
  ['The golem keeps going to junk that is gone', 'if (target !== null && !canFetch(data, game, game.junk[target], 150)) target = null;', '', 'rule: the golem picks something else', 'src/logic/companion.js'],
  ['The golem is paid again and again for one load', 'golemCargo: 0, golemUnits: 0', 'golemUnits: 0', 'rule: the golem fills its bin', 'src/logic/companion.js'],
  ['The golem fetches junk the player cannot lift', '!canScoop(data, game.save, j.type) || ', '', 'rule: the golem goes to the nearest', 'src/logic/companion.js'],
  ['The golem is left behind by a fast player', 'Math.max(speed, (driving ? topSpeed(data, game.save, driving) : bootSpeed(data, game.save)) * hurry)', 'speed', 'rule: with nothing to do', 'src/logic/companion.js'],
  // Income and the HUD.
  ['Income counts from the start of the game', 'game.marks.find(({ time }) => game.time - time <= overSeconds)', 'game.marks[0]', 'income: what was picked up', 'src/logic/income.js'],
  ['Income is shown per second', '(game.gathered - from.gathered) * 60 / seconds', '(game.gathered - from.gathered) / seconds', 'income: what was picked up', 'src/logic/income.js'],
  ['The income on the screen stands still', "setText('income',", "void('income',", 'the HUD shows cubes a minute'],
  ['The HUD shows the wrong tool', "setText('toolName',TOOLS[tier].short)", "setText('toolName',TOOLS[0].short)", 'the HUD shows the tool'],
  ['The region percent is small', '#wherePct{font-size:25px', '#wherePct{font-size:13px', 'the region percent', 'src/style.css'],
  // The buy button and the unlock moment.
  ['Q does nothing', "if(key==='q')buyOffered();", '', 'PC (Q): one tap buys'],
  ['The buy button offers the dearest thing', 'upgradeCost(data, game.save, id) < upgradeCost(data, game.save, best)', 'upgradeCost(data, game.save, id) > upgradeCost(data, game.save, best)', 'buy button: offers', 'src/logic/upgrades.js'],
  ['The buy button hides a new tool behind small things', "if (open.includes('scoop') && (game.save.scoop + 1) % data.tools.levelsEach === 0) return 'scoop';", '', 'buy button: offers', 'src/logic/upgrades.js'],
  ['Buy max buys one level', 'next && levels < topLevel(data, id);', 'next && !levels;', 'Buy max buys'],
  ['A new tool comes without its moment', 'showUnlock(tier,toolNow())', '0', 'PC (Q): a new tool'],
  ['The unlock moment shows the wrong old numbers', "['Width',was.degrees+", "['Width',now.degrees+", 'phone: a new tool'],
  ['Nothing says that machines can be built now', "opens===REGIONS[AUTO.unlockRegion]?", 'false?', 'Build and Production appear'],
  ['Two tools look the same', "toolParts(tool,[2", "toolParts(Math.min(tool,3),[2", 'every tool, and every big level'],
  ['Two tools sweep the same way', '"degrees": 75, "range": 115', '"degrees": 60, "range": 85', 'sweep: every new tool', 'data/tools.json'],
  ['Messages stay hidden after the unlock moment', ";setClass('app','unlocking',false)", '', 'phone: a new tool'],
  ['The first bites show +0', 'popCollected(e.at,e.units)', 'popCollected(e.at,Math.floor(e.worth/100))', 'the first bite already'],
  ['The body hides the tool again', "tool:[2,shoulder-2,9.5*w+reach,'body']", "tool:[2,shoulder-2,9.5*w,'body']", 'a tool is held out'],
  // Nobody gets stuck.
  ['Nobody helps a player who sold everything for too little', 'const cubes = cubesMissing(data, game);', 'const cubes = 0;', 'never stuck: with nothing left', 'src/logic/saving-up.js'],
  ['The golem helps out with junk still on the ground', 'left > 0 && regionOpen(data, save, region))) return', 'false)) return', 'never stuck: with nothing left', 'src/logic/saving-up.js'],
  ['Junk in closed regions counts as reachable', 'regionOpen(data, save, region) ? left * data', 'true ? left * data', 'saving rule: what counts', 'src/logic/saving-up.js'],
  // How long it all takes. These play whole games.
  ['Income drops in Tire Swamp', '"worth": 2, "layers": 8', '"worth": 0.01, "layers": 8', 'income: cubes per minute never', 'data/rusty.json'],
  ['Sell pads are never near', '"buildWithin": 190', '"buildWithin": 1', 'pacing: the first upgrade comes', 'data/cleaning.json'],
  ['The planet is finished far too fast', '"junkPerPiece": 170000000', '"junkPerPiece": 17000000', 'pacing: by hand', 'data/rusty.json'],
  // Saves from before layers and big numbers.
  ['Old saves are not moved to big numbers', 'updateSave = (data, d) => addVehicles(toBigNumbers(', 'updateSave = (data, d) => addVehicles(((_, same) => same)(', 'format 7 to 8: everyone'],
  ['An old load is lost in the move', 'd.cubes + load * multiplier[d.squish]', 'd.cubes', 'old Rusty: upgrades', 'src/logic/old-numbers.js'],
  ['Old saves come back with full piles', 'pilesFromPieces(game, save.alive)', 'game.patches.map(fullPile)', 'format 7 to 8: everyone'],
  ['Old saves can be stuck without cubes', 'if (hasJunk && !piles) next.save.cubes', 'if (false) next.save.cubes', 'old Rusty: nobody', 'src/logic/game.js'],
  ['Old machines are lost in the move', "carried: carried.map(() => '')", "built: [], carried: []", 'format 7 to 8: saves with machines'],
  ['No copy is kept of a save from before the layers', "localStorage.setItem('junk-golem-before-layers',JSON.stringify(d))", '0', 'format 7 to 8: everyone'],
  ['Old save files are refused', 'if ([1, 2, 3, 4, 5, 6, 7, 8].includes(d.version)) d =', 'if (false) d =', 'save rule: version 1', 'src/logic/save-format.js'],
  ['Layers are forgotten when loading', 'hasJunk ? savedPiles(game, save) : null', 'null', 'save rule: layers, bites', 'src/logic/game.js'],
  ['Half-eaten pieces are whole again after loading', 'bitten.get(i) ?? full', 'full', 'save rule: layers, bites', 'src/logic/game.js'],
  ['Saves with impossible cubes are accepted', 'cubes: data.cleaning.mostCubes, crumbs', 'cubes: Infinity, crumbs', 'bad import (more cubes'],
  ['Overfull Backpacks are accepted', 'wholeNumber(d.slots, mostCarried(data, d))', 'wholeNumber(d.slots)', 'bad import (an overfull'],
  ['An overfull golem is accepted', 'wholeNumber(d.golemUnits, golemRoom(data, d))', 'wholeNumber(d.golemUnits)', 'save rule: only complete', 'src/logic/save-format.js'],
  ['Saves with odd sell pads are accepted', 'validRegionList(data, d.pads, 1) && ', '', 'bad import (a sell pad'],
  ['The golem of the old game stays after loading a save', 'next = { ...game, save, ...bothAt(data, save), ...ground', 'next = { ...game, save, player: playerAt(data, save), ...ground', 'save rule: loading replaces', 'src/logic/game.js'],
  ['Starting over leaves the golem where it was', '...game, save, ...bothAt(data, save), ...groundWith', '...game, save, player: playerAt(data, save), ...groundWith', 'rule: starting over', 'src/logic/game.js'],
  ['Starting over keeps the junk cleaned', '...groundWith(data, game, game.patches.map(fullPile)), parked', 'parked', 'Start over needs'],
  ['Starting over keeps the factory', 'game.patches.map(fullPile)), parked: {}, drive: STANDING, ...emptyFactory };', 'game.patches.map(fullPile)), parked: {}, drive: STANDING };', 'factory save: a running', 'src/logic/game.js'],
  ['Junk on belts is lost when the game closes', 'newLine(save.built, save.carried, save.worths, game.time)', 'newLine(save.built, [], [], game.time)', 'factory save: a running', 'src/logic/game.js'],
  ['Windmills count as no progress', "typeof fresh[k] === 'number' &&", "typeof fresh[k] === 'number' && k !== 'wind' &&", 'save rule: a new game has', 'src/logic/save-format.js'],
  ['A save is described by nothing', 'tool power level ${d.scoop}', 'tool power level 0', 'save rule: a save is described', 'src/logic/save-format.js'],
  // Aiming and the home arrow.
  ['The arrow ignores where the player looks', 'Math.atan2(y, x) - yaw', 'Math.atan2(y, x)', 'rule: the arrow points', 'src/logic/looking.js'],
  ['Aiming ignores a full Backpack', "!canCarry(data, save) ? 'bellyFull' : null", 'null', 'rule: collecting by aiming', 'src/logic/aiming.js'],
  ['Tapping fast is faster than the tool', 'readyToBite(game) ?', 'true ?', 'rule: collecting by aiming', 'src/logic/aiming.js'],
  ['The player does not turn to what it collects', 'a: Math.atan2(y, x) } }, i)', '} }, i)', 'rule: collecting in front', 'src/logic/reaching.js'],
  ['No words for junk that is too big', "scoopTooSmall:'Too big for this tool'", "scoopTooSmall:''", 'junk that is too big'],
  ['The Backpack does not fill up on screen', 'view.playerFill=Math.min(1,looseJunk(DATA,S)/cap())', 'view.playerFill=0', 'the player has a body'],
  ['The bin of the golem always looks empty', 'loaded:Math.ceil(', 'loaded:0*Math.ceil(', 'the golem is drawn'],
  // Machines on layers, at the prices of their region.
  ['Building is free', 'cubes - costHere(data, kind, square), game.save.cubes)', 'cubes, game.save.cubes)', 'building: it unlocks', 'src/logic/building.js'],
  ['Building works without enough cubes', "game.save.cubes < costHere(data, kind, square) ? 'cubes' : null", 'null', 'building: it unlocks', 'src/logic/building.js'],
  ['Removing gives half back', 'refund = costHere(data, kind, square),', 'refund = costHere(data, kind, square) / 2,', 'building: it unlocks', 'src/logic/building.js'],
  ['Machines cost the same everywhere', 'data.automation.priceByRegion[regionAt(data, squarePlace(data, square))]', '1', 'prices: machines cost', 'src/logic/factory-net.js'],
  ['Compactors stand on top of junk', "if ((kind === 'compactor' || kind === 'windmill') && junkNear", 'if (false && junkNear', 'building: an extractor needs', 'src/logic/building.js'],
  ['Compactors pay twice', "sell(data, game, 'machines', one.worth)", "sell(data, game, 'machines', 2 * one.worth)", 'factory: junk goes', 'src/logic/factory.js'],
  ['Removing a full belt loses its junk', "has ? sell(data, left, 'machines', worth).game : left", 'left', 'removing: junk', 'src/logic/building.js'],
  ['Extractors dig the same in every region', 'most: data.automation.digsByRegion[region]', 'most: 1', 'layers: an extractor', 'src/logic/factory.js'],
  // Sweeping and crunching.
  ['The sweep lifts junk that is too big', 'if (!canScoop(data, game.save, j.type)) return;', '', 'sweep: pulls junk in front', 'src/logic/sweeping.js'],
  ['The sweep takes everything at once', 'found.slice(0, atOnce)', 'found', 'sweep: every new tool', 'src/logic/sweeping.js'],
  ['The sweep also pulls what cannot be carried', "if (!canCarry(data, game.save)) return { game, events: [{ type: 'bellyFull' }] };", '', 'sweep: with a full', 'src/logic/sweeping.js'],
  ['Swept junk stays moved in a new game', 'at, home };', 'at };', 'sweep: junk that was pulled', 'src/logic/magnet.js'],
  ['Swept junk can be dragged across the planet', 'distanceBetween(data, at, home) > data.cleaning.sweep.farthestFromHome ? junk : ', '', 'sweep: junk never leaves', 'src/logic/magnet.js'],
  ['A full Backpack is never crunched', 'Math.floor(save.slots / bellyCapacity(data, save)))', '0)', 'crunch: every full', 'src/logic/belly.js'],
  ['There is no limit to the cubes carried', '* (data.cleaning.pack.cubes + 1)', '* 99', 'crunch: every full', 'src/logic/belly.js'],
  // Parts, the Garage and vehicles.
  ['A found part is lost', 'parts: [...next.save.parts, ...found]', 'parts: [...next.save.parts]', 'parts: clearing the patch', 'src/logic/regions.js'],
  ['Finding a part is pure luck', ' || !patchesToGo(data, game, id))', ')', 'parts: never pure luck', 'src/logic/finds.js'],
  ['Patches of every region count for a part', 'patch.region === region && piles[p].layers === 0', 'piles[p].layers === 0', 'parts: a patch of another region', 'src/logic/finds.js'],
  ['Parts hide in any region', 'patch.region === region && !taken.has(p)', '!taken.has(p)', 'parts: each glints', 'src/logic/finds.js'],
  ['A vehicle needs no parts', "  if (missingParts(data, save, id).length) return 'parts';\n", '', 'garage: a vehicle needs', 'src/logic/garage.js'],
  ['A vehicle can be built anywhere', "  if (!atGarage(data, game)) return 'far';\n", '', 'garage: a vehicle needs', 'src/logic/garage.js'],
  ['A vehicle is free', 'cubes: save.cubes - cost, last: id', 'last: id', 'garage: building takes', 'src/logic/garage.js'],
  ['A vehicle takes the cubes for the next tool', 'cubes: game.save.cubes - cost } }) > 0', 'cubes: game.save.cubes } }) > 0', 'garage: a vehicle or upgrade', 'src/logic/garage.js'],
  ['Vehicle upgrades go past the top', 'return level >= levels ? null :', 'return', 'garage: three upgrades', 'src/logic/vehicle-ladder.js'],
  ['The last vehicle upgrade costs more than anyone can have', '"levels": 18', '"levels": 20', 'garage: every level can', 'data/vehicles.json'],
  ['Vehicle upgrades are free', 'cubes: save.cubes - trackCost(data, save, id, track)', 'cubes: save.cubes', 'garage: three upgrades', 'src/logic/garage.js'],
  ['Machines can stand in front of the Garage', 'near(garagePlace(data).at, data.vehicles.garage.clearAround) || ', '', 'garage: nothing can be built', 'src/logic/building.js'],
  ['The rover starts at full speed', 'speed = goal + (speed - goal) * Math.exp(-dt * (goal > speed ? speedUp : slowDown));', 'speed = goal;', 'driving: it speeds up', 'src/logic/riding.js'],
  ['The boost never runs out', 'boosting ? -dt / tank.seconds', 'boosting ? 0', 'driving: the boost', 'src/logic/riding.js'],
  ['The boost is not faster', "(boosting ? trackPower(data, game.save, driving, 'power') : 1)", '1', 'driving: the boost', 'src/logic/riding.js'],
  ['Vehicles stick to rocks', '[0, 30, -30, 60, -60, 90, -90]', '[0]', 'driving: it slides', 'src/logic/driving.js'],
  ['Vehicles drive through rocks', 'aroundThings(data, near, tried.frame, bodyRadius)', 'tried.frame', 'driving: it slides', 'src/logic/driving.js'],
  ['You can get in from far away', ' || distanceBetween(data, spot.at, game.player.at) >= data.vehicles.enterWithin', '', 'getting in: only', 'src/logic/riding.js'],
  ['The player gets out inside the vehicle', 'vehicleKind(data, driving).radius + bodyRadius + 2, bodyRadius', '0, bodyRadius', 'getting out: the player', 'src/logic/riding.js'],
  ['A called vehicle stays where it is', 'parked: { ...game.parked, [last]: { ...spot, a: player.a } }', 'parked: game.parked', 'call: the last vehicle', 'src/logic/riding.js'],
  ['Reset leaves the vehicle stuck', 'freeSpot(data, game, game.player, 0, playerRadius(data, game.save)) ?? game.player', 'game.player', 'reset: a vehicle', 'src/logic/riding.js'],
  ['E uses the farthest thing', 'found.sort((a, b) => a.away - b.away)', 'found.sort((a, b) => b.away - a.away)', 'E: one thing', 'src/logic/nearest-thing.js'],
  ['The cargo bed adds no room', ' * bedTimes(data, save))', ')', 'cargo bed: more room', 'src/logic/belly.js'],
  ['Sweeping from the seat steers the vehicle', 'game.save.driving ? { ...game, drive: { ...game.drive, aim: a } } : ', '', 'sweeping from the seat', 'src/logic/sweeping.js'],
  ['The golem never rides along', 'if (driving && !c.homing', 'if (false && !c.homing', 'golem: hops on', 'src/logic/companion.js'],
  ['The golem never sells from the vehicle', '  if (pad && pad.away < pad.radius) return sellBin', '  if (false) return sellBin', 'golem: driving onto a sell pad', 'src/logic/companion.js'],
  ['The place of a vehicle is not saved', '(id === game.save.driving ? game.player : game.parked[id]).at', 'game.player.at', 'vehicle save: everything', 'src/logic/save-format.js'],
  ['Old saves get no vehicle fields', "? { ...d, parts: [], vehicles: {}, driving: '', last: '' } : d", '? d : d', 'vehicle save: a save from before', 'src/logic/save-format.js'],
  ['Old saves do not get the parts of clean regions', '  next.save.parts = [...next.save.parts, ...newFinds(data, next)];\n', '', 'vehicle save: an old save', 'src/logic/game.js'],
  ['E does not get in', "if(thing.kind==='vehicle')", 'if(false)', 'PC: E gets in'],
  ['Shift does not boost', '(boostHeld||Boolean(keys.shift))', 'boostHeld', 'PC: E gets in'],
  ['The Boost button does nothing', '(boostHeld||Boolean(keys.shift))', 'Boolean(keys.shift)', 'phone: big Enter'],
  ['The Call button does nothing', "['callBtn',callLast]", "['callBtn',()=>{}]", 'phone: big Enter'],
  ['The camera stays close in a vehicle', 'pull=S.driving?VEHICLES.camera.pullBack:1', 'pull=1', 'the camera pulls back'],
  ['The view widens with reduced motion too', 'goal=driving&&!feel.calm?', 'goal=driving?', 'the view widens'],
  ['The look of a vehicle is not kept', '{...vehicles[who],look:done}', 'vehicles[who]', 'the rover is painted'],
  ['The room in the bed is not shown', "driving?shortNumber(slots)", "false?shortNumber(slots)", 'the screen shows the whole load'],
  ['Parts do not glint on the map', "$('partDots').innerHTML=", 'view.noDots=', 'parts glint'],
  ['A data file was changed without rebuilding', '"levels": 44', '"levels": 43', 'the built index.html matches', 'data/upgrades.json'],
  // The look ladder.
  ['A new look comes a level late', 'look => look.level <= level', 'look => look.level < level', 'look ladder: each look starts', 'src/logic/look-ladder.js'],
  ['The Shop counts the levels to the next look wrong', 'levelsLeft: next.level - level', 'levelsLeft: next.level - level + 1', 'look ladder: the next look', 'src/logic/look-ladder.js'],
  ['A new look plays where nobody sees it', 'if (!near) return { state, started: false, ended: false };', '', 'new look: it waits', 'src/logic/look-ladder.js'],
  ['The moment of a new look never ends', 'ended = skip || age >= data.lookladder.tierUp.seconds', 'ended = skip', 'new look: it waits until', 'src/logic/look-ladder.js'],
  ['The moment of a new look cannot be skipped', 'ended = skip || age', 'ended = age', 'new look: it can be skipped', 'src/logic/look-ladder.js'],
  ['Reduced motion still plays the whole moment', 'calm ? calmLook(goal) :', '', 'new look: it can be skipped', 'src/logic/look-ladder.js'],
  ['Scrap moves as smoothly as the rest', '1 - jerk + jerk * 2 * Math.max(0, Math.sin(time * 5)) ** 2', '1', 'looks: motion goes', 'src/logic/look-ladder.js'],
  ['Loading a save plays the moment of a new look', 'rain=0;resetPatches();resetLooks();', 'rain=0;resetPatches();', 'new look: loading a save or'],
  ['A new look plays behind the open Shop', "near:near&&!lookCardFor&&!menuOpen()&&", "near:near&&!lookCardFor&&", 'new look: bought in the Shop'],
  ['Two new looks play on top of each other', "near:near&&!lookCardFor&&", "near:near&&", 'new look: two at once'],
  ['A new look on the astronaut plays in first person', "keepLook(id,dt,near);\n  const gear", "keepLook(id,dt,true);\n  const gear", 'new look: in first person'],
  ['All parts of a figure fly in, not only the new ones', "dressFigure(mesh,astronautFigure(look,gear),building)", "dressFigure(mesh,astronautFigure(look,gear),null)", "new look: the Backpack's new parts"],
  ['A tool never gets its extra part', 'levelsEach >= data.tools.newPartAfter', 'levelsEach > data.tools.levelsEach', 'look ladder: a tool gets one more part', 'src/logic/ladder.js'],
  ['The golem never changes', 'golemFigure(S.golemLook,tier)', 'golemFigure(S.golemLook,0)', 'looks: every look of every upgrade'],
  ['A track of the rover has no look', "{cargo:bed,power:jets,speed:fast}){", "{cargo:bed,speed:fast}){const jets=0;", 'looks: every look of every upgrade'],
  ['The windmills never change', "{blades,pole}=millModel(tier)", "{blades,pole}=millModel(0)", 'looks: every look of every upgrade'],
  ['The Garage does not show the looks', "'</div>'+lookLine(item)+'</div>", "'</div></div>", 'new look: a rover track'],
  ['The last look of the rover can never be reached', '"legendary": 17', '"legendary": 20', 'looks: whoever buys an upgrade', 'data/lookladder.json'],
  ['Particles ignore reduced motion', "  if(feel.calm)return;\n  const look=LOOKS_LADDER", "  const look=LOOKS_LADDER", 'looks: glow and particles'],
  ['The last look can never be reached', '"legendary": 26', '"legendary": 32', 'look ladder: five looks', 'data/lookladder.json'],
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
    // A bug can make the game go round in circles forever. Then it is stopped, and reported as one that proves nothing.
    const limit = setTimeout(() => child.kill('SIGTERM'), 5 * 60 * 1000);
    const code = await new Promise((done, fail) => child.on('close', done).on('error', fail));
    clearTimeout(limit);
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
