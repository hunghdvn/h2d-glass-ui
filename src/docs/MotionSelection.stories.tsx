import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { expect, userEvent, within } from 'storybook/test';
import { eventually, expectSamePlace } from '../../.storybook/motion';
import { realUserEventFor, settled } from '../../.storybook/real-input';
import { afterLayout } from '../../.storybook/viewport';
import { Dialog, DialogContent, DialogTitle, DialogTrigger } from '../components/dialog/Dialog';
import { SegmentedControl } from '../components/segmented-control/SegmentedControl';
import type { SegmentedControlProps } from '../components/segmented-control/SegmentedControl';
import { SegmentedControlItem } from '../components/segmented-control/SegmentedControlItem';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../components/tabs/Tabs';
import type { TabsProps } from '../components/tabs/Tabs';

// How the mark of the selected one goes to the next one (spec phase 10 §3.4). No story here
// compares times: a slide is made ten seconds long, stopped, and read where it is stopped.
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
 * The content of a tab comes in from the side that its tab is on, and fades in. It is cut off at
 * the edge of the Tabs meanwhile, on that axis alone, so a Dialog around it shows no scrollbar.
 * What is there from the start does not move.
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
        const along = kind === 'row' ? 'overflowX' : 'overflowY';
        const across = kind === 'row' ? 'overflowY' : 'overflowX';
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
          await expect(getComputedStyle(tabs)[along]).toBe('clip');
          await expect(getComputedStyle(tabs)[across]).toBe('visible');
          await finishSlides(tabs);
          await expect(getComputedStyle(tabs)[along]).toBe('visible');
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
        // Tabs that are cut off do not scroll, but still say how far their panel reaches.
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
 * at the right edge of the page still gives it nothing to scroll, and nor do tabs there.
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
