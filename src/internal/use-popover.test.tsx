import { act, render } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { renderDiscardable } from '../../tests/discarded-render';
import { dropCopy, showCopy, takeCopy } from './leaving';
import { usePopover } from './use-popover';
import type { UsePopoverOptions } from './use-popover';
import { resetDevWarnings } from './warn';

// jsdom has no top layer, so nothing would be copied: what is asked for, and when, is tested here.
vi.mock('./leaving', () => ({
  takeCopy: vi.fn(),
  showCopy: vi.fn(),
  keepCopy: vi.fn(),
  dropCopy: vi.fn(),
}));

function Harness(options: UsePopoverOptions) {
  const ref = useRef<HTMLDivElement>(null);
  usePopover(ref, options);
  return <div ref={ref} data-testid="popover" />;
}

/**
 * Turns `el` into a popover that the browser refuses to show or hide a given number of times, as it
 * does while it is in the middle of showing or hiding another popover.
 */
function stubPopover(el: HTMLElement) {
  const state = { showing: false, refuseShow: 0, refuseHide: 0 };
  const refuse = () => {
    throw new DOMException('Another popover is being shown or hidden.', 'InvalidStateError');
  };
  el.showPopover = vi.fn(() => {
    if (state.refuseShow > 0) {
      state.refuseShow -= 1;
      refuse();
    }
    state.showing = true;
  });
  el.hidePopover = vi.fn(() => {
    if (state.refuseHide > 0) {
      state.refuseHide -= 1;
      refuse();
    }
    state.showing = false;
  });
  const matches = el.matches.bind(el);
  el.matches = ((selector: string) =>
    selector === ':popover-open' ? state.showing : matches(selector)) as typeof el.matches;
  return state;
}

const nextTask = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

// A trigger outside the popover and a control inside it, for the focus-return tests.
function WithTrigger(props: Omit<UsePopoverOptions, 'restoreFocusTo'>) {
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  usePopover(ref, { ...props, restoreFocusTo: () => trigger.current });
  return (
    <>
      <button ref={trigger} type="button">
        Trigger
      </button>
      <div ref={ref} data-testid="popover">
        <button type="button">Inside</button>
      </div>
    </>
  );
}

// The trigger inside a focusable panel, like a menu inside a Dialog.
function InAPanel(props: Omit<UsePopoverOptions, 'restoreFocusTo'>) {
  const ref = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  usePopover(ref, { ...props, restoreFocusTo: () => trigger.current });
  return (
    <div tabIndex={-1} data-testid="panel">
      <button ref={trigger} type="button">
        Trigger
      </button>
      <div ref={ref} data-testid="popover" />
    </div>
  );
}

const beforeToggle = (el: Element, newState: 'open' | 'closed') =>
  act(() => {
    el.dispatchEvent(Object.assign(new Event('beforetoggle'), { newState }));
  });

describe('usePopover', () => {
  beforeEach(() => resetDevWarnings());
  afterEach(() => vi.restoreAllMocks());

  it('returns focus to the trigger before the browser hides it (Esc, light dismiss)', () => {
    const { getByTestId, getByRole, rerender } = render(
      <WithTrigger open={false} onOpenChange={() => {}} />,
    );
    stubPopover(getByTestId('popover'));
    rerender(<WithTrigger open onOpenChange={() => {}} />);
    getByRole('button', { name: 'Inside' }).focus();
    // The browser's own hide: `beforetoggle` comes while the popover is still showing and focused.
    beforeToggle(getByTestId('popover'), 'closed');
    expect(getByRole('button', { name: 'Trigger' })).toHaveFocus();
  });

  it('leaves focus alone on beforetoggle for its own hide and for opening', () => {
    const { getByTestId, getByRole, rerender } = render(
      <WithTrigger open={false} onOpenChange={() => {}} />,
    );
    const el = getByTestId('popover');
    stubPopover(el);
    rerender(<WithTrigger open onOpenChange={() => {}} />);
    const inside = getByRole('button', { name: 'Inside' });
    inside.focus();
    beforeToggle(el, 'open');
    expect(inside).toHaveFocus();
    // The library's own hide already moved focus out before hiding; its beforetoggle does nothing.
    rerender(<WithTrigger open={false} onOpenChange={() => {}} />);
    inside.focus();
    beforeToggle(el, 'closed');
    expect(inside).toHaveFocus();
  });

  it('returns focus to the trigger that was pressed to close it, while the press left focus on or around it', () => {
    const { getByTestId, getByRole, rerender } = render(
      <InAPanel open={false} onOpenChange={() => {}} />,
    );
    stubPopover(getByTestId('popover'));
    rerender(<InAPanel open onOpenChange={() => {}} />);
    const trigger = getByRole('button', { name: 'Trigger' });
    // Safari does not focus a pressed button: it focuses the nearest focusable element around it.
    act(() => {
      trigger.dispatchEvent(new MouseEvent('pointerdown', { bubbles: true }));
    });
    getByTestId('panel').focus();
    rerender(<InAPanel open={false} onOpenChange={() => {}} />);
    expect(trigger).toHaveFocus();
  });

  it('leaves focus that the user moved elsewhere after a press on the trigger that closed nothing', () => {
    const { getByTestId, getByRole, rerender } = render(
      <>
        <WithTrigger open={false} onOpenChange={() => {}} />
        <button type="button">Outside</button>
      </>,
    );
    stubPopover(getByTestId('popover'));
    rerender(
      <>
        <WithTrigger open onOpenChange={() => {}} />
        <button type="button">Outside</button>
      </>,
    );
    // A press on the trigger that leaves the popover open (a submenu shown again), then the user
    // moves focus to another control.
    act(() => {
      getByRole('button', { name: 'Trigger' }).dispatchEvent(
        new MouseEvent('pointerdown', { bubbles: true }),
      );
    });
    const outside = getByRole('button', { name: 'Outside' });
    outside.focus();
    rerender(
      <>
        <WithTrigger open={false} onOpenChange={() => {}} />
        <button type="button">Outside</button>
      </>,
    );
    expect(outside).toHaveFocus();
  });

  it('calls onShown once the popover really shows', () => {
    const onShown = vi.fn();
    const { getByTestId, rerender } = render(
      <Harness open={false} onOpenChange={() => {}} onShown={onShown} />,
    );
    const popover = stubPopover(getByTestId('popover'));
    rerender(<Harness open onOpenChange={() => {}} onShown={onShown} />);
    expect(popover.showing).toBe(true);
    expect(onShown).toHaveBeenCalledOnce();
  });

  it('does not call onShown when it shows again for a parent that keeps it open', () => {
    const onOpenChange = vi.fn();
    const onShown = vi.fn();
    const { getByTestId, rerender } = render(
      <Harness open={false} onOpenChange={onOpenChange} onShown={onShown} />,
    );
    const el = getByTestId('popover');
    const popover = stubPopover(el);
    rerender(<Harness open onOpenChange={onOpenChange} onShown={onShown} />);
    expect(onShown).toHaveBeenCalledOnce();
    // A light dismiss: the browser hides it and fires `toggle`. The parent keeps `open` true.
    popover.showing = false;
    act(() => {
      el.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    });
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(popover.showing).toBe(true);
    // Shown again to stay in step, not opened: focus is not moved into it.
    expect(onShown).toHaveBeenCalledOnce();
  });

  it('does not show a popover the browser is closing again before its toggle is handled', () => {
    const onOpenChange = vi.fn();
    const { getByTestId, rerender } = render(<Harness open={false} onOpenChange={onOpenChange} />);
    const el = getByTestId('popover');
    const popover = stubPopover(el);
    rerender(<Harness open onOpenChange={onOpenChange} />);
    expect(el.showPopover).toHaveBeenCalledOnce();
    // A light dismiss: `beforetoggle` says closed, the browser hides it, and a render of the
    // component comes before the `toggle` event (a click that re-renders its owner).
    beforeToggle(el, 'closed');
    popover.showing = false;
    rerender(<Harness open onOpenChange={onOpenChange} />);
    expect(el.showPopover).toHaveBeenCalledOnce();
    expect(popover.showing).toBe(false);
    // The toggle then reports the close, and the parent that closes it is heard.
    act(() => {
      el.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    });
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    rerender(<Harness open={false} onOpenChange={onOpenChange} />);
    expect(popover.showing).toBe(false);
  });

  it('shows it again after the toggle of a close that a parent that keeps open did not take', () => {
    const onOpenChange = vi.fn();
    const { getByTestId, rerender } = render(<Harness open={false} onOpenChange={onOpenChange} />);
    const el = getByTestId('popover');
    const popover = stubPopover(el);
    rerender(<Harness open onOpenChange={onOpenChange} />);
    beforeToggle(el, 'closed');
    popover.showing = false;
    rerender(<Harness open onOpenChange={onOpenChange} />);
    expect(popover.showing).toBe(false);
    act(() => {
      el.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    });
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
    expect(popover.showing).toBe(true);
  });

  it('holds no show for a hide that the hook made itself', () => {
    const { getByTestId, rerender } = render(<Harness open={false} onOpenChange={() => {}} />);
    const el = getByTestId('popover');
    const popover = stubPopover(el);
    rerender(<Harness open onOpenChange={() => {}} />);
    rerender(<Harness open={false} onOpenChange={() => {}} />);
    // Its own hide fires `beforetoggle` while `open` is already false.
    beforeToggle(el, 'closed');
    rerender(<Harness open onOpenChange={() => {}} />);
    expect(popover.showing).toBe(true);
  });

  it('forgets a press on another control once a refused dismiss has shown it again', () => {
    const trigger = document.body.appendChild(document.createElement('button'));
    const other = document.body.appendChild(document.createElement('button'));
    onTestFinished(() => {
      trigger.remove();
      other.remove();
    });
    const options = { onOpenChange: vi.fn(), restoreFocusTo: () => trigger };
    const { getByTestId, rerender } = render(<Harness open={false} {...options} />);
    const el = getByTestId('popover');
    const popover = stubPopover(el);
    rerender(<Harness open {...options} />);
    // A press on another control light-dismisses it, and the parent keeps it open.
    other.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    popover.showing = false;
    act(() => {
      el.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
    });
    expect(popover.showing).toBe(true);
    // Later the parent closes it while focus is on <body>: focus goes back to the trigger.
    rerender(<Harness open={false} {...options} />);
    expect(trigger).toHaveFocus();
  });

  it.each([
    ['released inside the popover', 'pointerup', (el: HTMLElement) => el],
    ['cancelled', 'pointercancel', () => document.body],
  ] as const)(
    'forgets a press on another control that is %s, which closes nothing',
    (_, release, releaseTarget) => {
      const trigger = document.body.appendChild(document.createElement('button'));
      const other = document.body.appendChild(document.createElement('button'));
      onTestFinished(() => {
        trigger.remove();
        other.remove();
      });
      const options = { onOpenChange: vi.fn(), restoreFocusTo: () => trigger };
      const { getByTestId, rerender } = render(<Harness open={false} {...options} />);
      const el = getByTestId('popover');
      stubPopover(el);
      rerender(<Harness open {...options} />);
      other.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      releaseTarget(el).dispatchEvent(new Event(release, { bubbles: true }));
      // The parent closes it later, with focus on <body>: focus goes back to the trigger.
      rerender(<Harness open={false} {...options} />);
      expect(trigger).toHaveFocus();
    },
  );

  it('shows the popover on the next task when the browser refuses the first try', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onOpenChange = vi.fn();
    const onShown = vi.fn();
    const { getByTestId, rerender } = render(
      <Harness open={false} onOpenChange={onOpenChange} onShown={onShown} />,
    );
    const popover = stubPopover(getByTestId('popover'));
    popover.refuseShow = 1;
    rerender(<Harness open onOpenChange={onOpenChange} onShown={onShown} />);
    expect(popover.showing).toBe(false);
    expect(onShown).not.toHaveBeenCalled();
    await nextTask();
    expect(popover.showing).toBe(true);
    // Focus can move in only now that it shows.
    expect(onShown).toHaveBeenCalledOnce();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(warn).not.toHaveBeenCalled();
  });

  it('warns once and reports it closed when the browser refuses to show it twice', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onOpenChange = vi.fn();
    const onShown = vi.fn();
    const { getByTestId, rerender } = render(
      <Harness open={false} onOpenChange={onOpenChange} onShown={onShown} />,
    );
    const el = getByTestId('popover');
    const popover = stubPopover(el);
    popover.refuseShow = 2;
    rerender(<Harness open onOpenChange={onOpenChange} onShown={onShown} />);
    await nextTask();
    await nextTask();
    expect(el.showPopover).toHaveBeenCalledTimes(2);
    expect(popover.showing).toBe(false);
    expect(onShown).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledOnce();
    expect(warn.mock.calls[0]?.[0]).toMatch(/another popover/);
    // So the trigger's aria-expanded does not say open while nothing shows.
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(false);
  });

  it('warns once and reports it open when the browser refuses to hide it twice', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onOpenChange = vi.fn();
    const { getByTestId, rerender } = render(<Harness open={false} onOpenChange={onOpenChange} />);
    const el = getByTestId('popover');
    const popover = stubPopover(el);
    rerender(<Harness open onOpenChange={onOpenChange} />);
    expect(popover.showing).toBe(true);
    popover.refuseHide = 2;
    rerender(<Harness open={false} onOpenChange={onOpenChange} />);
    await nextTask();
    await nextTask();
    expect(el.hidePopover).toHaveBeenCalledTimes(2);
    expect(popover.showing).toBe(true);
    expect(warn).toHaveBeenCalledOnce();
    expect(onOpenChange).toHaveBeenCalledExactlyOnceWith(true);
  });

  describe('the copy that fades when the browser closes it', () => {
    /** Every call, in order. */
    let calls: string[];
    beforeEach(() => {
      calls = [];
      vi.mocked(takeCopy).mockImplementation(() => {
        calls.push('take');
        return true;
      });
      vi.mocked(showCopy).mockImplementation(() => void calls.push('show the copy'));
      vi.mocked(dropCopy).mockImplementation(() => void calls.push('drop'));
    });
    afterEach(() => {
      vi.mocked(takeCopy).mockReset();
      vi.mocked(showCopy).mockReset();
      vi.mocked(dropCopy).mockReset();
    });
    const nextFrame = () =>
      act(() => new Promise<void>((resolve) => requestAnimationFrame(() => resolve())));

    /** An open popover that writes down when it is shown and when it asks where focus goes. */
    const openOne = () => {
      const options = {
        onOpenChange: () => {},
        restoreFocusTo: () => {
          calls.push('focus');
          return null;
        },
      };
      const { getByTestId, rerender } = render(<Harness open={false} {...options} />);
      const el = getByTestId('popover');
      const popover = stubPopover(el);
      const { showPopover } = el;
      el.showPopover = () => {
        calls.push('show');
        showPopover.call(el);
      };
      const setOpen = (open: boolean) => rerender(<Harness open={open} {...options} />);
      setOpen(true);
      return { el, popover, setOpen };
    };

    it('is taken before focus leaves, and shown in the next frame', async () => {
      const { el } = openOne();
      calls = [];
      beforeToggle(el, 'closed');
      // Not sooner: the browser shows no popover while it hides another.
      expect(calls).toEqual(['take', 'focus']);
      expect(takeCopy).toHaveBeenCalledWith(el);
      await nextFrame();
      expect(calls).toEqual(['take', 'focus', 'show the copy']);
      expect(showCopy).toHaveBeenCalledWith(el);
    });

    it('is not shown when none was taken', async () => {
      const { el } = openOne();
      vi.mocked(takeCopy).mockReturnValue(false);
      beforeToggle(el, 'closed');
      await nextFrame();
      expect(showCopy).not.toHaveBeenCalled();
    });

    it('is not taken as it opens, nor for a hide that the hook makes itself', async () => {
      const { el, setOpen } = openOne();
      beforeToggle(el, 'open');
      setOpen(false);
      beforeToggle(el, 'closed');
      await nextFrame();
      expect(takeCopy).not.toHaveBeenCalled();
      expect(showCopy).not.toHaveBeenCalled();
    });

    it('is dropped before every show', () => {
      const { el, popover, setOpen } = openOne();
      expect(calls).toEqual(['drop', 'show']);
      expect(dropCopy).toHaveBeenCalledWith(el);
      setOpen(false);
      calls = [];
      setOpen(true);
      expect(calls).toEqual(['drop', 'show']);
      // Shown again for a parent that keeps `open` true.
      beforeToggle(el, 'closed');
      popover.showing = false;
      calls = [];
      act(() => {
        el.dispatchEvent(Object.assign(new Event('toggle'), { newState: 'closed' }));
      });
      expect(calls).toEqual(['focus', 'drop', 'show']);
    });
  });

  describe('when React throws a render away', () => {
    const toggle = (el: Element, newState: 'open' | 'closed') =>
      act(() => {
        el.dispatchEvent(Object.assign(new Event('toggle'), { newState }));
      });

    it('reports a toggle against the open state and the onOpenChange of the last commit', () => {
      const committed = vi.fn();
      const thrownAway = vi.fn();
      const view = renderDiscardable((discarded) =>
        discarded ? (
          <Harness open onOpenChange={thrownAway} />
        ) : (
          <Harness open={false} onOpenChange={committed} />
        ),
      );
      view.discard();
      // The browser opened it (find-in-page): on screen it is closed, so that is news to report.
      toggle(view.getByTestId('popover'), 'open');
      expect(committed).toHaveBeenCalledExactlyOnceWith(true);
      expect(thrownAway).not.toHaveBeenCalled();
    });

    it('skips the toggle that the pendingToggle of the last commit says was reported', () => {
      const onOpenChange = vi.fn();
      const reportedAlready = { current: true as boolean | null };
      const view = renderDiscardable((discarded) => (
        <Harness
          open={false}
          onOpenChange={onOpenChange}
          pendingToggle={discarded ? { current: null } : reportedAlready}
        />
      ));
      view.discard();
      toggle(view.getByTestId('popover'), 'open');
      expect(onOpenChange).not.toHaveBeenCalled();
      expect(reportedAlready.current).toBeNull();
    });
  });
});
