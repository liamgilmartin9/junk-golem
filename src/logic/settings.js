/* How the game feels on this device: {shake: 0 to 1, volume: 0 to 1, calm: is motion reduced?, follow: does the camera turn by itself?, followSpeed: how fast, 1 is normal}. Kept apart from the save. */

/** Complete settings from whatever was stored, or nothing. calm: what the device asks for, until the player chooses. */
export function readSettings(data, stored, calm = false) {
  const start = data.feel.settings, { least, most } = data.view3d.follow.slider, speed = stored?.followSpeed, share = (n, normal) => typeof n === 'number' && n >= 0 && n <= 1 ? n : normal;
  return {
    shake: share(stored?.shake, start.shake), volume: share(stored?.volume, start.volume), calm: typeof stored?.calm === 'boolean' ? stored.calm : calm,
    follow: typeof stored?.follow === 'boolean' ? stored.follow : start.follow, followSpeed: typeof speed === 'number' && speed >= least && speed <= most ? speed : start.followSpeed,
  };
}

/** How much the picture may shake, from 0 to 1. */
export const shakeAmount = ({ calm, shake }) => calm ? 0 : shake;
