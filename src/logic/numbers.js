/* Big numbers in few letters: 950, 1.25K, 34.1M, 7B, 120T. Rounded down, so it never says you have more than you do. */
const NAMES = ['', 'K', 'M', 'B', 'T'];
export function shortNumber(n) {
  if (!(n >= 1000)) return String(n < 10 && n % 1 ? Math.floor(n * 10 + 1e-9) / 10 : Math.floor(n + 1e-9));
  let step = 1;
  while (step < NAMES.length - 1 && n >= 1000 ** (step + 1)) step++;
  const one = 1000 ** step, digits = n >= 100 * one ? 0 : n >= 10 * one ? 1 : 2; // whole steps, so 999,999 never becomes 1000K
  return Number((Math.floor(n / (one / 10 ** digits)) / 10 ** digits).toFixed(digits)) + NAMES[step];
}

/** A share from 0 to 1 as a percent. Rounds down, so 100 means all of it. Small ones keep two digits, so a little progress still shows. */
export function percentText(share) {
  const percent = share * 100;
  if (percent >= 1 || percent <= 0) return (share < 1 ? Math.min(99, Math.floor(percent + 1e-9)) : 100) + '%';
  const digits = Math.min(6, 1 - Math.floor(Math.log10(percent)));
  return Number((Math.floor(percent * 10 ** digits + 1e-9) / 10 ** digits).toFixed(digits)).toFixed(digits).replace(/0+$/, '').replace(/\.$/, '') + '%';
}

/** A time in words: 40 s, 2 min, or 1 min 20 s. */
export function walkText(seconds) {
  if (seconds < 59.5) return Math.max(1, Math.round(seconds)) + ' s';
  const tens = Math.round(seconds / 10), rest = tens % 6 * 10;
  return Math.floor(tens / 6) + ' min' + (rest ? ' ' + rest + ' s' : '');
}
