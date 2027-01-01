/**
 * Single source of truth for every h2d-glass-ui design token.
 * Names carry no `--flg-` prefix: `'glass-tint'` becomes `--flg-glass-tint`.
 *
 * MOCKUP LOCK: the per-theme values reproduce the approved mockups in
 * docs/superpowers/specs/mockups/ exactly. Only tokens marked "(outside mockup)" may be tuned
 * without the project owner's approval. scripts/lib/theme-css.test.ts fails if a mockup value drifts.
 * The same lock covers `motion`, whose values are those of mockups/phase-10-motion.html.
 */
import { spring } from './spring';

export type ThemeName = 'light' | 'dark';
export type TokenMap = Readonly<Record<string, string>>;

export const baseTokens: TokenMap = {
  'radius-xs': '4px',
  'radius-md': '8px',
  'radius-lg': '12px',
  'radius-full': '9999px',
  'space-1': '4px',
  'space-2': '8px',
  'space-3': '12px',
  'space-4': '16px',
  'space-5': '20px',
  'space-6': '24px',
  'space-8': '32px',
  'space-10': '40px',
  'font-sans': 'system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif',
  'text-2xs': '0.65625rem',
  'text-xs': '0.71875rem',
  'text-sm': '0.78125rem',
  'text-md': '0.96875rem',
  'text-lg': '1.25rem',
  'text-2xl': '1.75rem',
  'weight-regular': '400',
  'weight-medium': '500',
  'weight-semibold': '600',
  'control-h-sm': '28px',
  'control-h-md': '34px',
  'control-h-lg': '40px',
  'spinner-duration': '800ms',
  'scrim-blur': '6px',
};

export type MotionLevel = 'soft' | 'lively';

/**
 * The two levels of motion (spec phase 10 §3.1). `soft` is on `:root`; `data-flg-motion` chooses a
 * level on any element. `lively` has no `ease` and `ease-exit`: they are the same as in `soft`.
 * `ease-spring-fade` is `ease-spring` for an `opacity`, which may not pass 1: the browsers say that
 * it is 1 then, but Firefox draws it in colours that are not there (seen in 155, headless).
 */
export const motion: Readonly<Record<MotionLevel, TokenMap>> = {
  soft: {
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
  },
  lively: {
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
  },
};

export const LIGHT_NOISE =
  "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='120' height='120'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='2'/%3E%3C/filter%3E%3Crect width='120' height='120' filter='url(%23n)' opacity='.05'/%3E%3C/svg%3E\")";

export const themes: Readonly<Record<ThemeName, TokenMap>> = {
  light: {
    'glass-tint': 'rgba(250,251,255,.70)',
    'glass-tint-solid': 'rgba(250,251,255,.94)', // (outside mockup)
    // The solid under the sticky heading of a DataGrid, which a 94% tint would show text through
    // (spec phase 6 §4.2); the same colour as `glass-tint-solid`, opaque.
    'data-grid-pin-bg': 'rgb(250,251,255)', // (outside mockup)
    // The shadow at the edge of a pinned zone once the grid is scrolled (G1).
    'data-grid-pin-shadow': 'color-mix(in srgb, var(--flg-text) 20%, transparent)',
    'glass-blur': '30px',
    'glass-saturate': '120%',
    'glass-border':
      'linear-gradient(135deg, rgba(68,102,242,.55), rgba(60,180,235,.35) 50%, rgba(255,255,255,.95))',
    'glass-noise': LIGHT_NOISE,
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
    // The sweep of a Skeleton `shimmer` (mockup Sk2): white at 75% on light glass.
    'skeleton-shine': 'rgba(255,255,255,.75)',
    // The shadow of each row of a List `cards` (mockup L2), lighter than the glass shadow so that the
    // shadows of rows set close do not add up to a dark patch; the rise on hover, and the colour the
    // row brightens to (control-bg on light glass, control-track on dark).
    'list-card-shadow': '0 1px 2px #0000000a, 0 6px 16px #3c5fd21f',
    'list-card-shadow-hover': '0 2px 4px #0000000f, 0 12px 26px #3c5fd238',
    'list-card-hover-bg': 'var(--flg-control-bg)',
    // The panel of a Dialog while it is dragged by its header (mockup D2): lifted, so a deeper shadow
    // than the glass one.
    'dialog-lift-shadow': '0 6px 14px rgba(0,0,0,.08), 0 36px 80px rgba(60,95,210,.45)',
    success: '#115934', // (outside mockup) darkened 3% to pass over the Dialog scrim (I1)
    warning: '#734200', // (outside mockup) darkened 3% to pass over the Dialog scrim (I1)
    danger: '#92222b', // (outside mockup) darkened 3% to pass over the Dialog scrim (I1)
    'danger-fill': '#96232c', // (outside mockup) Plan 2 mockup option B: danger button fill
    'on-danger': '#ffffff', // (outside mockup)
    // The fill of an Indicator `accent` (mockup B3, copied as it is), and the text on the `success` and
    // `warning` ones.
    'indicator-accent': 'var(--flg-accent-solid)',
    'on-status': '#ffffff', // (outside mockup)
    'status-bg-alpha': '12%', // (outside mockup)
    scrim: 'rgba(15,20,40,.28)',
  },
  dark: {
    'glass-tint': 'rgba(22,26,44,.62)',
    'glass-tint-solid': 'rgba(22,26,44,.94)', // (outside mockup)
    'data-grid-pin-bg': 'rgb(22,26,44)', // (outside mockup)
    'data-grid-pin-shadow': 'color-mix(in srgb, #000 62%, transparent)',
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
    // A faint sweep on dark glass, 12% white (mockup Sk2).
    'skeleton-shine': 'rgba(255,255,255,.12)',
    'list-card-shadow': '0 6px 18px #00000047',
    'list-card-shadow-hover': '0 12px 28px #00000073',
    'list-card-hover-bg': 'var(--flg-control-track)',
    'dialog-lift-shadow': '0 8px 18px rgba(0,0,0,.45), 0 40px 90px rgba(0,0,0,.85)',
    success: '#bbf1d7', // (outside mockup)
    warning: '#fae0ad', // (outside mockup)
    danger: '#ffdbdd', // (outside mockup)
    'danger-fill': '#c2343f', // (outside mockup) Plan 2 mockup option B: danger button fill
    'on-danger': '#ffffff', // (outside mockup)
    // 22% black over the accent, so that white text on it reaches 4.5:1 (mockup B3).
    'indicator-accent': 'color-mix(in srgb, var(--flg-accent-start) 78%, #000)',
    'on-status': '#0b1020', // (outside mockup)
    'status-bg-alpha': '16%', // (outside mockup)
    scrim: 'rgba(0,0,0,.45)',
  },
};

/** Recomputed on every theme root so nested `data-flg-theme` subtrees use their own values. */
export const derivedTokens: TokenMap = {
  'glass-filter': 'blur(var(--flg-glass-blur)) saturate(var(--flg-glass-saturate))',
  'accent-gradient': 'linear-gradient(135deg, var(--flg-accent-start), var(--flg-accent-end))',
  'focus-outline-color': 'transparent',
  // The highlighted item of a menu or listbox (mockup A): a light accent wash, the text unchanged.
  'highlight-bg': 'var(--flg-accent-subtle)',
  'highlight-text': 'var(--flg-text)',
  'highlight-danger-bg': 'color-mix(in srgb, var(--flg-danger) 16%, transparent)',
  'highlight-danger-text': 'var(--flg-danger)',
  'highlight-icon': 'var(--flg-text-muted)',
  // A selected pill tab and the current page (mockups tabs T3 and pagination G1): the accent wash
  // with accent text, as an accent Badge.
  'selected-bg': 'var(--flg-accent-subtle)',
  'selected-text': 'var(--flg-accent-text)',
  // The tick dots under a Slider track (mockup S3): the muted text colour at 70%.
  'slider-tick': 'color-mix(in srgb, var(--flg-text-muted) 70%, transparent)',
  // The dashed edge of a FileUpload zone (mockup F1): the muted text colour at 45%.
  'dropzone-border': 'color-mix(in srgb, var(--flg-text-muted) 45%, transparent)',
  // The ring of a Stepper step that is not reached yet (mockup St1, St2): the muted text colour at 65%.
  'stepper-ring': 'color-mix(in srgb, var(--flg-text-muted) 65%, transparent)',
  // The thin line between the titles of a DataGrid, which a column is resized by (mockup C1): the muted
  // text colour at 60%.
  'column-resize-line': 'color-mix(in srgb, var(--flg-text-muted) 60%, transparent)',
  // The outline of an empty star of a Rating (mockup S2): the muted text colour at 70%.
  'rating-empty': 'color-mix(in srgb, var(--flg-text-muted) 70%, transparent)',
};

/** No backdrop-filter support, or prefers-reduced-transparency: an almost opaque surface. */
export const solidFallback: TokenMap = {
  'glass-tint': 'var(--flg-glass-tint-solid)',
  'glass-filter': 'none',
  'scrim-blur': '0px',
};

/**
 * prefers-contrast: more. Outside the mockup; must meet WCAG AA with no exceptions. The tint is
 * opaque, so the surface colour is exact whatever sits behind it.
 */
export const contrastMore: Readonly<{ shared: TokenMap; light: TokenMap; dark: TokenMap }> = {
  shared: {
    'glass-filter': 'none',
    'glass-noise': 'none',
    'glass-border': 'linear-gradient(var(--flg-text), var(--flg-text))',
    glow: 'none',
    'focus-ring': 'none',
    'highlight-danger-bg': 'var(--flg-danger-fill)',
    'highlight-danger-text': 'var(--flg-on-danger)',
    'highlight-icon': 'var(--flg-highlight-text)',
    // The solid accent of a highlighted item (spec §4.4).
    'selected-bg': 'var(--flg-highlight-bg)',
    'selected-text': 'var(--flg-highlight-text)',
    // Solid, so the dots keep 3:1 against the surface (spec phase 3 §4.2).
    'slider-tick': 'var(--flg-text-muted)',
    // Solid, so the dashed edge keeps 3:1 against the surface (spec phase 3 §4.2).
    'dropzone-border': 'var(--flg-text-muted)',
    // Solid, so the ring keeps 3:1 against the surface (spec phase 4 §4.2).
    'stepper-ring': 'var(--flg-text-muted)',
    // Solid, so the line keeps 3:1 against the heading (spec phase 6 §4.2).
    'column-resize-line': 'var(--flg-text-muted)',
    // Solid, so the outline keeps 3:1 against the surface (spec phase 8 §4.2).
    'rating-empty': 'var(--flg-text-muted)',
    // The solid accent, so the white (or dark) text on it follows `on-accent` of this mode.
    'indicator-accent': 'var(--flg-accent-solid)',
  },
  light: {
    'glass-tint': 'rgb(250,251,255)',
    'control-border': 'rgba(31,36,51,.50)',
    'focus-outline-color': '#3554d1',
    'accent-start': '#3554d1',
    'accent-end': '#3554d1',
    'accent-solid': '#3554d1',
    'on-accent': '#ffffff',
    'highlight-bg': '#3554d1',
    'highlight-text': '#ffffff',
  },
  dark: {
    'glass-tint': 'rgb(22,26,44)',
    'control-border': 'rgba(255,255,255,.36)',
    'text-muted': '#c4c9da',
    'focus-outline-color': '#8ea6ff',
    'accent-start': '#8ea6ff',
    'accent-end': '#8ea6ff',
    'accent-solid': '#8ea6ff',
    'on-accent': '#0b1020',
    'highlight-bg': '#8ea6ff',
    'highlight-text': '#0b1020',
  },
};

/** prefers-reduced-motion, for every level of motion. The curves stay: nothing takes any time. */
export const reducedMotion: TokenMap = {
  'duration-fast': '0ms',
  'duration-normal': '0ms',
  'duration-exit': '0ms',
  'duration-count': '0ms',
  stagger: '0ms',
  'motion-shift': '0px',
  'motion-scale': '1',
  'press-scale': '1',
  'spinner-duration': '2400ms',
};

/** Spec §4.8: contrast is guaranteed over these backdrops (blur and noise ignored). */
export const referenceBackgrounds: Readonly<Record<ThemeName, readonly string[]>> = {
  light: ['#ffffff', '#c3cfe2', '#8a8a8a', '#7ea6ff', '#ff5fa2'],
  dark: ['#000000', '#0f1220', '#3a3a3a', '#4a5bdc', '#2fa8d8'],
};
