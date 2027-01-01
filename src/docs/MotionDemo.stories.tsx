import type { Meta, StoryObj } from '@storybook/react-vite';
import { StrictMode, useState } from 'react';
import { flushSync } from 'react-dom';
import { expect, userEvent, within } from 'storybook/test';
import { restoreEmulatedMedia } from '../../.storybook/emulated-media';
import { eventually, LEVELS, slidesIn } from '../../.storybook/motion';
import { finish, slowly } from '../../.storybook/motion-lists';
import { Button } from '../components/button/Button';
import { MotionDemo } from './MotionDemo';

// The demo of the docs page Motion (Motion.mdx).
// `no-visual`: it is there to be seen moving, and its parts have looks of their own.
const meta = {
  title: 'Foundation/Motion demo',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const PANELS = { soft: 'Soft', lively: 'Lively' } as const;
const panelsIn = (page: HTMLElement) =>
  LEVELS.map((level) => within(page).getByRole('region', { name: PANELS[level] }));
const rowsIn = (panel: HTMLElement) => within(panel).queryAllByRole('listitem');
const textsIn = (panel: HTMLElement) => rowsIn(panel).map((row) => row.textContent);
/** The number of the Stat as it is heard, which is the new one from the start. */
const numberIn = (panel: HTMLElement) => {
  const value = panel.querySelector('.flg-stat-value')!;
  return (value.querySelector('.flg-visually-hidden') ?? value).textContent;
};
const chosenIn = (panel: HTMLElement) =>
  within(panel).getByRole<HTMLInputElement>('radio', { checked: true }).value;

/** What the docs page shows. Without a play function, which would leave it with empty lists. */
export const BothLevels: Story = {
  tags: ['no-visual'],
  render: () => <MotionDemo />,
};

/**
 * One set of buttons changes both panels, and each panel moves at its own level: the rows that stay
 * are the same elements, so they slide. A period that is chosen in one panel, and an item of its
 * menu, change both as well.
 */
export const ButtonsChangeBoth: Story = {
  tags: ['no-visual'],
  render: () => <MotionDemo />,
  play: async ({ canvas, canvasElement }) => {
    const panels = panelsIn(canvasElement);
    await expect(panels.map((panel) => panel.dataset.flgMotion)).toEqual(LEVELS);
    for (const panel of panels) {
      for (const [name, value] of Object.entries(slowly)) panel.style.setProperty(name, `${value}`);
      panel.style.setProperty('--flg-duration-count', '10s');
    }
    /** What both panels say. They never differ. */
    const read = async <T,>(from: (panel: HTMLElement) => T) => {
      const [soft, lively] = panels.map(from);
      await expect(lively).toEqual(soft);
      return soft!;
    };
    /** Presses something, and waits until both panels have begun to move and have come to rest. */
    const press = async (control: HTMLElement) => {
      await userEvent.click(control);
      for (const panel of panels) {
        await eventually(() => expect(slidesIn(panel), 'something moves').not.toHaveLength(0));
        await finish(panel);
      }
    };
    const button = (name: string) => canvas.getByRole('button', { name });

    const first = await read(textsIn);
    const before = panels.map(rowsIn);
    await press(button('Add a deal'));
    await expect(await read(textsIn)).toEqual([expect.any(String), ...first]);
    for (const [at, panel] of panels.entries()) {
      await expect(rowsIn(panel).slice(1)).toEqual(before[at]);
    }

    const inOrder = await read(textsIn);
    await press(button('Shuffle'));
    const shuffled = await read(textsIn);
    await expect(shuffled).not.toEqual(inOrder);
    await expect([...shuffled].sort()).toEqual([...inOrder].sort());

    await press(button('Remove a deal'));
    const left = await read(textsIn);
    await expect(left).toHaveLength(shuffled.length - 1);

    // The list has room for so many, and then the last one goes as one comes.
    for (let count = 0; count < 4; count += 1) await press(button('Add a deal'));
    await expect(await read(textsIn)).toHaveLength(5);

    const [number, chosen] = [await read(numberIn), await read(chosenIn)];
    await press(button('Next period'));
    await eventually(() => expect(numberIn(panels[0]!)).not.toBe(number));
    await expect(await read(chosenIn)).not.toBe(chosen);
    await read(numberIn);
    // Back to the first one, in the panel on the right.
    await press(within(panels[1]!).getByRole('radio', { name: 'Week' }));
    await expect(await read(chosenIn)).toBe(chosen);
    await expect(await read(numberIn)).toBe(number);

    for (const panel of panels) {
      const size = (await read(textsIn)).length;
      const trigger = within(panel).getByRole('button', { name: /^Actions/ });
      await userEvent.click(trigger);
      const menu = await within(panel).findByRole('menu');
      await press(within(menu).getByRole('menuitem', { name: 'Remove a deal' }));
      await expect(await read(textsIn)).toHaveLength(size - 1);
      await expect(trigger).toHaveFocus();
    }

    // With nothing left to remove, nothing happens.
    while (rowsIn(panels[0]!).length) await press(button('Remove a deal'));
    await userEvent.click(button('Remove a deal'));
    await expect(await read(textsIn)).toEqual([]);
  },
};

/** The demo on a page that is left with the button. Strict, so React mounts it twice. */
function Page() {
  const [isOpen, setIsOpen] = useState(true);
  return (
    <div data-testid="page" style={{ display: 'grid', gap: 16, justifyItems: 'start' }}>
      <Button size="sm" variant="secondary" onClick={() => setIsOpen((now) => !now)}>
        {isOpen ? 'Leave the page' : 'Come back'}
      </Button>
      {isOpen ? (
        <StrictMode>
          <MotionDemo />
        </StrictMode>
      ) : null}
    </div>
  );
}

const ALWAYS = 'data-flg-motion-always';

/**
 * With `prefers-reduced-motion: reduce` the demo says why nothing moves, and has a switch that runs
 * the motion all the same, by `data-flg-motion-always` on `<html>`. Turned off, or when the page is
 * left while it is on, it puts back what was there; what the toolbar has written since then stays.
 */
export const SwitchRunsTheMotion: Story = {
  tags: ['no-visual'],
  render: () => <Page />,
  play: async ({ canvas }) => {
    const { cdp, server } = await import('vitest/browser');
    const canReduce = server.browser === 'chromium';
    if (!canReduce) {
      console.info(
        'SwitchRunsTheMotion: reduced motion can only be emulated in Chromium. The switch is not seen here, and is pressed by a script.',
      );
    }
    const html = document.documentElement;
    const always = () => html.getAttribute(ALWAYS);
    const write = (value: string | null) =>
      value === null ? html.removeAttribute(ALWAYS) : html.setAttribute(ALWAYS, value);
    const control = () =>
      canvas.queryByRole<HTMLInputElement>('switch', {
        name: 'Run the motion on this page',
        hidden: !canReduce,
      });
    const turn = async (isOn: boolean) => {
      control()!.click();
      await eventually(() => expect(control()!.checked).toBe(isOn));
    };
    const leave = () => canvas.getByRole('button', { name: 'Leave the page' }).click();
    const comeBack = () => canvas.getByRole('button', { name: 'Come back' }).click();
    /** Whether a new row moves. */
    const moves = async () => {
      flushSync(() => canvas.getByRole('button', { name: 'Add a deal' }).click());
      // The rows set off in a microtask.
      await Promise.resolve();
      const page = canvas.getByTestId('page');
      const count = slidesIn(page).length;
      await finish(page);
      return count > 0;
    };

    // The toolbar, or another story, may have put the attribute there.
    const found = always();
    const session = canReduce ? cdp() : null;
    await session?.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      write(null);
      if (canReduce) {
        await eventually(() =>
          expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true),
        );
        await expect(canvas.getByText(/Your device asks for less motion/)).toBeVisible();
        await expect(await moves()).toBe(false);
      }

      for (const before of [null, 'false']) {
        write(before);
        await eventually(() => expect(control()).not.toBeNull());
        await expect(control()).not.toBeChecked();

        await turn(true);
        await expect(always()).not.toBe(before);
        await expect(await moves()).toBe(true);
        await turn(false);
        await expect(always(), 'turned off').toBe(before);

        await turn(true);
        leave();
        await eventually(() => expect(control()).toBeNull());
        await expect(always(), 'the page is left').toBe(before);
        comeBack();
        await eventually(() => expect(control()).not.toBeNull());
        await expect(control()).not.toBeChecked();
      }
      if (canReduce) await expect(await moves()).toBe(false);

      // The toolbar runs the motion of every page, and there is nothing to say or to turn on.
      await turn(true);
      write('');
      await eventually(() => expect(control()).toBeNull());
      await expect(await moves()).toBe(true);
      leave();
      await eventually(() =>
        expect(canvas.queryByRole('button', { name: 'Come back' })).toBeVisible(),
      );
      await expect(always(), 'what the toolbar wrote').toBe('');
      comeBack();
      write(null);
      await eventually(() => expect(control()).not.toBeNull());
      await expect(control()).not.toBeChecked();
    } finally {
      write(found);
      if (session) await restoreEmulatedMedia(session);
    }
  },
};

/** On a device that does not ask for less motion there is nothing to explain. */
export const NothingToExplain: Story = {
  tags: ['no-visual'],
  render: () => <MotionDemo />,
  play: async ({ canvas }) => {
    await expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(false);
    await expect(canvas.queryByRole('switch')).toBeNull();
    await expect(canvas.getByText(/Your device asks for less motion/)).not.toBeVisible();
  },
};
