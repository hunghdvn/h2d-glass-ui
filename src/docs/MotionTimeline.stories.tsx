import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import { expect, within } from 'storybook/test';
import { eventually, expectSamePlace, holdSlides, LEVELS, slidesIn } from '../../.storybook/motion';
import {
  change,
  Changing,
  finish,
  leavingOf,
  MOMENTS,
  openTo,
  slowly,
} from '../../.storybook/motion-lists';
import { pointerAway } from '../../.storybook/real-input';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
} from '../components/dropdown-menu/DropdownMenu';
import { MenuItem } from '../components/menu/Menu';
import { Button } from '../components/button/Button';
import { Timeline, TimelineItem } from '../components/timeline/Timeline';
import type { TimelineProps } from '../components/timeline/Timeline';

// How the items of a Timeline make room for a new one, close the gap that one leaves, and go to
// another day (spec phase 10 §3.6). The rows that slide are the items and the labels of the groups.
// What a list does in a scroller, on a page and under a dialog is in `MotionLists.stories.tsx`.
// `no-visual`: nothing here is a look at rest.
const meta = {
  title: 'Foundation/Motion timeline',
  beforeEach: pointerAway,
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const VARIANTS = ['rail', 'gutter', 'cards'] as const;
type Variant = (typeof VARIANTS)[number];

/** An event: its title, when it was, and what is at the end of its item. */
type Event = readonly [title: string, time: string, end?: string];

const LEAD: Event = ['Lead', '2026-11-15T08:00:00Z'];
const CHAT: Event = ['Chat', '2026-11-14T11:30:00Z'];
const CALL: Event = ['Call', '2026-11-14T10:42:00Z'];
const MAIL: Event = ['Mail', '2026-11-14T09:15:00Z'];
const NOTE: Event = ['Note', '2026-11-13T16:20:00Z'];
const VISIT: Event = ['Visit', '2026-11-12T11:05:00Z'];
const DEAL: Event = ['Deal', '2026-11-12T08:30:00Z'];
const OFFER: Event = ['Offer', '2026-11-13T09:00:00Z', 'Open'];
const FAIR: Event = ['Fair', '2026-11-13'];
/** The same item two days earlier, between the same neighbours. */
const OLDER_MAIL: Event = ['Mail', '2026-11-12T12:00:00Z'];

interface Change {
  events: readonly Event[];
  /** What goes from the Timeline in groups of a day, and what comes: items, and labels of days. */
  gone: readonly string[];
  come: readonly string[];
}

const CHANGES: readonly Change[] = [
  // One comes at the top of a day that is there.
  { events: [CHAT, CALL, MAIL, NOTE, VISIT, DEAL], gone: [], come: ['Chat'] },
  // The only one of a day goes, and its label with it.
  { events: [CHAT, CALL, MAIL, VISIT, DEAL], gone: ['Yesterday', 'Note'], come: [] },
  // One gets another day. In a Timeline without days, nothing changes its place.
  { events: [CHAT, CALL, OLDER_MAIL, VISIT, DEAL], gone: ['Mail'], come: ['Mail'] },
  // Another day comes before the first one, whose label gets some room over it.
  { events: [LEAD, CHAT, CALL, OLDER_MAIL, VISIT, DEAL], gone: [], come: ['Tomorrow', 'Lead'] },
  // The last of all goes, and the one before it loses its rail and the room under it.
  { events: [LEAD, CHAT, CALL, OLDER_MAIL, VISIT], gone: ['Deal'], come: [] },
  // All of that is undone at once.
  {
    events: [CALL, MAIL, NOTE, VISIT, DEAL],
    gone: ['Tomorrow', 'Lead', 'Chat', 'Mail'],
    come: ['Mail', 'Yesterday', 'Note', 'Deal'],
  },
];
/** Those of the last change are also where each look begins. */
const START = CHANGES.at(-1)!.events;

interface Step {
  variant: Variant;
  events: readonly Event[];
}

/** Each look goes through all the changes. */
const STEPS: readonly Step[] = VARIANTS.flatMap((variant) =>
  [START, ...CHANGES.map(({ events }) => events)].map((events) => ({ variant, events })),
);

interface ActivityProps extends Omit<TimelineProps, 'children'> {
  events: readonly Event[];
  width: number;
}

/** A Timeline that is alone in its box, as `leavingOf` needs it. */
const Activity = ({ events, width, ...props }: ActivityProps) => (
  <div style={{ width }}>
    <Timeline now="2026-11-14T12:00:00Z" timeZone="UTC" {...props}>
      {events.map(([title, time, end]) => (
        <TimelineItem
          key={title}
          title={title}
          time={time}
          meta="Ada Lovelace"
          end={end && <Button size="sm">{end}</Button>}
          // In `cards`, the mark of this tone glows.
          tone={title === 'Call' ? 'accent' : undefined}
        >
          Two years, five percent off.
        </TimelineItem>
      ))}
    </Timeline>
  </div>
);

/** The items and the labels of the groups, from the top down. */
const rowsOf = (list: Element) => [
  ...list.querySelectorAll<HTMLElement>(
    [
      ':scope > .flg-timeline-item',
      ':scope > .flg-timeline-group > :first-child',
      ':scope > .flg-timeline-group > .flg-timeline-items > .flg-timeline-item',
    ].join(),
  ),
];
const nameOf = (row: Element) =>
  (row.querySelector('.flg-timeline-title, .flg-timeline-group-label') ?? row).textContent;

/** Where a row is drawn, with all that is in it. */
const drawn = (row: HTMLElement) => {
  const words = document.createRange();
  words.selectNodeContents(row);
  return {
    text: row.textContent,
    row: row.getBoundingClientRect(),
    /** The words of a label that is the row itself, and every element in any other row but a menu. */
    parts: [words, ...row.querySelectorAll(':not([popover], [popover] *)')].map((part) =>
      part.getBoundingClientRect(),
    ),
    /** Its pieces of the rail. */
    rail: ['::before', '::after']
      .map((pseudo) => {
        const { content, display, top, left, height } = getComputedStyle(row, pseudo);
        return [content, display, top, left, height].join(' ');
      })
      .join(' and '),
  };
};

type Drawn = ReturnType<typeof drawn>;

const SIDES = ['left', 'top', 'width', 'height'] as const;
/** What of a row is not drawn where it was. Each part is not asked with `expect`: there are thousands. */
const differences = (now: Drawn, then: Drawn, isGone: boolean): string[] => {
  const off = (what: string, at: DOMRect, was: DOMRect, sides: readonly (keyof DOMRect)[]) =>
    sides
      .filter((side) => Math.abs(Number(at[side]) - Number(was[side])) > 0.5)
      .map((side) => `${what}: ${side} is ${String(at[side])}, was ${String(was[side])}`);
  // Its time is another one, in a Timeline without days, and has another width.
  if (now.text !== then.text) return off('the row', now.row, then.row, ['left', 'top']);
  return [
    ...now.parts.flatMap((part, at) => off(`part ${at}`, part, then.parts[at]!, SIDES)),
    // One that stays may have another rail and another height by now.
    ...(isGone ? off('the row', now.row, then.row, SIDES) : []),
    ...(isGone && now.rail !== then.rail ? [`the rail is ${now.rail}, was ${then.rail}`] : []),
  ];
};

/**
 * The pairs of rows whose words are on top of each other, where one of the two comes or goes. What is
 * around the words has only the rail. Two that stay may come closer than this for a moment: each
 * goes past its place as its spring swings.
 */
const covered = (stay: readonly HTMLElement[], change: readonly HTMLElement[]) => {
  const placeOf = (row: HTMLElement) => {
    const { top, bottom } = row.getBoundingClientRect();
    const { paddingTop, paddingBottom } = getComputedStyle(row);
    return {
      name: nameOf(row),
      top: top + Number.parseFloat(paddingTop),
      bottom: Math.min(bottom - Number.parseFloat(paddingBottom), openTo(row)),
    };
  };
  const [still, changed] = [stay.map(placeOf), change.map(placeOf)];
  return changed.flatMap((one, index) =>
    [...still, ...changed.slice(index + 1)]
      .filter(({ top, bottom }) => Math.min(one.bottom, bottom) - Math.max(one.top, top) > 1)
      .map(({ name }) => `${one.name} and ${name}`),
  );
};

/**
 * Takes the Timelines in `frame` through all the changes, in both levels of motion. At first all that
 * was there is where it was, a row that goes looks as it did, and a new one is shut. On their way, no
 * words are on top of others. At last nothing is left of how they came there.
 */
const expectRowsSlide = async (frame: HTMLElement) => {
  const next = async () => {
    const step = (Number(frame.dataset.step) + 1) % STEPS.length;
    change(frame);
    await eventually(() => expect(frame.dataset.step).toBe(String(step)));
  };
  for (const level of LEVELS) {
    frame.setAttribute('data-flg-motion', level);
    for (const variant of VARIANTS) {
      const atRest = frame.innerHTML;
      const lists = [...frame.querySelectorAll<HTMLElement>('.flg-timeline')];
      for (const { gone, come } of CHANGES) {
        const before = lists.map((list) => new Map(rowsOf(list).map((row) => [row, drawn(row)])));
        await next();
        await holdSlides(frame, 0);
        for (const [index, list] of lists.entries()) {
          const what = `${level} ${variant} ${list.ariaLabel}`;
          const was = before[index]!;
          const rows = rowsOf(list);
          const leaving = leavingOf(list);
          const isStill = (row: HTMLElement) => rows.includes(row);
          // The rows themselves go, in their order, and no others.
          await expect(leaving.filter((row) => was.has(row)).map(nameOf), what).toEqual(
            [...was.keys()].filter((row) => !isStill(row)).map(nameOf),
          );
          if (list.ariaLabel === 'in days') {
            await expect(leaving.map(nameOf), what).toEqual(gone);
            await expect(rows.filter((row) => !was.has(row)).map(nameOf), what).toEqual(come);
          }
          const wrong = [...rows, ...leaving].flatMap((row) => {
            const then = was.get(row);
            const now = drawn(row);
            const open = openTo(row) - now.row.top;
            return (
              then ? differences(now, then, !isStill(row)) : open > 0.01 ? [`open by ${open}`] : []
            ).map((difference) => `${nameOf(row)}: ${difference}`);
          });
          await expect(wrong, `${what}, at first`).toEqual([]);
        }
        for (const time of MOMENTS) {
          await holdSlides(frame, time);
          for (const [index, list] of lists.entries()) {
            const rows = rowsOf(list);
            const isNew = (row: HTMLElement) => !before[index]!.has(row);
            await expect(
              covered(
                rows.filter((row) => !isNew(row)),
                [...rows.filter(isNew), ...leavingOf(list)],
              ),
              `${level} ${variant} ${list.ariaLabel}, at ${time}`,
            ).toEqual([]);
          }
        }
        await finish(frame);
      }
      await expect(frame.innerHTML).toBe(atRest);
      // The next look is a Timeline of its own, whose items are there from the start.
      await next();
      await expect(slidesIn(frame)).toHaveLength(0);
    }
  }
};

/**
 * In each look, in groups of a day and without them: an item comes at the top of its day, the only
 * one of a day takes the label with it, and one goes to another day, where React builds it again. All
 * that stays sets off from where it was.
 */
export const TimelineRows: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing steps={STEPS}>
      {({ variant, events }) => (
        <div key={variant} style={{ display: 'flex', gap: 32, height: 680 }}>
          <Activity aria-label="in days" groupBy="day" {...{ variant, events }} width={480} />
          <Activity aria-label="without days" {...{ variant, events }} width={480} />
        </div>
      )}
    </Changing>
  ),
  play: async ({ canvas }) => {
    await expectRowsSlide(canvas.getByTestId('frame'));
  },
};

/**
 * A narrow Timeline lays its items out in another way, which it finds from its own width. A row that
 * goes keeps that, since the empty copy of the Timeline that it is in has the same width.
 */
export const TimelineRowsInANarrowColumn: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing steps={STEPS}>
      {({ variant, events }) => (
        <div key={variant} style={{ height: 800 }}>
          <Activity aria-label="in days" groupBy="day" {...{ variant, events }} width={300} />
        </div>
      )}
    </Changing>
  ),
  play: async ({ canvas }) => {
    await expectRowsSlide(canvas.getByTestId('frame'));
  },
};

interface DeletableProps {
  /** What it is found by. */
  name: string;
  variant?: Variant;
  /** The class of the box that the Timeline is the last one in. */
  box?: string;
}

/**
 * A Timeline in groups of a day, where each item is deleted from a menu of its own, and the first one
 * with a button as well.
 */
const Deletable = ({ name, variant, box }: DeletableProps) => {
  const [events, setEvents] = useState(START);
  const timeline = (
    <Timeline
      aria-label={name}
      variant={variant}
      groupBy="day"
      now="2026-11-14T12:00:00Z"
      timeZone="UTC"
    >
      {events.map(([title, time]) => (
        <TimelineItem
          key={title}
          title={title}
          time={time}
          end={
            <DropdownMenu>
              <DropdownMenuTrigger size="sm" variant="ghost" aria-label={`Actions of ${title}`}>
                …
              </DropdownMenuTrigger>
              <DropdownMenuContent>
                <MenuItem
                  onSelect={() => setEvents((all) => all.filter(([other]) => other !== title))}
                >
                  Delete {title}
                </MenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          }
        >
          Two years, five percent off.
        </TimelineItem>
      ))}
    </Timeline>
  );
  return (
    <div data-testid={name} style={{ width: 480, minHeight: 620, ...slowly }}>
      <Button size="sm" onClick={() => setEvents((all) => all.slice(1))}>
        Delete the first
      </Button>
      <div className={box}>
        <p style={{ marginBlockStart: 0 }}>Activity</p>
        {timeline}
      </div>
      <div data-testid="below">Below it</div>
    </div>
  );
};

/** Opens the menu of an item, and gives it when it is in its place. */
const openMenuOf = async (frame: HTMLElement, title: string) => {
  within(frame)
    .getByRole('button', { name: `Actions of ${title}` })
    .click();
  const menu = await within(frame).findByRole('menu');
  await eventually(() => expect(menu.style.left).not.toBe(''));
  for (const animation of menu.getAnimations({ subtree: true })) animation.finish();
  return menu;
};
const topOfBelow = (frame: HTMLElement) =>
  within(frame).getByTestId('below').getBoundingClientRect().top;

/**
 * An item is deleted from its own menu. The menu fades where it was, and is not in the list of the
 * items meanwhile: the last one looks like the last one from the first frame on, and what is under
 * the Timeline moves once.
 */
export const TimelineRowGoesFromItsMenu: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', gap: 32 }}>
      {VARIANTS.map((variant) => (
        <Deletable key={variant} name={variant} variant={variant} />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const variant of VARIANTS) {
      const frame = canvas.getByTestId(variant);
      const list = within(frame).getByRole('list', { name: variant });
      // The last of its day, the last of all, and the only one of its day.
      for (const title of ['Mail', 'Deal', 'Note']) {
        const what = `${variant}, without ${title}`;
        const menu = await openMenuOf(frame, title);
        const place = menu.getBoundingClientRect();
        const before = new Map(rowsOf(list).map((row) => [row, drawn(row)]));
        within(menu).getByRole('menuitem').click();
        await holdSlides(frame, 0);

        const rows = rowsOf(list);
        await expect(rows.map(nameOf), what).not.toContain(title);
        const leaving = leavingOf(list);
        await expect(leaving.map(nameOf), what).toContain(title);
        const wrong = [...rows, ...leaving].flatMap((row) =>
          differences(drawn(row), before.get(row)!, !rows.includes(row)).map(
            (difference) => `${nameOf(row)}: ${difference}`,
          ),
        );
        await expect(wrong, `${what}, at first`).toEqual([]);
        const copy = frame.querySelector('.flg-menu[data-flg-leaving]')!;
        await expectSamePlace(copy.getBoundingClientRect(), place, `${what}: the menu`, 0.5);

        // What does not slide is as it stays.
        const looks = () => rows.map((row) => `${row.offsetHeight}px high, ${drawn(row).rail}`);
        const first = { looks: looks(), below: topOfBelow(frame) };
        await finish(frame);
        await expect({ looks: looks(), below: topOfBelow(frame) }, `${what}, at last`).toEqual(
          first,
        );
      }
    }
  },
};

/** How an app spaces out what is in a box: `space-y` of Tailwind, by its version. */
const SPACED = {
  'tailwind-4': ':not(:last-child) { margin-block-end: 16px }',
  'tailwind-3': ':not([hidden]) ~ :not([hidden]) { margin-block-start: 16px }',
};

/**
 * A Timeline is the last in a box, and for that has no margin. It is the last one for the page also
 * while an item and a menu fade beside it: the margin would go out of the box, and what is under it
 * would move twice.
 */
export const TimelineIsTheLastInItsBox: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', gap: 32 }}>
      {Object.entries(SPACED).map(([name, rule]) => (
        <div key={name}>
          <style>{`.${name} > ${rule}`}</style>
          <Deletable name={name} box={name} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const name of Object.keys(SPACED)) {
      const frame = canvas.getByTestId(name);
      const list = within(frame).getByRole('list', { name });
      const layout = () =>
        [list, list.parentElement!, within(frame).getByTestId('below')].map((one) =>
          one.getBoundingClientRect().toJSON(),
        );
      const expectItGoes = async (title: string, place?: DOMRect) => {
        await holdSlides(frame, 0);
        await expect(leavingOf(list).map(nameOf), name).toContain(title);
        const copy = frame.querySelector('.flg-menu[data-flg-leaving]');
        if (place) {
          await expectSamePlace(copy!.getBoundingClientRect(), place, `${name}: the menu`, 0.5);
        }
        const first = layout();
        await finish(frame);
        await expect(layout(), `${name}, without ${title}`).toEqual(first);
      };

      within(frame).getByRole('button', { name: 'Delete the first' }).click();
      await expectItGoes('Call');
      const menu = await openMenuOf(frame, 'Note');
      const place = menu.getBoundingClientRect();
      within(menu).getByRole('menuitem').click();
      await expectItGoes('Note', place);
    }
  },
};

/** What an app lays the groups of a Timeline out with, by CSS of its own. */
const MOVED_GROUPS = {
  transform: 'transform: translate(-20px, 10px)',
  translate: 'translate: -20px 10px',
  scale: 'scale: 0.9',
  room: 'margin-block-end: 20px',
};

/**
 * An item that goes lies where it was drawn, also when the app has shifted or scaled the group that it
 * was in: the empty copy of the group, which it fades in, is neither shifted nor scaled.
 */
export const TimelineGroupsThatTheAppHasMoved: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing
      steps={[
        [CALL, MAIL, NOTE, OFFER, VISIT, DEAL],
        [CALL, NOTE, OFFER, VISIT, DEAL],
        [CALL, NOTE, VISIT, DEAL],
        [CALL, NOTE, VISIT],
      ]}
    >
      {(events) => (
        <div style={{ display: 'flex', gap: 24 }}>
          {Object.entries(MOVED_GROUPS).map(([name, rule]) => (
            <div key={name} className={`moved-${name}`}>
              <style>{`.moved-${name} .flg-timeline-group { ${rule} }`}</style>
              <Activity aria-label={name} groupBy="day" events={events} width={220} />
            </div>
          ))}
        </div>
      )}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const lists = Object.keys(MOVED_GROUPS).map((name) =>
      within(frame).getByRole('list', { name }),
    );
    for (const title of ['Mail', 'Offer', 'Deal']) {
      const places = lists.map((list) =>
        rowsOf(list)
          .find((row) => nameOf(row) === title)!
          .getBoundingClientRect(),
      );
      change(frame);
      await holdSlides(frame, 0);
      for (const [index, list] of lists.entries()) {
        const leaving = leavingOf(list);
        await expect(leaving.map(nameOf), list.ariaLabel!).toEqual([title]);
        const now = leaving[0]!.getBoundingClientRect();
        await expectSamePlace(now, places[index]!, `${list.ariaLabel}: ${title}`, 0.5);
      }
      await finish(frame);
    }
  },
};

/** The only item with something at its end goes, and then the only one that has a date for a time. */
const ONLY_ONES: readonly (readonly Event[])[] = [
  [CALL, MAIL, NOTE, OFFER, FAIR, DEAL],
  [CALL, MAIL, NOTE, FAIR, DEAL],
  [CALL, MAIL, NOTE, DEAL],
];

/**
 * The columns of all the items go by what the items hold: one for what is at their ends, and a wider
 * one for the times when one of those is a date. The item that it was for keeps it as it goes, and the
 * others have it no more.
 */
export const TimelineRowKeepsItsColumns: Story = {
  tags: ['no-visual'],
  render: () => (
    <Changing steps={ONLY_ONES}>
      {(events) => (
        <div style={{ display: 'flex', gap: 32, height: 900 }}>
          <Activity aria-label="wide" variant="cards" events={events} width={560} />
          <Activity aria-label="narrow" variant="cards" events={events} width={300} />
          <Activity
            aria-label="times"
            variant="gutter"
            timeFormat="time"
            events={events}
            width={300}
          />
        </div>
      )}
    </Changing>
  ),
  play: async ({ canvas }) => {
    const frame = canvas.getByTestId('frame');
    const lists = canvas.getAllByRole('list');
    for (const gone of ['Offer', 'Fair']) {
      const before = lists.map((list) => new Map(rowsOf(list).map((row) => [row, drawn(row)])));
      const had = lists.map((list) => [list.dataset.hasEnd, list.dataset.dates]);
      change(frame);
      await holdSlides(frame, 0);
      for (const [index, list] of lists.entries()) {
        const what = `${list.ariaLabel}: ${gone}, at first`;
        const leaving = leavingOf(list);
        await expect(leaving.map(nameOf), what).toEqual([gone]);
        const then = before[index]!.get(leaving[0]!)!;
        await expect(differences(drawn(leaving[0]!), then, true), what).toEqual([]);
      }
      // The others have another column by now, or this would say nothing.
      await expect(lists.map((list) => [list.dataset.hasEnd, list.dataset.dates])).not.toEqual(had);
      await finish(frame);
    }
  },
};

/** How far the shadows of an element reach out of it: their blur, and how far they are moved. */
const SHADOW = /(-?[\d.]+)px (-?[\d.]+)px ([\d.]+)px (-?[\d.]+)px( inset)?/g;

/**
 * All that is drawn of a row is within 24px of it, shadows too: what slides is cut off there, and
 * would otherwise lose an edge at its first frame and get it back at its last one.
 */
export const TimelineRowsReach24px: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', gap: 48, padding: 24 }}>
      {VARIANTS.map((variant) => (
        <Activity
          key={variant}
          aria-label={variant}
          groupBy="day"
          variant={variant}
          events={START}
          width={300}
        />
      ))}
    </div>
  ),
  play: async ({ canvas }) => {
    for (const variant of VARIANTS) {
      let shadows = 0;
      for (const row of rowsOf(canvas.getByRole('list', { name: variant }))) {
        const box = row.getBoundingClientRect();
        for (const part of [row, ...row.querySelectorAll('*')]) {
          // A time that this look draws elsewhere is nowhere.
          if (!part.getClientRects().length) continue;
          const { left, top, right, bottom } = part.getBoundingClientRect();
          const reach = (x = 0, y = 0, far = 0) =>
            Math.max(
              box.left - (left + x - far),
              box.top - (top + y - far),
              right + x + far - box.right,
              bottom + y + far - box.bottom,
            );
          await expect(reach(), `${variant}: ${nameOf(row)}`).toBeLessThanOrEqual(24);
          for (const [, x, y, blur, spread, inset] of getComputedStyle(part).boxShadow.matchAll(
            SHADOW,
          )) {
            if (inset) continue;
            shadows += 1;
            await expect(
              reach(Number(x), Number(y), Number(blur) + Number(spread)),
              `${variant}: a shadow in ${nameOf(row)}`,
            ).toBeLessThanOrEqual(24);
          }
        }
      }
      // The others are flat.
      await expect(shadows > 0, `${variant} has shadows`).toBe(variant === 'cards');
    }
  },
};
