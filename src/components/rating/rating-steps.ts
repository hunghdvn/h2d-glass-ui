export type RatingPrecision = 1 | 0.5;

/** The values a rating can take above "not rated": precision, 2·precision, …, max. */
export function ratingSteps(max: number, precision: RatingPrecision): number[] {
  const count = Math.round(max / precision);
  return Array.from({ length: count }, (_, i) => (i + 1) * precision);
}

/** The nearest of 0, precision, …, max (a half rounds up). 0 means "not rated"; never −0. */
export function snapToStep(value: number, max: number, precision: RatingPrecision): number {
  const clamped = Math.min(Math.max(value, 0), max);
  const snapped = Math.floor(clamped / precision + 0.5) * precision;
  return Math.min(snapped, max) || 0;
}

/** The part (0 to 1) of the star at `index` that the value fills, to 4 decimals. */
export function fillOf(value: number | null, index: number): number {
  if (value === null) return 0;
  const fill = Math.min(Math.max(value - index, 0), 1);
  return Math.round(fill * 10000) / 10000;
}

/** The value of the star at `index` under the pointer; with precision 0.5 its left half is a half. */
export function valueAtPointer(
  offsetX: number,
  width: number,
  index: number,
  precision: RatingPrecision,
): number {
  if (precision === 1) return index + 1;
  return offsetX < width / 2 ? index + 0.5 : index + 1;
}
