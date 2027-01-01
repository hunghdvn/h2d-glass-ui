import type { Meta, StoryObj } from '@storybook/react-vite';
import { Activity, Suspense, use, useState } from 'react';
import type { CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { expect, fn, spyOn, userEvent, within } from 'storybook/test';
import { restoreEmulatedMedia } from '../../.storybook/emulated-media';
import { CopyIcon } from '../../.storybook/icons';
import { eventually, expectSamePlace } from '../../.storybook/motion';
import { pointerAway, realUserEventFor, settled } from '../../.storybook/real-input';
import { afterLayout, withViewport } from '../../.storybook/viewport';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../components/accordion/Accordion';
import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  AppShellSidebar,
} from '../components/app-shell/AppShell';
import { Button } from '../components/button/Button';
import { Checkbox } from '../components/checkbox/Checkbox';
import { Combobox, ComboboxItem } from '../components/combobox/Combobox';
import {
  ContextMenu,
  ContextMenuContent,
  ContextMenuTrigger,
} from '../components/context-menu/ContextMenu';
import { DataGrid } from '../components/data-grid/DataGrid';
import { DatePicker } from '../components/date-picker/DatePicker';
import { DateRangePicker } from '../components/date-range-picker/DateRangePicker';
import { DateTimePicker } from '../components/date-time-picker/DateTimePicker';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '../components/dialog/Dialog';
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerTitle,
  DrawerTrigger,
} from '../components/drawer/Drawer';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../components/dropdown-menu/DropdownMenu';
import { Input } from '../components/input/Input';
import {
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuShortcut,
  MenuSub,
  MenuSubContent,
  MenuSubTrigger,
} from '../components/menu/Menu';
import { MonthPicker } from '../components/month-picker/MonthPicker';
import { Nav, NavGroup, NavItem } from '../components/nav/Nav';
import { Popover, PopoverContent, PopoverTrigger } from '../components/popover/Popover';
import { Radio } from '../components/radio-group/Radio';
import { RadioGroup } from '../components/radio-group/RadioGroup';
import { SegmentedControl } from '../components/segmented-control/SegmentedControl';
import { SegmentedControlItem } from '../components/segmented-control/SegmentedControlItem';
import { Select, SelectItem } from '../components/select/Select';
import { Spinner } from '../components/spinner/Spinner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/tabs/Tabs';
import { TimePicker } from '../components/time-picker/TimePicker';
import { toast } from '../components/toast/toast';
import { Toaster } from '../components/toast/Toaster';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/tooltip/Tooltip';

// How things leave (spec phase 10 §3.3): the real one closes at once, and a copy of it fades. No
// story here compares times: the way out is made ten seconds long, stopped, and read where it is
// stopped. `no-visual`: nothing here is a look at rest.
const meta = {
  title: 'Foundation/Motion leaving',
  tags: ['no-visual'],
  parameters: { stage: 'viewport' },
  beforeEach: pointerAway,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Long enough that no copy is gone before a story has read it. */
const slowly = { '--flg-duration-exit': '10s' } as CSSProperties;
const END = 10_000;

/** The copies on the page, of the elements with this class: `flg-menu`, say. */
const copiesOf = (kind: string) => [
  // On this stage: the story before this one may have been unmounted with something open.
  ...document.querySelectorAll<HTMLElement>(`.flg-stage .${kind}[data-flg-leaving]`),
];
/** The copy that is on the page, of an element with this class. */
const leavingOf = (kind: string): HTMLElement | null => copiesOf(kind)[0] ?? null;

/** All that moves a copy out: in it, and behind it. */
const leavesOf = (copy: Element) =>
  copy
    .getAnimations({ subtree: true })
    .filter((one) => (one as Partial<CSSAnimation>).animationName?.startsWith('flg-leave-'));

/** Stops a copy at `time` ms of its way out. */
const holdLeaving = async (copy: Element, time: number): Promise<Animation[]> => {
  const animations = leavesOf(copy);
  await expect(animations).not.toHaveLength(0);
  for (const animation of animations) {
    animation.pause();
    animation.currentTime = time;
  }
  return animations;
};

/** For `beforeEach`: no toast of another story is there, and none is left to the next. */
const onlyMyToasts = () => {
  toast.dismiss();
  return () => {
    toast.dismiss();
  };
};

const isShown = (panel: Element) => panel.matches(':popover-open');
/**
 * Waits until Floating UI has put a panel in its place, which it writes in `left`. A `data-side`
 * does not say so: most kinds of panel have one in their markup. A panel that opens again still has
 * the `left` of the last time.
 */
const placed = (panel: HTMLElement) =>
  eventually(() => {
    expect(isShown(panel)).toBe(true);
    expect(panel.style.left).not.toBe('');
  });
/** Waits for a panel to be placed, and brings all that moves in it to its end. */
const atRest = async (panel: HTMLElement) => {
  await placed(panel);
  for (const animation of panel.getAnimations({ subtree: true })) animation.finish();
};

/** One row: Status has a filter in its title, and Date a range below its own. */
const OneOrder = () => (
  <DataGrid
    aria-label="Orders"
    data={[{ id: 'A-1', status: 'New', date: '2026-12-29' }]}
    rowKey="id"
    columns={[
      { field: 'status', caption: 'Status' },
      { field: 'date', caption: 'Date', dataType: 'date' },
    ]}
    headerFilter
    filterRow
    defaultFilter={{ columns: { date: { operator: 'between' } } }}
    paging={false}
  />
);

/** Every kind of panel that floats next to a trigger, and a menu with no room below it. */
function EveryPanel() {
  return (
    <AppShell defaultCollapsed>
      <AppShellHeader>Lumen</AppShellHeader>
      <AppShellSidebar>
        <Nav aria-label="Main">
          <NavGroup label="Design" icon={<CopyIcon />}>
            <NavItem href="#tokens">Tokens</NavItem>
          </NavGroup>
        </Nav>
      </AppShellSidebar>
      <AppShellMain>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 220px)', gap: 16 }}>
          <DropdownMenu>
            <DropdownMenuTrigger variant="secondary">Below</DropdownMenuTrigger>
            <DropdownMenuContent>
              <MenuItem>Rename</MenuItem>
              <MenuItem>Archive</MenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <ContextMenu>
            <ContextMenuTrigger>
              <Button variant="secondary">Record</Button>
            </ContextMenuTrigger>
            <ContextMenuContent aria-label="Record">
              <MenuItem>Copy</MenuItem>
            </ContextMenuContent>
          </ContextMenu>
          <Popover>
            <PopoverTrigger variant="secondary">Share</PopoverTrigger>
            <PopoverContent aria-label="Share">
              <Button>Copy the link</Button>
            </PopoverContent>
          </Popover>
          <Select aria-label="Team" defaultValue="design">
            <SelectItem value="design">Design</SelectItem>
            <SelectItem value="sales">Sales</SelectItem>
          </Select>
          <Combobox aria-label="City">
            <ComboboxItem value="hue">Hue</ComboboxItem>
            <ComboboxItem value="hanoi">Hanoi</ComboboxItem>
          </Combobox>
          <TimePicker aria-label="Time" defaultValue="09:00" />
          <DatePicker aria-label="Date" defaultValue="2026-12-29" />
          <DateTimePicker
            aria-label="Start"
            timeZone="UTC"
            defaultValue="2026-12-29T09:00:00.000Z"
          />
          <DateRangePicker aria-label="Holiday" defaultValue={['2026-12-28', '2026-12-30']} />
          <MonthPicker aria-label="Month" defaultValue="2026-12" />
        </div>
        <OneOrder />
        <div style={{ position: 'fixed', bottom: 8, right: 8 }}>
          <DropdownMenu>
            <DropdownMenuTrigger variant="secondary">Flipped</DropdownMenuTrigger>
            <DropdownMenuContent>
              <MenuItem>Rename</MenuItem>
              <MenuItem>Archive</MenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </AppShellMain>
    </AppShell>
  );
}

/**
 * A panel closes at once, and a copy of it leaves the way it came: it fades, goes half a
 * `motion-shift` back towards its trigger and shrinks to `motion-scale`. The copy starts as the
 * panel was drawn. By then the focus is where it goes, and the copy is gone when it has faded.
 */
export const PanelsLeaveTowardsTheirTrigger: Story = {
  parameters: { stage: 'page' },
  render: () => (
    <div data-testid="frame" style={slowly}>
      <EveryPanel />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const frame = canvas.getByTestId('frame');
    const check = async (rail: boolean) => {
      const panels = panelsOf(canvasElement, rail);
      for (const level of ['soft', 'lively'] as const) {
        frame.setAttribute('data-flg-motion', level);
        const shift = level === 'lively' ? 15 : 7;
        for (const one of panels) {
          const { name, kind, opener, choose, home = opener, from = 'bottom' } = one;
          opener.focus();
          // Pressed from code, which moves no focus: from here on the panel alone does.
          if (one.open) await one.open();
          else opener.click();
          const panel = await eventually(() => {
            const shown = document.querySelector<HTMLElement>(
              `.${kind}:popover-open:not([data-flg-leaving])`,
            );
            expect(shown, `${name} is open`).not.toBeNull();
            return shown!;
          });
          await atRest(panel);
          await eventually(() => expect(panel).toHaveAttribute('data-side', from));
          const before = panel.getBoundingClientRect();

          (choose ? panel.querySelector<HTMLElement>(choose)! : opener).click();
          const copy = await eventually(() => {
            const leaving = leavingOf(kind);
            expect(leaving, `${name} leaves a copy`).not.toBeNull();
            return leaving!;
          });
          await expect(isShown(panel), `${name} is closed`).toBe(false);
          await expect(home, `${name} gives the focus back`).toHaveFocus();
          await expect(copy.getAnimations()[0]!.playState).toBe('running');

          await holdLeaving(copy, 0);
          await expectSamePlace(copy.getBoundingClientRect(), before, name);

          const animations = await holdLeaving(copy, END);
          const { opacity, scale, translate } = getComputedStyle(copy);
          await expect({ name, opacity, scale, translate }).toEqual({
            name,
            opacity: '0',
            scale: level === 'lively' ? '0.8' : '0.92',
            translate: { bottom: `0px -${shift}px`, top: `0px ${shift}px`, right: `-${shift}px` }[
              from
            ],
          });
          for (const animation of animations) animation.finish();
          await eventually(() =>
            expect(copy.isConnected, `the copy of ${name} is gone`).toBe(false),
          );
        }
      }
    };
    // The sidebar is a rail, with its flyouts, on a wide screen alone. The Storybook UI has no way
    // to set the width from here.
    const ran = await withViewport(async (viewport) => {
      await viewport.set(1280, 720);
      await check(true);
      return true;
    });
    if (ran !== true) await check(false);
  },
};

interface PanelCase {
  name: string;
  /** The class it is found by. */
  kind: string;
  /** What is pressed to open it, and again to close it unless `choose` says otherwise. */
  opener: HTMLElement;
  /** Opens it, where a press does not. */
  open?: () => Promise<unknown>;
  /** What is pressed in it to close it. */
  choose?: string;
  /** What has the focus once it is closed: `opener`, when nothing is said. */
  home?: HTMLElement;
  /** The side of its trigger that it is on: below it, when nothing is said. */
  from?: 'bottom' | 'top' | 'right';
}

/** The panels of `EveryPanel`, and how each one is opened and closed. */
function panelsOf(canvasElement: HTMLElement, rail: boolean): PanelCase[] {
  const canvas = within(canvasElement);
  const button = (name: string) => canvas.getByRole('button', { name });
  const text = (name: string) => canvas.getByRole('textbox', { name });
  const list = (name: string) => canvas.getByRole('combobox', { name });
  const calendar = 'flg-date-picker-popup';
  const record = button('Record');
  const panels: PanelCase[] = [
    { name: 'a menu', kind: 'flg-menu', opener: button('Below') },
    { name: 'a flipped menu', kind: 'flg-menu', opener: button('Flipped'), from: 'top' },
    {
      name: 'a context menu',
      kind: 'flg-menu',
      opener: record,
      open: () => userEvent.pointer({ keys: '[MouseRight]', target: record }),
      choose: '.flg-menu-item',
      // It opens beside the point that was pressed.
      from: 'right',
    },
    { name: 'a Popover', kind: 'flg-popover', opener: button('Share') },
    { name: 'a Select', kind: 'flg-select-listbox', opener: list('Team') },
    { name: 'a Combobox', kind: 'flg-select-listbox', opener: list('City') },
    {
      name: 'a TimePicker',
      kind: 'flg-time-list',
      opener: button('Choose time'),
      home: list('Time'),
    },
    {
      name: 'a DatePicker',
      kind: calendar,
      opener: button('Choose date'),
      choose: '[data-date="2026-12-29"]',
      home: text('Date'),
    },
    {
      name: 'a DateTimePicker',
      kind: calendar,
      opener: button('Choose date and time'),
      choose: '[data-time="09:00"]',
      home: text('Start'),
    },
    {
      name: 'a DateRangePicker',
      kind: calendar,
      opener: button('Choose dates'),
      home: text('Holiday Start date'),
    },
    {
      name: 'a MonthPicker',
      kind: calendar,
      opener: button('Choose month'),
      choose: '[data-month="2026-12"]',
      home: text('Month'),
    },
    {
      name: 'the range filter of a DataGrid',
      kind: calendar,
      opener: canvasElement.querySelector<HTMLElement>('.flg-data-grid-range-text')!,
    },
    {
      name: 'the header filter of a DataGrid',
      kind: 'flg-data-grid-filter-popover',
      opener: button('Filter Status'),
      choose: '.flg-data-grid-filter-popover-footer > button',
    },
  ];
  if (rail) {
    panels.push({
      name: 'the flyout of a Nav',
      kind: 'flg-nav-sub',
      opener: button('Design'),
      from: 'right',
    });
  }
  return panels;
}

/** A Tooltip goes where it is: it fades, in `duration-fast`, and neither slides nor shrinks. */
export const TooltipOnlyFadesOut: Story = {
  render: () => (
    // The two durations differ, so that the story knows which of them the copy takes.
    <div
      data-testid="frame"
      style={{ '--flg-duration-exit': '20s', '--flg-duration-fast': '10s' } as CSSProperties}
    >
      <Tooltip delay={0}>
        <TooltipTrigger>
          <Button variant="ghost">Copy link</Button>
        </TooltipTrigger>
        <TooltipContent>Copies the address of this page</TooltipContent>
      </Tooltip>
    </div>
  ),
  play: async ({ canvas }) => {
    const trigger = canvas.getByRole('button', { name: 'Copy link' });
    const tip = canvas.getByRole('tooltip', { hidden: true });
    for (const level of ['soft', 'lively'] as const) {
      canvas.getByTestId('frame').setAttribute('data-flg-motion', level);
      await userEvent.hover(trigger);
      await atRest(tip);
      const before = tip.getBoundingClientRect();
      await userEvent.unhover(trigger);
      await eventually(() => expect(leavingOf('flg-tooltip')).not.toBeNull());
      await expect(isShown(tip)).toBe(false);

      const copy = leavingOf('flg-tooltip')!;
      const animations = await holdLeaving(copy, END / 2);
      const style = getComputedStyle(copy);
      await expect(Number(style.opacity)).toBeGreaterThan(0);
      await expect(Number(style.opacity)).toBeLessThan(1);
      const at = copy.getBoundingClientRect();
      await expect(Math.abs(at.top - before.top)).toBeLessThanOrEqual(0.1);
      await expect(Math.abs(at.width - before.width)).toBeLessThanOrEqual(0.1);
      await holdLeaving(copy, END);
      await expect(style.opacity).toBe('0');
      await expect(style.translate).toBe('none');
      await expect(style.scale).toBe('none');
      for (const animation of animations) animation.finish();
      await eventually(() => expect(copy.isConnected).toBe(false));
    }
  },
};

/** A menu with a submenu, and next to it what a press outside lands on. */
const MenuWithSubmenu = () => (
  <div style={{ position: 'fixed', top: 8, left: 8, display: 'flex', gap: 400 }}>
    <DropdownMenu>
      <DropdownMenuTrigger variant="secondary">Project</DropdownMenuTrigger>
      <DropdownMenuContent>
        <MenuItem>Rename</MenuItem>
        <MenuSub>
          <MenuSubTrigger>Move to</MenuSubTrigger>
          <MenuSubContent>
            <MenuItem>Design</MenuItem>
          </MenuSubContent>
        </MenuSub>
      </DropdownMenuContent>
    </DropdownMenu>
    <Button variant="secondary">Elsewhere</Button>
  </div>
);

/**
 * A menu and its submenu close together, and one copy fades: that of the menu. The browser closes
 * the submenu first when it closes them, on a press outside; React closes both for an item that is
 * chosen. A submenu that closes alone has a copy of its own.
 */
export const OnlyTheOutermostLeaves: Story = {
  render: () => (
    <div style={slowly}>
      <MenuWithSubmenu />
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('OnlyTheOutermostLeaves: a press outside a menu');
    if (!real) return;
    const project = canvas.getByRole('button', { name: 'Project' });
    const open = async () => {
      await userEvent.click(project);
      const menu = canvas.getByRole('menu', { name: 'Project' });
      await atRest(menu);
      await userEvent.click(canvas.getByRole('menuitem', { name: 'Move to' }));
      const inner = canvas.getByRole('menu', { name: 'Move to' });
      await atRest(inner);
      return { menu, inner };
    };
    const outside = () => real.click(canvas.getByRole('button', { name: 'Elsewhere' }));
    const item = async () => userEvent.click(canvas.getByRole('menuitem', { name: 'Design' }));
    for (const close of [outside, item]) {
      const { menu, inner } = await open();
      await close();
      await eventually(() => expect(isShown(menu) || isShown(inner)).toBe(false));
      await eventually(() => expect(copiesOf('flg-menu')).not.toHaveLength(0));
      // One that came later would be here by now.
      await afterLayout();
      const copies = copiesOf('flg-menu');
      await expect(copies).toHaveLength(1);
      await expect(menu.nextElementSibling).toBe(copies[0]);
      for (const animation of await holdLeaving(copies[0]!, 0)) animation.finish();
      await eventually(() => expect(copiesOf('flg-menu')).toHaveLength(0));
    }

    const { menu, inner } = await open();
    canvas.getByRole('menuitem', { name: 'Design' }).focus();
    await userEvent.keyboard('{ArrowLeft}');
    await eventually(() => expect(isShown(inner)).toBe(false));
    await expect(isShown(menu)).toBe(true);
    await expect(copiesOf('flg-menu')).toHaveLength(1);
    await expect(inner.nextElementSibling).toBe(leavingOf('flg-menu'));
  },
};

/**
 * Writes down what is seen in each frame. A ResizeObserver runs after every `requestAnimationFrame`
 * of a frame and right before it is drawn, so what it reads is what is drawn; the box changes its
 * size in each frame, so that it is told of each.
 */
function watchFrames(look: () => string) {
  const frames: string[] = [];
  const box = document.createElement('div');
  Object.assign(box.style, { position: 'fixed', height: '1px' });
  document.body.append(box);
  const observer = new ResizeObserver(() => frames.push(look()));
  observer.observe(box);
  let next = 0;
  const resize = () => {
    box.style.width = box.style.width === '1px' ? '2px' : '1px';
    next = requestAnimationFrame(resize);
  };
  resize();
  const stop = () => {
    cancelAnimationFrame(next);
    observer.disconnect();
    box.remove();
  };
  return { frames, stop };
}

/**
 * When the browser closes a menu by itself, the copy cannot be shown before the menu is hidden. No
 * frame is drawn in between with neither of them on it: the menu would blink. At its real
 * durations.
 */
export const NoEmptyFrame: Story = {
  render: () => <MenuWithSubmenu />,
  play: async ({ canvas }) => {
    const real = await realUserEventFor('NoEmptyFrame: a press outside a menu, and Esc');
    if (!real) return;
    const project = canvas.getByRole('button', { name: 'Project' });
    const outside = () => real.click(canvas.getByRole('button', { name: 'Elsewhere' }));
    const escape = () => real.keyboard('{Escape}');
    for (const close of [outside, escape, outside, escape]) {
      await userEvent.click(project);
      const menu = canvas.getByRole('menu', { name: 'Project' });
      await atRest(menu);
      const { frames, stop } = watchFrames(() =>
        isShown(menu) ? 'menu' : leavingOf('flg-menu') ? 'copy' : 'nothing',
      );
      await eventually(() => expect(frames).toContain('menu'));
      await close();
      // Until the copy has come and gone.
      await eventually(() => {
        expect(frames).toContain('copy');
        expect(frames.at(-1)).toBe('nothing');
      });
      stop();
      const seen = frames.slice(0, frames.lastIndexOf('copy') + 1);
      await expect(seen, seen.join(', ')).not.toContain('nothing');
    }
  },
};

const onUnder = fn();

/** What is under a copy is there to be pressed: the copy is only a picture. */
export const PressThroughTheCopy: Story = {
  render: () => (
    <div style={{ ...slowly, position: 'fixed', top: 8, left: 8, display: 'grid', gap: 16 }}>
      <DropdownMenu>
        <DropdownMenuTrigger variant="secondary">Record</DropdownMenuTrigger>
        <DropdownMenuContent>
          {['Rename', 'Duplicate', 'Archive', 'Delete'].map((name) => (
            <MenuItem key={name}>{name}</MenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <Button onClick={onUnder}>Save</Button>
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('PressThroughTheCopy: Esc, and a press of a real mouse');
    if (!real) return;
    onUnder.mockClear();
    await userEvent.click(canvas.getByRole('button', { name: 'Record' }));
    await atRest(canvas.getByRole('menu', { name: 'Record' }));
    await real.keyboard('{Escape}');
    await eventually(() => expect(leavingOf('flg-menu')).not.toBeNull());
    const copy = leavingOf('flg-menu')!;
    await holdLeaving(copy, 0);

    // Without that, this would test nothing.
    const under = canvas.getByRole('button', { name: 'Save' });
    const [button, menu] = [under, copy].map((element) => element.getBoundingClientRect());
    await expect(menu!.top).toBeLessThan(button!.top);
    await expect(menu!.bottom).toBeGreaterThan(button!.bottom);
    await expect(menu!.right).toBeGreaterThan(button!.right);

    await real.click(under);
    await expect(onUnder).toHaveBeenCalledTimes(1);
    await expect(copy.isConnected).toBe(true);
  },
};

/**
 * A press on the trigger of a submenu that is open leaves it open. The browser closes it, and the
 * trigger shows it again before the next frame is drawn: no copy of it fades over it then, and it
 * does not come in once more.
 */
export const PressedTriggerKeepsItsSubmenu: Story = {
  render: () => (
    <div style={slowly}>
      <MenuWithSubmenu />
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('PressedTriggerKeepsItsSubmenu: a press of a real mouse');
    if (!real) return;
    await userEvent.click(canvas.getByRole('button', { name: 'Project' }));
    await atRest(canvas.getByRole('menu', { name: 'Project' }));
    const trigger = canvas.getByRole('menuitem', { name: 'Move to' });
    await real.hover(trigger);
    const submenu = await eventually(() => canvas.getByRole('menu', { name: 'Move to' }));
    await atRest(submenu);

    const states: string[] = [];
    submenu.addEventListener('beforetoggle', (event) => states.push(event.newState));
    const { frames, stop } = watchFrames(
      () => `${copiesOf('flg-menu').length} copies, opacity ${getComputedStyle(submenu).opacity}`,
    );
    await real.click(trigger);
    // Without that, this would test nothing.
    await expect(states).toEqual(['closed', 'open']);
    const pressed = frames.length;
    await eventually(() => expect(frames.length).toBeGreaterThan(pressed + 3));
    stop();
    await expect([...new Set(frames)]).toEqual(['0 copies, opacity 1']);
    await expect(isShown(submenu)).toBe(true);
  },
};

/** A grid whose first column has a menu in its cell, and a panel that the app itself shows. */
const OrderWithActions = () => (
  <div style={{ ...slowly, width: 700 }}>
    <DataGrid
      aria-label="Orders"
      data={[{ id: 'A-1', customer: 'Lumen' }]}
      rowKey="id"
      columns={[
        {
          field: 'id',
          caption: 'Order',
          width: 90,
          cell: () => (
            <div>
              <DropdownMenu>
                <DropdownMenuTrigger size="sm">Do</DropdownMenuTrigger>
                <DropdownMenuContent>
                  <MenuItem>Send the whole order to the customer again</MenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
              <div popover="manual" data-testid="note">
                Everything that has happened to this order since it was made
              </div>
            </div>
          ),
        },
        { field: 'customer', caption: 'Customer' },
      ]}
      paging={false}
    />
  </div>
);

/**
 * A column that is fitted to its content is as wide as what is in its cells. What floats over the
 * page is not in them: neither the copy of a menu that a press on the handle has just closed, nor a
 * panel that is open.
 */
export const FittedColumnLeavesOutWhatFloats: Story = {
  render: () => <OrderWithActions />,
  play: async ({ canvas, canvasElement }) => {
    const real = await realUserEventFor('FittedColumnLeavesOutWhatFloats: a double click');
    if (!real) return;
    const title = canvas.getByRole('columnheader', { name: 'Order' });
    const handle = title.querySelector<HTMLElement>('.flg-data-grid-resizer')!;
    const fit = async () => {
      await real.dblClick(handle);
      await afterLayout();
      return title.offsetWidth;
    };
    const fitted = await fit();
    await expect(fitted).not.toBe(90);

    await userEvent.click(canvas.getByRole('button', { name: 'Do' }));
    const menu = canvas.getByRole('menu', { name: 'Do' });
    await atRest(menu);
    await real.click(handle);
    await eventually(() => expect(leavingOf('flg-menu')).not.toBeNull());
    const copy = leavingOf('flg-menu')!;
    await holdLeaving(copy, 0);
    // Without that, this would test nothing.
    await expect(copy.closest('td')).toBe(canvasElement.querySelector('td'));
    await expect(copy.getBoundingClientRect().width).toBeGreaterThan(fitted);
    await expect(await fit()).toBe(fitted);
    await expect(copy.isConnected).toBe(true);

    const note = canvas.getByTestId('note');
    note.showPopover();
    await expect(note.getBoundingClientRect().width).toBeGreaterThan(fitted);
    await expect(await fit()).toBe(fitted);
  },
};

const LONG = 'Everything that has happened to this order since it was made';
/** What a cell can cut off: a box, which stays cut when the column is fitted, and words, which do not. */
const CUT = {
  box: (
    <div style={{ width: 160, overflow: 'hidden' }}>
      <div style={{ width: 300, height: 10 }} />
    </div>
  ),
  words: (
    <div style={{ width: 160, overflow: 'hidden' }}>
      <b>{LONG}</b>
    </div>
  ),
};

/** A popover in a cell that nobody has opened changes nothing in how its column is fitted. */
export const FittedColumnWithAClosedPopover: Story = {
  render: () => (
    <DataGrid
      aria-label="Orders"
      data={[{ id: 'A-1' }]}
      rowKey="id"
      columns={(['box', 'words'] as const).flatMap((name) => [
        { id: name, caption: name, width: 220, value: () => '', cell: () => CUT[name] },
        {
          id: `${name} and more`,
          caption: `${name} +`,
          width: 220,
          value: () => '',
          cell: () => (
            <>
              {CUT[name]}
              <div popover="manual">{LONG}</div>
            </>
          ),
        },
      ])}
      paging={false}
    />
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('FittedColumnWithAClosedPopover: a double click');
    if (!real) return;
    const fit = async (caption: string) => {
      const title = canvas.getByRole('columnheader', { name: caption });
      await real.dblClick(title.querySelector<HTMLElement>('.flg-data-grid-resizer')!);
      await afterLayout();
      return title.offsetWidth;
    };
    // Wider than the titles, so that the cells decide.
    const box = await fit('box');
    await expect(box).toBeLessThan(220);
    await expect(await fit('box +')).toBe(box);
    const words = await fit('words');
    await expect(words).toBeGreaterThan(300);
    await expect(await fit('words +')).toBe(words);
  },
};

/** Closed on its way in, a menu goes back from where it is drawn, and not from its full size. */
export const ClosedWhileItOpens: Story = {
  render: () => (
    <div
      style={
        {
          ...slowly,
          '--flg-duration-normal': '10s',
          position: 'fixed',
          top: 8,
          left: 8,
        } as CSSProperties
      }
    >
      <MenuWithSubmenu />
    </div>
  ),
  play: async ({ canvas }) => {
    const project = canvas.getByRole('button', { name: 'Project' });
    await userEvent.click(project);
    const menu = canvas.getByRole('menu', { name: 'Project' });
    await placed(menu);
    for (const animation of menu.getAnimations()) {
      animation.pause();
      // A fifth of the way: 60ms of the 300ms that it takes.
      animation.currentTime = 2000;
    }
    const read = (element: Element) => {
      const { opacity, scale, translate } = getComputedStyle(element);
      return { opacity, scale, translate };
    };
    const drawn = read(menu);
    // Without that, this would test nothing.
    await expect(Number(drawn.opacity)).toBeGreaterThan(0);
    await expect(Number(drawn.opacity)).toBeLessThan(1);
    await expect(drawn.scale).not.toBe('none');

    await userEvent.click(project);
    const copy = leavingOf('flg-menu')!;
    await holdLeaving(copy, 0);
    await expect(read(copy)).toEqual(drawn);
    await holdLeaving(copy, END);
    await expect(read(copy)).toEqual({ opacity: '0', scale: '0.92', translate: '0px -7px' });
  },
};

/** The colours of an item of a menu, and of all that is in it. */
const coloursOf = (menu: Element, index: number) => {
  const item = menu.querySelectorAll('.flg-menu-item')[index]!;
  return [item, ...item.querySelectorAll('*')].map((element) => {
    // The wash of a normal item is a gradient, that of a danger item a colour.
    const { backgroundColor, backgroundImage, borderTopColor, color } = getComputedStyle(element);
    const name = element.getAttribute('class') ?? element.localName;
    return `${name}: ${color} on ${backgroundColor} ${backgroundImage}, edge ${borderTopColor}`;
  });
};

/**
 * The item that is lit as a menu closes stays lit the same way in the copy, which never has the
 * focus: a danger item with the danger wash, and its icon, shortcut and key in its own colour. The
 * same with more contrast and in forced colours, which only Chromium can emulate.
 */
export const LitItemKeepsItsColours: Story = {
  render: () => (
    <div style={{ ...slowly, position: 'fixed', top: 8, left: 8 }}>
      <DropdownMenu>
        <DropdownMenuTrigger variant="secondary">File</DropdownMenuTrigger>
        <DropdownMenuContent>
          <MenuItem icon={<CopyIcon />}>
            Copy <MenuShortcut keys="mod+c" />
          </MenuItem>
          <MenuRadioGroup defaultValue="list">
            <MenuRadioItem value="list">As a list</MenuRadioItem>
          </MenuRadioGroup>
          <MenuItem variant="danger" icon={<CopyIcon />}>
            Delete <MenuShortcut>Del</MenuShortcut>
          </MenuItem>
          <MenuItem variant="danger" icon={<CopyIcon />}>
            Erase <MenuShortcut keys="mod+backspace" />
          </MenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('LitItemKeepsItsColours: Esc');
    const opener = canvas.getByRole('button', { name: 'File' });
    // Pressed from code, which moves no focus: the item still has it as the menu closes.
    const press = () => opener.click();
    const check = async (mode: string) => {
      for (const close of real ? [press, () => real.keyboard('{Escape}')] : [press]) {
        for (const name of ['Copy', 'As a list', 'Delete', 'Erase']) {
          press();
          const menu = await eventually(() => canvas.getByRole('menu', { name: 'File' }));
          await atRest(menu);
          const items = [...menu.querySelectorAll<HTMLElement>('.flg-menu-item')];
          const item = items.find((one) => one.textContent.startsWith(name))!;
          const index = items.indexOf(item);
          items.at(index - 1)!.focus();
          const unlit = coloursOf(menu, index);
          item.focus();
          const lit = coloursOf(menu, index);
          // Without that, this would test nothing.
          await expect(lit, `${mode}: ${name} is lit`).not.toEqual(unlit);

          await close();
          await eventually(() => expect(leavingOf('flg-menu')).not.toBeNull());
          await expect(coloursOf(leavingOf('flg-menu')!, index), `${mode}: ${name}`).toEqual(lit);
        }
      }
    };
    await check('as it is');

    // The Storybook UI has no `vitest/browser`, nor Esc.
    if (!real) return;
    const { cdp, server } = await import('vitest/browser');
    if (server.browser !== 'chromium') return;
    const session = cdp();
    try {
      for (const [name, value] of [
        ['prefers-contrast', 'more'],
        ['forced-colors', 'active'],
      ] as const) {
        await session.send('Emulation.setEmulatedMedia', {
          features: [
            { name: 'prefers-reduced-motion', value: 'no-preference' },
            { name, value },
          ],
        });
        await eventually(() => expect(matchMedia(`(${name}: ${value})`).matches).toBe(true));
        await check(name);
      }
    } finally {
      await restoreEmulatedMedia(session);
    }
  },
};

/** A menu that opens again while its copy still fades is there alone. */
export const ReopenedTakesTheCopyOff: Story = {
  render: () => (
    <div style={slowly}>
      <MenuWithSubmenu />
    </div>
  ),
  play: async ({ canvas }) => {
    const project = canvas.getByRole('button', { name: 'Project' });
    const press = () => userEvent.click(project);
    const real = await realUserEventFor('ReopenedTakesTheCopyOff: Esc');
    for (const close of real ? [press, () => real.keyboard('{Escape}')] : [press]) {
      await press();
      const menu = canvas.getByRole('menu', { name: 'Project' });
      await atRest(menu);
      await close();
      await eventually(() => expect(copiesOf('flg-menu')).toHaveLength(1));
      await press();
      await eventually(() => expect(isShown(menu)).toBe(true));
      await expect(copiesOf('flg-menu')).toHaveLength(0);
      // Nor does one come later.
      await afterLayout();
      await expect(copiesOf('flg-menu')).toHaveLength(0);
      await press();
    }
  },
};

/**
 * With `prefers-reduced-motion: reduce` a menu, a Tooltip and a toast are gone at once, and no copy
 * is ever on the page. With `data-flg-motion-always` on `<html>` there is one again.
 */
export const ReducedMotionLeavesNothing: Story = {
  tags: ['reduced-motion'],
  beforeEach: onlyMyToasts,
  render: () => (
    <div style={{ display: 'flex', gap: 8 }}>
      <Toaster />
      <DropdownMenu>
        <DropdownMenuTrigger variant="secondary">Project</DropdownMenuTrigger>
        <DropdownMenuContent>
          <MenuItem>Rename</MenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Tooltip delay={0}>
        <TooltipTrigger>
          <Button variant="ghost">Copy link</Button>
        </TooltipTrigger>
        <TooltipContent>Copies the address of this page</TooltipContent>
      </Tooltip>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const { cdp, server } = await import('vitest/browser');
    if (server.browser !== 'chromium') {
      console.info('ReducedMotionLeavesNothing: reduced motion can only be emulated in Chromium.');
      return;
    }
    const real = await realUserEventFor('ReducedMotionLeavesNothing: Esc');
    const project = canvas.getByRole('button', { name: 'Project' });
    const link = canvas.getByRole('button', { name: 'Copy link' });
    const tip = canvas.getByRole('tooltip', { hidden: true });
    const press = () => userEvent.click(project);
    const closeAll = async () => {
      for (const close of real ? [press, () => real.keyboard('{Escape}')] : [press]) {
        await press();
        const menu = canvas.getByRole('menu', { name: 'Project' });
        await atRest(menu);
        await close();
        await eventually(() => expect(isShown(menu)).toBe(false));
      }
      await userEvent.hover(link);
      await atRest(tip);
      await userEvent.unhover(link);
      await eventually(() => expect(isShown(tip)).toBe(false));
      toast({ title: 'Address copied', duration: Infinity });
      await settled(await canvas.findByRole('listitem'));
      toast.dismiss();
      await eventually(() => expect(canvas.queryByRole('listitem')).toBeNull());
      await afterLayout();
    };

    // Every copy that is put on the page, however shortly.
    let copies = 0;
    const observer = new MutationObserver((records) => {
      for (const node of records.flatMap((record) => [...record.addedNodes])) {
        if (node instanceof Element && node.hasAttribute('data-flg-leaving')) copies += 1;
      }
    });
    observer.observe(canvasElement, { childList: true, subtree: true });
    const page = document.documentElement;
    // The toolbar, or another story, may have put the attribute there.
    const found = page.getAttribute('data-flg-motion-always');
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      page.removeAttribute('data-flg-motion-always');
      await eventually(() =>
        expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true),
      );
      await closeAll();
      await expect(copies).toBe(0);

      page.setAttribute('data-flg-motion-always', '');
      await closeAll();
      await expect(copies).toBe(real ? 4 : 3);
    } finally {
      observer.disconnect();
      if (found === null) page.removeAttribute('data-flg-motion-always');
      else page.setAttribute('data-flg-motion-always', found);
      await restoreEmulatedMedia(session);
    }
  },
};

/** Opens a dialog that is somewhere in `page` with its trigger, and waits until it is at rest. */
const openDialog = async (page: HTMLElement, trigger: string, name: string) => {
  await userEvent.click(within(page).getByRole('button', { name: trigger }));
  const dialog = await within(page).findByRole<HTMLDialogElement>('dialog', { name });
  await settled(dialog);
  return dialog;
};
/** The copy of a dialog, and the copy of its panel in it. */
const leavingDialog = async () => {
  const copy = await eventually(() => {
    const leaving = leavingOf('flg-dialog');
    expect(leaving, 'the dialog leaves a copy').not.toBeNull();
    return leaving!;
  });
  return { copy, panel: copy.firstElementChild as HTMLElement };
};
/** Lets a copy that is held go on to its end, and waits until it is gone. */
const letGo = async (copy: HTMLElement) => {
  for (const animation of await holdLeaving(copy, END)) animation.finish();
  await eventually(() => expect(copy.isConnected).toBe(false));
};
/** Drags a movable dialog by its title. Dispatched, as a pointer that the browser does not know. */
const dragBy = (title: Element, x: number, y: number) => {
  const { left, top } = title.getBoundingClientRect();
  const send = (target: EventTarget, type: string, dx: number, dy: number) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerId: 21,
        isPrimary: true,
        pointerType: 'mouse',
        button: 0,
        buttons: type === 'pointerup' ? 0 : 1,
        clientX: left + 10 + dx,
        clientY: top + 5 + dy,
      }),
    );
  send(title, 'pointerdown', 0, 0);
  send(document, 'pointermove', x, y);
  send(document, 'pointerup', x, y);
};

/** A Dialog, and one that can be moved. Below 640px nothing can. */
const TwoDialogs = () => (
  <>
    {(['Plain', 'Movable'] as const).map((name) => (
      <Dialog key={name}>
        <DialogTrigger variant="secondary">{name}</DialogTrigger>
        <DialogContent movable={name === 'Movable'}>
          <DialogHeader>
            <DialogTitle>{name} dialog</DialogTitle>
          </DialogHeader>
          <DialogClose>Done</DialogClose>
        </DialogContent>
      </Dialog>
    ))}
  </>
);

/**
 * A Dialog closes at once, and a copy of it leaves the way it came: it fades, sinks one and a half
 * `motion-shift` and shrinks to `motion-scale`, while what is behind it clears. A movable one
 * leaves from where it was dragged to. By then the page is the user's again: it scrolls, the focus
 * is on the trigger, and what is under the copy can be pressed.
 */
export const DialogLeaves: Story = {
  parameters: { stage: 'page' },
  render: () => (
    // A page that scrolls: its scrollbar is back as soon as the dialog is closed.
    <div data-testid="frame" style={{ ...slowly, height: 3000 }}>
      <TwoDialogs />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const frame = canvas.getByTestId('frame');
    const check = async (names: string[]) => {
      for (const level of ['soft', 'lively'] as const) {
        frame.setAttribute('data-flg-motion', level);
        for (const name of names) {
          const dialog = await openDialog(canvasElement, name, `${name} dialog`);
          const real = dialog.querySelector('.flg-dialog-panel')!;
          const dragged = name === 'Movable' ? '40px 30px' : 'none';
          if (name === 'Movable') {
            dragBy(within(dialog).getByRole('heading'), 40, 30);
            await settled(dialog);
          }
          await expect(getComputedStyle(real).translate).toBe(dragged);
          const before = real.getBoundingClientRect();

          await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
          const { copy, panel } = await leavingDialog();
          const animations = await holdLeaving(copy, 0);
          await expect(animations).toHaveLength(2);
          await expect(dialog.open).toBe(false);
          await expect(document.documentElement.style.overflow).toBe('');
          const trigger = canvas.getByRole('button', { name });
          await expect(trigger).toHaveFocus();
          const { left, top, width, height } = trigger.getBoundingClientRect();
          await expect(
            trigger.contains(document.elementFromPoint(left + width / 2, top + height / 2)),
          ).toBe(true);

          const style = getComputedStyle(panel);
          const behind = getComputedStyle(copy, '::backdrop');
          await expectSamePlace(panel.getBoundingClientRect(), before, name);
          await expect([style.opacity, behind.opacity]).toEqual(['1', '1']);
          await holdLeaving(copy, END);
          await expect(style.transform).toBe(
            level === 'lively'
              ? 'matrix(0.8, 0, 0, 0.8, 0, 45)'
              : 'matrix(0.92, 0, 0, 0.92, 0, 21)',
          );
          await expect([style.opacity, behind.opacity]).toEqual(['0', '0']);
          await expect([style.translate, style.scale]).toEqual([dragged, 'none']);
          await letGo(copy);
        }
      }
    };
    // The Storybook UI has no way to set the width from here.
    const ran = await withViewport(async (viewport) => {
      await viewport.set(1280, 720);
      await check(['Plain', 'Movable']);
      return true;
    });
    if (ran !== true) await check(['Plain']);
  },
};

const sides = ['right', 'left', 'top', 'bottom'] as const;

/** A Drawer slides out over the edge it came from. Only what is behind it fades. */
export const DrawerLeavesByItsEdge: Story = {
  render: () => (
    <div data-testid="frame" style={slowly}>
      {sides.map((side) => (
        <Drawer key={side}>
          <DrawerTrigger variant="secondary">{side}</DrawerTrigger>
          <DrawerContent side={side}>
            <DrawerTitle>Invoice details</DrawerTitle>
            <DrawerClose>Done</DrawerClose>
          </DrawerContent>
        </Drawer>
      ))}
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    for (const level of ['soft', 'lively'] as const) {
      canvas.getByTestId('frame').setAttribute('data-flg-motion', level);
      for (const side of sides) {
        const dialog = await openDialog(canvasElement, side, 'Invoice details');
        const before = dialog.querySelector('.flg-drawer-panel')!.getBoundingClientRect();
        await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
        const { copy, panel } = await leavingDialog();
        await expect(dialog.open).toBe(false);

        await holdLeaving(copy, 0);
        const style = getComputedStyle(panel);
        const behind = getComputedStyle(copy, '::backdrop');
        await expectSamePlace(panel.getBoundingClientRect(), before, side);
        await expect([style.opacity, behind.opacity]).toEqual(['1', '1']);
        await holdLeaving(copy, END / 2);
        await expect(style.opacity).toBe('1');
        await holdLeaving(copy, END);
        // All of it is past the edge, and 16px more, for its shadow.
        const { m41, m42 } = new DOMMatrixReadOnly(style.transform);
        const x = { right: 1, left: -1, top: 0, bottom: 0 }[side] * (before.width + 16);
        const y = { right: 0, left: 0, top: -1, bottom: 1 }[side] * (before.height + 16);
        await expect(Math.abs(m41 - x), `${side}: x is ${m41}`).toBeLessThanOrEqual(0.1);
        await expect(Math.abs(m42 - y), `${side}: y is ${m42}`).toBeLessThanOrEqual(0.1);
        await expect([style.opacity, behind.opacity]).toEqual(['1', '0']);
        await letGo(copy);
      }
    }
  },
};

/** Closed on its way in, a Dialog and a Drawer go back from where they are drawn. */
export const DialogClosedWhileItOpens: Story = {
  render: () => (
    <div style={{ ...slowly, '--flg-duration-normal': '10s' } as CSSProperties}>
      <TwoDialogs />
      <Drawer>
        <DrawerTrigger variant="secondary">Drawer</DrawerTrigger>
        <DrawerContent>
          <DrawerTitle>Drawer dialog</DrawerTitle>
          <DrawerClose>Done</DrawerClose>
        </DrawerContent>
      </Drawer>
    </div>
  ),
  play: async ({ canvas }) => {
    const read = (dialog: Element) => {
      const { opacity, transform, translate, scale } = getComputedStyle(dialog.firstElementChild!);
      const behind = getComputedStyle(dialog, '::backdrop').opacity;
      return { opacity, transform, translate, scale, behind };
    };
    const check = async (names: string[]) => {
      for (const name of names) {
        await userEvent.click(canvas.getByRole('button', { name }));
        const dialog = canvas.getByRole<HTMLDialogElement>('dialog', { name: `${name} dialog` });
        // Its backdrop, and what moves of its panel.
        const count = name === 'Drawer' ? 2 : 3;
        await eventually(() => expect(dialog.getAnimations({ subtree: true })).toHaveLength(count));
        if (name === 'Movable') dragBy(within(dialog).getByRole('heading'), 40, 30);
        for (const animation of dialog.getAnimations({ subtree: true })) {
          animation.pause();
          animation.currentTime = 1000;
        }
        const drawn = read(dialog);
        // Without that, this would test nothing.
        await expect(drawn.transform).not.toBe('none');
        await expect(drawn.translate).toBe(name === 'Movable' ? '40px 30px' : 'none');
        await expect(Number(drawn.behind)).toBeGreaterThan(0);
        await expect(Number(drawn.behind)).toBeLessThan(1);

        await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
        const { copy } = await leavingDialog();
        await holdLeaving(copy, 0);
        await expect({ name, ...read(copy) }).toEqual({ name, ...drawn });
        await holdLeaving(copy, END);
        await expect(read(copy).translate).toBe(drawn.translate);
        await expect(read(copy).behind).toBe('0');
        await letGo(copy);
      }
    };
    const ran = await withViewport(async (viewport) => {
      await viewport.set(1280, 720);
      await check(['Plain', 'Movable', 'Drawer']);
      return true;
    });
    if (ran !== true) await check(['Plain', 'Drawer']);
  },
};

/**
 * What was typed, chosen and scrolled in a Dialog is in its copy, whether the app closes it or a
 * `<form method="dialog">`, which the browser closes by itself. The radio of the page that has the
 * same name keeps its mark.
 */
export const CopyKeepsWhatWasTyped: Story = {
  render: () => (
    <div style={slowly}>
      <RadioGroup aria-label="Plan of the page" name="plan" defaultValue="page">
        <Radio value="page">As it is</Radio>
      </RadioGroup>
      <Dialog>
        <DialogTrigger variant="secondary">Edit</DialogTrigger>
        <DialogContent>
          <DialogTitle>Edit the plan</DialogTitle>
          <form method="dialog">
            <Input aria-label="Name" />
            <RadioGroup aria-label="Plan" name="plan" defaultValue="month">
              <Radio value="month">By month</Radio>
              <Radio value="year">By year</Radio>
            </RadioGroup>
            <Checkbox indeterminate>All the seats</Checkbox>
            <div data-testid="terms" style={{ height: 60, overflow: 'auto' }}>
              <div style={{ height: 400 }}>Terms</div>
            </div>
            <Button type="submit">Save</Button>
          </form>
          <DialogClose>Cancel</DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    for (const close of ['Cancel', 'Save']) {
      const dialog = await openDialog(canvasElement, 'Edit', 'Edit the plan');
      const inside = within(dialog);
      await userEvent.type(inside.getByRole('textbox', { name: 'Name' }), 'Half a na');
      await userEvent.click(inside.getByRole('radio', { name: 'By year' }));
      inside.getByTestId('terms').scrollTop = 120;
      await userEvent.click(inside.getByRole('button', { name: close }));
      const { copy } = await leavingDialog();
      await expect(dialog.open).toBe(false);

      const of = <T extends Element>(selector: string) => copy.querySelector<T>(selector)!;
      await expect(of<HTMLInputElement>('.flg-input input').value).toBe('Half a na');
      await expect(of<HTMLInputElement>('[value="year"]').checked).toBe(true);
      await expect(of<HTMLInputElement>('[value="month"]').checked).toBe(false);
      await expect(of<HTMLInputElement>('[type="checkbox"]').indeterminate).toBe(true);
      await expect(of('[data-testid="terms"]').scrollTop).toBe(120);
      await expect(canvas.getByRole('radio', { name: 'As it is' })).toBeChecked();
      await expect(copiesOf('flg-dialog')).toHaveLength(1);
      await letGo(copy);
    }
  },
};

/**
 * A menu, a tooltip and a list that are closed in a Dialog are in its DOM all the same. None of
 * them comes up in the copy, and the 1500 options of the list do not stand in its way.
 */
export const ClosedMenusStayClosed: Story = {
  render: () => (
    <div style={slowly}>
      <Dialog>
        <DialogTrigger variant="secondary">Edit</DialogTrigger>
        <DialogContent>
          <DialogTitle>Edit the order</DialogTitle>
          <DropdownMenu>
            <DropdownMenuTrigger variant="secondary">More</DropdownMenuTrigger>
            <DropdownMenuContent>
              <MenuItem>Archive</MenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Tooltip>
            <TooltipTrigger>
              <Button variant="ghost">Copy link</Button>
            </TooltipTrigger>
            <TooltipContent>Copies the address of this order</TooltipContent>
          </Tooltip>
          <Select aria-label="Customer" defaultValue="1">
            {Array.from({ length: 1500 }, (_, index) => (
              <SelectItem key={index} value={String(index)}>
                Customer {index}
              </SelectItem>
            ))}
          </Select>
          <DialogClose>Done</DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const dialog = await openDialog(canvasElement, 'Edit', 'Edit the order');
    // Without that, this would test nothing.
    await expect(dialog.querySelectorAll('.flg-menu-item').length).toBeGreaterThan(1500);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    const { copy } = await leavingDialog();
    const popups = [...copy.querySelectorAll('[popover], .flg-menu-item')];
    await expect(popups).not.toHaveLength(0);
    await expect(popups.filter((one) => one.getClientRects().length > 0)).toEqual([]);
  },
};

/** Two tabs, and a page that is hidden, with something open on each. */
function PagesThatGo() {
  const [tab, setTab] = useState('details');
  const [hidden, setHidden] = useState(false);
  return (
    <div style={slowly}>
      <Tabs value={tab} onValueChange={setTab}>
        <TabsList aria-label="Order">
          <TabsTrigger value="details">Details</TabsTrigger>
          <TabsTrigger value="history">History</TabsTrigger>
        </TabsList>
        <TabsContent value="details">
          <Popover>
            <PopoverTrigger variant="secondary">Share</PopoverTrigger>
            <PopoverContent aria-label="Share">Send the link to someone</PopoverContent>
          </Popover>
          <Tooltip delay={0}>
            <TooltipTrigger>
              <Button onClick={() => setTab('history')}>Next</Button>
            </TooltipTrigger>
            <TooltipContent>What happened to the order</TooltipContent>
          </Tooltip>
        </TabsContent>
        <TabsContent value="history">Sent on Monday</TabsContent>
      </Tabs>
      <div hidden={hidden}>
        <Dialog>
          <DialogTrigger variant="secondary">Edit</DialogTrigger>
          <DialogContent>
            <DialogTitle>Edit the name</DialogTitle>
            <Button onClick={() => setHidden(true)}>Hide the page</Button>
            <DialogClose>Done</DialogClose>
          </DialogContent>
        </Dialog>
      </div>
    </div>
  );
}

/**
 * What the app hides together with the page it is on goes with that page, although it is still open
 * for a moment. It leaves no copy then: there is no place left that one could fade at.
 */
export const HiddenWithItsPage: Story = {
  render: () => <PagesThatGo />,
  play: async ({ canvas, canvasElement }) => {
    /** A copy would stay for ten seconds. One that came later would be here after two frames. */
    const expectNoCopy = async (kind: string) => {
      await afterLayout();
      await expect(copiesOf(kind)).toHaveLength(0);
    };
    const dialog = await openDialog(canvasElement, 'Edit', 'Edit the name');
    within(dialog).getByRole('button', { name: 'Hide the page' }).click();
    await eventually(() => expect(dialog.getClientRects()).toHaveLength(0));
    await expect(dialog.open).toBe(true);
    within(dialog).getByRole('button', { name: 'Done', hidden: true }).click();
    await eventually(() => expect(dialog.open).toBe(false));
    await expectNoCopy('flg-dialog');

    const real = await realUserEventFor('a press on another tab, and Enter on a button');
    if (!real) return;
    const [details, history] = canvas.getAllByRole('tab');
    const share = canvas.getByRole('button', { name: 'Share' });
    await real.click(share);
    const popover = await canvas.findByRole('dialog', { name: 'Share' });
    await atRest(popover);
    // The tab changes as it is pressed, and the browser closes the popover as it is let go.
    await real.click(history!, { delay: 150 });
    await eventually(() => expect(history).toHaveAttribute('aria-selected', 'true'));
    await eventually(() => expect(isShown(popover)).toBe(false));
    await expectNoCopy('flg-popover');

    await real.click(details!);
    share.focus();
    const tip = canvas.getByRole('tooltip', { hidden: true });
    await real.keyboard('{Tab}');
    await expect(canvas.getByRole('button', { name: 'Next' })).toHaveFocus();
    await atRest(tip);
    await real.keyboard('{Enter}');
    await eventually(() => expect(history).toHaveAttribute('aria-selected', 'true'));
    await eventually(() => expect(isShown(tip)).toBe(false));
    await expectNoCopy('flg-tooltip');
  },
};

/** What an app can bring its content in with. Each way starts when its element is new on the page. */
const entrances = `
  @keyframes leaving-story-in { from { opacity: 0; translate: 0 20px; } }
  .leaving-story-in { animation: leaving-story-in 10s linear; }
  .leaving-story-after { animation: leaving-story-in 10s linear 10s both; }
  .leaving-story-start { transition: opacity 10s linear, translate 10s linear; }
  @starting-style { .leaving-story-start { opacity: 0; translate: 0 20px; } }
`;
const Entering = () => (
  <>
    <style>{entrances}</style>
    <p className="leaving-story-in">Keyframes</p>
    <p className="leaving-story-after">Keyframes that wait for the ones above</p>
    <p className="leaving-story-start">A transition from a starting style</p>
    <Spinner />
  </>
);

/**
 * An app brings the content of a panel in with an animation of its own. Its elements are new in the
 * copy, and yet nothing starts again there: it fades as it was drawn, whether the content was in or
 * still on its way. What has no end goes on: a Spinner turns.
 */
export const ContentComesInOnce: Story = {
  render: () => (
    <div style={slowly}>
      <Dialog>
        <DialogTrigger variant="secondary">Dialog</DialogTrigger>
        <DialogContent>
          <DialogTitle>Order</DialogTitle>
          <Entering />
          <DialogClose>Done</DialogClose>
        </DialogContent>
      </Dialog>
      <Popover>
        <PopoverTrigger variant="secondary">Popover</PopoverTrigger>
        <PopoverContent aria-label="Order">
          <Entering />
        </PopoverContent>
      </Popover>
    </div>
  ),
  play: async ({ canvas }) => {
    const textsOf = (panel: Element) => [...panel.querySelectorAll<HTMLElement>('p')];
    const look = (panel: Element) =>
      textsOf(panel).map((text) => {
        const { opacity, translate } = getComputedStyle(text);
        return { text: text.textContent, opacity, translate };
      });
    for (const name of ['Dialog', 'Popover']) {
      for (const come of [END * 2, END / 2]) {
        const trigger = canvas.getByRole('button', { name });
        await userEvent.click(trigger);
        const panel = await canvas.findByRole('dialog', { name: 'Order' });
        const entering = await eventually(() => {
          const found = textsOf(panel).map((text) => text.getAnimations());
          expect(found.map((some) => some.length)).toEqual([1, 1, 2]);
          return found.flat();
        });
        for (const one of entering) {
          one.pause();
          one.currentTime = come;
        }
        const drawn = look(panel);
        const seen = drawn.map(({ opacity }) => Number(opacity));
        // Without that, this would test nothing.
        if (come === END * 2) await expect(seen).toEqual([1, 1, 1]);
        else for (const opacity of seen) await expect(opacity).toBeLessThan(1);

        (name === 'Dialog' ? within(panel).getByRole('button', { name: 'Done' }) : trigger).click();
        const kind = `flg-${name.toLowerCase()}`;
        const copy = await eventually(() => {
          expect(leavingOf(kind)).not.toBeNull();
          return leavingOf(kind)!;
        });
        await expect(look(copy)).toEqual(drawn);
        await afterLayout();
        await expect(look(copy)).toEqual(drawn);
        const [turning] = copy.querySelector('.flg-spinner > svg')!.getAnimations();
        await expect(turning!.playState).toBe('running');
        await letGo(copy);
      }
    }
  },
};

/** Settings that all change at once: each has something that slides or folds. */
function ChangesInside() {
  const [changed, setChanged] = useState(false);
  return (
    // So long that an accordion is still under way after several frames of seconds each.
    <div style={{ ...slowly, '--flg-duration-normal': '60s' } as CSSProperties}>
      <Dialog>
        <DialogTrigger variant="secondary">Settings</DialogTrigger>
        <DialogContent>
          <DialogTitle>All settings</DialogTitle>
          <Button onClick={() => setChanged(!changed)}>Change all</Button>
          <Tabs value={changed ? 'mail' : 'you'}>
            <TabsList aria-label="About">
              <TabsTrigger value="you">You</TabsTrigger>
              <TabsTrigger value="mail">Mail and calls</TabsTrigger>
            </TabsList>
          </Tabs>
          <SegmentedControl aria-label="Show" value={changed ? 'week' : 'day'}>
            <SegmentedControlItem value="day">Day</SegmentedControlItem>
            <SegmentedControlItem value="week">The whole week</SegmentedControlItem>
          </SegmentedControl>
          <Accordion type="single" value={changed ? 'more' : 'less'}>
            <AccordionItem value="more">
              <AccordionTrigger>More</AccordionTrigger>
              <AccordionContent>
                <div style={{ height: 100 }}>What there is to say.</div>
              </AccordionContent>
            </AccordionItem>
            <AccordionItem value="less">
              <AccordionTrigger>Less</AccordionTrigger>
              <AccordionContent>
                <div style={{ height: 40 }}>In short.</div>
              </AccordionContent>
            </AccordionItem>
          </Accordion>
          <Nav aria-label="Pages">
            <NavGroup label="Team" open={changed}>
              <NavItem href="#members">Members</NavItem>
              <NavItem href="#holidays">Holidays</NavItem>
            </NavGroup>
          </Nav>
          <p data-testid="below">They are saved as you go.</p>
          <DialogClose>Done</DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  );
}

/**
 * A Dialog closes while things slide and fold in it. In the copy each of them stands where it was
 * drawn, and so does all that is below them.
 */
export const StandsStillInside: Story = {
  render: () => <ChangesInside />,
  play: async ({ canvasElement }) => {
    const finishAll = (dialog: Element) => {
      for (const one of dialog.getAnimations({ subtree: true })) one.finish();
    };
    const placesOf = (dialog: Element) => ({
      panel: dialog.firstElementChild!.getBoundingClientRect(),
      mark: dialog.querySelector('.flg-sliding-mark > span')!.getBoundingClientRect(),
      item: dialog.querySelector('.flg-accordion-item')!.getBoundingClientRect(),
      links: dialog.querySelector('.flg-nav-sub')!.getBoundingClientRect(),
      below: dialog.querySelector('[data-testid="below"]')!.getBoundingClientRect(),
    });
    const barOf = (dialog: Element) => {
      const { translate, width } = getComputedStyle(
        dialog.querySelector('[role="tab"][aria-selected="true"]')!,
        '::after',
      );
      return [...translate.split(' '), width].map((part) => Math.round(parseFloat(part)));
    };
    for (const what of ['opens', 'closes']) {
      const trigger = within(canvasElement).getByRole('button', { name: 'Settings' });
      await userEvent.click(trigger);
      const dialog = await within(canvasElement).findByRole('dialog', { name: 'All settings' });
      finishAll(dialog);
      const change = within(dialog).getByRole('button', { name: 'Change all' });
      const item = dialog.querySelector<HTMLElement>('.flg-accordion-item')!;
      const stood = item.offsetHeight;
      change.click();
      // The browser does not hand out what folds the item, so this one cannot be stopped.
      await eventually(() => expect(Math.abs(item.offsetHeight - stood)).toBeGreaterThan(5));
      const links = dialog.querySelector('.flg-nav-sub')!;
      const [fold] = links.getAnimations();
      const moving = dialog.getAnimations({ subtree: true });
      for (const one of moving) {
        one.pause();
        one.currentTime = 15_000;
      }
      // Without that, this would test nothing.
      await expect(fold).toBeDefined();
      const full = links.scrollHeight;
      await expect(links.getBoundingClientRect().height).toBeGreaterThan(5);
      await expect(links.getBoundingClientRect().height).toBeLessThan(full - 5);

      const before = placesOf(dialog);
      const bar = barOf(dialog);
      flushSync(() => within(dialog).getByRole('button', { name: 'Done' }).click());
      const copy = leavingOf('flg-dialog')!;
      const places = placesOf(copy);
      for (const name of ['panel', 'mark', 'item', 'links', 'below'] as const) {
        await expectSamePlace(places[name], before[name], `${name}, as all ${what}`, 0.5);
      }
      await expect(barOf(copy)).toEqual(bar);
      // One item opens as the other closes, and what is in them can still be seen.
      for (const text of ['What there is to say.', 'In short.']) {
        const content = within(copy).getByText(text, { ignore: false });
        await expect(content.checkVisibility(), text).toBe(true);
      }
      await afterLayout();
      await holdLeaving(copy, 0);
      for (const name of ['panel', 'mark', 'item', 'links', 'below'] as const) {
        await expectSamePlace(placesOf(copy)[name], before[name], `${name}, later`, 0.5);
      }
      await letGo(copy);
      await expect(document.querySelector('[data-folding]')).toBeNull();
    }
  },
};

/** A Dialog that opens again in the frame in which it closed is there alone, and is a new one. */
export const ReopenedAtOnce: Story = {
  render: () => (
    <div style={slowly}>
      <Dialog>
        <DialogTrigger variant="secondary">Edit</DialogTrigger>
        <DialogContent>
          <DialogTitle>Edit the name</DialogTitle>
          <Input aria-label="Name" />
          <DialogClose>Cancel</DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const trigger = canvas.getByRole('button', { name: 'Edit' });
    const dialog = await openDialog(canvasElement, 'Edit', 'Edit the name');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Name' }), 'Half a na');
    // Pressed from code. React renders in a microtask, which each `await` lets go first, so both
    // presses are in one task, and no frame is drawn between them.
    within(dialog).getByRole('button', { name: 'Cancel' }).click();
    await Promise.resolve();
    const closed = { open: dialog.open, copies: copiesOf('flg-dialog').length };
    trigger.click();
    await Promise.resolve();
    const again = { open: dialog.open, copies: copiesOf('flg-dialog').length };
    await expect(closed).toEqual({ open: false, copies: 1 });
    await expect(again).toEqual({ open: true, copies: 0 });
    await expect(within(dialog).getByRole('textbox', { name: 'Name' })).toHaveValue('');
    // Nor does one come later.
    await afterLayout();
    await expect(copiesOf('flg-dialog')).toHaveLength(0);
  },
};

/** A Dialog that is on the page only while it is open, with an element around it that goes too. */
function EditedInPlace() {
  const [editing, setEditing] = useState(false);
  return (
    <div data-testid="frame" style={slowly}>
      <Button onClick={() => setEditing(true)}>Edit</Button>
      {editing ? (
        <div>
          <Dialog open onOpenChange={setEditing}>
            <DialogContent>
              <DialogTitle>Edit the name</DialogTitle>
              <form method="dialog">
                <Button type="submit">Save</Button>
              </form>
              <DialogClose>Done</DialogClose>
            </DialogContent>
          </Dialog>
        </div>
      ) : null}
    </div>
  );
}

/**
 * A Dialog that the app takes out while it is open, with all that is around it, leaves a copy as
 * well: at the end of the nearest element around it that is still on the page. Save is a
 * `<form method="dialog">`: the browser closes the dialog, and its copy is on the page by the time
 * the app takes out what is around it.
 */
export const UnmountedWhileOpen: Story = {
  render: () => <EditedInPlace />,
  play: async ({ canvas, canvasElement }) => {
    const error = spyOn(console, 'error');
    try {
      for (const close of ['Done', 'Save']) {
        const dialog = await openDialog(canvasElement, 'Edit', 'Edit the name');
        const before = dialog.querySelector('.flg-dialog-panel')!.getBoundingClientRect();
        await userEvent.click(within(dialog).getByRole('button', { name: close }));
        await eventually(() => expect(dialog.isConnected).toBe(false));
        const { copy, panel } = await leavingDialog();
        await expect(copy.parentElement, close).toBe(canvas.getByTestId('frame'));
        await expect(copiesOf('flg-dialog')).toHaveLength(1);
        await expect(canvas.getByRole('button', { name: 'Edit' })).toHaveFocus();
        await holdLeaving(copy, 0);
        await expectSamePlace(panel.getBoundingClientRect(), before, 'the panel');
        await letGo(copy);
        await expect(copiesOf('flg-dialog')).toHaveLength(0);
      }
      await expect(error).not.toHaveBeenCalled();
    } finally {
      error.mockRestore();
    }
  },
};

/** A row with a Popover, which the app takes out as a whole. */
function FilteredInPlace() {
  const [filtering, setFiltering] = useState(true);
  return (
    <div data-testid="frame" style={{ ...slowly, height: 400 }}>
      <Button onClick={() => setFiltering(false)}>Done</Button>
      {filtering ? (
        <div data-testid="row">
          <Popover>
            <PopoverTrigger variant="secondary">Filter</PopoverTrigger>
            <PopoverContent aria-label="Filter">
              <textarea aria-label="Words" rows={2} defaultValue={'a\nb\nc\nd\ne\nf'} />
            </PopoverContent>
          </Popover>
        </div>
      ) : null}
    </div>
  );
}

/**
 * When the browser closes a panel, on a press outside, the app can take out what is around it while
 * the copy fades there. The copy is put back at the nearest element that is left, and goes on from
 * where it was.
 */
export const OutlivesWhatIsAroundIt: Story = {
  render: () => <FilteredInPlace />,
  play: async ({ canvas }) => {
    const real = await realUserEventFor('OutlivesWhatIsAroundIt: a press of a real mouse outside');
    if (!real) return;
    await userEvent.click(canvas.getByRole('button', { name: 'Filter' }));
    const panel = await canvas.findByRole('dialog', { name: 'Filter' });
    await atRest(panel);
    within(panel).getByRole('textbox', { name: 'Words' }).scrollTop = 20;
    const before = panel.getBoundingClientRect();
    await real.click(canvas.getByTestId('frame'));
    await eventually(() => expect(leavingOf('flg-popover')).not.toBeNull());
    const copy = leavingOf('flg-popover')!;
    const row = canvas.getByTestId('row');
    await expect(row.contains(copy)).toBe(true);
    await holdLeaving(copy, 1000);

    canvas.getByRole('button', { name: 'Done' }).click();
    await eventually(() => expect(row.isConnected).toBe(false));
    await expect(copiesOf('flg-popover')).toEqual([copy]);
    await expect(copy.parentElement).toBe(canvas.getByTestId('frame'));
    await expect(isShown(copy)).toBe(true);
    await expect(copy.querySelector('textarea')!.scrollTop).toBe(20);
    const [fade] = copy.getAnimations();
    await expect(fade!.currentTime).toBeGreaterThanOrEqual(1000);
    await holdLeaving(copy, 0);
    await expectSamePlace(copy.getBoundingClientRect(), before, 'the panel');
    await letGo(copy);
  },
};

const never = new Promise<never>(() => {});
/** Waits for something that never comes, so that the `<Suspense>` around it shows its fallback. */
const Waiting = () => use(never);

/** Two pages with a panel each. The app keeps them, and hides them as a whole. */
function HiddenInPlace() {
  const [hidden, setHidden] = useState(false);
  return (
    <div data-testid="frame" style={{ ...slowly, height: 400 }}>
      <Button onClick={() => setHidden(!hidden)}>Next</Button>
      <Activity mode={hidden ? 'hidden' : 'visible'}>
        <div data-testid="kept">
          <Dialog>
            <DialogTrigger variant="secondary">Edit</DialogTrigger>
            <DialogContent>
              <DialogTitle>Edit the name</DialogTitle>
              <DialogClose>Done</DialogClose>
            </DialogContent>
          </Dialog>
        </div>
      </Activity>
      <Suspense fallback="Loading">
        <div data-testid="waiting">
          <Popover>
            <PopoverTrigger variant="secondary">Filter</PopoverTrigger>
            <PopoverContent aria-label="Filter">
              <Button>Apply</Button>
            </PopoverContent>
          </Popover>
        </div>
        {hidden ? <Waiting /> : null}
      </Suspense>
    </div>
  );
}

/**
 * An app may keep the page that a panel is on, and only hide it: in an `<Activity>`, or behind the
 * fallback of a `<Suspense>`. The copy that fades there goes on as well, outside of what is hidden.
 */
export const OutlivesWhatIsHidden: Story = {
  render: () => <HiddenInPlace />,
  play: async ({ canvas, canvasElement }) => {
    const next = canvas.getByRole('button', { name: 'Next' });
    /** Hides the pages, looks at the copy that was on one of them, and shows them again. */
    const outlives = async (copy: HTMLElement, page: HTMLElement, panel = copy) => {
      await expect(page).toContainElement(copy);
      await holdLeaving(copy, 0);
      const before = panel.getBoundingClientRect();
      await holdLeaving(copy, 1000);
      next.click();
      await eventually(() => expect(page).not.toBeVisible());
      await expect(page.isConnected).toBe(true);
      await expect(copy.parentElement).toBe(canvas.getByTestId('frame'));
      await expect(isShown(copy)).toBe(true);
      const times = leavesOf(copy).map((one) => one.currentTime);
      await expect(times).not.toHaveLength(0);
      for (const time of times) await expect(time).toBeGreaterThanOrEqual(1000);
      await holdLeaving(copy, 0);
      await expectSamePlace(panel.getBoundingClientRect(), before, 'the panel');
      await letGo(copy);
      next.click();
      await eventually(() => expect(page).toBeVisible());
    };

    const dialog = await openDialog(canvasElement, 'Edit', 'Edit the name');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Done' }));
    const { copy, panel } = await leavingDialog();
    await outlives(copy, canvas.getByTestId('kept'), panel);

    const filter = canvas.getByRole('button', { name: 'Filter' });
    await userEvent.click(filter);
    await atRest(await canvas.findByRole('dialog', { name: 'Filter' }));
    filter.click();
    await eventually(() => expect(leavingOf('flg-popover')).not.toBeNull());
    await outlives(leavingOf('flg-popover')!, canvas.getByTestId('waiting'));
  },
};

/** An order that asks before it is deleted. To delete it closes the question and the order. */
function AskedInside({ kind }: { kind: 'Dialog' | 'Drawer' }) {
  const [open, setOpen] = useState(false);
  const question = (
    <Dialog>
      <DialogTrigger variant="danger">Delete</DialogTrigger>
      <DialogContent size="sm">
        <DialogTitle>Delete the order?</DialogTitle>
        <DialogClose>Keep it</DialogClose>
        <DialogClose onClick={() => setOpen(false)}>Delete it</DialogClose>
      </DialogContent>
    </Dialog>
  );
  if (kind === 'Drawer') {
    return (
      <Drawer open={open} onOpenChange={setOpen}>
        <DrawerTrigger variant="secondary">Drawer</DrawerTrigger>
        <DrawerContent>
          <DrawerTitle>Order</DrawerTitle>
          {question}
        </DrawerContent>
      </Drawer>
    );
  }
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger variant="secondary">Dialog</DialogTrigger>
      <DialogContent>
        <DialogTitle>Order</DialogTitle>
        {question}
      </DialogContent>
    </Dialog>
  );
}

/**
 * A question inside a Dialog, or a Drawer, that closes together with it is gone at once. One copy
 * fades, that of the one around it, and nothing of the question is drawn in it. When the question
 * closes alone, the copy is its own.
 */
export const NestedDialogsLeaveAsOne: Story = {
  render: () => (
    <div style={slowly}>
      <AskedInside kind="Dialog" />
      <AskedInside kind="Drawer" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    for (const kind of ['Dialog', 'Drawer'] as const) {
      const outer = await openDialog(canvasElement, kind, 'Order');
      const inner = await openDialog(outer, 'Delete', 'Delete the order?');
      await userEvent.click(within(inner).getByRole('button', { name: 'Keep it' }));
      const { copy: question } = await leavingDialog();
      await afterLayout();
      await expect(copiesOf('flg-dialog')).toEqual([question]);
      await expect(inner.nextElementSibling).toBe(question);
      await expect({ outer: outer.open, inner: inner.open }).toEqual({ outer: true, inner: false });
      await letGo(question);

      await openDialog(outer, 'Delete', 'Delete the order?');
      await userEvent.click(within(inner).getByRole('button', { name: 'Delete it' }));
      const { copy } = await leavingDialog();
      await expect(outer.open || inner.open).toBe(false);
      // One that came later would be here by now.
      await afterLayout();
      await expect(copiesOf('flg-dialog')).toEqual([copy]);
      await expect(outer.nextElementSibling).toBe(copy);
      // The place of the question is still there, for the CSS that counts elements.
      const nested = [...copy.querySelectorAll(':scope .flg-dialog, :scope .flg-dialog *')];
      await expect(nested).not.toHaveLength(0);
      await expect(nested.filter((one) => one.getClientRects().length > 0)).toEqual([]);
      await letGo(copy);
    }
  },
};

/**
 * A toast that shows as a Dialog closes goes back to the page, above the copy: under it, it would
 * be blurred until the copy is gone. Closed by the app, by the browser, and taken out while it is
 * open. Not so for one that the browser closed and the app takes out for that: its copy is put back
 * last, and is above.
 */
export const ToastsStayAboveTheCopy: Story = {
  beforeEach: onlyMyToasts,
  render: () => (
    <div style={slowly}>
      <Toaster />
      <Dialog>
        <DialogTrigger variant="secondary">Rename</DialogTrigger>
        <DialogContent>
          <DialogTitle>Rename the order</DialogTitle>
          <form method="dialog">
            <Button type="submit">Save</Button>
          </form>
          <DialogClose>Cancel</DialogClose>
        </DialogContent>
      </Dialog>
      <EditedInPlace />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    toast.success({ title: 'Saved', duration: Infinity });
    for (const [trigger, name, close] of [
      ['Rename', 'Rename the order', 'Cancel'],
      ['Rename', 'Rename the order', 'Save'],
      ['Edit', 'Edit the name', 'Done'],
    ] as const) {
      const dialog = await openDialog(canvasElement, trigger, name);
      await eventually(() => expect(within(dialog).getByText('Saved')).toBeVisible());
      await userEvent.click(within(dialog).getByRole('button', { name: close }));
      const { copy } = await leavingDialog();
      const text = await eventually(() => {
        const found = canvas.getByText('Saved');
        expect(found.closest('.flg-toaster')!.matches(':popover-open')).toBe(true);
        return found;
      });
      // The copy covers the window, so were it above the toast, it would be found there.
      copy.inert = false;
      copy.style.pointerEvents = 'auto';
      const { left, top } = text.getBoundingClientRect();
      const { x, y } = canvas.getByRole('button', { name: trigger }).getBoundingClientRect();
      await expect(copy.contains(document.elementFromPoint(x + 5, y + 5))).toBe(true);
      await expect(document.elementFromPoint(left + 5, top + 5), close).toBe(text);
      await letGo(copy);
    }
  },
};

const toastCorners = ['bottom-right', 'bottom-left', 'top-center'] as const;

/** One Toaster that moves to the corner of the button that is pressed, and shows three toasts. */
function ThreeToasts() {
  const [position, setPosition] = useState<(typeof toastCorners)[number]>('bottom-right');
  return (
    <>
      <Toaster position={position} />
      {toastCorners.map((corner) => (
        <Button
          key={corner}
          variant="secondary"
          onClick={() => {
            setPosition(corner);
            toast({ id: 'one', title: 'Report sent', duration: Infinity });
            toast.error({
              id: 'two',
              title: 'Could not send the invoice',
              description: 'Check the connection, then try again.',
              duration: Infinity,
            });
            toast.success({ id: 'three', title: 'Order saved', duration: Infinity });
          }}
        >
          {corner}
        </Button>
      ))}
    </>
  );
}

/** Presses the button of a corner, and waits for its toasts: in the order of the screen. */
const showToasts = async (page: HTMLElement, corner: string) => {
  await userEvent.click(within(page).getByRole('button', { name: corner }));
  return eventually(() => {
    const toasts = within(page).getAllByRole('listitem');
    expect(toasts).toHaveLength(3);
    // They have begun to slide in: each fades, moves and grows.
    for (const one of toasts) expect(one.getAnimations()).toHaveLength(3);
    return toasts;
  });
};
/** The copy of each toast that leaves, by its title. */
const leavingToast = (title: string) => {
  const copies = copiesOf('flg-toaster').filter(
    (copy) => copy.querySelector('.flg-toast-title')!.textContent === title,
  );
  expect(copies, `the copies of ${title}`).toHaveLength(1);
  return { copy: copies[0]!, row: copies[0]!.querySelector('.flg-toast')! };
};
/** What moves a toast to another place: not what slides it in, which is a transition. */
const glidesOf = (one: Element) =>
  one.getAnimations().filter((animation) => !('transitionProperty' in animation));
/**
 * Stops it `time` ms after the toast was left. Only the last one is there: an earlier one that
 * went on would show again after it.
 */
const holdGlide = async (one: Element, time: number) => {
  const glides = glidesOf(one);
  await expect(glides).toHaveLength(1);
  glides[0]!.pause();
  glides[0]!.currentTime = time;
};

const slowToasts = { ...slowly, '--flg-duration-normal': '10s' } as CSSProperties;

/**
 * A toast closes at once, and a copy of it slides out over the side it is next to, three times
 * `motion-shift` far: to the left from a corner on the left, else to the right. The focus goes on
 * to the next one at once. The others stay where they were until the copy is out, and then slide
 * to where they are now: until then, a press there is for them.
 */
export const ToastLeavesSideways: Story = {
  beforeEach: onlyMyToasts,
  render: () => (
    <div data-testid="frame" style={slowToasts}>
      <ThreeToasts />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const frame = canvas.getByTestId('frame');
    for (const level of ['soft', 'lively'] as const) {
      frame.setAttribute('data-flg-motion', level);
      const shift = level === 'lively' ? 90 : 42;
      for (const corner of toastCorners) {
        const toasts = await showToasts(canvasElement, corner);
        for (const one of toasts) for (const move of one.getAnimations()) move.finish();
        const [first, middle, last] = toasts.map((one) => one.getBoundingClientRect());

        const dismiss = { name: 'Dismiss notification' };
        await userEvent.click(within(toasts[1]!).getByRole('button', dismiss));
        await eventually(() => expect(toasts[1]!.isConnected).toBe(false));
        await expect(toasts[2]).toHaveFocus();

        const { copy, row } = leavingToast('Could not send the invoice');
        await holdLeaving(copy, 0);
        await expectSamePlace(row.getBoundingClientRect(), middle!, corner, 0.5);

        // At the bottom the one above comes down, and at the top the one below comes up.
        const top = corner.startsWith('top');
        const [moved, was, still, stood] = top
          ? [toasts[2]!, last!, toasts[0]!, first!]
          : [toasts[0]!, first!, toasts[2]!, last!];
        await expect(glidesOf(still)).toHaveLength(0);
        await expectSamePlace(still.getBoundingClientRect(), stood, `${corner}, the other`);
        const gap = (top ? -1 : 1) * (middle!.height + 8);
        for (const time of [0, END]) {
          await holdGlide(moved, time);
          await expectSamePlace(moved.getBoundingClientRect(), was, `${corner}, at ${time}`);
        }
        const drawnThere = document.elementFromPoint(was.left + 20, was.top + was.height / 2);
        await expect(moved.contains(drawnThere)).toBe(true);
        await holdGlide(moved, END + 500);
        const part = (moved.getBoundingClientRect().top - was.top) / gap;
        await expect(part).toBeGreaterThan(0);
        await expect(part).toBeLessThan(1);
        for (const glide of glidesOf(moved)) glide.finish();
        const there = new DOMRect(was.left, was.top + gap, was.width, was.height);
        await expectSamePlace(moved.getBoundingClientRect(), there, `${corner}, at last`);

        await holdLeaving(copy, END);
        const { opacity, translate } = getComputedStyle(row);
        await expect({ corner, opacity, translate }).toEqual({
          corner,
          opacity: '0',
          translate: `${corner.endsWith('left') ? -shift : shift}px`,
        });
        await letGo(copy);

        toast.dismiss();
        await eventually(() => expect(copiesOf('flg-toaster')).toHaveLength(2));
        for (const other of copiesOf('flg-toaster')) await letGo(other);
      }
    }
  },
};

/**
 * Toasts that close, or stay, while they still move or wait: a copy starts from where its toast is
 * drawn, and so does a toast that has to go elsewhere. Two close, one comes, and then all close.
 */
export const ToastsMoveOnFromWhereTheyAre: Story = {
  beforeEach: onlyMyToasts,
  render: () => (
    <div style={slowToasts}>
      <ThreeToasts />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const drawn = (item: Element) => {
      const { opacity, scale } = getComputedStyle(item);
      return { at: item.getBoundingClientRect(), look: { opacity, scale } };
    };
    /** Stops all that moves a toast, early on its way, and says how it is drawn there. */
    const hold = (item: Element) => {
      for (const animation of item.getAnimations()) {
        animation.pause();
        animation.currentTime = 500;
      }
      return drawn(item);
    };
    const expectSame = async (item: Element, was: ReturnType<typeof drawn>, what: string) => {
      const { at, look } = drawn(item);
      await expectSamePlace(at, was.at, what, 0.5);
      await expect({ what, ...look }).toEqual({ what, ...was.look });
    };
    const closed = (count: number) =>
      eventually(() => expect(canvas.queryAllByRole('listitem')).toHaveLength(count));

    const [one, two, three] = await showToasts(canvasElement, 'bottom-right');
    const slidingIn = [one!, two!, three!].map(hold);
    // Without that, this would test nothing.
    for (const { look } of slidingIn) await expect(Number(look.opacity)).toBeLessThan(1);
    toast.dismiss('three');
    await closed(2);
    let { copy, row } = leavingToast('Order saved');
    await holdLeaving(copy, 0);
    await expectSame(row, slidingIn[2]!, 'the third');
    for (const [index, item] of [one!, two!].entries()) {
      await holdGlide(item, 0);
      await expectSame(item, slidingIn[index]!, `number ${index + 1}, as the third closes`);
    }

    // They come down by now, and wait where they are for the second.
    for (const item of [one!, two!]) await holdGlide(item, END + 500);
    const comingDown = [one!, two!].map(drawn);
    await expect(comingDown[0]!.at.top).toBeGreaterThan(slidingIn[0]!.at.top);
    toast.dismiss('two');
    await closed(1);
    ({ copy, row } = leavingToast('Could not send the invoice'));
    await holdLeaving(copy, 0);
    await expectSame(row, comingDown[1]!, 'the second');
    for (const time of [0, END]) {
      await holdGlide(one!, time);
      await expectSame(one!, comingDown[0]!, 'the first, as the second closes');
    }

    // It still waits, and does not wait on for one that comes.
    await holdGlide(one!, 500);
    toast({ id: 'four', title: 'Mail sent', duration: Infinity });
    const four = (await canvas.findByText('Mail sent')).closest('.flg-toast')!;
    await holdGlide(one!, 0);
    await expectSame(one!, comingDown[0]!, 'the first, as another comes');
    await holdGlide(one!, 500);
    await expect(drawn(one!).at.top).not.toBe(comingDown[0]!.at.top);

    const last = [one!, four].map(hold);
    for (const other of copiesOf('flg-toaster')) await letGo(other);
    toast.dismiss();
    await closed(0);
    for (const [index, title] of ['Report sent', 'Mail sent'].entries()) {
      ({ copy, row } = leavingToast(title));
      await holdLeaving(copy, 0);
      await expectSame(row, last[index]!, title);
    }
  },
};

/** The toasts go into a Dialog that opens, and back to the page: none of them leaves, or moves. */
export const ToastsStayWhenTheRegionMoves: Story = {
  beforeEach: onlyMyToasts,
  render: () => (
    <div style={slowToasts}>
      <Toaster />
      <Dialog>
        <DialogTrigger variant="secondary">Rename</DialogTrigger>
        <DialogContent>
          <DialogTitle>Rename the order</DialogTitle>
          <DialogClose>Cancel</DialogClose>
        </DialogContent>
      </Dialog>
    </div>
  ),
  play: async ({ canvas }) => {
    toast.success({ id: 'saved', title: 'Saved', duration: Infinity });
    toast({ id: 'sent', title: 'Sent', duration: Infinity });
    const shown = () =>
      eventually(() => {
        const toasts = canvas.getAllByRole('listitem');
        expect(toasts).toHaveLength(2);
        return toasts;
      });
    for (const one of await shown()) for (const move of one.getAnimations()) move.finish();

    const expectNoneMoves = async (inside: Element | null) => {
      const toasts = await shown();
      for (const one of toasts) {
        await expect(one.closest('.flg-dialog')).toBe(inside);
        await expect(one.getAnimations()).toEqual([]);
      }
      await expect(copiesOf('flg-toaster')).toHaveLength(0);
    };
    await userEvent.click(canvas.getByRole('button', { name: 'Rename' }));
    const dialog = await canvas.findByRole('dialog', { name: 'Rename the order' });
    await expectNoneMoves(dialog);
    await afterLayout();
    await expectNoneMoves(dialog);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    const { copy } = await leavingDialog();
    await expectNoneMoves(null);
    await afterLayout();
    await expectNoneMoves(null);
    await expect(copy.querySelector('.flg-toast')).toBeNull();

    // Without that, this would test nothing.
    toast.dismiss('sent');
    await eventually(() => expect(copiesOf('flg-toaster')).toHaveLength(1));
    await expect(glidesOf(await canvas.findByRole('listitem'))).toHaveLength(1);
  },
};
