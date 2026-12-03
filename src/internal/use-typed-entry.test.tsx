import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useControllableState } from './use-controllable-state';
import { useTypedEntry } from './use-typed-entry';
import type { EntryFault } from './use-typed-entry';

const textOf = (v: string | null) => (v === null ? '' : v.padStart(3, '0'));

interface HarnessProps {
  value?: string | null;
  defaultValue?: string;
  blocked?: string[];
  syncKey?: string;
  onValueChange?: (value: string | null) => void;
  announce?: (text: string) => void;
  onLeave?: (to: Node | null) => void;
  onReset?: () => void;
  onRead?: (value: string | null) => void;
  readOnly?: boolean;
  equals?: (a: string, b: string) => boolean;
  emptyFault?: () => EntryFault | null;
  rereads?: () => boolean;
  onCommit?: (value: string | null) => void;
  onLeaveFault?: (fault: EntryFault | null) => void;
}

function Harness({
  value: valueProp,
  defaultValue,
  blocked = [],
  syncKey = 'a',
  onValueChange,
  announce = () => {},
  onLeave,
  onReset,
  onRead,
  readOnly = false,
  equals,
  emptyFault,
  rereads,
  onCommit,
  onLeaveFault,
}: HarnessProps) {
  const [value, setValue, resetValue] = useControllableState<string | null>({
    value: valueProp,
    defaultValue: defaultValue ?? null,
    onChange: onValueChange,
    name: 'Harness',
  });
  const inputRef = useRef<HTMLInputElement | null>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const entry = useTypedEntry<string>({
    value,
    onCommit: (next) => {
      onCommit?.(next);
      setValue(next);
    },
    textOf,
    read: (text) => {
      if (!/^\d{1,3}$/.test(text)) return { fault: 'invalid' };
      const next = String(Number(text));
      return blocked.includes(next) ? { fault: 'unavailable' } : { value: next };
    },
    syncKey: `${value ?? ''}|${syncKey}`,
    limits: [blocked],
    messages: { invalid: 'Bad', unavailable: 'Taken', incomplete: 'Both' },
    readOnly,
    inputRef,
    writeHidden: (next) => {
      if (hiddenRef.current) hiddenRef.current.value = next ?? '';
    },
    announce,
    isInside: (to) => !!(inputRef.current?.contains(to) || buttonRef.current?.contains(to)),
    onLeave: (to) => {
      onLeave?.(to);
      onLeaveFault?.(entry.currentFault());
    },
    defaultValue: defaultValue ?? null,
    controlled: valueProp !== undefined,
    equals,
    emptyFault,
    rereads,
    onReset: () => {
      resetValue(defaultValue ?? null);
      onReset?.();
    },
  });
  return (
    <form>
      <input
        ref={inputRef}
        type="text"
        aria-label="entry"
        aria-invalid={entry.message !== null || undefined}
        {...entry.inputProps}
      />
      <button ref={buttonRef} type="button" onBlur={entry.inputProps.onBlur}>
        b
      </button>
      <button type="button" data-testid="read" onClick={() => onRead?.(entry.readPending())}>
        r
      </button>
      <input ref={hiddenRef} type="hidden" name="n" value={value ?? ''} readOnly />
      <output>{entry.message}</output>
    </form>
  );
}

const input = () => screen.getByLabelText<HTMLInputElement>('entry');
const hidden = () => document.querySelector<HTMLInputElement>('input[type="hidden"]')!;
const out = () => document.querySelector('output')!.textContent;
const type = (text: string) => fireEvent.change(input(), { target: { value: text } });
const leave = () =>
  act(() => {
    input().focus();
    input().blur();
  });
const aTaskLater = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe('useTypedEntry', () => {
  beforeEach(() => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('shows the text of the value and follows a new syncKey, dropping the fault', () => {
    const { rerender } = render(<Harness defaultValue="7" />);
    expect(input().value).toBe('007');
    type('x');
    leave();
    expect(out()).toBe('Bad');
    rerender(<Harness defaultValue="7" syncKey="b" />);
    expect(input().value).toBe('007');
    expect(out()).toBe('');
  });

  it('commits readable text on leave and writes it back; keeps other text with its message', () => {
    const onValueChange = vi.fn();
    render(<Harness defaultValue="7" onValueChange={onValueChange} />);
    type('42');
    leave();
    expect(onValueChange).toHaveBeenCalledWith('42');
    expect(input().value).toBe('042');
    type('x');
    leave();
    expect(out()).toBe('Bad');
    expect(input().value).toBe('x');
    expect(input().validationMessage).toBe('Bad');
  });

  it('announces a message once for the same text, and again after an edit', () => {
    const announce = vi.fn();
    render(<Harness announce={announce} />);
    type('x');
    leave();
    leave();
    expect(announce).toHaveBeenCalledTimes(1);
    expect(announce).toHaveBeenCalledWith('Bad');
    type('xy');
    leave();
    expect(announce).toHaveBeenCalledTimes(2);
  });

  it('does not judge the text of the value it holds', () => {
    const onValueChange = vi.fn();
    render(<Harness value="7" blocked={['7']} onValueChange={onValueChange} />);
    leave();
    expect(out()).toBe('');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('commits on Enter, writing the hidden input before a render, and puts it back a task after a refusing parent', async () => {
    const onValueChange = vi.fn();
    render(<Harness value="7" onValueChange={onValueChange} />);
    type('5');
    fireEvent.keyDown(input(), { key: 'Enter' });
    expect(onValueChange).toHaveBeenCalledWith('5');
    expect(hidden().value).toBe('5');
    await aTaskLater();
    expect(hidden().value).toBe('7');
    expect(input().value).toBe('007');
    type('x');
    const notPrevented = fireEvent.keyDown(input(), { key: 'Enter' });
    expect(notPrevented).toBe(false);
  });

  // Firefox submits a form on Enter with Ctrl, Alt or Meta held, so the hidden input must carry the
  // text read on those too.
  it('reads the text on Enter with Ctrl, Alt or Meta held, as on Enter', () => {
    const onValueChange = vi.fn();
    render(<Harness defaultValue="7" onValueChange={onValueChange} />);
    for (const [text, held] of [
      ['5', { ctrlKey: true }],
      ['6', { altKey: true }],
      ['8', { metaKey: true }],
    ] as const) {
      type(text);
      expect(fireEvent.keyDown(input(), { key: 'Enter', ...held })).toBe(true);
      expect(onValueChange).toHaveBeenLastCalledWith(text);
      expect(hidden().value).toBe(text);
    }
    type('x');
    expect(fireEvent.keyDown(input(), { key: 'Enter', ctrlKey: true })).toBe(false);
  });

  it('judges a stored fault again when a limit changes, and settles with an inline limit', () => {
    const onValueChange = vi.fn();
    const announce = vi.fn();
    const { rerender } = render(
      <Harness blocked={['9']} onValueChange={onValueChange} announce={announce} />,
    );
    type('9');
    leave();
    expect(out()).toBe('Taken');
    expect(announce).toHaveBeenCalledTimes(1);
    for (let i = 0; i < 3; i += 1) {
      rerender(<Harness blocked={['9']} onValueChange={onValueChange} announce={announce} />);
    }
    expect(announce).toHaveBeenCalledTimes(1);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(out()).toBe('Taken');
    rerender(<Harness blocked={[]} onValueChange={onValueChange} announce={announce} />);
    expect(onValueChange).toHaveBeenCalledTimes(1);
    expect(onValueChange).toHaveBeenCalledWith('9');
    expect(out()).toBe('');
  });

  it('ignores a leave into isInside and one to another window', () => {
    const onLeave = vi.fn();
    render(<Harness onLeave={onLeave} />);
    type('x');
    const button = screen.getByRole('button', { name: 'b' });
    act(() => {
      input().focus();
      button.focus();
    });
    expect(out()).toBe('');
    expect(onLeave).not.toHaveBeenCalled();
    // Another window: the document has no focus and the blur has no related target.
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    act(() => {
      fireEvent.blur(input(), { relatedTarget: null });
    });
    expect(out()).toBe('');
    expect(onLeave).not.toHaveBeenCalled();
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    act(() => {
      fireEvent.blur(input(), { relatedTarget: null });
    });
    expect(out()).toBe('Bad');
    expect(onLeave).toHaveBeenCalledTimes(1);
  });

  it('resets to the default on a form reset and clears the fault', async () => {
    const onReset = vi.fn();
    render(<Harness defaultValue="7" onReset={onReset} />);
    type('x');
    leave();
    expect(out()).toBe('Bad');
    act(() => {
      document.querySelector('form')!.reset();
    });
    await aTaskLater();
    expect(input().value).toBe('007');
    expect(out()).toBe('');
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it('readPending commits readable text, leaves other text unjudged and returns the value held', () => {
    const onRead = vi.fn();
    render(<Harness onRead={onRead} />);
    type('3');
    fireEvent.click(screen.getByTestId('read'));
    expect(onRead).toHaveBeenLastCalledWith('3');
    type('x');
    fireEvent.click(screen.getByTestId('read'));
    expect(onRead).toHaveBeenLastCalledWith('3');
    expect(out()).toBe('');
  });

  it('keeps the held value when a committed one is equal to it by `equals`', () => {
    const onValueChange = vi.fn();
    const onRead = vi.fn();
    // "13" and "3" are the same to this user.
    const equals = (a: string, b: string) => Number(a) % 10 === Number(b) % 10;
    render(
      <Harness defaultValue="3" equals={equals} onValueChange={onValueChange} onRead={onRead} />,
    );
    type('13');
    leave();
    expect(onValueChange).not.toHaveBeenCalled();
    expect(input().value).toBe('003');
    expect(hidden().value).toBe('3');
    type('13');
    fireEvent.click(screen.getByTestId('read'));
    expect(onRead).toHaveBeenLastCalledWith('3');
    expect(onValueChange).not.toHaveBeenCalled();
    type('14');
    leave();
    expect(onValueChange).toHaveBeenCalledWith('14');
  });

  it('reads empty text as the fault emptyFault gives, and keeps it when a limit changes', () => {
    const onValueChange = vi.fn();
    const emptyFault = () => 'incomplete' as const;
    const { rerender } = render(
      <Harness defaultValue="7" emptyFault={emptyFault} onValueChange={onValueChange} />,
    );
    type('');
    leave();
    expect(out()).toBe('Both');
    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(input().validationMessage).toBe('Both');
    expect(onValueChange).not.toHaveBeenCalled();
    // A limit that changes judges the stored fault again: the empty text is still incomplete.
    rerender(
      <Harness
        defaultValue="7"
        blocked={['9']}
        emptyFault={emptyFault}
        onValueChange={onValueChange}
      />,
    );
    expect(out()).toBe('Both');
    expect(onValueChange).not.toHaveBeenCalled();
    cleanup();
    // Without it, empty text is no value, as before.
    render(<Harness defaultValue="7" onValueChange={onValueChange} />);
    type('');
    leave();
    expect(onValueChange).toHaveBeenCalledWith(null);
    expect(out()).toBe('');
    expect(input()).not.toHaveAttribute('aria-invalid');
  });

  // A DateRangePicker says an incomplete range on the end left empty in the same task as that end
  // loses its date; the render that brings the empty text must not drop what was just said.
  it('gives the empty text of a value that has become empty the fault emptyFault gives', () => {
    const emptyFault = () => 'incomplete' as const;
    const { rerender } = render(<Harness value="7" emptyFault={emptyFault} />);
    expect(out()).toBe('');
    rerender(<Harness value={null} emptyFault={emptyFault} />);
    expect(input().value).toBe('');
    expect(out()).toBe('Both');
    expect(input().validationMessage).toBe('Both');
    // A value with text drops it, as any value that changes does.
    rerender(<Harness value="8" emptyFault={emptyFault} />);
    expect(input().value).toBe('008');
    expect(out()).toBe('');
    // Without emptyFault the empty text of no value is no fault.
    rerender(<Harness value={null} />);
    expect(out()).toBe('');
  });

  it('tells the fault as the task left it, and reads the text of the held value while rereads', () => {
    const faults: (EntryFault | null)[] = [];
    const onCommit = vi.fn();
    let rereads = false;
    const props = {
      defaultValue: '8',
      onCommit,
      onLeaveFault: (why: EntryFault | null) => faults.push(why),
      rereads: () => rereads,
    };
    const { rerender } = render(<Harness {...props} />);
    type('x');
    leave();
    type('7');
    leave();
    // Asked in the task that judged, before React renders: the fault just said, then none.
    expect(faults).toEqual(['invalid', null]);
    expect(onCommit.mock.calls).toEqual([['7']]);
    // The text of the held value is not read, and a reading equal to it commits nothing...
    leave();
    expect(onCommit).toHaveBeenCalledTimes(1);
    // ...unless the held value is in question: its text is read, and committed again.
    rereads = true;
    leave();
    expect(onCommit.mock.calls).toEqual([['7'], ['7']]);
    expect(input()).toHaveValue('007');
    rerender(<Harness {...props} blocked={['7']} />);
    leave();
    expect(out()).toBe('Taken');
    expect(onCommit).toHaveBeenCalledTimes(2);
  });
});
