import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync('src/styles/components/kanban.css', 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

/** The declarations of every rule whose selector is `selector`, as written. */
const declarationsOf = (selector: string): string =>
  Array.from(css.matchAll(/([^{}]+)\{([^{}]*)\}/g))
    .filter((match) => match[1]!.replace(/\s+/g, ' ').trim() === selector)
    .map((match) => match[2]!)
    .join(';');

describe('the stylesheet of the floating card', () => {
  it('follows the pointer with no transition', () => {
    // The copy of a card keeps the class of a card, whose `translate` moves for the lift under the
    // pointer in a transition. The drag writes the copy's `translate` on every frame, so with that
    // transition the copy would trail the pointer, and a transition still running when the card is
    // let go would win over the first frames of the flight.
    expect(declarationsOf('.flg-kanban-drag [data-floating]')).toMatch(
      /(^|;)\s*transition:\s*none\s*(;|$)/,
    );
  });
});
