import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { KeyboardEvent } from 'react';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { todayIso } from './date';
import { PickerFrame } from './picker-frame';
import { isComposing } from './roving';
import { isOpenKey, pressedCell, usePickerDialog } from './use-picker-dialog';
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

const hiddenText = (value: string | null) => value ?? '';

interface ProbeProps {
  today?: string;
  read?: () => string;
  todayKey?: string;
  focusSelector?: string;
  onShown?: () => boolean;
  canOpen?: boolean;
  onValueChange?: (value: string | null) => void;
  onOpenChange?: (open: boolean) => void;
}

/**
 * A picker of one digit, built on nothing but the shared parts, with a popup of three days and a
 * month that it draws once it has a today.
 */
function Probe({
  today,
  read,
  todayKey,
  focusSelector,
  onShown,
  canOpen = true,
  onValueChange,
  onOpenChange,
}: ProbeProps) {
  const picker = usePickerField<string>({
    name: 'Probe',
    ref: null,
    value: undefined,
    defaultValue: null,
    onValueChange,
    open: undefined,
    defaultOpen: false,
    onOpenChange,
    entry: {
      textOf: (value) => value ?? '',
      read: (text) => (/^\d$/.test(text) ? { value: text } : { fault: 'invalid' }),
      syncKey: '',
      limits: [],
      messages: { invalid: 'Bad', unavailable: 'Bad' },
    },
    hiddenText,
    readOnly: false,
    form: undefined,
    field: {},
    closesOnReset: false,
  });
  const { open, request, report, contentRef, pendingToggle, entry } = picker;
  const dialog = usePickerDialog({
    popover: { open, request, report, contentRef, pendingToggle },
    frameRef: picker.frameRef,
    restoreFocusTo: () => picker.inputRef.current,
    canOpen,
    beforeOpen: entry.readPending,
    today: { given: today, read, key: todayKey },
    focusSelector,
    onShown,
  });
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (isComposing(event)) return;
    if (dialog.openKey(event)) return;
    entry.inputProps.onKeyDown(event);
  };
  return (
    <>
      <PickerFrame
        size="md"
        invalid={picker.invalid}
        disabled={picker.disabled}
        frameRef={picker.frameRef}
        startContent={null}
        input={{
          ref: picker.mergedRef,
          'aria-label': 'Digit',
          value: entry.inputProps.value,
          onChange: entry.inputProps.onChange,
          onKeyDown: handleKeyDown,
          onBlur: entry.inputProps.onBlur,
        }}
        button={{
          ref: picker.buttonRef,
          'aria-label': 'Open',
          ...dialog.button,
          onBlur: entry.inputProps.onBlur,
          onMouseDown: picker.markButtonPress,
          children: '+',
        }}
        hiddenRef={picker.hiddenRef}
        name="n"
        form={undefined}
        hiddenValue={hiddenText(picker.value)}
        error={picker.ownError}
        region={picker.region}
      >
        <div {...dialog.popup} aria-label="Pick" onBlur={picker.popupBlur}>
          {dialog.today === null ? null : (
            <>
              <button type="button" data-date="2026-11-13" tabIndex={-1}>
                <span>13</span>
              </button>
              <button type="button" data-date="2026-11-14" tabIndex={0}>
                14
              </button>
              <button type="button" data-date="2026-11-15" tabIndex={-1} aria-disabled="true">
                15
              </button>
              <button type="button" data-month="2026-09" tabIndex={0}>
                Sep
              </button>
            </>
          )}
        </div>
      </PickerFrame>
      <output>{dialog.today ?? 'none'}</output>
    </>
  );
}

const input = () => screen.getByRole<HTMLInputElement>('textbox');
const button = () => screen.getByRole<HTMLButtonElement>('button', { name: 'Open' });
const popup = () => document.querySelector<HTMLElement>('[role="dialog"]')!;
const cell = (selector: string) => document.querySelector<HTMLElement>(`button[${selector}]`)!;
const shownToday = () => document.querySelector('output')!.textContent;
const isOpen = () => button().getAttribute('aria-expanded') === 'true';
const type = (text: string) => fireEvent.change(input(), { target: { value: text } });
/** True when the key went through: false when it was taken (its default prevented). */
const key = (name: string, init: Partial<KeyboardEventInit> = {}) =>
  fireEvent.keyDown(input(), { key: name, ...init });

describe('usePickerDialog', () => {
  beforeEach(() => {
    // jsdom's document has no focus once the input is blurred, which would read as a window switch.
    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  });
  afterEach(() => {
    vi.restoreAllMocks();
    vi.useRealTimers();
    cleanup();
  });

  it('wires the button and the popup to each other', () => {
    render(<Probe today="2026-11-14" />);
    expect(button()).toHaveAttribute('aria-haspopup', 'dialog');
    expect(button()).toHaveAttribute('aria-expanded', 'false');
    expect(button()).toHaveAttribute('aria-controls', popup().id);
    expect(popup()).toHaveAttribute('popover', 'auto');
    fireEvent.click(button());
    expect(button()).toHaveAttribute('aria-expanded', 'true');
    fireEvent.click(button());
    expect(button()).toHaveAttribute('aria-expanded', 'false');
  });

  it('opens on Alt+ArrowDown only, reading the waiting text first', () => {
    const calls: string[] = [];
    render(
      <Probe
        today="2026-11-14"
        onValueChange={(value) => calls.push(`value ${value}`)}
        onOpenChange={(open) => calls.push(`open ${open}`)}
      />,
    );
    type('7');
    expect(key('ArrowDown', { altKey: true, ctrlKey: true })).toBe(true);
    expect(key('ArrowDown', { altKey: true, metaKey: true })).toBe(true);
    expect(key('ArrowDown')).toBe(true);
    expect(isOpen()).toBe(false);
    expect(calls).toEqual([]);
    expect(key('ArrowDown', { altKey: true })).toBe(false);
    expect(isOpen()).toBe(true);
    // The text was read and committed before the popup opened.
    expect(calls).toEqual(['value 7', 'open true']);
    // Open, it is taken and does nothing more.
    expect(key('ArrowDown', { altKey: true })).toBe(false);
    expect(isOpen()).toBe(true);
    expect(calls).toEqual(['value 7', 'open true']);
    expect(isOpenKey({ key: 'ArrowDown', altKey: true, ctrlKey: false, metaKey: false })).toBe(
      true,
    );
    expect(isOpenKey({ key: 'ArrowUp', altKey: true, ctrlKey: false, metaKey: false })).toBe(false);
  });

  it('opens nothing while canOpen is false', () => {
    const calls: string[] = [];
    const props = {
      today: '2026-11-14',
      onValueChange: (value: string | null) => calls.push(`value ${value}`),
      onOpenChange: (open: boolean) => calls.push(`open ${open}`),
    };
    const { rerender } = render(<Probe {...props} canOpen={false} />);
    type('7');
    fireEvent.click(button());
    expect(key('ArrowDown', { altKey: true })).toBe(false);
    expect(isOpen()).toBe(false);
    // Nor is the text read.
    expect(calls).toEqual([]);
    rerender(<Probe {...props} />);
    fireEvent.click(button());
    expect(isOpen()).toBe(true);
    expect(calls).toEqual(['value 7', 'open true']);
  });

  it('focuses the cell with the tab stop when it shows, and when that cell comes later', () => {
    render(<Probe today="2026-11-14" />);
    fireEvent.click(button());
    expect(cell('data-date="2026-11-14"')).toHaveFocus();
    cleanup();

    // No today and no clock: nothing is drawn, and nothing has the focus.
    const { rerender } = render(<Probe />);
    fireEvent.click(button());
    expect(isOpen()).toBe(true);
    expect(shownToday()).toBe('none');
    expect(document.activeElement).toBe(document.body);
    rerender(<Probe today="2026-11-14" />);
    expect(cell('data-date="2026-11-14"')).toHaveFocus();
    cleanup();

    // The clock is read in the render after the popup shows: the day comes with it.
    render(<Probe read={() => '2026-11-14'} />);
    fireEvent.click(button());
    expect(cell('data-date="2026-11-14"')).toHaveFocus();
  });

  it('reads today from the clock as it opens when none is given, and not before', () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2026, 10, 14, 9));
    const read = vi.fn(todayIso);
    const { rerender } = render(<Probe read={read} />);
    expect(shownToday()).toBe('none');
    expect(read).not.toHaveBeenCalled();
    fireEvent.click(button());
    expect(shownToday()).toBe('2026-11-14');
    expect(read).toHaveBeenCalledTimes(1);
    // Read again when what it is read in changes (the zone of a DateTimePicker), not on every render.
    rerender(<Probe read={read} />);
    expect(read).toHaveBeenCalledTimes(1);
    rerender(<Probe read={read} todayKey="UTC" />);
    expect(read).toHaveBeenCalledTimes(2);
    // A given today wins.
    rerender(<Probe read={read} todayKey="UTC" today="2026-12-25" />);
    expect(shownToday()).toBe('2026-12-25');
  });

  it('focuses a month cell through focusSelector, and runs onShown again until it can', () => {
    const onShown = vi.fn().mockReturnValueOnce(false).mockReturnValue(true);
    const { rerender } = render(
      <Probe
        read={() => '2026-11-14'}
        focusSelector='button[data-month][tabindex="0"]'
        onShown={onShown}
      />,
    );
    fireEvent.click(button());
    expect(cell('data-month="2026-09"')).toHaveFocus();
    expect(onShown).toHaveBeenCalledTimes(2);
    rerender(
      <Probe
        read={() => '2026-11-14'}
        today="2026-12-25"
        focusSelector='button[data-month][tabindex="0"]'
        onShown={onShown}
      />,
    );
    expect(onShown).toHaveBeenCalledTimes(2);
  });

  it('pressedCell reads a day or a month, and nothing from a locked one', () => {
    render(<Probe today="2026-11-14" />);
    expect(pressedCell(cell('data-date="2026-11-13"'), 'date')).toBe('2026-11-13');
    // The press lands on what is inside the cell.
    expect(pressedCell(cell('data-date="2026-11-13"').firstElementChild!, 'date')).toBe(
      '2026-11-13',
    );
    expect(pressedCell(cell('data-date="2026-11-15"'), 'date')).toBeNull();
    expect(pressedCell(popup(), 'date')).toBeNull();
    expect(pressedCell(input(), 'date')).toBeNull();
    expect(pressedCell(cell('data-month="2026-09"'), 'month')).toBe('2026-09');
    expect(pressedCell(cell('data-month="2026-09"'), 'date')).toBeNull();
  });
});
