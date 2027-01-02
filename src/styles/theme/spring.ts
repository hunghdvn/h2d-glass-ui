/** How fast the swing of a spring dies, over a duration that counts from 0 to 1 (mockup of phase 10). */
const DECAY = 5.5;

/**
 * The easing of a damped spring as a CSS `linear()` of 33 points (spec phase 10 §3.1): it passes 1,
 * comes back, and ends exactly at 1. The lower the damping, the further past it goes. With `most`,
 * each point is cut there.
 */
export function spring(damping: number, most = Infinity): string {
  const speed = (DECAY / damping) * Math.sqrt(1 - damping * damping);
  const at = (t: number) =>
    1 - Math.exp(-DECAY * t) * (Math.cos(speed * t) + (DECAY / speed) * Math.sin(speed * t));
  const points = Array.from({ length: 32 }, (_, index) =>
    Math.min(at(index / 32), most).toFixed(3),
  );
  return `linear(${[...points, '1'].join(', ')})`;
}
