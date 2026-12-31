// `getBoundingClientRect` gives what is drawn, which a transform changes: a Popover or a Dialog that
// is still opening is scaled down. `offsetWidth`, `clientWidth` and the lengths of a style are of the
// layout, which it does not change. Whatever compares the two needs one of them scaled.

/** The CSS `zoom` that `el` is drawn at. WebKit does not tell it, so there it is worked out. */
export function zoomOf(el: Element): number {
  if (el.currentCSSZoom !== undefined) return el.currentCSSZoom;
  let zoom = 1;
  for (let node: Element | null = el; node; node = node.parentElement) {
    zoom *= Number.parseFloat(getComputedStyle(node).zoom) || 1;
  }
  return zoom;
}

/**
 * Where a `position: fixed` panel rests in the window, also while it is still opening: `offsetLeft`
 * and its kin leave out the shift and the scale of the opening. They leave out the `zoom` of the page
 * too.
 */
export function restingBox(panel: HTMLElement) {
  const zoom = zoomOf(panel);
  const left = panel.offsetLeft * zoom;
  const top = panel.offsetTop * zoom;
  return {
    left,
    top,
    right: left + panel.offsetWidth * zoom,
    bottom: top + panel.offsetHeight * zoom,
  };
}

/**
 * Whether the pointer is where such a panel will rest. While it opens, the panel reaches past that on
 * one side and then draws back: a pointer there is over it for a moment without having gone into it.
 */
export function isOverRestingBox(
  panel: HTMLElement,
  { clientX, clientY }: { clientX: number; clientY: number },
): boolean {
  const { left, top, right, bottom } = restingBox(panel);
  return clientX >= left && clientX <= right && clientY >= top && clientY <= bottom;
}

/** The layout pixels in one drawn pixel of `el`: 1 when it is not drawn. */
export function layoutScale(el: HTMLElement, drawn = el.getBoundingClientRect().width): number {
  return drawn > 0 && el.offsetWidth > 0 ? el.offsetWidth / drawn : 1;
}

const lengths = (...values: string[]) =>
  values.reduce((sum, value) => sum + (Number.parseFloat(value) || 0), 0);

/**
 * The width of `el` in the layout with its fraction, from its style. Undefined where that is not the
 * width of its box: it has a scrollbar, or is inline.
 */
function exactWidth(el: HTMLElement): number | undefined {
  const style = getComputedStyle(el);
  let width = Number.parseFloat(style.width);
  if (style.boxSizing !== 'border-box') {
    width += lengths(style.paddingLeft, style.paddingRight);
    width += lengths(style.borderLeftWidth, style.borderRightWidth);
  }
  return Math.abs(width - el.offsetWidth) < 1 ? width : undefined;
}

/**
 * The same for a measure that is kept, as which chips show: exactly 1 on an element that is not
 * scaled. `offsetWidth` is a whole number, so there the two widths can differ by a fraction of a
 * pixel, which must not move the result. The scale of a panel that has almost its full size makes no
 * more of a difference, and what is far into a row that scrolls would be pixels from its place: the
 * fraction tells the two apart.
 */
export function scaleOfPanel(el: HTMLElement, drawn = el.getBoundingClientRect().width): number {
  const exact = exactWidth(el);
  if (exact === undefined) return Math.abs(el.offsetWidth - drawn) < 1 ? 1 : layoutScale(el, drawn);
  return drawn === 0 || Math.abs(exact - drawn) < 0.05 ? 1 : exact / drawn;
}
