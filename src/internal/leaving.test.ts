import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { dropCopy, keepCopy, pictureOf, showCopy, takeCopy } from './leaving';

/** What the tests need of an animation: its name, its target, its time, and when it ends. */
interface FakeAnimation {
  animationName: string;
  effect: Pick<
    KeyframeEffect,
    'target' | 'pseudoElement' | 'getKeyframes' | 'getComputedTiming'
  > | null;
  currentTime: number;
  finished: Promise<unknown>;
  end: () => void;
  cancel: ReturnType<typeof vi.fn<() => void>>;
  pause: ReturnType<typeof vi.fn<() => void>>;
}

/** What a browser puts in every keyframe next to the properties. */
const frame = { offset: 0, computedOffset: 0, easing: 'linear', composite: 'auto' } as const;
const FLOAT = [{ ...frame, opacity: '0', translate: '0px 14px', scale: '0.92' }];

/** One without a name is a transition, or an animation from a script. A spinner has no end. */
function animation(
  name: string,
  target?: Element,
  pseudoElement: string | null = null,
  frames: ComputedKeyframe[] = FLOAT,
): FakeAnimation {
  let end!: () => void;
  let fail!: () => void;
  const finished = new Promise<unknown>((resolve, reject) => {
    end = () => resolve(undefined);
    fail = () => reject(new DOMException('', 'AbortError'));
  });
  // Nobody waits for one that is cancelled in the copy.
  finished.catch(() => undefined);
  const effect = target
    ? {
        target,
        pseudoElement,
        getKeyframes: () => frames,
        getComputedTiming: () => ({ endTime: name === 'flg-spin' ? Infinity : 300 }),
      }
    : null;
  return {
    animationName: name,
    effect,
    currentTime: 0,
    finished,
    end,
    cancel: vi.fn(() => fail()),
    pause: vi.fn(),
  };
}

/** The animations of a panel that is still opening, and those of a copy that is on the page. */
let opening: FakeAnimation[];
let leaving: FakeAnimation[];
let showPopover: ReturnType<typeof vi.fn>;
let animate: ReturnType<typeof vi.fn>;
let sheet: HTMLStyleElement;

// jsdom has no popover, no Web Animations, no layout and no `scrollTo`, so they are put on for each
// test and taken off again. A box that the browser has just made is not scrolled, and it makes none
// for what is not on the page: `showPopover` says so.
beforeEach(() => {
  opening = [];
  leaving = [animation('flg-leave-fade')];
  showPopover = vi.fn(function (this: HTMLElement) {
    if (!this.isConnected) throw new DOMException('', 'InvalidStateError');
    for (const element of [this, ...this.querySelectorAll('*')]) {
      element.scrollTop = 0;
      element.scrollLeft = 0;
    }
  });
  HTMLElement.prototype.showPopover = showPopover as unknown as HTMLElement['showPopover'];
  Element.prototype.getAnimations = function (this: Element) {
    const running = this.hasAttribute('data-flg-leaving') ? leaving : opening;
    return running as unknown as Animation[];
  };
  animate = vi.fn();
  Element.prototype.animate = animate as unknown as Element['animate'];
  Element.prototype.scrollTo = function (this: Element, to?: ScrollToOptions | number) {
    if (typeof to !== 'object') return;
    this.scrollTop = to.top ?? this.scrollTop;
    this.scrollLeft = to.left ?? this.scrollLeft;
  };
  // The copy is drawn wherever what is around it is.
  vi.spyOn(Element.prototype, 'getClientRects').mockImplementation(function (this: Element) {
    let node = this.parentElement;
    while (node && getComputedStyle(node).display !== 'none') node = node.parentElement;
    return (this.isConnected && !node ? [{}] : []) as unknown as DOMRectList;
  });
  sheet = document.head.appendChild(document.createElement('style'));
});

const opened: HTMLElement[] = [];
afterEach(() => {
  // What a test took and did not show would still be there for the next one.
  opened.splice(0).forEach(dropCopy);
  delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
  delete (Element.prototype as Partial<Element>).getAnimations;
  delete (Element.prototype as Partial<Element>).animate;
  delete (Element.prototype as { scrollTo?: unknown }).scrollTo;
  vi.mocked(Element.prototype.getClientRects).mockRestore();
  sheet.remove();
  document.body.replaceChildren();
});

/** Says that `panel` is an open popover. */
function showing(panel: HTMLElement): HTMLElement {
  vi.spyOn(panel, 'matches').mockImplementation(
    (selector) => selector === ':popover-open' || Element.prototype.matches.call(panel, selector),
  );
  opened.push(panel);
  return panel;
}

/** An open popover on the page, which a theme gives 180ms to close. */
function popover(html = '', parent: Element = document.body): HTMLElement {
  const panel = parent.appendChild(document.createElement('div'));
  panel.setAttribute('popover', 'auto');
  panel.style.setProperty('--flg-duration-exit', '180ms');
  panel.innerHTML = html;
  return showing(panel);
}

const copies = () => [...document.querySelectorAll<HTMLElement>('[data-flg-leaving]')];

/** Takes the copy of `real`, shows it, and returns it. */
function copyOf(real: HTMLElement, frame?: HTMLElement): HTMLElement {
  expect(takeCopy(real, frame)).toBe(true);
  showCopy(real);
  expect(copies()).toHaveLength(1);
  return copies()[0]!;
}

/** jsdom does not compute the style of a pseudo-element: while `run` does, each is at 0.3. */
function withPseudoElements<T>(run: () => T): T {
  const compute = window.getComputedStyle;
  const style = { opacity: '0.3', getPropertyValue: () => '' } as unknown as CSSStyleDeclaration;
  const spy = vi
    .spyOn(window, 'getComputedStyle')
    .mockImplementation((element, pseudo) => (pseudo ? style : compute(element, pseudo)));
  try {
    return run();
  } finally {
    spy.mockRestore();
  }
}

/** Once every promise that is settled now has been heard. */
const settled = () => new Promise((resolve) => setTimeout(resolve));

describe('the copy', () => {
  it('is a manual popover that nobody can reach', () => {
    const copy = copyOf(popover('text'));
    expect(copy).toHaveAttribute('popover', 'manual');
    expect(copy).toHaveAttribute('data-flg-leaving');
    expect(copy).toHaveAttribute('inert');
    expect(copy).toHaveAttribute('aria-hidden', 'true');
    expect(copy).toHaveTextContent('text');
    expect(showPopover.mock.contexts).toEqual([copy]);
  });

  it('is a <div> for a <dialog>, and not an open one', () => {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.className = 'flg-dialog';
    dialog.setAttribute('open', '');
    dialog.style.setProperty('--flg-duration-exit', '180ms');
    dialog.innerHTML = '<div class="flg-dialog-panel">text</div>';
    const copy = copyOf(dialog);
    expect(copy.localName).toBe('div');
    expect(copy).not.toHaveAttribute('open');
    expect(copy).toHaveClass('flg-dialog');
    expect(copy.innerHTML).toBe('<div class="flg-dialog-panel">text</div>');
  });

  it('keeps the classes, the data attributes and the inline style', () => {
    const real = popover('<b class="inner" data-open="" style="color: red">text</b>');
    real.className = 'flg-surface flg-popover';
    real.dataset.side = 'bottom';
    real.style.left = '20.3px';
    const copy = copyOf(real);
    expect(copy).toHaveClass('flg-surface', 'flg-popover', { exact: true });
    expect(copy).toHaveAttribute('data-side', 'bottom');
    expect(copy.style.left).toBe('20.3px');
    expect(copy.innerHTML).toBe(real.innerHTML);
  });

  it('is as wide and as high as the panel, to the fraction', () => {
    sheet.textContent = '.sized { width: 232.77px; height: 40.5px; }';
    const real = popover();
    real.className = 'sized';
    const copy = copyOf(real);
    expect(copy.style.width).toBe('232.77px');
    expect(copy.style.height).toBe('40.5px');
  });

  it('keeps the margin of the panel, whatever the page gives to what is in its new place', () => {
    // A rule of the app always wins: the styles of the library are in a layer.
    sheet.textContent = '.panel { margin: 0; } #box > * ~ * { margin-top: 16px; }';
    document.body.innerHTML = '<section id="box"><p></p><ul><li></li></ul></section>';
    const real = popover('', document.querySelector('li')!);
    real.className = 'panel';
    expect(takeCopy(real)).toBe(true);
    real.parentElement!.remove();
    showCopy(real);
    expect(copies()[0]!.parentElement!.localName).toBe('section');
    expect(getComputedStyle(copies()[0]!).marginTop).toBe('0px');
  });

  it('names nothing on the page, and is named by nothing', () => {
    const names = [
      ...['id', 'name', 'form', 'for', 'list', 'autofocus', 'tabindex', 'aria-live'],
      ...['aria-labelledby', 'aria-describedby', 'aria-controls', 'aria-owns'],
      ...['aria-activedescendant', 'aria-details', 'aria-errormessage', 'aria-flowto'],
    ];
    const real = popover('<p><b></b></p><input>');
    for (const element of [real, ...real.querySelectorAll('*')]) {
      for (const name of names) element.setAttribute(name, 'x');
      element.setAttribute('role', 'menu');
    }
    const copy = copyOf(real);
    for (const element of [copy, ...copy.querySelectorAll('*')]) {
      const left = element.getAttributeNames().filter((name) => names.includes(name));
      // A control says that it is in no form: without the attribute, it joins the one around it.
      expect(left).toEqual(element.localName === 'input' ? ['form'] : []);
      // `menuItems()` tells the items of a submenu by the role of what they are in.
      expect(element).toHaveAttribute('role', 'menu');
    }
    expect(copy.querySelector('input')).toHaveAttribute('form', '');
  });

  it('joins no form of the page', () => {
    const form = document.body.appendChild(document.createElement('form'));
    form.innerHTML = '<input required value="x">';
    const own = form.querySelector('input')!;
    const real = popover(
      `<input required><input required form="other"><textarea required></textarea>
      <select required></select><button>ok</button><output></output><fieldset></fieldset>`,
      form,
    );
    expect(takeCopy(real)).toBe(true);
    // As it closes, React takes its content out.
    real.replaceChildren();
    showCopy(real);
    expect(form.contains(copies()[0]!)).toBe(true);
    expect(copies()[0]!.children).toHaveLength(7);
    expect([...form.elements]).toEqual([own]);
    expect(form.checkValidity()).toBe(true);
    own.value = '';
    expect(form.checkValidity()).toBe(false);
  });

  it('keeps the ids inside an <svg>, which its own shapes point to', () => {
    const real = popover(
      '<svg id="chart"><linearGradient id="fill"></linearGradient><path fill="url(#fill)"/></svg>',
    );
    const copy = copyOf(real);
    expect(copy.querySelector('linearGradient')).toHaveAttribute('id', 'fill');
    expect(copy.querySelector('svg')).not.toHaveAttribute('id');
  });

  it('leaves a radio of the page checked', () => {
    const real = popover(
      '<input type="radio" name="plan"><input type="radio" name="plan" checked>',
    );
    const [, chosen] = real.querySelectorAll('input');
    const copy = copyOf(real);
    expect(chosen!.checked).toBe(true);
    expect([...copy.querySelectorAll('input')].map((radio) => radio.checked)).toEqual([
      false,
      true,
    ]);
  });

  it('keeps what was typed, chosen and scrolled', () => {
    const real = popover(
      `<input><textarea></textarea><input type="checkbox">
      <select><option>1</option><option>2</option></select>
      <select multiple><option>1</option><option>2</option><option>3</option></select>
      <select><option>1</option></select><div class="list"><p>text</p></div>`,
    );
    const [text, box] = real.querySelectorAll('input');
    const [one, many, none] = real.querySelectorAll('select');
    text!.value = 'typed';
    real.querySelector('textarea')!.value = 'lines';
    box!.indeterminate = true;
    one!.selectedIndex = 1;
    many!.options[0]!.selected = true;
    many!.options[2]!.selected = true;
    none!.selectedIndex = -1;
    real.scrollTop = 7;
    real.querySelector('.list')!.scrollTop = 123;
    real.querySelector('.list')!.scrollLeft = 45;

    const copy = copyOf(real);
    const inputs = copy.querySelectorAll('input');
    expect(inputs[0]!.value).toBe('typed');
    expect(copy.querySelector('textarea')!.value).toBe('lines');
    expect(inputs[1]!.indeterminate).toBe(true);
    const chosen = [...copy.querySelectorAll('select')].map((select) =>
      [...select.options].map((option) => option.selected),
    );
    expect(chosen).toEqual([[false, true], [true, false, true], [false]]);
    expect(copy.scrollTop).toBe(7);
    expect(copy.querySelector('.list')!.scrollTop).toBe(123);
    expect(copy.querySelector('.list')!.scrollLeft).toBe(45);
  });

  it('draws again what is on a <canvas>', () => {
    const drawImage = vi.fn();
    const getContext = vi
      .spyOn(HTMLCanvasElement.prototype, 'getContext')
      .mockReturnValue({ drawImage } as unknown as null);
    const real = popover('<canvas width="4" height="3"></canvas><canvas width="0"></canvas>');
    const copy = copyOf(real);
    // One without an area has nothing to draw, and the browser throws on it.
    expect(drawImage.mock.calls).toEqual([[real.querySelector('canvas'), 0, 0]]);
    expect(getContext.mock.contexts).toEqual([copy.querySelector('canvas')]);
    getContext.mockRestore();
  });

  it('has an empty shell for a popover and for the host of the toasts', () => {
    const real = popover(
      `<p>before</p><ul popover="auto" class="flg-menu"><li>item</li></ul><p>between</p>
      <section><div class="flg-toast-host"><ol popover="manual"><li>toast</li></ol></div></section>`,
    );
    // Also for one that is open: its copy could not be open.
    showing(real.querySelector<HTMLElement>('ul')!);
    const copy = copyOf(real);
    expect(copy.querySelector('ul')!.outerHTML).toBe('<ul popover="auto" class="flg-menu"></ul>');
    expect(copy.querySelector('section')!.innerHTML).toBe('<div class="flg-toast-host"></div>');
    expect([...copy.querySelectorAll('p')].map((p) => p.textContent)).toEqual([
      'before',
      'between',
    ]);
    expect(real.querySelectorAll('li')).toHaveLength(2);
  });

  it('has an empty shell for the hidden <select> of a Select, which has every option too', () => {
    const options = '<option selected>one</option>'.repeat(1500);
    const real = popover(`<select class="flg-select-native" multiple>${options}</select><p>b</p>`);
    const copy = copyOf(real);
    expect(copy.querySelector('select')).toBeEmptyDOMElement();
    expect(copy.querySelector('p')).toHaveTextContent('b');
  });

  it('has an empty shell, which is not open, for a modal <dialog> inside', () => {
    const real = popover(
      `<p>a</p><dialog open="" class="flg-dialog">${'<i></i>'.repeat(1500)}</dialog><p>b</p>`,
    );
    const dialog = real.querySelector('dialog')!;
    // jsdom has no modal dialogs: for this one, an open one is modal.
    vi.spyOn(dialog, 'matches').mockImplementation((selector) =>
      Element.prototype.matches.call(dialog, selector.replaceAll(':modal', '[open]')),
    );
    const copy = copyOf(real);
    expect(copy.innerHTML).toBe('<p>a</p><dialog class="flg-dialog"></dialog><p>b</p>');
    expect(dialog).toHaveAttribute('open');
    expect(dialog.children).toHaveLength(1500);
  });

  it('keeps a <dialog> that the app shows in the flow of the page', () => {
    const real = popover('<dialog open=""><b>text</b></dialog><dialog>closed</dialog>');
    expect(copyOf(real).innerHTML).toBe(real.innerHTML);
  });

  it('has no copy in it, and what follows one is still its own', () => {
    const real = popover('<div data-flg-leaving="" popover="manual">old</div><p>a</p><input>');
    real.querySelector('p')!.scrollTop = 9;
    expect(takeCopy(real)).toBe(true);
    showCopy(real);
    const copy = real.nextElementSibling!;
    expect([...copy.children].map((child) => child.localName)).toEqual(['p', 'input']);
    expect(copy.querySelector('p')!.scrollTop).toBe(9);
  });

  it('lights the item of a menu that has the focus', () => {
    const real = popover(
      '<div class="flg-menu-item" tabindex="-1">a</div><div class="flg-menu-item" tabindex="-1">b</div>',
    );
    real.querySelectorAll<HTMLElement>('.flg-menu-item')[1]!.focus();
    const items = copyOf(real).querySelectorAll('.flg-menu-item');
    expect(items[0]).not.toHaveAttribute('data-highlighted');
    expect(items[1]).toHaveAttribute('data-highlighted');
  });

  it('goes on from where an opening has come', () => {
    const real = popover('<p>a</p><p>b</p><ul popover="auto"><li>closed</li></ul>');
    const [, moving] = real.querySelectorAll('p');
    sheet.textContent = 'p { opacity: 0.4; translate: 0px 3px; scale: 0.95; }';
    const inShell = real.querySelector('li')!;
    opening = [
      animation('', moving),
      animation('', inShell),
      animation('', real.querySelector('p')!, '::before'),
      animation(''),
    ];
    const [still, moved] = copyOf(real).querySelectorAll('p');
    expect(moved!.style).toMatchObject({ opacity: '0.4', translate: '0px 3px', scale: '0.95' });
    expect(still).not.toHaveAttribute('style');
  });
});

describe('what moves in the panel', () => {
  /** Says what the browser starts in the copy as it is put on the page. */
  function starts(inCopy: (copy: HTMLElement) => FakeAnimation[]) {
    showPopover.mockImplementation(function (this: HTMLElement) {
      leaving = [animation('flg-leave-fade'), ...inCopy(this)];
    });
  }

  it('is held by the properties that move, on the element that moves, and by no other', () => {
    sheet.textContent = 'p { opacity: 0.4; color: red; height: 20px; --fill: 30%; }';
    const real = popover('<p><b>a</b></p><p>b</p>');
    const moving = real.querySelector('p')!;
    opening = [
      animation('', moving, null, [
        { ...frame, height: '0px' },
        { ...frame, offset: 1, height: '66px' },
      ]),
      animation('', moving, null, [{ ...frame, '--fill': '0%' }]),
    ];
    const copy = copyOf(real);
    const held = copy.querySelector('p')!;
    expect([...held.style]).toEqual(['height', '--fill']);
    expect(held.style.height).toBe('20px');
    expect(held.style.getPropertyValue('--fill')).toBe('30%');
    expect(copy.querySelectorAll('p *[style], p + p[style]')).toHaveLength(0);
    expect(animate).not.toHaveBeenCalled();
  });

  it('stops where it was drawn when its keyframes start again in the copy', () => {
    const real = popover('<p>a</p><p>b</p>');
    const [first, second] = real.querySelectorAll('p');
    const before = animation('app-in', first, '::before');
    opening = [animation('app-in', first), animation('app-in', second), before];
    [120, 40, 80].forEach((time, index) => (opening[index]!.currentTime = time));
    starts((copy) => {
      const [one, two] = copy.querySelectorAll('p');
      return [
        animation('app-in', two),
        animation('app-in', one, '::before'),
        animation('app-in', one),
      ];
    });
    const copy = copyOf(real);
    expect(leaving.map((one) => one.currentTime)).toEqual([0, 40, 80, 120]);
    expect(leaving.map((one) => one.pause.mock.calls.length)).toEqual([0, 1, 1, 1]);
    for (const one of leaving) expect(one.cancel).not.toHaveBeenCalled();
    // A keyframe that says nothing of the start begins at the style of the element.
    expect(copy.querySelectorAll('[style]')).toHaveLength(0);
    expect(animate).not.toHaveBeenCalled();
    // The panel goes on as if there was no copy.
    for (const one of opening) {
      expect(one.pause).not.toHaveBeenCalled();
      expect(one.cancel).not.toHaveBeenCalled();
    }
    expect(opening.map((one) => one.currentTime)).toEqual([120, 40, 80]);
  });

  it('goes on in the copy when it has no end', () => {
    const real = popover('<i></i>');
    opening = [animation('flg-spin', real.firstElementChild!)];
    opening[0]!.currentTime = 500;
    starts((copy) => [animation('flg-spin', copy.firstElementChild!)]);
    copyOf(real);
    expect(leaving[1]!.currentTime).toBe(500);
    expect(leaving[1]!.pause).not.toHaveBeenCalled();
    expect(leaving[1]!.cancel).not.toHaveBeenCalled();
  });

  it('does not start again when it had ended', () => {
    const real = popover('<p>a</p>');
    // Keyframes, and a transition from `@starting-style`.
    starts((copy) => [
      animation('app-in', copy.firstElementChild!),
      animation('', copy.firstElementChild!),
    ]);
    copyOf(real);
    expect(leaving.map((one) => one.cancel.mock.calls.length)).toEqual([0, 1, 1]);
  });

  it('is held by an animation where the copy has none and no style of its own to write in', () => {
    sheet.textContent = 'p { opacity: 0.4; }';
    const real = popover('<p>a</p><details></details>');
    const text = real.querySelector('p')!;
    const fade = [{ ...frame, opacity: '0' }];
    opening = [
      // Its rule is for an open panel, say: `dialog[open] p`.
      animation('app-in', text, null, fade),
      // Firefox throws on this one.
      animation('', real.querySelector('details')!, '::details-content', fade),
    ];
    const copy = copyOf(real);
    expect(animate.mock.contexts).toEqual([copy.querySelector('p')]);
    const options = { pseudoElement: null, fill: 'forwards' };
    expect(animate.mock.calls).toEqual([[{ opacity: '0.4' }, options]]);
  });

  it('is held on a pseudo-element, too', () => {
    const real = popover('<p>a</p>');
    opening = [animation('', real.firstElementChild!, '::after', [{ ...frame, opacity: '0' }])];
    withPseudoElements(() => copyOf(real));
    const options = { pseudoElement: '::after', fill: 'forwards' };
    expect(animate.mock.calls).toEqual([[{ opacity: '0.3' }, options]]);
    expect(animate.mock.contexts).toEqual([copies()[0]!.firstElementChild]);
  });

  it('is an item of an accordion as well, for as long as its arrow turns', () => {
    sheet.textContent = 'details { height: 71px; } span { transform: rotate(40deg); color: red; }';
    const item =
      '<details><summary>a<span class="flg-accordion-chevron"></span></summary>text</details>';
    const real = popover(item.repeat(3));
    const [turns, fades] = real.querySelectorAll('span');
    opening = [
      animation('', turns, null, [{ ...frame, transform: 'none' }]),
      animation('', fades, null, [{ ...frame, color: 'blue' }]),
    ];
    const [folding, ...others] = copyOf(real).querySelectorAll('details');
    expect(folding!.open).toBe(true);
    expect(folding!.style).toMatchObject({ height: '71px', overflow: 'clip' });
    for (const other of others) expect(other.getAttributeNames()).toEqual([]);
    expect(real.querySelectorAll('[open], details[style]')).toHaveLength(0);
  });
});

describe('the backdrop of a <dialog>', () => {
  function dialogWith(animations: (dialog: Element) => FakeAnimation[]) {
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.setAttribute('open', '');
    dialog.style.setProperty('--flg-duration-exit', '180ms');
    opening = animations(dialog);
    return withPseudoElements(() => copyOf(dialog));
  }

  it('goes on from where an opening has come', () => {
    const copy = dialogWith((dialog) => [animation('', dialog, '::backdrop')]);
    expect(copy.style.getPropertyValue('--flg-leaving-backdrop')).toBe('0.3');
  });

  it('is left alone once the dialog is open', () => {
    const copy = dialogWith(() => []);
    expect(copy.style.getPropertyValue('--flg-leaving-backdrop')).toBe('');
  });
});

describe('a copy in a frame', () => {
  /** jsdom has no layout: says where `element` is in `parent`, and how wide its own border is. */
  function place(element: HTMLElement, parent: Element, at: [number, number], border = [0, 0]) {
    Object.defineProperties(element, {
      offsetParent: { value: parent },
      offsetLeft: { value: at[0] },
      offsetTop: { value: at[1] },
      clientLeft: { value: border[0] },
      clientTop: { value: border[1] },
    });
  }

  it('is the frame with nothing in it but the row, at its place', () => {
    sheet.textContent = `.region { width: 360px; height: 200.5px; } .row { width: 340.25px; height: 60px; }
      .list { position: relative; }`;
    const region = document.body.appendChild(document.createElement('div'));
    region.className = 'region';
    region.id = 'region';
    region.innerHTML = `<h2>title</h2><ol class="list"><li class="row">a</li><li class="row"><b>b</b></li><li>c</li></ol>`;
    const list = region.querySelector('ol')!;
    const row = region.querySelectorAll('li')[1]!;
    row.style.setProperty('--flg-duration-exit', '180ms');
    row.style.margin = '5px';
    opened.push(row);
    // The list is a positioned box in the region, and the row is in the list.
    place(row, list, [10, 68]);
    place(list, region, [2, 30]);

    const copy = copyOf(row, region);
    expect(copy).toHaveClass('region');
    expect(copy).toHaveAttribute('popover', 'manual');
    expect(copy).not.toHaveAttribute('id');
    expect(copy.style.width).toBe('360px');
    expect(copy.style.height).toBe('200.5px');
    expect(copy.previousSibling).toBe(region);
    expect(copy.children).toHaveLength(1);
    const inner = copy.firstElementChild!;
    expect(inner).toHaveClass('list');
    expect(inner.childNodes).toHaveLength(1);
    // The place of the row is counted from the frame.
    expect(getComputedStyle(inner).position).toBe('static');
    const copied = inner.firstElementChild as HTMLElement;
    expect(copied.innerHTML).toBe('<b>b</b>');
    expect(copied.style).toMatchObject({
      position: 'absolute',
      left: '12px',
      top: '98px',
      width: '340.25px',
      height: '60px',
    });
    expect(copied.style.margin).toBe('0px');
  });

  it('counts the borders between the frame and the row, and not their own', () => {
    const frame = document.body.appendChild(document.createElement('div'));
    frame.innerHTML = '<ol><li></li></ol>';
    const [list, row] = [frame.querySelector('ol')!, frame.querySelector('li')!];
    row.style.setProperty('--flg-duration-exit', '180ms');
    opened.push(row);
    place(row, list, [10, 68], [100, 100]);
    place(list, frame, [2, 30], [3, 4]);
    place(frame, document.body, [500, 500], [100, 100]);
    expect(copyOf(row, frame).querySelector('li')!.style).toMatchObject({
      left: '15px',
      top: '102px',
    });
  });
});

describe('takeCopy says false', () => {
  function refuses(real: HTMLElement) {
    expect(takeCopy(real)).toBe(false);
    showCopy(real);
    expect(copies()).toHaveLength(0);
  }

  it('when closing takes no time', () => {
    const real = popover();
    real.style.setProperty('--flg-duration-exit', '0ms');
    refuses(real);
  });

  it('when closing takes no time, without a look at the layout', () => {
    const real = popover('<p></p>');
    real.style.setProperty('--flg-duration-exit', '0ms');
    vi.mocked(Element.prototype.getClientRects).mockClear();
    refuses(real);
    expect(Element.prototype.getClientRects).not.toHaveBeenCalled();
  });

  it.each(['display: none', 'visibility: hidden'])(
    'for a panel that is open in something with %s: it is not seen any more',
    (style) => {
      const around = document.body.appendChild(document.createElement('div'));
      const real = popover('text', around);
      around.setAttribute('style', style);
      refuses(real);
      around.removeAttribute('style');
      expect(takeCopy(real)).toBe(true);
    },
  );

  it('but not for one that says itself that it is seen, and its copy says so as well', () => {
    // As a modal <dialog> does, by the style of the browser.
    const around = document.body.appendChild(document.createElement('div'));
    around.style.visibility = 'hidden';
    sheet.textContent = '.seen { visibility: visible; }';
    const real = popover('text', around);
    real.className = 'seen';
    const copy = copyOf(real);
    copy.className = '';
    expect(getComputedStyle(copy).visibility).toBe('visible');
  });

  it('in a browser without popover', () => {
    delete (HTMLElement.prototype as Partial<HTMLElement>).showPopover;
    refuses(popover());
  });

  it('in a browser without Web Animations', () => {
    delete (Element.prototype as Partial<Element>).getAnimations;
    refuses(popover());
  });

  it('for a panel that is not on the page', () => {
    const real = popover();
    real.remove();
    refuses(real);
  });

  it('for a popover or a <dialog> that is not open', () => {
    const closed = popover();
    vi.mocked(closed.matches).mockRestore();
    refuses(closed);
    const dialog = document.body.appendChild(document.createElement('dialog'));
    dialog.style.setProperty('--flg-duration-exit', '180ms');
    refuses(dialog);
  });

  it('on a page that nobody sees', () => {
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    refuses(popover());
    visibility.mockRestore();
  });

  it('for more than 1500 elements, without those of a closed popover', () => {
    const closed = `<ul popover="auto">${'<li></li>'.repeat(2000)}</ul>`;
    const most = popover(closed + '<i></i>'.repeat(1499));
    expect(takeCopy(most)).toBe(true);
    refuses(popover(closed + '<i></i>'.repeat(1500)));
  });

  it.each([
    '<iframe></iframe>',
    '<video></video>',
    '<audio></audio>',
    '<object></object>',
    '<embed>',
    '<my-chart></my-chart>',
    '<button is="my-button"></button>',
  ])('for a panel with %s in it, which would load or run again', (html) => {
    refuses(popover(`<p>${html}</p>`));
  });

  it('but not for a name with a dash in an <svg>, or for what a closed popover has in it', () => {
    const real = popover(
      '<svg><font-face></font-face></svg><div popover="auto"><video></video></div>',
    );
    expect(takeCopy(real)).toBe(true);
  });

  it('while there is a copy of it, taken or shown', () => {
    const real = popover();
    expect(takeCopy(real)).toBe(true);
    expect(takeCopy(real)).toBe(false);
    showCopy(real);
    expect(takeCopy(real)).toBe(false);
    expect(copies()).toHaveLength(1);
  });

  it('for a panel inside one that has a copy: only the outermost fades', () => {
    const outer = popover('<p></p>');
    const inner = popover('', outer.querySelector('p')!);
    expect(takeCopy(outer)).toBe(true);
    expect(takeCopy(inner)).toBe(false);
    showCopy(outer);
    expect(takeCopy(inner)).toBe(false);
  });
});

describe('several panels that close at once', () => {
  it('drops the copy of an inner one that is not on the page yet', () => {
    const outer = popover('<p></p>');
    // As a browser draws an open popover. jsdom knows only closed ones.
    outer.style.display = 'block';
    const inner = popover('inner', outer.querySelector('p')!);
    expect(takeCopy(inner)).toBe(true);
    expect(takeCopy(outer)).toBe(true);
    showCopy(inner);
    expect(copies()).toHaveLength(0);
    showCopy(outer);
    expect(copies()).toEqual([outer.nextSibling]);
  });

  it('leaves the copy of one beside it alone', () => {
    const first = popover('first');
    const second = popover('second');
    expect(takeCopy(first)).toBe(true);
    expect(takeCopy(second)).toBe(true);
    showCopy(first);
    showCopy(second);
    expect(copies().map((copy) => copy.textContent)).toEqual(['first', 'second']);
  });
});

describe('where the copy goes', () => {
  it('right after the panel', () => {
    const wrapper = document.body.appendChild(document.createElement('div'));
    const real = popover('', wrapper);
    wrapper.append('text');
    expect(takeCopy(real)).toBe(true);
    showCopy(real);
    expect(real.nextSibling).toBe(copies()[0]);
  });

  it('at the end of the nearest ancestor that is still drawn', () => {
    document.body.innerHTML = '<main><section><div></div></section><p></p></main>';
    const [main, section, wrapper] = ['main', 'section', 'div'].map((name) =>
      document.querySelector<HTMLElement>(name),
    );
    const real = popover('', wrapper!);
    // The panel has gone with what was around it.
    expect(takeCopy(real)).toBe(true);
    wrapper!.remove();
    showCopy(real);
    expect(section!.lastChild).toBe(copies()[0]);
    dropCopy(real);
    // What was around it is on the page, and is not drawn.
    section!.append(wrapper!);
    expect(takeCopy(real)).toBe(true);
    section!.style.display = 'none';
    showCopy(real);
    expect(main!.lastChild).toBe(copies()[0]);
    dropCopy(real);
    // The panel alone has gone.
    section!.style.display = '';
    expect(takeCopy(real)).toBe(true);
    real.remove();
    showCopy(real);
    expect(wrapper!.lastChild).toBe(copies()[0]);
  });

  it.each([
    ['a list', '<ul><li data-row></li><li></li></ul>', 'section'],
    ['a list in a list', '<ol><li id="day"><ol><li data-row></li></ol></li></ol>', '#day'],
    ['a list of terms', '<dl><div data-row></div><div></div></dl>', 'section'],
    ['a table', '<table><tbody><tr data-row><td></td></tr></tbody></table>', 'section'],
    ['a row', '<table><tbody><tr><td data-row></td><td></td></tr></tbody></table>', 'section'],
    ['a list in a cell', '<table><tr><td><ul><li data-row></li></ul></td></tr></table>', 'td'],
  ])('around %s that the panel was in a part of, not in it', (_, html, parent) => {
    document.body.innerHTML = `<section>${html}</section>`;
    const row = document.querySelector<HTMLElement>('[data-row]')!;
    const real = popover('', row.querySelector('td') ?? row);
    expect(takeCopy(real)).toBe(true);
    row.remove();
    showCopy(real);
    expect(copies()[0]!.parentElement).toBe(document.querySelector(parent));
  });

  it.each([
    ['before', 'what is not the last', ':not(:last-child) { margin-bottom: 16px }', ['copy', 'UL']],
    ['after', 'what has another before it', '* ~ * { margin-top: 16px }', ['UL', 'copy']],
    [
      'before',
      'all but the outer sides of the first and the last',
      `* { margin: 16px 0 }
       section > :first-child { margin-top: 0 }
       section > :last-child { margin-bottom: 0 }`,
      ['copy', 'UL'],
    ],
  ])('%s what is the last there by now, where %s has a margin', (_, __, rule, end) => {
    sheet.textContent = `section > ${rule}`;
    document.body.innerHTML = '<section><h2></h2><ul><li></li><li></li></ul></section>';
    const row = document.querySelector('li')!;
    const real = popover('', row);
    expect(takeCopy(real)).toBe(true);
    row.remove();
    showCopy(real);
    const inBox = [...document.querySelector('section')!.children].map((one) =>
      one === copies()[0] ? 'copy' : one.tagName,
    );
    expect(inBox).toEqual(['H2', ...end]);
  });

  it('before what would be drawn elsewhere with the copy after it', () => {
    document.body.innerHTML = '<section><h2></h2><ul><li></li></ul></section>';
    const [section, list, row] = ['section', 'ul', 'li'].map((name) =>
      document.querySelector<HTMLElement>(name)!,
    );
    list!.getBoundingClientRect = () =>
      new DOMRect(0, section!.lastElementChild === list ? 20 : 36, 340, 52);
    const real = popover('', row);
    expect(takeCopy(real)).toBe(true);
    row!.remove();
    showCopy(real);
    expect(list!.previousElementSibling).toBe(copies()[0]);
  });

  it('nowhere, where either place would move what is there', () => {
    // The list is the first in its box and the last, and has no margin on either side for that.
    sheet.textContent = `section > * { margin: 16px 0 }
      section > :first-child { margin-top: 0 }
      section > :last-child { margin-bottom: 0 }`;
    document.body.innerHTML = '<section><ul><li></li><li></li></ul></section>';
    const row = document.querySelector('li')!;
    const real = popover('', row);
    expect(takeCopy(real)).toBe(true);
    row.remove();
    expect(() => showCopy(real)).not.toThrow();
    expect(document.body.innerHTML).toBe('<section><ul><li></li></ul></section>');
    // It is forgotten as well, or the panel would never have another one.
    document.querySelector('li')!.append(real);
    expect(takeCopy(real)).toBe(true);
  });

  it('asks for no margin when the panel is still there', () => {
    const real = popover();
    expect(takeCopy(real)).toBe(true);
    const asked = vi.spyOn(window, 'getComputedStyle');
    const measured = vi.spyOn(Element.prototype, 'getBoundingClientRect');
    showCopy(real);
    expect(real.nextSibling).toBe(copies()[0]);
    expect(measured).not.toHaveBeenCalled();
    expect(asked.mock.calls.map(([element]) => element)).not.toContain(real);
  });

  it('in the shadow root the panel was in', () => {
    const host = document.body.appendChild(document.createElement('div'));
    const root = host.attachShadow({ mode: 'open' });
    const real = showing(document.createElement('div'));
    real.style.setProperty('--flg-duration-exit', '180ms');
    root.append(real);
    expect(takeCopy(real)).toBe(true);
    real.remove();
    showCopy(real);
    expect(root.lastElementChild).toHaveAttribute('data-flg-leaving');
    dropCopy(real);
    root.append(real);
    expect(takeCopy(real)).toBe(true);
    // Nothing of what it was in is left on the page.
    host.remove();
    showCopy(real);
    expect(root.querySelector('[data-flg-leaving]')).toBeNull();
  });
});

describe('how long the copy stays', () => {
  it('is shown once', () => {
    const real = popover();
    expect(takeCopy(real)).toBe(true);
    showCopy(real);
    showCopy(real);
    expect(copies()).toHaveLength(1);
    expect(showPopover).toHaveBeenCalledOnce();
  });

  it('leaves nothing on the page when the browser refuses to show it', () => {
    showPopover.mockImplementation(() => {
      throw new DOMException('', 'InvalidStateError');
    });
    const real = popover();
    expect(takeCopy(real)).toBe(true);
    expect(() => showCopy(real)).not.toThrow();
    expect(copies()).toHaveLength(0);
    expect(takeCopy(real)).toBe(true);
  });

  it('goes at once when the browser refuses to put back what moved in it', () => {
    const real = popover('<p>a</p>');
    // It moves with the scrolling of something that the app hides as the panel closes.
    opening = [animation('app-in', real.firstElementChild!)];
    showPopover.mockImplementation(function (this: HTMLElement) {
      const again = animation('app-in', this.firstElementChild!);
      Object.defineProperty(again, 'currentTime', {
        get: () => null,
        set: () => {
          throw new TypeError('A percentage needs a scroll timeline.');
        },
      });
      leaving = [animation('flg-leave-fade'), again];
    });
    expect(takeCopy(real)).toBe(true);
    // React would take the whole app off the page.
    expect(() => showCopy(real)).not.toThrow();
    expect(copies()).toHaveLength(0);
    expect(takeCopy(real)).toBe(true);
  });

  it('goes at once when nothing makes it leave', () => {
    leaving = [animation('flg-spin', document.body)];
    const real = popover();
    expect(takeCopy(real)).toBe(true);
    showCopy(real);
    expect(showPopover).toHaveBeenCalledOnce();
    expect(copies()).toHaveLength(0);
  });

  it('goes when each animation that makes it leave has ended or was cancelled', async () => {
    const endless = animation('flg-spin', document.body);
    const [fade, backdrop] = [animation('flg-leave-dialog'), animation('flg-leave-fade')];
    leaving = [endless, fade, backdrop];
    const real = popover();
    copyOf(real);
    fade.end();
    await settled();
    expect(copies()).toHaveLength(1);
    backdrop.cancel();
    await settled();
    expect(copies()).toHaveLength(0);
    expect(takeCopy(real)).toBe(true);
  });

  it('is taken off at once by dropCopy, shown or not', () => {
    const real = popover();
    copyOf(real);
    dropCopy(real);
    expect(copies()).toHaveLength(0);
    expect(takeCopy(real)).toBe(true);
    dropCopy(real);
    showCopy(real);
    expect(copies()).toHaveLength(0);
    expect(() => dropCopy(real)).not.toThrow();
  });

  it('does not end the copy of a later closing', async () => {
    const [first] = leaving;
    const real = popover();
    copyOf(real);
    dropCopy(real);
    leaving = [animation('flg-leave-fade')];
    copyOf(real);
    first!.cancel();
    await settled();
    expect(copies()).toHaveLength(1);
    dropCopy(real);
    expect(copies()).toHaveLength(0);
  });
});

describe('a copy that is on the page when its panel is unmounted', () => {
  /** A panel in a `<div>` in a `<section>`, with its copy on the page, 60ms on its way out. */
  function closed() {
    document.body.innerHTML = '<section><div></div></section>';
    const [section, wrapper] = [...document.querySelectorAll<HTMLElement>('section, div')];
    const real = popover('<p></p>', wrapper);
    real.querySelector('p')!.scrollTop = 40;
    const copy = copyOf(real);
    leaving[0]!.currentTime = 60;
    return { section: section!, wrapper: wrapper!, real, copy };
  }

  it('is put back when it goes with what is around it, and goes on from where it was', async () => {
    const { section, wrapper, real, copy } = closed();
    const [before] = leaving;
    expect(keepCopy(real)).toBe(true);
    wrapper.remove();
    leaving = [
      animation('flg-leave-dialog'),
      animation('flg-spin', document.body),
      animation('flg-leave-fade'),
    ];
    showCopy(real);
    expect(section.lastChild).toBe(copy);
    expect(leaving.map((one) => one.currentTime)).toEqual([60, 0, 60]);
    expect(copy.querySelector('p')!.scrollTop).toBe(40);
    // The browser cancelled the animation it had when it was taken out. That does not end it now.
    before!.cancel();
    await settled();
    expect(copy.isConnected).toBe(true);
    leaving[0]!.end();
    leaving[2]!.end();
    await settled();
    expect(copy.isConnected).toBe(false);
  });

  it('is put back as it was drawn: what moved in it stands still again', () => {
    document.body.innerHTML = '<section><div></div></section>';
    const wrapper = document.querySelector('div')!;
    const real = popover('<p></p>', wrapper);
    opening = [animation('app-in', real.firstElementChild!)];
    opening[0]!.currentTime = 120;
    const copy = copyOf(real);
    for (let times = 0; times < 2; times += 1) {
      expect(keepCopy(real)).toBe(true);
      wrapper.remove();
      const again = animation('app-in', copy.firstElementChild!);
      leaving = [animation('flg-leave-fade'), again];
      showCopy(real);
      expect(copy.isConnected).toBe(true);
      expect(again.currentTime).toBe(120);
      expect(again.pause).toHaveBeenCalledOnce();
      copy.remove();
    }
  });

  it('is put where it is drawn when the app hides what is around it', async () => {
    const { section, wrapper, real, copy } = closed();
    const [before] = leaving;
    expect(keepCopy(real)).toBe(true);
    // As `<Activity mode="hidden">` does, and a `<Suspense>` that shows its fallback.
    wrapper.style.setProperty('display', 'none', 'important');
    leaving = [animation('flg-leave-fade')];
    showCopy(real);
    expect(section.lastChild).toBe(copy);
    expect(leaving[0]!.currentTime).toBe(60);
    expect(copy.querySelector('p')!.scrollTop).toBe(40);
    before!.cancel();
    await settled();
    expect(copy.isConnected).toBe(true);
    leaving[0]!.end();
    await settled();
    expect(copy.isConnected).toBe(false);
  });

  it('is put back once', () => {
    const { wrapper, real } = closed();
    keepCopy(real);
    wrapper.remove();
    showCopy(real);
    showCopy(real);
    expect(showPopover).toHaveBeenCalledTimes(2);
  });

  it('is left alone when it stays: to move it would start it again', async () => {
    const { real, copy } = closed();
    expect(keepCopy(real)).toBe(true);
    real.remove();
    showCopy(real);
    expect(copy.isConnected).toBe(true);
    expect(showPopover).toHaveBeenCalledOnce();
    leaving[0]!.end();
    await settled();
    expect(copy.isConnected).toBe(false);
  });

  it('is not put back when nobody asked, or when the panel opened again', () => {
    const { section, wrapper, real, copy } = closed();
    wrapper.remove();
    showCopy(real);
    expect(copy.isConnected).toBe(false);
    section.append(wrapper);
    expect(keepCopy(real)).toBe(true);
    wrapper.remove();
    dropCopy(real);
    showCopy(real);
    expect(copy.isConnected).toBe(false);
  });

  it('goes with a panel around it that closes with a copy: only the outermost fades', () => {
    const outer = popover('<div></div>');
    // As a browser draws an open popover. jsdom knows only closed ones.
    outer.style.display = 'block';
    const inner = popover('inner', outer.firstElementChild!);
    const copy = copyOf(inner);
    expect(outer.contains(copy)).toBe(true);
    expect(takeCopy(outer)).toBe(true);
    expect(keepCopy(inner)).toBe(false);
    outer.replaceChildren();
    showCopy(inner);
    showCopy(outer);
    expect(copy.isConnected).toBe(false);
    expect(copies()).toEqual([outer.nextSibling]);
  });

  it('is only one that is there', () => {
    const real = popover();
    expect(keepCopy(real)).toBe(false);
    expect(takeCopy(real)).toBe(true);
    expect(keepCopy(real)).toBe(false);
  });
});

describe('pictureOf', () => {
  /** A row that was on the page, and that React has taken out. */
  function removed(html: string): HTMLElement {
    const row = document.createElement('li');
    row.innerHTML = html;
    return row;
  }

  it('leaves what the page knows a row by, and what it points to, out of it', () => {
    const row = removed(
      '<b id="title">Row</b><label for="note">Note</label>' +
        '<input id="note" name="note" list="notes" aria-describedby="title" autofocus tabindex="0">' +
        '<svg id="chart"><linearGradient id="fill"></linearGradient></svg>',
    );
    row.id = 'row-3';
    row.setAttribute('aria-labelledby', 'title');
    row.setAttribute('data-current', '');
    expect(pictureOf(row)).toBe(true);
    const left = [row, ...row.querySelectorAll('*')].map((one) => one.getAttributeNames());
    // What is inside an <svg> points to its gradients by their ids.
    expect(left).toEqual([['data-current'], [], [], ['form'], [], ['id']]);
  });

  it('is the row itself: what was typed or chosen in it is still there', () => {
    const row = removed('<input value="as it came"><input type="radio" name="size" checked>');
    const [text, radio] = row.querySelectorAll('input');
    text!.value = 'as it was left';
    expect(pictureOf(row)).toBe(true);
    expect(row.querySelector('input')).toBe(text);
    expect(text).toHaveValue('as it was left');
    // With its name, it would take the mark away from another radio of the page.
    expect(radio).toBeChecked();
    expect(radio).not.toHaveAttribute('name');
  });

  it('joins no form of the page', () => {
    const row = removed('<button>Remove</button><input required>');
    expect(pictureOf(row)).toBe(true);
    expect(row.querySelector('button')).toHaveAttribute('form', '');
    const form = document.body.appendChild(document.createElement('form'));
    form.append(row);
    expect(form.checkValidity()).toBe(true);
    expect(form.elements).toHaveLength(0);
  });

  it('empties what is in the top layer or never drawn, and a dialog that was open', () => {
    const row = removed(
      '<div popover="auto"><iframe></iframe></div><dialog open><p>Remove it?</p></dialog>' +
        `<select class="flg-select-native">${'<option></option>'.repeat(2000)}</select><i>kept</i>`,
    );
    expect(pictureOf(row)).toBe(true);
    // Back on the page, a dialog that is still `open` would show inside the row.
    expect(row.querySelector('dialog')).not.toHaveAttribute('open');
    expect([...row.children].map((child) => child.innerHTML)).toEqual(['', '', '', 'kept']);
  });

  it('is not made of what would load or run again', () => {
    for (const html of ['<iframe></iframe>', '<video></video>', '<app-chart></app-chart>']) {
      expect(pictureOf(removed(`<p>${html}</p>`))).toBe(false);
    }
    expect(pictureOf(document.createElement('app-row'))).toBe(false);
    // Names of SVG and MathML have a dash too, and they run nothing.
    expect(pictureOf(removed('<svg><font-face></font-face></svg>'))).toBe(true);
  });

  it('is not made of more than 1500 elements', () => {
    expect(pictureOf(removed('<i></i>'.repeat(1499)))).toBe(true);
    expect(pictureOf(removed('<i></i>'.repeat(1500)))).toBe(false);
  });

  it('leaves a row alone that is in the page again', () => {
    const row = removed('<input name="note">');
    row.id = 'row-3';
    document.body.append(row);
    expect(pictureOf(row)).toBe(false);
    expect(row).toHaveAttribute('id', 'row-3');
    expect(row.firstElementChild).toHaveAttribute('name', 'note');
  });
});
