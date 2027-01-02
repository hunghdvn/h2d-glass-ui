// The behaviour stories of Kanban for moving a card with the keys and the menu. They share the
// `title` of Kanban.stories.tsx, so their ids stay those of one set of stories: Storybook accepts two
// CSF files with one title as long as no two stories have one id.

import type { Meta, StoryObj } from '@storybook/react-vite';
import { ViewTransition, startTransition, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent } from 'react';
import { expect, fn, waitFor, within } from 'storybook/test';
import {
  AnsweringBoard,
  CONTACT,
  LOST_DEALS,
  NEGOTIATION,
  PROSPECT,
  WON,
  applyMove,
  applySorted,
  byAmount,
  dealCard,
  dealColumn,
  kanbanDecorators,
  kanbanParameters,
  refuseProspect,
  signed,
  vi,
} from '../../../.storybook/kanban-deals';
import type { Deal, Lanes } from '../../../.storybook/kanban-deals';
import {
  WAIT,
  all,
  bodyOf,
  box,
  card,
  column,
  delay,
  followed,
  handleOf,
  keysOf,
  linkOf,
  marked,
  marksOf,
  moveKeys,
  rootOf,
  settle,
  stays,
  staysInside,
  voiceOf,
  whereIs,
} from '../../../.storybook/kanban-queries';
import { onPlatform } from '../../../.storybook/platform';
import { realUserEventFor, settled } from '../../../.storybook/real-input';
import type { RealUserEvent } from '../../../.storybook/real-input';
import { afterLayout, withViewport } from '../../../.storybook/viewport';
import { Button } from '../button/Button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../dialog/Dialog';
import { Kanban, KanbanColumn } from './Kanban';
import type { KanbanCardMove, KanbanProps } from './Kanban';

const meta = {
  title: 'Components/Kanban',
  component: Kanban,
  decorators: kanbanDecorators,
  parameters: kanbanParameters,
} satisfies Meta<typeof Kanban>;

export default meta;
type Story = StoryObj<typeof meta>;

// ---------------------------------------------------------------------------------------------------
// Moving with the keys and the menu (spec §7 layer 2, B1), in the real engines: the keys, presses
// and right presses are real (Playwright). A play without real input fails clearly on CI and is
// skipped elsewhere. Each board is in a `main`; the story's own buttons are in a `nav`, and a play
// presses them from code (`click()`), so that the focus stays where the user left it.

/** A deal that turns up in "Chốt thắng" while a card waits for the app's answer. */
const NEW_DEAL: Deal = {
  value: 'w3',
  title: 'Máy chiếu hội trường',
  company: 'Trường Quốc tế Á Châu',
  amount: '120.000.000 ₫',
  when: signed('Đã ký 14/11'),
  owner: 'VL',
};

/** What the apps of the stories hear: each move they are asked for. */
const keyMoves = fn();

const sortedMoves = fn();

const menuMoves = fn();

const refusedMoves = fn();

const lateMoves = fn();

const askedMoves = fn();

/** "Tiềm năng" takes no card that moves, with a reason of the app's; the other columns take any. */
const prospectRefuses: NonNullable<KanbanProps['canMove']> = (_card, _from, to) =>
  to === 'prospect' ? 'Chỉ nhận deal mới' : true;

/** "Đã ký" does not take "Nâng cấp máy chủ", whose contract is not signed yet. */
const unsignedRefused: NonNullable<KanbanProps['canMove']> = (moving, _from, to) =>
  moving === 'n2' && to === 'signed' ? 'Chưa ký hợp đồng' : true;

/**
 * The font that the app of the view transition board draws the title of the card it answers for
 * in: a family that the play adds just before a step, from a file that does not exist, so the
 * commit starts it loading. Read when the app is asked, so a later family does not reach a title
 * already drawn.
 */
const LATE_FONT = { family: '' };

/**
 * A board in a `ViewTransition` whose app answers in a transition (`startTransition`), so React
 * commits as a view transition (spec §3.7, VT1): a move at once, and Delete on the link of a card,
 * which the app handles on the board, removes the card. The card the answer is about (the moved
 * one, or the one now at the place of the removed one) gets its title in `LATE_FONT`.
 */
function TransitionBoard() {
  const [lanes, setLanes] = useState<Lanes>({ awaiting: NEGOTIATION, closed: WON });
  const [fresh, setFresh] = useState<{ card: string; family: string } | null>(null);
  const answer = (change: (now: Lanes) => Lanes, about: string) => {
    const { family } = LATE_FONT;
    startTransition(() => {
      setLanes(change);
      setFresh({ card: about, family });
    });
  };
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const href = event.target instanceof HTMLElement ? event.target.getAttribute('href') : null;
    if (event.key !== 'Delete' || !href?.startsWith('#deal-')) return;
    event.preventDefault();
    const value = href.slice('#deal-'.length);
    for (const [key, deals] of Object.entries(lanes)) {
      const at = deals.findIndex((deal) => deal.value === value);
      if (at < 0) continue;
      const next = deals[at + 1] ?? deals[at - 1];
      answer(
        (now) => ({ ...now, [key]: (now[key] ?? []).filter((deal) => deal.value !== value) }),
        next?.value ?? '',
      );
      return;
    }
  };
  const drawn = (deal: Deal) =>
    dealCard(
      deal,
      fresh?.card === deal.value
        ? {
            textValue: deal.title,
            title: (
              <span style={{ fontFamily: `"${fresh.family}", sans-serif` }}>{deal.title}</span>
            ),
          }
        : undefined,
    );
  return (
    <ViewTransition>
      <Kanban
        aria-label="Pipeline chuyển cảnh"
        columnWidth={240}
        onCardMove={(move) => answer((now) => applyMove(now, move), String(move.card))}
        onKeyDown={onKeyDown}
        {...vi}
      >
        <KanbanColumn value="awaiting" title="Chờ ký" tone="accent">
          {(lanes.awaiting ?? []).map((deal) => drawn(deal))}
        </KanbanColumn>
        <KanbanColumn value="closed" title="Đã chốt" tone="success">
          {(lanes.closed ?? []).map((deal) => drawn(deal))}
        </KanbanColumn>
      </Kanban>
    </ViewTransition>
  );
}

/**
 * The boards of the move keys, 1556px wide. A pipeline of seven columns of 240px, 320px tall, so
 * that the four cards of "Đàm phán" overflow its body: "Đồng bộ" is loading, "Tiềm năng" takes no
 * card that moves, "Tạm dừng" is empty and "Chốt thua" collapsed. A sorted board whose app keeps
 * its columns by amount. And the board whose app answers in a view transition.
 */
function KeyMovesBoards() {
  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 16, width: 1556 }}>
      <div style={{ height: 320 }}>
        <AnsweringBoard
          aria-label="Pipeline bán hàng"
          columnWidth={240}
          canMove={prospectRefuses}
          heard={keyMoves}
          {...vi}
          start={{
            sync: [],
            prospect: PROSPECT,
            contact: CONTACT,
            negotiation: NEGOTIATION,
            won: WON,
            paused: [],
            lost: LOST_DEALS,
          }}
          columns={(lanes) => [
            dealColumn('sync', 'Đồng bộ', lanes.sync!, { loading: true }),
            dealColumn('prospect', 'Tiềm năng', lanes.prospect!),
            dealColumn('contact', 'Tiếp cận', lanes.contact!),
            dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' }),
            dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' }),
            dealColumn('paused', 'Tạm dừng', lanes.paused!),
            dealColumn('lost', 'Chốt thua', lanes.lost!, {
              tone: 'danger',
              collapsible: true,
              defaultCollapsed: true,
            }),
          ]}
        />
      </div>
      <AnsweringBoard
        aria-label="Pipeline tự sắp"
        columnWidth={240}
        order="sorted"
        canMove={unsignedRefused}
        heard={sortedMoves}
        apply={applySorted}
        {...vi}
        start={{ proposal: byAmount(NEGOTIATION), signed: byAmount(WON) }}
        columns={(lanes) => [
          dealColumn('proposal', 'Đề xuất', lanes.proposal!, { tone: 'accent' }),
          dealColumn('signed', 'Đã ký', lanes.signed!, { tone: 'success' }),
        ]}
      />
      <TransitionBoard />
    </main>
  );
}

/**
 * The move keys (spec §3.5, §3.7, §3.8) with an app that changes its data at once. On the
 * pipeline: ↑ at the top and ↓ at the bottom do nothing; ↓ moves within the column; ← keeps the
 * place where it can and clamps it where the column is shorter, → keeps it; ← passes "Tiềm năng",
 * which takes no card, for the loading "Đồng bộ", and the focus goes to the card now at the place
 * left; → into the empty "Tạm dừng", then into the collapsed "Chốt thua", whose strip takes the
 * focus; a strip has no move key; a locked card says so, once for a held key; a held ↓ moves on,
 * one place a repeat, and the moved card stays in view in a column that overflows; Alt, or Control
 * with Meta, is no move key; ↑ moves a card up, where React moves the card above it and the focus
 * never leaves the moved one. Each key the board handles is cancelled, at an edge too. The focus
 * and the mark of a card just moved follow every move. On the sorted board: ↓ says that it sorts
 * (once for a held key); a column that refuses says why; → moves to the place the app gives.
 *
 * Then, where the engine has `document.startViewTransition`, VT1: a commit of the board that React
 * runs as a view transition whose DOM changes start a font loading, so that React runs the layout
 * effects only once the font is in, or 500 ms later. A move answered so: only its end is checked,
 * since the focus follows a moved card even when the step that keeps it has lost hold of it. Then
 * Delete, with which the app removes the card that has the focus: the card now at its place takes
 * the focus once the layout effects run. In Chromium the first microtask after the DOM changes
 * also sees the focus on `<body>`, which shows that the effects waited. When the other engines
 * report a font loading is their own, so there only the end is checked.
 */
export const KanbanKeyMoves: Story = {
  tags: ['no-visual'],
  beforeEach: [onPlatform('other')],
  render: () => <KeyMovesBoards />,
  play: async ({ canvasElement }) => {
    keyMoves.mockClear();
    sortedMoves.mockClear();
    const real = await realUserEventFor('KanbanKeyMoves: the move keys of a real keyboard');
    if (!real) return;
    const [pipeline, sorted, transitions] = all(canvasElement, '.flg-kanban') as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    const keys = keysOf(real);
    const voice = voiceOf(pipeline);
    const marks = marksOf(pipeline);
    const link = (title: string) => linkOf(card(pipeline, title))!;
    const n1 = 'Gia hạn hợp đồng 2027';
    try {
      // Within "Đàm phán": nothing past the top, one place down, to the bottom and nothing past it.
      link(n1).focus();
      await expect(await keys.press(moveKeys('ArrowUp'))).toBe(true);
      await voice.silent();
      await expect(keyMoves).not.toHaveBeenCalled();
      await expect(link(n1)).toHaveFocus();
      await expect(await keys.press(moveKeys('ArrowDown'))).toBe(true);
      await expect(keyMoves).toHaveBeenLastCalledWith({
        card: 'n1',
        from: { column: 'negotiation', index: 0 },
        to: { column: 'negotiation', index: 1, after: 'n2', before: 'n3' },
      });
      await voice.says(`${n1} đã sang Đàm phán, vị trí 2 trên 4`);
      await followed(pipeline, n1, 'Đàm phán', 1, marks);
      await keys.press(moveKeys('ArrowDown'));
      await voice.says(`${n1} đã sang Đàm phán, vị trí 3 trên 4`);
      await keys.press(moveKeys('ArrowDown'));
      await voice.says(`${n1} đã sang Đàm phán, vị trí 4 trên 4`);
      await followed(pipeline, n1, 'Đàm phán', 3, marks);
      await expect(await keys.press(moveKeys('ArrowDown'))).toBe(true);
      await voice.silent();
      await expect(keyMoves).toHaveBeenCalledTimes(3);

      // ← to "Tiếp cận", which has two cards: the place is clamped. → back keeps it.
      await keys.press(moveKeys('ArrowLeft'));
      await expect(keyMoves).toHaveBeenLastCalledWith({
        card: 'n1',
        from: { column: 'negotiation', index: 3 },
        to: { column: 'contact', index: 2, after: 'c2', before: null },
      });
      await voice.says(`${n1} đã sang Tiếp cận, vị trí 3 trên 3`);
      await followed(pipeline, n1, 'Tiếp cận', 2, marks);
      await keys.press(moveKeys('ArrowRight'));
      await expect(keyMoves).toHaveBeenLastCalledWith({
        card: 'n1',
        from: { column: 'contact', index: 2 },
        to: { column: 'negotiation', index: 2, after: 'n3', before: 'n4' },
      });
      await voice.says(`${n1} đã sang Đàm phán, vị trí 3 trên 4`);
      await followed(pipeline, n1, 'Đàm phán', 2, marks);

      // ← from "Tiếp cận" passes "Tiềm năng" for "Đồng bộ", which is loading: the card is not
      // drawn there, and the card now at its old place takes the focus.
      link('Gói CRM 50 người dùng').focus();
      await keys.press(moveKeys('ArrowLeft'));
      await expect(keyMoves).toHaveBeenLastCalledWith({
        card: 'c1',
        from: { column: 'contact', index: 0 },
        to: { column: 'sync', index: 0, after: null, before: null },
      });
      await voice.says('Gói CRM 50 người dùng đã sang Đồng bộ, vị trí 1 trên 1');
      await waitFor(() => expect(link('Bảo trì hệ thống 2027')).toHaveFocus(), WAIT);
      await expect(() => card(pipeline, 'Gói CRM 50 người dùng')).toThrow();
      await expect(card(pipeline, 'Bảo trì hệ thống 2027')).not.toHaveAttribute('data-moved');

      // → into the empty "Tạm dừng", then into the collapsed "Chốt thua": its strip takes the
      // focus, and no card is marked. A strip has no move key.
      link('Website thương mại').focus();
      await keys.press(moveKeys('ArrowRight'));
      await expect(keyMoves).toHaveBeenLastCalledWith({
        card: 'w2',
        from: { column: 'won', index: 1 },
        to: { column: 'paused', index: 0, after: null, before: null },
      });
      await voice.says('Website thương mại đã sang Tạm dừng, vị trí 1 trên 1');
      await followed(pipeline, 'Website thương mại', 'Tạm dừng', 0, marks);
      await keys.press(moveKeys('ArrowRight'));
      await expect(keyMoves).toHaveBeenLastCalledWith({
        card: 'w2',
        from: { column: 'paused', index: 0 },
        to: { column: 'lost', index: 0, after: null, before: null },
      });
      await voice.says('Website thương mại đã sang đầu cột Chốt thua, cột đang thu gọn');
      const strip = within(pipeline).getByRole('button', { name: 'Chốt thua, 6 thẻ' });
      await waitFor(() => expect(strip).toHaveFocus(), WAIT);
      await expect(marked(pipeline)).toEqual([]);
      await expect(await keys.press(moveKeys('ArrowLeft'))).toBe(false);
      await expect(strip).toHaveFocus();
      await expect(keyMoves).toHaveBeenCalledTimes(8);

      // A locked card says so, and a held key says it once.
      link('Hệ thống chấm công').focus();
      await expect(await keys.press(moveKeys('ArrowDown'))).toBe(true);
      await voice.says('Hệ thống chấm công đã khoá, không dời được');
      await keys.press(moveKeys('ArrowRight', 3));
      await voice.says('Hệ thống chấm công đã khoá, không dời được');
      await voice.silent();
      await expect(link('Hệ thống chấm công')).toHaveFocus();
      await expect(keyMoves).toHaveBeenCalledTimes(8);

      // A held ↓ moves on, one place a repeat, each from the data of the last commit. The body of
      // "Đàm phán" overflows (at its top the last card is out of view), and the moved card is
      // scrolled into view.
      const body = bodyOf(column(pipeline, 'Đàm phán'));
      await expect(body).toHaveAttribute('data-overflow');
      body.scrollTop = 0;
      link('Nâng cấp máy chủ').focus({ preventScroll: true });
      await afterLayout();
      await expect(body.scrollTop).toBe(0);
      await expect(box(link('Tủ điện công nghiệp')).bottom).toBeGreaterThan(box(body).bottom);
      await keys.press(moveKeys('ArrowDown', 3));
      await expect(keyMoves).toHaveBeenCalledTimes(11);
      await expect(
        keyMoves.mock.calls.slice(-3).map(([move]) => {
          const { from, to } = move as KanbanCardMove;
          return [from.index, to.index];
        }),
      ).toEqual([
        [0, 1],
        [1, 2],
        [2, 3],
      ]);
      await voice.saysLast('Nâng cấp máy chủ đã sang Đàm phán, vị trí 4 trên 4');
      await followed(pipeline, 'Nâng cấp máy chủ', 'Đàm phán', 3, marks);
      await waitFor(async () => {
        expect(body.scrollTop, 'the body of "Đàm phán" scrolled').toBeGreaterThan(0);
        await staysInside(link('Nâng cấp máy chủ'), body, 0, 'the moved card');
      }, WAIT);

      // Alt, or Control with Meta: no move key, and the key is not the board's.
      await expect(
        await keys.press('{Control>}{Shift>}{Alt>}{ArrowUp}{/Alt}{/Shift}{/Control}'),
      ).toBe(false);
      await expect(
        await keys.press('{Control>}{Meta>}{Shift>}{ArrowUp}{/Shift}{/Meta}{/Control}'),
      ).toBe(false);
      await expect(keyMoves).toHaveBeenCalledTimes(11);
      await expect(whereIs(pipeline, 'Nâng cấp máy chủ')).toEqual({ column: 'Đàm phán', index: 3 });
      await voice.silent();

      // ↑ moves it up one place: React moves the card above it, so the focus never leaves the card.
      await expect(await keys.press(moveKeys('ArrowUp'))).toBe(true);
      await expect(keyMoves).toHaveBeenCalledTimes(12);
      await expect(keyMoves).toHaveBeenLastCalledWith({
        card: 'n2',
        from: { column: 'negotiation', index: 3 },
        to: { column: 'negotiation', index: 2, after: 'n1', before: 'n4' },
      });
      await voice.says('Nâng cấp máy chủ đã sang Đàm phán, vị trí 3 trên 4');
      await followed(pipeline, 'Nâng cấp máy chủ', 'Đàm phán', 2, marks);

      // The sorted board: ↓ says that it sorts, once for a held key; "Đã ký" refuses "Nâng cấp
      // máy chủ" with the app's reason; and → puts "Gia hạn hợp đồng 2027" where the app sorts it.
      voice.stop();
      const sortedVoice = voiceOf(sorted);
      const sortedMarks = marksOf(sorted);
      const sortedLink = (title: string) => linkOf(card(sorted, title))!;
      sortedLink(n1).focus();
      await expect(await keys.press(moveKeys('ArrowDown'))).toBe(true);
      await sortedVoice.says('Bảng này tự sắp thẻ, nên thẻ chỉ dời được sang cột khác.');
      await keys.press(moveKeys('ArrowDown', 3));
      await sortedVoice.says('Bảng này tự sắp thẻ, nên thẻ chỉ dời được sang cột khác.');
      await sortedVoice.silent();
      await expect(sortedLink(n1)).toHaveFocus();
      sortedLink('Nâng cấp máy chủ').focus();
      await expect(await keys.press(moveKeys('ArrowRight'))).toBe(true);
      await sortedVoice.says('Nâng cấp máy chủ không sang Đã ký được: Chưa ký hợp đồng');
      await stays(sorted, 'Nâng cấp máy chủ', 'Đề xuất', 3);
      await expect(sortedMoves).not.toHaveBeenCalled();
      sortedLink(n1).focus();
      await keys.press(moveKeys('ArrowRight'));
      await expect(sortedMoves).toHaveBeenCalledTimes(1);
      await expect(sortedMoves).toHaveBeenLastCalledWith({
        card: 'n1',
        from: { column: 'proposal', index: 2 },
        to: { column: 'signed', index: 0, after: null, before: null },
      });
      await sortedVoice.says(`${n1} đã sang Đã ký`);
      await followed(sorted, n1, 'Đã ký', 2, sortedMarks);
      sortedVoice.stop();
    } finally {
      voice.stop();
      keys.stop();
    }

    // VT1, in the engines that have view transitions.
    if (!('startViewTransition' in document)) {
      console.info(
        'KanbanKeyMoves: no document.startViewTransition here; the VT1 step is skipped.',
      );
      return;
    }
    const chromium = navigator.userAgent.includes('Chrome');
    // The view transitions React starts: each one's end. The engine's own method does the work.
    const started: Promise<unknown>[] = [];
    const startViewTransition = document.startViewTransition.bind(document);
    Object.defineProperty(document, 'startViewTransition', {
      configurable: true,
      value: (options: Parameters<Document['startViewTransition']>[0]) => {
        const transition = startViewTransition(options);
        started.push(transition.finished.catch(() => undefined));
        return transition;
      },
    });
    const faces: FontFace[] = [];
    // A family that has never loaded: the title the next answer draws in it starts it loading.
    const lateFont = async () => {
      await document.fonts.ready;
      await Promise.all(started);
      // The name as given: `FontFace.family` reads it back quoted.
      const family = `Story late font ${faces.length + 1}`;
      const face = new FontFace(family, `url(/no-such-font.woff2?${Date.now()})`);
      document.fonts.add(face);
      faces.push(face);
      LATE_FONT.family = family;
    };
    const vtLink = (title: string) => linkOf(card(transitions, title))!;
    const vtMarks = marksOf(transitions);
    let first: Element | null = null;
    try {
      // A move answered in a view transition: the end only.
      await lateFont();
      vtLink(n1).focus();
      await real.keyboard(moveKeys('ArrowRight'));
      await followed(transitions, n1, 'Đã chốt', 0, vtMarks);
      if (chromium) await expect(started, 'the move ran as a view transition').toHaveLength(1);

      // Delete, with which the app removes the card that has the focus.
      await lateFont();
      // The copy of the card that the move before this one flew goes from the board as it lands:
      // that is no change of the removal.
      await settled(transitions);
      const moves = started.length;
      vtLink('Nâng cấp máy chủ').focus();
      let seen = false;
      const observer = new MutationObserver(() => {
        if (seen) return;
        seen = true;
        first = document.activeElement;
        observer.disconnect();
      });
      observer.observe(transitions, { childList: true, subtree: true });
      await real.keyboard('{Delete}');
      await waitFor(() => expect(() => card(transitions, 'Nâng cấp máy chủ')).toThrow(), WAIT);
      await waitFor(() => expect(vtLink('Bản quyền Office 365')).toHaveFocus(), WAIT);
      observer.disconnect();
      if (chromium) {
        await expect(started, 'the removal ran as a view transition').toHaveLength(moves + 1);
        await expect(first, 'the focus in the first microtask after the change').toBe(
          document.body,
        );
      }
      await Promise.all(started);
    } finally {
      delete (document as unknown as Record<string, unknown>).startViewTransition;
      for (const face of faces) document.fonts.delete(face);
      LATE_FONT.family = '';
      console.info(
        `KanbanKeyMoves: ${started.length} view transition(s); the first microtask after the ` +
          `removal saw the focus on ${(first as Element | null)?.tagName ?? 'nothing'}.`,
      );
    }
  },
};

/** The board of KD1 (f): five columns of 272px; "Tiềm năng" does not take a card. */
function MenuKeysBoard() {
  return (
    <main style={{ width: 1180 }}>
      <AnsweringBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        canMove={refuseProspect}
        heard={menuMoves}
        {...vi}
        start={{
          prospect: PROSPECT,
          contact: CONTACT,
          negotiation: NEGOTIATION,
          won: WON,
          lost: LOST_DEALS,
        }}
        columns={(lanes) => [
          dealColumn('prospect', 'Tiềm năng', lanes.prospect!),
          dealColumn('contact', 'Tiếp cận', lanes.contact!),
          dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' }),
          dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' }),
          dealColumn('lost', 'Chốt thua', lanes.lost!, {
            tone: 'danger',
            collapsible: true,
            defaultCollapsed: true,
          }),
        ]}
      />
    </main>
  );
}

/**
 * Whether Tab stops on a link here: two links of its own, out of the board, tell. Safari does not
 * stop on one by default, and Playwright's WebKit follows the platform it runs on: it passes links
 * on Windows and stops on them on Linux (WebKitGTK), so the name of the engine does not say.
 * Leaves nothing behind; the caller puts the focus back.
 */
async function tabStopsOnLinks(real: RealUserEvent): Promise<boolean> {
  const probe = document.createElement('div');
  probe.style.cssText = 'position: fixed; top: 0; left: 0';
  probe.innerHTML = '<a href="#tab-probe-a">a</a> <a href="#tab-probe-b">b</a>';
  document.body.append(probe);
  try {
    const [first, second] = probe.querySelectorAll('a');
    first!.focus({ preventScroll: true });
    await real.keyboard('{Tab}');
    return document.activeElement === second;
  } finally {
    probe.remove();
  }
}

/** The words of a menu item, without its icon and its shortcut. */
const wordsOf = (item: Element | null) =>
  Array.from(item?.childNodes ?? [])
    .filter((node) => node.nodeType === Node.TEXT_NODE)
    .map((node) => node.textContent)
    .join('');

/**
 * The move menu from the keyboard and from the handles (spec §3.5, §3.6), in a window of 1440px.
 * Shift+F10 and the ContextMenu key on the link of a card open it on its first item that is on
 * ("Tiềm năng" is off); the `contextmenu` that follows such a key is cancelled (where the engine
 * sends none, the story sends one, as a browser does), and one from a real right press is not. The
 * arrows pass the items that are off, round the ends. Esc gives the focus back to the link; Tab
 * never stops on a handle; Enter on a handle that has the focus opens the menu, and Esc gives the
 * focus to the link, not the handle. "Xuống cuối" moves the card and closes the menu, and the
 * focus follows the card. Then real presses on the handles: the handle of another card while a
 * menu is open opens that card's menu (the press light-dismisses the open one first), and the
 * handle of the open menu closes it for good. The play ends with the menu open, so axe looks at it.
 */
export const KanbanMoveMenuKeys: Story = {
  tags: ['no-visual'],
  beforeEach: [onPlatform('other')],
  render: () => <MenuKeysBoard />,
  play: async ({ canvasElement }) => {
    menuMoves.mockClear();
    const real = await realUserEventFor(
      'KanbanMoveMenuKeys: the menu keys of a real keyboard and real presses',
    );
    if (!real) return;
    const root = rootOf(canvasElement);
    const menu = root.querySelector<HTMLElement>(':scope > .flg-kanban-menu')!;
    const isOpen = () => menu.matches(':popover-open');
    const n1 = 'Gia hạn hợp đồng 2027';
    const link = (title: string) => linkOf(card(root, title))!;
    const handle = (title: string) => handleOf(card(root, title));
    const voice = voiceOf(root);
    const marks = marksOf(root);
    // Every `contextmenu`, and whether the board had cancelled it by the time the window heard it.
    // The window then cancels it, so no menu of the browser's stays open over the page.
    const menus: { target: EventTarget | null; cancelled: boolean }[] = [];
    const note = (event: MouseEvent) => {
      menus.push({ target: event.target, cancelled: event.defaultPrevented });
      event.preventDefault();
    };
    const opened = (title: string, first: string) =>
      waitFor(() => {
        expect(isOpen()).toBe(true);
        expect(menu).toHaveAttribute('aria-label', `Dời ${title}`);
        expect(handle(title)).toHaveAttribute('aria-expanded', 'true');
        expect(wordsOf(document.activeElement)).toBe(first);
      }, WAIT);
    const closedOn = (title: string) =>
      waitFor(() => {
        expect(isOpen()).toBe(false);
        expect(link(title)).toHaveFocus();
        expect(handle(title)).toHaveAttribute('aria-expanded', 'false');
      }, WAIT);
    /** That the `contextmenu` of the menu key `key` was cancelled; one is sent where none came. */
    const keyContextMenu = async (key: string, from: number) => {
      await settle();
      const sent = menus.slice(from).map(({ target }) => {
        const element = target as Element;
        return element.getAttribute('role') ?? element.tagName;
      });
      console.info(
        `KanbanMoveMenuKeys: ${key} brought ${sent.length} contextmenu event(s) from the engine` +
          (sent.length === 0 ? '.' : `, to: ${sent.join(', ')}.`),
      );
      if (sent.length === 0) {
        link(n1).dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true }));
      }
      await expect(menus.length).toBeGreaterThan(from);
      await expect(menus.slice(from).map((event) => event.cancelled)).toEqual(
        menus.slice(from).map(() => true),
      );
    };
    window.addEventListener('contextmenu', note);
    try {
      await withViewport(async (viewport) => {
        await viewport.set(1440, 900);
        for (const item of all(root, '.flg-kanban-handle')) {
          await expect(item).toHaveAttribute('tabindex', '-1');
        }

        // Shift+F10 on the link: the menu opens on "Tiếp cận", the first item that is on.
        link(n1).focus();
        let from = menus.length;
        await real.keyboard('{Shift>}{F10}{/Shift}');
        await opened(n1, 'Tiếp cận');
        await keyContextMenu('Shift+F10', from);
        // The arrows pass the items that are off ("Tiềm năng", "Lên", "Lên đầu"), round the ends.
        for (const [key, words] of [
          ['{ArrowUp}', 'Xuống cuối'],
          ['{ArrowUp}', 'Xuống'],
          ['{ArrowUp}', 'Chốt thua'],
          ['{ArrowDown}', 'Xuống'],
          ['{ArrowDown}', 'Xuống cuối'],
          ['{ArrowDown}', 'Tiếp cận'],
        ] as const) {
          await real.keyboard(key);
          await expect(wordsOf(document.activeElement)).toBe(words);
        }
        await real.keyboard('{Escape}');
        await closedOn(n1);

        // The ContextMenu key: the same.
        from = menus.length;
        await real.keyboard('{ContextMenu}');
        await opened(n1, 'Tiếp cận');
        await keyContextMenu('ContextMenu', from);
        await real.keyboard('{Escape}');
        await closedOn(n1);

        // Tab passes the handles: it goes from link to link. An engine that does not stop on a
        // link (Safari, and Playwright's WebKit on Windows) goes on to the strip of "Chốt thua".
        const onLinks = await tabStopsOnLinks(real);
        console.info(`KanbanMoveMenuKeys: Tab ${onLinks ? 'stops' : 'does not stop'} on a link.`);
        link(n1).focus();
        await expect(link(n1)).toHaveFocus();
        const stops = onLinks
          ? [
              'Nâng cấp máy chủ',
              'Bản quyền Office 365',
              'Tủ điện công nghiệp',
              'Hệ thống chấm công',
            ].map((title) => () => link(title))
          : [() => within(root).getByRole('button', { name: 'Chốt thua, 5 thẻ' })];
        for (const stop of stops) {
          await real.keyboard('{Tab}');
          await expect(stop()).toHaveFocus();
        }

        // Enter on a handle that has the focus (a screen reader's cursor) opens the menu, and Esc
        // gives the focus to the link of its card, not to the handle.
        handle(n1).focus();
        await expect(handle(n1)).toHaveFocus();
        await real.keyboard('{Enter}');
        await opened(n1, 'Tiếp cận');
        await real.keyboard('{Escape}');
        await closedOn(n1);

        // "Xuống cuối": the card moves to the bottom of its column, the menu closes, and the
        // focus follows the card.
        await real.keyboard('{Shift>}{F10}{/Shift}');
        await opened(n1, 'Tiếp cận');
        await real.keyboard('{End}');
        await expect(wordsOf(document.activeElement)).toBe('Xuống cuối');
        await real.keyboard('{Enter}');
        await expect(menuMoves).toHaveBeenCalledTimes(1);
        await expect(menuMoves).toHaveBeenLastCalledWith({
          card: 'n1',
          from: { column: 'negotiation', index: 0 },
          to: { column: 'negotiation', index: 3, after: 'n4', before: null },
        });
        await voice.says(`${n1} đã sang Đàm phán, vị trí 4 trên 4`);
        await followed(root, n1, 'Đàm phán', 3, marks);
        await expect(isOpen()).toBe(false);

        // A real right press keeps the browser's menu: its `contextmenu` is not cancelled.
        from = menus.length;
        await real.click(link('Nâng cấp máy chủ'), { button: 'right' });
        await waitFor(() => expect(menus.length).toBeGreaterThan(from), WAIT);
        await expect(menus.slice(from).map((event) => event.cancelled)).toEqual([false]);
        await expect(isOpen()).toBe(false);

        // From the open menu of one card to the handle of another: that card's menu opens.
        await real.click(handle('Bản quyền Office 365'));
        await opened('Bản quyền Office 365', 'Tiếp cận');
        await real.click(handle('Gói CRM 50 người dùng'));
        await opened('Gói CRM 50 người dùng', 'Tiếp cận');
        await expect(handle('Bản quyền Office 365')).toHaveAttribute('aria-expanded', 'false');
        // The handle of the open menu closes it, and it stays closed.
        await real.click(handle('Gói CRM 50 người dùng'));
        await waitFor(() => expect(isOpen()).toBe(false), WAIT);
        await settle();
        await expect(isOpen()).toBe(false);
        await expect(handle('Gói CRM 50 người dùng')).toHaveAttribute('aria-expanded', 'false');
        // And opens it again: the play ends with the menu open.
        await real.click(handle('Gói CRM 50 người dùng'));
        await opened('Gói CRM 50 người dùng', 'Tiếp cận');
      });
    } finally {
      window.removeEventListener('contextmenu', note);
      voice.stop();
    }
    await expect(isOpen()).toBe(true);
    await expect(menuMoves).toHaveBeenCalledTimes(1);
  },
};

/**
 * A board whose app never changes its data for a move (it may refuse it later). The story's
 * buttons: "Thêm deal" adds a deal to "Chốt thắng", and "Người khác dời" makes the last move the
 * app was asked for, as an update from someone else would.
 */
function RefusingBoard() {
  const [lanes, setLanes] = useState<Lanes>({
    contact: CONTACT,
    negotiation: NEGOTIATION,
    won: WON,
  });
  const last = useRef<KanbanCardMove | null>(null);
  return (
    <>
      <nav aria-label="Story">
        <Button
          onClick={() => setLanes((now) => ({ ...now, won: [...(now.won ?? []), NEW_DEAL] }))}
        >
          Thêm deal
        </Button>
        <Button
          onClick={() => {
            const move = last.current;
            if (move) setLanes((now) => applyMove(now, move));
          }}
        >
          Người khác dời
        </Button>
      </nav>
      <main style={{ width: 924 }}>
        <Kanban
          aria-label="Pipeline bán hàng"
          onCardMove={(move) => {
            refusedMoves(move);
            last.current = move;
          }}
          {...vi}
        >
          {dealColumn('contact', 'Tiếp cận', lanes.contact!)}
          {dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' })}
          {dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' })}
        </Kanban>
      </main>
    </>
  );
}

/**
 * An app that does not move the card (spec §3.7, §7 layer 2): `Ctrl+Shift+→` and a choice in the
 * menu are said, and the app hears them, but the card stays, with the focus, and nothing is marked.
 * A later commit of the app does not pull the focus away: one that adds a deal, and one that makes
 * the move after all, once the user has gone on to another card.
 */
export const KanbanAppRefuses: Story = {
  tags: ['no-visual'],
  beforeEach: [onPlatform('other')],
  render: () => <RefusingBoard />,
  play: async ({ canvasElement }) => {
    refusedMoves.mockClear();
    const real = await realUserEventFor('KanbanAppRefuses: the move keys of a real keyboard');
    if (!real) return;
    const page = within(canvasElement);
    const root = rootOf(canvasElement);
    const menu = root.querySelector<HTMLElement>(':scope > .flg-kanban-menu')!;
    const n1 = 'Gia hạn hợp đồng 2027';
    const voice = voiceOf(root);
    try {
      const before = linkOf(card(root, n1))!;
      before.focus();
      await real.keyboard(moveKeys('ArrowRight'));
      await voice.says(`${n1} đã sang Chốt thắng, vị trí 1 trên 3`);
      await expect(refusedMoves).toHaveBeenCalledTimes(1);
      await expect(refusedMoves).toHaveBeenLastCalledWith({
        card: 'n1',
        from: { column: 'negotiation', index: 0 },
        to: { column: 'won', index: 0, after: null, before: 'w1' },
      });
      await stays(root, n1, 'Đàm phán', 0);
      await expect(linkOf(card(root, n1))).toBe(before);

      // A choice in the menu: the menu closes, and the focus is back on the card where it stands.
      await real.keyboard('{Shift>}{F10}{/Shift}');
      await waitFor(() => {
        expect(menu.matches(':popover-open')).toBe(true);
        expect(wordsOf(document.activeElement)).toBe('Tiếp cận');
      }, WAIT);
      await real.keyboard('{Enter}');
      await voice.says(`${n1} đã sang Tiếp cận, vị trí 1 trên 3`);
      await waitFor(() => expect(menu.matches(':popover-open')).toBe(false), WAIT);
      await expect(refusedMoves).toHaveBeenCalledTimes(2);
      await stays(root, n1, 'Đàm phán', 0);

      // The app adds a deal (a change of the layout): the focus stays.
      page.getByRole('button', { name: 'Thêm deal' }).click();
      await waitFor(() => expect(card(root, 'Máy chiếu hội trường')).toBeVisible(), WAIT);
      await stays(root, n1, 'Đàm phán', 0);

      // The user goes on to the next card, and then the app makes the last move after all: the
      // focus stays with the user, and the card is not marked.
      await real.keyboard('{ArrowDown}');
      await expect(linkOf(card(root, 'Nâng cấp máy chủ'))).toHaveFocus();
      page.getByRole('button', { name: 'Người khác dời' }).click();
      await waitFor(
        () => expect(whereIs(root, n1)).toEqual({ column: 'Tiếp cận', index: 0 }),
        WAIT,
      );
      await stays(root, 'Nâng cấp máy chủ', 'Đàm phán', 0);
      await voice.silent();
      await expect(refusedMoves).toHaveBeenCalledTimes(2);
    } finally {
      voice.stop();
    }
  },
};

/**
 * A board whose app saves a move before it changes its data: 100 ms after it is asked, it renders
 * "Đang lưu…" as the summary of the card's column (a render that changes no layout, spec Review
 * Focus 3), and 200 ms later its data. The story's button "Deal mới" adds a deal to "Chốt thắng".
 */
function LateBoard() {
  const [lanes, setLanes] = useState<Lanes>({ negotiation: NEGOTIATION, won: WON });
  const [saving, setSaving] = useState<string | null>(null);
  const save = async (move: KanbanCardMove) => {
    lateMoves(move);
    await delay(100);
    setSaving(String(move.from.column));
    await delay(200);
    setLanes((now) => applyMove(now, move));
    setSaving(null);
  };
  return (
    <>
      <nav aria-label="Story">
        <Button
          onClick={() => setLanes((now) => ({ ...now, won: [...(now.won ?? []), NEW_DEAL] }))}
        >
          Deal mới
        </Button>
      </nav>
      <main style={{ width: 612 }}>
        <Kanban aria-label="Pipeline bán hàng" onCardMove={(move) => void save(move)} {...vi}>
          {dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, {
            tone: 'accent',
            summary: saving === 'negotiation' ? 'Đang lưu…' : '4,58 tỷ ₫',
          })}
          {dealColumn('won', 'Chốt thắng', lanes.won!, {
            tone: 'success',
            summary: saving === 'won' ? 'Đang lưu…' : '245 tr ₫',
          })}
        </Kanban>
      </main>
    </>
  );
}

/**
 * An answer after an `await` (spec §3.7, Review Focus 3). `Ctrl+Shift+→` is said at once; the
 * render of "Đang lưu…" at 100 ms moves nothing; the data at 300 ms brings the card to "Chốt
 * thắng", and the focus and the mark follow it. Then a move within the column, answered as late,
 * past a commit of the app that changes the layout (a deal added to "Chốt thắng"): the focus and
 * the mark follow the card again (Claude chốt 21).
 */
export const KanbanAsyncAnswer: Story = {
  tags: ['no-visual'],
  beforeEach: [onPlatform('other')],
  render: () => <LateBoard />,
  play: async ({ canvasElement }) => {
    lateMoves.mockClear();
    const real = await realUserEventFor('KanbanAsyncAnswer: the move keys of a real keyboard');
    if (!real) return;
    const page = within(canvasElement);
    const root = rootOf(canvasElement);
    const n1 = 'Gia hạn hợp đồng 2027';
    const voice = voiceOf(root);
    const marks = marksOf(root);
    const summary = column(root, 'Đàm phán').querySelector('.flg-kanban-column-summary')!;
    try {
      const before = linkOf(card(root, n1))!;
      before.focus();
      await real.keyboard(moveKeys('ArrowRight'));
      await expect(lateMoves).toHaveBeenLastCalledWith({
        card: 'n1',
        from: { column: 'negotiation', index: 0 },
        to: { column: 'won', index: 0, after: null, before: 'w1' },
      });
      await voice.says(`${n1} đã sang Chốt thắng, vị trí 1 trên 3`);
      // What the render of "Đang lưu…" finds, read as it lands.
      let atSaving: { focus: Element | null; marked: number; place: unknown } | null = null;
      await waitFor(() => {
        expect(summary).toHaveTextContent('Đang lưu…');
        atSaving ??= {
          focus: document.activeElement,
          marked: marked(root).length,
          place: whereIs(root, n1),
        };
      }, WAIT);
      await expect(atSaving).toEqual({
        focus: before,
        marked: 0,
        place: { column: 'Đàm phán', index: 0 },
      });
      await followed(root, n1, 'Chốt thắng', 0, marks);
      await expect(summary).toHaveTextContent('4,58 tỷ ₫');

      // The mark goes after a second; then a move within "Đàm phán", past a deal added meanwhile.
      await waitFor(() => expect(marked(root)).toEqual([]), WAIT);
      const n2 = linkOf(card(root, 'Nâng cấp máy chủ'))!;
      n2.focus();
      await real.keyboard(moveKeys('ArrowDown'));
      page.getByRole('button', { name: 'Deal mới' }).click();
      await waitFor(() => expect(card(root, 'Máy chiếu hội trường')).toBeVisible(), WAIT);
      await expect(whereIs(root, 'Nâng cấp máy chủ')).toEqual({ column: 'Đàm phán', index: 0 });
      await expect(n2).toHaveFocus();
      await expect(marked(root)).toEqual([]);
      await voice.says('Nâng cấp máy chủ đã sang Đàm phán, vị trí 2 trên 3');
      await followed(root, 'Nâng cấp máy chủ', 'Đàm phán', 1, marks);
      await expect(lateMoves).toHaveBeenCalledTimes(2);
    } finally {
      voice.stop();
    }
  },
};

/**
 * A board whose app asks first (Kanban.mdx): `onCardMove` opens a `Dialog`, drawn after the board,
 * whose "Dời" moves the card and closes it in one update.
 */
function AskingBoard() {
  const [lanes, setLanes] = useState<Lanes>({ negotiation: NEGOTIATION, won: WON });
  const [ask, setAsk] = useState<KanbanCardMove | null>(null);
  return (
    <>
      <main style={{ width: 612 }}>
        <Kanban
          aria-label="Pipeline bán hàng"
          onCardMove={(move) => {
            askedMoves(move);
            setAsk(move);
          }}
          {...vi}
        >
          {dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, { tone: 'accent' })}
          {dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success' })}
        </Kanban>
      </main>
      <Dialog open={ask !== null} onOpenChange={(open) => !open && setAsk(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Dời deal này?</DialogTitle>
          </DialogHeader>
          <DialogFooter>
            <DialogClose variant="ghost">Huỷ</DialogClose>
            <Button
              onClick={() => {
                if (ask) setLanes((now) => applyMove(now, ask));
                setAsk(null);
              }}
            >
              Dời
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}

/**
 * An app that asks first (spec §3.7, Kanban.mdx): `Ctrl+Shift+↓` and then `Ctrl+Shift+→` each open
 * a `Dialog`, and "Dời" moves the card and closes it. The board follows the card in a layout effect
 * that runs before the one of the Dialog, drawn after it, which closes the modal: the page is still
 * inert then, so the board looks again once the commit is over. A card moved within its column
 * keeps its `<li>`, and the Dialog has given the focus back to it by then; one moved to another
 * column gets the focus from the board. The focus and the mark follow the card both times.
 */
export const KanbanAskFirst: Story = {
  tags: ['no-visual'],
  beforeEach: [onPlatform('other')],
  render: () => <AskingBoard />,
  play: async ({ canvasElement }) => {
    askedMoves.mockClear();
    const real = await realUserEventFor('KanbanAskFirst: the move keys of a real keyboard');
    if (!real) return;
    const root = rootOf(canvasElement);
    const marks = marksOf(root);
    const n1 = 'Gia hạn hợp đồng 2027';
    /** Presses "Dời" in the Dialog that the last move opened, and waits for it to close. */
    const confirm = async () => {
      const dialog = await within(document.body).findByRole('dialog', { name: 'Dời deal này?' });
      const button = within(dialog).getByRole('button', { name: 'Dời' });
      await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true), WAIT);
      button.focus();
      await real.keyboard('{Enter}');
      await waitFor(() => expect(dialog).not.toBeVisible(), WAIT);
    };
    linkOf(card(root, n1))!.focus();
    await real.keyboard(moveKeys('ArrowDown'));
    await expect(askedMoves).toHaveBeenLastCalledWith(
      expect.objectContaining({
        card: 'n1',
        from: { column: 'negotiation', index: 0 },
        to: expect.objectContaining({ column: 'negotiation', index: 1 }),
      }),
    );
    await confirm();
    await followed(root, n1, 'Đàm phán', 1, marks);
    await waitFor(() => expect(marked(root)).toEqual([]), WAIT);
    await real.keyboard(moveKeys('ArrowRight'));
    await expect(askedMoves).toHaveBeenLastCalledWith({
      card: 'n1',
      from: { column: 'negotiation', index: 1 },
      to: { column: 'won', index: 1, after: 'w1', before: 'w2' },
    });
    await confirm();
    await followed(root, n1, 'Chốt thắng', 1, marks);
    await expect(askedMoves).toHaveBeenCalledTimes(2);
  },
};
