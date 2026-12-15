/** Middle time of several runs, in milliseconds. The middle ignores one slow run. */
export function median(run: () => void, runs = 5) {
  const times = Array.from({ length: runs }, () => { const t = performance.now(); run(); return performance.now() - t }).sort((a, b) => a - b)
  return times[Math.floor(runs / 2)]!
}
