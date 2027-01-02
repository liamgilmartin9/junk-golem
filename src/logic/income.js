/* Cubes a minute, for the number on the screen. It counts what junk is worth as it is picked up, not when it is sold, so it doesn't jump with every trip. Walking home still pulls it down.
     game.gathered: all of it since the page opened. game.marks: see `measure` in factory.js */
export function incomePerMinute(data, game) {
  const { leastSeconds, overSeconds } = data.cleaning.income, from = game.marks.find(({ time }) => game.time - time <= overSeconds);
  const seconds = from ? game.time - from.time : 0;
  return seconds >= leastSeconds ? (game.gathered - from.gathered) * 60 / seconds : 0;
}
