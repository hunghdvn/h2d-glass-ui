import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { restoreEmulatedMedia } from '../../.storybook/emulated-media';
import { CopyIcon } from '../../.storybook/icons';
import { realUserEventFor } from '../../.storybook/real-input';
import { afterLayout, withViewport } from '../../.storybook/viewport';
import {
  AppShell,
  AppShellHeader,
  AppShellMain,
  AppShellSidebar,
} from '../components/app-shell/AppShell';
import { Button } from '../components/button/Button';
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../components/dropdown-menu/DropdownMenu';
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
import { Select, SelectItem } from '../components/select/Select';
import { TimePicker } from '../components/time-picker/TimePicker';
import { Tooltip, TooltipContent, TooltipTrigger } from '../components/tooltip/Tooltip';

// How things leave (spec phase 10 §3.3): the real one closes at once, and a copy of it fades. No
// story here compares times: the way out is made ten seconds long, stopped, and read where it is
// stopped. `no-visual`: nothing here is a look at rest.
const meta = {
  title: 'Foundation/Motion leaving',
  tags: ['no-visual'],
  parameters: { stage: 'viewport' },
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/** Long enough that no copy is gone before a story has read it. */
const slowly = { '--flg-duration-exit': '10s' } as CSSProperties;
const END = 10_000;

/** Waits for a state, however slow the runner: on CI, one frame of WebKit can take seconds. */
const eventually = <T,>(check: () => T) => waitFor(check, { timeout: 8000 });

/** The copies on the page, of the elements with this class: `flg-menu`, say. */
const copiesOf = (kind: string) => [
  // On this stage: the story before this one may have been unmounted with something open.
  ...document.querySelectorAll<HTMLElement>(`.flg-stage .${kind}[data-flg-leaving]`),
];
/** The copy that is on the page, of an element with this class. */
const leavingOf = (kind: string): HTMLElement | null => copiesOf(kind)[0] ?? null;

/** Stops a copy at `time` ms of its way out: all that moves in it, and behind it. */
const holdLeaving = async (copy: Element, time: number): Promise<Animation[]> => {
  const animations = copy
    .getAnimations({ subtree: true })
    .filter((one) => (one as Partial<CSSAnimation>).animationName?.startsWith('flg-leave-'));
  await expect(animations).not.toHaveLength(0);
  for (const animation of animations) {
    animation.pause();
    animation.currentTime = time;
  }
  return animations;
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
          const at = copy.getBoundingClientRect();
          for (const part of ['left', 'top', 'width', 'height'] as const) {
            await expect(
              Math.abs(at[part] - before[part]),
              `${name}: ${part} is ${at[part]}, was ${before[part]}`,
            ).toBeLessThanOrEqual(0.1);
          }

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
 * With `prefers-reduced-motion: reduce` a menu and a Tooltip are gone at once, and no copy is ever
 * on the page. With `data-flg-motion-always` on `<html>` there is one again.
 */
export const ReducedMotionLeavesNothing: Story = {
  tags: ['reduced-motion'],
  render: () => (
    <div style={{ display: 'flex', gap: 8 }}>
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
      await expect(copies).toBe(real ? 3 : 2);
    } finally {
      observer.disconnect();
      if (found === null) page.removeAttribute('data-flg-motion-always');
      else page.setAttribute('data-flg-motion-always', found);
      await restoreEmulatedMedia(session);
    }
  },
};
