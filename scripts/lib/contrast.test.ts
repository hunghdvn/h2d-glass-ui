import { describe, expect, it } from 'vitest';
import * as values from '../../src/styles/theme/values';
import type { ThemeName, TokenMap } from '../../src/styles/theme/values';
import { KNOWN_EXCEPTIONS } from '../contrast-exceptions';
import {
  CHECKS,
  colorsIn,
  composite,
  contrastRatio,
  evaluate,
  measure,
  paintStops,
  parseColor,
  resolveToken,
} from './contrast';

describe('color math', () => {
  it('parses hex, rgb and rgba', () => {
    expect(parseColor('#1f2433')).toEqual([31, 36, 51, 1]);
    expect(parseColor('rgba(250,251,255,.70)')).toEqual([250, 251, 255, 0.7]);
    expect(parseColor('rgb(1, 2, 3)')).toEqual([1, 2, 3, 1]);
  });

  it('rejects colors it cannot measure', () => {
    expect(() => parseColor('hsl(0 0% 0%)')).toThrow(/Unsupported color/);
  });

  it('extracts every color stop from a gradient', () => {
    expect(colorsIn('linear-gradient(135deg, rgba(68,102,242,.14), #ffffff)')).toEqual([
      [68, 102, 242, 0.14],
      [255, 255, 255, 1],
    ]);
  });

  it('reads every colour of a shadow list, and nothing from a keyword without colour', () => {
    expect(colorsIn('0 0 0 3px rgba(1,2,3,.18), inset 0 0 12px #ffffff')).toEqual([
      [1, 2, 3, 0.18],
      [255, 255, 255, 1],
    ]);
    expect(colorsIn('none')).toEqual([]);
  });

  it('refuses any colour it cannot measure, even next to one it can', () => {
    const unmeasurable = [
      'oklch(70% .1 260 / .14)',
      'hsl(0 0% 0%)',
      '#abc',
      '#11223344',
      'red',
      'transparent',
      'var(--flg-accent)',
    ];
    for (const color of unmeasurable) {
      expect(() => colorsIn(`linear-gradient(135deg, ${color}, rgba(22,118,176,.14))`)).toThrow(
        /Unsupported color/,
      );
      expect(() => colorsIn(color)).toThrow(/Unsupported color/);
    }
  });

  it('reads a colour mixed with transparent as that colour at the mixed alpha', () => {
    expect(paintStops('color-mix(in srgb, #92222b 16%, transparent)')).toEqual([
      [146, 34, 43, 0.16],
    ]);
    expect(paintStops('color-mix(in srgb, rgba(0,0,0,.5) 50%, transparent)')).toEqual([
      [0, 0, 0, 0.25],
    ]);
    expect(paintStops('linear-gradient(#000000, #ffffff)')).toHaveLength(2);
  });

  it('reads a colour mixed with an opaque colour, as CSS mixes in sRGB', () => {
    expect(paintStops('color-mix(in srgb, #5b7cff 78%, #000)')).toEqual([
      [expect.closeTo(70.98), expect.closeTo(96.72), expect.closeTo(198.9), 1],
    ]);
    expect(paintStops('color-mix(in srgb, #ffffff 25%, rgb(0, 0, 100))')).toEqual([
      [63.75, 63.75, 138.75, 1],
    ]);
    // Two translucent colours are weighted by their alpha (CSS mixes premultiplied), so the result
    // is not a mix of the channels alone.
    const [red, , , alpha] = paintStops('color-mix(in srgb, rgba(255,0,0,.5) 50%, #000000)')[0]!;
    expect(red).toBeCloseTo(85);
    expect(alpha).toBeCloseTo(0.75);
  });

  it('resolves the dark token of the Indicator through its var() to a colour', () => {
    const tokens = { ...values.derivedTokens, ...values.themes.dark };
    const [stop] = paintStops(resolveToken(tokens, 'indicator-accent'));
    expect(stop?.[3]).toBe(1);
    expect(stop?.[0]).toBeCloseTo(70.98);
  });

  it('refuses a paint it cannot measure, so a check never passes on nothing', () => {
    expect(() => paintStops('color-mix(in oklch, #92222b 16%, transparent)')).toThrow(
      /Unsupported color-mix/,
    );
    expect(() => paintStops('color-mix(in srgb, transparent, #92222b 16%)')).toThrow(
      /Unsupported color-mix/,
    );
    expect(() => paintStops('none')).toThrow(/No color to measure/);
  });

  it('gives 21:1 for black on white', () => {
    expect(contrastRatio([0, 0, 0, 1], [255, 255, 255, 1])).toBeCloseTo(21, 5);
  });

  it('matches the known ratio of #777777 on white', () => {
    expect(contrastRatio(parseColor('#777777'), parseColor('#ffffff'))).toBeCloseTo(4.48, 2);
  });

  it('composites a translucent color over an opaque one', () => {
    expect(composite([255, 255, 255, 0.5], [0, 0, 0, 1])).toEqual([127.5, 127.5, 127.5, 1]);
  });

  it('resolves nested var() references and reports missing tokens', () => {
    expect(resolveToken({ a: 'var(--flg-b)', b: 'var(--flg-c)', c: '#000000' }, 'a')).toBe(
      '#000000',
    );
    expect(() => resolveToken({}, 'nope')).toThrow(/nope/);
  });
});

describe('evaluate with the shipped values', () => {
  it('passes with only the known exceptions of spec §4.9', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
  });

  it('records exactly the measured value of every known exception', () => {
    for (const exception of KNOWN_EXCEPTIONS) {
      expect(measure(values, exception.theme, 'default')[exception.check], exception.check).toBe(
        exception.recorded,
      );
    }
  });

  it('has no exception at all in contrast-more mode', () => {
    const rows = evaluate(values, KNOWN_EXCEPTIONS).rows.filter(
      (row) => row.mode === 'contrast-more',
    );
    expect(rows.filter((row) => row.status !== 'pass')).toEqual([]);
  });
});

describe('evaluate catches regressions', () => {
  const withTheme = (theme: ThemeName, patch: TokenMap) => ({
    ...values,
    themes: { ...values.themes, [theme]: { ...values.themes[theme], ...patch } },
  });

  it('flags a token outside the exception list that drops below its threshold', () => {
    const { findings } = evaluate(
      withTheme('light', { 'text-muted': '#9aa0b0' }),
      KNOWN_EXCEPTIONS,
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ theme: 'light', check: 'text-muted', kind: 'below-threshold' }),
    );
  });

  it('flags a known exception that gets worse', () => {
    const { findings } = evaluate(withTheme('dark', { 'accent-end': '#7fd0ff' }), KNOWN_EXCEPTIONS);
    expect(findings).toContainEqual(
      expect.objectContaining({ theme: 'dark', check: 'on-accent-end', kind: 'exception-worse' }),
    );
  });

  it('flags a known exception that no longer fails, so the public table stays true', () => {
    const { findings } = evaluate(withTheme('dark', { 'accent-end': '#1673ad' }), KNOWN_EXCEPTIONS);
    expect(findings).toContainEqual(
      expect.objectContaining({ theme: 'dark', check: 'on-accent-end', kind: 'exception-stale' }),
    );
  });

  it('measures the surface over the border gradient painted under the tint', () => {
    // A see-through tint over an opaque black border layer: the surface is black, whatever the backdrop.
    const patched = {
      ...withTheme('light', {
        'glass-border': 'linear-gradient(135deg, #000000, #000000)',
        'glass-tint': 'rgba(250,251,255,0)',
      }),
      referenceBackgrounds: { ...values.referenceBackgrounds, light: ['#ffffff'] },
    };
    const onBlack = contrastRatio(parseColor(values.themes.light.text ?? ''), [0, 0, 0, 1]);
    expect(measure(patched, 'light', 'default').text).toBe(Math.floor(onBlack * 100) / 100);
    expect(evaluate(patched, KNOWN_EXCEPTIONS).findings).toContainEqual(
      expect.objectContaining({ theme: 'light', check: 'text', kind: 'below-threshold' }),
    );
  });

  it('flags any failure in contrast-more mode', () => {
    const patched = {
      ...values,
      contrastMore: {
        ...values.contrastMore,
        light: { ...values.contrastMore.light, 'control-border': 'rgba(31,36,51,.20)' },
      },
    };
    expect(evaluate(patched, KNOWN_EXCEPTIONS).findings).toContainEqual(
      expect.objectContaining({
        theme: 'light',
        mode: 'contrast-more',
        check: 'control-border',
        kind: 'below-threshold',
      }),
    );
  });

  it('measures white danger-button text against the danger fill', () => {
    const { findings } = evaluate(
      withTheme('dark', { 'danger-fill': '#ffb3b8' }),
      KNOWN_EXCEPTIONS,
    );
    expect(findings).toContainEqual(
      expect.objectContaining({ theme: 'dark', check: 'on-danger', kind: 'below-threshold' }),
    );
  });
});

describe('the Indicator checks (spec phase 5 §4.4)', () => {
  const INDICATOR_CHECKS = ['indicator-count-text', 'indicator-dot'] as const;

  it('are the text of the number at 4.5:1 and the dot against its ring at 3:1', () => {
    expect(CHECKS['indicator-count-text']).toBe(4.5);
    expect(CHECKS['indicator-dot']).toBe(3);
  });

  // The numbers are the spec's, measured over every reference backdrop and border stop.
  it.each([
    ['light', 'default', [4.74, 4.48]],
    ['dark', 'default', [5.44, 3.06]],
    ['light', 'contrast-more', [6.28, 6.07]],
    ['dark', 'contrast-more', [5.44, 3.16]],
  ] as const)('measure %s, %s mode: %j', (theme, mode, expected) => {
    const measured = measure(values, theme, mode);
    expect(INDICATOR_CHECKS.map((id) => measured[id])).toEqual(expected);
  });

  it('measures every status, so a weak one cannot hide behind the others', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, warning: '#ffd37a' } },
    };
    const measured = measure(patched, 'light', 'default');
    expect(measured['indicator-count-text']).toBeLessThan(2);
    expect(measured['indicator-dot']).toBeLessThan(1.5);
  });
});

describe('the Nav `bar` checks (spec phase 5 §4.4)', () => {
  const NAV_CHECKS = ['nav-bar-indicator', 'nav-bar-text', 'nav-bar-icon'] as const;

  it('are the bar and the icon at 3:1 and the text at 4.5:1', () => {
    expect(CHECKS['nav-bar-indicator']).toBe(3);
    expect(CHECKS['nav-bar-text']).toBe(4.5);
    expect(CHECKS['nav-bar-icon']).toBe(3);
  });

  // The numbers are the spec's, measured over every reference backdrop and border stop, with the tint
  // of the current item laid over the surface.
  it.each([
    ['light', 'default', [2.52, 8.24, 3.28]],
    ['dark', 'default', [2.03, 5.82, 3.8]],
    ['light', 'contrast-more', [4.65, 11.44, 4.55]],
    ['dark', 'contrast-more', [5.3, 10.17, 6.64]],
  ] as const)('measure %s, %s mode: %j', (theme, mode, expected) => {
    const measured = measure(values, theme, mode);
    expect(NAV_CHECKS.map((id) => measured[id])).toEqual(expected);
  });

  it('records the bar as the two exceptions of row 35, and nothing else of the Nav', () => {
    const { findings } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(findings.filter((finding) => finding.check.startsWith('nav-'))).toEqual([]);
    expect(
      KNOWN_EXCEPTIONS.filter((exception) => exception.check.startsWith('nav-')).map(
        ({ row, theme, check }) => [row, theme, check],
      ),
    ).toEqual([
      [35, 'light', 'nav-bar-indicator'],
      [35, 'dark', 'nav-bar-indicator'],
    ]);
  });

  it('measures the tint at both ends, so a weak text colour cannot hide at the 3% end', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, text: '#c9d6ff' } },
    };
    expect(measure(patched, 'light', 'default')['nav-bar-text']).toBeLessThan(2);
  });
});

describe('the key hint of a SearchField (spec phase 5 §4.4)', () => {
  const CHECK = 'kbd-text';

  it('is a check at 4.5:1', () => {
    expect(CHECKS[CHECK]).toBe(4.5);
  });

  // The numbers are the spec's: the lowest of the hint in the field (on the background of the frame)
  // and in the tooltip of a collapsed field (on its glass).
  it.each([
    ['light', 'default', 7.15],
    ['dark', 'default', 3.31],
    ['light', 'contrast-more', 7.83],
    ['dark', 'contrast-more', 7.63],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('records the dark hint as row 36, and passes in light and in contrast-more', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(
      rows
        .filter((row) => row.check === CHECK)
        .map(({ theme, mode, status }) => [theme, mode, status]),
    ).toEqual([
      ['light', 'default', 'pass'],
      ['light', 'contrast-more', 'pass'],
      ['dark', 'default', 'known-exception'],
      ['dark', 'contrast-more', 'pass'],
    ]);
    expect(
      KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK).map(
        ({ row, theme, recorded }) => [row, theme, recorded],
      ),
    ).toEqual([[36, 'dark', 3.31]]);
  });

  it('measures the hint in the tooltip too, so a weak glass cannot hide behind the frame', () => {
    // In dark the frame is the lower of the two (3.31 against 3.76); a pale glass makes the tooltip lower.
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        dark: { ...values.themes.dark, 'glass-tint': 'rgba(255,255,255,1)' },
      },
    };
    expect(measure(patched, 'dark', 'default')[CHECK]).toBeLessThan(3.31);
  });
});

describe('the dot of a count on the current item of a `pill` rail (spec phase 5 §4.4)', () => {
  const CHECK = 'nav-rail-current-dot';

  it('is a check at 3:1', () => {
    expect(CHECKS[CHECK]).toBe(3);
  });

  // Under contrast-more the pill is the solid accent, the fill of the dot of the Indicator: the dot is
  // filled with the text colour of the pill instead (preferences.css), measured against the pill.
  it.each([
    ['light', 6.28],
    ['dark', 8.15],
  ] as const)(
    'is the text colour of the pill on the pill under %s contrast-more: %s',
    (theme, ratio) => {
      const measured = measure(values, theme, 'contrast-more');
      expect(measured[CHECK]).toBe(ratio);
      expect(measured[CHECK]).toBe(measured['selected-text']);
    },
  );

  // By default the dot is the solid accent on the soft pill, set apart by its ring of the glass tint,
  // both laid over the pill.
  it.each([
    ['light', 4.44],
    ['dark', 4.2],
  ] as const)(
    'is the accent against its ring, on the pill, in %s by default: %s',
    (theme, ratio) => {
      expect(measure(values, theme, 'default')[CHECK]).toBe(ratio);
    },
  );

  it('passes in every theme and mode, with no exception', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    const dots = rows.filter((row) => row.check === CHECK);
    expect(dots).toHaveLength(4);
    expect(dots.every((row) => row.status === 'pass')).toBe(true);
  });

  it('follows the text colour of the pill under contrast-more', () => {
    const patched = {
      ...values,
      contrastMore: {
        ...values.contrastMore,
        light: { ...values.contrastMore.light, 'highlight-text': '#3554d1' },
      },
    };
    expect(measure(patched, 'light', 'contrast-more')[CHECK]).toBeLessThan(1.5);
  });
});

describe('the Table checks (spec phase 4 §4.4)', () => {
  const TABLE_CHECKS = [
    'table-row-text',
    'table-hover-badge',
    'table-stripe-text-muted',
    'table-stripe-badge',
    'table-selected-badge',
  ] as const;

  it('are all text at 4.5:1', () => {
    for (const id of TABLE_CHECKS) expect(CHECKS[id], id).toBe(4.5);
  });

  // The numbers are those of the spec, measured over every reference backdrop and border stop.
  it.each([
    ['light', 'default', [8.01, 2.8, 4.57, 3.09, 2.97]],
    ['dark', 'default', [5.23, 3.03, 3.71, 3.37, 3.27]],
    // With contrast-more the row backgrounds are gone, so the text is on the surface itself: the
    // Badge numbers are those of the Badges on the surface and the muted text is its own number.
    ['light', 'contrast-more', [14.94, 4.94, 7.65, 4.94, 4.94]],
    ['dark', 'contrast-more', [14.23, 7.31, 10.43, 7.31, 7.31]],
  ] as const)('measure %s, %s mode: %j', (theme, mode, expected) => {
    const measured = measure(values, theme, mode);
    expect(TABLE_CHECKS.map((id) => measured[id])).toEqual(expected);
  });

  it('measures the Badge on the row under the pointer, not on the surface', () => {
    // A hover background of the same colour as the Badge's own makes the neutral Badge unreadable.
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        light: { ...values.themes.light, 'control-track': 'rgb(31,36,51)' },
      },
    };
    expect(measure(patched, 'light', 'default')['table-hover-badge']).toBeLessThan(1.5);
  });
});

describe('the key of a Kbd (spec phase 6 §4.4)', () => {
  const CHECK = 'kbd-key-text';

  it('is a check at 4.5:1', () => {
    expect(CHECKS[CHECK]).toBe(4.5);
  });

  // The numbers are the spec's: the lowest of the key on the glass (in a sentence, in a menu), on the
  // background of a control (a `secondary` Button), on the highlighted item of a menu, on the focused
  // danger item (in the item's colour) and in a tooltip. Under contrast-more a highlighted item is
  // solid (the accent, or the danger fill) and the key takes its text colour: in dark the danger item
  // is the lowest, the same pair as the check `on-danger`.
  it.each([
    ['light', 'default', 6.71],
    ['dark', 'default', 3.23],
    ['light', 'contrast-more', 6.28],
    ['dark', 'contrast-more', 5.44],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('records the dark key as row 37, and passes in light and in contrast-more', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(
      rows
        .filter((row) => row.check === CHECK)
        .map(({ theme, mode, status }) => [theme, mode, status]),
    ).toEqual([
      ['light', 'default', 'pass'],
      ['light', 'contrast-more', 'pass'],
      ['dark', 'default', 'known-exception'],
      ['dark', 'contrast-more', 'pass'],
    ]);
    expect(
      KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK).map(
        ({ row, theme, recorded }) => [row, theme, recorded],
      ),
    ).toEqual([[37, 'dark', 3.23]]);
  });

  // In dark the key on the highlighted item (3.23) is the lowest of the five, and it is the wash of
  // that item that decides it: a paler wash lowers the number only if the item is measured.
  it('measures the key on the highlighted item of a menu too', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        dark: { ...values.themes.dark, 'accent-subtle': 'rgba(255,255,255,1)' },
      },
    };
    expect(measure(patched, 'dark', 'default')[CHECK]).toBeLessThan(3.23);
  });

  // On a focused danger item the key takes the item's colour (kbd.css; under contrast-more the cell
  // is an outline on the solid danger fill). A white wash under that item lowers the number below
  // the one measured now only if the item is measured, in each mode.
  it('measures the key on the focused danger item of a menu too', () => {
    const white = { 'highlight-danger-bg': 'rgba(255,255,255,1)' };
    const byDefault = {
      ...values,
      themes: { ...values.themes, dark: { ...values.themes.dark, ...white } },
    };
    expect(measure(byDefault, 'dark', 'default')[CHECK]).toBeLessThan(3.23);
    const contrastMore = {
      ...values,
      contrastMore: {
        ...values.contrastMore,
        dark: { ...values.contrastMore.dark, ...white },
      },
    };
    expect(measure(contrastMore, 'dark', 'contrast-more')[CHECK]).toBeLessThan(5.44);
  });

  it('measures the key in the tooltip too', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        dark: { ...values.themes.dark, 'glass-tint': 'rgba(255,255,255,1)' },
      },
    };
    expect(measure(patched, 'dark', 'default')[CHECK]).toBeLessThan(3.23);
  });

  it('is not the key hint of a SearchField, which is measured on its own (row 36)', () => {
    expect(measure(values, 'dark', 'default')['kbd-text']).toBe(3.31);
  });
});

describe('the grip of a movable Dialog (spec phase 6 §4.4)', () => {
  const CHECK = 'dialog-grip';

  it('is a check at 3:1', () => {
    expect(CHECKS[CHECK]).toBe(3);
  });

  // The numbers are the spec's: the lower of the grip at rest (`--flg-text-muted`) and while dragging
  // (`--flg-accent-text`), on the panel over the plain glass and over the page darkened by the scrim.
  it.each([
    ['light', 'default', 3.95],
    ['dark', 'default', 4.1],
    ['light', 'contrast-more', 5.95],
    ['dark', 'contrast-more', 9.29],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('passes everywhere, with no exception recorded', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(rows.filter((row) => row.check === CHECK).map((row) => row.status)).toEqual([
      'pass',
      'pass',
      'pass',
      'pass',
    ]);
    expect(KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK)).toEqual([]);
  });

  it('measures the grip while dragging too', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, 'accent-text': '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures the grip at rest too', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, 'text-muted': '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });
});

describe('the focus frame of a cell of a DataGrid (spec phase 6 §4.4)', () => {
  const CHECK = 'grid-cell-focus';

  it('is a check at 3:1', () => {
    expect(CHECKS[CHECK]).toBe(3);
  });

  // The numbers are the spec's: the 2px frame of `--flg-accent-solid` against the cell, which is on the
  // glass, on the hover row (`--flg-control-track`) or on a chosen row (`--flg-accent-subtle`). Under
  // contrast-more a row has no wash, so the frame is measured on the surface alone.
  it.each([
    ['light', 'default', 2.45],
    ['dark', 'default', 1.86],
    ['light', 'contrast-more', 6.07],
    ['dark', 'contrast-more', 7.42],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('records both themes as row 38, and passes in contrast-more', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(
      rows
        .filter((row) => row.check === CHECK)
        .map(({ theme, mode, status }) => [theme, mode, status]),
    ).toEqual([
      ['light', 'default', 'known-exception'],
      ['light', 'contrast-more', 'pass'],
      ['dark', 'default', 'known-exception'],
      ['dark', 'contrast-more', 'pass'],
    ]);
    expect(
      KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK).map(
        ({ row, theme, recorded }) => [row, theme, recorded],
      ),
    ).toEqual([
      [38, 'light', 2.45],
      [38, 'dark', 1.86],
    ]);
  });

  // The frame sits on three backgrounds and the lowest counts: a wash that is paler than the glass,
  // on a chosen row or under the pointer, would lower the number only if that row is measured.
  it('measures the frame on a chosen row too', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        dark: { ...values.themes.dark, 'accent-subtle': 'rgba(110,140,255,1)' },
      },
    };
    expect(measure(patched, 'dark', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures the frame on the row under the pointer too', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        dark: { ...values.themes.dark, 'control-track': 'rgba(110,140,255,1)' },
      },
    };
    expect(measure(patched, 'dark', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures the frame itself: the solid accent', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, 'accent-solid': '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });
});

describe('the line between the titles of a DataGrid that a column is resized by (spec phase 6 §4.4)', () => {
  const CHECK = 'grid-resize-line';

  it('is a check at 3:1', () => {
    expect(CHECKS[CHECK]).toBe(3);
  });

  // The thin line (`--flg-column-resize-line`, the muted text at 60%) and the bar of 3px in the solid accent
  // that the pointer makes of it, on the heading as the grid paints it: always the sticky one, so the
  // heading's background over the solid `data-grid-pin-bg`. (The approved numbers 2.78 and 2.02 were
  // measured on the mockup's glass heading.) With more contrast the line is the solid muted text.
  it.each([
    ['light', 'default', 2.89],
    ['dark', 'default', 3.27],
    ['light', 'contrast-more', 6.07],
    ['dark', 'contrast-more', 6.31],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('records light as row 39; dark and contrast-more pass', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(
      rows
        .filter((row) => row.check === CHECK)
        .map(({ theme, mode, status }) => [theme, mode, status]),
    ).toEqual([
      ['light', 'default', 'known-exception'],
      ['light', 'contrast-more', 'pass'],
      ['dark', 'default', 'pass'],
      ['dark', 'contrast-more', 'pass'],
    ]);
    expect(
      KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK).map(
        ({ row, theme, recorded }) => [row, theme, recorded],
      ),
    ).toEqual([[39, 'light', 2.89]]);
  });

  it('measures the line itself: the muted text, at 60%', () => {
    const patched = {
      ...values,
      derivedTokens: {
        ...values.derivedTokens,
        'column-resize-line': 'color-mix(in srgb, var(--flg-text-muted) 10%, transparent)',
      },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures the bar: the solid accent', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, 'accent-solid': '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures them on the heading: a lighter heading background lowers the number', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        dark: { ...values.themes.dark, 'control-bg-secondary': 'rgba(255,255,255,.9)' },
      },
    };
    expect(measure(patched, 'dark', 'default')[CHECK]).toBeLessThan(1.5);
  });
});

describe('the buttons on a title of a DataGrid: the column menu and the funnel (spec phase 6 §4.4)', () => {
  const CHECK = 'grid-head-icon';

  it('is a check at 3:1', () => {
    expect(CHECKS[CHECK]).toBe(3);
  });

  // The muted text of the icons at rest and the accent text of the funnel that filters, on the heading as the
  // grid paints it: always the sticky one, so its background (transparent in `lined`, `control-bg-secondary` in
  // `striped` and `minimal`) over the solid `data-grid-pin-bg`. The lowest of the four counts: the accent text in
  // light (the muted text alone was 7.65 there, and 7.65 and 8.87 in the two columns of contrast-more). (The
  // spec's 5.42 and 3.64 were measured on the glass of the mockup's heading; the grid's heading is always solid.)
  it.each([
    ['light', 'default', 5.95],
    ['dark', 'default', 6.41],
    ['light', 'contrast-more', 5.95],
    ['dark', 'contrast-more', 7.9],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('passes in the four cases, so it has no row of exceptions', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(rows.filter((row) => row.check === CHECK).map((row) => row.status)).toEqual([
      'pass',
      'pass',
      'pass',
      'pass',
    ]);
    expect(KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK)).toEqual([]);
  });

  it('measures the icon: the muted text', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, 'text-muted': '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures the funnel that filters: the accent text', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, 'accent-text': '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures it on the heading: a lighter heading background lowers the number', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        dark: { ...values.themes.dark, 'data-grid-pin-bg': 'rgba(255,255,255,1)' },
      },
    };
    expect(measure(patched, 'dark', 'default')[CHECK]).toBeLessThan(
      measure(values, 'dark', 'default')[CHECK],
    );
  });
});

describe('the funnel in the ring of a DataGrid that is empty because of its filter (spec phase 6 §4.4)', () => {
  const CHECK = 'grid-empty-icon';

  it('is a check at 3:1', () => {
    expect(CHECKS[CHECK]).toBe(3);
  });

  // The muted text on the track (`control-track`) laid on the surface: the ring is no part of a Table row.
  it.each([
    ['light', 'default', 4.1],
    ['dark', 'default', 3.36],
    ['light', 'contrast-more', 6.07],
    ['dark', 'contrast-more', 7.81],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('passes in the four cases, so it has no row of exceptions', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(rows.filter((row) => row.check === CHECK).map((row) => row.status)).toEqual([
      'pass',
      'pass',
      'pass',
      'pass',
    ]);
    expect(KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK)).toEqual([]);
  });

  it('measures the icon: the muted text', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, 'text-muted': '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures it on the ring: a darker track lowers the number', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        light: { ...values.themes.light, 'control-track': 'rgba(0,0,0,.6)' },
      },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(
      measure(values, 'light', 'default')[CHECK],
    );
  });
});

describe('the match of a search in a DataGrid (spec phase 6 §4.4)', () => {
  const CHECK = 'grid-search-match';

  it('is a check at 4.5:1', () => {
    expect(CHECKS[CHECK]).toBe(4.5);
  });

  // The text of the mark on the mark, which is a wash laid on the surface and on a chosen row.
  it.each([
    ['light', 'default', 7.46],
    ['dark', 'default', 5.01],
    ['light', 'contrast-more', 6.28],
    ['dark', 'contrast-more', 8.15],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('passes in the four cases, so it has no row of exceptions', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(rows.filter((row) => row.check === CHECK).map((row) => row.status)).toEqual([
      'pass',
      'pass',
      'pass',
      'pass',
    ]);
    expect(KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK)).toEqual([]);
  });

  it('measures the text of the match', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, 'highlight-text': '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures the wash of the mark, which is the one of a chosen row: a lighter wash lowers the number', () => {
    // `highlight-bg` is `accent-subtle`, which a chosen row has too, so one token moves both marks.
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        dark: { ...values.themes.dark, 'accent-subtle': 'rgba(255,255,255,.9)' },
      },
    };
    expect(measure(patched, 'dark', 'default')[CHECK]).toBeLessThan(
      measure(values, 'dark', 'default')[CHECK],
    );
  });
});

describe('the chips of the group panel in a DataGrid (spec phase 6 §4.4)', () => {
  it('has a check for the text at 4.5:1 and one for the icons at 3:1', () => {
    expect(CHECKS['grid-chip-text']).toBe(4.5);
    expect(CHECKS['grid-chip-icon']).toBe(3);
  });

  // The track of the chip laid on the tray, which is laid on the surface.
  it.each([
    ['light', 'default', 10.84, 5.55],
    ['dark', 'default', 4.55, 3.02],
    ['light', 'contrast-more', 12.12, 6.2],
    ['dark', 'contrast-more', 8.85, 6.49],
  ] as const)('measures %s, %s mode: %s and %s', (theme, mode, text, icon) => {
    const measured = measure(values, theme, mode);
    expect(measured['grid-chip-text']).toBe(text);
    expect(measured['grid-chip-icon']).toBe(icon);
  });

  it('passes in the four cases, so it has no row of exceptions', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    for (const check of ['grid-chip-text', 'grid-chip-icon']) {
      expect(rows.filter((row) => row.check === check).map((row) => row.status)).toEqual([
        'pass',
        'pass',
        'pass',
        'pass',
      ]);
      expect(KNOWN_EXCEPTIONS.filter((exception) => exception.check === check)).toEqual([]);
    }
  });

  it('measures the track of the chip: a darker one lowers the text and the icons', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        light: { ...values.themes.light, 'control-track': 'rgba(0,0,0,.7)' },
      },
    };
    const was = measure(values, 'light', 'default');
    const now = measure(patched, 'light', 'default');
    expect(now['grid-chip-text']).toBeLessThan(was['grid-chip-text']);
    expect(now['grid-chip-icon']).toBeLessThan(was['grid-chip-icon']);
  });
});

describe('the operator button of a filter cell in a DataGrid (spec phase 6 §4.4)', () => {
  const CHECK = 'grid-filter-operator';

  it('is a check at 3:1', () => {
    expect(CHECKS[CHECK]).toBe(3);
  });

  // The glyph is the muted text on the field (`control-bg`, laid on the surface), and the accent text on the
  // wash of the accent (`accent-subtle`) that a column that filters has, laid on that field.
  it.each([
    ['light', 'default', 4.81],
    ['dark', 'default', 3.37],
    ['light', 'contrast-more', 5.07],
    ['dark', 'contrast-more', 6.37],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('passes in the four cases, so it has no row of exceptions', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(rows.filter((row) => row.check === CHECK).map((row) => row.status)).toEqual([
      'pass',
      'pass',
      'pass',
      'pass',
    ]);
    expect(KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK)).toEqual([]);
  });

  it('measures the muted glyph on the field', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, 'text-muted': '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });

  it('measures the accent glyph on its wash: a stronger wash lowers the number', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        light: { ...values.themes.light, 'accent-subtle': 'rgba(0,0,0,.9)' },
      },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(
      measure(values, 'light', 'default')[CHECK],
    );
  });
});

describe('the invalid cell of a DataGrid being edited (spec phase 6 §4.4)', () => {
  const CHECK = 'grid-edit-invalid';

  it('is a check at 3:1', () => {
    expect(CHECKS[CHECK]).toBe(3);
  });

  // The numbers are the spec's: the 2px `--flg-danger` frame, and the 14px icon of the tooltip, against
  // the editor's background (`--flg-control-bg` on the glass).
  it.each([
    ['light', 'default', 5.98],
    ['dark', 'default', 5.65],
    ['light', 'contrast-more', 8.16],
    ['dark', 'contrast-more', 11.8],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('passes in every theme and mode, with no known exception', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(rows.filter((row) => row.check === CHECK).map((row) => row.status)).toEqual([
      'pass',
      'pass',
      'pass',
      'pass',
    ]);
    expect(KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK)).toEqual([]);
  });

  it('measures the frame on the editor: a danger colour as pale as the field fails it', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, danger: '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });
});

describe('the marks of the batch mode of a DataGrid (spec phase 6 §4.4)', () => {
  it('has the changed frame at 3:1 and the five text pairs at 4.5:1, the pencil at 3:1', () => {
    expect(CHECKS['grid-changed-frame']).toBe(3);
    for (const check of [
      'grid-new-row-text',
      'grid-wash-badge',
      'grid-deleted-text',
      'grid-deleted-badge',
      'grid-savebar',
    ] as const) {
      expect(CHECKS[check]).toBe(4.5);
    }
    expect(CHECKS['grid-savebar-icon']).toBe(3);
    // The ring of the bar's buttons on its fill is a focus indicator: 3:1 as row 2's.
    expect(CHECKS['grid-savebar-focus']).toBe(3);
  });

  // The numbers are the script's, rounded down; the spec's §4.4 and §4.9 carry the same ones.
  it.each([
    ['grid-changed-frame', 2.69, 2.11, 6.07, 7.42],
    ['grid-new-row-text', 3.49, 3.78, 5.95, 9.29],
    ['grid-wash-badge', 3.04, 3.44, 4.94, 7.31],
    ['grid-deleted-text', 3.97, 3.16, 7.65, 10.43],
    ['grid-deleted-badge', 2.71, 2.83, 4.94, 7.31],
    ['grid-savebar', 8.54, 5.76, 12.42, 11.19],
    ['grid-savebar-icon', 3.4, 3.76, 4.94, 7.31],
    ['grid-savebar-focus', 1.18, 1.19, 5.05, 5.84],
  ] as const)('measures %s: %s, %s, then %s, %s under contrast-more', (check, ...numbers) => {
    expect([
      measure(values, 'light', 'default')[check],
      measure(values, 'dark', 'default')[check],
      measure(values, 'light', 'contrast-more')[check],
      measure(values, 'dark', 'contrast-more')[check],
    ]).toEqual(numbers);
  });

  it('records the five that are under their threshold as exceptions and passes the bar', () => {
    const { findings } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(findings).toEqual([]);
    const recorded = (check: string) =>
      KNOWN_EXCEPTIONS.filter((exception) => exception.check === check).map((one) => [
        one.row,
        one.theme,
        one.recorded,
      ]);
    expect(recorded('grid-changed-frame')).toEqual([
      [41, 'light', 2.69],
      [41, 'dark', 2.11],
    ]);
    expect(recorded('grid-new-row-text')).toEqual([
      [42, 'light', 3.49],
      [42, 'dark', 3.78],
    ]);
    expect(recorded('grid-wash-badge')).toEqual([
      [42, 'light', 3.04],
      [42, 'dark', 3.44],
    ]);
    expect(recorded('grid-deleted-text')).toEqual([
      [43, 'light', 3.97],
      [43, 'dark', 3.16],
    ]);
    expect(recorded('grid-deleted-badge')).toEqual([
      [43, 'light', 2.71],
      [43, 'dark', 2.83],
    ]);
    expect(recorded('grid-savebar')).toEqual([]);
    expect(recorded('grid-savebar-icon')).toEqual([]);
    // The ring of the buttons of the bar is under 3:1 in the default theme, as row 2's ring is on the surface.
    expect(recorded('grid-savebar-focus')).toEqual([
      [2, 'light', 1.18],
      [2, 'dark', 1.19],
    ]);
  });

  it('measures the frame on the wash: a stronger accent wash lowers the number', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        light: { ...values.themes.light, 'accent-solid': 'rgba(0,0,0,.2)' },
      },
    };
    expect(measure(patched, 'light', 'default')['grid-changed-frame']).toBeLessThan(
      measure(values, 'light', 'default')['grid-changed-frame'],
    );
  });

  it('measures the deleted row on its red wash: a bolder wash lowers the number', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        light: { ...values.themes.light, danger: '#000000' },
      },
    };
    expect(measure(patched, 'light', 'default')['grid-deleted-text']).toBeLessThan(
      measure(values, 'light', 'default')['grid-deleted-text'],
    );
  });

  it('measures the focus ring of the bar on its fill: a bolder fill lowers the number', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        light: { ...values.themes.light, 'accent-subtle': 'rgba(68,102,242,.45)' },
      },
    };
    expect(measure(patched, 'light', 'default')['grid-savebar-focus']).toBeLessThan(
      measure(values, 'light', 'default')['grid-savebar-focus'],
    );
  });

  it('measures the text of the bar on its fill', () => {
    const patched = {
      ...values,
      themes: { ...values.themes, light: { ...values.themes.light, text: '#ffffff' } },
    };
    expect(measure(patched, 'light', 'default')['grid-savebar']).toBeLessThan(1.5);
  });
});

describe('the TimePicker in the shared rows (spec phase 7 §4.4)', () => {
  const d = (row: number) => KNOWN_EXCEPTIONS.find((e) => e.row === row)!.description;

  it('names the TimePicker in the rows it shares (spec phase 7 §4.4)', () => {
    expect(d(1)).toContain('the frame of a TimePicker');
    expect(d(6)).toContain('the AM/PM of a time in the list of a TimePicker');
    expect(d(8)).toContain('a time in the list of a TimePicker');
    expect(d(9)).toContain('the AM/PM of the highlighted time in the list of a TimePicker');
    expect(d(12)).toContain('the AM/PM of a time in the list of a TimePicker under the pointer');
  });

  it('names the DateTimePicker in the rows it shares (spec phase 7 §4.4)', () => {
    expect(d(1)).toContain('the frame of a DateTimePicker');
    expect(d(2)).toContain('the highlighted time of the time column of a DateTimePicker');
    expect(d(6)).toContain('the AM/PM of a time in the time column of a DateTimePicker');
    expect(d(8)).toContain('a time in the time column of a DateTimePicker');
    expect(d(9)).toContain(
      'the AM/PM of the highlighted time in the time column of a DateTimePicker',
    );
    expect(d(12)).toContain(
      'the AM/PM of a time in the time column of a DateTimePicker under the pointer',
    );
  });

  it('names the DateRangePicker and a Calendar of two months in the rows they share (spec phase 7 §4.4)', () => {
    expect(d(1)).toContain('the frame of a DateRangePicker');
    expect(d(1)).toContain('the border of a preset chip of a DateRangePicker');
    expect(d(2)).toContain(
      'the highlighted preset of the presets column of a DateRangePicker while it has the keyboard focus',
    );
    expect(d(2)).toContain('a preset chip of a DateRangePicker');
    expect(d(3)).toContain(
      'the 2px accent bar under the input of a DateRangePicker that the next press on its calendar sets',
    );
    expect(d(6)).toContain('the weekday rows of both months of a Calendar with two months');
    expect(d(7)).toContain(
      'the text and the check of the chosen preset of a DateRangePicker, in its column and on its chip',
    );
    expect(d(8)).toContain('the highlighted preset of the presets column of a DateRangePicker');
    expect(d(8)).toContain(
      'the background of the chosen preset and of the chosen chip of a DateRangePicker',
    );
    expect(d(14)).toContain('the border of the chosen preset chip of a DateRangePicker');
  });
});

describe('the MonthPicker in the shared rows (spec phase 7 §4.4)', () => {
  const d = (row: number) => KNOWN_EXCEPTIONS.find((e) => e.row === row)!.description;

  it('names the MonthPicker in the rows it shares (spec phase 7 §4.4)', () => {
    expect(d(1)).toContain('the frame of a MonthPicker');
    expect(d(2)).toContain('a month of a MonthPicker');
    expect(d(4)).toContain('the chosen month of a MonthPicker');
    expect(d(5)).toContain(
      'the chosen month of a MonthPicker, and the filled stars of a Rating, against the surface',
    );
    expect(d(14)).toContain('the 1px inner edge of the current month of a MonthPicker');
  });
});

describe('the preset chip of a DateRangePicker (spec phase 7 §4.4)', () => {
  const CHECK = 'date-preset-chip';

  it('is a check at 4.5:1', () => {
    expect(CHECKS[CHECK]).toBe(4.5);
  });

  // The numbers are the spec's: the text of a chip that is not chosen on its background
  // (`--flg-control-bg-secondary`), laid on the popup, which is a Surface.
  it.each([
    ['light', 'default', 13.63],
    ['dark', 'default', 5.81],
    ['light', 'contrast-more', 15.3],
    ['dark', 'contrast-more', 12.09],
  ] as const)('measures %s, %s mode: %s', (theme, mode, expected) => {
    expect(measure(values, theme, mode)[CHECK]).toBe(expected);
  });

  it('passes everywhere, with no exception recorded', () => {
    const { rows } = evaluate(values, KNOWN_EXCEPTIONS);
    expect(rows.filter((row) => row.check === CHECK).map((row) => row.status)).toEqual([
      'pass',
      'pass',
      'pass',
      'pass',
    ]);
    expect(KNOWN_EXCEPTIONS.filter((exception) => exception.check === CHECK)).toEqual([]);
  });

  it('measures the text of the chip on its background', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        light: { ...values.themes.light, 'control-bg-secondary': '#0b1020' },
      },
    };
    expect(measure(patched, 'light', 'default')[CHECK]).toBeLessThan(1.5);
  });
});

describe('the empty star of a Rating (spec phase 8 §4.4)', () => {
  it('is a 3:1 check', () => {
    expect(CHECKS['rating-empty-star']).toBe(3);
  });
  it('measures 2.88, 2.62, then 7.65, 9.13 under contrast-more', () => {
    expect([
      measure(values, 'light', 'default')['rating-empty-star'],
      measure(values, 'dark', 'default')['rating-empty-star'],
      measure(values, 'light', 'contrast-more')['rating-empty-star'],
      measure(values, 'dark', 'contrast-more')['rating-empty-star'],
    ]).toEqual([2.88, 2.62, 7.65, 9.13]);
  });
  it('measures the outline on the glass inside the star too', () => {
    const patched = {
      ...values,
      themes: {
        ...values.themes,
        light: { ...values.themes.light, 'control-bg': values.themes.light['text-muted']! },
      },
    };
    expect(measure(patched, 'light', 'default')['rating-empty-star']).toBeLessThan(1.5);
  });
  it('records row 46 in both themes and passes everything else', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
    expect(
      KNOWN_EXCEPTIONS.filter((e) => e.check === 'rating-empty-star').map((e) => [
        e.row,
        e.theme,
        e.recorded,
      ]),
    ).toEqual([
      [46, 'light', 2.88],
      [46, 'dark', 2.62],
    ]);
  });
});

describe('the band of a DescriptionList inset (spec phase 8 §4.4, row 44)', () => {
  it.each([
    ['description-band-text-muted', [4.48, 3.64, 7.65, 10.43]],
    ['description-band-link', [3.48, 3.79, 5.95, 9.29]],
    ['description-band-badge', [3.03, 3.3, 4.94, 7.31]],
  ] as const)('measures %s, on the surface itself under contrast-more', (check, expected) => {
    expect(CHECKS[check]).toBe(4.5);
    expect([
      measure(values, 'light', 'default')[check],
      measure(values, 'dark', 'default')[check],
      measure(values, 'light', 'contrast-more')[check],
      measure(values, 'dark', 'contrast-more')[check],
    ]).toEqual(expected);
  });
  it('records row 44 in both themes and passes everything else', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
    expect(
      KNOWN_EXCEPTIONS.filter((e) => e.row === 44).map((e) => [e.check, e.theme, e.recorded]),
    ).toEqual([
      ['description-band-text-muted', 'light', 4.48],
      ['description-band-text-muted', 'dark', 3.64],
      ['description-band-link', 'light', 3.48],
      ['description-band-link', 'dark', 3.79],
      ['description-band-badge', 'light', 3.03],
      ['description-band-badge', 'dark', 3.3],
    ]);
  });
});

describe('the bands of a row that holds an InlineEdit (spec phase 8 §4.4, row 45)', () => {
  it.each([
    ['inline-edit-hover-link', [3.19, 3.42, 5.95, 9.29]],
    ['inline-edit-saved-text-muted', [4.29, 3.1, 7.65, 10.43]],
    ['inline-edit-saved-link', [3.33, 3.09, 5.95, 9.29]],
    ['inline-edit-saved-badge', [2.91, 2.79, 4.94, 7.31]],
  ] as const)('measures %s, on the surface itself under contrast-more', (check, expected) => {
    expect(CHECKS[check]).toBe(4.5);
    expect([
      measure(values, 'light', 'default')[check],
      measure(values, 'dark', 'default')[check],
      measure(values, 'light', 'contrast-more')[check],
      measure(values, 'dark', 'contrast-more')[check],
    ]).toEqual(expected);
  });
  it('records row 45 in both themes and passes everything else', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
    expect(
      KNOWN_EXCEPTIONS.filter((e) => e.row === 45).map((e) => [e.check, e.theme, e.recorded]),
    ).toEqual([
      ['inline-edit-hover-link', 'light', 3.19],
      ['inline-edit-hover-link', 'dark', 3.42],
      ['inline-edit-saved-text-muted', 'light', 4.29],
      ['inline-edit-saved-text-muted', 'dark', 3.1],
      ['inline-edit-saved-link', 'light', 3.33],
      ['inline-edit-saved-link', 'dark', 3.09],
      ['inline-edit-saved-badge', 'light', 2.91],
      ['inline-edit-saved-badge', 'dark', 2.79],
    ]);
  });
});

describe('the marks and the group pill of a Timeline (spec phase 8 §4.4)', () => {
  it.each([
    ['timeline-mark-icon', 3, [3.4, 3.36, 4.94, 7.31]],
    ['timeline-group-pill', 4.5, [14.61, 13.77, 14.94, 14.23]],
  ] as const)('measures %s', (check, threshold, expected) => {
    expect(CHECKS[check]).toBe(threshold);
    expect([
      measure(values, 'light', 'default')[check],
      measure(values, 'dark', 'default')[check],
      measure(values, 'light', 'contrast-more')[check],
      measure(values, 'dark', 'contrast-more')[check],
    ]).toEqual(expected);
  });
  it('passes everywhere, so no row of §4.9 is added', () => {
    expect(KNOWN_EXCEPTIONS.some((e) => e.check.startsWith('timeline-'))).toBe(false);
  });
});

describe('the Timeline in the shared rows (spec phase 8 §4.4)', () => {
  const d = (row: number) => KNOWN_EXCEPTIONS.find((e) => e.row === row)!.description;
  it('names the Timeline in the rows it shares', () => {
    expect(d(4)).toContain('the icon on the `accent` tile of a Timeline `cards`');
    expect(d(6)).toContain(
      'in a Timeline the time, the line under the title, the label of a group of `rail`, the day line of `gutter` and the title of an upcoming item',
    );
    expect(d(12)).toContain(
      'the day line and the line under the title of a Timeline `gutter` item under the pointer, and the time and the title of an upcoming one',
    );
    expect(d(30)).toContain(
      'the dashed edge of an upcoming item of a Timeline: its mark in `rail` and `gutter`, its tile and its card in `cards`',
    );
    expect(d(32)).toContain('of a Badge in a Timeline `gutter` item under the pointer');
    expect(d(45)).toContain('a link in the content of a Timeline `gutter` item under the pointer');
  });
});

describe('the cards of a Kanban (spec phase 9 §4.4)', () => {
  it.each([
    ['kanban-card-text-muted', 4.5, [7.48, 7.02, 7.65, 10.43]],
    ['kanban-card-status-text', 4.5, [7.91, 12.97, 8.09, 13.4]],
    ['kanban-card-badge', 4.5, [4.84, 7.05, 4.94, 7.31]],
    ['kanban-card-hover-text-muted', 4.5, [7.85, 5.67, 7.65, 10.43]],
    ['kanban-card-hover-badge', 4.5, [5.06, 5.31, 4.94, 7.31]],
    ['kanban-card-current-title', 4.5, [4.84, 7.05, 14.94, 14.23]],
    ['kanban-card-current-text-muted', 4.5, [6.22, 5.88, 7.65, 10.43]],
    ['kanban-card-current-badge', 4.5, [4.09, 5.55, 4.94, 7.31]],
    ['kanban-card-current-outline', 3, [3.73, 3.29, 6.07, 7.42]],
    ['kanban-card-rating', 3, [3.57, 3.9, 6.07, 7.42]],
  ] as const)('measures %s', (check, threshold, expected) => {
    expect(CHECKS[check]).toBe(threshold);
    expect([
      measure(values, 'light', 'default')[check],
      measure(values, 'dark', 'default')[check],
      measure(values, 'light', 'contrast-more')[check],
      measure(values, 'dark', 'contrast-more')[check],
    ]).toEqual(expected);
  });
  it('records row 47 in light only and passes everything else', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
    expect(
      KNOWN_EXCEPTIONS.filter((e) => e.row === 47).map((e) => [e.check, e.theme, e.recorded]),
    ).toEqual([['kanban-card-current-badge', 'light', 4.09]]);
    expect(KNOWN_EXCEPTIONS.filter((e) => e.row > 49)).toEqual([]);
  });
});

describe('the Kanban in the shared rows (spec phase 9 §4.4)', () => {
  const d = (row: number) => KNOWN_EXCEPTIONS.find((e) => e.row === row)!.description;
  it('names the Kanban in the rows it shares', () => {
    expect(d(2)).toContain(
      'on a card of a Kanban, the collapse button of a column and the strip of a collapsed column',
    );
    expect(d(6)).toContain(
      'in a Kanban the count and the summary of a column, the words and the icon of an empty column, the count and the icon of a collapsed column, and the `ghost` buttons of the head and the foot of a column at rest',
    );
    expect(d(12)).toContain(
      'the count on the strip of a collapsed Kanban column under the pointer (dark)',
    );
    expect(d(14)).toContain('the 1.5px outline of the current card of a Kanban');
    expect(d(19)).toBe(
      'Dashed edge of a FileUpload zone, and of the box of an empty column of a Kanban, against the surface',
    );
    expect(d(47)).toBe(
      'The text of a Badge on the current card of a Kanban (`--flg-selected-bg` over the solid tint of the card)',
    );
  });
});

describe('moving the cards of a Kanban (spec phase 9 §4.4)', () => {
  it.each([
    ['kanban-touch-handle', 3, [5.93, 5.67, 6.07, 7.81]],
    ['kanban-card-moved-text-muted', 4.5, [6.09, 6.13, 7.65, 10.43]],
    ['kanban-card-moved-badge', 4.5, [4.01, 5.84, 4.94, 7.31]],
    ['kanban-target-text-muted', 4.5, [4.63, 3.86, 7.65, 10.43]],
    ['kanban-target-badge', 4.5, [3.13, 3.52, 4.94, 7.31]],
    ['kanban-target-outline', 3, [2.77, 2.15, 6.07, 7.42]],
    ['kanban-slot-edge', 3, [2.59, 2.06, 5.49, 6.6]],
    ['kanban-refusal-label', 4.5, [14.61, 13.77, 14.94, 14.23]],
    ['kanban-refusal-icon', 3, [7.98, 13.05, 8.16, 13.48]],
  ] as const)('measures %s', (check, threshold, expected) => {
    expect(CHECKS[check]).toBe(threshold);
    expect([
      measure(values, 'light', 'default')[check],
      measure(values, 'dark', 'default')[check],
      measure(values, 'light', 'contrast-more')[check],
      measure(values, 'dark', 'contrast-more')[check],
    ]).toEqual(expected);
  });
  it('records rows 48 and 49 and passes everything else', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
    const rows = (row: number) =>
      KNOWN_EXCEPTIONS.filter((e) => e.row === row).map((e) => [e.check, e.theme, e.recorded]);
    expect(rows(48)).toEqual([
      ['kanban-card-moved-badge', 'light', 4.01],
      ['kanban-target-text-muted', 'dark', 3.86],
      ['kanban-target-badge', 'light', 3.13],
      ['kanban-target-badge', 'dark', 3.52],
    ]);
    expect(rows(49)).toEqual([
      ['kanban-target-outline', 'light', 2.77],
      ['kanban-target-outline', 'dark', 2.15],
      ['kanban-slot-edge', 'light', 2.59],
      ['kanban-slot-edge', 'dark', 2.06],
    ]);
  });
  it('names the new places in rows 2 and 14', () => {
    const d = (row: number) => KNOWN_EXCEPTIONS.find((e) => e.row === row)!.description;
    expect(d(2)).toContain('the handle of a card of a Kanban');
    expect(d(14)).toContain(
      'the 2px outline of a column or a strip of a Kanban that a card is dragged over',
    );
  });
});
