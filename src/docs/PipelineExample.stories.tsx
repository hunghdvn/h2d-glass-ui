import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor, within } from 'storybook/test';
import { PAGE_RULES } from '../../.storybook/app-shell-demo';
import { holdTimeouts } from '../../.storybook/clock';
import { atSize, centreOf, clicksOf, dropAt, landed } from '../../.storybook/kanban-drag';
import {
  WAIT,
  all,
  bodyOf,
  box,
  card,
  column,
  delay,
  followed,
  linkOf,
  marksOf,
  moveKeys,
  near,
  rootOf,
  voiceOf,
  whereIs,
} from '../../.storybook/kanban-queries';
import { onPlatform } from '../../.storybook/platform';
import { realUserEventFor, settled } from '../../.storybook/real-input';
import type { RealUserEvent } from '../../.storybook/real-input';
import { withViewport } from '../../.storybook/viewport';
import { toast } from '../index';
import { RecruitingPipeline } from './pipeline-example/RecruitingPipeline';
import { SAVE_DELAY_MS, SalesPipeline } from './pipeline-example/SalesPipeline';

// The page "Examples/Pipeline": the sales pipeline of a CRM and the hiring pipeline of an HRM, put
// together from the Kanban and the components the library already has (a filter bar, a Dialog, a
// Drawer with a DescriptionList and a Timeline, a Toaster). The code is in `pipeline-example/`, and
// `PipelineExample.mdx` shows that very code, so what a reader copies is what the stories run.
const meta = {
  title: 'Examples/Pipeline',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// Both boards are pages: the stage is `page`, and axe is asked the rules about pages (one `h1`, the
// landmarks), as the record page and the application of "Examples/App shell" are.
const A_PAGE = { stage: 'page', a11y: { config: { rules: PAGE_RULES } } };

// The board is the content of the page that an application's own frame holds, in its `main`.
const sales = (
  <main>
    <SalesPipeline />
  </main>
);

const recruiting = (
  <main>
    <RecruitingPipeline />
  </main>
);

/** The stand-in for `Math.random` of the story that runs: what a save draws when a card moves. */
let random: { mockReturnValueOnce: (value: number) => void } | null = null;

/**
 * Every save succeeds (0.9 is not below 1/3), unless the play asks for one draw of 0. A plain
 * stand-in and not `spyOn`: Storybook logs each call of its spies as an action, whose id it draws
 * from `Math.random`, so a spy on `Math.random` calls itself until the stack runs out. Vitest's own
 * messages to Playwright draw from the `Math.random` it kept when it loaded, so they take nothing
 * from the queue.
 */
function mathRandom() {
  const real = Math.random;
  const queued: number[] = [];
  Math.random = () => queued.shift() ?? 0.9;
  random = { mockReturnValueOnce: (value) => queued.push(value) };
  return () => {
    random = null;
    Math.random = real;
  };
}

/** The toasts are the store's: none is left over from the story before, nor for the next one. */
function dismissToasts() {
  toast.dismiss();
  return () => toast.dismiss();
}

// ---------------------------------------------------------------------------------------------------
// The looks. What is asserted here holds in every mode the harness shoots (no background, shadow or
// pseudo-element, and no width that depends on a font): the page has one `h1` and fits the window,
// the board takes the rest of it, and the columns have the width the board gives them.

/**
 * One `h1`; what the board of this kind shows from its data; and at the size of the tag, a page
 * that does not scroll, whose open columns are 300px wide, or on a phone 85% of the board, which is
 * then at least 400px tall. The window of the test has a size of its own, so the story sets the one
 * it draws at (the Storybook UI has no way to, and the shots are taken at the size of the tag).
 */
async function checkLook(root: HTMLElement, width: number, height: number, kind: 'crm' | 'hrm') {
  await expect(root.querySelectorAll('h1')).toHaveLength(1);
  const board = rootOf(root);
  if (kind === 'crm') {
    await expect(board.querySelectorAll('.flg-kanban-strip')).toHaveLength(1);
    await expect(column(board, 'Đàm phán')).toHaveAttribute('data-over-limit');
  } else {
    await expect(column(board, 'Nhận việc').querySelector('.flg-kanban-empty')).not.toBeNull();
  }
  await withViewport(async (viewport) => {
    await viewport.set(width, height);
    await expect(box(board).bottom, 'the board ends inside the window').toBeLessThanOrEqual(
      window.innerHeight + 0.5,
    );
    await expect(document.scrollingElement!.scrollHeight, 'the page fits').toBeLessThanOrEqual(
      window.innerHeight + 1,
    );
    const open = all(board, 'section.flg-kanban-column:not(.flg-kanban-strip)');
    await expect(open).toHaveLength(kind === 'crm' ? 4 : 5);
    if (width < 600) {
      await near(box(open[0]!).width, 0.85 * box(board).width, 'the first column');
      await expect(box(board).height, 'the height of the board').toBeGreaterThanOrEqual(400);
    } else {
      for (const section of open) await near(box(section).width, 300, 'an open column');
    }
  });
}

/** The CRM on a wide screen: the filters, four columns, and "Chốt thua" collapsed past the edge. */
export const PipelineCrm: Story = {
  tags: ['viewport-1280x720'],
  parameters: A_PAGE,
  beforeEach: [onPlatform('other')],
  render: () => sales,
  play: ({ canvasElement }) => checkLook(canvasElement, 1280, 720, 'crm'),
};

/** The HRM on a wide screen: a board that sorts itself; its empty last column is past the edge. */
export const PipelineHrm: Story = {
  tags: ['viewport-1280x720'],
  parameters: A_PAGE,
  beforeEach: [onPlatform('other')],
  render: () => recruiting,
  play: ({ canvasElement }) => checkLook(canvasElement, 1280, 720, 'hrm'),
};

/** The CRM on a phone: the filters one under the other, and one column at a time. */
export const PipelinePhone: Story = {
  tags: ['viewport-390x844'],
  parameters: A_PAGE,
  beforeEach: [onPlatform('other')],
  render: () => sales,
  play: ({ canvasElement }) => checkLook(canvasElement, 390, 844, 'crm'),
};

/**
 * A window shorter than the page needs, as a wide one is at a high zoom: 1280x720 at 200%, and
 * 1280x1024 at 400% (WCAG 1.4.10). The board keeps 320px, the page scrolls to its end, and the
 * columns still scroll inside the board.
 */
export const PipelineShortWindow: Story = {
  tags: ['no-visual'],
  parameters: A_PAGE,
  beforeEach: [onPlatform('other')],
  render: () => sales,
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    const page = canvasElement.querySelector('.pipeline-page')!;
    await withViewport(async (viewport) => {
      for (const [width, height] of [
        [640, 360],
        [320, 256],
      ] as const) {
        const at = `at ${width}x${height}`;
        await viewport.set(width, height);
        await expect(box(root).height, `the height of the board ${at}`).toBeGreaterThanOrEqual(
          319.5,
        );
        await expect(
          document.scrollingElement!.scrollHeight,
          `the page scrolls to its end ${at}`,
        ).toBeGreaterThanOrEqual(Math.floor(box(page).height));
        await expect(box(page).height, `the page holds the board ${at}`).toBeGreaterThanOrEqual(
          box(root).bottom - box(page).top,
        );
        const cards = bodyOf(column(root, 'Tiềm năng'));
        await expect(cards.scrollHeight, `the column scrolls ${at}`).toBeGreaterThan(
          cards.clientHeight,
        );
      }
    });
  },
};

// ---------------------------------------------------------------------------------------------------
// Behaviour, in the real engines: the keys, presses and choices are real (Playwright). A play
// without real input fails clearly on CI and is skipped elsewhere.

/** The title of a card, its focus point: a button on this board, which opens the deal. */
const titleOf = (item: Element) =>
  item.querySelector<HTMLElement>(':scope > .flg-kanban-card-head > .flg-kanban-card-title')!;

/** The titles of the cards of an open column, in order, without one that is gone and only fades. */
const titlesIn = (root: Element, name: string) =>
  all(column(root, name), '.flg-kanban-card-title:not([data-flg-leaving] *)').map(
    (title) => title.textContent,
  );

const summaryOf = (root: Element, name: string) =>
  column(root, name).querySelector('.flg-kanban-column-summary')?.textContent;

/** What a screen reader hears of the count of a column. */
const countOf = (root: Element, name: string) =>
  column(root, name).querySelector('.flg-kanban-count > .flg-visually-hidden')?.textContent;

const emptyOf = (root: Element, name: string) =>
  column(root, name).querySelector('.flg-kanban-empty')?.textContent;

/** That the card with this title is at `index` of the column `name`, its title with the focus. */
const focusedAt = (root: Element, title: string, name: string, index: number) =>
  waitFor(() => {
    expect(whereIs(root, title)).toEqual({ column: name, index });
    expect(titleOf(card(root, title))).toHaveFocus();
  }, WAIT);

/** Chooses `option` in the Select of `trigger`, with a real pointer. */
async function choose(real: RealUserEvent, trigger: HTMLElement, option: string) {
  await real.click(trigger);
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'), WAIT);
  const listbox = document.getElementById(trigger.getAttribute('aria-controls')!)!;
  await settled(listbox);
  await real.click(within(listbox).getByRole('option', { name: option }));
  await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'false'), WAIT);
}

/** Chooses "Chốt thua" in the move menu of the card with the focus; gives the Dialog that asks. */
async function askLost(real: RealUserEvent, canvas: HTMLElement, title: string) {
  const menu = rootOf(canvas).querySelector<HTMLElement>(':scope > .flg-kanban-menu')!;
  await real.keyboard('{Shift>}{F10}{/Shift}');
  await waitFor(() => {
    expect(menu.matches(':popover-open')).toBe(true);
    expect(menu).toHaveAttribute('aria-label', `Dời ${title}`);
    expect(menu.contains(document.activeElement)).toBe(true);
  }, WAIT);
  within(menu).getByRole('menuitemradio', { name: 'Chốt thua' }).focus();
  await real.keyboard('{Enter}');
  const dialog = await within(canvas).findByRole('dialog', { name: 'Lý do chốt thua' }, WAIT);
  await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true), WAIT);
  return dialog;
}

/** Changes the name of the deal in its open Drawer. */
async function renameIn(real: RealUserEvent, drawer: HTMLElement, title: string) {
  const row = all(drawer, '.flg-description-item').find(
    (item) => item.querySelector('dt')?.textContent === 'Tên deal',
  )!;
  await real.click(within(drawer).getByRole('button', { name: 'Sửa Tên deal' }));
  const field = await waitFor(() => {
    const found = row.querySelector<HTMLInputElement>('input');
    expect(found).toHaveFocus();
    return found!;
  }, WAIT);
  await real.fill(field, title);
  await real.keyboard('{Enter}');
  await waitFor(() => expect(row.querySelector('[aria-live]')).toHaveTextContent('Đã lưu'), WAIT);
}

/** Presses Esc and waits until the Drawer or the Dialog has closed. */
async function escape(real: RealUserEvent, dialog: HTMLElement) {
  await real.keyboard('{Escape}');
  await waitFor(() => expect(dialog).not.toHaveAttribute('open'), WAIT);
}

/**
 * The CRM from the keyboard and the pointer, each step from where the one before left it: the
 * totals and counts of the columns; the search and the owner filter, under which a move lands among
 * the deals the board does not show (by key); a move to "Tiềm năng" refused for a deal that went
 * through negotiation; a move to "Chốt thua" that asks for a reason first, cancelled and then
 * confirmed; a deal opened in the Drawer and renamed there, its card current while it is open; and
 * one renamed there so that the search no longer finds it.
 */
export const PipelineCrmFlows: Story = {
  tags: ['no-visual'],
  parameters: A_PAGE,
  beforeEach: [onPlatform('other'), mathRandom, dismissToasts],
  render: () => sales,
  play: async ({ canvasElement }) => {
    const real = await realUserEventFor('PipelineCrmFlows: the keys and presses of a real user');
    if (!real) return;
    const page = within(canvasElement);
    const root = rootOf(canvasElement);
    const voice = voiceOf(root);
    try {
      // 1. One `h1`, which names the board; four open columns and the strip of "Chốt thua"; the
      //    count of "Đàm phán" over its limit; the totals.
      const headings = canvasElement.querySelectorAll('h1');
      await expect(headings).toHaveLength(1);
      await expect(headings[0]).toHaveTextContent('Pipeline bán hàng');
      await expect(page.getByRole('group', { name: 'Pipeline bán hàng' })).toBe(root);
      const open = all(root, 'section.flg-kanban-column:not(.flg-kanban-strip)');
      await expect(open.map((section) => section.querySelector('h2')?.textContent)).toEqual([
        'Tiềm năng',
        'Tiếp cận',
        'Đàm phán',
        'Chốt thắng',
      ]);
      await expect(within(root).getByRole('button', { name: 'Chốt thua, 5 thẻ' })).toBeVisible();
      await expect(countOf(root, 'Đàm phán')).toBe('4 thẻ, vượt giới hạn 3');
      await expect(summaryOf(root, 'Tiềm năng')).toBe('785 tr ₫');
      await expect(summaryOf(root, 'Tiếp cận')).toBe('630 tr ₫');
      await expect(summaryOf(root, 'Đàm phán')).toBe('4,58 tỷ ₫');
      await expect(summaryOf(root, 'Chốt thắng')).toBe('245 tr ₫');
      // The room the board's scroller keeps below its columns is inside the page: a page that no
      // stage clips does not scroll.
      const pageBox = box(canvasElement.querySelector('.pipeline-page')!);
      await expect(
        box(root.querySelector(':scope > .flg-kanban-scroller')!).bottom,
        'the board keeps its room inside the page',
      ).toBeLessThanOrEqual(pageBox.bottom + 0.5);

      // 2. The search: the totals are those of the deals on show, the count that of the stage.
      await real.type(page.getByRole('searchbox', { name: 'Tìm deal' }), 'gia han');
      await waitFor(() => {
        expect(titlesIn(root, 'Đàm phán')).toEqual(['Gia hạn hợp đồng 2027']);
        expect(summaryOf(root, 'Đàm phán')).toBe('1,20 tỷ ₫');
        expect(countOf(root, 'Đàm phán')).toBe('4 thẻ, vượt giới hạn 3');
        expect(titlesIn(root, 'Tiềm năng')).toEqual([]);
        expect(emptyOf(root, 'Tiềm năng')).toBe('Không có deal khớp bộ lọc');
        expect(summaryOf(root, 'Tiềm năng')).toBe('0 ₫');
      }, WAIT);
      await real.click(page.getByRole('button', { name: 'Xoá chữ tìm' }));
      await waitFor(() => expect(titlesIn(root, 'Tiềm năng')).toHaveLength(4), WAIT);

      // 3. The owner filter (Review Focus 1, 4): "Phần mềm kế toán" goes into a column that shows
      //    no deal, then before the one deal "Đàm phán" shows; without the filter, it is just
      //    before that deal there too, and no other deal has moved.
      const owner = page.getByRole('combobox', { name: 'Người phụ trách' });
      await choose(real, owner, 'Phạm Gia Huy');
      await waitFor(() => {
        expect(titlesIn(root, 'Tiềm năng')).toEqual(['Phần mềm kế toán', 'Đào tạo nhân sự']);
        expect(summaryOf(root, 'Tiềm năng')).toBe('145 tr ₫');
        expect(titlesIn(root, 'Tiếp cận')).toEqual([]);
        expect(summaryOf(root, 'Tiếp cận')).toBe('0 ₫');
        expect(titlesIn(root, 'Đàm phán')).toEqual(['Bản quyền Office 365']);
        expect(summaryOf(root, 'Đàm phán')).toBe('320 tr ₫');
      }, WAIT);
      const p1 = 'Phần mềm kế toán';
      titleOf(card(root, p1)).focus();
      await real.keyboard(moveKeys('ArrowRight'));
      await voice.says('Phần mềm kế toán đã sang Tiếp cận, vị trí 1 trên 1');
      await focusedAt(root, p1, 'Tiếp cận', 0);
      await expect(summaryOf(root, 'Tiếp cận')).toBe('85 tr ₫');
      await expect(summaryOf(root, 'Tiềm năng')).toBe('60 tr ₫');
      await real.keyboard(moveKeys('ArrowRight'));
      await voice.says('Phần mềm kế toán đã sang Đàm phán, vị trí 1 trên 2');
      await focusedAt(root, p1, 'Đàm phán', 0);
      await expect(titlesIn(root, 'Đàm phán')).toEqual([p1, 'Bản quyền Office 365']);
      await expect(summaryOf(root, 'Đàm phán')).toBe('405 tr ₫');
      await expect(countOf(root, 'Đàm phán')).toBe('5 thẻ, vượt giới hạn 3');
      await choose(real, owner, 'Tất cả người phụ trách');
      await waitFor(() => expect(titlesIn(root, 'Đàm phán')).toHaveLength(5), WAIT);
      for (const [title, index] of [
        ['Gia hạn hợp đồng 2027', 0],
        ['Nâng cấp máy chủ', 1],
        [p1, 2],
        ['Bản quyền Office 365', 3],
        ['Tủ điện công nghiệp', 4],
      ] as const) {
        await expect(whereIs(root, title)).toEqual({ column: 'Đàm phán', index });
      }
      await expect(whereIs(root, 'Gói CRM 50 người dùng')).toEqual({
        column: 'Tiếp cận',
        index: 0,
      });
      await expect(whereIs(root, 'Bảo trì hệ thống 2027')).toEqual({
        column: 'Tiếp cận',
        index: 1,
      });

      // 4. A deal that went through negotiation does not go back to "Tiềm năng", and says why.
      const n2 = 'Nâng cấp máy chủ';
      titleOf(card(root, n2)).focus();
      await real.keyboard(moveKeys('ArrowLeft'));
      await voice.says('Nâng cấp máy chủ đã sang Tiếp cận, vị trí 2 trên 3');
      await focusedAt(root, n2, 'Tiếp cận', 1);
      await real.keyboard(moveKeys('ArrowLeft'));
      await voice.says('Nâng cấp máy chủ không sang Tiềm năng được: Deal đã qua đàm phán');
      await focusedAt(root, n2, 'Tiếp cận', 1);

      // 5. "Chốt thua" from the move menu: the board says its sentence when it asks the app,
      //    before the app asks for a reason (Claude chốt 2). "Huỷ" changes nothing and gives the
      //    focus back to the card; "Chốt thua" with a reason moves it into the collapsed column,
      //    whose strip takes the focus.
      const n4 = 'Tủ điện công nghiệp';
      const askLostN4 = async () => {
        const asked = await askLost(real, canvasElement, n4);
        await voice.says('Tủ điện công nghiệp đã sang đầu cột Chốt thua, cột đang thu gọn');
        await expect(asked).toHaveAccessibleDescription(
          'Deal “Tủ điện công nghiệp” sẽ chuyển sang Chốt thua.',
        );
        return asked;
      };
      titleOf(card(root, n4)).focus();
      let dialog = await askLostN4();
      await real.click(within(dialog).getByRole('button', { name: 'Huỷ' }));
      await waitFor(() => expect(dialog).not.toHaveAttribute('open'), WAIT);
      await focusedAt(root, n4, 'Đàm phán', 3);

      dialog = await askLostN4();
      // Without a reason the form says so, and stays open.
      await real.click(within(dialog).getByRole('button', { name: 'Chốt thua' }));
      await expect(await within(dialog).findByText('Chọn một lý do')).toBeVisible();
      await choose(
        real,
        within(dialog).getByRole('combobox', { name: 'Lý do' }),
        'Không đủ ngân sách',
      );
      await real.click(within(dialog).getByRole('button', { name: 'Chốt thua' }));
      await waitFor(() => expect(dialog).not.toHaveAttribute('open'), WAIT);
      await waitFor(
        () => expect(within(root).getByRole('button', { name: 'Chốt thua, 6 thẻ' })).toHaveFocus(),
        WAIT,
      );
      await expect(titlesIn(root, 'Đàm phán')).toEqual([
        'Gia hạn hợp đồng 2027',
        p1,
        'Bản quyền Office 365',
      ]);

      // 6. The Drawer of a deal (Review Focus 3): its card is current while it is open; a name
      //    edited there shows on the card at once, which stays where it was, and the focus goes
      //    back to it.
      const n1 = 'Gia hạn hợp đồng 2027';
      await real.click(titleOf(card(root, n1)));
      const drawer = await page.findByRole('dialog', { name: n1 }, WAIT);
      await expect(titleOf(card(root, n1))).toHaveAttribute('aria-current', 'true');
      await expect(all(drawer, '.flg-timeline-title').map((title) => title.textContent)).toEqual(
        expect.arrayContaining(['Tạo deal', 'Cuộc gọi với Nguyễn Minh Anh']),
      );
      const renamed = 'Gia hạn hợp đồng 2028';
      await renameIn(real, drawer, renamed);
      await escape(real, drawer);
      await focusedAt(root, renamed, 'Đàm phán', 0);
      await expect(canvasElement.querySelectorAll('[aria-current]')).toHaveLength(0);

      // 7. A new name that the search does not find takes the card off the board, so the focus has
      //    no card to go back to: it goes to the search field.
      const search = page.getByRole('searchbox', { name: 'Tìm deal' });
      await real.type(search, 'gia han');
      await waitFor(() => expect(titlesIn(root, 'Đàm phán')).toEqual([renamed]), WAIT);
      titleOf(card(root, renamed)).focus();
      await real.keyboard('{Enter}');
      const again = await page.findByRole('dialog', { name: renamed }, WAIT);
      await renameIn(real, again, 'Hợp đồng mới');
      await expect(titlesIn(root, 'Đàm phán')).toEqual([]);
      await escape(real, again);
      await waitFor(() => expect(search).toHaveFocus(), WAIT);
    } finally {
      voice.stop();
    }
  },
};

/** The titles and the descriptions of the toasts on show. */
const toastsOf = (root: Element) =>
  all(root, '.flg-toast').map((item) => ({
    title: item.querySelector('.flg-toast-title')?.textContent,
    description: item.querySelector('.flg-toast-description')?.textContent,
  }));

/**
 * The saves that fail (Review Focus 2), from the data at first. The failure of a move that a later
 * move of the same card replaced changes nothing: no card goes back, no toast. The failure of the
 * latest move puts the card back where it was, by its neighbours, with its data, says so in a
 * toast, and the focus follows the card back. When two moves of a card both fail, it goes back to
 * where the server still has it, before both.
 */
export const PipelineCrmSaves: Story = {
  tags: ['no-visual'],
  parameters: A_PAGE,
  beforeEach: [onPlatform('other'), mathRandom, dismissToasts],
  render: () => sales,
  play: async ({ canvasElement }) => {
    const real = await realUserEventFor('PipelineCrmSaves: the move keys of a real keyboard');
    if (!real) return;
    const page = within(canvasElement);
    const root = rootOf(canvasElement);
    const failing = page.getByRole('switch', { name: 'Lưu đôi khi thất bại' });
    await real.click(failing);
    await waitFor(() => expect(failing).toBeChecked(), WAIT);

    // The first save fails, but the second move of the card replaced it before it came back.
    const c1 = 'Gói CRM 50 người dùng';
    random!.mockReturnValueOnce(0);
    titleOf(card(root, c1)).focus();
    await real.keyboard(moveKeys('ArrowRight'));
    await focusedAt(root, c1, 'Đàm phán', 0);
    await real.keyboard(moveKeys('ArrowRight'));
    await focusedAt(root, c1, 'Chốt thắng', 0);
    await delay(SAVE_DELAY_MS * 2 + 400);
    await expect(whereIs(root, c1)).toEqual({ column: 'Chốt thắng', index: 0 });
    await expect(toastsOf(canvasElement).map((one) => one.title)).not.toContain('Không lưu được');

    // The save of the latest move fails: the card goes back, and the focus with it.
    const c2 = 'Bảo trì hệ thống 2027';
    random!.mockReturnValueOnce(0);
    titleOf(card(root, c2)).focus();
    await real.keyboard(moveKeys('ArrowRight'));
    await focusedAt(root, c2, 'Đàm phán', 0);
    await waitFor(
      () =>
        expect(toastsOf(canvasElement)).toContainEqual({
          title: 'Không lưu được',
          description: 'Bảo trì hệ thống 2027 đã về Tiếp cận.',
        }),
      { timeout: SAVE_DELAY_MS + WAIT.timeout },
    );
    await focusedAt(root, c2, 'Tiếp cận', 0);
    // It is back with its data too: it never reached "Đàm phán", so "Tiềm năng" takes it.
    await real.keyboard(moveKeys('ArrowLeft'));
    await focusedAt(root, c2, 'Tiềm năng', 0);

    // Two quick moves of one card whose saves both fail, as they do while the server is down: the
    // card goes back to where the server still has it, before both moves, with the data it has
    // there. "Phần mềm kế toán" goes to "Tiếp cận" first, and that move is saved.
    const p1 = 'Phần mềm kế toán';
    titleOf(card(root, p1)).focus();
    await real.keyboard(moveKeys('ArrowRight'));
    await focusedAt(root, p1, 'Tiếp cận', 0);
    random!.mockReturnValueOnce(0);
    random!.mockReturnValueOnce(0);
    await real.keyboard(moveKeys('ArrowRight'));
    await focusedAt(root, p1, 'Đàm phán', 0);
    await real.keyboard(moveKeys('ArrowRight'));
    await focusedAt(root, p1, 'Chốt thắng', 0);
    await waitFor(
      () =>
        expect(toastsOf(canvasElement)).toContainEqual({
          title: 'Không lưu được',
          description: 'Phần mềm kế toán đã về Tiếp cận.',
        }),
      { timeout: 2 * SAVE_DELAY_MS + WAIT.timeout },
    );
    await focusedAt(root, p1, 'Tiếp cận', 0);
    // Its activity has the move that was saved, and neither of the two the server refused.
    await real.click(titleOf(card(root, p1)));
    const drawer = await page.findByRole('dialog', { name: p1 }, WAIT);
    await expect(all(drawer, '.flg-timeline-title').map((title) => title.textContent)).toEqual([
      'Chuyển giai đoạn Tiềm năng → Tiếp cận',
      'Tạo deal',
    ]);
    await real.keyboard('{Escape}');
    await waitFor(() => expect(drawer).not.toHaveAttribute('open'), WAIT);
    await focusedAt(root, p1, 'Tiếp cận', 0);
    // The server never had it in "Đàm phán", so "Tiềm năng" takes it.
    await real.keyboard(moveKeys('ArrowLeft'));
    await focusedAt(root, p1, 'Tiềm năng', 0);
  },
};

/** Holds the answers of the pretend server, so that a play says when they come. */
const answers = holdTimeouts(SAVE_DELAY_MS);

/**
 * The answers of the saves come when the play says so. One that fails while the Drawer or the Dialog
 * is open takes the card back to its old column, where it is drawn again: when they close, the
 * focus goes to the card where it is now, or to the search field when the deal went into the
 * collapsed column. A reorder that is saved after a stage move that was not has the data of that
 * move too, so a later failure puts the deal back with it.
 */
export const PipelineCrmLateAnswers: Story = {
  tags: ['no-visual'],
  parameters: A_PAGE,
  beforeEach: [onPlatform('other'), mathRandom, dismissToasts, answers.beforeEach],
  render: () => sales,
  play: async ({ canvasElement }) => {
    const real = await realUserEventFor('PipelineCrmLateAnswers: the keys of a real keyboard');
    if (!real) return;
    const page = within(canvasElement);
    const root = rootOf(canvasElement);
    const failing = page.getByRole('switch', { name: 'Lưu đôi khi thất bại' });
    await real.click(failing);
    await waitFor(() => expect(failing).toBeChecked(), WAIT);
    const c2 = 'Bảo trì hệ thống 2027';
    /** Moves the deal to the next column, with a held save that will fail; gives its place there. */
    const moveOn = async (to: string) => {
      answers.arm();
      random!.mockReturnValueOnce(0);
      titleOf(card(root, c2)).focus();
      await real.keyboard(moveKeys('ArrowRight'));
      await waitFor(() => {
        expect(whereIs(root, c2).column).toBe(to);
        expect(titleOf(card(root, c2))).toHaveFocus();
      }, WAIT);
      return whereIs(root, c2).index;
    };
    /** The answers come: the deal is back in `column`. */
    const answered = async (name: string, index: number) => {
      answers.release();
      await waitFor(() => expect(whereIs(root, c2)).toEqual({ column: name, index }), WAIT);
    };

    // 1. While the Drawer is open.
    await moveOn('Đàm phán');
    await real.keyboard('{Enter}');
    const drawer = await page.findByRole('dialog', { name: c2 }, WAIT);
    await answered('Tiếp cận', 1);
    await escape(real, drawer);
    await focusedAt(root, c2, 'Tiếp cận', 1);

    // 2. While the Dialog asks for the reason, then "Huỷ".
    await moveOn('Đàm phán');
    let dialog = await askLost(real, canvasElement, c2);
    await answered('Tiếp cận', 1);
    await real.click(within(dialog).getByRole('button', { name: 'Huỷ' }));
    await waitFor(() => expect(dialog).not.toHaveAttribute('open'), WAIT);
    await focusedAt(root, c2, 'Tiếp cận', 1);

    // 3. Three saves, which fail, succeed and fail. The first two are a stage move and a reorder
    //    before its answer: the server has the deal in "Đàm phán" from the reorder alone.
    const at = (await moveOn('Đàm phán')) + 1;
    await real.keyboard(moveKeys('ArrowDown'));
    await focusedAt(root, c2, 'Đàm phán', at);
    await answered('Đàm phán', at);
    await moveOn('Chốt thắng');
    await answered('Đàm phán', at);
    // It has the activity of the move, and it has been in negotiation: no way to "Tiềm năng".
    titleOf(card(root, c2)).focus();
    await real.keyboard('{Enter}');
    const history = await page.findByRole('dialog', { name: c2 }, WAIT);
    await expect(all(history, '.flg-timeline-title').map((title) => title.textContent)).toEqual([
      'Chuyển giai đoạn Tiếp cận → Đàm phán',
      'Tạo deal',
    ]);
    await escape(real, history);
    await focusedAt(root, c2, 'Đàm phán', at);
    answers.arm();
    await real.keyboard(moveKeys('ArrowLeft'));
    await waitFor(() => expect(whereIs(root, c2).column).toBe('Tiếp cận'), WAIT);
    await real.keyboard(moveKeys('ArrowLeft'));
    await waitFor(
      () => expect(root).toHaveTextContent(`${c2} không sang Tiềm năng được: Deal đã qua đàm phán`),
      WAIT,
    );
    await expect(whereIs(root, c2).column).toBe('Tiếp cận');

    // 4. While the Dialog asks, then "Chốt thua": the deal goes into the collapsed column.
    const { index } = whereIs(root, c2);
    await answered('Tiếp cận', index);
    await moveOn('Đàm phán');
    dialog = await askLost(real, canvasElement, c2);
    await answered('Tiếp cận', index);
    await choose(
      real,
      within(dialog).getByRole('combobox', { name: 'Lý do' }),
      'Không đủ ngân sách',
    );
    await real.click(within(dialog).getByRole('button', { name: 'Chốt thua' }));
    await waitFor(() => expect(dialog).not.toHaveAttribute('open'), WAIT);
    await expect(within(root).getByRole('button', { name: 'Chốt thua, 6 thẻ' })).toBeVisible();
    await waitFor(
      () => expect(page.getByRole('searchbox', { name: 'Tìm deal' })).toHaveFocus(),
      WAIT,
    );
  },
};

/**
 * The hiring pipeline, a board that sorts itself (Review Focus 5): a candidate moved with the keys
 * lands among equal scores by name, with the focus; a column takes no move within; a drop takes the
 * whole column. Its cards are links, which no step of the play follows.
 */
export const PipelineHrmFlows: Story = {
  tags: ['no-visual'],
  parameters: A_PAGE,
  beforeEach: [onPlatform('other')],
  render: () => recruiting,
  play: async ({ canvasElement }) => {
    const real = await realUserEventFor('PipelineHrmFlows: the keys and pointer of a real user');
    if (!real) return;
    const page = within(canvasElement);
    const root = rootOf(canvasElement);
    const voice = voiceOf(root);
    const marks = marksOf(root);
    const clicks = clicksOf();
    try {
      // 1. One `h1`, which names the board; the board sorts itself, by score and then by name.
      const headings = canvasElement.querySelectorAll('h1');
      await expect(headings).toHaveLength(1);
      await expect(headings[0]).toHaveTextContent('Tuyển dụng: Chuyên viên kinh doanh');
      await expect(page.getByText('Phòng Kinh doanh · 11 ứng viên')).toBeVisible();
      await expect(page.getByRole('group', { name: 'Tuyển dụng: Chuyên viên kinh doanh' })).toBe(
        root,
      );
      await expect(root).toHaveAttribute('data-order', 'sorted');
      await expect(titlesIn(root, 'Phỏng vấn')).toEqual([
        'Bùi Thanh Tâm',
        'Đặng Minh Khoa',
        'Hoàng Yến Nhi',
      ]);
      await expect(emptyOf(root, 'Nhận việc')).toBe('Chưa có ứng viên');

      // 2. A candidate moved on goes where the score and the name put them, with the focus.
      const s1 = 'Lê Hoàng Anh';
      const interview = ['Bùi Thanh Tâm', 'Đặng Minh Khoa', s1, 'Hoàng Yến Nhi'];
      linkOf(card(root, s1))!.focus();
      await real.keyboard(moveKeys('ArrowRight'));
      await voice.says('Lê Hoàng Anh đã sang Phỏng vấn');
      await followed(root, s1, 'Phỏng vấn', 2, marks);
      await expect(titlesIn(root, 'Phỏng vấn')).toEqual(interview);
      await expect(card(root, s1)).toHaveTextContent('Mới vào bước này');

      // 3. No move within a column: the board says why.
      await real.keyboard(moveKeys('ArrowUp'));
      await voice.says('Bảng này tự sắp thẻ, nên thẻ chỉ dời được sang cột khác.');
      await expect(titlesIn(root, 'Phỏng vấn')).toEqual(interview);

      // 4. A drop takes the whole column, here the empty one.
      const o1 = 'Mai Anh Thư';
      await atSize(1440, 900, async () => {
        const hired = bodyOf(column(root, 'Nhận việc'));
        await dropAt(real, card(root, o1), hired, centreOf(hired));
        await landed(root);
        await waitFor(() => expect(titlesIn(root, 'Nhận việc')).toEqual([o1]), WAIT);
        await expect(emptyOf(root, 'Nhận việc')).toBeUndefined();
        await expect(emptyOf(root, 'Đề nghị')).toBe('Chưa có thẻ');
      });

      await expect(clicks.heard, 'no link is followed').toEqual([]);
    } finally {
      clicks.stop();
      voice.stop();
    }
  },
};
