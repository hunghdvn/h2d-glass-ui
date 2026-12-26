import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { expect, fn, userEvent } from 'storybook/test';
import { Field } from '../field/Field';
import { Checkbox } from './Checkbox';
import type { CheckboxProps } from './Checkbox';

const row = { display: 'flex', flexWrap: 'wrap', gap: 14, alignItems: 'center' } as const;
const column = { display: 'grid', gap: 8 } as const;

const meta = {
  title: 'Components/Checkbox',
  component: Checkbox,
  args: { children: 'Email me product updates', onCheckedChange: fn() },
} satisfies Meta<typeof Checkbox>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const checkbox = canvas.getByRole('checkbox', { name: 'Email me product updates' });
    // The invisible native input, not its visual, must be what a click or a hit test reaches.
    const box = checkbox.getBoundingClientRect();
    await expect(document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)).toBe(
      checkbox,
    );
    await userEvent.tab();
    await expect(checkbox).toHaveFocus();
    await expect(checkbox.matches(':focus-visible')).toBe(true);
    await userEvent.keyboard(' ');
    await expect(checkbox).toBeChecked();
    await expect(args.onCheckedChange).toHaveBeenCalledWith(true);
  },
};

export const States: Story = {
  render: () => (
    <div style={row}>
      <Checkbox>Email</Checkbox>
      <Checkbox defaultChecked>SMS</Checkbox>
      <Checkbox indeterminate>All</Checkbox>
      <Checkbox aria-invalid>Required</Checkbox>
      <Checkbox defaultChecked disabled>
        Disabled
      </Checkbox>
    </div>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByRole('checkbox', { name: 'All' })).toBePartiallyChecked();
  },
};

function SelectAll() {
  const [selected, setSelected] = useState(['email']);
  const options = ['email', 'sms', 'push'];
  const toggle = (option: string, checked: boolean) =>
    setSelected((current) =>
      checked ? [...current, option] : current.filter((item) => item !== option),
    );
  return (
    <div style={column}>
      <Checkbox
        checked={selected.length === options.length}
        indeterminate={selected.length > 0 && selected.length < options.length}
        onCheckedChange={(checked) => setSelected(checked ? options : [])}
      >
        All channels
      </Checkbox>
      {options.map((option) => (
        <Checkbox
          key={option}
          checked={selected.includes(option)}
          onCheckedChange={(checked) => toggle(option, checked)}
          style={{ marginLeft: 24 }}
        >
          {option.toUpperCase()}
        </Checkbox>
      ))}
    </div>
  );
}

export const Indeterminate: Story = {
  render: () => <SelectAll />,
  play: async ({ canvas }) => {
    const all = canvas.getByRole('checkbox', { name: 'All channels' });
    await expect(all).toBePartiallyChecked();
    await userEvent.click(all);
    await expect(all).toBeChecked();
    await expect(canvas.getByRole('checkbox', { name: 'PUSH' })).toBeChecked();
  },
};

function Pops() {
  const [news, setNews] = useState(false);
  return (
    <div style={{ ...column, '--flg-duration-normal': '10s' } as CSSProperties}>
      <Checkbox defaultChecked>Kept</Checkbox>
      <Checkbox indeterminate>All</Checkbox>
      <Checkbox>Email</Checkbox>
      <Checkbox checked={news} onCheckedChange={setNews}>
        News
      </Checkbox>
      <button type="button" onClick={() => setNews(true)}>
        Subscribe
      </button>
    </div>
  );
}

/**
 * A check of the user's own swells the box once. Nothing moves when the page shows, when a box is
 * cleared, or when the app checks it.
 */
export const ChecksWithAPop: Story = {
  tags: ['no-visual'],
  render: () => <Pops />,
  play: async ({ canvas }) => {
    const input = (name: string) => canvas.getByRole('checkbox', { name });
    const box = (name: string) => input(name).nextElementSibling as HTMLElement;
    const mark = (name: string, part: 'check' | 'dash') =>
      getComputedStyle(box(name).querySelector(`.flg-checkbox-${part}`)!);
    await expect(box('Kept').getAnimations({ subtree: true })).toHaveLength(0);
    await expect(mark('Kept', 'check').strokeDashoffset).toBe('0px');
    await expect(mark('All', 'dash').scale).toBe('none');
    await expect(mark('All', 'check').strokeDashoffset).toBe('13px');
    await expect(mark('Email', 'check').strokeDashoffset).toBe('13px');
    await expect(mark('Email', 'dash').scale).toBe('0 1');

    await userEvent.click(input('Email'));
    const [swell, ...others] = box('Email')
      .getAnimations()
      .filter((animation) => !(animation instanceof CSSTransition));
    await expect(others).toHaveLength(0);
    swell!.pause();
    swell!.effect!.updateTiming({ easing: 'linear' });
    swell!.currentTime = 5000;
    // Half way, at the top of the swell: 1 + 5 × (1 − 0.965).
    await expect(Number(getComputedStyle(box('Email')).scale)).toBeCloseTo(1.175, 2);
    swell!.cancel();

    // The check that goes is drawn where it was.
    const check = box('Email').querySelector('.flg-checkbox-check')!;
    const { x, y } = check.getBoundingClientRect();
    await userEvent.click(input('Email'));
    await expect(input('Email')).not.toBeChecked();
    await expect(check.getBoundingClientRect().x).toBeCloseTo(x, 1);
    await expect(check.getBoundingClientRect().y).toBeCloseTo(y, 1);
    await expect(box('Email').getAnimations()).toHaveLength(0);

    await userEvent.click(canvas.getByRole('button', { name: 'Subscribe' }));
    await expect(input('News')).toBeChecked();
    await expect(box('News').getAnimations()).toHaveLength(0);
  },
};

const line = (name: string, props: CheckboxProps) => (
  <p style={{ margin: 0 }}>
    Text <span data-baseline="" style={{ display: 'inline-block', height: 0 }} />
    <Checkbox {...props}>{name}</Checkbox> after
  </p>
);

/**
 * In a line of text an empty box stands on the baseline, and a box with a mark has its mark there:
 * the mark that is not shown must not give an empty box a baseline of its own. A mark is hidden with
 * whatever hides the Checkbox.
 */
export const InALineOfText: Story = {
  tags: ['no-visual'],
  render: () => (
    <div>
      {line('Unchecked', {})}
      {line('Checked', { defaultChecked: true })}
      {line('Some', { indeterminate: true })}
      <div data-testid="hidden" style={{ visibility: 'hidden' }}>
        <Checkbox defaultChecked>Hidden</Checkbox>
        <Checkbox indeterminate>Hidden too</Checkbox>
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    const boxOf = (name: string) =>
      canvas.getByRole('checkbox', { name }).nextElementSibling as HTMLElement;
    const bottom = (element: Element) => element.getBoundingClientRect().bottom;
    // How far the bottom edge of the box is under the baseline of the text beside it.
    const under = (name: string) => {
      const box = boxOf(name);
      return bottom(box) - bottom(box.closest('p')!.querySelector('[data-baseline]')!);
    };
    // How far the bottom edge of the mark is above that of its box.
    const above = (name: string, part: 'check' | 'dash') =>
      bottom(boxOf(name)) - bottom(boxOf(name).querySelector(`.flg-checkbox-${part}`)!);
    await expect(under('Unchecked')).toBeCloseTo(0, 0);
    await expect(under('Checked')).toBeCloseTo(above('Checked', 'check'), 0);
    await expect(under('Some')).toBeCloseTo(above('Some', 'dash'), 0);

    const marks = canvas.getByTestId('hidden').querySelectorAll('svg');
    await expect(marks).toHaveLength(4);
    for (const mark of marks) await expect(getComputedStyle(mark).visibility).toBe('hidden');
  },
};

export const InAField: Story = {
  render: () => (
    <Field error="Accept the terms to continue.">
      <Checkbox required>I accept the terms of service</Checkbox>
    </Field>
  ),
  play: async ({ canvas }) => {
    const checkbox = canvas.getByRole('checkbox', { name: 'I accept the terms of service' });
    await expect(checkbox).toHaveAttribute('aria-invalid', 'true');
    await expect(checkbox).toHaveAccessibleDescription('Accept the terms to continue.');
  },
};
