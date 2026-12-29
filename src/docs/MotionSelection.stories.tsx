import type { Meta, StoryObj } from '@storybook/react-vite';
import { useEffect, useState } from 'react';
import type { CSSProperties } from 'react';
import { flushSync } from 'react-dom';
import { expect, userEvent, within } from 'storybook/test';
import { eventually, expectSamePlace } from '../../.storybook/motion';
import { paintedPixels } from '../../.storybook/painted-pixel';
import type { Rgb } from '../../.storybook/painted-pixel';
import { realUserEventFor, settled } from '../../.storybook/real-input';
import { afterLayout } from '../../.storybook/viewport';
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '../components/accordion/Accordion';
import { Button } from '../components/button/Button';
import { DataGrid } from '../components/data-grid/DataGrid';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../components/dialog/Dialog';
import { Nav, NavGroup, NavItem } from '../components/nav/Nav';
import { SegmentedControl } from '../components/segmented-control/SegmentedControl';
import type { SegmentedControlProps } from '../components/segmented-control/SegmentedControl';
import { SegmentedControlItem } from '../components/segmented-control/SegmentedControlItem';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/tabs/Tabs';
import type { TabsProps } from '../components/tabs/Tabs';

// How the mark of the selected one goes to the next one (spec phase 10 §3.4), and how what is
// opened unfolds (§3.5, §3.8). No story here compares times: a motion is made ten seconds long,
// stopped, and read where it is stopped.
// `no-visual`: nothing here is a look at rest.
const meta = {
  title: 'Foundation/Motion selection',
  tags: ['no-visual'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * Long enough that no slide is over before a story has read it. It goes on the element that has the
 * level of motion, which sets the duration too.
 */
const slowly = { '--flg-duration-normal': '10s' } as CSSProperties;
/** The last moment of a slide: held at 10 s it is over, and no longer among the animations. */
const END = 9999.9;
/** The spring of `lively` is furthest past its place here. */
const PEAK = 3125;
const LEVELS = ['soft', 'lively'] as const;
const NAMES = ['Overview', 'Members', 'Activity', 'Settings'];

const column = { display: 'grid', gridTemplateColumns: 'minmax(0, 1fr)', gap: 16, width: 380 };

function Project({
  label,
  names = NAMES,
  ...props
}: TabsProps & { label: string; names?: string[] }) {
  return (
    <Tabs defaultValue="Overview" {...props}>
      <TabsList aria-label={label}>
        {names.map((name) => (
          <TabsTrigger key={name} value={name}>
            {name}
          </TabsTrigger>
        ))}
      </TabsList>
      {names.map((name) => (
        <TabsContent key={name} value={name}>
          What there is in {name}.
        </TabsContent>
      ))}
    </Tabs>
  );
}

function Views(props: SegmentedControlProps) {
  return (
    <SegmentedControl {...props}>
      {NAMES.map((name) => (
        <SegmentedControlItem key={name} value={name}>
          {name}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

function ControlledViews(props: SegmentedControlProps) {
  const [value, setValue] = useState('Overview');
  return <Views {...props} value={value} onValueChange={setValue} />;
}

/** What slides in an element, without the colours of the text, which are transitions. */
const slidesIn = (element: Element) =>
  element.getAnimations({ subtree: true }).filter((one) => !(one instanceof CSSTransition));

/** Waits for what slides in an element, and stops it at `time` ms. */
const holdSlides = async (element: Element, time: number) => {
  const animations = await eventually(() => {
    const found = slidesIn(element);
    expect(found, 'something slides').not.toHaveLength(0);
    return found;
  });
  for (const animation of animations) {
    animation.pause();
    animation.currentTime = time;
  }
};

/** Brings what slides in an element to its end, and waits until nothing is left of it. */
const finishSlides = async (element: Element) => {
  for (const animation of slidesIn(element)) animation.finish();
  await eventually(() => {
    expect(element.querySelector('.flg-sliding-mark, [data-sliding]')).toBeNull();
    expect(element).not.toHaveAttribute('data-sliding');
  });
};

/**
 * The background is drawn where an item is. Its edges are on whole pixels of the screen, as the
 * browser draws those of an item at rest, whose rectangle may say half a pixel more or less.
 */
const expectFillOn = async (track: Element, item: DOMRect, what: string) => {
  const fill = fillOf(track);
  for (const edge of ['left', 'top', 'right', 'bottom'] as const) {
    await expect(
      Math.abs(fill[edge] - item[edge]),
      `${what}: ${edge} is ${fill[edge]}, not ${item[edge]}`,
    ).toBeLessThanOrEqual(0.51);
  }
};

const markIn = (track: Element) => track.querySelector<HTMLElement>('.flg-sliding-mark');
/** Where the sliding background is drawn. */
const fillOf = (track: Element) => markIn(track)!.firstElementChild!.getBoundingClientRect();
/** Where the bar of a tab is drawn. It is a pseudo-element, which has no rectangle of its own. */
const barOf = (tab: Element) => {
  const { left, top } = tab.getBoundingClientRect();
  const bar = getComputedStyle(tab, '::after');
  const [x = 0, y = 0] = bar.translate.split(' ').map((length) => parseFloat(length) || 0);
  return new DOMRect(
    left + parseFloat(bar.left) + x,
    top + parseFloat(bar.top) + y,
    parseFloat(bar.width),
    parseFloat(bar.height),
  );
};

/**
 * The bar under the selected tab sets off from under the tab that was selected, as wide as it was
 * there, and ends under the new one; beside a column of tabs it does so with its height. When the
 * tab changes again meanwhile, the bar goes on from where it is seen.
 */
export const TabBarSlides: Story = {
  render: () => (
    <div style={column}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level} style={{ ...column, ...slowly }}>
          <Project label={`${level} row`} />
          <Project label={`${level} column`} orientation="vertical" />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const level of LEVELS) {
      for (const [kind, key] of [
        ['row', '{ArrowRight}'],
        ['column', '{ArrowDown}'],
      ] as const) {
        const list = canvas.getByRole('tablist', { name: `${level} ${kind}` });
        const tab = (name: string) => within(list).getByRole('tab', { name });
        const what = `${level} ${kind}`;
        const before = barOf(tab('Overview'));
        await userEvent.click(tab('Settings'));
        await holdSlides(list, 0);
        await expectSamePlace(barOf(tab('Settings')), before, `${what}, at first`, 0.5);
        if (level === 'lively') {
          // It goes past its place, and comes back.
          await holdSlides(list, PEAK);
          const side = kind === 'row' ? 'left' : 'top';
          const seen = barOf(tab('Settings'))[side];
          await finishSlides(list);
          await expect(seen).toBeGreaterThan(barOf(tab('Settings'))[side] + 5);
        } else {
          await holdSlides(list, END);
          const last = barOf(tab('Settings'));
          await finishSlides(list);
          await expectSamePlace(last, barOf(tab('Settings')), `${what}, at last`, 0.5);
        }
        await expect(getComputedStyle(tab('Settings'), '::after').translate).toBe('none');

        // An arrow key that is held: the second tab is selected while the bar is on its way.
        await userEvent.click(tab('Overview'));
        await finishSlides(list);
        await userEvent.keyboard(key);
        await expect(tab('Members')).toHaveFocus();
        await holdSlides(list, 1000);
        const seen = barOf(tab('Members'));
        await expect(Math.abs(seen.left - before.left) + Math.abs(seen.top - before.top)).not.toBe(
          0,
        );
        await userEvent.keyboard(key);
        await expect(tab('Activity')).toHaveFocus();
        await holdSlides(list, 0);
        await expectSamePlace(barOf(tab('Activity')), seen, `${what}, changed again`, 0.5);
        await finishSlides(list);
      }
    }
  },
};

const fills = [
  { name: 'segmented tabs', item: '[role="tab"]' },
  { name: 'pill tabs', item: '[role="tab"]' },
  { name: 'free segments', item: '.flg-segmented-item' },
  { name: 'controlled segments', item: '.flg-segmented-item' },
];

/**
 * A background slides on an element that is there for that long only: the first in its track, under
 * the text of every item. It sets off where the background was and ends where it will be. An item
 * that the keyboard selects shows its focus ring at once, which does not slide.
 */
export const FillSlidesUnderTheLabels: Story = {
  render: () => (
    <div style={column}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level} style={{ ...column, ...slowly }}>
          <Project label={`${level} segmented tabs`} variant="segmented" />
          <Project label={`${level} pill tabs`} variant="pill" />
          <Views aria-label={`${level} free segments`} defaultValue="Overview" />
          <ControlledViews aria-label={`${level} controlled segments`} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('FillSlidesUnderTheLabels: the arrow keys');
    for (const level of LEVELS) {
      for (const { name, item } of fills) {
        const what = `${level} ${name}`;
        const track = canvas.getByLabelText(what);
        const items = [...track.querySelectorAll<HTMLElement>(item)];
        const [first, last] = [items[0]!, items.at(-1)!];
        /** A tab is pressed itself, a segment on the radio over it. */
        const press = (one: HTMLElement) => userEvent.click(one.querySelector('input') ?? one);
        const atRest = track.outerHTML;
        const look = getComputedStyle(first).backgroundColor;

        await press(last);
        await holdSlides(track, 0);
        const mark = markIn(track)!;
        await expect(track.firstElementChild).toBe(mark);
        await expect(mark).toHaveAttribute('aria-hidden', 'true');
        await expect(track.querySelectorAll('.flg-sliding-mark')).toHaveLength(1);
        await expectFillOn(track, first.getBoundingClientRect(), `${what}, at first`);
        await expect(getComputedStyle(mark.firstElementChild!).backgroundColor).toBe(look);
        await expect(getComputedStyle(last).backgroundColor).toBe('rgba(0, 0, 0, 0)');
        // A press goes to the item that is seen there. That is not only because the mark takes
        // none: it is under the item too.
        const box = first.getBoundingClientRect();
        const pressed = () =>
          document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2);
        await expect(first).toContainElement(pressed() as HTMLElement);
        mark.style.pointerEvents = 'auto';
        await expect(first).toContainElement(pressed() as HTMLElement);
        mark.style.pointerEvents = '';

        await holdSlides(track, END);
        await expectFillOn(track, last.getBoundingClientRect(), `${what}, at last`);
        await finishSlides(track);
        await expect(getComputedStyle(last).backgroundColor).toBe(look);

        // There and back again: nothing is left that was not there.
        await press(first);
        await finishSlides(track);
        await expect(track.outerHTML).toBe(atRest);

        if (!real) continue;
        const second = items[1]!;
        const focusable = (one: HTMLElement) => one.querySelector('input') ?? one;
        focusable(first).focus();
        await real.keyboard('{ArrowRight}');
        await expect(focusable(second)).toHaveFocus();
        await holdSlides(track, 0);
        // WebKit shows no ring on a radio that an arrow key has moved to, whether it slides or not.
        const ringed = focusable(second).matches(':focus-visible');
        if (item === '[role="tab"]') await expect(ringed).toBe(true);
        const { outlineStyle, boxShadow } = getComputedStyle(second);
        const slidingShadow = getComputedStyle(markIn(track)!.firstElementChild!).boxShadow;
        await finishSlides(track);
        if (!ringed) continue;
        await expect(outlineStyle, `${what}: the ring`).toBe('solid');
        await expect(boxShadow, `${what}: the ring`).toBe(getComputedStyle(second).boxShadow);
        await expect(slidingShadow, `${what}: the ring does not slide`).toBe('none');
      }
    }
  },
};

/**
 * The content of a tab comes in from the side that its tab is on, and fades in. However far out it
 * starts, a Dialog around it shows no scrollbar. What is there from the start does not move.
 */
export const ContentComesFromTheSideOfItsTab: Story = {
  render: () => (
    <div style={column}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level} style={{ ...column, ...slowly }}>
          <Project label={`${level} row`} />
          <Project label={`${level} column`} orientation="vertical" />
        </div>
      ))}
      <Dialog>
        <DialogTrigger>Open</DialogTrigger>
        <DialogContent>
          <DialogTitle>Project</DialogTitle>
          <div data-flg-motion="lively" style={slowly}>
            <Project label="in a dialog" />
          </div>
        </DialogContent>
      </Dialog>
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    await expect(slidesIn(canvasElement)).toHaveLength(0);
    await expect(canvasElement.querySelector('[data-sliding]')).toBeNull();

    for (const level of LEVELS) {
      const shift = level === 'lively' ? '48px' : '22.4px';
      for (const kind of ['row', 'column'] as const) {
        const list = canvas.getByRole('tablist', { name: `${level} ${kind}` });
        const tabs = list.closest<HTMLElement>('.flg-tabs')!;
        for (const [name, start] of [
          ['Settings', shift],
          ['Members', `-${shift}`],
        ] as const) {
          await userEvent.click(within(list).getByRole('tab', { name }));
          await holdSlides(tabs, 0);
          const panel = within(tabs).getByRole('tabpanel', { name });
          const style = getComputedStyle(panel);
          await expect(style.translate).toBe(kind === 'row' ? start : `0px ${start}`);
          await expect(style.opacity).toBe('0');
          await expect(getComputedStyle(tabs).contain).toBe('layout');
          await finishSlides(tabs);
          await expect(getComputedStyle(tabs).contain).toBe('none');
          await expect(style.translate).toBe('none');
          await expect(style.opacity).toBe('1');
        }
      }
    }

    await userEvent.click(canvas.getByRole('button', { name: 'Open' }));
    const dialog = await canvas.findByRole('dialog', { name: 'Project' });
    await settled(dialog);
    const tabs = dialog.querySelector<HTMLElement>('.flg-tabs')!;
    for (const name of ['Settings', 'Overview']) {
      await userEvent.click(within(dialog).getByRole('tab', { name }));
      for (let time = 0; time < END; time += 625) {
        await holdSlides(tabs, time);
        // The Tabs themselves do not scroll, but still say how far their panel reaches.
        for (let node = tabs.parentElement; node; node = node.parentElement) {
          await expect(
            node.scrollWidth,
            `${name} at ${time}: nothing to scroll in ${node.className}`,
          ).toBeLessThanOrEqual(node.clientWidth);
          if (node === dialog) break;
        }
      }
      await finishSlides(tabs);
    }
  },
};

/**
 * At its furthest, the spring of `lively` has carried the mark well past the last item. A control
 * at the right edge of the page still gives it nothing to scroll, and nor do tabs there, or tabs in
 * a column at the bottom.
 */
export const NoScrollbarFromTheOvershoot: Story = {
  render: () => (
    <div data-flg-motion="lively" style={{ ...slowly, ...column }}>
      <div data-testid="segments" style={{ overflowX: 'auto' }}>
        <Views aria-label="View" defaultValue="Overview" style={{ marginLeft: 'auto' }} />
      </div>
      <div data-testid="tabs" style={{ overflowX: 'auto' }}>
        <Project label="Project" style={{ width: 'fit-content', marginLeft: 'auto' }} />
      </div>
      <div data-testid="column" style={{ overflowY: 'auto' }}>
        <Project label="Column" orientation="vertical" />
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    for (const [id, role] of [
      ['segments', 'radio'],
      ['tabs', 'tab'],
    ] as const) {
      const page = canvas.getByTestId(id);
      const { scrollWidth } = page;
      await expect(scrollWidth).toBe(page.clientWidth);
      const last = within(page).getByRole(role, { name: 'Settings' });
      await userEvent.click(last);
      await holdSlides(page, PEAK);
      const drawn = role === 'tab' ? barOf(last) : fillOf(page);
      await expect(drawn.right, `the mark of the ${id} is past the edge`).toBeGreaterThan(
        page.getBoundingClientRect().right + 10,
      );
      await expect(page.scrollWidth, `the ${id} give nothing to scroll`).toBe(scrollWidth);
      await finishSlides(page);
      await expect(page.scrollWidth).toBe(scrollWidth);
    }

    const page = canvas.getByTestId('column');
    const { scrollHeight } = page;
    await expect(scrollHeight).toBe(page.clientHeight);
    const last = within(page).getByRole('tab', { name: 'Settings' });
    await userEvent.click(last);
    for (const time of [0, PEAK]) {
      await holdSlides(page, time);
      await expect(page.scrollHeight, `the column at ${time}`).toBe(scrollHeight);
    }
    await expect(barOf(last).bottom).toBeGreaterThan(page.getBoundingClientRect().bottom + 5);
    await finishSlides(page);
  },
};

/** The elements around one, up to the stage, that would not show what is drawn outside of them. */
const cutOffBy = (element: Element) => {
  const stage = element.closest('.flg-stage');
  const cutting: string[] = [];
  for (let node = element.parentElement; node && node !== stage; node = node.parentElement) {
    const { overflowX, overflowY, clipPath, contain, contentVisibility } = getComputedStyle(node);
    const cuts =
      overflowX !== 'visible' ||
      overflowY !== 'visible' ||
      clipPath !== 'none' ||
      /paint|content|strict/.test(contain) ||
      (contentVisibility || 'visible') !== 'visible';
    if (cuts) cutting.push(node.className);
  }
  return cutting;
};

/**
 * What is painted across the edge of a tab on the left and above it: in the middle of its focus
 * ring, and past it. When the frame is not on whole pixels, its screenshot has the ring up to 1px
 * further in. Null in the Storybook UI, which takes no screenshots.
 */
const paintedAround = async (tab: Element, frame: Element) => {
  const { left, top } = frame.getBoundingClientRect();
  const box = tab.getBoundingClientRect();
  const [x, y] = [box.left - left, box.top - top];
  const [middle, centre] = [y + box.height / 2, x + box.width / 2];
  const painted = await paintedPixels(frame, [
    [x - 2, middle],
    [centre, y - 2],
    [x - 8, middle],
    [centre, y - 8],
  ]);
  return painted && { ring: painted.slice(0, 2), past: painted.slice(2) };
};
/** How far two colours are from one another, in the channel where they differ most. */
const apart = (one: Rgb, other: Rgb) =>
  Math.max(...one.map((channel, index) => Math.abs(channel - other[index]!)));

/**
 * A focus ring and the shadow of a card reach past the edge of the Tabs, and are whole all through
 * the slide. For the ring of the first tab, this looks at what is painted beside the Tabs and above
 * them while the slide is held, which has to be what is there at rest. For the panel it reads the
 * styles: nothing around it cuts anything off.
 */
export const NothingIsCutOffMeanwhile: Story = {
  render: () => (
    <div data-flg-motion="lively" style={{ ...column, ...slowly }}>
      {(['underline', 'segmented', 'pill'] as const).map((variant) =>
        (['horizontal', 'vertical'] as const).map((orientation) => (
          <div key={variant + orientation} data-frame="" style={{ padding: 12 }}>
            <Project
              label={`${variant} ${orientation}`}
              variant={variant}
              orientation={orientation}
              defaultValue="Members"
            />
          </div>
        )),
      )}
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('NothingIsCutOffMeanwhile: the ring of a tab');
    for (const list of canvas.getAllByRole('tablist')) {
      const what = list.getAttribute('aria-label')!;
      const tabs = list.closest<HTMLElement>('.flg-tabs')!;
      const frame = list.closest('[data-frame]')!;
      const first = within(list).getByRole('tab', { name: 'Overview' });
      within(list).getByRole('tab', { name: 'Members' }).focus();
      await (real ?? userEvent).keyboard(what.endsWith('vertical') ? '{ArrowUp}' : '{ArrowLeft}');
      await expect(first).toHaveFocus();

      await holdSlides(tabs, 0);
      const held = real && (await paintedAround(first, frame));
      for (const time of [0, PEAK, END]) {
        await holdSlides(tabs, time);
        await expect(tabs).toHaveAttribute('data-sliding');
        const panel = within(tabs).getByRole('tabpanel', { name: 'Overview' });
        await expect(cutOffBy(panel), `${what} at ${time}`).toEqual([]);
      }
      await finishSlides(tabs);

      const rest = held && (await paintedAround(first, frame));
      if (!rest) continue;
      for (const [index, side] of ['on the left', 'above'].entries()) {
        const [ring, past] = [rest.ring[index]!, rest.past[index]!];
        await expect(apart(ring, past), `${what}: there is a ring ${side}`).toBeGreaterThan(15);
        await expect(
          apart(held.ring[index]!, ring),
          `${what}: the ring ${side} is ${held.ring[index]}, and ${ring} at rest`,
        ).toBeLessThanOrEqual(3);
      }
    }
  },
};

function GrowingTabs() {
  const [names, setNames] = useState(NAMES);
  return (
    <>
      <Tabs defaultValue="Overview" variant="segmented">
        <TabsList aria-label="Growing">
          {names.map((name) => (
            <TabsTrigger key={name.split(' ')[0]} value={name.split(' ')[0]!}>
              {name}
            </TabsTrigger>
          ))}
        </TabsList>
        {names.map((name) => (
          <TabsContent key={name.split(' ')[0]} value={name.split(' ')[0]!}>
            What there is in {name}.
          </TabsContent>
        ))}
      </Tabs>
      <button type="button" onClick={() => setNames(['New', 'Overview', 'Members of it'])}>
        Change them
      </button>
    </>
  );
}

function ShrinkingTabs() {
  const [names, setNames] = useState(NAMES);
  return (
    <>
      <Project label="Shrinking" variant="pill" names={names} />
      <button type="button" onClick={() => setNames(names.slice(0, -1))}>
        Take the last one out
      </button>
    </>
  );
}

/**
 * The mark belongs to its item. It ends there also when a tab comes in before that one, others go
 * and its own text gets longer meanwhile, and in a row of tabs that scrolls, it comes from the item
 * that was selected, wherever that has been scrolled to.
 */
export const MarkStaysWithItsItem: Story = {
  render: () => (
    <div style={{ ...slowly, ...column }}>
      <GrowingTabs />
      <div data-flg-motion="lively" style={{ ...slowly, width: 200 }}>
        <Project label="Narrow" variant="segmented" />
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    const growing = canvas.getByRole('tablist', { name: 'Growing' });
    await userEvent.click(within(growing).getByRole('tab', { name: 'Members' }));
    await holdSlides(growing, 1000);
    const before = fillOf(growing);
    await userEvent.click(canvas.getByRole('button', { name: 'Change them' }));
    const members = within(growing).getByRole('tab', { name: 'Members of it' });
    await eventually(() => expect(fillOf(growing).width).toBeGreaterThan(before.width));
    await expect(growing.firstElementChild).toBe(markIn(growing));
    await holdSlides(growing, END);
    await expectFillOn(growing, members.getBoundingClientRect(), 'the longer tab');
    await finishSlides(growing);

    const narrow = canvas.getByRole('tablist', { name: 'Narrow' });
    await expect(narrow).toHaveAttribute('data-overflow');
    const { scrollWidth } = narrow;
    const [first, last] = ['Overview', 'Settings'].map((name) =>
      within(narrow).getByRole('tab', { name }),
    ) as [HTMLElement, HTMLElement];
    await userEvent.click(last);
    await eventually(() => expect(narrow).toHaveAttribute('data-at-end'));
    await holdSlides(narrow, 0);
    const start = first.getBoundingClientRect();
    await expect(start.right).toBeLessThan(narrow.getBoundingClientRect().left);
    await expectFillOn(narrow, start, 'from out of view');
    await holdSlides(narrow, PEAK);
    await expect(narrow.scrollWidth).toBe(scrollWidth);
    await holdSlides(narrow, END);
    await expectFillOn(narrow, last.getBoundingClientRect(), 'into view');
    await finishSlides(narrow);
    await expect(narrow.scrollWidth).toBe(scrollWidth);
  },
};

/** Scrolls a row to where it ends at rest, whatever reaches further than its last tab now. */
const scrollToLastTab = async (row: HTMLElement) => {
  const last = within(row).getAllByRole('tab').at(-1)!.getBoundingClientRect();
  const { paddingRight } = getComputedStyle(row);
  row.scrollLeft += last.right + parseFloat(paddingRight) - row.getBoundingClientRect().right;
  await afterLayout();
};

/**
 * The fade at the edge of a row says that there is more to scroll to. What slides may reach past
 * the last tab, so a row that is scrolled to its end meanwhile is looked at again when it is at
 * rest.
 */
export const EdgesOfTheRowAreRight: Story = {
  render: () => (
    <div data-flg-motion="lively" style={{ ...slowly, ...column, width: 200 }}>
      <Project label="Bar" />
      <ShrinkingTabs />
    </div>
  ),
  play: async ({ canvas }) => {
    const bar = canvas.getByRole('tablist', { name: 'Bar' });
    await expect(bar).toHaveAttribute('data-overflow');
    await userEvent.click(within(bar).getByRole('tab', { name: 'Settings' }));
    await holdSlides(bar, PEAK);
    bar.scrollLeft = 0;
    await eventually(() => expect(bar).not.toHaveAttribute('data-at-end'));
    await scrollToLastTab(bar);
    await finishSlides(bar.closest('.flg-tabs')!);
    await afterLayout();
    await expect(bar).toHaveAttribute('data-at-end');

    const shrinking = canvas.getByRole('tablist', { name: 'Shrinking' });
    const { scrollWidth } = shrinking;
    await userEvent.click(within(shrinking).getByRole('tab', { name: 'Activity' }));
    await holdSlides(shrinking, 1000);
    await userEvent.click(canvas.getByRole('button', { name: 'Take the last one out' }));
    await scrollToLastTab(shrinking);
    await finishSlides(shrinking.closest('.flg-tabs')!);
    await afterLayout();
    await expect(shrinking.scrollWidth).toBeLessThan(scrollWidth);
    await expect(shrinking).toHaveAttribute('data-at-end');
  },
};

function ThemePicker() {
  const [value, setValue] = useState('light');
  const [theme, setTheme] = useState('light');
  // As an app does that keeps the theme on <html>: the colours change after the control has.
  useEffect(() => setTheme(value), [value]);
  return (
    <div
      data-flg-theme={theme}
      style={{ ...slowly, padding: 8, background: theme === 'dark' ? '#141a2e' : '#dfe9f3' }}
    >
      <SegmentedControl aria-label="Theme" value={value} onValueChange={setValue}>
        <SegmentedControlItem value="light">Light</SegmentedControlItem>
        <SegmentedControlItem value="dark">Dark</SegmentedControlItem>
      </SegmentedControl>
      <button type="button" onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')}>
        The other theme
      </button>
    </div>
  );
}

/**
 * The background that slides looks like that of its item at rest. An app may let the colours of a
 * tab fade by themselves: it slides in full from the start, and at the end the tab has it at once.
 * When the theme changes with the item, or on the way there, it slides on in the new colours.
 */
export const MarkHasTheColoursOfItsItem: Story = {
  render: () => (
    <div style={{ ...slowly, ...column }}>
      <style>{'.app-tabs [role="tab"] { transition: all 100s; }'}</style>
      <Project label="Own transition" variant="segmented" className="app-tabs" />
      <ThemePicker />
    </div>
  ),
  play: async ({ canvas }) => {
    const list = canvas.getByRole('tablist', { name: 'Own transition' });
    const [first, last] = ['Overview', 'Settings'].map((name) =>
      within(list).getByRole('tab', { name }),
    ) as [HTMLElement, HTMLElement];
    const colour = (element: Element) => getComputedStyle(element).backgroundColor;
    const [selected, plain] = [colour(first), colour(last)];
    await expect(plain).toBe('rgba(0, 0, 0, 0)');
    await userEvent.click(last);
    await holdSlides(list, 0);
    await expect(colour(markIn(list)!.firstElementChild!)).toBe(selected);
    // There is one background, and it is neither where it was nor where it goes.
    await expect(colour(first)).toBe(plain);
    await expect(colour(last)).toBe(plain);
    await expect(last.getAttribute('style')).toBeNull();
    // The text goes on as the app wants it.
    const fading = last.getAnimations().map((one) => (one as CSSTransition).transitionProperty);
    await expect(fading).toContain('color');
    await expect(fading).not.toContain('background-color');
    await finishSlides(list.closest('.flg-tabs')!);
    await expect(colour(last)).toBe(selected);

    const theme = canvas.getByRole('radiogroup', { name: 'Theme' });
    const [light, dark] = ['Light', 'Dark'].map(
      (name) => within(theme).getByRole('radio', { name }).parentElement!,
    ) as [HTMLElement, HTMLElement];
    const colours = { light: colour(light), dark: '' };
    const fill = () => markIn(theme)!.firstElementChild!;

    // The theme changes with the value: the mark sets off in the new colours.
    await userEvent.click(within(dark).getByRole('radio'));
    await holdSlides(theme, 0);
    await eventually(() => expect(colour(fill())).not.toBe(colours.light));
    colours.dark = colour(fill());
    await expectFillOn(theme, light.getBoundingClientRect(), 'to the dark theme');
    await expect(colour(dark)).toBe('rgba(0, 0, 0, 0)');
    await finishSlides(theme);
    await expect(colour(dark)).toBe(colours.dark);

    // And on the way there: it is the same mark, where it was, and it has not stopped.
    await userEvent.click(within(light).getByRole('radio'));
    await holdSlides(theme, 1000);
    await eventually(() => expect(colour(fill())).toBe(colours.light));
    const [mark, slides, place] = [markIn(theme), slidesIn(theme), fillOf(theme)];
    for (const next of ['dark', 'light'] as const) {
      await userEvent.click(canvas.getByRole('button', { name: 'The other theme' }));
      await eventually(() => expect(colour(fill())).toBe(colours[next]));
      await expect(markIn(theme)).toBe(mark);
      await expect(slidesIn(theme)).toEqual(slides);
      await expect(slides[0]!.currentTime).toBe(1000);
      await expectSamePlace(fillOf(theme), place, `the mark in the ${next} theme`);
    }
    await finishSlides(theme);
    await expect(colour(light)).toBe(colours.light);
  },
};

/**
 * Tabs in the panel of other tabs: each slides by itself, and neither ends or cuts off the other.
 */
export const NestedTabsSlideApart: Story = {
  render: () => (
    <div style={{ ...slowly, ...column }}>
      <Tabs defaultValue="Company" variant="segmented">
        <TabsList aria-label="Outer">
          <TabsTrigger value="Company">Company</TabsTrigger>
          <TabsTrigger value="Team">Team</TabsTrigger>
        </TabsList>
        <TabsContent value="Company">All of it.</TabsContent>
        <TabsContent value="Team">
          <Project label="Inner" variant="pill" />
        </TabsContent>
      </Tabs>
    </div>
  ),
  play: async ({ canvas }) => {
    const outer = canvas.getByRole('tablist', { name: 'Outer' });
    const around = outer.closest('.flg-tabs')!;
    await userEvent.click(within(outer).getByRole('tab', { name: 'Team' }));
    await holdSlides(around, 1000);
    const inner = canvas.getByRole('tablist', { name: 'Inner' });
    const tabs = inner.closest('.flg-tabs')!;
    await expect(tabs).not.toHaveAttribute('data-sliding');

    // The panel around it is still on its way, and dims it.
    const first = within(inner).getByRole('tab', { name: 'Overview' });
    await userEvent.click(within(inner).getByRole('tab', { name: 'Settings' }));
    await holdSlides(tabs, 0);
    await expectFillOn(inner, first.getBoundingClientRect(), 'the inner one');
    await finishSlides(tabs);
    await expect(markIn(outer)).not.toBeNull();
    await expect(around).toHaveAttribute('data-sliding');
    await finishSlides(around);
  },
};

/**
 * At 0ms, which is what reduced motion gives, nothing is added or marked, not even for a moment.
 */
export const NothingSlidesAtZero: Story = {
  render: () => (
    <div
      style={
        { ...column, '--flg-duration-normal': '0ms', '--flg-duration-fast': '0ms' } as CSSProperties
      }
    >
      <Project label="underline" />
      <Project label="pill" variant="pill" />
      <Views aria-label="segments" defaultValue="Overview" />
    </div>
  ),
  play: async ({ canvas, canvasElement }) => {
    const changes: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const { type, attributeName } of records) changes.push(attributeName ?? type);
    });
    observer.observe(canvasElement, { attributes: true, childList: true, subtree: true });
    try {
      for (const [label, role] of [
        ['underline', 'tab'],
        ['pill', 'tab'],
        ['segments', 'radio'],
      ] as const) {
        const track = canvas.getByLabelText(label);
        await userEvent.click(within(track).getByRole(role, { name: 'Settings' }));
        await expect(canvasElement.getAnimations({ subtree: true })).toHaveLength(0);
      }
      await afterLayout();
      await expect(changes).toContain('aria-selected');
      await expect(changes).not.toContain('childList');
      await expect(changes).not.toContain('data-sliding');
    } finally {
      observer.disconnect();
    }
  },
};

/** What unfolds, as tall as it is drawn. */
const heightOf = (element: Element) => element.getBoundingClientRect().height;

/** A button and not a link: Tab does not stop at links in every engine. */
const Page = ({ children }: { children: string }) => (
  <NavItem asChild>
    <button type="button">{children}</button>
  </NavItem>
);

/**
 * The links of a group unfold under its button, and what is below them moves with them; no frame is
 * taller than the links, in `lively` either. They fold again to nothing, and are hidden only then:
 * until that moment they are seen, and Tab passes over them. Turned round half way, a group goes on
 * from the height it has.
 */
export const NavGroupFolds: Story = {
  render: () => (
    <div style={column}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level} style={slowly}>
          <Nav aria-label={level}>
            <NavGroup label="Team">
              <Page>Members</Page>
              <Page>Holidays</Page>
              <Page>Reviews</Page>
            </NavGroup>
            <Page>Reports</Page>
          </Nav>
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEventFor('Tab passes over the links that fold');
    for (const level of LEVELS) {
      const nav = canvas.getByRole('navigation', { name: level });
      const button = within(nav).getByRole('button', { name: 'Team' });
      const below = within(nav).getByRole('button', { name: 'Reports' });
      const links = nav.querySelector<HTMLElement>('.flg-nav-sub')!;
      const placeOf = (element: Element) => element.getBoundingClientRect();
      const closed = placeOf(below);
      // One that has just appeared is as it is.
      await expect(slidesIn(links)).toHaveLength(0);
      await expect(links).not.toBeVisible();

      await userEvent.click(button);
      await expect(button).toHaveAttribute('aria-expanded', 'true');
      await holdSlides(links, 0);
      await expect(links).not.toHaveAttribute('hidden');
      await expect(links).not.toHaveAttribute('inert');
      await expectSamePlace(placeOf(below), closed, `${level}: below, as it opens`);
      const drawn: number[] = [];
      for (const time of [300, 1500, PEAK, 6000, END]) {
        await holdSlides(links, time);
        drawn.push(heightOf(links));
      }
      const unfolded = placeOf(below);
      await finishSlides(links);
      await eventually(() => expect(links).not.toHaveAttribute('data-folding'));
      const open = placeOf(below);
      await expectSamePlace(unfolded, open, `${level}: below, once it is open`);
      await expect(drawn, `${level} grows, and never back`).toEqual(
        [...drawn].sort((a, b) => a - b),
      );
      await expect(new Set(drawn.map(Math.round)).size).toBeGreaterThan(3);

      await userEvent.click(button);
      await expect(button).toHaveAttribute('aria-expanded', 'false');
      await holdSlides(links, 0);
      await expectSamePlace(placeOf(below), open, `${level}: below, as it closes`);
      await expect(links).toHaveAttribute('inert');
      await expect(links).toBeVisible();
      if (real) {
        await real.keyboard('{Tab}');
        await expect(below, `${level}: Tab goes past the links`).toHaveFocus();
      }

      await holdSlides(links, 1000);
      const before = placeOf(below);
      await userEvent.click(button);
      await holdSlides(links, 0);
      await expectSamePlace(placeOf(below), before, `${level}: below, turned round`, 1);
      await expect(links).not.toHaveAttribute('inert');
      await holdSlides(links, END);
      await expectSamePlace(placeOf(below), open, `${level}: below, open again`);

      await userEvent.click(button);
      await holdSlides(links, END);
      await expectSamePlace(placeOf(below), closed, `${level}: below, once it is closed`);
      await finishSlides(links);
      await eventually(() => expect(links).toHaveAttribute('hidden'));
      await expect(links).not.toHaveAttribute('inert');
      await expect(links).not.toHaveAttribute('data-folding');
      await expectSamePlace(placeOf(below), closed, `${level}: below, at rest`);
    }
  },
};

const QUESTIONS = ['Billing', 'Refunds'];
/** So long that it is still under way after several frames of seconds each. */
const verySlowly = { '--flg-duration-normal': '60s' } as CSSProperties;

function Questions() {
  const [slow, setSlow] = useState(false);
  const [more, setMore] = useState(false);
  return (
    <div style={{ ...column, ...(slow ? verySlowly : undefined) }}>
      <Button onClick={() => setMore(true)}>Say more</Button>
      <Button onClick={() => setSlow(true)}>Slowly</Button>
      <Accordion type="single">
        {QUESTIONS.map((name) => (
          <AccordionItem key={name} value={name}>
            <AccordionTrigger>{name}</AccordionTrigger>
            <AccordionContent>
              <div style={{ height: 200 }}>What there is to say about {name}.</div>
              {more && <div style={{ height: 50 }}>And more.</div>}
            </AccordionContent>
          </AccordionItem>
        ))}
      </Accordion>
    </div>
  );
}

/**
 * An item of an Accordion opens and closes by its height in every engine, also in those whose CSS
 * cannot run a height to `auto`; once it is open, it follows what it holds. In a `single` one the
 * item that closes makes the room for the one that opens, so that nothing below them moves.
 *
 * The browser does not hand out these transitions, so they cannot be stopped: the heights are read
 * as they are drawn, each once the last one has changed, however long a frame takes. They are made
 * long only once the ends have been seen.
 */
export const AccordionFolds: Story = {
  render: () => <Questions />,
  play: async ({ canvas, canvasElement }) => {
    const [first, second] = QUESTIONS.map((name) =>
      canvas.getByText(name, { selector: 'summary *, summary' }).closest('details')!,
    ) as [HTMLDetailsElement, HTMLDetailsElement];
    const accordion = canvasElement.querySelector('.flg-accordion')!;
    const contentOf = (item: Element) => item.querySelector('.flg-accordion-content')!;
    /** The content is laid out at its own height, however much of it is seen. */
    const fullOf = (item: Element) => heightOf(contentOf(item));
    const seenOf = (item: Element) => heightOf(item) - heightOf(item.querySelector('summary')!);
    const click = (item: Element) => userEvent.click(item.querySelector('summary')!);
    const expectOpen = (item: Element) =>
      eventually(() => {
        expect(seenOf(item)).toBeGreaterThan(fullOf(item) - 1);
        expect(item.getAttribute('style') ?? '').toBe('');
      });

    await click(first);
    await expect(first.open).toBe(true);
    await expectOpen(first);
    const before = heightOf(first);
    await userEvent.click(canvas.getByRole('button', { name: 'Say more' }));
    await eventually(() => expect(heightOf(first)).toBeCloseTo(before + 50, 0));

    await userEvent.click(canvas.getByRole('button', { name: 'Slowly' }));
    const read = () => ({
      closing: heightOf(first),
      opening: heightOf(second),
      all: heightOf(accordion),
    });
    const seen = [read()];
    const { all } = seen[0]!;
    await click(second);
    await expect([first.open, second.open]).toEqual([false, true]);
    // Three times, in frames that follow one another, the one is lower and the other is taller.
    for (let step = 1; step <= 3; step += 1) {
      const last = seen.at(-1)!;
      await eventually(() => {
        const now = read();
        seen.push(now);
        expect(now.closing, `lower, step ${step}`).toBeLessThan(last.closing - 0.1);
        expect(now.opening, `taller, step ${step}`).toBeGreaterThan(last.opening + 0.1);
      });
    }
    for (const [at, now] of seen.entries()) {
      const last = seen[at - 1] ?? now;
      await expect(now.closing, 'the one that closes only gets lower').toBeLessThanOrEqual(
        last.closing,
      );
      await expect(now.opening, 'the one that opens only gets taller').toBeGreaterThanOrEqual(
        last.opening,
      );
      await expect(Math.abs(now.all - all), 'what is below stays').toBeLessThanOrEqual(1);
    }
    // It is not closed yet, and its content is drawn until it is.
    await expect(contentOf(first).checkVisibility({ contentVisibilityAuto: true })).toBe(true);
  },
};

/**
 * In a row of a grid an item is as tall as its neighbour, whatever it holds itself. One that closes
 * there is closed for the keyboard too, and one that opens is let go of when its time is up, also
 * when a taller neighbour that opens after it has made it taller than what it holds.
 */
export const AccordionInARowFolds: Story = {
  render: () => (
    <Accordion
      type="multiple"
      defaultValue={QUESTIONS}
      style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', width: 480 }}
    >
      {QUESTIONS.map((name, at) => (
        <AccordionItem key={name} value={name}>
          <AccordionTrigger>{name}</AccordionTrigger>
          <AccordionContent>
            <Button>More about {name}</Button>
            <div style={{ height: at * 200 }} />
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  ),
  play: async ({ canvas, canvasElement }) => {
    const [item, neighbour] = canvasElement.querySelectorAll('details');
    const trigger = item!.querySelector('summary')!;
    const inside = canvas.getByRole('button', { name: 'More about Billing' });
    const inOther = canvas.getByRole('button', { name: 'More about Refunds' });
    const isDrawn = (one: Element) => one.checkVisibility({ contentVisibilityAuto: true });
    await expect(heightOf(item!)).toBeCloseTo(heightOf(neighbour!), 0);

    await userEvent.click(trigger);
    await expect(item!.open).toBe(false);
    await eventually(() => {
      expect(item).not.toHaveAttribute('data-folding');
      expect(isDrawn(inside)).toBe(false);
    });
    await expect(inside.closest('[inert]')).toBeNull();
    const real = await realUserEventFor('Tab passes over a closed item in a row');
    if (real) {
      trigger.focus();
      await real.keyboard('{Tab}');
      await expect(neighbour!.querySelector('summary')).toHaveFocus();
    }

    const others = neighbour!.querySelector('summary')!;
    await userEvent.click(others);
    await expect(neighbour!.open).toBe(false);
    await eventually(() => expect(isDrawn(inOther)).toBe(false));
    const closed = heightOf(item!);
    // In one task, so that the taller one opens before the other has unfolded, however slow this is.
    flushSync(() => trigger.click());
    const given = item!.getAttribute('style') ?? '';
    flushSync(() => others.click());
    await expect([item!.open, neighbour!.open]).toEqual([true, true]);
    // An engine whose CSS cannot run a height to `auto` is given one in pixels until then.
    if (!CSS.supports('interpolate-size', 'allow-keywords')) await expect(given).toContain('px');
    await eventually(() => {
      expect(item!.getAttribute('style') ?? '').toBe('');
      expect(neighbour!.getAttribute('style') ?? '').toBe('');
      expect(isDrawn(inside)).toBe(true);
      expect(heightOf(item!)).toBeGreaterThan(closed + 200);
    });
    await expect(heightOf(item!)).toBeCloseTo(heightOf(neighbour!), 0);
  },
};

const ORDERS = Array.from({ length: 6 }, (_, at) => ({ id: `O-${at + 1}`, city: 'Hue' }));

/**
 * The detail of a row slides in from above, out of nothing, when it is opened; the detail of the
 * last row gives the grid nothing to scroll as it goes past its place. One that is open already is
 * there at once when its page comes back.
 */
export const DetailRowSlidesIn: Story = {
  render: () => (
    <div style={{ ...column, width: 480 }}>
      {LEVELS.map((level) => (
        <div key={level} data-flg-motion={level} style={slowly}>
          <DataGrid
            caption={`Orders, ${level}`}
            data={ORDERS}
            rowKey="id"
            columns={[{ field: 'id', caption: 'Order', rowHeader: true }, { field: 'city' }]}
            defaultPage={{ index: 0, size: 3 }}
            renderDetail={(order) => <p style={{ margin: 0 }}>What was in {order.id}.</p>}
          />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    for (const level of LEVELS) {
      const grid = canvasElement.querySelector<HTMLElement>(`[data-flg-motion='${level}']`)!;
      const frame = grid.querySelector('.flg-data-grid-frame')!;
      await userEvent.click(within(grid).getByRole('button', { name: 'Show details of O-3' }));
      const content = within(grid).getByText('What was in O-3.').parentElement!;
      await holdSlides(content, 0);
      const start = content.getBoundingClientRect();
      await expect(getComputedStyle(content).opacity).toBe('0');
      const atPlace = [frame.clientWidth, frame.scrollHeight - frame.clientHeight];
      await holdSlides(content, PEAK);
      await expect(
        [frame.clientWidth, frame.scrollHeight - frame.clientHeight],
        `${level}: nothing to scroll`,
      ).toEqual(atPlace);
      await finishSlides(content);
      const place = content.getBoundingClientRect();
      await expect(getComputedStyle(content).opacity).toBe('1');
      await expect(start.top, `${level}: from above`).toBeLessThan(place.top - 10);

      for (const page of ['Next page', 'Previous page']) {
        await userEvent.click(within(grid).getByRole('button', { name: page }));
      }
      const back = await within(grid).findByText('What was in O-3.');
      await afterLayout();
      await expect(slidesIn(back.parentElement!)).toHaveLength(0);
      await userEvent.click(within(grid).getByRole('button', { name: 'Hide details of O-3' }));
      await expect(back).not.toBeInTheDocument();
    }
  },
};
