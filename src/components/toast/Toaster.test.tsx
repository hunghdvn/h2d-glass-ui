import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode, useState } from 'react';
import type { CSSProperties } from 'react';
import { renderToString } from 'react-dom/server';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { showCopy, takeCopy } from '../../internal/leaving';
import { glide, placesOf } from '../../internal/list-motion';
import { registerModal } from '../../internal/modal-stack';
import { Dialog, DialogContent, DialogTitle } from '../dialog/Dialog';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { toast } from './toast';
import { Toaster } from './Toaster';
import type { ToasterProps } from './Toaster';

// jsdom has no top layer and lays nothing out, so nothing moves in it. What is asked to move, and
// when, is tested here.
vi.mock('../../internal/leaving', { spy: true });
vi.mock('../../internal/list-motion', { spy: true });

// jsdom has no showModal(). This stand-in toggles `open` and fires `close` in a later task, like a
// browser, which is enough for the library's own Dialog.
const original = {
  showModal: HTMLDialogElement.prototype.showModal,
  close: HTMLDialogElement.prototype.close,
};
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function showModal(this: HTMLDialogElement) {
    this.setAttribute('open', '');
  };
  HTMLDialogElement.prototype.close = function close(this: HTMLDialogElement) {
    if (!this.hasAttribute('open')) return;
    this.removeAttribute('open');
    setTimeout(() => this.dispatchEvent(new Event('close')), 0);
  };
});
afterAll(() => Object.assign(HTMLDialogElement.prototype, original));

/** Renders a Toaster and lets the task pass after which it shows the toasts. */
function mount(props: ToasterProps = {}) {
  const result = render(<Toaster {...props} />);
  act(() => {
    vi.advanceTimersByTime(0);
  });
  return result;
}
const show = (fn: () => unknown) =>
  act(() => {
    fn();
  });
// jsdom hides a [popover] that it cannot show, so every role query takes hidden elements.
const region = () => screen.getByRole('region', { hidden: true });
const items = () => within(region()).queryAllByRole('listitem', { hidden: true });

// jsdom matches `:focus-visible` for no element, so a test says whether the focus it gives is
// keyboard focus; by default it is, as focus from a script is.
let keyboard = true;
let supported = true;

describe('Toaster', () => {
  beforeEach(() => {
    // The default fakes `performance` too, which the store reads as its clock.
    vi.useFakeTimers();
    resetDevWarnings();
    keyboard = true;
    supported = true;
    // jsdom matches `:focus-visible` for nothing, which is why the tests mock `matches`.
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      if (selector !== ':focus-visible') return matches.call(this, selector);
      if (!supported) throw new SyntaxError('unsupported');
      return keyboard;
    });
    // jsdom has no window focus; a blur with no `relatedTarget` is a move within the page here.
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  });
  afterEach(() => {
    act(() => toast.dismiss());
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it('renders nothing on the server', () => {
    expect(renderToString(<Toaster />)).toBe('');
  });

  it('names its region with the hotkey, with both live regions there before any toast', () => {
    mount();
    const section = region();
    // jsdom names no hidden element, so the label is read off the attribute.
    expect(section).toHaveAttribute('aria-label', 'Notifications (F8)');
    expect(section.tagName).toBe('SECTION');
    expect(section).toHaveAttribute('tabindex', '-1');
    expect(section).toHaveAttribute('popover', 'manual');
    expect(section).toHaveAttribute('data-position', 'bottom-center');
    expect(section.querySelector('ol')).toHaveAttribute('aria-live', 'polite');
    const assertive = section.querySelector('[aria-live="assertive"]');
    expect(assertive).not.toHaveAttribute('aria-atomic');
    expect(assertive).toHaveClass('flg-visually-hidden');
    expect(items()).toHaveLength(0);
  });

  it('shows the toasts given before it mounted a task after its empty region is in the page', () => {
    toast('Queued');
    render(<Toaster />);
    expect(items()).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(items()).toHaveLength(1);
    expect(items()[0]).toHaveTextContent('Queued');
  });

  it('shows a named status icon, the title and description, an action and a close button', () => {
    const onClick = vi.fn();
    mount();
    show(() =>
      toast.success({
        title: 'Saved',
        description: 'All changes are stored.',
        action: { label: 'Undo', onClick },
      }),
    );
    const [item] = items();
    if (!item) throw new Error('no toast');
    expect(item).toHaveClass('flg-surface', 'flg-toast');
    expect(item).toHaveAttribute('data-status', 'success');
    expect(within(item).getByRole('img', { hidden: true, name: 'Success' })).toBeInTheDocument();
    expect(within(item).getByText('Saved')).toHaveClass('flg-toast-title');
    expect(within(item).getByText('All changes are stored.')).toHaveClass('flg-toast-description');
    // The action runs, then the toast closes.
    fireEvent.click(within(item).getByRole('button', { hidden: true, name: 'Undo' }));
    expect(onClick).toHaveBeenCalledOnce();
    expect(items()).toHaveLength(0);
    show(() => toast('Plain'));
    fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Dismiss notification' }));
    expect(items()).toHaveLength(0);
  });

  // Characterization: the glyphs moved out of Toaster into the shared StatusIcon, and the markup
  // of every toast icon must stay byte for byte what it was (spec phase 4 §4.6, §7 row 1).
  const SVG_OPEN =
    '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" focusable="false" role="img" aria-label=';
  const CIRCLE = '<circle cx="12" cy="12" r="10"></circle>';
  it.each([
    ['info', 'Info', `${CIRCLE}<path d="M12 16v-4M12 8h.01"></path>`],
    ['success', 'Success', `${CIRCLE}<path d="m9 12 2 2 4-4"></path>`],
    [
      'warning',
      'Warning',
      '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0Z"></path><path d="M12 9v4M12 17h.01"></path>',
    ],
    ['error', 'Error', `${CIRCLE}<path d="m15 9-6 6M9 9l6 6"></path>`],
  ] as const)('draws the %s icon with unchanged markup', (status, name, children) => {
    mount();
    show(() => toast[status]({ title: 'T' }));
    const [item] = items();
    if (!item) throw new Error('no toast');
    expect(item.querySelector('.flg-toast-icon')?.innerHTML).toBe(
      `${SVG_OPEN}"${name}">${children}</svg>`,
    );
  });

  it('closes a toast after its time, and takes `duration` and `max`', () => {
    mount({ duration: 1000, max: 2 });
    show(() => {
      toast('a');
      toast('b');
      toast('c');
    });
    expect(items().map((item) => item.textContent)).toEqual(['a', 'b']);
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(items().map((item) => item.textContent)).toEqual(['c']);
  });

  it('reads an error from the assertive region, and drops the copy when it closes', () => {
    mount();
    show(() => toast.error({ title: 'Not sent', description: 'Check the connection.' }));
    const [item] = items();
    expect(item).toHaveAttribute('aria-live', 'off');
    const assertive = region().querySelector('[aria-live="assertive"]');
    expect(assertive).toHaveTextContent('Error: Not sent');
    expect(assertive).toHaveTextContent('Check the connection.');
    // One wrapper per error, read whole when it is updated; a new error announces only itself.
    const copies = assertive?.children ?? [];
    expect(copies).toHaveLength(1);
    expect(copies[0]).toHaveAttribute('aria-atomic', 'true');
    expect(copies[0]).toHaveTextContent('Error: Not sentCheck the connection.');
    show(() => toast.dismiss());
    expect(assertive).toBeEmptyDOMElement();
    // Other toasts are read from the polite list.
    show(() => toast.warning('Low space'));
    expect(items()[0]).not.toHaveAttribute('aria-live');
    expect(assertive).toBeEmptyDOMElement();
  });

  it('stops the time under the pointer', () => {
    mount({ duration: 1000 });
    show(() => toast('Saved'));
    act(() => {
      vi.advanceTimersByTime(400);
    });
    fireEvent.pointerEnter(region());
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(items()).toHaveLength(1);
    fireEvent.pointerLeave(region());
    act(() => {
      vi.advanceTimersByTime(600);
    });
    expect(items()).toHaveLength(0);
  });

  it('stops the time while focus is in the region', () => {
    mount({ duration: 1000 });
    show(() => toast('Saved'));
    act(() => {
      vi.advanceTimersByTime(400);
    });
    const close = screen.getByRole('button', { hidden: true, name: 'Dismiss notification' });
    act(() => close.focus());
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(items()).toHaveLength(1);
    act(() => close.blur());
    act(() => {
      vi.advanceTimersByTime(599);
    });
    expect(items()).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(items()).toHaveLength(0);
  });

  it('stops the time while the page is hidden', () => {
    mount({ duration: 1000 });
    show(() => toast('Saved'));
    act(() => {
      vi.advanceTimersByTime(400);
    });
    const visibility = vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(items()).toHaveLength(1);
    visibility.mockReturnValue('visible');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    act(() => {
      vi.advanceTimersByTime(599);
    });
    expect(items()).toHaveLength(1);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(items()).toHaveLength(0);
  });

  it('moves focus to the region with its hotkey, only while a toast shows', () => {
    mount({ hotkey: 'F6' });
    fireEvent.keyDown(document.body, { key: 'F6' });
    expect(region()).not.toHaveFocus();
    show(() => toast('Saved'));
    fireEvent.keyDown(document.body, { key: 'F6', ctrlKey: true });
    fireEvent.keyDown(document.body, { key: 'F8' });
    expect(region()).not.toHaveFocus();
    expect(fireEvent.keyDown(document.body, { key: 'F6' })).toBe(false);
    expect(region()).toHaveFocus();
  });

  it('closes the toast that holds focus on Esc, and hands focus on: next, before, then back', () => {
    render(<button type="button">Save</button>);
    mount();
    show(() => {
      toast('a');
      toast('b');
      toast('c');
    });
    const save = screen.getByRole('button', { name: 'Save' });
    act(() => save.focus());
    fireEvent.keyDown(save, { key: 'F8' });
    expect(region()).toHaveFocus();
    const b = items()[1];
    if (!b) throw new Error('no toast b');
    act(() =>
      within(b).getByRole('button', { hidden: true, name: 'Dismiss notification' }).focus(),
    );
    // Prevented, so a Dialog around the region stays open.
    expect(fireEvent.keyDown(document.activeElement ?? b, { key: 'Escape' })).toBe(false);
    expect(items().map((item) => item.textContent)).toEqual(['a', 'c']);
    // The toast that took its place.
    expect(items()[1]).toHaveFocus();
    fireEvent.keyDown(items()[1] ?? b, { key: 'Escape' });
    // None after it: the one before.
    expect(items()[0]).toHaveFocus();
    fireEvent.keyDown(items()[0] ?? b, { key: 'Escape' });
    // None left: back to where focus was before it came into the region.
    expect(items()).toHaveLength(0);
    expect(save).toHaveFocus();
  });

  it('leaves focus where the user moved it, and on the body when its old place is gone', () => {
    const { rerender } = render(<button type="button">Save</button>);
    mount();
    show(() => toast('a'));
    const save = screen.getByRole('button', { name: 'Save' });
    act(() => save.focus());
    fireEvent.keyDown(save, { key: 'F8' });
    act(() => items()[0]?.focus());
    rerender(<span />);
    fireEvent.keyDown(items()[0] ?? region(), { key: 'Escape' });
    expect(document.body).toHaveFocus();
    // Focus that the user moved out stays there when a toast closes.
    show(() => toast('b'));
    act(() => items()[0]?.focus());
    const other = document.createElement('button');
    document.body.append(other);
    act(() => other.focus());
    show(() => toast.dismiss());
    expect(other).toHaveFocus();
    other.remove();
  });

  it('leaves an Esc outside a toast, or one that something else took', () => {
    mount();
    show(() => toast('a'));
    // Esc on the region itself, after F8, hands focus back and is prevented, so a Dialog around the
    // region stays open.
    const before = document.createElement('button');
    document.body.append(before);
    act(() => before.focus());
    fireEvent.keyDown(before, { key: 'F8' });
    expect(region()).toHaveFocus();
    expect(fireEvent.keyDown(region(), { key: 'Escape' })).toBe(false);
    expect(before).toHaveFocus();
    expect(items()).toHaveLength(1);
    before.remove();
    // An open Tooltip takes Esc in the capture phase.
    const take = (event: Event) => event.preventDefault();
    document.addEventListener('keydown', take, true);
    act(() => region().focus());
    fireEvent.keyDown(region(), { key: 'Escape' });
    expect(region()).toHaveFocus();
    act(() => items()[0]?.focus());
    fireEvent.keyDown(items()[0] ?? region(), { key: 'Escape' });
    document.removeEventListener('keydown', take, true);
    expect(items()).toHaveLength(1);
  });

  it('runs the time again once focus has left with the toast that held it', () => {
    render(<button type="button">Save</button>);
    mount({ duration: 1000 });
    show(() => toast('a'));
    act(() => items()[0]?.focus());
    fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Dismiss notification' }));
    show(() => toast('b'));
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(items()).toHaveLength(0);
  });

  it('moves the region into the host of the modal on top, and back to the page', () => {
    mount();
    show(() => toast({ title: 'Saved', duration: Infinity }));
    act(() => {
      vi.advanceTimersByTime(0);
    });
    const dialog = document.createElement('dialog');
    const host = document.createElement('div');
    dialog.append(host);
    document.body.append(dialog);
    let unregister = () => {};
    act(() => {
      unregister = registerModal({ dialog, host });
    });
    // Inside the modal's top layer, a plain element; the toast that shows comes with it.
    expect(host).toContainElement(region());
    expect(region()).not.toHaveAttribute('popover');
    expect(items()[0]).toHaveTextContent('Saved');
    act(() => unregister());
    expect(host).toBeEmptyDOMElement();
    expect(region()).toHaveAttribute('popover', 'manual');
    expect(items()[0]).toHaveTextContent('Saved');
    dialog.remove();
  });

  describe('when the region moves', () => {
    function modal() {
      const dialog = document.createElement('dialog');
      const host = document.createElement('div');
      dialog.append(host);
      document.body.append(dialog);
      return { dialog, host };
    }
    const hostItems = (host: HTMLElement) =>
      within(host).queryAllByRole('listitem', { hidden: true });

    // A characterization test: it passed before the hold stopped being written during render, and
    // must keep passing. StrictMode renders twice, so it runs the hold's render-time rule twice.
    it('holds the same in StrictMode: what the old region showed comes along, the rest a task later', () => {
      render(
        <StrictMode>
          <Toaster />
        </StrictMode>,
      );
      act(() => {
        vi.advanceTimersByTime(0);
      });
      show(() => toast({ title: 'Saved', duration: Infinity }));
      act(() => {
        vi.advanceTimersByTime(0);
      });
      const { dialog, host } = modal();
      let unregister = () => {};
      act(() => {
        unregister = registerModal({ dialog, host });
      });
      expect(hostItems(host)).toHaveLength(1);
      act(() => {
        toast({ title: 'Later', duration: Infinity });
      });
      expect(hostItems(host)).toHaveLength(1);
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(hostItems(host)).toHaveLength(2);
      act(() => unregister());
      dialog.remove();
    });

    it('lets a toast shown as the region moves in a task after it', () => {
      mount();
      const { dialog, host } = modal();
      let unregister = () => {};
      act(() => {
        unregister = registerModal({ dialog, host });
      });
      act(() => {
        toast('Saved');
        unregister();
      });
      expect(items()).toHaveLength(0);
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(items()).toHaveLength(1);
      expect(items()[0]).toHaveTextContent('Saved');
      act(() => {
        vi.advanceTimersByTime(0);
      });
      // The mirror case: a toast shown as a modal opens.
      act(() => {
        toast('Opened');
        unregister = registerModal({ dialog, host });
      });
      expect(hostItems(host)).toHaveLength(1);
      expect(hostItems(host)[0]).toHaveTextContent('Saved');
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(hostItems(host)).toHaveLength(2);
      act(() => unregister());
      dialog.remove();
    });

    it('holds the assertive copy of an error shown as the region moves', () => {
      mount();
      const { dialog, host } = modal();
      let unregister = () => {};
      act(() => {
        unregister = registerModal({ dialog, host });
      });
      act(() => {
        toast.error('Not sent');
        unregister();
      });
      const assertive = () => region().querySelector('[aria-live="assertive"]');
      expect(assertive()).toBeEmptyDOMElement();
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(assertive()).toHaveTextContent('Error: Not sent');
      dialog.remove();
    });

    it('moves a toast that was already shown at once, without a slide-in', () => {
      mount();
      const { dialog, host } = modal();
      show(() => toast({ title: 'Saved', duration: Infinity }));
      act(() => {
        vi.advanceTimersByTime(0);
      });
      let unregister = () => {};
      act(() => {
        unregister = registerModal({ dialog, host });
      });
      act(() => unregister());
      // No timer has passed: the toast that showed is in the new region, marked as moved.
      expect(items()).toHaveLength(1);
      expect(items()[0]).toHaveTextContent('Saved');
      expect(items()[0]).toHaveAttribute('data-moved');
      show(() => toast({ title: 'Later', duration: Infinity }));
      expect(items()).toHaveLength(1);
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(items()).toHaveLength(2);
      expect(items()[1]).not.toHaveAttribute('data-moved');
      dialog.remove();
    });

    // The library's own Dialog leaves and enters the modal stack in a layout effect, after the
    // commit that changes `open`, so a toast shown in that handler is already in the old region.
    function Host({ startOpen, label }: { startOpen: boolean; label: string }) {
      const [open, setOpen] = useState(startOpen);
      return (
        <>
          <button
            type="button"
            onClick={() => {
              toast(label);
              setOpen(!startOpen);
            }}
          >
            Go
          </button>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent>
              <DialogTitle>Title</DialogTitle>
              <button
                type="button"
                onClick={() => {
                  toast(label);
                  setOpen(false);
                }}
              >
                Go inside
              </button>
            </DialogContent>
          </Dialog>
        </>
      );
    }
    const labelled = () => screen.getAllByRole('button', { hidden: true, name: 'Go inside' })[0];

    it('holds a toast shown as the library Dialog closes, for a task', () => {
      mount();
      render(<Host startOpen label="Saved" />);
      expect(region().closest('dialog')).not.toBeNull();
      // Let the region settle in the dialog, as it has by the time a user clicks.
      act(() => {
        vi.advanceTimersByTime(0);
      });
      fireEvent.click(labelled() as HTMLElement);
      expect(region().closest('dialog')).toBeNull();
      expect(items()).toHaveLength(0);
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(items()).toHaveLength(1);
      expect(items()[0]).toHaveTextContent('Saved');
      expect(items()[0]).not.toHaveAttribute('data-moved');
    });

    it('holds a toast shown as the library Dialog opens, for a task', () => {
      mount();
      render(<Host startOpen={false} label="Opened" />);
      fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Go' }));
      expect(region().closest('dialog')).not.toBeNull();
      expect(items()).toHaveLength(0);
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(items()).toHaveLength(1);
      expect(items()[0]).not.toHaveAttribute('data-moved');
    });

    it('moves at once a toast that sat a task in the region before the Dialog closed', () => {
      mount();
      render(<Host startOpen label="Saved" />);
      show(() => toast({ title: 'Old', duration: Infinity }));
      act(() => {
        vi.advanceTimersByTime(0);
      });
      // The region moved in with the Dialog just now: one task puts the toast in, one more settles it.
      act(() => {
        vi.advanceTimersByTime(0);
      });
      fireEvent.click(labelled() as HTMLElement);
      expect(items().map((item) => item.textContent)).toEqual(['Old']);
      expect(items()[0]).toHaveAttribute('data-moved');
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(items()).toHaveLength(2);
    });

    it('lets go of the focus pause too, so a toast closes after its time', () => {
      mount({ duration: 1000 });
      const { dialog, host } = modal();
      show(() => toast('Saved'));
      act(() => screen.getByRole('button', { hidden: true, name: 'Dismiss notification' }).focus());
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(items()).toHaveLength(1);
      let unregister = () => {};
      act(() => {
        unregister = registerModal({ dialog, host });
      });
      expect(host).toContainElement(region());
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(hostItems(host)).toHaveLength(0);
      act(() => unregister());
      dialog.remove();
    });

    it('lets go of the hover pause, so a toast closes after its time', () => {
      mount({ duration: 1000 });
      const { dialog, host } = modal();
      show(() => toast('Saved'));
      fireEvent.pointerEnter(region());
      act(() => {
        vi.advanceTimersByTime(5000);
      });
      expect(items()).toHaveLength(1);
      let unregister = () => {};
      act(() => {
        unregister = registerModal({ dialog, host });
      });
      expect(hostItems(host)).toHaveLength(1);
      act(() => {
        vi.advanceTimersByTime(1000);
      });
      expect(hostItems(host)).toHaveLength(0);
      act(() => unregister());
      dialog.remove();
    });

    it('forgets a moved toast once it has left, so a new one with its id slides in', () => {
      mount();
      const { dialog, host } = modal();
      show(() => toast({ id: 'saved', title: 'Saved', duration: Infinity }));
      act(() => {
        vi.advanceTimersByTime(0);
      });
      let unregister = () => {};
      act(() => {
        unregister = registerModal({ dialog, host });
      });
      expect(hostItems(host)[0]).toHaveAttribute('data-moved');
      act(() => {
        vi.advanceTimersByTime(0);
      });
      // The toast closes, and the same id shows again while the same modal stays open.
      show(() => toast.dismiss('saved'));
      expect(hostItems(host)).toHaveLength(0);
      show(() => toast({ id: 'saved', title: 'Saved again', duration: Infinity }));
      act(() => {
        vi.advanceTimersByTime(0);
      });
      expect(hostItems(host)).toHaveLength(1);
      expect(hostItems(host)[0]).not.toHaveAttribute('data-moved');
      act(() => unregister());
      dialog.remove();
    });
  });

  it('gives focus back when the last toast closes while the region itself holds it', () => {
    render(<button type="button">Save</button>);
    mount();
    show(() => toast('a'));
    const save = screen.getByRole('button', { name: 'Save' });
    act(() => save.focus());
    fireEvent.keyDown(save, { key: 'F8' });
    expect(region()).toHaveFocus();
    show(() => toast.dismiss());
    expect(save).toHaveFocus();
  });

  it('falls back to the body when the region has nowhere to hand focus back to', () => {
    mount();
    show(() => toast('a'));
    fireEvent.keyDown(document.body, { key: 'F8' });
    expect(region()).toHaveFocus();
    fireEvent.keyDown(region(), { key: 'Escape' });
    expect(document.body).toHaveFocus();
    fireEvent.keyDown(document.body, { key: 'F8' });
    expect(region()).toHaveFocus();
    show(() => toast.dismiss());
    expect(document.body).toHaveFocus();
  });

  it('keeps where focus came from when the window loses focus and gets it back', () => {
    render(<button type="button">Save</button>);
    mount();
    show(() => toast('a'));
    const save = screen.getByRole('button', { name: 'Save' });
    act(() => save.focus());
    fireEvent.keyDown(save, { key: 'F8' });
    const hasFocus = vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    // A blur with no relatedTarget, then the focus coming back with none either.
    fireEvent.blur(region(), { relatedTarget: null });
    hasFocus.mockReturnValue(true);
    fireEvent.focus(region(), { relatedTarget: null });
    show(() => toast.dismiss());
    expect(save).toHaveFocus();
  });

  it('copies an error with a block-level title without a nesting error', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    mount();
    show(() => toast.error({ title: <div>Not sent</div>, description: <div>Try again</div> }));
    expect(error).not.toHaveBeenCalled();
  });

  it('keeps the same item when `duration` or `max` changes', () => {
    const { rerender } = render(<Toaster duration={5000} />);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    show(() => toast('Saved'));
    const item = items()[0];
    rerender(<Toaster duration={8000} max={5} />);
    expect(items()[0]).toBe(item);
  });

  it('takes its labels, position and class', () => {
    mount({
      position: 'top-right',
      hotkey: 'F6',
      className: 'mine',
      labels: { region: 'Thông báo', dismiss: 'Đóng', success: 'Thành công' },
    });
    show(() => toast.success('Đã lưu'));
    const section = region();
    // jsdom names no hidden element, so the label is read off the attribute.
    expect(section).toHaveAttribute('aria-label', 'Thông báo (F6)');
    expect(section).toHaveAttribute('data-position', 'top-right');
    expect(section).toHaveClass('flg-toaster', 'mine');
    expect(
      within(section).getByRole('img', { hidden: true, name: 'Thành công' }),
    ).toBeInTheDocument();
    expect(within(section).getByRole('button', { hidden: true, name: 'Đóng' })).toBeInTheDocument();
  });

  it('lets only the first Toaster show the toasts; another warns and renders nothing', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <>
        <Toaster />
        <Toaster position="top-left" />
      </>,
    );
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(screen.getAllByRole('region', { hidden: true })).toHaveLength(1);
    expect(region()).toHaveAttribute('data-position', 'bottom-center');
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      WARN_PREFIX +
        ' More than one <Toaster> is mounted. Only the first shows toasts; this one ' +
        'renders nothing.',
    );
  });

  it('keeps the configuration of the Toaster that shows, whatever a later Toaster asks for', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(<Toaster max={5} duration={8000} />);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    rerender(
      <>
        <Toaster max={5} duration={8000} />
        <Toaster />
      </>,
    );
    act(() => {
      vi.advanceTimersByTime(0);
    });
    show(() => {
      for (let n = 1; n <= 5; n += 1) toast(`t${n}`);
    });
    expect(items()).toHaveLength(5);
    act(() => {
      vi.advanceTimersByTime(7999);
    });
    expect(items()).toHaveLength(5);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(items()).toHaveLength(0);
  });

  it('holds the time only for keyboard focus, not for focus that a click gave', () => {
    mount({ duration: 1000 });
    show(() => toast('a'));
    keyboard = false;
    // A click into the toast: focus that is not `:focus-visible` does not hold the time.
    act(() => items()[0]?.focus());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(items()).toHaveLength(0);
    // Keyboard focus does.
    keyboard = true;
    show(() => toast('b'));
    act(() => items()[0]?.focus());
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(items()).toHaveLength(1);
    // Focus that a click then gives to another control in the region lets the time run again.
    keyboard = false;
    act(() => screen.getByRole('button', { hidden: true, name: 'Dismiss notification' }).focus());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(items()).toHaveLength(0);
  });

  it('treats focus as keyboard focus where `:focus-visible` is not supported', () => {
    mount({ duration: 1000 });
    show(() => toast('a'));
    keyboard = false;
    supported = false;
    act(() => items()[0]?.focus());
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(items()).toHaveLength(1);
  });

  it('leaves a toast that its action updated by id, or that its action kept open', () => {
    mount();
    show(() =>
      toast({
        id: 'send',
        title: 'Not sent',
        action: {
          label: 'Retry',
          onClick: () => {
            toast({ id: 'send', title: 'Retrying…', duration: Infinity });
          },
        },
      }),
    );
    fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Retry' }));
    expect(items()).toHaveLength(1);
    expect(items()[0]).toHaveTextContent('Retrying…');
    show(() => toast.dismiss());
    show(() =>
      toast({
        title: 'Kept',
        action: { label: 'Look', onClick: (event) => event.preventDefault() },
      }),
    );
    fireEvent.click(screen.getByRole('button', { hidden: true, name: 'Look' }));
    expect(items()).toHaveLength(1);
    expect(items()[0]).toHaveTextContent('Kept');
  });

  it('hands the toasts to a Toaster that waited when the one that showed them unmounts', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(
      <>
        <Toaster key="a" position="top-left" />
        <Toaster key="b" position="top-right" />
      </>,
    );
    act(() => {
      vi.advanceTimersByTime(0);
    });
    show(() => toast({ title: 'Saved', duration: Infinity }));
    expect(region()).toHaveAttribute('data-position', 'top-left');
    // The key keeps B mounted while A goes.
    rerender(
      <>
        <Toaster key="b" position="top-right" />
      </>,
    );
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(screen.getAllByRole('region', { hidden: true })).toHaveLength(1);
    expect(region()).toHaveAttribute('data-position', 'top-right');
    expect(items()).toHaveLength(1);
    expect(items()[0]).toHaveTextContent('Saved');
  });

  it('hands the toasts to a waiting Toaster under StrictMode, in mount order', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(
      <StrictMode>
        <>
          <Toaster key="a" position="top-left" />
          <Toaster key="b" position="top-right" />
        </>
      </StrictMode>,
    );
    act(() => {
      vi.advanceTimersByTime(0);
    });
    show(() => toast({ title: 'Saved', duration: Infinity }));
    expect(region()).toHaveAttribute('data-position', 'top-left');
    rerender(
      <StrictMode>
        <>
          <Toaster key="b" position="top-right" />
        </>
      </StrictMode>,
    );
    act(() => {
      vi.advanceTimersByTime(0);
    });
    expect(screen.getAllByRole('region', { hidden: true })).toHaveLength(1);
    expect(region()).toHaveAttribute('data-position', 'top-right');
    expect(items()).toHaveLength(1);
    expect(items()[0]).toHaveTextContent('Saved');
  });

  it('forgets the toast that held focus once focus left without a blur', () => {
    mount();
    show(() => {
      toast({ id: 'a', title: 'A', duration: 1000, action: { label: 'Go', onClick: () => {} } });
      toast({ title: 'B', duration: 3000 });
    });
    act(() => screen.getByRole('button', { hidden: true, name: 'Go' }).focus());
    // The button goes with the update, and focus drops to the body with no `focusout`.
    show(() => toast({ id: 'a', title: 'A again', duration: 1000 }));
    expect(document.body).toHaveFocus();
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    expect(items().map((item) => item.textContent)).toEqual(['B']);
    // Focus does not follow a toast that no longer held it, and the other toast's time runs.
    expect(document.body).toHaveFocus();
    act(() => {
      vi.advanceTimersByTime(2000);
    });
    expect(items()).toHaveLength(0);
  });

  it('keeps the default of a label that is given as undefined', () => {
    mount({ labels: { region: undefined, success: undefined } });
    show(() => toast.success('Saved'));
    expect(region()).toHaveAttribute('aria-label', 'Notifications (F8)');
    expect(
      within(region()).getByRole('img', { hidden: true, name: 'Success' }),
    ).toBeInTheDocument();
  });

  it('leaves the hotkey alone while an IME composes', () => {
    mount({ hotkey: 'F6' });
    show(() => toast('Saved'));
    expect(fireEvent.keyDown(document.body, { key: 'F6', isComposing: true })).toBe(true);
    expect(region()).not.toHaveFocus();
  });

  it('queues no settle timer for a render that shows the same toasts', () => {
    const { rerender } = render(<Toaster />);
    act(() => {
      vi.advanceTimersByTime(0);
    });
    show(() => toast({ title: 'Saved', duration: Infinity }));
    act(() => {
      vi.advanceTimersByTime(0);
    });
    const timers = vi.getTimerCount();
    for (const className of ['one', 'two', 'three']) rerender(<Toaster className={className} />);
    expect(vi.getTimerCount()).toBe(timers);
    expect(items()).toHaveLength(1);
  });

  it('renders a top position newest first, so Tab follows the screen', () => {
    mount({ position: 'top-right' });
    show(() => {
      toast('a');
      toast('b');
      toast('c');
    });
    expect(items().map((item) => item.textContent)).toEqual(['c', 'b', 'a']);
  });

  it('keeps a bottom position oldest first', () => {
    mount({ position: 'bottom-left' });
    show(() => {
      toast('a');
      toast('b');
      toast('c');
    });
    expect(items().map((item) => item.textContent)).toEqual(['a', 'b', 'c']);
  });

  it('hands focus on in screen order at a top position: the toast below, else the one above', () => {
    mount({ position: 'top-center' });
    show(() => {
      toast({ title: 'a', duration: Infinity });
      toast({ title: 'b', duration: Infinity });
      toast({ title: 'c', duration: Infinity });
    });
    // On screen, top to bottom: c, b, a.
    act(() => items()[1]?.focus());
    fireEvent.keyDown(items()[1] ?? region(), { key: 'Escape' });
    expect(items().map((item) => item.textContent)).toEqual(['c', 'a']);
    // The toast that takes its place on screen, which sits below it.
    expect(items()[1]).toHaveFocus();
    fireEvent.keyDown(items()[1] ?? region(), { key: 'Escape' });
    // None below: the one above it on screen.
    expect(items().map((item) => item.textContent)).toEqual(['c']);
    expect(items()[0]).toHaveFocus();
  });

  it('passes id, style and data-testid to the section', () => {
    mount({ id: 'my-toaster', style: { color: 'red' }, 'data-testid': 'toaster' } as ToasterProps);
    const section = region();
    expect(section).toHaveAttribute('id', 'my-toaster');
    expect(section).toHaveAttribute('data-testid', 'toaster');
    expect(section.getAttribute('style')).toContain('color: red');
  });

  it('ignores aria-label, role, popover and tabIndex given by the user', () => {
    // The type leaves these out; plain JS can still pass them.
    mount({
      'aria-label': 'custom',
      role: 'status',
      popover: 'auto',
      tabIndex: 0,
    } as unknown as ToasterProps);
    const section = region();
    expect(section).toHaveAttribute('aria-label', 'Notifications (F8)');
    expect(section).not.toHaveAttribute('role');
    expect(section).toHaveAttribute('popover', 'manual');
    expect(section).toHaveAttribute('tabindex', '-1');
  });

  it('drops an aria-labelledby given by an untyped caller, so the name keeps its hotkey hint', () => {
    const props = { 'aria-labelledby': 'heading' } as unknown as ToasterProps;
    mount(props);
    const section = region();
    expect(section).not.toHaveAttribute('aria-labelledby');
    expect(section).toHaveAttribute('aria-label', 'Notifications (F8)');
  });

  it('runs a user onKeyDown, and Esc still closes the focused toast', () => {
    const userKeyDown = vi.fn();
    mount({ onKeyDown: userKeyDown });
    show(() => toast('Saved'));
    act(() => items()[0]?.focus());
    fireEvent.keyDown(items()[0] ?? region(), { key: 'Escape' });
    expect(userKeyDown).toHaveBeenCalled();
    expect(items()).toHaveLength(0);
  });

  it('runs a user onFocus and onBlur, and the focus pause still holds and releases the time', () => {
    const userFocus = vi.fn();
    const userBlur = vi.fn();
    mount({ duration: 1000, onFocus: userFocus, onBlur: userBlur });
    show(() => toast('Saved'));
    act(() => vi.advanceTimersByTime(400));
    const close = screen.getByRole('button', { hidden: true, name: 'Dismiss notification' });
    act(() => close.focus());
    expect(userFocus).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(5000));
    expect(items()).toHaveLength(1);
    act(() => close.blur());
    expect(userBlur).toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(599));
    expect(items()).toHaveLength(1);
    act(() => vi.advanceTimersByTime(1));
    expect(items()).toHaveLength(0);
  });

  it('matches the hotkey exactly, so Shift+T is not t', () => {
    mount({ hotkey: 't' });
    show(() => toast('Saved'));
    fireEvent.keyDown(document.body, { key: 'T', shiftKey: true });
    expect(region()).not.toHaveFocus();
    expect(fireEvent.keyDown(document.body, { key: 't' })).toBe(false);
    expect(region()).toHaveFocus();
  });

  it('leaves a single-character hotkey alone while the user types in an editable element', () => {
    render(
      <div>
        <input aria-label="name" />
        <textarea aria-label="bio" />
        <select aria-label="pick">
          <option>a</option>
        </select>
        <div contentEditable suppressContentEditableWarning>
          <b data-testid="inner">x</b>
        </div>
      </div>,
    );
    mount({ hotkey: 't' });
    show(() => toast('Saved'));
    const targets = [
      screen.getByLabelText('name'),
      screen.getByLabelText('bio'),
      screen.getByLabelText('pick'),
      screen.getByTestId('inner'),
    ];
    for (const target of targets) {
      // Not prevented: the letter is typed, and focus stays where it is.
      expect(fireEvent.keyDown(target, { key: 't' })).toBe(true);
      expect(region()).not.toHaveFocus();
    }
  });

  it('takes a letter hotkey from an input that is not for typing', () => {
    render(
      <div>
        {['checkbox', 'radio', 'button', 'range', 'color', 'file', 'submit', 'reset', 'image'].map(
          (type) => (
            <input key={type} type={type} aria-label={type} />
          ),
        )}
      </div>,
    );
    mount({ hotkey: 't' });
    show(() => toast('Saved'));
    for (const type of ['checkbox', 'radio', 'button', 'range', 'color', 'file', 'submit']) {
      const input = screen.getByLabelText(type);
      expect(fireEvent.keyDown(input, { key: 't' })).toBe(false);
      expect(region()).toHaveFocus();
      act(() => input.focus());
    }
  });

  it('leaves a letter hotkey alone for an input in a shadow tree', () => {
    const host = document.createElement('div');
    document.body.append(host);
    const input = document.createElement('input');
    host.attachShadow({ mode: 'open' }).append(input);
    mount({ hotkey: 't' });
    show(() => toast('Saved'));
    // At the document the target is the host; the path still starts at the input.
    expect(fireEvent.keyDown(input, { key: 't', composed: true })).toBe(true);
    expect(region()).not.toHaveFocus();
    host.remove();
  });

  it('still takes a named hotkey from an editable element', () => {
    render(<input aria-label="name" />);
    mount();
    show(() => toast('Saved'));
    const input = screen.getByLabelText('name');
    act(() => input.focus());
    expect(fireEvent.keyDown(input, { key: 'F8' })).toBe(false);
    expect(region()).toHaveFocus();
  });

  it('keeps the focus bookkeeping when a user onBlur or onFocus prevents the event', () => {
    const prevent = (event: { preventDefault: () => void }) => event.preventDefault();
    mount({ duration: 1000, onFocus: prevent, onBlur: prevent });
    show(() => toast('Saved'));
    act(() => vi.advanceTimersByTime(400));
    const close = screen.getByRole('button', { hidden: true, name: 'Dismiss notification' });
    act(() => close.focus());
    act(() => vi.advanceTimersByTime(5000));
    expect(items()).toHaveLength(1);
    act(() => close.blur());
    act(() => vi.advanceTimersByTime(600));
    expect(items()).toHaveLength(0);
  });

  it('hands focus back on Esc even when a user onFocus prevented the focus event', () => {
    render(<button type="button">Save</button>);
    mount({ onFocus: (event) => event.preventDefault() });
    show(() => toast('a'));
    const save = screen.getByRole('button', { name: 'Save' });
    act(() => save.focus());
    fireEvent.keyDown(save, { key: 'F8' });
    expect(region()).toHaveFocus();
    fireEvent.keyDown(region(), { key: 'Escape' });
    expect(save).toHaveFocus();
  });

  it('ignores a keydown that has no key, as the browser sends for an autofill pick', () => {
    mount({ hotkey: 't' });
    show(() => toast('Saved'));
    const before = document.activeElement;
    // A listener that throws does not make dispatchEvent throw; the error goes to the window.
    const errors: unknown[] = [];
    const onError = (event: ErrorEvent) => {
      event.preventDefault();
      errors.push(event.error);
    };
    window.addEventListener('error', onError);
    try {
      document.body.dispatchEvent(new Event('keydown', { bubbles: true }));
    } finally {
      window.removeEventListener('error', onError);
    }
    expect(errors).toEqual([]);
    expect(document.activeElement).toBe(before);
    expect(region()).not.toHaveFocus();
  });

  describe('when a toast comes or goes', () => {
    /** Every call, in order: what it was, for which toast, and what the region showed by then. */
    let calls: string[];
    const title = (el: Element) => el.querySelector('.flg-toast-title')!.textContent;
    const shown = () => items().map(title).join(' ');
    const add = (...titles: string[]) => {
      for (const name of titles) toast({ id: name, title: name, duration: Infinity });
    };
    const passTask = () =>
      act(() => {
        vi.advanceTimersByTime(0);
      });
    beforeEach(() => {
      calls = [];
      vi.mocked(takeCopy).mockImplementation((real, frame) => {
        calls.push(`take ${title(real)} of ${frame === region() ? 'the region' : '?'}: ${shown()}`);
        return true;
      });
      vi.mocked(showCopy).mockImplementation((real) => {
        calls.push(`show ${title(real)}: ${shown()}`);
      });
      vi.mocked(placesOf).mockImplementation((rows) => {
        const toasts = [...rows];
        calls.push(`measure ${toasts.map(title).join(' ')}: ${shown()}`);
        return new Map(toasts.map((el) => [el, { x: 0, y: 0 }]));
      });
      vi.mocked(glide).mockImplementation((row, places, delay) => {
        const wait = delay ? ` after ${delay}` : '';
        calls.push(`glide ${title(row)}${places.has(row) ? '' : '?'}${wait}: ${shown()}`);
      });
    });
    afterEach(() => {
      for (const mock of [takeCopy, showCopy, placesOf, glide]) vi.mocked(mock).mockReset();
    });

    it('copies the one that closes while it is still there, and moves the others after', () => {
      mount();
      show(() => add('One', 'Two', 'Three'));
      calls = [];
      show(() => toast.dismiss('Two'));
      expect(calls).toEqual([
        'take Two of the region: One Two Three',
        'measure One Three: One Two Three',
        'show Two: One Three',
        'glide One: One Three',
        'glide Three: One Three',
      ]);
    });

    it('copies each of those that close at once', () => {
      mount();
      show(() => add('One', 'Two'));
      calls = [];
      show(() => toast.dismiss());
      expect(calls).toEqual([
        'take One of the region: One Two',
        'take Two of the region: One Two',
        'measure : One Two',
        'show One: ',
        'show Two: ',
      ]);
    });

    it('shows no copy of a toast that cannot be copied', () => {
      mount();
      show(() => add('One', 'Two'));
      vi.mocked(takeCopy).mockReturnValue(false);
      calls = [];
      show(() => toast.dismiss('One'));
      expect(calls).toEqual(['measure Two: One Two', 'glide Two: Two']);
    });

    it('makes room for a new one, also for one that waited for the place of another', () => {
      mount({ max: 2 });
      show(() => add('One'));
      calls = [];
      show(() => add('Two', 'Three'));
      expect(calls).toEqual(['measure One: One', 'glide One: One Two']);
      calls = [];
      show(() => toast.dismiss('One'));
      expect(calls).toEqual([
        'take One of the region: One Two',
        'measure Two: One Two',
        'show One: Two Three',
        'glide Two: Two Three',
      ]);
    });

    describe('and a toast takes 180ms to slide out', () => {
      const style = { '--flg-duration-exit': '180ms' } as CSSProperties;
      const glides = () => calls.filter((call) => call.startsWith('glide'));

      it('lets the others wait for one that closes', () => {
        mount({ style });
        show(() => add('One', 'Two', 'Three'));
        calls = [];
        show(() => toast.dismiss('Two'));
        expect(glides()).toEqual([
          'glide One after 180: One Three',
          'glide Three after 180: One Three',
        ]);
      });

      it('moves them at once when another comes in as one closes', () => {
        mount({ style, max: 2 });
        show(() => add('One', 'Two', 'Three'));
        calls = [];
        // Three has waited for room.
        show(() => toast.dismiss('One'));
        expect(glides()).toEqual(['glide Two: Two Three']);
        calls = [];
        show(() => {
          toast.dismiss('Two');
          add('Four');
        });
        expect(glides()).toEqual(['glide Three: Three Four']);
      });

      it('moves them at once when nothing slides out', () => {
        const { rerender } = mount({ style });
        show(() => add('One', 'Two', 'Three'));
        calls = [];
        rerender(<Toaster style={style} max={2} />);
        expect(glides()).toEqual(['glide One: One Two', 'glide Two: One Two']);
        // Too much is in it to be copied, say.
        vi.mocked(takeCopy).mockReturnValue(false);
        show(() => toast.dismiss('Three'));
        calls = [];
        show(() => toast.dismiss('One'));
        expect(glides()).toEqual(['glide Two: Two']);
      });
    });

    it('copies none that only waits again', () => {
      const { rerender } = mount();
      show(() => add('One', 'Two'));
      calls = [];
      rerender(<Toaster max={1} />);
      expect(calls).toEqual(['measure One: One Two', 'glide One: One']);
    });

    it('moves those that change places: one that is closed and shown again at once', () => {
      mount();
      show(() => add('One', 'Two'));
      calls = [];
      show(() => {
        toast.dismiss('One');
        add('One');
      });
      expect(calls).toEqual([
        'measure One Two: One Two',
        'glide One: Two One',
        'glide Two: Two One',
      ]);
    });

    it('measures nothing when a toast is updated, nor when the Toaster changes', () => {
      const { rerender } = mount();
      show(() => add('One', 'Two'));
      calls = [];
      show(() => toast.success({ id: 'One', title: 'Done', duration: Infinity }));
      rerender(<Toaster className="mine" position="top-center" />);
      expect(shown()).toBe('Two Done');
      expect(calls).toEqual([]);
    });

    it('moves nothing when the region goes into a modal or back, or goes from the page', () => {
      const host = document.body.appendChild(document.createElement('div'));
      const { unmount } = mount();
      show(() => add('One', 'Two', 'Three'));
      passTask();
      calls = [];
      let close!: () => void;
      show(() => {
        close = registerModal({ dialog: document.createElement('dialog'), host });
      });
      passTask();
      expect(host.contains(region())).toBe(true);
      expect(calls).toEqual([]);

      // Inside it, a toast closes as it does on the page.
      show(() => toast.dismiss('One'));
      expect(calls).toHaveLength(5);
      expect(calls[0]).toBe('take One of the region: One Two Three');

      // One that closes as the region moves is gone at once.
      calls = [];
      show(() => {
        close();
        toast.dismiss('Two');
      });
      passTask();
      expect(host.contains(region())).toBe(false);
      expect(shown()).toBe('Three');
      unmount();
      expect(calls).toEqual([]);
      host.remove();
    });

    it('moves them once in StrictMode', () => {
      render(
        <StrictMode>
          <Toaster />
        </StrictMode>,
      );
      passTask();
      show(() => add('One', 'Two'));
      calls = [];
      show(() => toast.dismiss('One'));
      expect(calls).toEqual([
        'take One of the region: One Two',
        'measure Two: One Two',
        'show One: Two',
        'glide Two: Two',
      ]);
    });
  });
});
