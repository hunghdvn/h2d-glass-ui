import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { restoreEmulatedMedia } from '../../.storybook/emulated-media';
import { pointerAway, realFinger, realUserEventFor, settled } from '../../.storybook/real-input';
import { afterLayout, withViewport } from '../../.storybook/viewport';
import { Button } from '../components/button/Button';
import { Combobox, ComboboxItem } from '../components/combobox/Combobox';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/dialog/Dialog';
import { Drawer, DrawerContent, DrawerTitle, DrawerTrigger } from '../components/drawer/Drawer';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../components/dropdown-menu/DropdownMenu';
import {
  MenuItem,
  MenuLabel,
  MenuSeparator,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from '../components/menu/Menu';
import { Popover, PopoverContent, PopoverTrigger } from '../components/popover/Popover';
import { Progress } from '../components/progress/Progress';
import { Select, SelectItem } from '../components/select/Select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/tabs/Tabs';
import { TimePicker } from '../components/time-picker/TimePicker';
import { toast } from '../components/toast/toast';
import { Toaster } from '../components/toast/Toaster';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/tooltip/Tooltip';

// What the two attributes of motion do to the tokens (spec phase 10 §3.2). `no-visual`: nothing here
// is a look, the stories read the values that the components and their scripts read.
const meta = {
  title: 'Foundation/Motion',
  tags: ['no-visual'],
  beforeEach: pointerAway,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const token = (element: Element, name: string) =>
  getComputedStyle(element).getPropertyValue(`--flg-${name}`).trim();

/** No attribute is `soft`; an attribute decides for its element and all inside it, the nearest first. */
export const Levels: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      <div data-testid="none">No attribute</div>
      <div data-testid="lively" data-flg-motion="lively">
        Lively
        <div data-testid="soft-in-lively" data-flg-motion="soft">
          Soft inside lively
        </div>
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    for (const [id, duration, scale] of [
      ['none', '300ms', '0.965'],
      ['lively', '520ms', '0.92'],
      ['soft-in-lively', '300ms', '0.965'],
    ] as const) {
      const frame = canvas.getByTestId(id);
      await expect(token(frame, 'duration-normal')).toBe(duration);
      await expect(token(frame, 'press-scale')).toBe(scale);
    }
  },
};

/**
 * `prefers-reduced-motion: reduce` stops every level and the sliding of an indeterminate Progress;
 * `data-flg-motion-always` on `<html>` brings both back.
 */
export const AlwaysOn: Story = {
  render: () => (
    <div style={{ width: 240 }}>
      <div data-testid="soft">
        <Progress aria-label="Upload" />
      </div>
      <div data-testid="lively" data-flg-motion="lively">
        Lively
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    const { cdp, server } = await import('vitest/browser');
    if (server.browser !== 'chromium') {
      console.info('AlwaysOn: reduced motion can only be emulated in Chromium.');
      return;
    }
    const soft = canvas.getByTestId('soft');
    const lively = canvas.getByTestId('lively');
    const fill = soft.querySelector('.flg-progress-fill')!;
    const page = document.documentElement;
    // The toolbar, or another story, may have put the attributes there: the checks start without them
    // and leave <html> as it was.
    const found = ['data-flg-motion', 'data-flg-motion-always'].map(
      (name) => [name, page.getAttribute(name)] as const,
    );
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      for (const [name] of found) page.removeAttribute(name);
      await waitFor(() =>
        expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true),
      );
      await expect(token(soft, 'duration-normal')).toBe('0ms');
      await expect(token(lively, 'duration-normal')).toBe('0ms');
      await expect(fill.getAnimations()).toHaveLength(0);

      page.setAttribute('data-flg-motion-always', '');
      await expect(token(soft, 'duration-normal')).toBe('300ms');
      await expect(token(lively, 'duration-normal')).toBe('520ms');
      await expect(fill.getAnimations()).toHaveLength(1);
    } finally {
      for (const [name, value] of found) {
        if (value === null) page.removeAttribute(name);
        else page.setAttribute(name, value);
      }
      await restoreEmulatedMedia(session);
    }
  },
};

// Long enough that an animation cannot end before the story has paused it.
const slow = { '--flg-duration-normal': '10s' } as CSSProperties;

/** Stops the enter animation of a panel that has just been placed, at `time` ms. */
const freeze = async (panel: Element, time: number) => {
  await waitFor(() => expect(panel).toHaveAttribute('data-side'));
  const animations = panel.getAnimations();
  // The fade has a curve of its own.
  await expect(animations).toHaveLength(2);
  for (const animation of animations) {
    animation.pause();
    animation.currentTime = time;
  }
  return animations;
};

/** The point of the panel it scales about, in halves of its size: `0 0.5` is the left, middle. */
const originOf = (panel: HTMLElement) => {
  const [x, y] = getComputedStyle(panel).transformOrigin.split(' ').map(parseFloat);
  const half = (at: number, size: number) => Math.round((at / size) * 2) / 2;
  return `${half(x!, panel.offsetWidth)} ${half(y!, panel.offsetHeight)}`;
};

// One menu for each side a panel can land on. The last has no room below its trigger, so Floating
// UI flips it: its animation must follow to the side it really landed on.
const menus = [
  { name: 'Below', side: 'bottom', at: { top: 8, left: 8 } },
  { name: 'To the right', side: 'right', at: { top: 180, left: 8 } },
  { name: 'To the left', side: 'left', at: { top: 180, right: 8 } },
  { name: 'Flipped', side: 'bottom', at: { bottom: 8, left: 8 } },
] as const;

/**
 * Menus, popovers and pickers come from the side of their trigger (spec phase 10 §3.3): they fade,
 * slide half a `motion-shift` and grow from `motion-scale`, about the corner that faces the
 * trigger. At rest nothing of it is left on the panel.
 */
export const OpensFromItsTrigger: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div data-testid="frame" style={slow}>
      {menus.map(({ name, side, at }) => (
        <div key={name} style={{ position: 'fixed', ...at }}>
          <DropdownMenu>
            <DropdownMenuTrigger variant="secondary">{name}</DropdownMenuTrigger>
            <DropdownMenuContent side={side}>
              <MenuItem>Rename</MenuItem>
              <MenuItem>Duplicate</MenuItem>
              <MenuItem>Archive</MenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    for (const level of ['soft', 'lively'] as const) {
      frame.setAttribute('data-flg-motion', level);
      const lively = level === 'lively';
      const shift = lively ? 15 : 7;
      for (const [name, side, translate, origin] of [
        ['Below', 'bottom', `0px -${shift}px`, '0 0'],
        ['To the right', 'right', `-${shift}px`, '0 0'],
        ['To the left', 'left', `${shift}px`, '1 0'],
        ['Flipped', 'top', `0px ${shift}px`, '0 1'],
      ] as const) {
        const trigger = canvas.getByRole('button', { name });
        await userEvent.click(trigger);
        const menu = canvas.getByRole('menu', { name });
        const animations = await freeze(menu, 0);
        await expect(menu).toHaveAttribute('data-side', side);
        await expect(menu).toHaveAttribute('data-align', 'start');
        const style = getComputedStyle(menu);
        await expect(style.translate).toBe(translate);
        await expect(style.scale).toBe(lively ? '0.8' : '0.92');
        await expect(style.opacity).toBe('0');
        await expect(originOf(menu)).toBe(origin);

        if (lively) {
          // Part of the way, the spring has passed the panel's own size. The fade rides it too, so
          // the panel is opaque by then.
          for (const animation of animations) animation.currentTime = 4000;
          await expect(style.opacity).toBe('1');
          await expect(Number(style.scale)).toBeGreaterThan(1);
        }

        // The end is the panel's own style: no keyframe stays on it.
        for (const animation of animations) animation.finish();
        await waitFor(() => expect(menu.getAnimations()).toHaveLength(0));
        await expect(style.translate).toBe('none');
        await expect(style.scale).toBe('none');
        await expect(style.opacity).toBe('1');

        await userEvent.click(trigger);
        await waitFor(() => expect(menu.matches(':popover-open')).toBe(false));
      }
    }
  },
};

/**
 * A submenu is inside its menu in the DOM, and takes nothing from it: this one slides from the left
 * only, though the menu around it slid from above. A menu lined up with the end of its trigger
 * scales about its right corner.
 */
export const EveryPanelForItself: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div style={slow}>
      <div style={{ position: 'fixed', top: 8, left: 8 }}>
        <DropdownMenu>
          <DropdownMenuTrigger variant="secondary">Project</DropdownMenuTrigger>
          <DropdownMenuContent>
            <MenuSub>
              <MenuSubTrigger>Move to</MenuSubTrigger>
              <MenuSubContent>
                <MenuItem>Design</MenuItem>
              </MenuSubContent>
            </MenuSub>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
      <div style={{ position: 'fixed', top: 180, right: 8 }}>
        <DropdownMenu>
          <DropdownMenuTrigger variant="secondary">Lined up with the end</DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <MenuItem>Rename</MenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Project' }));
    const menu = canvas.getByRole('menu', { name: 'Project' });
    // At rest, so that the submenu is placed against an item that does not move.
    for (const animation of await freeze(menu, 0)) animation.finish();
    await userEvent.click(canvas.getByRole('menuitem', { name: 'Move to' }));
    const inner = canvas.getByRole('menu', { name: 'Move to' });
    await freeze(inner, 0);
    await expect(inner).toHaveAttribute('data-side', 'right');
    await expect(getComputedStyle(inner).translate).toBe('-7px');
    await expect(originOf(inner)).toBe('0 0');

    await userEvent.click(canvas.getByRole('button', { name: 'Lined up with the end' }));
    const end = canvas.getByRole('menu', { name: 'Lined up with the end' });
    await freeze(end, 0);
    await expect(end).toHaveAttribute('data-side', 'bottom');
    await expect(end).toHaveAttribute('data-align', 'end');
    await expect(getComputedStyle(end).translate).toBe('0px -7px');
    await expect(originOf(end)).toBe('1 0');
  },
};

/**
 * A tooltip only fades and moves 4px, at every level: it does not grow. It sets all of this on
 * itself, so one inside a popover takes nothing from the popover around it.
 */
export const TooltipOnlyFades: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div data-flg-motion="lively" style={{ ...slow, placeSelf: 'center' }}>
      <Popover>
        <PopoverTrigger variant="secondary">Share</PopoverTrigger>
        <PopoverContent aria-label="Share">
          <Tooltip delay={0}>
            <TooltipTrigger>
              <Button variant="ghost">Copy link</Button>
            </TooltipTrigger>
            <TooltipContent>Copies the address of this page</TooltipContent>
          </Tooltip>
        </PopoverContent>
      </Popover>
    </div>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Share' }));
    const popover = canvas.getByRole('dialog', { name: 'Share' });
    for (const animation of await freeze(popover, 0)) animation.finish();

    await userEvent.hover(canvas.getByRole('button', { name: 'Copy link' }));
    const tip = canvas.getByRole('tooltip', { hidden: true });
    await waitFor(() => expect(tip.matches(':popover-open')).toBe(true));
    const animations = await freeze(tip, 0);
    // The slide and the fade are without the bounce that the panels have.
    const [opening] = animations;
    await expect((opening!.effect as KeyframeEffect).getKeyframes()[0]!.easing).toMatch(
      /^cubic-bezier/,
    );
    await expect(tip).toHaveAttribute('data-side', 'top');
    await expect(tip).toHaveAttribute('data-align', 'center');
    const style = getComputedStyle(tip);
    await expect(style.translate).toBe('0px 4px');
    await expect(style.scale).toBe('1');
    await expect(style.opacity).toBe('0');
    // The bottom middle, not the left edge that the popover scales about.
    await expect(originOf(tip)).toBe('0.5 1');
  },
};

const itemsOf = (panel: Element) => [...panel.querySelectorAll<HTMLElement>('.flg-menu-item')];
const animationsOf = (items: Element[]) => items.map((item) => item.getAnimations().length);
/** Stops the animations of the items where they start, so that no read depends on the runner. */
const holdAtStart = (panel: Element) => {
  for (const item of itemsOf(panel)) {
    for (const animation of item.getAnimations()) {
      animation.pause();
      animation.currentTime = 0;
    }
  }
};
/** The width of the scrollbar of a panel, with the border that it has none of. */
const scrollbarOf = (panel: HTMLElement) => panel.offsetWidth - panel.clientWidth;

/**
 * The first eight items of a menu follow one another in as it opens (spec phase 10 §3.3), a
 * disabled one too; a label and a separator are there at once. A panel that does not scroll shows no
 * scrollbar meanwhile.
 */
export const MenuItemsFollow: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div style={{ ...slow, position: 'fixed', top: 8, left: 8 }}>
      <DropdownMenu>
        <DropdownMenuTrigger variant="secondary">Record</DropdownMenuTrigger>
        <DropdownMenuContent>
          <MenuLabel>Actions</MenuLabel>
          <MenuItem>Item 1</MenuItem>
          <MenuItem disabled>Item 2</MenuItem>
          <MenuSeparator />
          {[3, 4, 5, 6, 7, 8, 9, 10].map((n) => (
            <MenuItem key={n}>Item {n}</MenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <DropdownMenuTrigger variant="secondary">Short</DropdownMenuTrigger>
        <DropdownMenuContent>
          <MenuItem>Rename</MenuItem>
          <MenuItem>Duplicate</MenuItem>
          <MenuItem>Archive</MenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    const menu = canvas.getByRole('menu', { name: 'Record' });
    await waitFor(() => expect(menu).toHaveAttribute('data-side'));
    const items = itemsOf(menu);
    await expect(animationsOf(items)).toEqual([1, 1, 1, 1, 1, 1, 1, 1, 0, 0]);
    const delays = items
      .slice(0, 8)
      .map((item) => item.getAnimations()[0]!.effect!.getComputedTiming().delay as number);
    delays.slice(1).forEach((delay, at) => expect(delay).toBeGreaterThan(delays[at]!));
    for (const still of menu.querySelectorAll('.flg-menu-label, .flg-menu-separator')) {
      await expect(still.getAnimations()).toHaveLength(0);
    }

    // Until its turn an item is not seen.
    holdAtStart(menu);
    const third = items[2]!;
    await expect(getComputedStyle(third).opacity).toBe('0');

    for (const animation of menu.getAnimations({ subtree: true })) animation.finish();
    await waitFor(() => expect(menu).not.toHaveAttribute('data-staggering'));
    // Nothing is left of it: the disabled item is as dimmed as ever.
    await expect(items.map((item) => getComputedStyle(item).opacity)).toEqual([
      '1',
      '0.5',
      '1',
      '1',
      '1',
      '1',
      '1',
      '1',
      '1',
      '1',
    ]);
    await expect(getComputedStyle(third).translate).toBe('none');

    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    await waitFor(() => expect(menu.matches(':popover-open')).toBe(false));

    // A menu whose last item moves is longer while it does, and still shows no scrollbar. Headless
    // engines may draw none anyway, so the rule that holds it off is asked for by name.
    await userEvent.click(canvas.getByRole('button', { name: 'Short' }));
    const short = canvas.getByRole('menu', { name: 'Short' });
    await waitFor(() => expect(short).toHaveAttribute('data-side'));
    holdAtStart(short);
    await expect(short.scrollHeight).toBeGreaterThan(short.clientHeight);
    await expect(getComputedStyle(short).overflowY).toBe('hidden');
    const moving = scrollbarOf(short);
    for (const animation of short.getAnimations({ subtree: true })) animation.finish();
    await waitFor(() => expect(short).not.toHaveAttribute('data-staggering'));
    await expect(getComputedStyle(short).overflowY).toBe('auto');
    await expect(scrollbarOf(short)).toBe(moving);
  },
};

const onRow = fn();
const cities = ['Hanoi', 'Hue', 'Da Nang', 'Da Lat', 'Can Tho'];

/** A menu and the three lists whose rows follow one another in, at one level. */
function RowLists({ level }: { level: 'soft' | 'lively' }) {
  return (
    <div
      data-flg-motion={level}
      style={{ ...slow, display: 'grid', gap: 8, width: 200, justifyItems: 'start' }}
    >
      <DropdownMenu>
        <DropdownMenuTrigger variant="secondary">{`Menu ${level}`}</DropdownMenuTrigger>
        <DropdownMenuContent>
          {cities.map((city) => (
            <MenuItem key={city} onSelect={() => onRow(city)}>
              {city}
            </MenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Select aria-label={`Select ${level}`} defaultValue={cities.at(-1)} onValueChange={onRow}>
        {cities.map((city) => (
          <SelectItem key={city} value={city}>
            {city}
          </SelectItem>
        ))}
      </Select>
      <Combobox aria-label={`Combobox ${level}`} defaultValue={cities.at(-1)} onValueChange={onRow}>
        {cities.map((city) => (
          <ComboboxItem key={city} value={city}>
            {city}
          </ComboboxItem>
        ))}
      </Combobox>
      <TimePicker aria-label={`Time ${level}`} onValueChange={onRow} />
    </div>
  );
}

/**
 * Opens a list and stops it part of the way: the panel is there and its rows are still low (`rows`),
 * or all but the first are (`gap`), or the rows are there and the panel is still small (`panel`).
 * Gives the second row, or the third, since a list says nothing when its value is chosen again; and a
 * point of its place, with what is drawn there meanwhile: another row, or the panel between two rows
 * or past its last one.
 */
async function openHeld(
  canvasElement: HTMLElement,
  opener: HTMLElement,
  late: 'rows' | 'gap' | 'panel',
) {
  await userEvent.click(opener);
  // A press on the text of a time is for typing: its list opens with a key.
  if (opener.closest('.flg-time-picker')) await userEvent.keyboard('{Alt>}{ArrowDown}{/Alt}');
  const panel = await waitFor(() => {
    // Not the copy of the list before this one, which may still fade.
    const open = canvasElement.querySelector<HTMLElement>(
      '.flg-menu:popover-open:not([data-flg-leaving])',
    );
    expect(open).toHaveAttribute('data-side');
    expect(itemsOf(open!)[2]!.getAnimations()).toHaveLength(1);
    return open!;
  });
  const rows = itemsOf(panel).flatMap((item) => item.getAnimations());
  const own = panel.getAnimations();
  // The last row stays on its way: once they all are there, the opening is over.
  const held = { rows, gap: rows.slice(1), panel: [...own, rows.at(-1)!] }[late];
  for (const animation of [...own, ...rows]) {
    animation.pause();
    if (held.includes(animation)) animation.currentTime = 0;
    else animation.finish();
  }
  const row = itemsOf(panel)[late === 'panel' ? 2 : 1]!;
  const x = panel.offsetLeft + 40;
  const part = { rows: 0.2, gap: 0.1, panel: 0.8 }[late];
  const y = panel.offsetTop + panel.clientTop + row.offsetTop + row.offsetHeight * part;
  const drawn = drawnAt(x, y);
  // Without that, this would test nothing.
  await expect(drawn).not.toBe(row);
  const finish = () => [...own, ...rows].forEach((animation) => animation.finish());
  return { panel, row, point: { x, y }, ...aim(x, y), finish };
}

const drawnAt = (x: number, y: number) => {
  const at = document.elementFromPoint(x, y)!;
  return at.closest('.flg-menu-item') ?? at;
};
/** What is drawn at a point, and the options with which Playwright aims at that point of it. */
const aim = (x: number, y: number) => {
  const drawn = drawnAt(x, y);
  const box = drawn.getBoundingClientRect();
  return { drawn, at: { force: true, position: { x: x - box.x, y: y - box.y } } };
};

const isShut = (panel: HTMLElement) =>
  waitFor(() => expect(panel.matches(':popover-open')).toBe(false));
/** The row that was run, and it alone. */
const ran = (row: HTMLElement) =>
  expect(onRow.mock.calls.map(([value]) => value as string)).toEqual([
    row.dataset.time ?? row.textContent,
  ]);

const BothLists = () => (
  <div style={{ position: 'fixed', top: 8, left: 8, display: 'flex', gap: 24 }}>
    <RowLists level="soft" />
    <RowLists level="lively" />
  </div>
);

/**
 * A press on a menu or a list that has only just begun to open is aimed at where a row always is. The
 * panel and its rows are still drawn elsewhere, so another row lies there, and yet the one whose place
 * it is runs. A pointer that came to rest there early lights that row once all are in place.
 */
export const EarlyPressesFindTheirRows: Story = {
  parameters: { stage: 'viewport' },
  render: () => <BothLists />,
  play: async ({ canvasElement, canvas }) => {
    const real = await realUserEventFor('EarlyPressesFindTheirRows: the presses of a real mouse');
    if (!real) return;
    for (const level of ['soft', 'lively']) {
      const menuButton = canvas.getByRole('button', { name: `Menu ${level}` });
      const openers = [
        menuButton,
        ...['Select', 'Combobox', 'Time'].map((name) =>
          canvas.getByRole('combobox', { name: `${name} ${level}` }),
        ),
      ];
      for (const opener of openers) {
        for (const late of ['rows', 'panel'] as const) {
          onRow.mockClear();
          const { row, drawn, at, panel } = await openHeld(canvasElement, opener, late);
          // What an app runs on the panel without an end has none to be brought to.
          const endless =
            opener === menuButton
              ? panel.animate([{}, { outlineColor: 'red' }], {
                  duration: 500,
                  iterations: Infinity,
                })
              : undefined;
          await real.click(drawn, at);
          await ran(row);
          if (endless) await expect(endless.playState).toBe('running');
          endless?.cancel();
          await isShut(panel);
        }
      }
      const { panel, row, drawn, at, finish } = await openHeld(canvasElement, menuButton, 'rows');
      await real.hover(drawn, at);
      await expect(row).not.toHaveFocus();
      finish();
      await waitFor(() => expect(row).toHaveFocus());
      await userEvent.click(menuButton);
      await isShut(panel);

      // A key brings the rows to their places at once, and the panel is still small.
      onRow.mockClear();
      const held = await openHeld(canvasElement, menuButton, 'panel');
      await userEvent.keyboard('{Shift}');
      await waitFor(() => expect(held.panel).not.toHaveAttribute('data-staggering'));
      await real.click(held.drawn, held.at);
      await ran(held.row);
      await isShut(held.panel);
    }
  },
};

/**
 * A button held down while the opening ends goes down on the row that is drawn there and comes up on
 * the one that belongs there. The browser gives that press to neither; the second one runs.
 */
export const HeldPressesFindTheirRows: Story = {
  parameters: { stage: 'viewport' },
  render: () => <BothLists />,
  play: async ({ canvasElement, canvas }) => {
    const real = await realUserEventFor('HeldPressesFindTheirRows: the presses of a real mouse');
    if (!real) return;
    for (const level of ['soft', 'lively']) {
      for (const opener of [
        canvas.getByRole('button', { name: `Menu ${level}` }),
        canvas.getByRole('combobox', { name: `Select ${level}` }),
      ]) {
        onRow.mockClear();
        const { row, drawn, at, panel, finish } = await openHeld(canvasElement, opener, 'rows');
        const order: string[] = [];
        const down = () =>
          setTimeout(() => {
            finish();
            order.push('over');
          });
        const up = () => order.push('up');
        document.addEventListener('pointerdown', down, { once: true });
        document.addEventListener('pointerup', up, { once: true });
        await real.click(drawn, { ...at, delay: 120 });
        await expect(order).toEqual(['over', 'up']);
        await ran(row);
        await isShut(panel);
      }
    }
  },
};

/**
 * For a tap, the browser moves the point of the `click` onto something clickable that is drawn
 * nearby: here the row above, since the one that was aimed at is still on its way.
 */
export const EarlyTapsFindTheirRows: Story = {
  parameters: { stage: 'viewport' },
  render: () => <BothLists />,
  play: async ({ canvasElement, canvas }) => {
    const finger = await realFinger();
    if (!finger) return;
    for (const level of ['soft', 'lively']) {
      onRow.mockClear();
      const opener = canvas.getByRole('button', { name: `Menu ${level}` });
      const { row, drawn, point, panel } = await openHeld(canvasElement, opener, 'gap');
      await expect(drawn).toBe(panel);
      const top = panel.offsetTop + panel.clientTop + row.offsetTop;
      let clicked: number | undefined;
      const click = (event: MouseEvent) => (clicked ??= event.clientY);
      window.addEventListener('click', click, { capture: true });
      await finger.down(point);
      await finger.up();
      await waitFor(() => expect(clicked).toBeDefined());
      window.removeEventListener('click', click, { capture: true });
      // Without that, this would test nothing.
      await expect(clicked).toBeLessThan(top);
      await ran(row);
      await isShut(panel);
    }
  },
};

/**
 * A panel that opens reaches past its place for a moment, over the pointer that rests on its trigger,
 * and then draws back. A hand that trembles meanwhile lights no row: nothing would put it out, and
 * Enter would run it.
 */
export const MovesBesideAPanelLightNoRow: Story = {
  parameters: { stage: 'viewport' },
  render: () => <BothLists />,
  play: async ({ canvasElement, canvas }) => {
    const real = await realUserEventFor('MovesBesideAPanelLightNoRow: the moves of a real mouse');
    if (!real) return;
    for (const level of ['soft', 'lively']) {
      for (const opener of [
        canvas.getByRole('button', { name: `Menu ${level}` }),
        canvas.getByRole('combobox', { name: `Select ${level}` }),
        canvas.getByRole('combobox', { name: `Combobox ${level}` }),
      ]) {
        const { panel, point, finish } = await openHeld(canvasElement, opener, 'panel');
        const lit = () => panel.querySelector(':focus, [data-highlighted]');
        const before = lit();
        const beside = aim(point.x, panel.offsetTop - 1);
        // Without these two, this would test nothing.
        await expect(itemsOf(panel)).toContain(beside.drawn);
        await expect(beside.drawn).not.toBe(before);
        await real.hover(beside.drawn, beside.at);
        await expect(lit()).toBe(before);
        finish();
        await waitFor(() => expect(panel).not.toHaveAttribute('data-staggering'));
        await expect(lit()).toBe(before);
        await real.keyboard('{Escape}');
        await isShut(panel);
      }
    }
  },
};

const numbers = Array.from({ length: 60 }, (_, at) => at + 1);

/** A list opened part of the way down: the eight that show there follow, not the first eight. */
export const LongSelectFollowsFromTheChosenOne: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div style={{ ...slow, position: 'fixed', top: 8, left: 8, width: 200 }}>
      <Select aria-label="Week" defaultValue="40">
        {numbers.map((n) => (
          <SelectItem key={n} value={String(n)}>
            Week {n}
          </SelectItem>
        ))}
      </Select>
    </div>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('combobox', { name: 'Week' }));
    const list = canvas.getByRole('listbox', { name: 'Week' });
    await waitFor(() => expect(list).toHaveAttribute('data-side'));
    const items = itemsOf(list);
    const inView = (item: HTMLElement) =>
      item.offsetTop + item.offsetHeight > list.scrollTop &&
      item.offsetTop < list.scrollTop + list.clientHeight;
    await expect(inView(items[39]!)).toBe(true);
    await expect(items[0]!.getAnimations()).toHaveLength(0);
    const moving = items.filter((item) => item.getAnimations().length > 0);
    await expect(moving).toHaveLength(8);
    await expect(moving.every(inView)).toBe(true);
    // It scrolls, so it keeps its scrollbar.
    await expect(list).not.toHaveAttribute('data-staggering');
  },
};

/** The items follow as the list opens, not as what is typed changes it. */
export const FilteringDoesNotReplay: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div style={{ ...slow, position: 'fixed', top: 8, left: 8, width: 200 }}>
      <Combobox aria-label="City">
        {['Hanoi', 'Hue', 'Da Nang', 'Da Lat', 'Can Tho'].map((city) => (
          <ComboboxItem key={city} value={city}>
            {city}
          </ComboboxItem>
        ))}
      </Combobox>
    </div>
  ),
  play: async ({ canvas }) => {
    const input = canvas.getByRole('combobox', { name: 'City' });
    input.focus();
    await userEvent.keyboard('{ArrowDown}');
    const list = canvas.getByRole('listbox', { name: 'City' });
    await waitFor(() => expect(list).toHaveAttribute('data-side'));
    await expect(animationsOf(itemsOf(list))).toEqual([1, 1, 1, 1, 1]);
    for (const animation of list.getAnimations({ subtree: true })) animation.finish();

    // The second letter leaves fewer, and taking it away brings back items that are new elements.
    for (const [keys, left] of [
      ['h', 3],
      ['u', 1],
      ['{Backspace}', 3],
    ] as const) {
      await userEvent.keyboard(keys);
      await waitFor(() => expect(itemsOf(list)).toHaveLength(left));
      await expect(animationsOf(itemsOf(list)).every((count) => count === 0)).toBe(true);
    }
  },
};

/** Closed with Esc and opened again at once, a menu ends as any other. */
export const ReopenedAtOnce: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div data-flg-motion="lively" style={{ position: 'fixed', top: 8, left: 8 }}>
      <DropdownMenu>
        <DropdownMenuTrigger variant="secondary">Record</DropdownMenuTrigger>
        <DropdownMenuContent>
          {[1, 2, 3, 4, 5, 6, 7, 8].map((n) => (
            <MenuItem key={n}>Item {n}</MenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const real = await realUserEventFor('Closing a menu with Esc');
    if (!real) return;
    const trigger = canvas.getByRole('button', { name: 'Record' });
    // By its attribute: closed, it has no name to be found by.
    const menu = canvasElement.querySelector<HTMLElement>('[role="menu"]')!;
    // Real durations here: the attribute of each opening is recorded, since a slow runner could
    // look for it after it has gone.
    let openings = 0;
    const observer = new MutationObserver(() => {
      if (menu.hasAttribute('data-staggering')) openings += 1;
    });
    observer.observe(menu, { attributeFilter: ['data-staggering'] });
    await userEvent.click(trigger);
    await waitFor(() => expect(openings).toBe(1));
    await real.keyboard('{Escape}');
    await waitFor(() => expect(menu.matches(':popover-open')).toBe(false));
    trigger.click();
    await waitFor(() => expect(openings).toBe(2));
    observer.disconnect();
    await settled(menu);
    await expect(itemsOf(menu).map((item) => getComputedStyle(item).opacity)).toEqual(
      Array(8).fill('1'),
    );
    await waitFor(() => expect(menu).not.toHaveAttribute('data-staggering'));
  },
};

/** The transitions of an element itself, once there are as many as `count`. */
const transitionsOf = async (element: Element, count: number) => {
  await waitFor(() => expect(element.getAnimations()).toHaveLength(count));
  return element.getAnimations() as CSSTransition[];
};
/** Stops animations at `time` ms. */
const holdAt = (animations: Animation[], time: number) => {
  for (const animation of animations) {
    animation.pause();
    animation.currentTime = time;
  }
};
const propertiesOf = (animations: CSSTransition[]) =>
  animations.map((animation) => animation.transitionProperty).sort();
/** The size that a `matrix(…)` scales to. */
const scaleIn = (transform: string) => new DOMMatrixReadOnly(transform).a;

/**
 * A Dialog fades in, grows from `motion-scale` and rises one and a half `motion-shift`, with a
 * spring (spec phase 10 §3.3). A movable one does it with `transform` too: `translate` holds where
 * it was dragged to and `scale` how far it is lifted.
 */
export const DialogRises: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div data-testid="frame" style={{ ...slow, display: 'flex', gap: 8 }}>
      {(['Plain', 'Movable'] as const).map((name) => (
        <Dialog key={name}>
          <DialogTrigger variant="secondary">{name}</DialogTrigger>
          <DialogContent movable={name === 'Movable'}>
            <DialogHeader>
              <DialogTitle>{name} dialog</DialogTitle>
            </DialogHeader>
          </DialogContent>
        </Dialog>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const check = async () => {
      for (const level of ['soft', 'lively'] as const) {
        frame.setAttribute('data-flg-motion', level);
        const lively = level === 'lively';
        for (const name of ['Plain', 'Movable']) {
          await userEvent.click(canvas.getByRole('button', { name }));
          const dialog = canvas.getByRole<HTMLDialogElement>('dialog', { name: `${name} dialog` });
          const panel = dialog.querySelector('.flg-dialog-panel')!;
          const animations = await transitionsOf(panel, 2);
          holdAt(animations, 0);
          // Nothing moves `translate` or `scale`, which a movable panel needs for itself.
          await expect(propertiesOf(animations)).toEqual(['opacity', 'transform']);
          const style = getComputedStyle(panel);
          await expect(style.transform).toBe(
            lively ? 'matrix(0.8, 0, 0, 0.8, 0, 45)' : 'matrix(0.92, 0, 0, 0.92, 0, 21)',
          );
          await expect(style.opacity).toBe('0');
          if (lively) {
            // Part of the way, the spring has passed the panel's own size. The fade rides it
            // too, so the panel is opaque by then.
            holdAt(animations, 4000);
            await expect(scaleIn(style.transform)).toBeGreaterThan(1);
            await expect(style.opacity).toBe('1');
          }
          // The end is the panel's own style: nothing of the opening stays on it.
          for (const animation of animations) animation.finish();
          await waitFor(() => expect(panel.getAnimations()).toHaveLength(0));
          await expect(style.transform).toBe('none');
          await expect(style.opacity).toBe('1');
          dialog.close();
          await waitFor(() => expect(dialog.querySelector('.flg-dialog-panel')).toBeNull());
        }
      }
    };
    // Below 640px nothing is movable. The Storybook UI has no way to set the width from here.
    const ran = await withViewport(async (viewport) => {
      await viewport.set(1280, 720);
      await check();
      return true;
    });
    if (ran !== true) await check();
  },
};

/**
 * A movable Dialog that is dragged while it still rises goes where it would have at rest: what the
 * opening does to it is no part of where it is.
 */
export const DraggedWhileItRises: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div data-flg-motion="lively" style={slow}>
      {(['Short', 'Tall'] as const).map((name) => (
        <Dialog key={name}>
          <DialogTrigger variant="secondary">{name}</DialogTrigger>
          <DialogContent movable>
            <DialogHeader>
              <DialogTitle>{name} dialog</DialogTitle>
            </DialogHeader>
            <div style={{ height: name === 'Tall' ? 2000 : 40 }} />
          </DialogContent>
        </Dialog>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await withViewport(async (viewport) => {
      await viewport.set(1280, 720);
      const open = async (name: string) => {
        await userEvent.click(canvas.getByRole('button', { name }));
        const dialog = canvas.getByRole<HTMLDialogElement>('dialog', { name: `${name} dialog` });
        const panel = dialog.querySelector<HTMLElement>('.flg-dialog-panel')!;
        const animations = await transitionsOf(panel, 2);
        holdAt(animations, 0);
        // The observer of the sizes has looked by now, at a panel that is still rising: a later first
        // look, at the panel at rest, would put a wrong place right and hide it.
        await afterLayout();
        return { dialog, panel, animations };
      };
      const finish = async (panel: HTMLElement, animations: Animation[]) => {
        for (const animation of animations) animation.finish();
        await settled(panel);
      };
      // The padding of the frame is as high as a panel can go.
      const atTheTop = (panel: HTMLElement) =>
        expect(Math.abs(panel.getBoundingClientRect().top - 16)).toBeLessThanOrEqual(1);

      const short = await open('Short');
      const title = within(short.dialog).getByRole('heading');
      const at = title.getBoundingClientRect();
      // Dispatched, as a pointer the browser does not know: far past the top of the window.
      const send = (target: EventTarget, type: string, dy: number) =>
        target.dispatchEvent(
          new PointerEvent(type, {
            bubbles: true,
            pointerId: 21,
            isPrimary: true,
            pointerType: 'mouse',
            button: 0,
            buttons: type === 'pointerup' ? 0 : 1,
            clientX: at.left + 10,
            clientY: at.top + 5 + dy,
          }),
        );
      send(title, 'pointerdown', 0);
      send(document, 'pointermove', -2000);
      send(document, 'pointerup', -2000);
      await finish(short.panel, short.animations);
      await atTheTop(short.panel);
      short.dialog.close();
      await waitFor(() => expect(short.dialog.querySelector('.flg-dialog-panel')).toBeNull());

      // A panel that is measured while it is lifted: the `scale` of the lift enlarges the rise too.
      const lifted = await open('Short');
      lifted.dialog.toggleAttribute('data-dragging', true);
      for (const animation of lifted.panel.getAnimations() as CSSTransition[]) {
        if (animation.transitionProperty === 'scale') animation.finish();
      }
      await expect(getComputedStyle(lifted.panel).scale).toBe('1.02');
      const grip = within(lifted.dialog).getByRole('heading');
      send(grip, 'pointerdown', 0);
      send(document, 'pointermove', -2000);
      send(document, 'pointerup', -2000);
      await finish(lifted.panel, lifted.animations);
      // Closer than `atTheTop`: the lift is only 0.9px of the rise.
      await expect(Math.abs(lifted.panel.getBoundingClientRect().top - 16)).toBeLessThan(0.5);
      lifted.dialog.close();
      await waitFor(() => expect(lifted.dialog.querySelector('.flg-dialog-panel')).toBeNull());

      // A panel as high as the frame has nowhere to go: opening it must leave it where it is.
      const tall = await open('Tall');
      await finish(tall.panel, tall.animations);
      await expect(tall.panel.style.getPropertyValue('--flg-dialog-y')).toBe('');
      await atTheTop(tall.panel);
    });
  },
};

/** A Drawer comes from the edge of the window: an overshoot would show a gap there. */
export const DrawerDoesNotBounce: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div data-flg-motion="lively" style={slow}>
      <Drawer>
        <DrawerTrigger variant="secondary">Details</DrawerTrigger>
        <DrawerContent>
          <DrawerTitle>Invoice details</DrawerTitle>
        </DrawerContent>
      </Drawer>
    </div>
  ),
  play: async ({ canvas }) => {
    await userEvent.click(canvas.getByRole('button', { name: 'Details' }));
    const panel = canvas.getByRole('dialog').querySelector('.flg-drawer-panel')!;
    const [slide] = await transitionsOf(panel, 1);
    holdAt([slide!], 0);
    await expect(slide!.transitionProperty).toBe('transform');
    await expect(slide!.effect!.getTiming().easing).toBe('cubic-bezier(0.2, 0, 0, 1)');
  },
};

const corners = ['bottom-right', 'top-center'] as const;

/** One Toaster that moves to the corner of the button that asks for a toast. */
function TwoCorners() {
  const [position, setPosition] = useState<(typeof corners)[number]>('bottom-right');
  return (
    <>
      <Toaster position={position} />
      <div style={{ display: 'flex', gap: 8, placeSelf: 'center' }}>
        {corners.map((corner) => (
          <Button
            key={corner}
            variant="secondary"
            onClick={() => {
              setPosition(corner);
              toast.success({ title: `Saved ${corner}`, duration: Infinity });
            }}
          >
            {corner}
          </Button>
        ))}
      </div>
    </>
  );
}

/** A toast grows from `motion-scale` as it slides twice `motion-shift` in from the nearest edge. */
export const ToastSlidesFromItsEdge: Story = {
  parameters: { stage: 'viewport' },
  beforeEach: () => {
    toast.dismiss();
    return () => toast.dismiss();
  },
  render: () => (
    <div data-testid="frame" style={{ ...slow, display: 'grid' }}>
      <TwoCorners />
    </div>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    for (const level of ['soft', 'lively'] as const) {
      frame.setAttribute('data-flg-motion', level);
      const lively = level === 'lively';
      const shift = lively ? 60 : 28;
      for (const [corner, translate] of [
        ['bottom-right', `0px ${shift}px`],
        ['top-center', `0px -${shift}px`],
      ] as const) {
        await userEvent.click(canvas.getByRole('button', { name: corner }));
        const item = (await canvas.findByText(`Saved ${corner}`)).closest('.flg-toast')!;
        const animations = await transitionsOf(item, 3);
        holdAt(animations, 0);
        await expect(propertiesOf(animations)).toEqual(['opacity', 'scale', 'translate']);
        const style = getComputedStyle(item);
        await expect(style.translate).toBe(translate);
        await expect(style.scale).toBe(lively ? '0.8' : '0.92');
        await expect(style.opacity).toBe('0');
        if (lively) {
          holdAt(animations, 4000);
          await expect(Number(style.scale)).toBeGreaterThan(1);
          // The fade rides the spring too.
          await expect(style.opacity).toBe('1');
        }
        for (const animation of animations) animation.finish();
        await waitFor(() => expect(item.getAnimations()).toHaveLength(0));
        await expect(style.translate).toBe('none');
        await expect(style.scale).toBe('none');
        toast.dismiss();
        await waitFor(() => expect(item.isConnected).toBe(false));
      }
    }
  },
};

const teams = ['Design', 'Marketing', 'Engineering', 'Support', 'Sales', 'Finance'];
// Widths at which a measure that takes the scale of an opening panel for layout shows other chips.
const chipWidths = [260, 320, 360, 400];
const months = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** What measures itself when it shows: a multiple Select at several widths, and Tabs that scroll. */
function SelfMeasuring() {
  return (
    <div style={{ display: 'grid', gap: 4 }}>
      {chipWidths.map((width) => (
        <div key={width} style={{ width }}>
          <Select multiple aria-label={`Teams at ${width}`} defaultValue={teams}>
            {teams.map((team) => (
              <SelectItem key={team} value={team}>
                {team}
              </SelectItem>
            ))}
          </Select>
        </div>
      ))}
      <div style={{ width: 320 }}>
        <Tabs defaultValue="October">
          <TabsList aria-label="Month">
            {months.map((month) => (
              <TabsTrigger key={month} value={month}>
                {month}
              </TabsTrigger>
            ))}
          </TabsList>
          {months.map((month) => (
            <TabsContent key={month} value={month}>
              {month}
            </TabsContent>
          ))}
        </Tabs>
      </div>
    </div>
  );
}

const chipsIn = (root: Element) =>
  [...root.querySelectorAll('.flg-select-chips')].map((box) =>
    [...box.querySelectorAll(':scope > .flg-badge')].map((chip) => chip.textContent),
  );

/**
 * The frame in which a row of tabs measures itself can come late, when the panel around it has
 * almost its full size, or goes past it on the spring. The chosen tab, far into the row, is brought
 * to the same place as at full size.
 */
export const MeasuresCloseToFullSize: Story = {
  render: () => (
    <div>
      {[1, 0.9972, 0.998, 0.999, 1.001, 1.002, 1.0028].map((scale) => (
        <div key={scale} style={{ scale: String(scale), width: 340 }}>
          <SelfMeasuring />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    await settled(canvasElement);
    await afterLayout();
    const [full, ...others] = canvas.getAllByRole('tablist').map((list) => list.scrollLeft);
    await expect(full).toBeGreaterThan(200);
    // Whole pixels in Chromium and WebKit.
    const off = others.filter((left) => Math.abs(left - full!) > 1);
    await expect(off, `${others.join(', ')}, and ${full} at full size`).toEqual([]);
  },
};

/**
 * A Popover or Dialog is scaled down on its first frame, and what measures itself then (the chips of
 * a multiple Select, Tabs that scroll) must come out as it does on the page: nothing measures again,
 * since no layout size changes.
 */
export const MeasuresWhileItOpens: Story = {
  parameters: { stage: 'viewport' },
  render: () => (
    <div>
      <div data-testid="page">
        <SelfMeasuring />
      </div>
      {(['soft', 'lively'] as const).map((level) => (
        <div key={level} data-flg-motion={level} style={{ display: 'flex', gap: 8 }}>
          <Popover>
            <PopoverTrigger variant="secondary">{`Popover, ${level}`}</PopoverTrigger>
            <PopoverContent aria-label={`Popover, ${level}`}>
              <SelfMeasuring />
            </PopoverContent>
          </Popover>
          <Dialog>
            <DialogTrigger variant="secondary">{`Dialog, ${level}`}</DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>{`Dialog, ${level}`}</DialogTitle>
              </DialogHeader>
              <SelfMeasuring />
            </DialogContent>
          </Dialog>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    await withViewport(async (viewport) => {
      await viewport.set(1280, 720);
      const page = canvas.getByTestId('page');
      await settled(page);
      const chips = chipsIn(page);
      const list = within(page).getByRole('tablist');
      // The list on the page has its chosen tab in view, scrolled well away from the start.
      await waitFor(() => expect(list.scrollLeft).toBeGreaterThan(200));
      const { scrollLeft } = list;

      // Every case is read before any is judged, so a failure shows all of them.
      const found: Record<string, unknown> = {};
      const wanted: Record<string, unknown> = {};
      for (const level of ['soft', 'lively']) {
        for (const kind of ['Popover', 'Dialog']) {
          const name = `${kind}, ${level}`;
          const trigger = canvas.getByRole('button', { name });
          await userEvent.click(trigger);
          const panel = canvas.getByRole<HTMLElement>('dialog', { name });
          await settled(panel);
          await afterLayout();
          const tabs = within(panel).getByRole('tablist');
          const view = tabs.getBoundingClientRect();
          const chosen = within(tabs).getByRole('tab', { selected: true }).getBoundingClientRect();
          found[name] = {
            chips: chipsIn(panel),
            tabInView: chosen.left >= view.left - 0.5 && chosen.right <= view.right + 0.5,
            scrolledAsOnThePage: Math.abs(tabs.scrollLeft - scrollLeft) <= 1,
          };
          wanted[name] = { chips, tabInView: true, scrolledAsOnThePage: true };
          if (panel instanceof HTMLDialogElement) {
            panel.close();
            await waitFor(() => expect(panel.querySelector('.flg-dialog-panel')).toBeNull());
          } else {
            await userEvent.click(trigger);
            await waitFor(() => expect(panel.matches(':popover-open')).toBe(false));
          }
        }
      }
      await expect(found).toEqual(wanted);
    });
  },
};
