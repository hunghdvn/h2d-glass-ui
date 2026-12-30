import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';
import { PlusIcon } from '../../../.storybook/icons';
import { realUserEventFor, settled, type RealUserEvent } from '../../../.storybook/real-input';
import { Button } from './Button';

const row = { display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' } as const;

const meta = {
  title: 'Components/Button',
  component: Button,
  args: { children: 'Save changes', onClick: fn() },
} satisfies Meta<typeof Button>;

export default meta;
type Story = StoryObj<typeof meta>;

export const Default: Story = {
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole('button', { name: 'Save changes' });
    await userEvent.tab();
    await expect(button).toHaveFocus();
    await expect(button.matches(':focus-visible')).toBe(true);
    await userEvent.keyboard('{Enter}');
    await expect(args.onClick).toHaveBeenCalledOnce();
  },
};

export const Variants: Story = {
  render: (args) => (
    <div style={row}>
      <Button {...args} variant="primary">
        Primary
      </Button>
      <Button {...args} variant="secondary">
        Secondary
      </Button>
      <Button {...args} variant="ghost">
        Ghost
      </Button>
      <Button {...args} variant="danger">
        Delete
      </Button>
    </div>
  ),
};

export const Sizes: Story = {
  render: (args) => (
    <div style={row}>
      <Button {...args} size="sm">
        Small
      </Button>
      <Button {...args} size="md">
        Medium
      </Button>
      <Button {...args} size="lg">
        Large
      </Button>
    </div>
  ),
};

export const Loading: Story = {
  args: { loading: true, children: 'Saving' },
  play: async ({ canvas, args }) => {
    const button = canvas.getByRole('button', { name: 'Saving' });
    await userEvent.click(button);
    await expect(args.onClick).not.toHaveBeenCalled();
    await expect(button).toHaveAttribute('aria-busy', 'true');
  },
};

export const Disabled: Story = {
  args: { disabled: true },
};

export const AsLink: Story = {
  args: { asChild: true, variant: 'secondary', children: <a href="#docs">Read the docs</a> },
};

export const WithIcon: Story = {
  args: {
    variant: 'secondary',
    children: (
      <>
        <PlusIcon />
        New project
      </>
    ),
  },
};

const inner = fn();

/** What `read` says in every frame for as long as `act` runs. */
async function everyFrame<Value>(read: () => Value, act: () => Promise<void>): Promise<Value[]> {
  const seen: Value[] = [];
  let running = true;
  const look = () => {
    if (!running) return;
    seen.push(read());
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  try {
    await act();
  } finally {
    running = false;
  }
  return seen;
}

/**
 * Gives a function that presses a button, and returns what `read` says in every frame from before the
 * press until the button is at rest again, with the number of presses it took.
 *
 * A browser can be busy drawing one frame for longer than the button is held, as the WebKit of the CI
 * image, which draws in software, sometimes is. The press is a click all the same, but no frame has
 * what `shows` looks for. The button is then pressed once more and held for longer, and so is every
 * button after it: one press more in a whole story, so a page that stays slow does not use up the
 * time of the story by pressing again and again.
 */
function pressWatcher(real: RealUserEvent) {
  const longer = 1500;
  let delay = 350;
  return async function watchPress<Value>(
    button: HTMLElement,
    options: { position?: { x: number; y: number }; force?: boolean },
    read: () => Value,
    shows: (frame: Value) => boolean,
  ): Promise<{ seen: Value[]; presses: number }> {
    const press = () =>
      everyFrame(read, async () => {
        await real.click(button, { ...options, delay });
        await settled(button);
      });
    const seen = await press();
    if (delay === longer || seen.some(shows)) return { seen, presses: 1 };
    delay = longer;
    return { seen: [...seen, ...(await press())], presses: 2 };
  };
}

/**
 * The transitions of a button without that of `filter`, its brightness under the pointer. The WebKit of
 * the CI image can crash while it fades a filter: a null pointer in its ThreadedCompositor, a thread
 * that only the Linux ports of WebKit have. It took down two CI runs in the story below, which goes from
 * button to button with a real mouse. `box-shadow` takes the place of `filter` in the list, so that
 * `scale` keeps the curve in the fourth.
 */
const noFilterFade = { transitionProperty: 'background-color, box-shadow, box-shadow, scale' };

/**
 * A pressed button shrinks, and a press on its very edge is still a click: the box under the pointer
 * covers the button at rest, and neither that box nor the button coming back gives the scroll box
 * around it anything to scroll. The button fills that box, so anything larger would show.
 */
export const PressedAtTheEdge: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div data-flg-motion="lively" style={{ display: 'grid', gap: 16, justifyItems: 'start' }}>
      <div data-testid="box" style={{ width: 344, overflow: 'auto' }}>
        <Button {...args} style={{ ...noFilterFade, width: 344 }}>
          Save changes
        </Button>
      </div>
      <Button style={noFilterFade}>
        {/* A handler on what is inside the button, which the box under the pointer must not cover. */}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <span onClick={inner} style={{ padding: '8px 24px' }}>
          Inner
        </span>
      </Button>
      <Button disabled style={noFilterFade}>
        Disabled
      </Button>
      <Button loading style={noFilterFade}>
        Saving
      </Button>
      <Button asChild style={noFilterFade}>
        <input type="button" value="Input" />
      </Button>
    </div>
  ),
  play: async ({ canvas, args }) => {
    const real = await realUserEventFor('pressing a button at its edges');
    if (!real) return;
    inner.mockClear();
    const box = canvas.getByTestId('box');
    const button = canvas.getByRole('button', { name: 'Save changes' });
    const { width, height } = button.getBoundingClientRect();
    const room = () =>
      [box.clientWidth, box.clientHeight, box.scrollWidth, box.scrollHeight].join(' ');
    const atRest = room();

    // The left, right, top and bottom edges, as points of the button. Playwright counts a position
    // from the padding box, which starts inside the 1px border.
    const edges = [
      { x: 1, y: height / 2 },
      { x: width - 1, y: height / 2 },
      { x: width / 2, y: 0.6 },
      { x: width / 2, y: height - 0.6 },
    ].map(({ x, y }) => ({ x: x - button.clientLeft, y: y - button.clientTop }));
    const watchPress = pressWatcher(real);
    let clicks = 0;
    for (const position of edges) {
      const smaller = (frame: { scale: number }) => frame.scale < 1;
      const { seen, presses } = await watchPress(
        button,
        { position },
        () => ({ scale: parseFloat(getComputedStyle(button).scale), room: room() }),
        smaller,
      );
      clicks += presses;
      await expect(args.onClick).toHaveBeenCalledTimes(clicks);
      await expect(seen.some(smaller)).toBe(true);
      await expect([...new Set(seen.map((frame) => frame.room))]).toEqual([atRest]);
    }

    // What is inside the button stays the target of the pointer, so its own click handler is called.
    await real.click(canvas.getByText('Inner'), { delay: 350 });
    await expect(inner).toHaveBeenCalledOnce();

    // Disabled, loading and `<input>` buttons do not shrink. Playwright waits for a disabled button
    // to become enabled unless the press is forced.
    for (const name of ['Disabled', 'Saving', 'Input']) {
      const still = canvas.getByRole('button', { name });
      const { seen } = await watchPress(
        still,
        { force: true },
        () => ({ scale: getComputedStyle(still).scale, pressed: still.matches(':active') }),
        (frame) => frame.pressed,
      );
      await expect([...new Set(seen.map((frame) => frame.scale))]).toEqual(['none']);
      // The press does reach the `<input>`: it is left as it is by its rule, not by being missed.
      if (name === 'Input') await expect(seen.some((frame) => frame.pressed)).toBe(true);
    }
  },
};
