import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useFocusLeave } from './use-focus-leave';

type ProbeProps = {
  onLeave: () => void;
  enabled?: boolean;
  onInsideBlur?: () => void;
};

function Probe({ onLeave, enabled = true, onInsideBlur }: ProbeProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  useFocusLeave(rootRef, onLeave, enabled);
  return (
    <>
      <div ref={rootRef}>
        <input aria-label="Inside" onBlur={onInsideBlur} />
        <input type="checkbox" aria-label="Done" />
        <div popover="manual">
          <button type="button">Day</button>
          <span>Hint</span>
        </div>
      </div>
      <button type="button">Outside</button>
    </>
  );
}

const inside = () => screen.getByLabelText('Inside');
const day = () => screen.getByText('Day', { selector: 'button' });
const outside = () => screen.getByText('Outside');
const task = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));

afterEach(() => vi.restoreAllMocks());

describe('useFocusLeave', () => {
  it('calls onLeave once when the focus goes to an element outside the root', () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    act(() => outside().focus());
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it('does not count the focus going into a popup that sits in the root', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    act(() => day().focus());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('waits a task when the focus goes nowhere, then counts it as leaving', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    act(() => inside().blur());
    expect(onLeave).not.toHaveBeenCalled();
    await task();
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it('does not count the window losing the focus as leaving', async () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    act(() => inside().blur());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('does not count a focus that came back into the root within the task', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    act(() => inside().blur());
    act(() => inside().focus());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('does not count a focus that is inside the root again when the task runs', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    act(() => inside().blur());
    // Focus returns without a focusout in between that clears the timer.
    inside().focus();
    await task();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('listens only while enabled', () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} enabled={false} />);
    act(() => inside().focus());
    act(() => outside().focus());
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('drops a pending check when it is turned off', async () => {
    const onLeave = vi.fn();
    const { rerender } = render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    act(() => inside().blur());
    rerender(<Probe onLeave={onLeave} enabled={false} />);
    await task();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('drops a pending check when it is unmounted', async () => {
    const onLeave = vi.fn();
    const { unmount } = render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    act(() => inside().blur());
    unmount();
    await task();
    expect(onLeave).not.toHaveBeenCalled();
  });

  it('calls the onLeave of the latest render', () => {
    const first = vi.fn();
    const second = vi.fn();
    const { rerender } = render(<Probe onLeave={first} />);
    rerender(<Probe onLeave={second} />);
    act(() => inside().focus());
    act(() => outside().focus());
    expect(first).not.toHaveBeenCalled();
    expect(second).toHaveBeenCalledOnce();
  });

  it('runs after the React onBlur of a child, so onLeave sees what that handler wrote', () => {
    const seen: string[] = [];
    function Writer() {
      const [, setTick] = useState(0);
      const value = useRef('before');
      return (
        <Probe
          onInsideBlur={() => {
            value.current = 'after';
            setTick((n) => n + 1);
          }}
          onLeave={() => seen.push(value.current)}
        />
      );
    }
    render(<Writer />);
    act(() => inside().focus());
    act(() => outside().focus());
    expect(seen).toEqual(['after']);
  });
});

describe('a press inside the root that leaves the focus nowhere (WebKit)', () => {
  // WebKit does not focus a pressed button, checkbox or radio: the focus leaves with no
  // relatedTarget. jsdom moves no focus on a press either, so the blur below is WebKit's.
  const press = (element: Element) => {
    fireEvent.pointerDown(element);
    fireEvent.mouseDown(element);
  };
  const done = () => screen.getByLabelText('Done');

  it('is not leaving, and gives the focus to the pressed button of a popup', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    press(day());
    act(() => inside().blur());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(day()).toHaveFocus();
  });

  it('is not leaving for a native checkbox, which gets the focus', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    press(done());
    act(() => inside().blur());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(done()).toHaveFocus();
  });

  it('gives the focus back to where it was when what was pressed cannot take it', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    press(screen.getByText('Hint'));
    act(() => inside().blur());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(inside()).toHaveFocus();
  });

  it('still leaves for a press outside the root', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    press(outside());
    act(() => inside().blur());
    await task();
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it('still leaves when the focus goes nowhere a task after a press inside', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    press(day());
    await task();
    act(() => inside().blur());
    await task();
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it('leaves when the heir cannot take the focus back', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    press(screen.getByText('Hint'));
    act(() => inside().blur());
    (inside() as HTMLInputElement).disabled = true;
    await task();
    expect(onLeave).toHaveBeenCalledOnce();
  });
});

describe('a press inside the root whose focus goes to a focusable ancestor (WebKit)', () => {
  // WebKit focuses no pressed button: the focus goes to the nearest focusable ancestor, so the
  // focusout has a relatedTarget outside the root.
  function PanelProbe({ onLeave }: { onLeave: () => void }) {
    const rootRef = useRef<HTMLDivElement>(null);
    useFocusLeave(rootRef, onLeave, true);
    return (
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      <div tabIndex={0} data-testid="panel">
        <div ref={rootRef}>
          <input aria-label="Inside" />
          <button type="button">Trigger</button>
          <span>Hint</span>
        </div>
        <button type="button">Outside</button>
      </div>
    );
  }
  const press = (element: Element) => {
    fireEvent.pointerDown(element);
    fireEvent.mouseDown(element);
  };
  const panel = () => screen.getByTestId('panel');

  it('is not leaving, and gives the focus to the pressed button', async () => {
    const onLeave = vi.fn();
    render(<PanelProbe onLeave={onLeave} />);
    const trigger = screen.getByText('Trigger', { selector: 'button' });
    act(() => inside().focus());
    press(trigger);
    act(() => panel().focus());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(trigger).toHaveFocus();
  });

  it('gives the focus back to where it was when a non-control was pressed', async () => {
    const onLeave = vi.fn();
    render(<PanelProbe onLeave={onLeave} />);
    act(() => inside().focus());
    press(screen.getByText('Hint'));
    act(() => panel().focus());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(inside()).toHaveFocus();
  });

  it('still leaves at once when the focus goes to the ancestor with no press', () => {
    const onLeave = vi.fn();
    render(<PanelProbe onLeave={onLeave} />);
    act(() => inside().focus());
    act(() => panel().focus());
    expect(onLeave).toHaveBeenCalledOnce();
  });

  it('still leaves for a press outside the root', () => {
    const onLeave = vi.fn();
    render(<PanelProbe onLeave={onLeave} />);
    act(() => inside().focus());
    press(screen.getByText('Outside', { selector: 'button' }));
    act(() => panel().focus());
    expect(onLeave).toHaveBeenCalledOnce();
  });
});

describe('a press inside the root that opens a popup portaled out of it (review of PR #65)', () => {
  // Another library's popup (Radix-like) opens on pointerdown and focuses its content, portaled
  // to the end of the body: no ancestor of the root, so the focus has left it.
  function PortalProbe({ onLeave }: { onLeave: () => void }) {
    const rootRef = useRef<HTMLDivElement>(null);
    useFocusLeave(rootRef, onLeave, true);
    return (
      <>
        {/* eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex */}
        <div tabIndex={0} data-testid="panel">
          <div ref={rootRef}>
            <input aria-label="Inside" />
            <button type="button">Trigger</button>
          </div>
        </div>
        <div role="menu" data-testid="portal">
          <button type="button" role="menuitem">
            Item
          </button>
        </div>
      </>
    );
  }
  const press = (element: Element) => {
    fireEvent.pointerDown(element);
    fireEvent.mouseDown(element);
  };
  const trigger = () => screen.getByText('Trigger', { selector: 'button' });
  const item = () => screen.getByRole('menuitem');

  it('leaves at once when the focus goes into the popup, and leaves the focus there', async () => {
    const onLeave = vi.fn();
    render(<PortalProbe onLeave={onLeave} />);
    act(() => inside().focus());
    press(trigger());
    act(() => item().focus());
    expect(onLeave).toHaveBeenCalledOnce();
    await task();
    expect(onLeave).toHaveBeenCalledOnce();
    expect(item()).toHaveFocus();
  });

  it('leaves the focus in the popup when the popup takes it after it went nowhere', async () => {
    const onLeave = vi.fn();
    render(<PortalProbe onLeave={onLeave} />);
    act(() => inside().focus());
    press(trigger());
    act(() => inside().blur());
    act(() => item().focus());
    await task();
    expect(onLeave).toHaveBeenCalledOnce();
    expect(item()).toHaveFocus();
  });

  it('still waits when the focus goes to an ancestor of the root, then gives it back', async () => {
    const onLeave = vi.fn();
    render(<PortalProbe onLeave={onLeave} />);
    act(() => inside().focus());
    press(trigger());
    act(() => screen.getByTestId('panel').focus());
    expect(onLeave).not.toHaveBeenCalled();
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(trigger()).toHaveFocus();
  });
});

describe('a press on a label inside the root (WebKit, review of PR #65)', () => {
  // WebKit focuses no radio whose label is pressed: the focus leaves for nowhere or the panel, and
  // the hand-back gives it to the control of the label, as the other engines do.
  function LabelProbe({ onLeave }: { onLeave: () => void }) {
    const rootRef = useRef<HTMLDivElement>(null);
    useFocusLeave(rootRef, onLeave, true);
    return (
      // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
      <div tabIndex={0} data-testid="panel">
        <div ref={rootRef}>
          <label>
            <input type="radio" name="phase" value="Tiếp cận" defaultChecked />
            <span>Tiếp cận</span>
          </label>
          <label>
            <input type="radio" name="phase" value="Chốt" />
            <span>Chốt</span>
          </label>
          <label>
            <input type="radio" name="phase" value="Huỷ" disabled />
            <span>Huỷ</span>
          </label>
          <input type="radio" id="won" name="result" value="won" />
          <label htmlFor="won">Thắng</label>
        </div>
      </div>
    );
  }
  const press = (element: Element) => {
    fireEvent.pointerDown(element);
    fireEvent.mouseDown(element);
  };
  const radio = (name: string) => screen.getByRole('radio', { name });

  it('gives the focus to the radio of the pressed label when the focus went nowhere', async () => {
    const onLeave = vi.fn();
    render(<LabelProbe onLeave={onLeave} />);
    act(() => radio('Tiếp cận').focus());
    press(screen.getByText('Chốt'));
    act(() => radio('Tiếp cận').blur());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(radio('Chốt')).toHaveFocus();
  });

  it('gives the focus to the radio of the pressed label when it went to the panel', async () => {
    const onLeave = vi.fn();
    render(<LabelProbe onLeave={onLeave} />);
    act(() => radio('Tiếp cận').focus());
    press(screen.getByText('Chốt'));
    act(() => screen.getByTestId('panel').focus());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(radio('Chốt')).toHaveFocus();
  });

  it('gives the focus to the control that a pressed label names by its for', async () => {
    const onLeave = vi.fn();
    render(<LabelProbe onLeave={onLeave} />);
    act(() => radio('Tiếp cận').focus());
    press(screen.getByText('Thắng'));
    act(() => radio('Tiếp cận').blur());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(radio('Thắng')).toHaveFocus();
  });

  it('gives the focus back to where it was when the control of the label is disabled', async () => {
    const onLeave = vi.fn();
    render(<LabelProbe onLeave={onLeave} />);
    act(() => radio('Tiếp cận').focus());
    press(screen.getByText('Huỷ'));
    act(() => radio('Tiếp cận').blur());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(radio('Tiếp cận')).toHaveFocus();
  });
});
