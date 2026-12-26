import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, fn, userEvent } from 'storybook/test';
import { PlusIcon } from '../../../.storybook/icons';
import { realUserEventFor, settled } from '../../../.storybook/real-input';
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
 * A pressed button shrinks, and a press on its very edge is still a click: the box under the pointer
 * stays the size of the button at rest, and gives the scroll box around the button nothing to scroll
 * while it is held. The button fills that box, so anything larger would show.
 */
export const PressedAtTheEdge: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div data-flg-motion="lively" style={{ display: 'grid', gap: 16, justifyItems: 'start' }}>
      <div data-testid="box" style={{ width: 344, overflow: 'auto' }}>
        <Button {...args} style={{ width: 344 }}>
          Save changes
        </Button>
      </div>
      <Button>
        {/* A handler on what is inside the button, which the box under the pointer must not cover. */}
        {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions */}
        <span onClick={inner} style={{ padding: '8px 24px' }}>
          Inner
        </span>
      </Button>
      <Button disabled>Disabled</Button>
      <Button loading>Saving</Button>
      <Button asChild>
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
    let clicks = 0;
    for (const position of edges) {
      // The press before has sprung back a little past the size of the button. WebKit goes on
      // counting that as something to scroll until the box is laid out again.
      await settled(button);
      box.style.width = '345px';
      void box.scrollWidth;
      box.style.width = '344px';
      const seen = await everyFrame(
        () => ({
          held: button.matches(':active'),
          scale: parseFloat(getComputedStyle(button).scale),
          room: room(),
        }),
        () => real.click(button, { position, delay: 350 }),
      );
      // Let go, the button springs back a little past its size, which this does not look at.
      const held = seen.filter((frame) => frame.held);
      clicks += 1;
      await expect(args.onClick).toHaveBeenCalledTimes(clicks);
      await expect(held.some((frame) => frame.scale < 1)).toBe(true);
      await expect([...new Set(held.map((frame) => frame.room))]).toEqual([atRest]);
    }

    // What is inside the button stays the target of the pointer, so its own click handler is called.
    await real.click(canvas.getByText('Inner'), { delay: 350 });
    await expect(inner).toHaveBeenCalledOnce();

    // Disabled, loading and `<input>` buttons do not shrink. Playwright waits for a disabled button
    // to become enabled unless the press is forced.
    for (const name of ['Disabled', 'Saving', 'Input']) {
      const still = canvas.getByRole('button', { name });
      const seen = await everyFrame(
        () => getComputedStyle(still).scale,
        () => real.click(still, { force: true, delay: 350 }),
      );
      await expect([...new Set(seen)]).toEqual(['none']);
    }
  },
};
