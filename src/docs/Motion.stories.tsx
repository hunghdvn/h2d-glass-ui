import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, userEvent, waitFor } from 'storybook/test';
import { restoreEmulatedMedia } from '../../.storybook/emulated-media';
import { Button } from '../components/button/Button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../components/dropdown-menu/DropdownMenu';
import { MenuItem, MenuSub, MenuSubContent, MenuSubTrigger } from '../components/menu/Menu';
import { Popover, PopoverContent, PopoverTrigger } from '../components/popover/Popover';
import { Progress } from '../components/progress/Progress';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/tooltip/Tooltip';

// What the two attributes of motion do to the tokens (spec phase 10 §3.2). `no-visual`: nothing here
// is a look, the stories read the values that the components and their scripts read.
const meta = {
  title: 'Foundation/Motion',
  tags: ['no-visual'],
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
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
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
      page.removeAttribute('data-flg-motion-always');
      await restoreEmulatedMedia(session);
    }
  },
};

// Long enough that an animation cannot end before the story has paused it.
const slow = { '--flg-duration-normal': '10s' } as CSSProperties;

/** Stops the enter animations of a panel that has just been placed, at `time` ms. */
const freeze = async (panel: Element, time: number) => {
  await waitFor(() => expect(panel).toHaveAttribute('data-side'));
  const animations = panel.getAnimations();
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
          // Part of the way, the spring has passed the panel's own size; the fade has no spring.
          for (const animation of animations) animation.currentTime = 4000;
          await expect(Number(style.opacity)).toBeLessThanOrEqual(1);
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
    // The slide has the curve of the fade, without the bounce that the panels have.
    const curveOf = (name: string) => {
      const found = animations.find((it) => (it as CSSAnimation).animationName === name)!;
      return (found.effect as KeyframeEffect).getKeyframes()[0]!.easing;
    };
    await expect(curveOf('flg-float-in')).toMatch(/^cubic-bezier/);
    await expect(curveOf('flg-float-in')).toBe(curveOf('flg-float-fade'));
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
