import { transform } from 'lightningcss';
import { describe, expect, it } from 'vitest';
import { spring } from '../../src/styles/theme/spring';
import * as values from '../../src/styles/theme/values';
import { buildAaOverrideSnippet, buildSimulateCss, buildThemeCss, SEL } from './theme-css';

/** Declarations inside the first `selector {` block found after `after`. Blocks hold no nested braces. */
function blockBody(css: string, selector: string, after: string): string {
  const from = css.indexOf(after);
  if (from < 0) throw new Error(`Anchor not found: ${after}`);
  const open = css.indexOf(`${selector} {`, from);
  if (open < 0) throw new Error(`Block not found: ${selector} after ${after}`);
  const start = css.indexOf('{', open) + 1;
  return css
    .slice(start, css.indexOf('}', start))
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .join('\n');
}

const parses = (css: string) =>
  transform({ filename: 'test.css', code: Buffer.from(css), errorRecovery: false });

// Spec §4.3, copied verbatim from the approved mockups. Changing these needs the owner's approval.
const MOCKUP: Record<values.ThemeName, Record<string, string>> = {
  light: {
    'glass-tint': 'rgba(250,251,255,.70)',
    'glass-blur': '30px',
    'glass-saturate': '120%',
    'glass-border':
      'linear-gradient(135deg, rgba(68,102,242,.55), rgba(60,180,235,.35) 50%, rgba(255,255,255,.95))',
    'glass-noise':
      "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='.05'/%3E%3C/svg%3E\")",
    'glass-shadow': '0 2px 4px rgba(0,0,0,.04), 0 12px 34px rgba(60,95,210,.18)',
    text: '#1f2433',
    'text-muted': '#4a5164',
    'accent-start': '#4466f2',
    'accent-end': '#1676b0',
    'accent-solid': '#4466f2',
    'accent-text': '#2f55d8',
    'accent-subtle': 'linear-gradient(135deg, rgba(68,102,242,.14), rgba(22,118,176,.14))',
    'on-accent': '#ffffff',
    glow: '0 4px 14px rgba(68,102,242,.35)',
    'focus-ring': '0 0 0 3px rgba(68,102,242,.18), 0 0 12px rgba(60,180,235,.28)',
    'control-bg': 'rgba(255,255,255,.85)',
    'control-bg-secondary': 'rgba(255,255,255,.70)',
    'control-border': 'rgba(31,36,51,.14)',
    'control-track': 'rgba(31,36,51,.12)',
    'control-thumb': '#ffffff',
    'skeleton-shine': 'rgba(255,255,255,.75)',
    'list-card-shadow': '0 1px 2px #0000000a, 0 6px 16px #3c5fd21f',
    'list-card-shadow-hover': '0 2px 4px #0000000f, 0 12px 26px #3c5fd238',
    'list-card-hover-bg': 'var(--flg-control-bg)',
    'dialog-lift-shadow': '0 6px 14px rgba(0,0,0,.08), 0 36px 80px rgba(60,95,210,.45)',
    'indicator-accent': 'var(--flg-accent-solid)',
    'data-grid-pin-shadow': 'color-mix(in srgb, var(--flg-text) 20%, transparent)',
    scrim: 'rgba(15,20,40,.28)',
  },
  dark: {
    'glass-tint': 'rgba(22,26,44,.62)',
    'glass-blur': '24px',
    'glass-saturate': '130%',
    'glass-border':
      'linear-gradient(135deg, rgba(120,140,255,.45), rgba(80,200,255,.25), rgba(255,255,255,.06))',
    'glass-noise': 'none',
    'glass-shadow': '0 12px 40px rgba(0,0,0,.45)',
    text: '#e6e9f5',
    'text-muted': 'rgba(230,233,245,.68)',
    'accent-start': '#5b7cff',
    'accent-end': '#46b8f0',
    'accent-solid': 'rgba(110,150,255,.75)',
    'accent-text': '#a9bcff',
    'accent-subtle': 'rgba(110,140,255,.16)',
    'on-accent': '#ffffff',
    glow: '0 0 12px rgba(80,150,255,.28)',
    'focus-ring': '0 0 0 3px rgba(110,150,255,.18), 0 0 10px rgba(110,150,255,.18)',
    'control-bg': 'rgba(255,255,255,.05)',
    'control-bg-secondary': 'rgba(255,255,255,.06)',
    'control-border': 'rgba(255,255,255,.11)',
    'control-track': 'rgba(255,255,255,.10)',
    'control-thumb': '#ffffff',
    'skeleton-shine': 'rgba(255,255,255,.12)',
    'list-card-shadow': '0 6px 18px #00000047',
    'list-card-shadow-hover': '0 12px 28px #00000073',
    'list-card-hover-bg': 'var(--flg-control-track)',
    'dialog-lift-shadow': '0 8px 18px rgba(0,0,0,.45), 0 40px 90px rgba(0,0,0,.85)',
    'indicator-accent': 'color-mix(in srgb, var(--flg-accent-start) 78%, #000)',
    'data-grid-pin-shadow': 'color-mix(in srgb, #000 62%, transparent)',
    scrim: 'rgba(0,0,0,.45)',
  },
};

describe('theme values', () => {
  it.each(['light', 'dark'] as const)(
    'keeps every %s mockup token exactly as approved',
    (theme) => {
      for (const [name, value] of Object.entries(MOCKUP[theme])) {
        expect(values.themes[theme][name], name).toBe(value);
      }
    },
  );

  // A derived token is the same in both themes, so it has no row in MOCKUP, which is per theme. The line
  // between the titles of a DataGrid is the approved 60% of the muted text, and solid with more contrast.
  it('keeps the line between the titles of a grid as approved (mockup C1)', () => {
    expect(values.derivedTokens['column-resize-line']).toBe(
      'color-mix(in srgb, var(--flg-text-muted) 60%, transparent)',
    );
    expect(values.contrastMore.shared['column-resize-line']).toBe('var(--flg-text-muted)');
  });

  it('keeps the type scale with lg and 2xl, and leaves xl free (spec phase 8 §4.2)', () => {
    expect(values.baseTokens['text-lg']).toBe('1.25rem');
    expect(values.baseTokens['text-2xl']).toBe('1.75rem');
    expect(values.baseTokens['text-xl']).toBeUndefined();
  });

  it('defines the same token names for light and dark', () => {
    expect(Object.keys(values.themes.dark).sort()).toEqual(Object.keys(values.themes.light).sort());
  });

  it('overrides for dark every token that contrast-more overrides for light', () => {
    for (const name of Object.keys(values.contrastMore.light)) {
      expect(values.contrastMore.dark, name).toHaveProperty(name);
    }
  });
});

describe('buildThemeCss', () => {
  const css = buildThemeCss();

  it('produces valid CSS', () => {
    expect(() => parses(css)).not.toThrow();
  });

  it('keeps the outline of an empty star of a Rating as approved (mockup S2), solid with more contrast', () => {
    expect(values.derivedTokens['rating-empty']).toBe(
      'color-mix(in srgb, var(--flg-text-muted) 70%, transparent)',
    );
    expect(values.contrastMore.shared['rating-empty']).toBe('var(--flg-text-muted)');
    expect(css).toContain('--flg-rating-empty: var(--flg-text-muted);');
  });

  it('wraps tokens, themes and preferences in the flg layers', () => {
    expect(css).toContain('@layer flg.tokens {');
    expect(css).toContain('@layer flg.theme {');
    expect(css).toContain('@layer flg.preferences {');
  });

  it('declares derived tokens on every theme root, not only :root', () => {
    const body = blockBody(css, SEL.everyThemeRoot, '@layer flg.theme');
    expect(body).toContain(
      '--flg-glass-filter: blur(var(--flg-glass-blur)) saturate(var(--flg-glass-saturate));',
    );
    expect(body).toContain('--flg-focus-outline-color: transparent;');
  });

  it('gives OS dark mode exactly the explicit dark tokens', () => {
    expect(blockBody(css, SEL.autoDark, '@media (prefers-color-scheme: dark)')).toBe(
      blockBody(css, SEL.dark, '@layer flg.theme'),
    );
  });

  it.each(['@supports not (', '@media (prefers-reduced-transparency: reduce)'])(
    'applies the solid fallback to nested theme roots under %s',
    (anchor) => {
      const body = blockBody(css, SEL.everyThemeRoot, anchor);
      expect(body).toContain('--flg-glass-tint: var(--flg-glass-tint-solid);');
      expect(body).toContain('--flg-glass-filter: none;');
    },
  );

  it('applies the shared contrast-more overrides to nested theme roots too', () => {
    const body = blockBody(css, SEL.everyThemeRoot, '@media (prefers-contrast: more) {');
    expect(body).toContain('--flg-glass-filter: none;');
    for (const [name, value] of Object.entries(values.contrastMore.shared)) {
      expect(body).toContain(`--flg-${name}: ${value};`);
    }
  });

  it('gives each theme its own opaque contrast-more tint', () => {
    const anchor = '@media (prefers-contrast: more) {';
    expect(blockBody(css, SEL.light, anchor)).toContain('--flg-glass-tint: rgb(250,251,255);');
    expect(blockBody(css, SEL.dark, anchor)).toContain('--flg-glass-tint: rgb(22,26,44);');
  });

  it('gives OS dark mode the dark contrast-more overrides', () => {
    expect(
      blockBody(
        css,
        SEL.autoDark,
        '@media (prefers-contrast: more) and (prefers-color-scheme: dark)',
      ),
    ).toBe(blockBody(css, SEL.dark, '@media (prefers-contrast: more) {'));
  });
});

describe('motion', () => {
  const css = buildThemeCss();

  it('pins the values of the approved mockup', () => {
    expect(values.motion.soft).toEqual({
      'duration-fast': '160ms',
      'duration-normal': '300ms',
      'duration-exit': '180ms',
      'duration-count': '550ms',
      stagger: '26ms',
      ease: 'cubic-bezier(0.2, 0, 0, 1)',
      'ease-spring': spring(0.76),
      'ease-spring-fade': spring(0.76, 1),
      'ease-exit': 'cubic-bezier(0.4, 0, 1, 1)',
      'motion-shift': '14px',
      'motion-scale': '0.92',
      'press-scale': '0.965',
    });
    // The two curves that are the same in both levels are inherited from the root.
    expect(values.motion.lively).toEqual({
      'duration-fast': '240ms',
      'duration-normal': '520ms',
      'duration-exit': '240ms',
      'duration-count': '1100ms',
      stagger: '65ms',
      'ease-spring': spring(0.48),
      'ease-spring-fade': spring(0.48, 1),
      'motion-shift': '30px',
      'motion-scale': '0.8',
      'press-scale': '0.92',
    });
  });

  it('writes soft on the root and each level on any element', () => {
    expect(blockBody(css, SEL.soft, '@layer flg.tokens')).toContain(
      '--flg-duration-normal: 300ms;',
    );
    expect(blockBody(css, SEL.lively, '@layer flg.tokens')).toContain(
      '--flg-duration-normal: 520ms;',
    );
    expect(SEL.soft).toBe(':root, [data-flg-motion="soft"]');
    expect(SEL.lively).toBe('[data-flg-motion="lively"]');
  });

  it('stops every level under prefers-reduced-motion, unless the page opts out', () => {
    expect(SEL.reducedMotion).toBe(
      ":root:is(:not([data-flg-motion-always]), [data-flg-motion-always='false']), " +
        ":root:is(:not([data-flg-motion-always]), [data-flg-motion-always='false']) [data-flg-motion]",
    );
    const body = blockBody(css, SEL.reducedMotion, '@media (prefers-reduced-motion: reduce)');
    for (const line of [
      '--flg-duration-fast: 0ms;',
      '--flg-duration-normal: 0ms;',
      '--flg-duration-exit: 0ms;',
      '--flg-duration-count: 0ms;',
      '--flg-stagger: 0ms;',
      '--flg-motion-shift: 0px;',
      '--flg-motion-scale: 1;',
      '--flg-press-scale: 1;',
      '--flg-spinner-duration: 2400ms;',
    ]) {
      expect(body).toContain(line);
    }
  });
});

describe('spring', () => {
  const points = (css: string) => css.slice('linear('.length, -1).split(', ').map(Number);
  it.each([
    [0.76, 1.025],
    [0.48, 1.179],
  ])('damping %s starts at 0, passes 1 up to %s and lands at 1', (damping, peak) => {
    const list = points(spring(damping));
    expect(list).toHaveLength(33);
    expect(list[0]).toBe(0);
    expect(list[32]).toBe(1);
    expect(Math.max(...list)).toBeCloseTo(peak, 3);
  });

  // An `opacity` above 1 is drawn in colours that are not there in Firefox.
  it.each([0.76, 0.48])('damping %s has the same points for a fade, each cut at 1', (damping) => {
    expect(points(spring(damping, 1))).toEqual(
      points(spring(damping)).map((point) => Math.min(point, 1)),
    );
  });
});

describe('buildSimulateCss', () => {
  const css = buildSimulateCss();

  it('produces valid CSS in the preferences layer', () => {
    expect(() => parses(css)).not.toThrow();
    expect(css).toContain('@layer flg.preferences {');
  });

  it('targets the simulation attribute only', () => {
    expect(css).toContain(
      '[data-flg-simulate~="solid"], [data-flg-simulate~="solid"] [data-flg-theme] {',
    );
    expect(css).toContain('[data-flg-simulate~="contrast-more"][data-flg-theme="dark"]');
    expect(css).not.toContain('@media');
  });
});

describe('buildAaOverrideSnippet', () => {
  const css = buildAaOverrideSnippet();

  it('produces valid, unlayered CSS that also covers OS dark mode', () => {
    expect(() => parses(css)).not.toThrow();
    expect(css).not.toContain('@layer');
    expect(css).toContain(`${SEL.autoDark} {`);
    expect(css).toContain('--flg-on-accent: #0b1020;');
  });
});
