// `getBoundingClientRect` gives what is drawn, which a transform changes: a Popover or a Dialog that
// is still opening is scaled down. `offsetWidth`, `clientWidth` and the lengths of a style are of the
// layout, which it does not change. Whatever compares the two needs one of them scaled.

/**
 * Where a `position: fixed` panel rests in the window, also while it is still opening: `offsetLeft`
 * and its kin leave out the shift and the scale of the opening. They leave out the `zoom` of the page
 * too, which an older engine does not tell.
 */
export function restingBox(panel: HTMLElement) {
  const zoom = panel.currentCSSZoom ?? 1;
  const left = panel.offsetLeft * zoom;
  const top = panel.offsetTop * zoom;
  return {
    left,
    top,
    right: left + panel.offsetWidth * zoom,
    bottom: top + panel.offsetHeight * zoom,
  };
}

/** The layout pixels in one drawn pixel of `el`: 1 when it is not drawn. */
export function layoutScale(el: HTMLElement, drawn = el.getBoundingClientRect().width): number {
  return drawn > 0 && el.offsetWidth > 0 ? el.offsetWidth / drawn : 1;
}

/**
 * The same for a measure that is kept, as which chips show: exactly 1 on an element that is not
 * scaled. `offsetWidth` is a whole number, so there the two widths can differ by a fraction of a
 * pixel, which must not move the result.
 */
export function scaleOfPanel(el: HTMLElement, drawn = el.getBoundingClientRect().width): number {
  return Math.abs(el.offsetWidth - drawn) < 1 ? 1 : layoutScale(el, drawn);
}
