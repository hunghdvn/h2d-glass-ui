// The behaviour stories of Kanban for dragging a card. They share the `title` of
// Kanban.stories.tsx, so their ids stay those of one set of stories: Storybook accepts two CSF files
// with one title as long as no two stories have one id.

import type { Meta, StoryObj } from '@storybook/react-vite';
import { startTransition, useState } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import {
  AnsweringBoard,
  CONTACT,
  LOST_DEALS,
  MovingBoard,
  NEGOTIATION,
  PROSPECT,
  WON,
  applySorted,
  byAmount,
  day,
  dealCard,
  dealColumn,
  dragColumns,
  kanbanDecorators,
  kanbanParameters,
  vi,
} from '../../../.storybook/kanban-deals';
import type { Deal } from '../../../.storybook/kanban-deals';
import {
  TILT,
  ZONE,
  alphaOf,
  animationsOf,
  atSize,
  centreOf,
  clearOf,
  clicksOf,
  dragsSeen,
  dropAt,
  floatingOf,
  frameUntil,
  landed,
  letGo,
  lifted,
  msOf,
  popoverOf,
  pressHeld,
  slotPoint,
} from '../../../.storybook/kanban-drag';
import type { HeldDrag, Point } from '../../../.storybook/kanban-drag';
import {
  WAIT,
  all,
  bodyOf,
  box,
  card,
  column,
  css,
  delay,
  handleOf,
  linkOf,
  marked,
  middle,
  middleX,
  moveKeys,
  near,
  rootOf,
  settle,
  size,
  whereIs,
} from '../../../.storybook/kanban-queries';
import { onPlatform } from '../../../.storybook/platform';
import { realFinger, realUserEventFor, settled } from '../../../.storybook/real-input';
import type { RealUserEvent } from '../../../.storybook/real-input';
import { afterLayout } from '../../../.storybook/viewport';
import { withoutHover } from '../../../.storybook/without-hover';
import { Button } from '../button/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '../dialog/Dialog';
import { Kanban, KanbanColumn } from './Kanban';
import type { KanbanProps } from './Kanban';

const meta = {
  title: 'Components/Kanban',
  component: Kanban,
  decorators: kanbanDecorators,
  parameters: kanbanParameters,
} satisfies Meta<typeof Kanban>;

export default meta;
type Story = StoryObj<typeof meta>;

// ---------------------------------------------------------------------------------------------------
// Dragging, in the real engines (spec §3.4, §3.7, §3.10; §7 layers 2 and 3). Vitest's userEvent has
// no press that stays down, so a drag that a play holds is made of pointer events the browser does
// not know, of the pointer `HELD`: the board follows a pointer of any id the same, and the layout,
// the styles and the scrolling are the browser's. No real input has that id. A real hover moves
// the real mouse with no button down, which would end a drag of the real mouse's own pointer. What
// only real input shows is real: a drop (`real.dragAndDrop`), the click that it must not make and
// the text that it must not select, and the hover and the wheel that come while a drag is held.

/** More deals, so that a column overflows a board with a height. */
const MORE_DEALS: Deal[] = [
  {
    value: 'm1',
    title: 'Hội thảo khách hàng',
    company: 'Công ty Bình Minh',
    amount: '120.000.000 ₫',
    when: day('08/12'),
    owner: 'HN',
  },
  {
    value: 'm2',
    title: 'Phần mềm nhân sự',
    company: 'Tập đoàn Hưng Thịnh',
    amount: '300.000.000 ₫',
    when: day('11/12'),
    owner: 'LH',
  },
  {
    value: 'm3',
    title: 'Máy chủ dự phòng',
    company: 'Ngân hàng Đông Á',
    amount: '540.000.000 ₫',
    owner: 'PH',
  },
  {
    value: 'm4',
    title: 'Thiết bị mạng',
    company: 'Trường Đại học Lạc Hồng',
    amount: '210.000.000 ₫',
    when: day('19/12'),
    owner: 'BT',
  },
  {
    value: 'm5',
    title: 'Bảo hiểm nhóm',
    company: 'Công ty Nam Việt',
    amount: '160.000.000 ₫',
    when: day('22/12'),
    owner: 'VL',
  },
];

/** What the apps of the drag stories hear, and the press on a card whose title is a button. */
const dragMoves = fn();

const sortedDragMoves = fn();

const touchMoves = fn();

const autoMoves = fn();

const motionMoves = fn();

const dealOpened = fn();

/** "Tiềm năng" takes no card that moves, and the app says why. */
const prospectWantsReason: NonNullable<KanbanProps['canMove']> = (_card, _from, to) =>
  to === 'prospect' ? 'Cần lý do' : true;

/**
 * The cards of "Tiếp cận" on the board of the mouse: "Gói CRM 50 người dùng" holds a button of the
 * app's, and the title of "Hội thảo khách hàng" is a button (`onSelect`).
 */
const contactCard = (deal: Deal) =>
  dealCard(
    deal,
    deal.value === 'c1'
      ? {
          children: (
            <Button variant="ghost" size="sm">
              Gọi lại
            </Button>
          ),
        }
      : deal.value === 'm1'
        ? { href: undefined, onSelect: dealOpened }
        : undefined,
  );

/**
 * The boards of the mouse. A pipeline of four columns of 272px and the strip of "Chốt thua", 460px
 * tall, whose "Tiếp cận" overflows: "Tiềm năng" turns a card down with the reason "Cần lý do". A
 * sorted board. And, behind the story's button, a board in a Dialog.
 */
function MouseDragBoards() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <nav aria-label="Story" style={{ padding: '16px 48px 0' }}>
        <Button onClick={() => setOpen(true)}>Bảng trong hộp thoại</Button>
      </nav>
      <main
        style={{
          display: 'flex',
          flexDirection: 'column',
          gap: 16,
          width: 1180,
          margin: '16px 48px',
        }}
      >
        <div style={{ height: 460 }}>
          <AnsweringBoard
            aria-label="Pipeline bán hàng"
            columnWidth={272}
            canMove={prospectWantsReason}
            heard={dragMoves}
            {...vi}
            start={{
              prospect: PROSPECT,
              contact: [...CONTACT, ...MORE_DEALS],
              negotiation: NEGOTIATION,
              won: WON,
              lost: LOST_DEALS,
            }}
            columns={(lanes) => [
              dealColumn('prospect', 'Tiềm năng', lanes.prospect!),
              <KanbanColumn key="contact" value="contact" title="Tiếp cận">
                {lanes.contact!.map(contactCard)}
              </KanbanColumn>,
              dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' }),
              dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' }),
              dealColumn('lost', 'Chốt thua', lanes.lost!, {
                tone: 'danger',
                collapsible: true,
                defaultCollapsed: true,
              }),
            ]}
          />
        </div>
        <div style={{ width: 612 }}>
          <AnsweringBoard
            aria-label="Pipeline tự sắp"
            columnWidth={272}
            order="sorted"
            heard={sortedDragMoves}
            apply={applySorted}
            {...vi}
            start={{ proposal: byAmount(CONTACT), signed: byAmount(WON) }}
            columns={(lanes) => [
              dealColumn('proposal', 'Đề xuất', lanes.proposal!, { tone: 'accent' }),
              dealColumn('signed', 'Đã ký', lanes.signed!, { tone: 'success' }),
            ]}
          />
        </div>
      </main>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="lg">
          <DialogHeader>
            <DialogTitle>Deal của tuần</DialogTitle>
          </DialogHeader>
          <MovingBoard
            aria-label="Deal của tuần"
            {...vi}
            start={{ negotiation: NEGOTIATION.slice(0, 2), won: WON }}
            columns={(lanes) => [
              dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' }),
              dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' }),
            ]}
          />
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * What the plays of the two mouse stories share: their boards, the click guard of the story, and
 * the drags seen on the page. `stop` takes the guard and the watch off.
 */
function mouseKit(canvas: HTMLElement) {
  const [root, sorted] = all(canvas, '.flg-kanban') as [HTMLElement, HTMLElement];
  const clicks = clicksOf();
  const drags = dragsSeen();
  return {
    root,
    sorted,
    frame: canvas.querySelector<HTMLElement>('main')!,
    clicks,
    drags,
    link: (title: string) => linkOf(card(root, title))!,
    /** A real drag and drop, which the press must have become. */
    drop: async (real: RealUserEvent, item: Element, target: Element, point: Point) => {
      const before = drags.count();
      await dropAt(real, item, target, point);
      await expect(drags.count(), 'the press became a drag').toBe(before + 1);
    },
    /** The end of a drop that moved a card: it has landed, the focus followed it, and no mark. */
    dropped: async (board: HTMLElement, title: string, name: string, index: number) => {
      await landed(board);
      await waitFor(() => {
        expect(whereIs(board, title)).toEqual({ column: name, index });
        expect(linkOf(card(board, title))).toHaveFocus();
      }, WAIT);
      await expect(marked(board)).toEqual([]);
    },
    /** What no drop does: a click, or text selected. */
    clean: async () => {
      await expect(clicks.heard, 'no drop makes a click').toEqual([]);
      await expect(getSelection()?.toString() ?? '').toBe('');
    },
    /** Nothing scrolled the page, so every place measured before a press held. */
    still: () => expect(document.scrollingElement!.scrollTop).toBe(0),
    stop: () => {
      clicks.stop();
      drags.stop();
    },
  };
}

/**
 * Dragging with a mouse (spec §3.4, §3.7, §4.3), in a window of 1440 × 900.
 *
 * A held drag first. Over "Tiềm năng", which turns the card down: the column is `refused`, its
 * cards dimmed, its label says "Cần lý do", the page has the cursor `not-allowed`, and the slot is
 * back at the old place of the card. Then between the two cards of "Chốt thắng": the column is the
 * target (an outline of 2px, the accent at 9% under it), the slot is as tall as the card and the
 * card after it moves down for it, and the floating card is tilted, as wide as the card and held
 * where it was pressed. The card that was pressed keeps the focus all through, hidden by its
 * opacity. After Esc, the focus is still on it.
 *
 * Then real input. A press that moves less than 4px is a click: the link's own (the story cancels
 * it), the `onSelect` of a title that is a button, the menu of a handle. A press on a button of the
 * app's in a card drags nothing. While a drag is held, the real pointer over another card does not
 * lift it, and the wheel scrolls the body of "Tiếp cận" under it, and the slot follows the pointer.
 * A drop between the two cards of "Chốt thắng" moves the card there, makes no click and selects no
 * text, and the focus is on the card in its new place once the floating card has landed. A board in
 * a Dialog: the floating card is drawn over the Dialog. The other drops are KanbanMouseDrops': a
 * real drop takes nearly a second in WebKit, so all of them in one story would come near the limit
 * of 30 s a story on the Linux WebKit of CI, which runs up to twice as slow.
 *
 * The play ends with a drag held over "Chốt thắng", so that axe looks at a board in the middle of a
 * drag (spec §7 layer 3).
 */
export const KanbanMouseDrag: Story = {
  tags: ['no-visual'],
  beforeEach: [letGo],
  // A stage that does not scroll: Playwright scrolls what it presses into view, and a scroll
  // between a press and its release would move the board under the pointer.
  parameters: { stage: 'page' },
  render: () => <MouseDragBoards />,
  play: async ({ canvasElement }) => {
    dragMoves.mockClear();
    dealOpened.mockClear();
    const real = await realUserEventFor(
      'KanbanMouseDrag: the drop, the presses, the hover and the wheel of a real mouse',
    );
    const kit = mouseKit(canvasElement);
    const { root, frame, clicks, drags, link } = kit;
    const n1 = 'Gia hạn hợp đồng 2027';
    const n4 = 'Tủ điện công nghiệp';

    /** The held drag: the target, the refusal, the slot and the floating card; the focus stays. */
    const looks = async () => {
      const source = card(root, n1);
      const { width, height } = box(source);
      const prospect = column(root, 'Tiềm năng');
      const negotiation = column(root, 'Đàm phán');
      const won = column(root, 'Chốt thắng');
      const refusing = { x: middleX(prospect), y: middle(bodyOf(prospect)) };
      const between = slotPoint(won, 1);
      const [w1, w2] = all(won, 'li.flg-kanban-card') as [HTMLElement, HTMLElement];
      const hidden = async () => {
        await expect(source).toHaveAttribute('data-dragging-source');
        await expect(css(source).opacity).toBe('0');
        await expect(css(source).visibility).toBe('visible');
        await expect(link(n1)).toHaveFocus();
      };

      const drag = pressHeld(source);
      await expect(link(n1)).toHaveFocus();
      await drag.to(refusing);
      await lifted(root);
      await hidden();
      await expect(prospect).toHaveAttribute('data-drop', 'refused');
      await expect(css(document.body).cursor).toBe('not-allowed');
      for (const item of all(prospect, 'li.flg-kanban-card')) {
        await expect(css(item).opacity).toBe('0.45');
      }
      const layer = prospect.querySelector<HTMLElement>(':scope > .flg-kanban-refusal')!;
      await expect(css(layer).display).toBe('flex');
      const label = layer.querySelector<HTMLElement>('.flg-kanban-refusal-label')!;
      await expect(label).toHaveAttribute('data-reason', 'Cần lý do');
      const pad = css(label);
      await expect([pad.paddingTop, pad.paddingRight, pad.paddingBottom, pad.paddingLeft]).toEqual([
        '5px',
        '12px',
        '5px',
        '9px',
      ]);
      await expect(pad.borderTopLeftRadius).toBe('9999px');
      await expect(getComputedStyle(label, '::after').content).toContain('Cần lý do');
      // A refusing target puts the slot back at the old place of the card.
      const home = negotiation.querySelector<HTMLElement>('li.flg-kanban-slot')!;
      await expect(home).toHaveAttribute('data-active');
      await near(home.offsetTop, source.offsetTop, 'the slot at the old place');
      await near(box(home).height, height, 'the slot');

      await drag.to(between);
      await expect(prospect).not.toHaveAttribute('data-drop');
      await expect(won).toHaveAttribute('data-drop', 'target');
      await expect(css(document.body).cursor).toBe('grabbing');
      const edge = css(won);
      await expect([edge.outlineStyle, edge.outlineWidth, edge.outlineOffset]).toEqual([
        'solid',
        '2px',
        '-1px',
      ]);
      // The accent at 9%: of `--flg-accent-solid`, whose own alpha (0.75 in dark) the outline has.
      const accent = alphaOf(edge.outlineColor);
      const wash = alphaOf(getComputedStyle(won, '::before').backgroundColor);
      const off = Math.abs(wash - 0.09 * accent);
      await expect(off, `the target's wash is ${wash} of ${accent}`).toBeLessThan(0.005);
      await expect(home).not.toHaveAttribute('data-active');
      const slot = won.querySelector<HTMLElement>('li.flg-kanban-slot')!;
      await expect(slot).toHaveAttribute('data-active');
      await near(box(slot).height, height, 'the slot');
      await near(slot.offsetTop, w1.offsetTop + w1.offsetHeight + 8, 'the slot after w1');
      // The cards slide to their shifts.
      await settled(won);
      await near(new DOMMatrixReadOnly(css(w2).transform).f, height + 8, 'the shift of w2');
      const copy = floatingOf(root)!;
      await expect(popoverOf(root).matches(':popover-open')).toBe(true);
      await expect(css(copy).rotate).toBe(`${TILT}deg`);
      await near(Number.parseFloat(css(copy).width), width, 'the floating card');
      await near(middleX(copy), between.x, 'the middle of the floating card');
      await near(middle(copy), between.y, 'the middle of the floating card');
      await hidden();
      drag.cancel();
      await landed(root);
      await expect(link(n1)).toHaveFocus();
      await expect(whereIs(root, n1)).toEqual({ column: 'Đàm phán', index: 0 });
    };

    /** The last state: a drag held over "Chốt thắng", at its third place. */
    const holdOn = async () => {
      const won = column(root, 'Chốt thắng');
      const at = slotPoint(won, 2);
      const body = bodyOf(won);
      if (body.scrollHeight > body.clientHeight) await clearOf(at, box(body), 'its body');
      const drag = pressHeld(card(root, n4));
      await drag.to(at);
      await lifted(root);
      await expect(won).toHaveAttribute('data-drop', 'target');
      await expect(link(n4)).toHaveFocus();
    };

    try {
      await atSize(1440, 900, async () => {
        await looks();
        if (!real) {
          await holdOn();
          return;
        }
        const won = column(root, 'Chốt thắng');
        const contact = column(root, 'Tiếp cận');

        // Esc ends a held drag, and the focus is still on the card.
        const escaped = pressHeld(card(root, n1));
        await escaped.to(slotPoint(won, 1));
        await lifted(root);
        await real.keyboard('{Escape}');
        await landed(root);
        await expect(link(n1)).toHaveFocus();
        await expect(whereIs(root, n1)).toEqual({ column: 'Đàm phán', index: 0 });
        // The button that Esc found down is let go where the page cannot hear it.
        escaped.cancel();

        // Less than 4px is a press: the link's click, `onSelect`, the menu of the handle.
        const started = drags.count();
        const pressed = card(root, n1);
        const half = { x: box(pressed).width / 2, y: box(pressed).height / 2 };
        await real.dragAndDrop(pressed, pressed, {
          sourcePosition: half,
          targetPosition: { x: half.x + 3, y: half.y },
        });
        await waitFor(() => expect(clicks.heard).toEqual([link(n1)]), WAIT);
        await expect(link(n1)).toHaveFocus();
        const button = within(contact).getByRole('button', { name: 'Hội thảo khách hàng' });
        const onButton = { x: box(button).width / 2, y: box(button).height / 2 };
        await real.dragAndDrop(button, button, {
          sourcePosition: onButton,
          targetPosition: { x: onButton.x + 3, y: onButton.y },
        });
        await expect(dealOpened).toHaveBeenCalledTimes(1);
        const menu = root.querySelector<HTMLElement>(':scope > .flg-kanban-menu')!;
        const grip = handleOf(card(root, 'Nâng cấp máy chủ'));
        const onGrip = { x: box(grip).width / 2, y: box(grip).height / 2 };
        await real.dragAndDrop(grip, grip, {
          sourcePosition: onGrip,
          targetPosition: { x: onGrip.x + 3, y: onGrip.y },
        });
        await waitFor(() => {
          expect(menu.matches(':popover-open')).toBe(true);
          expect(grip).toHaveAttribute('aria-expanded', 'true');
        }, WAIT);
        await real.keyboard('{Escape}');
        await waitFor(() => expect(menu.matches(':popover-open')).toBe(false), WAIT);
        // A press on a button of the app's drags nothing.
        const callBack = within(card(root, 'Gói CRM 50 người dùng')).getByRole('button', {
          name: 'Gọi lại',
        });
        await dropAt(real, callBack, frame, slotPoint(won, 1));
        await settle();
        await expect(drags.count(), 'none of these presses became a drag').toBe(started);
        await expect(dragMoves).not.toHaveBeenCalled();
        getSelection()?.removeAllRanges();
        clicks.heard.length = 0;

        // While a drag is held, the real pointer over another card does not lift it: it has the
        // shift of the drag and nothing else, and no wash.
        const held = pressHeld(card(root, n1));
        await held.to(slotPoint(won, 1));
        await lifted(root);
        const passed = card(root, 'Nâng cấp máy chủ');
        await real.hover(passed);
        await expect(matchMedia('(hover: hover)').matches, 'the page hovers').toBe(true);
        await expect(passed.matches(':hover')).toBe(true);
        await settled(passed);
        await expect(css(passed).translate).toBe('none');
        const shift = Number.parseFloat(passed.style.getPropertyValue('--flg-kanban-shift'));
        await near(shift, -(box(card(root, n1)).height + 8), 'the shift of the card passed over');
        const moved = new DOMMatrixReadOnly(css(passed).transform);
        await expect([moved.a, moved.b, moved.c, moved.d, moved.e]).toEqual([1, 0, 0, 1, 0]);
        await near(moved.f, shift, 'the card passed over');
        await expect(alphaOf(getComputedStyle(passed, '::before').backgroundColor)).toBe(0);

        // The wheel, while the drag is held over "Tiếp cận", scrolls its body, and the slot follows
        // the pointer: it stays under it, at a later place.
        const body = bodyOf(contact);
        await expect(body.scrollHeight).toBeGreaterThan(body.clientHeight + 120);
        const inBody = { x: middleX(contact), y: middle(body) };
        await clearOf(inBody, box(body), 'the body of "Tiếp cận"');
        await held.to(inBody);
        await expect(contact).toHaveAttribute('data-drop', 'target');
        const slot = contact.querySelector<HTMLElement>('li.flg-kanban-slot')!;
        const list = contact.querySelector<HTMLElement>('ol.flg-kanban-cards')!;
        const tallest = Math.max(
          ...all(contact, 'li.flg-kanban-card').map((item) => size(item)[1]!),
        );
        // Where the slot is going: its `top` slides.
        const placed = () => Number.parseFloat(slot.style.top);
        const underPointer = async (when: string) => {
          const top = box(list).top + placed();
          await expect(
            Math.abs(top - inBody.y),
            `the slot ${when} is ${top - inBody.y}px from the pointer`,
          ).toBeLessThanOrEqual(tallest / 2 + 16);
        };
        await expect(slot).toHaveAttribute('data-active');
        await underPointer('before the wheel');
        const before = placed();
        await real.wheel(body, { delta: { y: 120 } });
        // Read once a frame: at rest when three reads in a row are the same, past the top.
        const reads: number[] = [];
        await frameUntil(() => {
          reads.push(body.scrollTop);
          const [a, b, c] = reads.slice(-3);
          return c !== undefined && c > 0 && a === b && b === c;
        }, 'the body has stopped scrolling');
        await afterLayout();
        await expect(placed()).toBeGreaterThan(before);
        await underPointer('after the wheel');
        held.cancel();
        await landed(root);
        body.scrollTop = 0;
        await expect(dragMoves).not.toHaveBeenCalled();

        // A real drop between the two cards of "Chốt thắng": the focus is on the link of n1 there
        // once the floating card has landed.
        await kit.drop(real, card(root, n1), frame, slotPoint(won, 1));
        await expect(dragMoves).toHaveBeenLastCalledWith({
          card: 'n1',
          from: { column: 'negotiation', index: 0 },
          to: { column: 'won', index: 1, after: 'w1', before: 'w2' },
        });
        await kit.dropped(root, n1, 'Chốt thắng', 1);
        await kit.clean();

        // A board in a Dialog: the floating card is drawn over the Dialog, which went into the top
        // layer before it, also where it runs past the panel. Its popover is inert and takes no
        // pointer, which keeps it out of hit testing: both are lifted for the time of the look.
        await real.click(
          within(canvasElement).getByRole('button', { name: 'Bảng trong hộp thoại' }),
        );
        const dialog = await waitFor(() => {
          const found = document.querySelector<HTMLDialogElement>('dialog.flg-dialog[open]');
          expect(found).not.toBeNull();
          return found!;
        }, WAIT);
        const panel = dialog.querySelector<HTMLElement>('.flg-dialog-panel')!;
        await settled(panel);
        const inner = dialog.querySelector<HTMLElement>('.flg-kanban')!;
        const lid = pressHeld(card(inner, n1));
        await lid.to({ x: middleX(panel), y: box(panel).bottom });
        await lifted(inner);
        // The board has no height, so the room the drag gives "Chốt thắng" for the card makes it
        // taller, and the panel, which the Dialog centres, with it: the pointer goes to the bottom
        // of the panel as it is now.
        await lid.to({ x: middleX(panel), y: box(panel).bottom });
        await expect(dialog.matches(':modal')).toBe(true);
        await expect(popoverOf(inner).matches(':popover-open')).toBe(true);
        const copy = floatingOf(inner)!;
        const lidPopover = popoverOf(inner);
        await expect(lidPopover.inert).toBe(true);
        lidPopover.inert = false;
        copy.style.pointerEvents = 'auto';
        try {
          for (const y of [box(panel).bottom - 6, box(panel).bottom + 6]) {
            const hit = document.elementFromPoint(middleX(panel), y);
            await expect(copy.contains(hit), `the floating card is on top at y ${y}`).toBe(true);
          }
        } finally {
          copy.style.removeProperty('pointer-events');
          lidPopover.inert = true;
        }
        lid.cancel();
        await landed(inner);
        await real.keyboard('{Escape}');
        await waitFor(() => expect(dialog.open).toBe(false), WAIT);
        await kit.still();

        // Enter and Space of a real keyboard do not open the card that is dragged, here one whose
        // title is a button (`onSelect`): Chromium and WebKit press a button when Space is let go
        // (PR #69 review). Only the held drag comes after it: the keys put the page in the keyboard
        // modality, where a focused card is raised (`:focus-visible`) over the cards it hides.
        clicks.heard.length = 0;
        const titled = within(contact).getByRole('button', { name: 'Hội thảo khách hàng' });
        const lifting = pressHeld(titled);
        titled.focus({ preventScroll: true });
        await lifting.to(slotPoint(won, 1));
        await lifted(root);
        await expect(titled).toHaveFocus();
        await real.keyboard('{Enter}');
        await real.keyboard(' ');
        await settle();
        lifting.cancel();
        await landed(root);
        await expect(dealOpened, 'the dragged card opened').toHaveBeenCalledTimes(1);
        await expect(clicks.heard).toEqual([]);

        await holdOn();
      });
    } finally {
      kit.stop();
    }
    // Still held for axe, at the size the story tests run at.
    await expect(root).toHaveAttribute('data-dragging');
    await expect(column(root, 'Chốt thắng')).toHaveAttribute('data-drop', 'target');
  },
};

/**
 * The drops of a real mouse (spec §3.4, §3.7), on the boards of KanbanMouseDrag, in a window of
 * 1440 × 900. A drop moves nothing over the column that turns the card down, outside the board,
 * or at the old place. Drops move a card down its column and up it (`to.index` counts without the
 * card), after the last card of another column, and onto the strip, which then has the focus; on
 * the sorted board, to another column, at the place its app gives it, and not into its own. Each
 * press became a drag, no drop makes a click or selects text, and the focus follows the card.
 */
export const KanbanMouseDrops: Story = {
  tags: ['no-visual'],
  beforeEach: [letGo],
  parameters: { stage: 'page' },
  render: () => <MouseDragBoards />,
  play: async ({ canvasElement }) => {
    dragMoves.mockClear();
    sortedDragMoves.mockClear();
    const real = await realUserEventFor('KanbanMouseDrops: the drops of a real mouse');
    if (!real) return;
    const kit = mouseKit(canvasElement);
    const { root, sorted, frame } = kit;
    const n1 = 'Gia hạn hợp đồng 2027';
    const n4 = 'Tủ điện công nghiệp';
    try {
      await atSize(1440, 900, async () => {
        const negotiation = column(root, 'Đàm phán');
        const won = column(root, 'Chốt thắng');
        const prospect = column(root, 'Tiềm năng');

        // Drops that move nothing: over the column that refuses, outside the board, at the old
        // place (the last card of "Đàm phán", 20px under its middle: a press let go where it
        // was pressed is a click).
        await kit.drop(real, card(root, n4), frame, centreOf(bodyOf(prospect)));
        await landed(root);
        await expect(kit.link(n4)).toHaveFocus();
        const outside = { x: box(sorted).right + 200, y: middle(sorted) };
        await kit.drop(real, card(root, n4), frame, outside);
        await landed(root);
        await expect(kit.link(n4)).toHaveFocus();
        const own = card(root, n4);
        await kit.drop(real, own, frame, { x: middleX(own), y: middle(own) + 20 });
        await landed(root);
        await expect(kit.link(n4)).toHaveFocus();
        await expect(dragMoves).not.toHaveBeenCalled();
        await expect(whereIs(root, n4)).toEqual({ column: 'Đàm phán', index: 3 });
        await kit.clean();

        // Down its column: between "Bản quyền Office 365" and n4, at 2 of the list without it.
        let item = card(root, n1);
        await kit.drop(real, item, frame, slotPoint(negotiation, 2, item));
        await expect(dragMoves).toHaveBeenLastCalledWith({
          card: 'n1',
          from: { column: 'negotiation', index: 0 },
          to: { column: 'negotiation', index: 2, after: 'n3', before: 'n4' },
        });
        await kit.dropped(root, n1, 'Đàm phán', 2);
        await kit.clean();
        // Up its column: n4 between "Nâng cấp máy chủ" and "Bản quyền Office 365".
        item = card(root, n4);
        await kit.drop(real, item, frame, slotPoint(negotiation, 1, item));
        await expect(dragMoves).toHaveBeenLastCalledWith({
          card: 'n4',
          from: { column: 'negotiation', index: 3 },
          to: { column: 'negotiation', index: 1, after: 'n2', before: 'n3' },
        });
        await kit.dropped(root, n4, 'Đàm phán', 1);
        await kit.clean();
        // After the last card of another column.
        await kit.drop(real, card(root, 'Nâng cấp máy chủ'), frame, slotPoint(won, 2));
        await expect(dragMoves).toHaveBeenLastCalledWith({
          card: 'n2',
          from: { column: 'negotiation', index: 0 },
          to: { column: 'won', index: 2, after: 'w2', before: null },
        });
        await kit.dropped(root, 'Nâng cấp máy chủ', 'Chốt thắng', 2);
        await kit.clean();
        // Onto the strip of "Chốt thua": to its top, and the focus to the strip.
        const strip = root.querySelector<HTMLElement>('.flg-kanban-strip')!;
        await kit.drop(real, card(root, 'Bản quyền Office 365'), frame, centreOf(strip));
        await expect(dragMoves).toHaveBeenLastCalledWith({
          card: 'n3',
          from: { column: 'negotiation', index: 1 },
          to: { column: 'lost', index: 0, after: null, before: null },
        });
        await landed(root);
        await waitFor(
          () =>
            expect(within(root).getByRole('button', { name: 'Chốt thua, 6 thẻ' })).toHaveFocus(),
          WAIT,
        );
        await kit.clean();
        await expect(dragMoves).toHaveBeenCalledTimes(4);

        // The sorted board: a card goes to a column, at the place its app gives it; its own
        // column is no target.
        const signed = column(sorted, 'Đã ký');
        const c2 = 'Bảo trì hệ thống 2027';
        await kit.drop(real, card(sorted, c2), frame, centreOf(bodyOf(signed)));
        await expect(sortedDragMoves).toHaveBeenLastCalledWith({
          card: 'c2',
          from: { column: 'proposal', index: 0 },
          to: { column: 'signed', index: 0, after: null, before: null },
        });
        await kit.dropped(sorted, c2, 'Đã ký', 2);
        const proposal = column(sorted, 'Đề xuất');
        const c1 = card(sorted, 'Gói CRM 50 người dùng');
        await kit.drop(real, c1, frame, centreOf(bodyOf(proposal)));
        await landed(sorted);
        await expect(sortedDragMoves).toHaveBeenCalledTimes(1);
        await kit.clean();
        await kit.still();
      });
    } finally {
      kit.stop();
    }
  },
};

/**
 * A finger (spec §3.4), on a screen with no hover: the handle is 28 × 28, with an area of 40 × 40
 * round it. A finger that moves 30px on the body of a card drags nothing, and the board cancels
 * none of its events, so the browser scrolls. On the handle the press gives the card the focus,
 * 30px drags it, and the drop moves it. A tap on a handle opens the menu, which axe then looks at.
 * The events are the board's, but for one drag in Chromium, by a finger the browser sends and
 * captures on the handle it pressed. A real finger on a phone is a check by hand (spec §7 layer 6).
 */
export const KanbanTouchHandle: Story = {
  tags: ['no-visual'],
  beforeEach: [withoutHover('flg-kanban'), letGo],
  render: () => (
    <main style={{ width: 612 }}>
      <AnsweringBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        heard={touchMoves}
        {...vi}
        start={{ negotiation: NEGOTIATION, won: WON }}
        columns={(lanes) => [
          dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' }),
          dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' }),
        ]}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    touchMoves.mockClear();
    const root = rootOf(canvasElement);
    const n1 = 'Gia hạn hợp đồng 2027';
    const drags = dragsSeen();
    try {
      await atSize(1280, 720, async () => {
        const grip = handleOf(card(root, n1));
        await expect(size(grip)).toEqual([28, 28]);
        const area = getComputedStyle(grip, '::before');
        await expect([area.width, area.height]).toEqual(['40px', '40px']);

        // On the body of a card: nothing, and no event cancelled.
        const text = card(root, 'Nâng cấp máy chủ').querySelector('.flg-kanban-card-description')!;
        const scroll = pressHeld(text, 'touch');
        await expect(scroll.pressCancelled, 'the press is cancelled').toBe(false);
        const from = centreOf(text);
        await expect(await scroll.to({ x: from.x, y: from.y + 30 }), 'the move').toBe(true);
        scroll.up();
        await settle();
        await expect(drags.count()).toBe(0);
        await expect(root).not.toHaveAttribute('data-dragging');

        // On the handle: the card takes the focus, 30px drags it, the drop moves it.
        const won = column(root, 'Chốt thắng');
        const between = slotPoint(won, 1);
        const start = centreOf(grip);
        const drag = pressHeld(grip, 'touch');
        await expect(linkOf(card(root, n1))).toHaveFocus();
        await drag.to({ x: start.x, y: start.y + 30 });
        await lifted(root);
        await expect(drags.count()).toBe(1);
        await drag.to(between);
        await expect(won).toHaveAttribute('data-drop', 'target');
        drag.up();
        await expect(touchMoves).toHaveBeenLastCalledWith({
          card: 'n1',
          from: { column: 'negotiation', index: 0 },
          to: { column: 'won', index: 1, after: 'w1', before: 'w2' },
        });
        await landed(root);
        await waitFor(() => {
          expect(whereIs(root, n1)).toEqual({ column: 'Chốt thắng', index: 1 });
          expect(linkOf(card(root, n1))).toHaveFocus();
        }, WAIT);

        // A real finger (Chromium): the browser captures it on the handle it pressed, and the drag
        // takes that capture to the board. The handle's loss is not the drag's: it goes on to the
        // drop (PR #69 review).
        const finger = await realFinger();
        if (finger) {
          const n4 = 'Tủ điện công nghiệp';
          const end = slotPoint(won, 3);
          const from = centreOf(handleOf(card(root, n4)));
          await finger.down(from);
          await finger.move({ x: from.x, y: from.y + 10 });
          await finger.move({ x: from.x, y: from.y + 30 });
          await lifted(root);
          await finger.move(end);
          await waitFor(() => expect(won).toHaveAttribute('data-drop', 'target'), WAIT);
          await finger.move({ x: end.x, y: end.y + 2 });
          await expect(root).toHaveAttribute('data-dragging');
          await finger.up();
          await expect(touchMoves).toHaveBeenLastCalledWith({
            card: 'n4',
            from: { column: 'negotiation', index: 2 },
            to: { column: 'won', index: 3, after: 'w2', before: null },
          });
          await landed(root);
          await waitFor(
            () => expect(whereIs(root, n4)).toEqual({ column: 'Chốt thắng', index: 3 }),
            WAIT,
          );
        }
        const moved = finger ? 2 : 1;

        // A tap on a handle, which does not move: the menu. The browser's click after a tap is
        // sent by the story.
        const tapped = handleOf(card(root, 'Nâng cấp máy chủ'));
        const tap = pressHeld(tapped, 'touch');
        tap.up();
        tapped.dispatchEvent(
          new MouseEvent('click', { bubbles: true, cancelable: true, detail: 1 }),
        );
        const menu = root.querySelector<HTMLElement>(':scope > .flg-kanban-menu')!;
        await waitFor(() => {
          expect(menu.matches(':popover-open')).toBe(true);
          expect(tapped).toHaveAttribute('aria-expanded', 'true');
        }, WAIT);
        await expect(drags.count()).toBe(moved);
        await expect(touchMoves).toHaveBeenCalledTimes(moved);
      });
    } finally {
      drags.stop();
    }
  },
};

/**
 * Counts the frames in which the card `title` shows while a floating card flies: two cards at
 * once. The real card is hidden while it is dragged and while a flight lands on it.
 */
function twoCardFrames(root: HTMLElement, title: string) {
  let frames = 0;
  let looking = true;
  const look = () => {
    if (!looking) return;
    const shown = all(root, 'ol.flg-kanban-cards > li.flg-kanban-card').some(
      (item) =>
        item.querySelector('.flg-kanban-card-title')?.textContent === title &&
        !item.matches('[data-landing], [data-dragging-source]'),
    );
    if (shown && floatingOf(root)) frames += 1;
    requestAnimationFrame(look);
  };
  requestAnimationFrame(look);
  return () => {
    looking = false;
    return frames;
  };
}

const lateDrops = fn();

/** How the app of KanbanLateAnswer answers the drop it is making. */
const lateAnswer: { now: (apply: () => void) => void } = { now: (apply) => apply() };

/**
 * An app that answers a drop late (PR #69 review): after a microtask, a `startTransition`, a timer
 * of 0ms and one of 50ms. The floating card flies to the card's old place, then on from where it is
 * to the new place that the answer draws. No frame shows the card twice: the real card at its new
 * place while the copy flies on, or at its old place.
 */
export const KanbanLateAnswer: Story = {
  tags: ['no-visual'],
  beforeEach: [letGo],
  render: () => (
    <main style={{ width: 612 }}>
      <AnsweringBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        heard={lateDrops}
        answer={(apply) => lateAnswer.now(apply)}
        {...vi}
        start={{ negotiation: NEGOTIATION, won: WON }}
        columns={(lanes) => [
          dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' }),
          dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' }),
        ]}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    lateDrops.mockClear();
    const real = await realUserEventFor('KanbanLateAnswer: the drops of a real mouse');
    if (!real) return;
    const root = rootOf(canvasElement);
    const frame = canvasElement.querySelector<HTMLElement>('main')!;
    const ways: Array<[string, (apply: () => void) => void]> = [
      ['a microtask', (apply) => void Promise.resolve().then(apply)],
      ['a transition', (apply) => startTransition(apply)],
      ['a timer of 0ms', (apply) => void setTimeout(apply, 0)],
      ['a timer of 50ms', (apply) => void setTimeout(apply, 50)],
    ];
    try {
      await atSize(1280, 720, async () => {
        for (const [index, [way, wait]] of ways.entries()) {
          lateAnswer.now = wait;
          const title = NEGOTIATION[index]!.title;
          const won = column(root, 'Chốt thắng');
          const seen = twoCardFrames(root, title);
          await dropAt(real, card(root, title), frame, slotPoint(won, 0));
          await waitFor(
            () => expect(whereIs(root, title), way).toEqual({ column: 'Chốt thắng', index: 0 }),
            WAIT,
          );
          await landed(root);
          await expect(seen(), `frames with two cards after ${way}`).toBe(0);
        }
        await expect(lateDrops).toHaveBeenCalledTimes(ways.length);
      });
    } finally {
      lateAnswer.now = (apply) => apply();
    }
  },
};

const growMoves = fn();

/**
 * A card that grows during a drag with nothing rendered (PR #69 review), as when an image in it
 * loads: the board measures its lists again, so the slot opens between the cards under the pointer,
 * not over the card that grew, and the drop goes there.
 */
export const KanbanCardGrows: Story = {
  tags: ['no-visual'],
  beforeEach: [letGo],
  render: () => (
    <main style={{ width: 612 }}>
      <AnsweringBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        heard={growMoves}
        {...vi}
        start={{ negotiation: NEGOTIATION, won: WON }}
        columns={(lanes) => [
          dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' }),
          dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' }),
        ]}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    growMoves.mockClear();
    const root = rootOf(canvasElement);
    const n1 = 'Gia hạn hợp đồng 2027';
    const w1 = card(root, 'Hệ thống chấm công');
    await atSize(1280, 720, async () => {
      const won = column(root, 'Chốt thắng');
      const from = centreOf(card(root, n1));
      const drag = pressHeld(card(root, n1));
      try {
        await drag.to({ x: from.x, y: from.y + 30 });
        await lifted(root);
        // 200px more, with no commit of the board.
        w1.style.paddingBlockEnd = '200px';
        await afterLayout();
        await afterLayout();
        await drag.to(slotPoint(won, 1));
        await expect(won).toHaveAttribute('data-drop', 'target');
        const slot = won.querySelector<HTMLElement>('li.flg-kanban-slot[data-active]')!;
        await settled(won);
        await expect(box(slot).top, 'the slot is under the card that grew').toBeGreaterThanOrEqual(
          box(w1).bottom,
        );
        drag.up();
        await expect(growMoves).toHaveBeenLastCalledWith({
          card: 'n1',
          from: { column: 'negotiation', index: 0 },
          to: { column: 'won', index: 1, after: 'w1', before: 'w2' },
        });
        await landed(root);
      } finally {
        drag.cancel();
        w1.style.removeProperty('padding-block-end');
      }
    });
  },
};

/** The boards of auto-scroll: their app never moves a card, so nothing changes under a drop. */
function AutoScrollBoards() {
  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 16, width: 700 }}>
      <div style={{ height: 360 }}>
        <Kanban aria-label="Pipeline bán hàng" columnWidth={272} onCardMove={autoMoves} {...vi}>
          {dealColumn('prospect', 'Tiềm năng', [...PROSPECT, ...MORE_DEALS])}
          {dealColumn('contact', 'Tiếp cận', CONTACT)}
          {dealColumn('negotiation', 'Đàm phán', NEGOTIATION, { tone: 'accent' })}
          {dealColumn('won', 'Chốt thắng', WON, { tone: 'success' })}
          {dealColumn('lost', 'Chốt thua', LOST_DEALS, {
            tone: 'danger',
            collapsible: true,
            defaultCollapsed: true,
          })}
        </Kanban>
      </div>
      <Kanban aria-label="Pipeline cả trang" columnWidth={272} onCardMove={autoMoves} {...vi}>
        {dealColumn('calls', 'Gọi lại', CONTACT)}
        {dealColumn('signed', 'Đã ký', WON, { tone: 'success' })}
      </Kanban>
      <div style={{ height: 1600 }} />
    </main>
  );
}

/**
 * Auto-scroll (spec §3.4 "Tự cuộn"), in a window of 1280 × 720, with a held drag. A board 700px
 * wide and 360px tall: near the right side of its row of columns the row scrolls to the last
 * column, and near the left side back; near the bottom of the body of "Tiềm năng", which overflows,
 * the body scrolls. A board with no height, on a page longer than the window: near the bottom of
 * the window the page scrolls. Each time, a drop in the middle of the scroll stops it: nothing
 * moves on for 300 ms.
 *
 * Then the board with no height again. Held over the end of its tallest column, the card has room
 * there (spec §3.4 "Khe"): the slot, and the last card moved down for a slot before it, stay
 * inside the body. And on a page that scrolls smoothly, the page goes on scrolling under a card
 * held at the bottom of the window, as every scroll of a drag goes at once.
 */
export const KanbanAutoScroll: Story = {
  tags: ['no-visual'],
  beforeEach: [letGo],
  render: () => <AutoScrollBoards />,
  play: async ({ canvasElement }) => {
    autoMoves.mockClear();
    const [rowBoard, pageBoard] = all(canvasElement, '.flg-kanban') as [HTMLElement, HTMLElement];
    const page = document.scrollingElement as HTMLElement;
    /** Drops, and checks that every scroller keeps its place for 300 ms. */
    const stopsOnDrop = async (drag: HeldDrag, board: HTMLElement) => {
      const scrollers = [page, ...all(rowBoard, '.flg-kanban-scroller, .flg-kanban-column-body')];
      drag.up();
      await waitFor(() => expect(board).not.toHaveAttribute('data-dragging'), WAIT);
      const at = scrollers.map((element) => [element.scrollLeft, element.scrollTop]);
      await delay(300);
      await expect(scrollers.map((element) => [element.scrollLeft, element.scrollTop])).toEqual(at);
      await landed(board);
    };
    try {
      await atSize(1280, 720, async () => {
        // The row of columns, sideways.
        const row = rowBoard.querySelector<HTMLElement>('.flg-kanban-scroller')!;
        const room = row.scrollWidth - row.clientWidth;
        await expect(room).toBeGreaterThan(200);
        const first = card(rowBoard, 'Phần mềm kế toán');
        const prospectBody = bodyOf(column(rowBoard, 'Tiềm năng'));
        const y = middle(prospectBody);
        const sideways = pressHeld(first);
        await sideways.to({ x: box(row).right - 8, y });
        await lifted(rowBoard);
        await frameUntil(() => row.scrollLeft >= room - 1, 'the row scrolls to its end');
        const strip = rowBoard.querySelector('.flg-kanban-strip')!;
        await expect(box(strip).right).toBeLessThanOrEqual(box(row).right + 0.5);
        await sideways.to({ x: box(row).left + 8, y });
        await frameUntil(() => row.scrollLeft < room - 60, 'the row scrolls back');
        await expect(row.scrollLeft).toBeGreaterThan(0);
        await stopsOnDrop(sideways, rowBoard);
        row.scrollLeft = 0;
        await afterLayout();

        // The body of "Tiềm năng", which overflows, down.
        await expect(prospectBody.scrollHeight - prospectBody.clientHeight).toBeGreaterThan(200);
        const down = pressHeld(card(rowBoard, 'Gói CRM 50 người dùng'));
        await down.to({ x: middleX(prospectBody), y: box(prospectBody).bottom - 8 });
        await lifted(rowBoard);
        await frameUntil(() => prospectBody.scrollTop > 0, 'the body scrolls down');
        await expect(prospectBody.scrollTop).toBeLessThan(
          prospectBody.scrollHeight - prospectBody.clientHeight,
        );
        await stopsOnDrop(down, rowBoard);

        // The page, under a board with no height.
        await expect(page.scrollHeight).toBeGreaterThan(page.clientHeight + 400);
        await expect(page.scrollTop).toBe(0);
        const lower = card(pageBoard, 'Gói CRM 50 người dùng');
        const onPage = pressHeld(lower);
        await onPage.to({ x: middleX(lower), y: window.innerHeight - 8 });
        await lifted(pageBoard);
        await frameUntil(() => page.scrollTop > 40, 'the page scrolls down');
        await stopsOnDrop(onPage, pageBoard);

        // The room for the card at the end of a full column (spec §3.4 "Khe"), on the board with
        // no height. At rest its tallest column has no room under its last card for one more; the
        // drag gives it that room, so the slot at its end, and its last card when it moves down
        // for a slot before it, stay inside its body. The page shows the board from near the top
        // of the window first, so that the pointer stays clear of its bottom edge.
        page.scrollTop += box(pageBoard).top - ZONE;
        await afterLayout();
        const lanes = all(pageBoard, 'section.flg-kanban-column') as [HTMLElement, HTMLElement];
        const lastOf = (section: HTMLElement) => all(section, 'li.flg-kanban-card').at(-1)!;
        const [full, other] =
          box(lastOf(lanes[0])).bottom >= box(lastOf(lanes[1])).bottom
            ? lanes
            : [lanes[1], lanes[0]];
        // A card that moves: a signed one is locked.
        const moving = all(other, 'li.flg-kanban-card').find(
          (item) => item.querySelector(':scope > button.flg-kanban-handle') !== null,
        )!;
        const fullBody = bodyOf(full);
        const last = lastOf(full);
        const count = all(full, 'li.flg-kanban-card').length;
        const space = box(moving).height + 8;
        await expect(
          box(fullBody).bottom - box(last).bottom,
          'the room under the last card at rest',
        ).toBeLessThan(space);
        const restTop = box(last).top;
        const atEnd = slotPoint(full, count);
        const beforeLast = slotPoint(full, count - 1);
        const inBody = (element: Element, what: string) => {
          const outer = box(fullBody);
          const inner = box(element);
          expect(inner.top, `the top of ${what}`).toBeGreaterThanOrEqual(outer.top - 0.5);
          expect(inner.bottom, `the bottom of ${what}`).toBeLessThanOrEqual(outer.bottom + 0.5);
        };
        const roomy = pressHeld(moving);
        await roomy.to(atEnd);
        await lifted(pageBoard);
        await expect(full).toHaveAttribute('data-drop', 'target');
        const slot = full.querySelector<HTMLElement>('li.flg-kanban-slot')!;
        await expect(slot).toHaveAttribute('data-active');
        await waitFor(() => inBody(slot, 'the slot at the end'), WAIT);
        await expect(
          fullBody.scrollHeight - fullBody.clientHeight,
          'the body turns scrollable',
        ).toBeLessThanOrEqual(1);
        await roomy.to(beforeLast);
        await waitFor(() => {
          expect(Math.abs(box(last).top - (restTop + space))).toBeLessThan(0.5);
          inBody(last, 'the last card, moved down');
          inBody(slot, 'the slot before it');
        }, WAIT);
        await stopsOnDrop(roomy, pageBoard);

        // The page again, on a page that scrolls smoothly (`scroll-behavior: smooth` on <html>, as
        // an app may set it): while a card is dragged every scroll goes at once, so each step of
        // auto-scroll has landed when it reads how far it went, and the page goes on scrolling
        // while the pointer rests at the bottom of the window, step after step.
        const html = document.documentElement;
        html.style.scrollBehavior = 'smooth';
        try {
          page.scrollTo({ top: 0, behavior: 'instant' });
          await afterLayout();
          await expect(page.scrollTop).toBe(0);
          const smooth = card(pageBoard, 'Gói CRM 50 người dùng');
          const held = pressHeld(smooth);
          await held.to({ x: middleX(smooth), y: window.innerHeight - 8 });
          await lifted(pageBoard);
          await frameUntil(() => page.scrollTop > 200, 'the smooth page scrolls ten steps down');
          await stopsOnDrop(held, pageBoard);
        } finally {
          html.style.removeProperty('scroll-behavior');
        }
      });
    } finally {
      page.scrollTop = 0;
    }
  },
};

/**
 * KM1 (b), on a phone (360 × 640): "Gia hạn hợp đồng 2027" held at the right edge of the row, which
 * scrolls over to "Chốt thắng" and does not snap meanwhile; the pointer back in the middle stops
 * it, and the drop puts the card in "Chốt thắng". Then the row snaps again, with the column in the
 * middle.
 */
export const KanbanPhoneAutoScroll: Story = {
  tags: ['no-visual', 'viewport-360x640'],
  beforeEach: [letGo],
  parameters: { stage: 'page' },
  render: () => (
    <>
      <header className="story-kanban-bar">
        <p className="story-kanban-title">Pipeline bán hàng</p>
      </header>
      <main style={{ height: 572 }}>
        <MovingBoard
          aria-label="Pipeline bán hàng"
          {...vi}
          start={{
            prospect: PROSPECT,
            contact: CONTACT,
            negotiation: NEGOTIATION,
            won: WON,
            lost: LOST_DEALS,
          }}
          columns={dragColumns}
        />
      </main>
    </>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    const n1 = 'Gia hạn hợp đồng 2027';
    await atSize(360, 640, async () => {
      const row = root.querySelector<HTMLElement>('.flg-kanban-scroller')!;
      const negotiation = column(root, 'Đàm phán');
      const won = column(root, 'Chốt thắng');
      const centred = (section: HTMLElement) =>
        expect(Math.abs(middleX(section) - middleX(row))).toBeLessThan(1);
      await expect(css(row).scrollSnapType).toBe('x mandatory');
      negotiation.scrollIntoView({ inline: 'center', block: 'nearest' });
      await waitFor(() => centred(negotiation), WAIT);

      const item = card(root, n1);
      const y = middle(item);
      const drag = pressHeld(item);
      await drag.to({ x: box(row).right - 8, y });
      await lifted(root);
      await expect(css(row).scrollSnapType, 'the row snaps while a card is dragged').toBe('none');
      await frameUntil(() => middleX(won) < middleX(row) + 100, 'the row scrolls to "Chốt thắng"');
      await drag.to({ x: middleX(row), y });
      await expect(won).toHaveAttribute('data-drop', 'target');
      await expect(css(row).scrollSnapType).toBe('none');
      drag.up();
      await landed(root);
      await waitFor(() => {
        expect(whereIs(root, n1).column).toBe('Chốt thắng');
        expect(css(row).scrollSnapType).toBe('x mandatory');
        centred(won);
      }, WAIT);
    });
  },
};

/**
 * Reduced motion (spec §3.10). In every engine the flight back to place takes the duration token,
 * 200 ms. Reduced motion is emulated in Chromium only (through the DevTools protocol): the floating
 * card does not tilt, no flight runs and the copy goes in the commit that ends the drag, and a card
 * that `Ctrl+Shift+→` moved has the mark but no strip.
 */
export const KanbanReducedMotion: Story = {
  tags: ['no-visual'],
  beforeEach: [onPlatform('other'), letGo],
  render: () => (
    <main style={{ width: 612 }}>
      <AnsweringBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        heard={motionMoves}
        {...vi}
        start={{ negotiation: NEGOTIATION, won: WON }}
        columns={(lanes) => [
          dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' }),
          dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' }),
        ]}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    motionMoves.mockClear();
    const root = rootOf(canvasElement);
    /**
     * A drag of the card `title` let go between the first two cards of "Chốt thắng": the tilt of
     * the floating card, and whether it is still on the page, and flies, in the commit that ends
     * the drag (read as that commit lands).
     */
    const dropOf = async (title: string) => {
      const at = slotPoint(column(root, 'Chốt thắng'), 1);
      const drag = pressHeld(card(root, title));
      await drag.to(at);
      await lifted(root);
      const copy = floatingOf(root)!;
      const rotate = css(copy).rotate;
      const end = new Promise<{ connected: boolean; durations: unknown[] }>((resolve) => {
        const observer = new MutationObserver(() => {
          if (root.hasAttribute('data-dragging')) return;
          observer.disconnect();
          resolve({
            connected: copy.isConnected,
            durations: animationsOf(copy).map(
              (animation) => animation.effect?.getTiming().duration,
            ),
          });
        });
        observer.observe(root, { attributes: true, attributeFilter: ['data-dragging'] });
      });
      drag.up();
      return { rotate, ...(await end) };
    };
    await atSize(1280, 720, async () => {
      const token = msOf(css(root).getPropertyValue('--flg-duration-normal'));
      await expect(token).toBeGreaterThan(0);
      await expect(await dropOf('Gia hạn hợp đồng 2027')).toEqual({
        rotate: `${TILT}deg`,
        connected: true,
        durations: [token],
      });
      await landed(root);
      const real = await realUserEventFor(
        'KanbanReducedMotion: the move keys of a real keyboard and the emulated preference',
      );
      if (!real) return;
      const { cdp, server } = await import('vitest/browser');
      if (server.browser !== 'chromium') {
        console.info(
          `KanbanReducedMotion: reduced motion is emulated in Chromium only; ${server.browser} ` +
            'checked that the flight takes the duration token.',
        );
        return;
      }
      const session = cdp();
      await session.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
      });
      try {
        await waitFor(() =>
          expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true),
        );
        await expect(await dropOf('Nâng cấp máy chủ')).toEqual({
          rotate: 'none',
          connected: false,
          durations: [],
        });
        await expect(popoverOf(root).matches(':popover-open')).toBe(false);
        await expect(motionMoves).toHaveBeenCalledTimes(2);

        linkOf(card(root, 'Bản quyền Office 365'))!.focus();
        await real.keyboard(moveKeys('ArrowRight'));
        const moved = await waitFor(() => {
          expect(marked(root)).toHaveLength(1);
          return marked(root)[0]!;
        }, WAIT);
        await expect(moved.querySelector('.flg-kanban-card-title')).toHaveTextContent(
          'Bản quyền Office 365',
        );
        await expect(alphaOf(getComputedStyle(moved, '::before').backgroundColor)).toBe(0);
      } finally {
        await session.send('Emulation.setEmulatedMedia', { features: [] });
      }
    });
  },
};
