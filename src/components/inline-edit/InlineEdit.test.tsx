import { act, createEvent, fireEvent, render, screen } from '@testing-library/react';
import * as ReactModule from 'react';
import { useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { flushSync } from 'react-dom';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Mock } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { DatePicker } from '../date-picker';
import { DescriptionItem, DescriptionList } from '../description-list';
import { Field } from '../field';
import { NumberInput } from '../number-input';
import { InlineEdit, SAVED_MS } from './InlineEdit';
import type { InlineEditEditorProps, InlineEditProps } from './InlineEdit';

const said = (m: string) => `${WARN_PREFIX} ${m}`;
const NOT_A_STRING =
  "<InlineEdit> editor 'text' and 'textarea' edit a string; the value is written with String() " +
  'and saved as a string.';
const UNKNOWN_EDITOR = "<InlineEdit> editor is 'text', 'textarea' or a function; 'text' is used.";
const NO_ON_SAVE = '<InlineEdit> onSave is not a function; nothing is saved.';
const VALIDATE_THREW = '<InlineEdit> validate threw; the value is not saved.';
const NO_NAME =
  '<InlineEdit> needs a name: put it in a DescriptionItem, or pass aria-label or aria-labelledby.';
const SAVE_FAILED = "Couldn't save. Try again.";

beforeEach(() => {
  resetDevWarnings();
  HTMLElement.prototype.checkVisibility = () => true;
});
afterEach(() => {
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  vi.restoreAllMocks();
});

type ContactProps = Omit<InlineEditProps<string>, 'value' | 'onSave'> & {
  /** The value it starts with; the Contact keeps it in its state and writes what is saved. */
  value?: string;
  onSave?: (next: string) => void | Promise<void>;
};

// An "Email" row of a record page that writes a saved value back, at once or when the Promise of
// the test's onSave settles.
function Contact({ value: first = 'minhanh@anphat.vn', onSave, ...props }: ContactProps) {
  const [value, setValue] = useState(first);
  const save = (next: string) => {
    const result = onSave?.(next);
    if (result instanceof Promise) return result.then(() => setValue(next));
    setValue(next);
  };
  return (
    <DescriptionList>
      <DescriptionItem label="Email">
        <InlineEdit {...props} value={value} onSave={save} />
      </DescriptionItem>
    </DescriptionList>
  );
}

function Item({ label = 'Email', children }: { label?: string; children: ReactNode }) {
  return (
    <DescriptionList>
      <DescriptionItem label={label}>{children}</DescriptionItem>
    </DescriptionList>
  );
}

function deferred() {
  let resolve!: () => void;
  let reject!: (reason: unknown) => void;
  const promise = new Promise<void>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return { promise, resolve, reject };
}

const root = () => document.querySelector<HTMLElement>('.flg-inline-edit')!;
const valueArea = () => root().querySelector<HTMLElement>('.flg-inline-edit-value')!;
const editButton = () => screen.getByRole('button', { name: 'Edit Email' });
const field = () => screen.getByRole('textbox', { name: 'Email' }) as HTMLInputElement;
const live = () => root().querySelector('[aria-live]');
const outside = () => screen.getByRole('button', { name: 'Outside' });
const errorOf = () => root().querySelector<HTMLElement>('p.flg-field-error');
const hintOf = () => root().querySelector<HTMLElement>('.flg-inline-edit-hint');
const press = (element: Element, key: string, init: KeyboardEventInit = {}): boolean => {
  const event = createEvent.keyDown(element, { key, bubbles: true, cancelable: true, ...init });
  act(() => {
    fireEvent(element, event);
  });
  return event.defaultPrevented;
};
const type = (element: Element, text: string) =>
  fireEvent.change(element, { target: { value: text } });
const tick = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 0)));
// Settles a save and lets every promise callback after it run.
const finish = (settle: () => void) =>
  act(async () => {
    settle();
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
  });
const isEmail = (v: string) => (v.includes('.') ? undefined : 'Not an email');
// React 18 warns about a layout effect in a server render, which is the test's jsdom: a real
// server has no document, and the library takes a plain effect there. Anything else still fails.
const onServer = (element: ReactElement): string => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const html = renderToString(element);
  const others = error.mock.calls.filter(
    ([message]) => !String(message).includes('useLayoutEffect does nothing on the server'),
  );
  error.mockRestore();
  expect(others).toEqual([]);
  return html;
};
// React 19.2 has <Activity>; React 18 has not, so the test that uses it runs on React 19 only. A
// namespace import, so that the missing export is undefined rather than an error on React 18.
const Activity = (ReactModule as { Activity?: typeof ReactModule.Activity }).Activity;

describe('InlineEdit', () => {
  it('rests as the value and an edit button named "Edit Email"', () => {
    render(<Contact />);
    expect(root()).toHaveAttribute('data-state', 'idle');
    expect(root()).toHaveAttribute('data-editable', '');
    expect(root().querySelector('.flg-inline-edit-value')!.textContent).toBe('minhanh@anphat.vn');
    const [word, name] = editButton().getAttribute('aria-labelledby')!.split(' ');
    expect(document.getElementById(word!)).toHaveAttribute('hidden');
    expect(name).toBe(screen.getByText('Email').id);
    expect(root().querySelector('.flg-inline-edit-saved')).toBeNull();
    expect(live()!.textContent).toBe('');
  });

  it('opens from the button with the focus in the field, the caret at the end and the hint as its description', () => {
    render(<Contact />);
    act(() => editButton().click());
    expect(root()).toHaveAttribute('data-state', 'editing');
    expect(field()).toHaveFocus();
    expect([field().selectionStart, field().selectionEnd]).toEqual([17, 17]);
    expect(field()).toHaveAccessibleDescription('Enter to save · Esc to cancel');
    expect(field().closest('.flg-input')).toHaveAttribute('data-size', 'sm');
    expect(screen.queryByRole('button', { name: 'Edit Email' })).toBeNull();
  });

  it('opens from a press on the value, not from a link in it nor after selecting text', () => {
    render(
      <Contact
        display={(v) => (
          <>
            Mail: <a href={`mailto:${v}`}>{v}</a>
          </>
        )}
      />,
    );
    const link = screen.getByRole('link');
    link.addEventListener('click', (event) => event.preventDefault());
    act(() => link.click());
    expect(root()).toHaveAttribute('data-state', 'idle');
    const text = root().querySelector('.flg-inline-edit-value')!.firstChild!;
    const range = document.createRange();
    range.setStart(text, 0);
    range.setEnd(text, 4);
    // jsdom keeps the caret an earlier test put in a field, and addRange adds to no selection.
    getSelection()!.removeAllRanges();
    getSelection()!.addRange(range);
    fireEvent.click(root().querySelector('.flg-inline-edit-value')!);
    expect(root()).toHaveAttribute('data-state', 'idle');
    getSelection()!.removeAllRanges();
    fireEvent.click(root().querySelector('.flg-inline-edit-value')!);
    expect(root()).toHaveAttribute('data-state', 'editing');
  });

  it('saves with Enter: one onSave, the button takes the focus back, "Saved" shows and is said', async () => {
    const onSave = vi.fn();
    render(<Contact onSave={onSave} />);
    act(() => editButton().click());
    type(field(), 'thuha@lumen.vn');
    expect(press(field(), 'Enter')).toBe(true);
    expect(onSave).toHaveBeenCalledExactlyOnceWith('thuha@lumen.vn');
    expect(root()).toHaveAttribute('data-state', 'idle');
    expect(editButton()).toHaveFocus();
    expect(root()).toHaveAttribute('data-saved', 'shown');
    const saved = root().querySelector('.flg-inline-edit-saved')!;
    expect(saved).toHaveAttribute('aria-hidden', 'true');
    expect(saved.textContent).toBe('Saved');
    expect(saved.nextElementSibling).toBe(editButton());
    await tick();
    expect(live()!.textContent).toBe('Saved');
  });

  describe('the second of "Saved"', () => {
    beforeEach(() => {
      // InlineEdit's timers are setTimeout; jsdom queues its selection events with setImmediate,
      // which would count as timers left behind.
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    });
    afterEach(() => {
      vi.useRealTimers();
    });

    const saveOnce = () => {
      act(() => editButton().click());
      type(field(), 'thuha@lumen.vn');
      press(field(), 'Enter');
    };

    it('shows for SAVED_MS, then fades for its transition, then goes', () => {
      expect(SAVED_MS).toBe(1000);
      render(<Contact />);
      saveOnce();
      act(() => vi.advanceTimersByTime(999));
      expect(root()).toHaveAttribute('data-saved', 'shown');
      act(() => vi.advanceTimersByTime(1));
      expect(root()).toHaveAttribute('data-saved', 'fading');
      expect(root().querySelector('.flg-inline-edit-saved')).not.toBeNull();
      act(() => vi.runOnlyPendingTimers());
      expect(root()).not.toHaveAttribute('data-saved');
      expect(root().querySelector('.flg-inline-edit-saved')).toBeNull();
    });

    it('goes at once when an edit starts again while it shows', () => {
      render(<Contact />);
      saveOnce();
      expect(root()).toHaveAttribute('data-saved', 'shown');
      act(() => editButton().click());
      expect(root()).not.toHaveAttribute('data-saved');
      press(field(), 'Escape');
      expect(root()).not.toHaveAttribute('data-saved');
      expect(root().querySelector('.flg-inline-edit-saved')).toBeNull();
      act(() => vi.advanceTimersByTime(SAVED_MS));
      expect(root()).not.toHaveAttribute('data-saved');
    });

    it('leaves no timer behind when it unmounts while it shows', () => {
      const { unmount } = render(<Contact />);
      saveOnce();
      expect(root()).toHaveAttribute('data-saved', 'shown');
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    });

    it.skipIf(Activity === undefined).each(['shown', 'fading'] as const)(
      'still goes when a hidden Activity is shown again while it is %s',
      (step) => {
        const Hideable = Activity!;
        const page = (mode: 'visible' | 'hidden') => (
          <Hideable mode={mode}>
            <Contact />
          </Hideable>
        );
        const { rerender } = render(page('visible'));
        saveOnce();
        if (step === 'fading') act(() => vi.advanceTimersByTime(SAVED_MS));
        expect(root()).toHaveAttribute('data-saved', step);
        // A route kept by Next 16: the effects are cleaned up and run again, the state is kept.
        rerender(page('hidden'));
        expect(vi.getTimerCount()).toBe(0);
        rerender(page('visible'));
        act(() => vi.advanceTimersByTime(SAVED_MS));
        act(() => vi.runOnlyPendingTimers());
        expect(root()).not.toHaveAttribute('data-saved');
      },
    );
  });

  it('cancels with Esc: no onSave, the old value, the focus on the button', () => {
    const onSave = vi.fn();
    render(<Contact onSave={onSave} />);
    act(() => editButton().click());
    type(field(), 'thuha@lumen.vn');
    expect(press(field(), 'Escape')).toBe(true);
    expect(onSave).not.toHaveBeenCalled();
    expect(root()).toHaveAttribute('data-state', 'idle');
    expect(valueArea().textContent).toBe('minhanh@anphat.vn');
    expect(editButton()).toHaveFocus();
  });

  it('leaves an Esc from a control whose popup is open to that control', () => {
    render(
      <Contact
        editor={(p) => (
          <>
            <input
              aria-labelledby={p['aria-labelledby']}
              value={p.value}
              onChange={(event) => p.onValueChange(event.target.value)}
            />
            <button type="button" aria-expanded="true">
              Pick
            </button>
          </>
        )}
      />,
    );
    act(() => editButton().click());
    expect(press(screen.getByRole('button', { name: 'Pick' }), 'Escape')).toBe(false);
    expect(root()).toHaveAttribute('data-state', 'editing');
  });

  it('keeps the editor open on a value validate refuses, says why in the field and not aloud', async () => {
    const onSave = vi.fn();
    render(<Contact onSave={onSave} validate={isEmail} />);
    act(() => editButton().click());
    type(field(), 'x@y');
    expect(press(field(), 'Enter')).toBe(true);
    expect(root()).toHaveAttribute('data-state', 'editing');
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    expect(field()).toHaveAccessibleDescription('Not an email');
    expect(errorOf()!.textContent).toBe('Not an email');
    expect(hintOf()).toBeNull();
    expect(onSave).not.toHaveBeenCalled();
    await tick();
    expect(live()!.textContent).toBe('');
    type(field(), 'x@yz');
    expect(errorOf()!.textContent).toBe('Not an email');
    expect(field()).toHaveAttribute('aria-invalid', 'true');
    press(field(), 'Escape');
    expect(root()).toHaveAttribute('data-state', 'idle');
    act(() => editButton().click());
    expect(errorOf()).toBeNull();
    expect(field()).not.toHaveAttribute('aria-invalid');
    expect(field()).toHaveAccessibleDescription('Enter to save · Esc to cancel');
  });

  it('closes an untouched value that validate would refuse, with no message and no onSave (RF1)', () => {
    const onSave = vi.fn();
    render(
      <>
        <Contact value="not-an-email" onSave={onSave} validate={isEmail} />
        <button type="button">Outside</button>
      </>,
    );
    act(() => editButton().click());
    expect(press(field(), 'Enter')).toBe(true);
    expect(root()).toHaveAttribute('data-state', 'idle');
    expect(errorOf()).toBeNull();
    expect(editButton()).toHaveFocus();
    act(() => editButton().click());
    act(() => outside().focus());
    expect(root()).toHaveAttribute('data-state', 'idle');
    expect(errorOf()).toBeNull();
    expect(outside()).toHaveFocus();
    expect(valueArea().textContent).toBe('not-an-email');
    expect(onSave).not.toHaveBeenCalled();
  });

  it('saves a Promise: saving, read-only with the focus kept, Enter and Esc do nothing, then Saved', async () => {
    const save = deferred();
    const onSave = vi.fn(() => save.promise);
    render(<Contact onSave={onSave} />);
    act(() => editButton().click());
    type(field(), 'thuha@lumen.vn');
    press(field(), 'Enter');
    expect(root()).toHaveAttribute('data-state', 'saving');
    expect(field()).toHaveAttribute('readonly');
    expect(field()).toHaveFocus();
    expect(field()).toHaveAccessibleDescription('Saving…');
    expect(hintOf()!.querySelector('.flg-spinner')).toHaveAttribute('aria-hidden', 'true');
    expect(press(field(), 'Enter')).toBe(true);
    expect(onSave).toHaveBeenCalledOnce();
    press(field(), 'Escape');
    expect(root()).toHaveAttribute('data-state', 'saving');
    await finish(() => save.resolve());
    expect(root()).toHaveAttribute('data-state', 'idle');
    expect(valueArea().textContent).toBe('thuha@lumen.vn');
    expect(editButton()).toHaveFocus();
    await tick();
    expect(live()!.textContent).toBe('Saved');
  });

  it('stays open on a rejected save, the message over the hint, said aloud, the focus in the field', async () => {
    const save = deferred();
    render(<Contact onSave={() => save.promise} />);
    act(() => editButton().click());
    type(field(), 'thuha@lumen.vn');
    press(field(), 'Enter');
    await finish(() => save.reject(new Error('Network down')));
    expect(root()).toHaveAttribute('data-state', 'editing');
    expect(field()).toHaveValue('thuha@lumen.vn');
    expect(field()).not.toHaveAttribute('aria-invalid');
    expect(field()).not.toHaveAttribute('readonly');
    expect(field()).toHaveAccessibleDescription('Network down Enter to save · Esc to cancel');
    expect(field()).toHaveFocus();
    await tick();
    expect(live()!.textContent).toBe('Network down');
  });

  it.each([
    ['a string', 'x'],
    ['an Error with no message', new Error('')],
  ])('says "Couldn\'t save. Try again." for a rejection with %s', async (_, reason) => {
    const save = deferred();
    render(<Contact onSave={() => save.promise} />);
    act(() => editButton().click());
    type(field(), 'thuha@lumen.vn');
    press(field(), 'Enter');
    await finish(() => save.reject(reason));
    expect(errorOf()!.textContent).toBe(SAVE_FAILED);
    await tick();
    expect(live()!.textContent).toBe(SAVE_FAILED);
  });

  it.each([
    ['succeeds', (d: ReturnType<typeof deferred>) => d.resolve(), 'idle'],
    ['fails', (d: ReturnType<typeof deferred>) => d.reject(new Error('Network down')), 'editing'],
  ])(
    'leaves the focus on the body when the user put it there while the text field saved and it %s (R6c)',
    async (_, settle, state) => {
      const save = deferred();
      render(<Contact onSave={() => save.promise} />);
      act(() => editButton().click());
      type(field(), 'thuha@lumen.vn');
      press(field(), 'Enter');
      expect(root()).toHaveAttribute('data-state', 'saving');
      // The field is read-only, not disabled, while saving: the focus leaves it only by the user.
      act(() => field().blur());
      expect(document.body).toHaveFocus();
      await finish(() => settle(save));
      expect(root()).toHaveAttribute('data-state', state);
      expect(document.body).toHaveFocus();
    },
  );

  it('says the same when onSave throws', async () => {
    render(
      <Contact
        onSave={() => {
          throw new Error('');
        }}
      />,
    );
    act(() => editButton().click());
    type(field(), 'thuha@lumen.vn');
    expect(press(field(), 'Enter')).toBe(true);
    expect(root()).toHaveAttribute('data-state', 'editing');
    expect(errorOf()!.textContent).toBe(SAVE_FAILED);
    expect(field()).toHaveFocus();
    await tick();
    expect(live()!.textContent).toBe(SAVE_FAILED);
  });

  it.each([
    ['an empty message', new Error(''), SAVE_FAILED],
    ['a message', new Error('Rule broke'), 'Rule broke'],
  ])(
    'warns once when validate throws an Error with %s, says the failure and does not save',
    async (_, error, words) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const onSave = vi.fn();
      render(
        <Contact
          onSave={onSave}
          validate={() => {
            throw error;
          }}
        />,
      );
      act(() => editButton().click());
      type(field(), 'thuha@lumen.vn');
      press(field(), 'Enter');
      press(field(), 'Enter');
      expect(warn).toHaveBeenCalledExactlyOnceWith(said(VALIDATE_THREW));
      expect(root()).toHaveAttribute('data-state', 'editing');
      expect(errorOf()!.textContent).toBe(words);
      expect(field()).not.toHaveAttribute('aria-invalid');
      expect(field()).toHaveFocus();
      expect(onSave).not.toHaveBeenCalled();
      await tick();
      expect(live()!.textContent).toBe(words);
    },
  );

  it('saves a textarea with Ctrl+Enter or ⌘+Enter; a bare or held Enter is a new line', () => {
    const onSave = vi.fn();
    render(<Contact value={'Tầng 3\nSố 5 Lý Thái Tổ'} editor="textarea" onSave={onSave} />);
    act(() => editButton().click());
    expect(field()).toHaveClass('flg-textarea');
    expect(field()).toHaveAccessibleDescription('Ctrl Enter to save · Esc to cancel');
    type(field(), 'Tầng 4');
    expect(press(field(), 'Enter')).toBe(false);
    expect(press(field(), 'Enter', { repeat: true })).toBe(false);
    expect(root()).toHaveAttribute('data-state', 'editing');
    expect(press(field(), 'Enter', { ctrlKey: true })).toBe(true);
    expect(onSave).toHaveBeenLastCalledWith('Tầng 4');
    expect(root()).toHaveAttribute('data-state', 'idle');
    act(() => editButton().click());
    type(field(), 'Tầng 5');
    expect(press(field(), 'Enter', { metaKey: true })).toBe(true);
    expect(onSave).toHaveBeenLastCalledWith('Tầng 5');
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it('keeps its Enter and Esc inside an expanded element around it (a tree item)', () => {
    const onSave = vi.fn();
    render(
      <ul role="tree" aria-label="Departments">
        <li role="treeitem" aria-expanded="true" aria-selected="false">
          <Contact onSave={onSave} />
          <Contact value={'Tầng 3'} editor="textarea" onSave={onSave} />
        </li>
      </ul>,
    );
    const [text, note] = Array.from(document.querySelectorAll<HTMLElement>('.flg-inline-edit'));
    const buttonOf = (box: HTMLElement) => box.querySelector<HTMLButtonElement>('button')!;
    const fieldOf = (box: HTMLElement) =>
      box.querySelector<HTMLInputElement | HTMLTextAreaElement>('input, textarea')!;
    act(() => buttonOf(text!).click());
    type(fieldOf(text!), 'thuha@lumen.vn');
    expect(press(fieldOf(text!), 'Enter')).toBe(true);
    expect(onSave).toHaveBeenLastCalledWith('thuha@lumen.vn');
    expect(text).toHaveAttribute('data-state', 'idle');
    act(() => buttonOf(text!).click());
    expect(press(fieldOf(text!), 'Escape')).toBe(true);
    expect(text).toHaveAttribute('data-state', 'idle');
    act(() => buttonOf(note!).click());
    type(fieldOf(note!), 'Tầng 4');
    expect(press(fieldOf(note!), 'Enter', { ctrlKey: true })).toBe(true);
    expect(onSave).toHaveBeenLastCalledWith('Tầng 4');
    expect(note).toHaveAttribute('data-state', 'idle');
    expect(onSave).toHaveBeenCalledTimes(2);
  });

  it('takes a new Date of the same instant as no change, and saves another one', () => {
    const signed = new Date(Date.UTC(2026, 11, 9));
    const onSave = vi.fn();
    render(
      <Item label="Signed">
        <InlineEdit<Date>
          value={signed}
          onSave={onSave}
          display={(day) => day.toISOString().slice(0, 10)}
          editor={(p) => (
            <>
              <button type="button" onClick={() => p.commit(new Date(signed.getTime()))}>
                Same day
              </button>
              <button type="button" onClick={() => p.commit(new Date(signed.getTime() + 864e5))}>
                Next day
              </button>
            </>
          )}
        />
      </Item>,
    );
    const open = () => act(() => screen.getByRole('button', { name: 'Edit Signed' }).click());
    open();
    act(() => screen.getByRole('button', { name: 'Same day' }).click());
    expect(onSave).not.toHaveBeenCalled();
    expect(root()).toHaveAttribute('data-state', 'idle');
    expect(root()).not.toHaveAttribute('data-saved');
    open();
    act(() => screen.getByRole('button', { name: 'Next day' }).click());
    expect(onSave).toHaveBeenCalledExactlyOnceWith(new Date(Date.UTC(2026, 11, 10)));
    expect(root()).toHaveAttribute('data-saved', 'shown');
  });

  describe('leaving', () => {
    it('saves, and leaves the focus where it went', () => {
      const onSave = vi.fn();
      render(
        <>
          <Contact onSave={onSave} />
          <button type="button">Outside</button>
        </>,
      );
      act(() => editButton().click());
      type(field(), 'thuha@lumen.vn');
      act(() => outside().focus());
      expect(onSave).toHaveBeenCalledExactlyOnceWith('thuha@lumen.vn');
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(outside()).toHaveFocus();
      expect(root()).toHaveAttribute('data-saved', 'shown');
    });

    it('stays open with the message on a value validate refuses, the focus not pulled back, and says it aloud', async () => {
      const onSave = vi.fn();
      render(
        <>
          <Contact onSave={onSave} validate={isEmail} />
          <button type="button">Outside</button>
        </>,
      );
      act(() => editButton().click());
      type(field(), 'x@y');
      act(() => outside().focus());
      expect(root()).toHaveAttribute('data-state', 'editing');
      expect(errorOf()!.textContent).toBe('Not an email');
      expect(outside()).toHaveFocus();
      expect(onSave).not.toHaveBeenCalled();
      // The field that the message describes no longer has the focus, so the live region says it.
      await tick();
      expect(live()!.textContent).toBe('Not an email');
    });

    it('does not count the focus going into a popup of the editor', async () => {
      const onSave = vi.fn();
      render(
        <Contact
          onSave={onSave}
          editor={(p) => (
            <>
              <input
                aria-labelledby={p['aria-labelledby']}
                value={p.value}
                onChange={(event) => p.onValueChange(event.target.value)}
              />
              <div popover="manual">
                <button type="button">Day</button>
              </div>
            </>
          )}
        />,
      );
      act(() => editButton().click());
      type(field(), 'x@y.vn');
      act(() => screen.getByText('Day', { selector: 'button' }).focus());
      await tick();
      expect(root()).toHaveAttribute('data-state', 'editing');
      expect(onSave).not.toHaveBeenCalled();
    });
  });

  describe('the props of an editor function', () => {
    const draw = (p: InlineEditEditorProps<string>) => (
      <input
        aria-labelledby={p['aria-labelledby']}
        aria-describedby={p['aria-describedby']}
        value={p.value ?? ''}
        disabled={p.disabled}
        onChange={(event) => p.onValueChange(event.target.value)}
      />
    );
    const last = (editor: Mock<typeof draw>) => editor.mock.lastCall![0];

    it('hands it the value, the size, the focus, the state and the names', () => {
      const editor = vi.fn(draw);
      render(<Contact editor={editor} />);
      act(() => editButton().click());
      const first = editor.mock.calls[0]![0];
      expect(first).toEqual({
        value: 'minhanh@anphat.vn',
        size: 'sm',
        autoFocus: true,
        invalid: false,
        disabled: false,
        'aria-labelledby': screen.getByText('Email').id,
        'aria-describedby': hintOf()!.id,
        onValueChange: expect.any(Function),
        commit: expect.any(Function),
        cancel: expect.any(Function),
      });
      expect(first).not.toHaveProperty('aria-label');
      expect(root().querySelector('input')).toHaveFocus();
    });

    it('describes it by the message and the hint after a failed save, by the message alone after a refused value', async () => {
      const editor = vi.fn(draw);
      render(
        <Contact
          editor={editor}
          validate={isEmail}
          onSave={() => Promise.reject(new Error('Network down'))}
        />,
      );
      act(() => editButton().click());
      act(() => last(editor).commit('x@y'));
      expect(last(editor)['aria-describedby']).toBe(errorOf()!.id);
      expect(last(editor).invalid).toBe(true);
      await finish(() => last(editor).commit('x@y.vn'));
      expect(errorOf()!.textContent).toBe('Network down');
      expect(last(editor)['aria-describedby']).toBe(`${errorOf()!.id} ${hintOf()!.id}`);
      expect(last(editor).invalid).toBe(false);
    });

    it('saves what commit is given, or the draft when it is given nothing', () => {
      const onSave = vi.fn();
      const editor = vi.fn(draw);
      render(<Contact editor={editor} onSave={onSave} />);
      act(() => editButton().click());
      act(() => last(editor).commit('x@y.vn'));
      expect(onSave).toHaveBeenLastCalledWith('x@y.vn');
      act(() => editButton().click());
      act(() => last(editor).onValueChange('a@b.vn'));
      act(() => last(editor).commit());
      expect(onSave).toHaveBeenLastCalledWith('a@b.vn');
      // An argument given as undefined is a value, not "the draft".
      act(() => editButton().click());
      act(() => (last(editor).commit as (value?: string) => void)(undefined));
      expect(onSave).toHaveBeenLastCalledWith(undefined);
      expect(onSave).toHaveBeenCalledTimes(3);
    });

    it('cancels from cancel(), with the focus back on the edit button', () => {
      const onSave = vi.fn();
      const editor = vi.fn(draw);
      render(<Contact editor={editor} onSave={onSave} />);
      act(() => editButton().click());
      act(() => last(editor).onValueChange('a@b.vn'));
      act(() => last(editor).cancel());
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(editButton()).toHaveFocus();
      expect(onSave).not.toHaveBeenCalled();
    });

    it('disables it while saving, and gives the focus that fell to the body back to the button', async () => {
      const save = deferred();
      // A browser drops the focus of a control that turns disabled to the body, and jsdom keeps it
      // there, so this editor puts a disabled control of another kind in its place.
      const editor = vi.fn((p: InlineEditEditorProps<string>) =>
        p.disabled ? <textarea aria-label="Busy" value={p.value} disabled readOnly /> : draw(p),
      );
      render(<Contact editor={editor} onSave={() => save.promise} />);
      act(() => editButton().click());
      act(() => last(editor).commit('x@y.vn'));
      expect(root()).toHaveAttribute('data-state', 'saving');
      expect(last(editor).disabled).toBe(true);
      expect(root().querySelector('textarea')).toBeDisabled();
      expect(document.body).toHaveFocus();
      await finish(() => save.resolve());
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(editButton()).toHaveFocus();
    });
  });

  it("hands the app's aria-describedby to the button and the editor, not to the root", () => {
    render(
      <>
        <p id="note">Work address</p>
        <Contact aria-describedby="note" />
      </>,
    );
    expect(editButton()).toHaveAttribute('aria-describedby', 'note');
    expect(root()).not.toHaveAttribute('aria-describedby');
    act(() => editButton().click());
    expect(field()).toHaveAttribute('aria-describedby', `${hintOf()!.id} note`);
    expect(root()).not.toHaveAttribute('aria-describedby');
  });

  describe('the name', () => {
    it('comes from aria-label through a hidden span when it stands alone', () => {
      render(<InlineEdit aria-label="Email" value="minhanh@anphat.vn" onSave={() => {}} />);
      const span = Array.from(root().querySelectorAll('span[hidden]')).find(
        (el) => el.textContent === 'Email',
      )!;
      expect(span).toBeDefined();
      expect(span.id).not.toBe('');
      expect(editButton()).toBeInTheDocument();
      expect(root()).not.toHaveAttribute('aria-label');
      act(() => editButton().click());
      expect(field()).toHaveAttribute('aria-label', 'Email');
    });

    it('comes from aria-labelledby before the label of the item', () => {
      render(
        <>
          <span id="work">Work email</span>
          <Contact aria-labelledby="work" />
        </>,
      );
      expect(screen.getByRole('button', { name: 'Edit Work email' })).toBeInTheDocument();
      expect(root()).not.toHaveAttribute('aria-labelledby');
      act(() => screen.getByRole('button', { name: 'Edit Work email' }).click());
      expect(screen.getByRole('textbox', { name: 'Work email' })).toHaveFocus();
    });

    it('is asked for once when there is none', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const { rerender } = render(<InlineEdit value="a" onSave={() => {}} />);
      rerender(<InlineEdit value="b" onSave={() => {}} />);
      expect(warn).toHaveBeenCalledExactlyOnceWith(said(NO_NAME));
    });

    it('is not asked for when it is read-only', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<InlineEdit value="a" onSave={() => {}} readOnly />);
      expect(warn).not.toHaveBeenCalled();
    });
  });

  it('keeps the draft when the value changes from outside, and shows the new value after Esc', () => {
    const { rerender } = render(
      <Item>
        <InlineEdit value="minhanh@anphat.vn" onSave={() => {}} />
      </Item>,
    );
    act(() => editButton().click());
    type(field(), 'x@y.vn');
    rerender(
      <Item>
        <InlineEdit value="moi@anphat.vn" onSave={() => {}} />
      </Item>,
    );
    expect(field()).toHaveValue('x@y.vn');
    press(field(), 'Escape');
    expect(valueArea().textContent).toBe('moi@anphat.vn');
  });

  describe('readOnly and disabled', () => {
    it.each(['readOnly', 'disabled'] as const)(
      '%s: no button, no data-editable, a press on the value does not open, nothing dimmed',
      (prop) => {
        render(<Contact {...(prop === 'readOnly' ? { readOnly: true } : { disabled: true })} />);
        expect(screen.queryByRole('button')).toBeNull();
        expect(root()).not.toHaveAttribute('data-editable');
        fireEvent.click(valueArea());
        expect(root()).toHaveAttribute('data-state', 'idle');
        expect(root()).not.toHaveAttribute('data-disabled');
        expect(valueArea().textContent).toBe('minhanh@anphat.vn');
      },
    );

    it.each(['readOnly', 'disabled'] as const)(
      '%s turning true while editing drops the draft',
      (prop) => {
        const onSave = vi.fn();
        const { rerender } = render(
          <Item>
            <InlineEdit value="minhanh@anphat.vn" onSave={onSave} />
          </Item>,
        );
        act(() => editButton().click());
        type(field(), 'x@y.vn');
        rerender(
          <Item>
            <InlineEdit
              value="minhanh@anphat.vn"
              onSave={onSave}
              {...(prop === 'readOnly' ? { readOnly: true } : { disabled: true })}
            />
          </Item>,
        );
        expect(root()).toHaveAttribute('data-state', 'idle');
        expect(onSave).not.toHaveBeenCalled();
        expect(valueArea().textContent).toBe('minhanh@anphat.vn');
        rerender(
          <Item>
            <InlineEdit value="minhanh@anphat.vn" onSave={onSave} />
          </Item>,
        );
        expect(root()).toHaveAttribute('data-state', 'idle');
        act(() => editButton().click());
        expect(field()).toHaveValue('minhanh@anphat.vn');
      },
    );

    it('lets a save under way finish when readOnly turns true', async () => {
      const save = deferred();
      const onSave = vi.fn(() => save.promise);
      const { rerender } = render(
        <Item>
          <InlineEdit value="minhanh@anphat.vn" onSave={onSave} />
        </Item>,
      );
      act(() => editButton().click());
      type(field(), 'x@y.vn');
      press(field(), 'Enter');
      rerender(
        <Item>
          <InlineEdit value="minhanh@anphat.vn" onSave={onSave} readOnly />
        </Item>,
      );
      expect(root()).toHaveAttribute('data-state', 'saving');
      await finish(() => save.resolve());
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(onSave).toHaveBeenCalledOnce();
    });
  });

  describe('empty', () => {
    it('invites to add a value when it is editable and has a placeholder', () => {
      render(<Contact value="" placeholder="Add birthday" />);
      const invite = root().querySelector('span.flg-inline-edit-invite')!;
      expect(invite.textContent).toBe('Add birthday');
      expect(invite.querySelector('svg')).not.toBeNull();
      expect(root()).toHaveAttribute('data-empty', '');
      fireEvent.click(invite);
      expect(root()).toHaveAttribute('data-state', 'editing');
      expect(field()).toHaveAttribute('placeholder', 'Add birthday');
    });

    it('shows its own labels.empty, else the list one, else —', () => {
      render(
        <>
          <Contact value="" />
          <DescriptionList labels={{ empty: 'Chưa có' }}>
            <DescriptionItem label="Phone">
              <InlineEdit value="" onSave={() => {}} />
            </DescriptionItem>
            <DescriptionItem label="Fax">
              <InlineEdit value="" onSave={() => {}} labels={{ empty: 'None' }} />
            </DescriptionItem>
          </DescriptionList>
        </>,
      );
      const words = Array.from(document.querySelectorAll('span.flg-inline-edit-empty')).map(
        (el) => el.textContent,
      );
      expect(words).toEqual(['—', 'Chưa có', 'None']);
    });

    it('shows — and no invitation when it is read-only', () => {
      render(<Contact value="" placeholder="Add birthday" readOnly />);
      expect(root().querySelector('.flg-inline-edit-invite')).toBeNull();
      expect(root().querySelector('span.flg-inline-edit-empty')!.textContent).toBe('—');
    });

    it('shows 0 as 0 and an empty array as empty (RF3)', () => {
      const draw = () => null;
      render(
        <DescriptionList>
          <DescriptionItem label="Children">
            <InlineEdit value={0} onSave={() => {}} editor={draw} />
          </DescriptionItem>
          <DescriptionItem label="Tags">
            <InlineEdit value={[] as string[]} onSave={() => {}} editor={draw} />
          </DescriptionItem>
        </DescriptionList>,
      );
      const [zero, none] = Array.from(document.querySelectorAll('.flg-inline-edit'));
      expect(zero!.querySelector('.flg-inline-edit-value')!.textContent).toBe('0');
      expect(zero).not.toHaveAttribute('data-empty');
      expect(none).toHaveAttribute('data-empty', '');
      expect(none!.querySelector('.flg-inline-edit-empty')!.textContent).toBe('—');
    });

    it('opens null in the text editor as an empty field, with no warning (RF3)', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <Item>
          <InlineEdit value={null} editor="text" onSave={() => {}} />
        </Item>,
      );
      expect(root()).toHaveAttribute('data-empty', '');
      act(() => editButton().click());
      expect(field()).toHaveValue('');
      expect(warn).not.toHaveBeenCalled();
    });
  });

  describe('display', () => {
    it('joins an array with commas by default', () => {
      render(
        <Item>
          <InlineEdit value={['a', 'b']} onSave={() => {}} editor={() => null} />
        </Item>,
      );
      expect(valueArea().textContent).toBe('a, b');
    });

    it('shows what display returns', () => {
      render(<Contact display={(v) => <a href={`mailto:${v}`}>{v}</a>} />);
      expect(screen.getByRole('link', { name: 'minhanh@anphat.vn' })).toHaveAttribute(
        'href',
        'mailto:minhanh@anphat.vn',
      );
    });

    it('is not called when the value is empty', () => {
      const display = vi.fn((v: string) => v);
      render(<Contact value="" display={display} />);
      expect(display).not.toHaveBeenCalled();
    });
  });

  describe('warnings', () => {
    it('says once that the text editor edits a string, shows String(value) and saves a string', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const onSave = vi.fn();
      const { rerender } = render(
        <Item>
          <InlineEdit value={42} editor="text" onSave={onSave} />
        </Item>,
      );
      rerender(
        <Item>
          <InlineEdit value={42} editor="text" onSave={onSave} />
        </Item>,
      );
      expect(warn).toHaveBeenCalledExactlyOnceWith(said(NOT_A_STRING));
      act(() => editButton().click());
      expect(field()).toHaveValue('42');
      type(field(), '43');
      press(field(), 'Enter');
      expect(onSave).toHaveBeenCalledExactlyOnceWith('43');
    });

    it('uses the text field for an editor it does not know', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<Contact editor={'select' as never} />);
      expect(warn).toHaveBeenCalledExactlyOnceWith(said(UNKNOWN_EDITOR));
      act(() => editButton().click());
      expect(field().tagName).toBe('INPUT');
    });

    it('says when onSave is not a function, and closes without throwing', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(
        <Item>
          <InlineEdit value="minhanh@anphat.vn" onSave={undefined as never} />
        </Item>,
      );
      act(() => editButton().click());
      type(field(), 'x@y.vn');
      expect(() => press(field(), 'Enter')).not.toThrow();
      expect(warn).toHaveBeenCalledExactlyOnceWith(said(NO_ON_SAVE));
      expect(root()).toHaveAttribute('data-state', 'idle');
    });
  });

  describe('a save that settles late (RF4)', () => {
    it.each([
      ['resolves', (d: ReturnType<typeof deferred>) => d.resolve()],
      ['rejects', (d: ReturnType<typeof deferred>) => d.reject(new Error('x'))],
    ])('does nothing when it %s after the unmount', async (_, settle) => {
      const error = vi.spyOn(console, 'error');
      const save = deferred();
      const { unmount } = render(
        <Item>
          <InlineEdit value="minhanh@anphat.vn" onSave={() => save.promise} />
        </Item>,
      );
      act(() => editButton().click());
      type(field(), 'x@y.vn');
      press(field(), 'Enter');
      const region = live()!;
      const before = region.textContent;
      unmount();
      await finish(() => settle(save));
      await tick();
      expect(error).not.toHaveBeenCalled();
      expect(region.textContent).toBe(before);
      expect(document.body).toHaveFocus();
    });

    it('shows the new value of the prop when it changed while saving', async () => {
      const save = deferred();
      const { rerender } = render(
        <Item>
          <InlineEdit value="minhanh@anphat.vn" onSave={() => save.promise} />
        </Item>,
      );
      act(() => editButton().click());
      type(field(), 'x@y.vn');
      press(field(), 'Enter');
      rerender(
        <Item>
          <InlineEdit value="moi@anphat.vn" onSave={() => save.promise} />
        </Item>,
      );
      expect(root()).toHaveAttribute('data-state', 'saving');
      await finish(() => save.resolve());
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(valueArea().textContent).toBe('moi@anphat.vn');
    });

    it.skipIf(Activity === undefined).each([
      ['succeeds', (d: ReturnType<typeof deferred>) => d.resolve(), 'idle'],
      ['fails', (d: ReturnType<typeof deferred>) => d.reject(new Error('Network down')), 'editing'],
    ])(
      'is not left saving when it %s while hidden in an Activity (R6d)',
      async (_, settle, state) => {
        const Hideable = Activity!;
        const save = deferred();
        const page = (mode: 'visible' | 'hidden') => (
          <Hideable mode={mode}>
            <Item>
              <InlineEdit value="minhanh@anphat.vn" onSave={() => save.promise} />
            </Item>
          </Hideable>
        );
        const { rerender } = render(page('visible'));
        act(() => editButton().click());
        type(field(), 'x@y.vn');
        press(field(), 'Enter');
        expect(root()).toHaveAttribute('data-state', 'saving');
        // A hidden Activity cleans up the effects and keeps the state (a route kept by Next 16).
        rerender(page('hidden'));
        await finish(() => settle(save));
        rerender(page('visible'));
        expect(root()).toHaveAttribute('data-state', state);
      },
    );
  });

  describe('one Enter seen by two handlers (RF5)', () => {
    it('saves once and does not reopen when the editor commits on its own Enter', () => {
      const onSave = vi.fn();
      render(
        <Contact
          onSave={onSave}
          editor={(p) => (
            <input
              aria-labelledby={p['aria-labelledby']}
              value={p.value}
              onChange={(event) => p.onValueChange(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter') p.commit();
              }}
            />
          )}
        />,
      );
      act(() => editButton().click());
      type(field(), 'thuha@lumen.vn');
      expect(press(field(), 'Enter')).toBe(true);
      expect(onSave).toHaveBeenCalledExactlyOnceWith('thuha@lumen.vn');
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(editButton()).toHaveFocus();
    });

    it('does not save on a held Enter in the field', () => {
      const onSave = vi.fn();
      render(<Contact onSave={onSave} />);
      act(() => editButton().click());
      type(field(), 'thuha@lumen.vn');
      expect(press(field(), 'Enter', { repeat: true })).toBe(true);
      expect(onSave).not.toHaveBeenCalled();
      expect(root()).toHaveAttribute('data-state', 'editing');
    });

    it('does not reopen on a held Enter on the edit button after a save', () => {
      render(<Contact />);
      act(() => editButton().click());
      type(field(), 'thuha@lumen.vn');
      press(field(), 'Enter');
      expect(editButton()).toHaveFocus();
      expect(press(editButton(), 'Enter', { repeat: true })).toBe(true);
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(press(editButton(), 'Enter')).toBe(false);
    });

    it('keeps the repeats of the Enter that opened a textarea out of it until a key is pressed anew', () => {
      render(<Contact value="Tầng 3" editor="textarea" />);
      // A browser presses the button on the keydown of Enter, after the handlers have heard it.
      expect(press(editButton(), 'Enter')).toBe(false);
      act(() => editButton().click());
      expect(field()).toHaveFocus();
      expect(press(field(), 'Enter', { repeat: true })).toBe(true);
      expect(press(field(), 'Enter', { repeat: true })).toBe(true);
      expect(root()).toHaveAttribute('data-state', 'editing');
      // Released and pressed again, Enter is a new line again, held or not.
      expect(press(field(), 'Enter')).toBe(false);
      expect(press(field(), 'Enter', { repeat: true })).toBe(false);
    });

    it('lets a held Enter make new lines in a textarea opened by a click', () => {
      render(<Contact value="Tầng 3" editor="textarea" />);
      act(() => editButton().click());
      expect(press(field(), 'Enter', { repeat: true })).toBe(false);
    });

    it('keeps a surrounding form from submitting on the Enter that saves, and while saving', () => {
      const submit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
      const save = deferred();
      render(
        <form onSubmit={submit}>
          <Contact onSave={() => save.promise} />
        </form>,
      );
      act(() => editButton().click());
      type(field(), 'thuha@lumen.vn');
      expect(press(field(), 'Enter')).toBe(true);
      expect(root()).toHaveAttribute('data-state', 'saving');
      expect(press(field(), 'Enter')).toBe(true);
      expect(submit).not.toHaveBeenCalled();
    });
  });

  describe('an editor that settles its value in its own Enter or blur (R5b)', () => {
    function Age({ onSave }: { onSave: (next: number | null) => void }) {
      return (
        <>
          <DescriptionList>
            <DescriptionItem label="Age">
              <InlineEdit<number | null>
                value={42}
                onSave={onSave}
                editor={(p) => (
                  <NumberInput
                    size={p.size}
                    invalid={p.invalid}
                    disabled={p.disabled}
                    aria-labelledby={p['aria-labelledby']}
                    aria-describedby={p['aria-describedby']}
                    value={p.value}
                    onValueChange={p.onValueChange}
                  />
                )}
              />
            </DescriptionItem>
          </DescriptionList>
          <button type="button">Outside</button>
        </>
      );
    }
    const spin = () => screen.getByRole('spinbutton', { name: 'Age' });
    const open = () => act(() => screen.getByRole('button', { name: 'Edit Age' }).click());

    it('saves the number typed when Enter is pressed', () => {
      const onSave = vi.fn();
      render(<Age onSave={onSave} />);
      open();
      expect(spin()).toHaveFocus();
      type(spin(), '43');
      expect(press(spin(), 'Enter')).toBe(true);
      expect(onSave).toHaveBeenCalledExactlyOnceWith(43);
    });

    it('saves the number typed when the focus leaves', () => {
      const onSave = vi.fn();
      render(<Age onSave={onSave} />);
      open();
      type(spin(), '43');
      act(() => outside().focus());
      expect(onSave).toHaveBeenCalledExactlyOnceWith(43);
      expect(outside()).toHaveFocus();
    });
  });

  it('leaves the Enter of an input method alone', () => {
    render(<Contact />);
    act(() => editButton().click());
    type(field(), 'thuha@lumen.vn');
    expect(press(field(), 'Enter', { isComposing: true })).toBe(false);
    expect(root()).toHaveAttribute('data-state', 'editing');
  });

  it('takes no name, id or invalid state from a Field around it', () => {
    render(
      <Field label="Contact" error="Bad">
        <Contact />
      </Field>,
    );
    act(() => editButton().click());
    expect(field()).not.toHaveAttribute('aria-invalid');
    expect(field().id).not.toBe(document.querySelector('label')!.htmlFor);
    expect(field()).toHaveAccessibleName('Email');
  });

  it('renders the resting state on the server and hydrates without an error', async () => {
    const html = onServer(<Contact />);
    expect(html).toContain('class="flg-inline-edit"');
    expect(html).toContain('data-state="idle"');
    expect(html).toContain('aria-labelledby=');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.append(host);
    let hydrated: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      hydrated = hydrateRoot(host, <Contact />);
    });
    expect(error).not.toHaveBeenCalled();
    act(() => hydrated!.unmount());
    host.remove();
  });

  describe('an editor that saves in its own blur, as a DatePicker does (F1)', () => {
    function Birthday({ onSave }: { onSave: (next: string | null) => void | Promise<void> }) {
      return (
        <>
          <DescriptionList>
            <DescriptionItem label="Birthday">
              <InlineEdit<string | null>
                value={null}
                onSave={onSave}
                placeholder="Add birthday"
                editor={(p) => (
                  <DatePicker
                    size={p.size}
                    invalid={p.invalid}
                    disabled={p.disabled}
                    aria-labelledby={p['aria-labelledby']}
                    aria-describedby={p['aria-describedby']}
                    today="2026-11-04"
                    value={p.value}
                    // A browser renders between the blur of the editor and the focus moving on (it
                    // runs the microtasks between the listeners of an event it dispatches), which
                    // flushSync stands in for here.
                    onValueChange={(next) => flushSync(() => p.commit(next))}
                  />
                )}
              />
            </DescriptionItem>
          </DescriptionList>
          <button type="button">Outside</button>
        </>
      );
    }
    const dateField = () => screen.getByRole('textbox', { name: 'Birthday' });

    it('saves the date typed as a leave when the focus goes elsewhere, and leaves the focus there', () => {
      const onSave = vi.fn();
      render(<Birthday onSave={onSave} />);
      act(() => screen.getByRole('button', { name: 'Edit Birthday' }).click());
      expect(dateField()).toHaveFocus();
      type(dateField(), '11/20/2026');
      act(() => outside().focus());
      expect(onSave).toHaveBeenCalledExactlyOnceWith('2026-11-20');
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(outside()).toHaveFocus();
    });

    it('leaves the focus on the page when a save it made on a press on nothing settles', async () => {
      const save = deferred();
      render(
        <Contact
          onSave={() => save.promise}
          editor={(p) => (
            <input
              aria-labelledby={p['aria-labelledby']}
              value={p.value}
              disabled={p.disabled}
              onChange={(event) => p.onValueChange(event.target.value)}
              onBlur={() => p.commit()}
            />
          )}
        />,
      );
      act(() => editButton().click());
      type(field(), 'x@y.vn');
      act(() => field().blur());
      expect(root()).toHaveAttribute('data-state', 'saving');
      await finish(() => save.resolve());
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(document.body).toHaveFocus();
    });

    it('does not take the focus from the page for a save made at once: only a lock drops it there', () => {
      const editor = vi.fn((p: InlineEditEditorProps<string>) => (
        <input
          aria-labelledby={p['aria-labelledby']}
          value={p.value}
          onChange={(event) => p.onValueChange(event.target.value)}
        />
      ));
      render(<Contact editor={editor} />);
      act(() => editButton().click());
      act(() => field().blur());
      expect(document.body).toHaveFocus();
      act(() => editor.mock.lastCall![0].commit('x@y.vn'));
      expect(root()).toHaveAttribute('data-state', 'idle');
      expect(document.body).toHaveFocus();
    });
  });

  describe('a press inside while editing (F2)', () => {
    const pressDown = (element: Element): boolean => {
      const event = createEvent.mouseDown(element, { bubbles: true, cancelable: true });
      act(() => {
        fireEvent(element, event);
      });
      return event.defaultPrevented;
    };

    it('keeps the focus in the field on a press on the hint, the message or a gap', () => {
      render(<Contact validate={isEmail} />);
      expect(pressDown(valueArea())).toBe(false);
      act(() => editButton().click());
      expect(pressDown(hintOf()!)).toBe(true);
      expect(pressDown(hintOf()!.querySelector('.flg-kbd')!)).toBe(true);
      expect(pressDown(root().querySelector('.flg-inline-edit-editor')!)).toBe(true);
      expect(pressDown(field())).toBe(false);
      type(field(), 'x@y');
      press(field(), 'Enter');
      expect(pressDown(errorOf()!)).toBe(true);
      expect(field()).toHaveFocus();
      expect(root()).toHaveAttribute('data-state', 'editing');
    });

    it('leaves a press on a link, a field or a popup of the editor to it', () => {
      render(
        <Contact
          editor={(p) => (
            <>
              <input
                aria-labelledby={p['aria-labelledby']}
                value={p.value}
                onChange={(event) => p.onValueChange(event.target.value)}
              />
              <a href="#help">Help</a>
              <div popover="manual">
                <span>In the popup</span>
              </div>
            </>
          )}
        />,
      );
      act(() => editButton().click());
      expect(pressDown(field())).toBe(false);
      expect(pressDown(screen.getByText('Help'))).toBe(false);
      expect(pressDown(screen.getByText('In the popup'))).toBe(false);
      expect(field()).toHaveFocus();
    });

    it('gives a button of the editor the focus on a press, which WebKit leaves nowhere', () => {
      render(
        <Contact
          editor={(p) => (
            <>
              <input
                aria-labelledby={p['aria-labelledby']}
                value={p.value}
                onChange={(event) => p.onValueChange(event.target.value)}
              />
              <button type="button">Choose</button>
            </>
          )}
        />,
      );
      act(() => editButton().click());
      const choose = screen.getByRole('button', { name: 'Choose' });
      pressDown(choose);
      expect(choose).toHaveFocus();
      expect(root()).toHaveAttribute('data-state', 'editing');
    });

    const withButtons = (
      <Contact
        editor={(p) => (
          <>
            <input
              aria-label="Field"
              value={p.value}
              onChange={(event) => p.onValueChange(event.target.value)}
            />
            <button type="button">Pick</button>
            <button type="button" onMouseDown={(e) => e.preventDefault()}>
              Bold
            </button>
          </>
        )}
      />
    );
    const md = (element: Element, init: MouseEventInit): boolean => {
      const event = createEvent.mouseDown(element, { bubbles: true, cancelable: true, ...init });
      act(() => {
        fireEvent(element, event);
      });
      return !event.defaultPrevented;
    };

    it('focuses a pressed button of the editor only for the main button of the mouse', () => {
      render(withButtons);
      act(() => editButton().click());
      const input = screen.getByLabelText('Field');
      const pick = screen.getByRole('button', { name: 'Pick' });
      act(() => input.focus());
      expect(md(pick, { button: 2 })).toBe(true);
      expect(input).toHaveFocus();
      expect(md(pick, { button: 0 })).toBe(false);
      expect(pick).toHaveFocus();
    });

    it('leaves alone a button of the editor that cancels its own press', () => {
      render(withButtons);
      act(() => editButton().click());
      const input = screen.getByLabelText('Field');
      act(() => input.focus());
      md(screen.getByRole('button', { name: 'Bold' }), { button: 0 });
      expect(input).toHaveFocus();
    });
  });

  describe('the name of an InlineEdit named by its aria-label (F3)', () => {
    const hiddenName = () =>
      Array.from(root().querySelectorAll('span[hidden]')).find((el) => el.textContent === 'Email')!;

    it.each([['text' as const], ['textarea' as const]])(
      'is the aria-label itself on the %s field, not a hidden text',
      (editor) => {
        render(
          <InlineEdit
            aria-label="Email"
            editor={editor}
            value="minhanh@anphat.vn"
            onSave={() => {}}
          />,
        );
        act(() => editButton().click());
        expect(field()).toHaveAttribute('aria-label', 'Email');
        expect(field()).not.toHaveAttribute('aria-labelledby');
        expect(field()).toHaveAccessibleName('Email');
        expect(field()).toHaveAccessibleDescription(/to save · Esc to cancel$/);
      },
    );

    it('stays a hidden text for the edit button and an editor function', () => {
      const editor = vi.fn((p: InlineEditEditorProps<string>) => (
        <input
          aria-labelledby={p['aria-labelledby']}
          value={p.value}
          onChange={(event) => p.onValueChange(event.target.value)}
        />
      ));
      render(
        <InlineEdit
          aria-label="Email"
          editor={editor}
          value="minhanh@anphat.vn"
          onSave={() => {}}
        />,
      );
      expect(editButton().getAttribute('aria-labelledby')!.split(' ')[1]).toBe(hiddenName().id);
      act(() => editButton().click());
      expect(editor.mock.lastCall![0]['aria-labelledby']).toBe(hiddenName().id);
      expect(editor.mock.lastCall![0]).not.toHaveProperty('aria-label');
      expect(field()).toHaveAccessibleName('Email');
    });
  });

  describe('text that an editor refuses, on leaving (F4)', () => {
    function Birthday({ onSave }: { onSave: (next: string | null) => void }) {
      return (
        <>
          <Item label="Birthday">
            <InlineEdit<string | null>
              value={null}
              onSave={onSave}
              editor={(p) => (
                <DatePicker
                  size={p.size}
                  invalid={p.invalid}
                  disabled={p.disabled}
                  aria-labelledby={p['aria-labelledby']}
                  aria-describedby={p['aria-describedby']}
                  today="2026-11-04"
                  value={p.value}
                  onValueChange={(next) => p.commit(next)}
                />
              )}
            />
          </Item>
          <button type="button">Outside</button>
        </>
      );
    }
    const open = () => {
      act(() => screen.getByRole('button', { name: 'Edit Birthday' }).click());
      return screen.getByRole('textbox', { name: 'Birthday' }) as HTMLInputElement;
    };
    const stillOpen = (input: HTMLInputElement, onSave: Mock) => {
      expect(input.validity.customError).toBe(true);
      expect(root()).toHaveAttribute('data-state', 'editing');
      expect(input).toHaveValue('99/99/2026');
      // The DatePicker's own message under its field (the InlineEdit has no validate here).
      expect(errorOf()).toHaveTextContent('Invalid date');
      expect(input).toHaveAccessibleDescription(/Invalid date$/);
      expect(onSave).not.toHaveBeenCalled();
    };

    it("stays editing with the DatePicker's message when the date typed cannot be read", async () => {
      // jsdom's document has no focus once the input is blurred, which would read as a window
      // switch (as in the DatePicker's own tests).
      vi.spyOn(document, 'hasFocus').mockReturnValue(true);
      const onSave = vi.fn();
      render(<Birthday onSave={onSave} />);
      const input = open();
      type(input, '99/99/2026');
      act(() => input.blur());
      await tick();
      stillOpen(input, onSave);
    });

    it('waits for the verdict of the DatePicker when it renders after the focus moved on', async () => {
      // As Firefox does after a Tab: the DatePicker marks its text invalid in a render that comes
      // after the InlineEdit heard the focus leave (jsdom renders at the end of act).
      const onSave = vi.fn();
      render(<Birthday onSave={onSave} />);
      const input = open();
      type(input, '99/99/2026');
      act(() => outside().focus());
      await tick();
      stillOpen(input, onSave);
      expect(outside()).toHaveFocus();
    });

    it('stays editing when a control of the editor is custom-invalid as the focus goes elsewhere', () => {
      const onSave = vi.fn();
      render(
        <>
          <Contact
            onSave={onSave}
            editor={(p) => (
              <input
                aria-labelledby={p['aria-labelledby']}
                defaultValue={p.value}
                onChange={(event) =>
                  event.currentTarget.setCustomValidity(
                    event.currentTarget.value.includes('@') ? '' : 'Not an address yet',
                  )
                }
              />
            )}
          />
          <button type="button">Outside</button>
        </>,
      );
      act(() => editButton().click());
      type(field(), 'minhanh');
      act(() => outside().focus());
      expect(root()).toHaveAttribute('data-state', 'editing');
      expect(field()).toHaveValue('minhanh');
      expect(outside()).toHaveFocus();
      expect(onSave).not.toHaveBeenCalled();
      // Only leaving waits for the control: Esc still cancels.
      act(() => field().focus());
      expect(press(field(), 'Escape')).toBe(true);
      expect(root()).toHaveAttribute('data-state', 'idle');
    });
  });

  describe('a modified Enter in the text field (F5)', () => {
    it.each([
      ['Shift', { shiftKey: true }],
      ['Alt', { altKey: true }],
    ])('keeps %s+Enter from submitting a form around, and does not save', (_, modifier) => {
      const submit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
      const onSave = vi.fn();
      render(
        <form onSubmit={submit}>
          <Contact onSave={onSave} />
        </form>,
      );
      act(() => editButton().click());
      type(field(), 'thuha@lumen.vn');
      expect(press(field(), 'Enter', modifier)).toBe(true);
      expect(press(field(), 'Enter', { ...modifier, repeat: true })).toBe(true);
      expect(onSave).not.toHaveBeenCalled();
      expect(root()).toHaveAttribute('data-state', 'editing');
      expect(submit).not.toHaveBeenCalled();
    });

    it('leaves Shift+Enter in the textarea to it, a new line', () => {
      render(<Contact editor="textarea" />);
      act(() => editButton().click());
      expect(press(field(), 'Enter', { shiftKey: true })).toBe(false);
      expect(root()).toHaveAttribute('data-state', 'editing');
    });

    it.each([
      ['Shift', { shiftKey: true }],
      ['Alt', { altKey: true }],
    ])(
      'keeps %s+Enter in an input of an editor of the app from submitting a form around, and leaves it to a button',
      (_, modifier) => {
        const submit = vi.fn((event: { preventDefault: () => void }) => event.preventDefault());
        const onSave = vi.fn();
        render(
          <form onSubmit={submit}>
            <Item label="Age">
              <InlineEdit<number | null>
                value={42}
                onSave={onSave}
                editor={(p) => (
                  <>
                    <NumberInput
                      size={p.size}
                      aria-labelledby={p['aria-labelledby']}
                      value={p.value}
                      onValueChange={p.onValueChange}
                    />
                    <button type="button" onClick={() => p.commit(null)}>
                      Clear
                    </button>
                  </>
                )}
              />
            </Item>
          </form>,
        );
        act(() => screen.getByRole('button', { name: 'Edit Age' }).click());
        const spin = screen.getByRole('spinbutton', { name: 'Age' });
        type(spin, '43');
        expect(press(spin, 'Enter', modifier)).toBe(true);
        expect(press(spin, 'Enter', { ...modifier, repeat: true })).toBe(true);
        expect(press(screen.getByRole('button', { name: 'Clear' }), 'Enter', modifier)).toBe(false);
        expect(onSave).not.toHaveBeenCalled();
        expect(root()).toHaveAttribute('data-state', 'editing');
        expect(submit).not.toHaveBeenCalled();
      },
    );
  });

  it('leaves Enter and Ctrl+Enter from an input in a popup of the editor to the popup (F7)', () => {
    const onSave = vi.fn();
    render(
      <Contact
        onSave={onSave}
        editor={(p) => (
          <>
            <input
              aria-labelledby={p['aria-labelledby']}
              value={p.value}
              onChange={(event) => p.onValueChange(event.target.value)}
            />
            <div popover="manual">
              <input aria-label="Search" />
            </div>
          </>
        )}
      />,
    );
    act(() => editButton().click());
    type(field(), 'x@y.vn');
    // jsdom has no Popover API, and takes the popup for hidden.
    const search = screen.getByRole('textbox', { name: 'Search', hidden: true });
    expect(press(search, 'Enter')).toBe(false);
    expect(press(search, 'Enter', { ctrlKey: true })).toBe(false);
    expect(press(search, 'Enter', { metaKey: true })).toBe(false);
    expect(onSave).not.toHaveBeenCalled();
    expect(root()).toHaveAttribute('data-state', 'editing');
  });
});
