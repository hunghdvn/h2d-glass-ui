// Motion that CSS cannot start by itself, because it answers an event: it runs on Web Animations.
// The durations and curves are the theme's, read off the element, so the level of motion around it
// and reduced motion decide here as they do in the CSS.

/** A duration of the theme in milliseconds: `ms` or `s`; 0 for anything else. */
export function msOf(value: string): number {
  const text = value.trim();
  const amount = Number.parseFloat(text);
  if (!Number.isFinite(amount) || amount <= 0) return 0;
  if (text.endsWith('ms')) return amount;
  return text.endsWith('s') ? amount * 1000 : 0;
}

/**
 * Runs `frames` on `el` over `--flg-duration-normal` of `el`. Null, and nothing runs, when that is
 * 0ms (reduced motion), or when the engine has no Web Animations or cannot read the easing.
 */
export function play(
  el: Element,
  frames: Keyframe[],
  options: { easing: 'spring' | 'ease-out'; delay?: number },
): Animation | null {
  if (typeof el.animate !== 'function') return null;
  const theme = getComputedStyle(el);
  const duration = msOf(theme.getPropertyValue('--flg-duration-normal'));
  if (duration === 0) return null;
  const easing =
    options.easing === 'spring'
      ? theme.getPropertyValue('--flg-ease-spring').trim()
      : options.easing;
  try {
    return el.animate(frames, {
      duration,
      delay: options.delay ?? 0,
      easing,
      fill: 'backwards',
    });
  } catch {
    // An engine that does not read `linear()` throws here: the change shows without moving.
    return null;
  }
}

/** A mark the user has just made (a check, a star) swells once. */
export function pop(el: Element | null): void {
  if (!el) return;
  // Five times what a press takes off, so the two levels of motion swell by their own amounts.
  const swollen = 'calc(1 + 5 * (1 - var(--flg-press-scale)))';
  play(el, [{ scale: '1' }, { scale: swollen }, { scale: '1' }], { easing: 'ease-out' });
}

/** What has just become the current one of its kind grows from the size of a pressed button. */
export function growIn(el: Element | null): void {
  if (!el) return;
  play(el, [{ scale: 'var(--flg-press-scale)' }, { scale: '1' }], { easing: 'spring' });
}
