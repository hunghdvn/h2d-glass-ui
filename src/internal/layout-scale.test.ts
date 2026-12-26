import { describe, expect, it } from 'vitest';
import { layoutScale, scaleOfPanel } from './layout-scale';

// jsdom lays nothing out: the sizes are put on by hand.
function drawn(offsetWidth: number, width: number) {
  const el = document.createElement('div');
  Object.defineProperty(el, 'offsetWidth', { value: offsetWidth });
  el.getBoundingClientRect = () => ({ width }) as DOMRect;
  return el;
}

describe('layoutScale', () => {
  it('gives the layout pixels in one drawn pixel', () => {
    expect(layoutScale(drawn(300, 240))).toBe(1.25);
    expect(layoutScale(drawn(100, 125))).toBe(0.8);
    expect(layoutScale(drawn(300, 300))).toBe(1);
  });

  it('is 1 for an element that is not drawn', () => {
    expect(layoutScale(drawn(0, 240))).toBe(1);
    expect(layoutScale(drawn(300, 0))).toBe(1);
  });
});

describe('scaleOfPanel', () => {
  it('gives the scale of an element that is drawn smaller or larger', () => {
    expect(scaleOfPanel(drawn(300, 240))).toBe(1.25);
    expect(scaleOfPanel(drawn(300, 312))).toBeCloseTo(300 / 312);
  });

  it('is 1 where only the rounding of offsetWidth tells the two widths apart', () => {
    expect(scaleOfPanel(drawn(300, 300.4))).toBe(1);
    expect(scaleOfPanel(drawn(301, 300.2))).toBe(1);
    expect(scaleOfPanel(drawn(0, 240))).toBe(1);
  });
});
