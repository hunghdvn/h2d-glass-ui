/**
 * The groups of a Timeline (spec phase 8 §3.4): runs of neighbouring items with the same key, in the
 * order the app gives them. No React and no browser globals.
 */

export interface TimelineGroup<T> {
  /** `'upcoming'`, `'YYYY-MM-DD'` or `'YYYY-MM'`. */
  key: string;
  items: T[];
}

export function groupItems<T>(
  items: readonly T[],
  options: {
    groupBy: 'day' | 'month';
    isUpcoming: (item: T) => boolean;
    dayOf: (item: T) => string | null;
  },
): { before: T[]; groups: TimelineGroup<T>[] } {
  const before: T[] = [];
  const groups: TimelineGroup<T>[] = [];
  for (const item of items) {
    let key: string | null;
    if (options.isUpcoming(item)) key = 'upcoming';
    else {
      const day = options.dayOf(item);
      key = day === null ? null : options.groupBy === 'day' ? day : day.slice(0, 7);
    }
    const open = groups[groups.length - 1];
    if (key !== null && (!open || open.key !== key)) groups.push({ key, items: [item] });
    else if (open) open.items.push(item);
    else before.push(item);
  }
  return { before, groups };
}
