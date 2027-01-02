import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { PAGE_RULES } from '../../.storybook/app-shell-demo';
import { onClock } from '../../.storybook/clock';
import { onPlatform } from '../../.storybook/platform';
import { realUserEventFor, settled } from '../../.storybook/real-input';
import { withViewport } from '../../.storybook/viewport';
import { CustomerRecord } from './record-page-example/CustomerRecord';
import { EmployeeRecord } from './record-page-example/EmployeeRecord';

// The page "Examples/Record page": a CRM customer and an HRM employee, put together from the blocks
// of the record (Stat, DescriptionList with InlineEdit, Timeline, Rating, EmptyState). The code is in
// `record-page-example/`, and `RecordPageExample.mdx` shows that very code, so what a reader copies is
// what the stories run.
const meta = {
  title: 'Examples/Record page',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

// Both examples are pages: the stage is `page`, and axe is asked the rules about pages (one `h1`, the
// landmarks), as the whole application of "Examples/App shell" is.
const A_PAGE = { stage: 'page', a11y: { config: { rules: PAGE_RULES } } };

// The record is the content of the page that an application's own frame holds, in its `main`.
const customer = (
  <main>
    <CustomerRecord />
  </main>
);
const employee = (
  <main>
    <EmployeeRecord />
  </main>
);

// ---------------------------------------------------------------------------------------------------
// The looks. What is asserted here holds in every mode the harness shoots (no background, shadow or
// pseudo-element): the page has one `h1`, and the row of numbers has the columns the width gives it.

const columnsOf = (root: HTMLElement) =>
  getComputedStyle(root.querySelector('.record-stats')!).gridTemplateColumns.split(' ').length;

/**
 * One `h1`, and the row of numbers has the columns that the width gives it. The window of the test
 * has a size of its own, so the story sets the one it draws at (the Storybook UI has no way to, and
 * the shots are taken at the size of the tag).
 */
async function checkLook(root: HTMLElement, width: number, height: number, columns: number) {
  await expect(root.querySelectorAll('h1')).toHaveLength(1);
  await withViewport(async (viewport) => {
    await viewport.set(width, height);
    await expect(columnsOf(root)).toBe(columns);
  });
}

/** The customer on a wide screen: the numbers in a row of four, the facts and the rating beside each other. */
export const RecordPageCrm: Story = {
  tags: ['viewport-1280x720'],
  parameters: A_PAGE,
  beforeEach: [onClock(), onPlatform('other')],
  render: () => customer,
  play: ({ canvasElement }) => checkLook(canvasElement, 1280, 720, 4),
};

/** The employee on a wide screen: the career in a Timeline `gutter` beside the facts. */
export const RecordPageHrm: Story = {
  tags: ['viewport-1280x720'],
  parameters: A_PAGE,
  beforeEach: [onClock(), onPlatform('other')],
  render: () => employee,
  play: ({ canvasElement }) => checkLook(canvasElement, 1280, 720, 4),
};

/** The customer on a phone, on the tab "Hoạt động": the numbers in one column, the Timeline under them. */
export const RecordPagePhone: Story = {
  tags: ['viewport-390x844'],
  parameters: A_PAGE,
  beforeEach: [onClock(), onPlatform('other')],
  render: () => (
    <main>
      <CustomerRecord defaultTab="activity" />
    </main>
  ),
  play: ({ canvasElement }) => checkLook(canvasElement, 390, 844, 1),
};

// ---------------------------------------------------------------------------------------------------
// Behaviour, in the real engines. Nothing here is a look: a screenshot cannot say it.

/** The story cannot leave the page: a press on a link only has to reach the link. */
function guardLinks(root: HTMLElement) {
  root.addEventListener('click', (event) => {
    if ((event.target as Element).closest('a[href]')) event.preventDefault();
  });
}

const WAIT = { timeout: 5000 };

/** The headings that are on show, with their levels. */
const headingsOf = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('h1, h2, h3, h4, h5, h6'))
    .filter((heading) => heading.checkVisibility())
    .map((heading) => Number(heading.tagName[1]));

/** One `h1`, and no level is skipped on the way down. */
async function checkHeadings(root: HTMLElement) {
  const levels = headingsOf(root);
  await expect(levels.filter((level) => level === 1)).toHaveLength(1);
  await expect(levels[0]).toBe(1);
  levels.forEach((level, at) => {
    if (at > 0 && level > levels[at - 1]! + 1) {
      throw new Error(`Heading levels jump from ${levels[at - 1]} to ${level}.`);
    }
  });
}

const rowOf = (root: HTMLElement, label: string) => {
  const item = Array.from(root.querySelectorAll<HTMLElement>('.flg-description-item')).find(
    (one) => one.querySelector('dt')!.textContent === label,
  );
  if (!item) throw new Error(`There is no row "${label}".`);
  return item;
};

/** The edit button of a row gets the focus, and Enter opens the editor. */
async function openEditor(item: HTMLElement) {
  item.querySelector<HTMLButtonElement>('.flg-inline-edit-button')!.focus();
  await userEvent.keyboard('{Enter}');
  return waitFor(() => {
    const field = item.querySelector<HTMLInputElement>('input, textarea');
    expect(field).not.toBeNull();
    return field!;
  }, WAIT);
}

/**
 * The customer: the tabs switch panels, the filter narrows the activity and "Thêm ghi chú" adds a
 * note to the day of the clock, an email edited in the row is kept and said ("Đã lưu"), and the page
 * of CSS covers nothing a press needs (the "…" of each activity is what is under its own centre).
 */
export const RecordPageCrmFlows: Story = {
  tags: ['no-visual'],
  parameters: A_PAGE,
  beforeEach: [onClock(), onPlatform('other')],
  render: () => customer,
  play: async ({ canvasElement }) => {
    guardLinks(canvasElement);
    const page = within(canvasElement);
    await checkHeadings(canvasElement);

    // The activity.
    await userEvent.click(page.getByRole('tab', { name: 'Hoạt động' }));
    const today = () => page.getByRole('list', { name: 'Hôm nay' });
    await waitFor(() => expect(today()).toBeVisible(), WAIT);
    await expect(within(today()).getAllByRole('listitem')).toHaveLength(2);
    const titles = () =>
      Array.from(canvasElement.querySelectorAll('.flg-timeline-title'), (one) => one.textContent);
    await expect(titles()).toHaveLength(6);

    const filter = page.getByRole('radiogroup', { name: 'Lọc hoạt động' });
    await userEvent.click(within(filter).getByText('Cuộc gọi'));
    await waitFor(() => expect(titles()).toEqual(['Cuộc gọi với Nguyễn Minh Anh']), WAIT);
    await userEvent.click(within(filter).getByText('Tất cả'));
    await waitFor(() => expect(titles()).toHaveLength(6), WAIT);

    // The activities that came back are still opening, each in the place of the one before it.
    await settled(canvasElement);
    // The "…" of every activity that is over is under its own centre: the CSS of the page covers none.
    const more = page.getAllByRole('button', { name: 'Thao tác khác' });
    await expect(more.length).toBeGreaterThan(0);
    for (const button of more) {
      // Off the window `elementFromPoint` finds nothing, so the button is brought into it first.
      button.scrollIntoView({ block: 'center' });
      const box = button.getBoundingClientRect();
      const at = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
      if (!button.contains(at)) {
        throw new Error(
          `The "…" is covered by ${(at as HTMLElement | null)?.outerHTML.slice(0, 200)}.`,
        );
      }
    }

    // A note goes to the top of "Hôm nay", which stays one group, and the box is emptied.
    const box = page.getByRole('textbox', { name: 'Ghi chú mới' });
    await userEvent.type(box, 'Gọi lại thứ Hai');
    await userEvent.click(page.getByRole('button', { name: 'Thêm ghi chú' }));
    await waitFor(() => expect(box).toHaveValue(''), WAIT);
    await expect(page.getAllByRole('list', { name: 'Hôm nay' })).toHaveLength(1);
    const first = within(today()).getAllByRole('listitem')[0]!;
    await expect(first).toHaveTextContent('Gọi lại thứ Hai');
    await expect(within(today()).getAllByRole('listitem')).toHaveLength(3);

    // "Xoá" from the keyboard: the focus goes to the next "…", then to the box of a new note when none
    // is left, and a filter that has nothing says so.
    await userEvent.click(within(filter).getByText('Ghi chú'));
    await waitFor(() => expect(titles()).toHaveLength(2), WAIT);
    const deleteFirst = async () => {
      canvasElement.querySelector<HTMLElement>('[aria-label="Thao tác khác"]')!.focus();
      await userEvent.keyboard('{Enter}');
      const remove = await page.findByRole('menuitem', { name: 'Xoá' }, WAIT);
      remove.focus();
      await userEvent.keyboard('{Enter}');
    };
    await deleteFirst();
    await waitFor(() => expect(titles()).toHaveLength(1), WAIT);
    await waitFor(() => expect(document.activeElement).toHaveAccessibleName('Thao tác khác'), WAIT);
    await deleteFirst();
    const none = await page.findByRole('heading', { name: 'Không có hoạt động nào', level: 2 });
    await expect(none).toBeVisible();
    await expect(titles()).toHaveLength(0);
    await waitFor(
      () => expect(document.activeElement).toBe(page.getByRole('textbox', { name: 'Ghi chú mới' })),
      WAIT,
    );
    await checkHeadings(canvasElement);

    // The documents.
    await userEvent.click(page.getByRole('tab', { name: 'Tài liệu' }));
    const empty = await page.findByRole('heading', { name: 'Chưa có tài liệu', level: 2 });
    // The panel of a tab fades in from nothing.
    await waitFor(() => expect(empty).toBeVisible(), WAIT);
    await expect(page.getByRole('button', { name: 'Tải lên tài liệu' })).toBeVisible();
    await checkHeadings(canvasElement);

    // The overview: an email edited in its row.
    await userEvent.click(page.getByRole('tab', { name: 'Tổng quan' }));
    const email = rowOf(canvasElement, 'Email');
    const field = await openEditor(email);
    await userEvent.clear(field);
    await userEvent.type(field, 'thuha@lumen.vn');
    await userEvent.keyboard('{Enter}');
    await waitFor(
      () =>
        expect(email.querySelector('.flg-inline-edit-value')).toHaveTextContent('thuha@lumen.vn'),
      WAIT,
    );
    await waitFor(
      () => expect(email.querySelector('[aria-live]')).toHaveTextContent('Đã lưu'),
      WAIT,
    );
    await checkHeadings(canvasElement);
  },
};

/**
 * Every activity that is over is deleted from the keyboard until only the meeting to come is left:
 * the focus goes to the "…" at the same place each time, then to the box of a new note, never to
 * the page.
 */
export const RecordPageDeleteAll: Story = {
  tags: ['no-visual'],
  parameters: A_PAGE,
  beforeEach: [onClock(), onPlatform('other')],
  render: () => (
    <main>
      <CustomerRecord defaultTab="activity" />
    </main>
  ),
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    // Without those of an activity that still fades: the next one is deleted before it is gone.
    const menus = () =>
      Array.from(
        canvasElement.querySelectorAll<HTMLElement>('[data-activity]:not([data-flg-leaving] *)'),
      );
    const deleteAt = async (at: number) => {
      menus()[at]!.focus();
      await userEvent.keyboard('{Enter}');
      const remove = await page.findByRole('menuitem', { name: 'Xoá' }, WAIT);
      remove.focus();
      await userEvent.keyboard('{Enter}');
    };
    await waitFor(() => expect(menus()).toHaveLength(5), WAIT);
    for (const [at, left] of [
      [2, 4],
      [3, 3],
      [0, 2],
      [0, 1],
    ] as const) {
      await deleteAt(at);
      await waitFor(() => expect(menus()).toHaveLength(left), WAIT);
      await waitFor(
        () => expect(document.activeElement).toBe(menus()[Math.min(at, left - 1)]),
        WAIT,
      );
    }
    await deleteAt(0);
    await waitFor(() => expect(menus()).toHaveLength(0), WAIT);
    await waitFor(
      () => expect(document.activeElement).toBe(page.getByRole('textbox', { name: 'Ghi chú mới' })),
      WAIT,
    );
    // And once nothing fades any more, it is the only one.
    await waitFor(
      () => expect(canvasElement.querySelectorAll('.flg-timeline-item')).toHaveLength(1),
      WAIT,
    );
  },
};

/**
 * The record fills the row of a parent that is a grid, or a column of flex: a container that asks
 * for no width is as wide as its content there, which is nothing.
 */
export const RecordPageInGrid: Story = {
  tags: ['no-visual'],
  parameters: A_PAGE,
  render: () => (
    <main style={{ display: 'grid', width: 900 }}>
      <CustomerRecord />
    </main>
  ),
  play: async ({ canvasElement }) => {
    const main = canvasElement.querySelector('main')!;
    const page = canvasElement.querySelector<HTMLElement>('.record-page')!;
    await expect(main.getBoundingClientRect().width).toBe(900);
    await expect(page.getBoundingClientRect().width).toBe(900);
  },
};

/**
 * The employee: the rating says the word of the star that is chosen, a department chosen in the Select
 * is saved, and the career has four activities, the first dated as the data says.
 */
export const RecordPageHrmFlows: Story = {
  tags: ['no-visual'],
  parameters: A_PAGE,
  beforeEach: [onClock(), onPlatform('other')],
  render: () => employee,
  play: async ({ canvasElement }) => {
    guardLinks(canvasElement);
    const page = within(canvasElement);
    await checkHeadings(canvasElement);

    const rating = page.getByRole('radiogroup', { name: 'Điểm của quản lý' });
    await userEvent.click(within(rating).getByRole('radio', { name: /^4 trên 5 sao/ }));
    await waitFor(() => expect(rating).toHaveTextContent('Tốt'), WAIT);

    const career = canvasElement.querySelector<HTMLElement>(
      '.flg-timeline[data-variant="gutter"]',
    )!;
    await expect(career.querySelectorAll('.flg-timeline-item')).toHaveLength(4);
    await expect(career.querySelector('.flg-timeline-when')).toHaveTextContent('03/03/2021');

    // A choice made in a Select needs a real pointer.
    const real = await realUserEventFor('RecordPageHrmFlows: the department chosen in a Select');
    if (!real) return;
    const department = rowOf(canvasElement, 'Phòng ban');
    await real.click(department.querySelector<HTMLElement>('.flg-inline-edit-button')!);
    const trigger = await waitFor(() => {
      const found = department.querySelector<HTMLElement>('[role="combobox"]');
      expect(found).toHaveFocus();
      return found!;
    }, WAIT);
    await real.click(trigger);
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'), WAIT);
    const listbox = department.querySelector<HTMLElement>('[role="listbox"]')!;
    await settled(listbox);
    const option = Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (one) => one.textContent === 'Kế toán',
    )!;
    await real.click(option);
    await waitFor(
      () => expect(department.querySelector('.flg-inline-edit-value')).toHaveTextContent('Kế toán'),
      WAIT,
    );
    await waitFor(
      () => expect(department.querySelector('[aria-live]')).toHaveTextContent('Đã lưu'),
      WAIT,
    );
  },
};
