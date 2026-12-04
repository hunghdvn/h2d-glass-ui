import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  onTestFinished,
  vi,
} from 'vitest';
import { DatePicker } from '../components/date-picker/DatePicker';
import { DateRangePicker } from '../components/date-range-picker/DateRangePicker';
import { dateRangePresets } from '../components/date-range-picker/presets';
import { DateTimePicker } from '../components/date-time-picker/DateTimePicker';
import { Field } from '../components/field/Field';
import { TimePicker } from '../components/time-picker/TimePicker';
import { PickerFrame } from './picker-frame';
import { usePickerField } from './use-picker-field';

// jsdom has no Popover API. This stand-in is enough for a popup to render, as for a DatePicker.
const original = {
  showPopover: HTMLElement.prototype.showPopover,
  hidePopover: HTMLElement.prototype.hidePopover,
};
beforeAll(() => {
  HTMLElement.prototype.showPopover = () => {};
  HTMLElement.prototype.hidePopover = () => {};
});
afterAll(() => {
  Object.assign(HTMLElement.prototype, original);
});

const hiddenText = (value: string | null) => (value === null ? '' : `#${value}`);

interface ProbeProps {
  label?: string;
  defaultValue?: string;
  defaultOpen?: boolean;
  disabled?: boolean;
  closesOnReset?: boolean;
}

/** A picker of numbers of up to three digits, built on nothing but the shared part. */
function Probe({
  label,
  defaultValue,
  defaultOpen = false,
  disabled,
  closesOnReset = false,
}: ProbeProps) {
  const picker = usePickerField<string>({
    name: 'Probe',
    ref: null,
    value: undefined,
    defaultValue: defaultValue ?? null,
    onValueChange: undefined,
    open: undefined,
    defaultOpen,
    onOpenChange: undefined,
    entry: {
      textOf: (value) => value ?? '',
      read: (text) => (/^\d{1,3}$/.test(text) ? { value: text } : { fault: 'invalid' }),
      syncKey: '',
      limits: [],
      messages: { invalid: 'Bad', unavailable: 'Bad' },
    },
    hiddenText,
    readOnly: false,
    form: undefined,
    field: { disabled },
    closesOnReset,
  });
  const { entry, fieldProps } = picker;
  return (
    <PickerFrame
      size="md"
      invalid={picker.invalid}
      disabled={picker.disabled}
      frameRef={picker.frameRef}
      startContent={null}
      input={{
        ref: picker.mergedRef,
        'aria-label': label,
        id: fieldProps.id,
        required: fieldProps.required,
        value: entry.inputProps.value,
        'aria-describedby': fieldProps['aria-describedby'],
        'aria-invalid': fieldProps['aria-invalid'],
        onChange: entry.inputProps.onChange,
        onKeyDown: entry.inputProps.onKeyDown,
        onBlur: entry.inputProps.onBlur,
      }}
      button={{
        ref: picker.buttonRef,
        'aria-label': 'Open',
        'aria-expanded': picker.open,
        onBlur: entry.inputProps.onBlur,
        onMouseDown: picker.markButtonPress,
        onClick: () => picker.request(!picker.open),
        children: '+',
      }}
      hiddenRef={picker.hiddenRef}
      name="n"
      form={undefined}
      hiddenValue={hiddenText(picker.value)}
      error={picker.ownError}
      region={picker.region}
    >
      <div ref={picker.contentRef} popover="auto" onBlur={picker.popupBlur}>
        <button type="button">Inside</button>
      </div>
    </PickerFrame>
  );
}

const input = () => screen.getByRole<HTMLInputElement>('textbox');
const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Open' });
const hidden = () => document.querySelector<HTMLInputElement>('input[type="hidden"]')!;
const root = () => document.querySelector<HTMLElement>('.flg-date-picker')!;
const message = () => document.querySelector<HTMLElement>('p.flg-field-error');
const isOpen = (of: HTMLElement = button()) => of.getAttribute('aria-expanded') === 'true';
const type = (text: string) => fireEvent.change(input(), { target: { value: text } });
// The input has the focus before it is left, as in a browser; a blur of an input without it does nothing.
const leave = () =>
  act(() => {
    input().focus();
    input().blur();
  });
const aTaskLater = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

describe('usePickerField and PickerFrame', () => {
  beforeEach(() => {
    // jsdom's document has no focus once the input is blurred, which would read as a window switch.
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    cleanup();
  });

  it('writes the hidden input through hiddenText, rendered and on Enter before a render', () => {
    render(<Probe label="Number" defaultValue="7" />);
    expect(hidden()).toHaveValue('#7');
    type('42');
    // A listener on the document runs after the keydown's own, and before React renders the update
    // the keydown made: the form that submits now reads what is there.
    let seen: string | undefined;
    const look = () => {
      seen = hidden().value;
    };
    document.addEventListener('keydown', look);
    fireEvent.keyDown(input(), { key: 'Enter' });
    document.removeEventListener('keydown', look);
    expect(seen).toBe('#42');
    expect(hidden()).toHaveValue('#42');
  });

  it('takes a blur to nowhere right after a press on the button for no leave', async () => {
    render(<Probe label="Number" />);
    type('x');
    act(() => input().focus());
    // Safari does not focus a pressed button: the input is left for nowhere, in the same task.
    fireEvent.mouseDown(button());
    act(() => input().blur());
    expect(message()).toBeNull();
    await aTaskLater();
    leave();
    expect(message()).toHaveTextContent('Bad');
  });

  it('judges the text and closes a task later when the focus leaves the popup', async () => {
    render(
      <>
        <Probe label="Number" />
        <button type="button">Out</button>
      </>,
    );
    fireEvent.click(button());
    expect(isOpen()).toBe(true);
    type('x');
    act(() => input().focus());
    // jsdom takes the popup for hidden: its button is found by name anyway.
    act(() => screen.getByRole('button', { name: 'Inside', hidden: true }).focus());
    expect(message()).toBeNull();
    act(() => screen.getByRole('button', { name: 'Out' }).focus());
    expect(message()).toBeNull();
    expect(isOpen()).toBe(true);
    await aTaskLater();
    expect(message()).toHaveTextContent('Bad');
    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes on a form reset only with closesOnReset', async () => {
    render(
      <form>
        <Probe label="A" defaultOpen closesOnReset />
        <Probe label="B" defaultOpen />
      </form>,
    );
    const [a, b] = Array.from(document.querySelectorAll<HTMLElement>('.flg-date-picker')).map(
      (picker) => within(picker).getByRole('button', { name: 'Open' }),
    );
    expect(isOpen(a)).toBe(true);
    expect(isOpen(b)).toBe(true);
    document.querySelector('form')!.reset();
    await aTaskLater();
    expect(isOpen(a)).toBe(false);
    expect(isOpen(b)).toBe(true);
  });

  it('closes when it becomes disabled while open', () => {
    const { rerender } = render(<Probe label="Number" defaultOpen />);
    expect(isOpen()).toBe(true);
    rerender(<Probe label="Number" defaultOpen disabled />);
    expect(isOpen()).toBe(false);
  });

  it('gives a Field its message and takes its id, description and disabled', () => {
    render(
      <Field label="Count" description="Up to three digits.">
        <Probe />
      </Field>,
    );
    expect(screen.getByRole('textbox', { name: 'Count' })).toBe(input());
    const description = screen.getByText('Up to three digits.');
    expect(input()).toHaveAttribute('aria-describedby', description.id);
    type('x');
    leave();
    expect(document.querySelectorAll('.flg-field-error')).toHaveLength(1);
    const error = message()!;
    expect(error).toHaveTextContent('Bad');
    // The Field shows it: the picker draws none of its own.
    expect(root().contains(error)).toBe(false);
    expect(input().getAttribute('aria-describedby')!.split(' ')).toEqual([
      description.id,
      error.id,
    ]);
    expect(input()).toHaveAttribute('aria-invalid', 'true');
    expect(root()).toHaveAttribute('data-invalid');
    cleanup();
    render(
      <Field label="Count" disabled>
        <Probe />
      </Field>,
    );
    expect(input()).toBeDisabled();
    expect(button()).toBeDisabled();
    expect(hidden()).toBeDisabled();
  });

  describe('ids', () => {
    const roots: Array<{ host: HTMLElement; root: Root }> = [];
    afterEach(() => {
      for (const { host, root: hydratedRoot } of roots.splice(0)) {
        act(() => hydratedRoot.unmount());
        host.remove();
      }
    });
    /** The second useId of a component, in a tree that came from the server. */
    const withH1 = (id: string) => `${id.slice(0, -1)}H1${id.slice(-1)}`;
    /** The useId of a component `n` calls after the first, in the same form. */
    const withH = (id: string, n: number) => `${id.slice(0, -1)}H${n.toString(32)}${id.slice(-1)}`;
    const errorIn = (host: HTMLElement) => host.querySelector<HTMLElement>('p.flg-field-error')!;
    // Rendered on the server and hydrated, the ids keep the server's form, which counts the useIds
    // of a component: the order of the calls is in the DOM.
    const hydrated = async (element: ReactElement) => {
      const host = document.createElement('div');
      host.innerHTML = renderToString(element);
      document.body.append(host);
      let hydratedRoot: Root | undefined;
      await act(async () => {
        hydratedRoot = hydrateRoot(host, element);
      });
      roots.push({ host, root: hydratedRoot! });
      return host;
    };
    const leaveWith = (field: HTMLInputElement, text: string) => {
      fireEvent.change(field, { target: { value: text } });
      act(() => {
        field.focus();
        field.blur();
      });
    };

    it('keeps the order of the ids of a DatePicker (error, then popup) and of a TimePicker (list, then error)', async () => {
      const date = await hydrated(<DatePicker aria-label="Day" today="2026-11-04" />);
      leaveWith(within(date).getByRole('textbox'), 'x');
      expect(within(date).getByRole('button').getAttribute('aria-controls')).toBe(
        withH1(errorIn(date).id),
      );
      const time = await hydrated(<TimePicker aria-label="Start" />);
      leaveWith(within(time).getByRole('combobox'), '25:70');
      expect(errorIn(time).id).toBe(
        withH1(within(time).getByRole('combobox').getAttribute('aria-controls')!),
      );
    });

    it('keeps the order of the ids of a DateTimePicker (error, popup, title, list)', async () => {
      const host = await hydrated(
        <DateTimePicker aria-label="At" timeZone="UTC" today="2026-11-14" />,
      );
      leaveWith(within(host).getByRole('textbox'), 'x');
      const error = errorIn(host).id;
      const button = within(host).getByRole('button');
      expect(button.getAttribute('aria-controls')).toBe(withH(error, 1));
      act(() => button.click());
      expect(host.querySelector('.flg-time-column-title')!.id).toBe(withH(error, 2));
      expect(host.querySelector('.flg-time-list')!.id).toBe(withH(error, 3));
    });

    it('keeps the order of the ids of a DateRangePicker (error, popup, start, end, control name, presets)', async () => {
      // The presets are a column, which has an id, from 768px: a window 1280px wide, as the
      // `stubWidth` of DateRangePicker.test.tsx makes it.
      vi.stubGlobal('matchMedia', (query: string) => {
        const min = /\(min-width:\s*(\d+)px\)/.exec(query);
        return {
          matches: min !== null && 1280 >= Number(min[1]),
          media: query,
          addEventListener: () => {},
          removeEventListener: () => {},
        };
      });
      onTestFinished(() => {
        vi.unstubAllGlobals();
      });
      const host = await hydrated(
        <DateRangePicker
          aria-label="Leave"
          locale="vi-VN"
          today="2026-11-14"
          presets={dateRangePresets()}
        />,
      );
      const start = host.querySelector<HTMLInputElement>('input[data-end="start"]')!;
      leaveWith(start, 'x');
      const error = errorIn(host).id;
      const button = within(host).getByRole('button', { name: 'Choose dates' });
      expect(button.getAttribute('aria-controls')).toBe(withH(error, 1));
      expect(start.getAttribute('aria-labelledby')).toBe(`${withH(error, 4)} ${withH(error, 2)}`);
      expect(host.querySelector('input[data-end="end"]')!.getAttribute('aria-labelledby')).toBe(
        `${withH(error, 4)} ${withH(error, 3)}`,
      );
      act(() => button.click());
      expect(host.querySelector('.flg-date-range-presets')!.id).toBe(withH(error, 5));
    });
  });
});
