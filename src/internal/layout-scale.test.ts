import { afterEach, describe, expect, it, vi } from 'vitest';
import { isOverRestingBox, layoutScale, restingBox, scaleOfPanel } from './layout-scale';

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

  it('tells a panel that has almost its full size from that rounding, by the width in its style', () => {
    const styled = (width: number, css: string) => {
      const el = drawn(320, width);
      el.style.cssText = css;
      return el;
    };
    const box = 'box-sizing: border-box; width: 320.4px';
    expect(scaleOfPanel(styled(319.5, box))).toBeCloseTo(320.4 / 319.5, 6);
    expect(scaleOfPanel(styled(321.3, box))).toBeCloseTo(320.4 / 321.3, 6);
    expect(scaleOfPanel(styled(320.4, box))).toBe(1);
    expect(scaleOfPanel(styled(320.39, box))).toBe(1);
    expect(scaleOfPanel(styled(0, box))).toBe(1);
    const content = 'width: 298.4px; padding: 0 10px; border: 1px solid';
    expect(scaleOfPanel(styled(319.5, content))).toBeCloseTo(320.4 / 319.5, 6);
    // With a scrollbar, the width in the style is not the one of the box.
    expect(scaleOfPanel(styled(320.4, 'width: 305px'))).toBe(1);
  });
});

describe('restingBox', () => {
  function placed(zooms: { page: string; panel: string }, currentCSSZoom?: number) {
    const page = document.createElement('div');
    const panel = page.appendChild(document.createElement('div'));
    const sizes = { offsetLeft: 40, offsetTop: 80, offsetWidth: 200, offsetHeight: 120 };
    for (const [name, value] of Object.entries({ ...sizes, currentCSSZoom })) {
      Object.defineProperty(panel, name, { value });
    }
    vi.spyOn(window, 'getComputedStyle').mockImplementation(
      (el) => ({ zoom: el === page ? zooms.page : zooms.panel }) as CSSStyleDeclaration,
    );
    return panel;
  }
  afterEach(() => vi.restoreAllMocks());

  it('takes the zoom that the browser tells', () => {
    const panel = placed({ page: '3', panel: '1' }, 1.5);
    expect(restingBox(panel)).toEqual({ left: 60, top: 120, right: 360, bottom: 300 });
    expect(getComputedStyle).not.toHaveBeenCalled();
  });

  it('works the zoom out where it does not, as in WebKit', () => {
    const panel = placed({ page: '1.25', panel: '1' });
    expect(restingBox(panel)).toEqual({ left: 50, top: 100, right: 300, bottom: 250 });
    expect(isOverRestingBox(panel, { clientX: 299, clientY: 249 })).toBe(true);
    expect(isOverRestingBox(panel, { clientX: 45, clientY: 200 })).toBe(false);
  });

  it('is at the size of the layout without a zoom', () => {
    const box = { left: 40, top: 80, right: 240, bottom: 200 };
    expect(restingBox(placed({ page: '1', panel: 'normal' }))).toEqual(box);
  });
});
