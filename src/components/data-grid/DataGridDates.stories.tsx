import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, userEvent, waitFor } from 'storybook/test';
import { onClock, STORY_NOW } from '../../../.storybook/clock';
import { restoreEmulatedMedia } from '../../../.storybook/emulated-media';
import { realUserEvent, settled } from '../../../.storybook/real-input';
import { withViewport } from '../../../.storybook/viewport';
import { Avatar } from '../avatar/Avatar';
import { Badge } from '../badge/Badge';
import { dateRangePresets } from '../date-range-picker/presets';
import { DataGrid } from './DataGrid';
import type { DataGridColumn, DataGridFilter, DataGridProps } from './index';

// The date and time columns of the grid in the mockup G1 of phase 7: the range of days of a date column in the
// filter row, the time cells, and the editors of a time and a datetime column, on the attendance sheet of
// Lumen. The grids are in Vietnamese with their weeks from Monday; the clock is the story clock (clock.ts), 14
// November 2026, so the presets and the day marked as today are the same on every machine.

interface Shift {
  id: string;
  name: string;
  day: string;
  in: string;
  out: string;
  at: string;
  status: 'ontime' | 'late';
}

const SHIFTS: Shift[] = [
  {
    id: 'N-1',
    name: 'Nguyễn Minh Anh',
    day: '2026-11-14',
    in: '08:30',
    out: '17:35',
    at: '2026-11-14T01:31:00Z',
    status: 'ontime',
  },
  {
    id: 'N-2',
    name: 'Trần Quốc Bảo',
    day: '2026-11-14',
    in: '08:47',
    out: '18:02',
    at: '2026-11-14T01:48:00Z',
    status: 'late',
  },
  {
    id: 'N-3',
    name: 'Lê Thu Hà',
    day: '2026-11-13',
    in: '08:15',
    out: '17:30',
    at: '2026-11-13T10:31:00Z',
    status: 'ontime',
  },
  {
    id: 'N-4',
    name: 'Phạm Gia Huy',
    day: '2026-11-13',
    in: '09:05',
    out: '18:15',
    at: '2026-11-13T11:16:00Z',
    status: 'late',
  },
  {
    id: 'N-5',
    name: 'Võ Ngọc Lan',
    day: '2026-11-12',
    in: '08:22',
    out: '17:41',
    at: '2026-11-12T10:42:00Z',
    status: 'ontime',
  },
];

const ZONE = 'Asia/Ho_Chi_Minh';
const WRITE_AT = new Intl.DateTimeFormat('vi-VN', {
  timeZone: ZONE,
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});
/** The datetime as the application writes it, `dd/mm/yyyy hh:mm` (the locale writes the time before the day). */
const writeAt = (value: unknown): string => {
  const part = Object.fromEntries(
    WRITE_AT.formatToParts(new Date(String(value))).map(({ type, value: text }) => [type, text]),
  );
  return `${part.day}/${part.month}/${part.year} ${part.hour}:${part.minute}`;
};

/** The initials of the avatar before each name (G1 draws them). */
const INITIALS: Record<string, string> = {
  'Nguyễn Minh Anh': 'MA',
  'Trần Quốc Bảo': 'QB',
  'Lê Thu Hà': 'TH',
  'Phạm Gia Huy': 'GH',
  'Võ Ngọc Lan': 'NL',
};

const COLUMNS: DataGridColumn<Shift>[] = [
  {
    field: 'name',
    caption: 'Nhân viên',
    rowHeader: true,
    width: 180,
    cell: ({ text }) => (
      <span
        style={{ display: 'inline-flex', alignItems: 'center', gap: 8, verticalAlign: 'middle' }}
      >
        <Avatar size="sm" alt="" fallback={INITIALS[text]} />
        {text}
      </span>
    ),
  },
  { field: 'day', caption: 'Ngày', dataType: 'date', width: 150 },
  { field: 'in', caption: 'Giờ vào', dataType: 'time', width: 110 },
  { field: 'out', caption: 'Giờ ra', dataType: 'time', width: 110 },
  { field: 'at', caption: 'Cập nhật lúc', dataType: 'datetime', width: 180, format: writeAt },
  {
    field: 'status',
    caption: 'Trạng thái',
    width: 120,
    cell: ({ value, text }) => (
      <Badge variant={value === 'late' ? 'warning' : 'success'}>{text}</Badge>
    ),
    lookup: {
      items: [
        { value: 'ontime', text: 'Đúng giờ' },
        { value: 'late', text: 'Đi muộn' },
      ],
      valueField: 'value',
      displayField: 'text',
    },
  },
];

/**
 * G1 B edits only the times: the name, the day and the status stay as they are drawn (the status a badge), and
 * the entry and exit times and the datetime have their editors.
 */
const READ_ONLY_BESIDES_TIMES: DataGridColumn<Shift>[] = COLUMNS.map((column) =>
  ['name', 'day', 'status'].includes(String(column.field))
    ? { ...column, allowEditing: false }
    : column,
);

/** One column, the day, for the states of the range cell. */
// 156px (the grid is 158px, its edges take 2): the only column of a grid is its first and its last, whose cell has 8px of padding on both sides instead of
// 5px, so 150px would leave the text 6px less than the 150px column of the sheet has.
const DAY_COLUMN: DataGridColumn<Shift>[] = [
  { field: 'day', caption: 'Ngày', dataType: 'date', width: 156 },
];

/** The presets of the range of days, in Vietnamese; a constant, so the grid reads the same list every time. */
const DATE_PRESETS = dateRangePresets({
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  last7Days: '7 ngày qua',
  last30Days: '30 ngày qua',
  thisWeek: 'Tuần này',
  thisMonth: 'Tháng này',
  lastMonth: 'Tháng trước',
  thisQuarter: 'Quý này',
  thisYear: 'Năm nay',
});

const LABELS: DataGridProps<Shift>['labels'] = {
  between: 'Từ – đến',
  from: 'Từ',
  to: 'Đến',
  filterCell: (caption) => `Lọc ${caption}`,
  all: '(Tất cả)',
  actions: 'Thao tác',
  cancel: 'Huỷ',
  controls: {
    chooseDate: 'Chọn ngày',
    chooseTime: 'Chọn giờ',
    time: 'Giờ',
    chooseDateTime: 'Chọn ngày giờ',
    chooseDates: 'Chọn khoảng ngày',
    presets: 'Khoảng có sẵn',
    previousMonth: 'Tháng trước',
    nextMonth: 'Tháng sau',
    invalidDate: 'Ngày không hợp lệ',
    unavailableDate: 'Ngày này không chọn được',
    invalidTime: 'Giờ không hợp lệ',
    unavailableTime: 'Giờ này không chọn được',
  },
};

const meta = {
  title: 'Components/DataGrid/Dates',
  component: DataGrid,
  // Every story is on the story clock: today is 14 November 2026.
  beforeEach: onClock(),
  args: { data: SHIFTS, rowKey: 'id', columns: COLUMNS, 'aria-label': 'Chấm công' },
  parameters: {
    a11y: {
      config: {
        rules: [{ id: 'region', enabled: false }],
      },
    },
  },
} satisfies Meta<DataGridProps<Shift>>;

export default meta;
type Story = StoryObj<DataGridProps<Shift>>;

/** How long a story waits for what a press asked of the grid: see `RENDER_UPDATE` of DataGridFiltering. */
const RENDER_UPDATE = { timeout: 5000 };

/** The grid of the sheet, with the words and the zone of Lumen. */
function Grid(props: Partial<DataGridProps<Shift>>) {
  return (
    <DataGrid
      aria-label="Chấm công"
      data={SHIFTS}
      rowKey="id"
      columns={COLUMNS}
      paging={false}
      locale="vi-VN"
      timeZone={ZONE}
      weekStartsOn={1}
      labels={LABELS}
      filterRow={{ datePresets: DATE_PRESETS }}
      onSaving={() => {}}
      {...props}
    />
  );
}

/** The grid in a card of 956px with 12px of padding (G1), and room under it for the popup. */
function Sheet({ room, ...props }: Partial<DataGridProps<Shift>> & { room: number }) {
  return (
    <div style={{ minHeight: room, display: 'grid', alignContent: 'start' }}>
      <div
        className="flg-surface"
        style={{
          width: 956,
          boxSizing: 'border-box',
          padding: 12,
          borderRadius: 'var(--flg-radius-lg)',
        }}
      >
        <Grid {...props} />
      </div>
    </div>
  );
}

const RANGE: DataGridFilter = {
  columns: {
    day: { operator: 'between', value: ['2026-11-01', '2026-11-14'] },
    in: { operator: '>', value: '08:00' },
  },
};
const RANGE_ONLY = (value: readonly (string | null)[]): DataGridFilter => ({
  columns: { day: { operator: 'between', value } },
});

const near = (actual: number, expected: number, within = 1.5, what = 'distance') =>
  expect(Math.abs(actual - expected), `${what}: ${actual} against ${expected}`).toBeLessThanOrEqual(
    within,
  );

/**
 * Runs the play of a look story at the size the harness shoots it at. Under `pnpm test:stories` the frame
 * Vitest runs a story in is 414px wide, which would put the popup of the range in its phone layout, so the
 * window is set first and put back after (viewport.ts). Elsewhere the window already has its size.
 */
async function atSize(width: number, height: number, play: () => Promise<void>) {
  const ran = await withViewport(async (viewport) => {
    await viewport.set(width, height);
    await play();
    return true;
  });
  if (ran !== true) await play();
}

/**
 * A popup of a look story ends inside the stage, out of its padding: the harness shoots the stage alone, a
 * popup in the top layer adds nothing to the stage's height, and one that ran past it would be cut in the
 * baseline.
 */
async function endsInsideTheStage(canvasElement: HTMLElement, popup: HTMLElement) {
  const stage = canvasElement.querySelector<HTMLElement>('[data-testid="flg-stage"]')!;
  const room =
    stage.getBoundingClientRect().bottom - parseFloat(getComputedStyle(stage).paddingBottom);
  await expect(
    popup.getBoundingClientRect().bottom,
    'the popup ends inside the stage',
  ).toBeLessThanOrEqual(room);
}

const gridsIn = (canvasElement: HTMLElement) =>
  Array.from(canvasElement.querySelectorAll<HTMLElement>('.flg-data-grid'));
const rowsOf = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('tbody > tr.flg-data-grid-row'));
/** The filter cell of a column, by the name the grid gives it. */
const cellOf = (root: HTMLElement, name: string) =>
  root.querySelector<HTMLInputElement>(
    `input[aria-label="${name}"], input[aria-label^="${name}, "]`,
  )!;
const rangeFieldOf = (root: HTMLElement) =>
  root.querySelector<HTMLInputElement>('input.flg-data-grid-range-text')!;
const rangePopupOf = (root: HTMLElement) =>
  root.querySelector<HTMLElement>('.flg-data-grid-range-popup')!;
const isShown = (popup: HTMLElement) => popup.matches(':popover-open');
const fromOf = (popup: HTMLElement) =>
  popup.querySelector<HTMLInputElement>('input[data-end="start"]')!;
const toOf = (popup: HTMLElement) =>
  popup.querySelector<HTMLInputElement>('input[data-end="end"]')!;
const dayOf = (popup: HTMLElement, iso: string) =>
  popup.querySelector<HTMLElement>(`button[data-date="${iso}"]`)!;
const tabStopOf = (popup: HTMLElement) =>
  popup.querySelector<HTMLElement>('button[data-date][tabindex="0"]')!;
const monthButton = (popup: HTMLElement, name: string) =>
  Array.from(popup.querySelectorAll<HTMLElement>('button')).find(
    (button) => button.getAttribute('aria-label') === name,
  )!;
const listOf = (popup: HTMLElement) => popup.querySelector<HTMLElement>('.flg-date-range-presets')!;
const timeOptionOf = (root: ParentNode, slot: string) =>
  root.querySelector<HTMLElement>(`[data-time="${slot}"]`)!;
const editedRow = (root: HTMLElement) => root.querySelector<HTMLElement>('tr[data-editing]');

/**
 * A colour (a token of the theme, a system colour) as it is inside an element, written as `getComputedStyle` writes
 * a colour.
 */
function colourOf(inside: Element, colour: string) {
  const probe = document.createElement('i');
  probe.style.color = colour;
  inside.append(probe);
  const computed = getComputedStyle(probe).color;
  probe.remove();
  return computed;
}

/**
 * The frame of the focus on the cell of an editor: 2px in the accent and the halo (phase 6 look E2), with the
 * outline that is the sign under `prefers-contrast: more`. Its popup is in the top layer, which Chromium and WebKit
 * do not count inside the cell for `:focus-within`, so the cell draws the frame while the focus is there as well.
 * Forced colours (a mode the visual harness shoots) drop the shadows: the outline in `Highlight` is the sign there.
 */
async function drawsFocusFrame(cell: HTMLElement, accent: string, what: string) {
  if (matchMedia('(forced-colors: active)').matches) {
    const highlight = colourOf(cell.closest('.flg-data-grid')!, 'Highlight');
    await waitFor(() => {
      const frame = getComputedStyle(cell);
      expect(frame.outlineStyle, `${what}: the outline`).toBe('solid');
      expect(frame.outlineColor, `${what}: the outline`).toBe(highlight);
    }, RENDER_UPDATE);
    return;
  }
  await waitFor(() => {
    const frame = getComputedStyle(cell);
    expect(frame.boxShadow, what).not.toBe('none');
    expect(frame.boxShadow, what).toContain(accent);
  }, RENDER_UPDATE);
  await expect(getComputedStyle(cell).outlineStyle, `${what}: the outline`).toBe('solid');
}

/**
 * The ring of the focus on a frame or a row: the shadow of `--flg-focus-ring`, with the outline in the colour of the
 * focus. `prefers-contrast: more` turns the shadow off and forced colours drop it (two modes the visual harness
 * shoots): there the outline, which has a colour, is the sign. Waited for, as the ring fades in.
 */
async function drawsRing(element: Element, what: string) {
  const outlineOnly =
    matchMedia('(prefers-contrast: more)').matches || matchMedia('(forced-colors: active)').matches;
  await waitFor(() => {
    const ring = getComputedStyle(element);
    expect(ring.outlineStyle, `${what}: the outline`).toBe('solid');
    if (outlineOnly) expect(ring.outlineColor, `${what}: the outline`).not.toBe('rgba(0, 0, 0, 0)');
    else expect(ring.boxShadow, `${what}: the ring`).not.toBe('none');
  }, RENDER_UPDATE);
}

/** Opens the range popup of the date column with a press on its field. */
async function openRange(
  user: NonNullable<Awaited<ReturnType<typeof realUserEvent>>> | typeof userEvent,
  root: HTMLElement,
) {
  await user.click(rangeFieldOf(root));
  const popup = rangePopupOf(root);
  await waitFor(() => expect(isShown(popup), 'the popup is open').toBe(true), RENDER_UPDATE);
  await settled(popup);
  return popup;
}

/**
 * G1 A: the date column filtered between two days and the entry time after 08:00, the popup of the range
 * open under the cell with the focus in From. G1 draws the popup with no ring on From; the spec opens it with
 * the focus there, so the shot has the ring of the From/To frame (the one known difference).
 */
export const GridDateTimeFilters: Story = {
  tags: ['viewport-1440x720'],
  render: () => <Sheet room={431} defaultFilter={RANGE} />,
  play: ({ canvasElement }) =>
    atSize(1440, 720, async () => {
      const user = (await realUserEvent()) ?? userEvent;
      const root = gridsIn(canvasElement)[0]!;
      await expect(rowsOf(root)).toHaveLength(5);

      // The cell says the range short; the text of a cell that opens something shows a pointer.
      const field = rangeFieldOf(root);
      await expect(field).toHaveValue('01/11 – 14/11');
      await expect(getComputedStyle(field).textOverflow).toBe('ellipsis');
      await expect(getComputedStyle(field).cursor).toBe('pointer');
      // The time cell writes from the end, in the 9px of padding of the small frame.
      const time = cellOf(root, 'Lọc Giờ vào');
      await expect(time).toHaveValue('08:00');
      await expect(getComputedStyle(time).textAlign).toBe('end');
      await expect(getComputedStyle(time.closest('.flg-input')!).paddingRight).toBe('9px');

      const popup = await openRange(user, root);
      await expect(popup).toHaveAttribute('data-layout', 'wide');
      const frame = field.closest('.flg-input')!.getBoundingClientRect();
      const box = popup.getBoundingClientRect();
      near(box.width, 703, 0.5, 'the popup is 703px wide');
      near(box.top - frame.bottom, 6, 0.5, 'the popup is 6px under the frame');
      near(box.left, frame.left, 0.5, 'the popup starts where the frame does');

      // The column of presets is 128px; the From and To frame 236px with 6px between its parts, its first input
      // 72px, and the calendar 10px under it; the two months 20px apart; the week starts on Monday.
      near(listOf(popup).getBoundingClientRect().width, 128, 0.5, 'the presets column is 128px');
      const ends = popup.querySelector<HTMLElement>('.flg-data-grid-range-ends')!;
      near(ends.getBoundingClientRect().width, 236, 0.5, 'the From and To frame is 236px');
      await expect(getComputedStyle(ends).columnGap).toBe('6px');
      near(fromOf(popup).getBoundingClientRect().width, 72, 0.5, 'From is 72px');
      const calendar = popup.querySelector('.flg-calendar')!.getBoundingClientRect();
      near(
        calendar.top - ends.getBoundingClientRect().bottom,
        10,
        0.5,
        'the calendar is 10px under',
      );
      const [first, second] = Array.from(popup.querySelectorAll('.flg-calendar-month'));
      near(
        second!.getBoundingClientRect().left - first!.getBoundingClientRect().right,
        20,
        0.5,
        'the months are 20px apart',
      );
      // The short name is the engine's ("Thứ 2" in Chromium and Firefox, "Th 2" in WebKit), the long one is the
      // same everywhere.
      await expect(
        popup.querySelector('.flg-calendar-weekday > .flg-visually-hidden'),
      ).toHaveTextContent('Thứ Hai');
      // The focus is in From, which draws the ring of its frame.
      await expect(fromOf(popup)).toHaveFocus();
      await drawsRing(ends, 'the From and To frame');
      await endsInsideTheStage(canvasElement, popup);
    }),
};

/**
 * G1 (d): the four states of the range cell, four grids of one column with two rows 12px apart: no range, a
 * range of this year, the same one with the keyboard focus on it, and a range across two years (the year is
 * written).
 */
const STATES: { label: string; filter: DataGridFilter; days: string[] }[] = [
  {
    label: 'Chưa lọc',
    filter: { columns: { day: { operator: 'between' } } },
    days: ['2026-11-14', '2026-11-13'],
  },
  {
    label: 'Đang lọc',
    filter: RANGE_ONLY(['2026-11-01', '2026-11-14']),
    days: ['2026-11-14', '2026-11-13'],
  },
  {
    label: 'Có focus',
    filter: RANGE_ONLY(['2026-11-01', '2026-11-14']),
    days: ['2026-11-14', '2026-11-13'],
  },
  {
    label: 'Hai năm',
    filter: RANGE_ONLY(['2025-12-01', '2026-01-14']),
    days: ['2025-12-20', '2026-01-10'],
  },
];

export const GridRangeCellStates: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <div style={{ display: 'grid', gap: 12, width: 158 }}>
      {STATES.map(({ label, filter, days }) => (
        <Grid
          key={label}
          aria-label={label}
          columns={DAY_COLUMN}
          data={days.map((day, i) => ({ ...SHIFTS[i]!, day }))}
          defaultFilter={filter}
        />
      ))}
    </div>
  ),
  play: ({ canvasElement }) =>
    atSize(1440, 720, async () => {
      const real = await realUserEvent();
      const roots = gridsIn(canvasElement);
      await expect(roots).toHaveLength(4);
      for (const root of roots) await expect(rowsOf(root)).toHaveLength(2);
      const [none, range, focused, twoYears] = roots.map(rangeFieldOf) as [
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement,
        HTMLInputElement,
      ];
      await expect(none).toHaveValue('');
      await expect(none).toHaveAttribute('placeholder', 'Từ – đến');
      await expect(range).toHaveValue('01/11 – 14/11');
      await expect(focused).toHaveValue('01/11 – 14/11');
      await expect(twoYears).toHaveValue('01/12/25 – 14/01/26');
      // The frame of the cell is as wide as in the 150px column of the sheet (140px, 5px of cell padding); the grid
      // does not scroll sideways. Whether a range fits the field whole depends on the font, so it is not asserted
      // (the ellipsis of the field is, in GridDateTimeFilters).
      for (const root of roots) {
        near(
          rangeFieldOf(root).closest('.flg-input')!.getBoundingClientRect().width,
          140,
          1,
          'the frame is 140px',
        );
        const frame = root.querySelector<HTMLElement>('.flg-data-grid-frame')!;
        await expect(frame.scrollWidth).toBeLessThanOrEqual(frame.clientWidth);
      }
      for (let i = 1; i < roots.length; i += 1) {
        near(
          roots[i]!.getBoundingClientRect().top - roots[i - 1]!.getBoundingClientRect().bottom,
          12,
          1.5,
          'the grids are 12px apart',
        );
      }
      // Without trusted keys (the visual harness) the field is focused as a key would: the ring shows.
      if (!real) {
        focused.focus({ focusVisible: true } as FocusOptions);
        return;
      }
      // Trusted keys: the focus ring is drawn for the keyboard only.
      const cell = focused.closest<HTMLElement>('td')!;
      cell.focus();
      await real.keyboard('{Enter}');
      await waitFor(() => expect(focused.matches(':focus-visible')).toBe(true), RENDER_UPDATE);
      // The frame draws its ring and the accent border as its transition runs, so they are waited for.
      const accent = colourOf(focused.closest('.flg-data-grid')!, 'var(--flg-accent-solid)');
      const frame = getComputedStyle(focused.closest('.flg-input')!);
      await waitFor(() => expect(frame.boxShadow, 'the ring').not.toBe('none'), RENDER_UPDATE);
      await waitFor(() => expect(frame.borderColor, 'the border').toBe(accent), RENDER_UPDATE);
    }),
};

/**
 * G1 B: a row being edited, the datetime of the row in a DateTimePicker with its popup open on the day of the
 * value and the focus moved on to the column of times, which has 08:30 under the keyboard (the value is 08:31,
 * and no row of the column is that). The cell of the editor has the frame of the focus.
 */
export const GridDateTimeEdit: Story = {
  tags: ['viewport-1440x720'],
  render: () => <Sheet room={440} editing={{ mode: 'row' }} columns={READ_ONLY_BESIDES_TIMES} />,
  play: ({ canvasElement }) =>
    atSize(1440, 720, async () => {
      const real = await realUserEvent();
      const user = real ?? userEvent;
      const root = gridsIn(canvasElement)[0]!;
      const edit = root.querySelector<HTMLButtonElement>(
        'button[aria-label="Edit Nguyễn Minh Anh"]',
      )!;
      await user.click(edit);
      await waitFor(
        () => expect(editedRow(root), 'the row is being edited').not.toBeNull(),
        RENDER_UPDATE,
      );
      const row = editedRow(root)!;
      near(row.getBoundingClientRect().height, 45, 0.5, 'the row being edited is 45px tall');
      const [timeIn, timeOut] = Array.from(
        row.querySelectorAll<HTMLInputElement>('.flg-data-grid-time > .flg-input > input'),
      );
      await expect(timeIn).toHaveValue('08:30');
      await expect(timeOut).toHaveValue('17:35');
      await expect(getComputedStyle(timeIn!).textAlign).toBe('end');
      await expect(getComputedStyle(timeOut!).textAlign).toBe('end');
      const editor = row.querySelector<HTMLInputElement>(
        '.flg-date-time-picker input[type="text"], .flg-date-time-picker input:not([type])',
      )!;
      await expect(editor).toHaveValue('14/11/2026 08:31');

      await user.click(row.querySelector<HTMLButtonElement>('button[aria-label="Chọn ngày giờ"]')!);
      const popup = root.querySelector<HTMLElement>('.flg-date-time-picker-popup')!;
      await waitFor(() => expect(isShown(popup), 'the popup is open').toBe(true), RENDER_UPDATE);
      await waitFor(() => expect(dayOf(popup, '2026-11-14')).toHaveFocus(), RENDER_UPDATE);
      // Tab goes from the grid of days to the column of times. Without trusted keys (the visual harness) the focus is
      // put there as the key puts it.
      const list = popup.querySelector<HTMLElement>('.flg-time-column > .flg-time-list')!;
      if (real) await real.tab();
      else list.focus({ focusVisible: true } as FocusOptions);
      await waitFor(() => expect(list).toHaveFocus(), RENDER_UPDATE);
      await settled(popup);
      await expect(dayOf(popup, '2026-11-14').closest('td')).toHaveAttribute('data-chosen');
      await expect(popup.querySelector('.flg-time-column-title')).toHaveTextContent('Giờ');
      await expect(list.querySelectorAll('[aria-selected="true"]')).toHaveLength(0);
      const keyboardRow = timeOptionOf(list, '08:30');
      await expect(keyboardRow).toHaveAttribute('data-highlighted');
      await drawsRing(keyboardRow, 'the keyboard row');
      await drawsFocusFrame(
        editor.closest('td')!,
        colourOf(root, 'var(--flg-accent-solid)'),
        'the cell of the DateTimePicker editor',
      );
      await endsInsideTheStage(canvasElement, popup);
    }),
};

/**
 * Not in the mockup: the between of a time column. The cell opens the popover of the grid with two time
 * fields, From and To, written from the end, the focus in From.
 */
export const GridTimeBetween: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <Sheet
      room={360}
      defaultFilter={{ columns: { in: { operator: 'between', value: ['08:00', '09:00'] } } }}
    />
  ),
  play: ({ canvasElement }) =>
    atSize(1440, 720, async () => {
      const user = (await realUserEvent()) ?? userEvent;
      const root = gridsIn(canvasElement)[0]!;
      await user.click(cellOf(root, 'Lọc Giờ vào'));
      const popover = root.querySelector<HTMLElement>('.flg-data-grid-filter-popover')!;
      await waitFor(
        () => expect(isShown(popover), 'the popover is open').toBe(true),
        RENDER_UPDATE,
      );
      await settled(popover);
      const pickers = Array.from(
        popover.querySelectorAll<HTMLElement>('.flg-time-picker.flg-data-grid-time'),
      );
      await expect(pickers).toHaveLength(2);
      await expect(popover.querySelectorAll('.flg-field-label')).toHaveLength(2);
      const [from, to] = pickers.map((picker) => picker.querySelector('input')!) as [
        HTMLInputElement,
        HTMLInputElement,
      ];
      await expect(from).toHaveAccessibleName('Từ');
      await expect(to).toHaveAccessibleName('Đến');
      await expect(from).toHaveValue('08:00');
      await expect(to).toHaveValue('09:00');
      for (const picker of pickers) {
        await expect(picker.querySelector('.flg-input')).toHaveAttribute('data-size', 'sm');
        await expect(getComputedStyle(picker.querySelector('input')!).textAlign).toBe('end');
      }
      await expect(from).toHaveFocus();
      await endsInsideTheStage(canvasElement, popover);
    }),
};

/**
 * The range of days by the keyboard: Enter, Ctrl+Enter and Alt+↓ open it, one Tab stop beside the operator in
 * widget mode, the ends are typed, Esc leaves from every part, and Tab past the edge closes.
 */
export const RangeFilterKeys: Story = {
  tags: ['no-visual'],
  render: () => <Sheet room={431} defaultFilter={RANGE_ONLY([null, null])} />,
  play: ({ canvasElement }) =>
    atSize(1280, 720, async () => {
      const real = await realUserEvent();
      if (!real) return;
      const root = gridsIn(canvasElement)[0]!;
      const field = rangeFieldOf(root);
      const popup = rangePopupOf(root);
      const opened = () => waitFor(() => expect(isShown(popup)).toBe(true), RENDER_UPDATE);
      const closed = async () => {
        await waitFor(() => expect(isShown(popup)).toBe(false), RENDER_UPDATE);
        await waitFor(() => expect(field).toHaveFocus(), RENDER_UPDATE);
      };

      // Three ways to open it, each with the focus in From, and Esc from From closes it.
      field.focus();
      for (const keys of ['{Enter}', '{Control>}{Enter}{/Control}', '{Alt>}{ArrowDown}{/Alt}']) {
        await real.keyboard(keys);
        await opened();
        await waitFor(() => expect(fromOf(popup)).toHaveFocus(), RENDER_UPDATE);
        await real.keyboard('{Escape}');
        await closed();
      }

      // In widget mode the operator and the field are one Tab stop: the calendar button is never a stop.
      const cell = field.closest<HTMLElement>('td')!;
      cell.focus();
      await real.keyboard('{Enter}');
      await waitFor(() => expect(field).toHaveFocus(), RENDER_UPDATE);
      const operator = cell.querySelector<HTMLElement>('.flg-data-grid-operator')!;
      await real.keyboard('{Tab}');
      await waitFor(() => expect(operator).toHaveFocus(), RENDER_UPDATE);
      await real.keyboard('{Tab}');
      await waitFor(() => expect(field).toHaveFocus(), RENDER_UPDATE);
      await real.keyboard('{Shift>}{Tab}{/Shift}');
      await waitFor(() => expect(operator).toHaveFocus(), RENDER_UPDATE);

      // The ends are typed. Tab from a typed From to To applies From (an open end) with the popup open and the
      // focus on To, where the user moved it; Enter in To applies both and closes.
      field.focus();
      await real.keyboard('{Enter}');
      await opened();
      await waitFor(() => expect(fromOf(popup)).toHaveFocus(), RENDER_UPDATE);
      await real.keyboard('13/11/2026');
      await real.keyboard('{Tab}');
      await waitFor(() => expect(field).toHaveValue('13/11 –'), RENDER_UPDATE);
      await waitFor(() => expect(rowsOf(root)).toHaveLength(4), RENDER_UPDATE);
      await expect(toOf(popup), 'Tab leaves the focus on To').toHaveFocus();
      await expect(isShown(popup)).toBe(true);
      await real.keyboard('14/11/2026{Enter}');
      await closed();
      await expect(field).toHaveValue('13/11 – 14/11');
      await waitFor(() => expect(rowsOf(root)).toHaveLength(4), RENDER_UPDATE);
      // The same with presses: emptied, To is left for From by a press, which applies an open end; a typed
      // From is left for To by a press, which applies it with the focus on To and the popup open.
      field.focus();
      await real.keyboard('{Enter}');
      await opened();
      await real.click(toOf(popup));
      await expect(toOf(popup)).toHaveFocus();
      toOf(popup).select();
      await real.keyboard('{Backspace}');
      await real.click(fromOf(popup));
      await waitFor(() => expect(field).toHaveValue('13/11 –'), RENDER_UPDATE);
      await expect(fromOf(popup), 'a press on From leaves the focus there').toHaveFocus();
      await expect(isShown(popup)).toBe(true);
      fromOf(popup).select();
      await real.keyboard('12/11/2026');
      await real.click(toOf(popup));
      await waitFor(() => expect(field).toHaveValue('12/11 –'), RENDER_UPDATE);
      await waitFor(() => expect(rowsOf(root)).toHaveLength(5), RENDER_UPDATE);
      await expect(toOf(popup), 'a press on To leaves the focus there').toHaveFocus();
      await expect(isShown(popup)).toBe(true);
      await real.keyboard('14/11/2026{Enter}');
      await closed();
      await expect(field).toHaveValue('12/11 – 14/11');

      // Esc from each part. A pressed start is dropped first, with the popup still open; the next Esc closes.
      const parts: [string, () => HTMLElement][] = [
        ['the presets', () => listOf(popup)],
        ['the previous month button', () => monthButton(popup, 'Tháng trước')],
        ['the day with the tab stop', () => tabStopOf(popup)],
        ['the next month button', () => monthButton(popup, 'Tháng sau')],
      ];
      for (const [name, part] of parts) {
        field.focus();
        await real.keyboard('{Enter}');
        await opened();
        tabStopOf(popup).focus();
        await real.keyboard('{Enter}');
        await waitFor(() => expect(toOf(popup), name).toHaveValue(''), RENDER_UPDATE);
        part().focus();
        await real.keyboard('{Escape}');
        await waitFor(() => expect(toOf(popup), name).toHaveValue('14/11/2026'), RENDER_UPDATE);
        await expect(isShown(popup), name).toBe(true);
        await real.keyboard('{Escape}');
        await closed();
      }
      for (const input of [fromOf, toOf]) {
        field.focus();
        await real.keyboard('{Enter}');
        await opened();
        input(popup).focus();
        await real.keyboard('{Escape}');
        await closed();
      }

      // Tab past the last stop closes the popup, and so does Shift+Tab before the first; the focus is on the
      // field, and nothing is applied.
      field.focus();
      await real.keyboard('{Enter}');
      await opened();
      monthButton(popup, 'Tháng sau').focus();
      await real.keyboard('{Tab}');
      await closed();
      field.focus();
      await real.keyboard('{Enter}');
      await opened();
      listOf(popup).focus();
      await real.keyboard('{Shift>}{Tab}{/Shift}');
      await closed();
      await expect(field).toHaveValue('12/11 – 14/11');
    }),
};

/**
 * The popup of the range at three widths of the window with the focus in From: the column of presets, a
 * row of chips from 768px down to 640px, and one month on a phone. A resize keeps the focus where it is.
 */
export const RangeFilterLayouts: Story = {
  tags: ['no-visual'],
  render: () => <Sheet room={431} defaultFilter={RANGE_ONLY([null, null])} />,
  play: async ({ canvasElement }) => {
    await withViewport(async (viewport) => {
      const real = (await realUserEvent()) ?? userEvent;
      const root = gridsIn(canvasElement)[0]!;
      await viewport.set(1280);
      const field = rangeFieldOf(root);
      field.focus();
      await real.keyboard('{Enter}');
      const popup = rangePopupOf(root);
      await waitFor(() => expect(fromOf(popup)).toHaveFocus(), RENDER_UPDATE);
      await expect(popup).toHaveAttribute('data-layout', 'wide');
      await expect(listOf(popup).querySelectorAll('[role="option"]')).toHaveLength(9);
      await expect(popup.querySelector('.flg-date-range-chips')).toBeNull();

      await viewport.set(700);
      await waitFor(() => expect(popup).toHaveAttribute('data-layout', 'medium'), RENDER_UPDATE);
      await expect(popup.querySelectorAll('.flg-date-range-chip')).toHaveLength(9);
      await expect(popup.querySelector('.flg-date-range-presets')).toBeNull();
      await expect(popup.querySelectorAll('.flg-calendar-month')).toHaveLength(2);
      await expect(fromOf(popup)).toHaveFocus();

      await viewport.set(390);
      await waitFor(() => expect(popup).toHaveAttribute('data-layout', 'phone'), RENDER_UPDATE);
      await expect(popup.querySelectorAll('.flg-calendar-grid')).toHaveLength(1);
      await expect(fromOf(popup)).toHaveFocus();

      await viewport.set(1280);
      await waitFor(() => expect(popup).toHaveAttribute('data-layout', 'wide'), RENDER_UPDATE);
      await expect(fromOf(popup)).toHaveFocus();
    });
  },
};

/**
 * The time cell by the keyboard: ↓ and ↑ open the list, Enter picks the row and applies it; Esc closes the
 * list, the next Esc clears the text, and the one after is the grid's. A time typed applies when a press leaves
 * it for another cell, with the focus where the press put it.
 */
export const TimeFilterKeys: Story = {
  tags: ['no-visual'],
  render: () => (
    <Sheet defaultFilter={{ columns: { in: { operator: '>', value: '08:00' } } }} room={360} />
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = gridsIn(canvasElement)[0]!;
    // The picker is made anew when Esc clears it, so the cell is looked up each time.
    const cell = () => cellOf(root, 'Lọc Giờ vào');
    const expanded = (open: boolean) =>
      waitFor(() => expect(cell()).toHaveAttribute('aria-expanded', String(open)), RENDER_UPDATE);
    await expect(rowsOf(root)).toHaveLength(5);
    cell().focus();
    // ↓ opens the list on the row of the value, ↓ again moves, Enter picks it and applies at once.
    await real.keyboard('{ArrowDown}');
    await expanded(true);
    await waitFor(
      () => expect(timeOptionOf(document, '08:00')).toHaveAttribute('data-highlighted'),
      RENDER_UPDATE,
    );
    await real.keyboard('{ArrowDown}{Enter}');
    await expanded(false);
    await waitFor(() => expect(cell()).toHaveValue('08:30'), RENDER_UPDATE);
    await waitFor(() => expect(rowsOf(root)).toHaveLength(2), RENDER_UPDATE);
    // ↑ opens it too.
    await real.keyboard('{ArrowUp}');
    await expanded(true);
    await waitFor(
      () => expect(timeOptionOf(document, '08:30')).toHaveAttribute('data-highlighted'),
      RENDER_UPDATE,
    );
    // Esc closes the list and keeps the text; the next clears the text and the condition; the one after leaves
    // the field for its cell.
    await real.keyboard('{Escape}');
    await expanded(false);
    await expect(cell()).toHaveValue('08:30');
    await expect(cell()).toHaveFocus();
    await real.keyboard('{Escape}');
    await waitFor(() => expect(cell()).toHaveValue(''), RENDER_UPDATE);
    await waitFor(() => expect(rowsOf(root)).toHaveLength(5), RENDER_UPDATE);
    await waitFor(() => expect(cell()).toHaveFocus(), RENDER_UPDATE);
    await real.keyboard('{Escape}');
    await waitFor(() => expect(cell().closest('td')).toHaveFocus(), RENDER_UPDATE);
    // A time typed applies when a press leaves it for another cell, and the focus stays where the press put it.
    const name = cellOf(root, 'Lọc Nhân viên');
    cell().focus();
    await real.keyboard('08:30');
    await real.click(name);
    await waitFor(() => expect(rowsOf(root)).toHaveLength(2), RENDER_UPDATE);
    await expect(cell()).toHaveValue('08:30');
    await expect(name, 'the focus stays on the field pressed').toHaveFocus();
  },
};

/**
 * Esc in the editors of a time and a datetime, in a row and in a cell: the popup of the picker closes first, and
 * only the next Esc cancels the edit. Tab goes from the grid of days to the column of times.
 */
export const TimeAndDateTimeEditKeys: Story = {
  tags: ['no-visual'],
  render: () => <Sheet room={400} editing={{ mode: 'row' }} />,
  play: ({ canvasElement }) =>
    atSize(1280, 720, async () => {
      const real = await realUserEvent();
      if (!real) return;
      const root = gridsIn(canvasElement)[0]!;
      const editing = () => root.querySelector<HTMLElement>('[data-editing]');

      // A row: the datetime's popup, then the time's list, each closes on its own Esc.
      root.querySelector<HTMLButtonElement>('button[aria-label="Edit Nguyễn Minh Anh"]')!.focus();
      await real.keyboard('{Enter}');
      await waitFor(() => expect(editedRow(root)).not.toBeNull(), RENDER_UPDATE);
      const row = editedRow(root)!;
      const button = row.querySelector<HTMLButtonElement>('button[aria-label="Chọn ngày giờ"]')!;
      await real.click(button);
      const popup = root.querySelector<HTMLElement>('.flg-date-time-picker-popup')!;
      await waitFor(() => expect(isShown(popup)).toBe(true), RENDER_UPDATE);
      await waitFor(() => expect(dayOf(popup, '2026-11-14')).toHaveFocus(), RENDER_UPDATE);
      await real.keyboard('{Tab}');
      const list = popup.querySelector<HTMLElement>('.flg-time-column > .flg-time-list')!;
      await waitFor(() => expect(list).toHaveFocus(), RENDER_UPDATE);
      await real.keyboard('{Escape}');
      await waitFor(() => expect(isShown(popup)).toBe(false), RENDER_UPDATE);
      await expect(editedRow(root), 'the first Esc closes the popup only').not.toBeNull();
      const timeIn = row.querySelector<HTMLInputElement>('.flg-data-grid-time input')!;
      timeIn.focus();
      await real.keyboard('{ArrowDown}');
      await waitFor(() => expect(timeIn).toHaveAttribute('aria-expanded', 'true'), RENDER_UPDATE);
      await real.keyboard('{Escape}');
      await waitFor(() => expect(timeIn).toHaveAttribute('aria-expanded', 'false'), RENDER_UPDATE);
      await expect(editedRow(root), 'the list closes first').not.toBeNull();
      await real.keyboard('{Escape}');
      await waitFor(() => expect(editedRow(root)).toBeNull(), RENDER_UPDATE);
      await expect(editing()).toBeNull();
    }),
};

/**
 * The same in `cell` mode: Enter starts the edit of a cell, the popup closes on the first Esc and the edit on
 * the next.
 */
export const TimeAndDateTimeCellEditKeys: Story = {
  tags: ['no-visual'],
  render: () => <Sheet room={400} editing={{ mode: 'cell' }} />,
  play: ({ canvasElement }) =>
    atSize(1280, 720, async () => {
      const real = await realUserEvent();
      if (!real) return;
      const root = gridsIn(canvasElement)[0]!;
      const cellEditing = () => root.querySelector<HTMLElement>('td[data-editing]');
      const atCell = rowsOf(root)[0]!.children[4] as HTMLElement;
      atCell.focus();
      await real.keyboard('{Enter}');
      await waitFor(() => expect(cellEditing()).toBe(atCell), RENDER_UPDATE);
      await real.click(
        atCell.querySelector<HTMLButtonElement>('button[aria-label="Chọn ngày giờ"]')!,
      );
      const popup = root.querySelector<HTMLElement>('.flg-date-time-picker-popup')!;
      await waitFor(() => expect(isShown(popup)).toBe(true), RENDER_UPDATE);
      await real.keyboard('{Tab}');
      const list = popup.querySelector<HTMLElement>('.flg-time-column > .flg-time-list')!;
      await waitFor(() => expect(list).toHaveFocus(), RENDER_UPDATE);
      await real.keyboard('{Escape}');
      await waitFor(() => expect(isShown(popup)).toBe(false), RENDER_UPDATE);
      await expect(cellEditing(), 'the first Esc closes the popup only').toBe(atCell);
      await real.keyboard('{Escape}');
      await waitFor(() => expect(cellEditing()).toBeNull(), RENDER_UPDATE);

      const timeCell = rowsOf(root)[0]!.children[2] as HTMLElement;
      timeCell.focus();
      await real.keyboard('{Enter}');
      await waitFor(() => expect(cellEditing()).toBe(timeCell), RENDER_UPDATE);
      const input = timeCell.querySelector<HTMLInputElement>('input')!;
      await waitFor(() => expect(input).toHaveFocus(), RENDER_UPDATE);
      await real.keyboard('{ArrowDown}');
      await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'true'), RENDER_UPDATE);
      await real.keyboard('{Escape}');
      await waitFor(() => expect(input).toHaveAttribute('aria-expanded', 'false'), RENDER_UPDATE);
      await expect(cellEditing(), 'the list closes first').toBe(timeCell);
      await real.keyboard('{Escape}');
      await waitFor(() => expect(cellEditing()).toBeNull(), RENDER_UPDATE);
    }),
};

/**
 * The focus rings of the new parts, drawn for the keyboard: the frame of the range cell, the From and To
 * frame of its popup, the frame of the time cell and the cell of the DateTimePicker of the editor. The popup
 * of the range, once closed, is not displayed.
 */
export const FocusRings: Story = {
  tags: ['no-visual'],
  render: () => <Sheet room={431} editing={{ mode: 'row' }} defaultFilter={RANGE} />,
  play: ({ canvasElement }) =>
    atSize(1280, 720, async () => {
      const real = await realUserEvent();
      if (!real) return;
      const root = gridsIn(canvasElement)[0]!;
      // A ring is a box-shadow that fades in with the frame's transition, so it is waited for.
      const ringShows = (element: Element, what: string) =>
        waitFor(
          () => expect(getComputedStyle(element).boxShadow, what).not.toBe('none'),
          RENDER_UPDATE,
        );
      const focusWithKeys = async (cell: HTMLElement, within: () => HTMLElement) => {
        cell.focus();
        await real.keyboard('{Enter}');
        await waitFor(() => expect(within()).toHaveFocus(), RENDER_UPDATE);
        await waitFor(() => expect(within().matches(':focus-visible')).toBe(true), RENDER_UPDATE);
      };

      const range = rangeFieldOf(root);
      const popup = rangePopupOf(root);
      await expect(getComputedStyle(popup).display, 'the closed popup').toBe('none');
      await focusWithKeys(range.closest('td')!, () => range);
      await ringShows(range.closest('.flg-input')!, 'the frame of the range cell');
      await real.keyboard('{Enter}');
      await waitFor(() => expect(isShown(popup)).toBe(true), RENDER_UPDATE);
      await waitFor(() => expect(fromOf(popup)).toHaveFocus(), RENDER_UPDATE);
      await ringShows(popup.querySelector('.flg-data-grid-range-ends')!, 'the From and To frame');
      await real.keyboard('{Escape}');
      await waitFor(() => expect(isShown(popup)).toBe(false), RENDER_UPDATE);
      await expect(getComputedStyle(popup).display, 'the popup, closed again').toBe('none');

      const time = cellOf(root, 'Lọc Giờ vào');
      await focusWithKeys(time.closest('td')!, () => time);
      await ringShows(time.closest('.flg-input')!, 'the frame of the time cell');

      root.querySelector<HTMLButtonElement>('button[aria-label="Edit Nguyễn Minh Anh"]')!.focus();
      await real.keyboard('{Enter}');
      await waitFor(() => expect(editedRow(root)).not.toBeNull(), RENDER_UPDATE);
      const editor = editedRow(root)!.querySelector<HTMLInputElement>(
        '.flg-date-time-picker input',
      )!;
      editor.focus();
      await real.keyboard('{ArrowLeft}');
      await waitFor(() => expect(editor.matches(':focus-visible')).toBe(true), RENDER_UPDATE);
      // An editor has no frame of its own: its cell draws the ring (the frame of 2px in the accent).
      await ringShows(editor.closest('td')!, 'the cell of the DateTimePicker editor');
      await expect(getComputedStyle(editor.closest('.flg-input')!).boxShadow).toBe('none');
    }),
};

/** The day is required, so a day emptied and left is refused. */
const REQUIRED_DAY: DataGridColumn<Shift>[] = COLUMNS.map((column) =>
  column.field === 'day' ? { ...column, validationRules: [{ type: 'required' as const }] } : column,
);

/**
 * The frame of the focus on the cell of the DatePicker editor of a date column while the focus is in its calendar
 * (the DateTimePicker's is in GridDateTimeEdit), and its outline in forced colours; a refused day keeps its frame
 * in danger there, with the outline of the focus.
 */
export const EditorPopupFrame: Story = {
  tags: ['no-visual'],
  render: () => <Sheet room={431} editing={{ mode: 'row' }} columns={REQUIRED_DAY} />,
  play: ({ canvasElement }) =>
    atSize(1280, 720, async () => {
      const real = await realUserEvent();
      if (!real) return;
      const root = gridsIn(canvasElement)[0]!;
      const accent = colourOf(root, 'var(--flg-accent-solid)');
      const danger = colourOf(root, 'var(--flg-danger)');
      await real.click(
        root.querySelector<HTMLButtonElement>('button[aria-label="Edit Nguyễn Minh Anh"]')!,
      );
      await waitFor(() => expect(editedRow(root)).not.toBeNull(), RENDER_UPDATE);
      const opener = editedRow(root)!.querySelector<HTMLButtonElement>(
        'button[aria-label="Chọn ngày"]',
      )!;
      const cell = opener.closest('td')!;
      const field = cell.querySelector<HTMLInputElement>('input')!;
      const popup = cell.querySelector<HTMLElement>('.flg-date-picker-popup')!;

      // The calendar opens with the focus on the day of the value.
      await real.click(opener);
      await waitFor(() => expect(isShown(popup)).toBe(true), RENDER_UPDATE);
      await waitFor(() => expect(dayOf(popup, '2026-11-14')).toHaveFocus(), RENDER_UPDATE);
      await drawsFocusFrame(cell, accent, 'the cell of the DatePicker editor');
      // Forced colours (emulated, in Chromium only): the frame is a shadow, which the mode drops, and the outline in
      // `Highlight` is the sign, with the focus in the calendar as well.
      const { cdp, server } = await import('vitest/browser');
      if (server.browser === 'chromium') {
        const session = cdp();
        await session.send('Emulation.setEmulatedMedia', {
          features: [{ name: 'forced-colors', value: 'active' }],
        });
        try {
          await waitFor(() => expect(matchMedia('(forced-colors: active)').matches).toBe(true));
          await drawsFocusFrame(cell, accent, 'the cell of the DatePicker editor, forced colours');
          await expect(dayOf(popup, '2026-11-14')).toHaveFocus();
        } finally {
          await restoreEmulatedMedia(session);
        }
      }
      await real.keyboard('{Escape}');
      await waitFor(() => expect(isShown(popup)).toBe(false), RENDER_UPDATE);
      await waitFor(() => expect(field).toHaveFocus(), RENDER_UPDATE);

      // Emptied and left (Tab passes the button of the calendar, then leaves the cell), the day is refused; with the
      // focus in its calendar again, the frame is the danger's.
      await real.fill(field, '');
      await real.tab();
      await expect(opener).toHaveFocus();
      await real.tab();
      await waitFor(
        () => expect(cell.contains(document.activeElement), 'the focus left the cell').toBe(false),
        RENDER_UPDATE,
      );
      await waitFor(
        () => expect(cell.hasAttribute('data-invalid'), 'the day is refused').toBe(true),
        RENDER_UPDATE,
      );
      await real.click(opener);
      await waitFor(() => expect(isShown(popup)).toBe(true), RENDER_UPDATE);
      await waitFor(
        () =>
          expect(popup.contains(document.activeElement), 'the focus is in the calendar').toBe(true),
        RENDER_UPDATE,
      );
      const frame = getComputedStyle(cell);
      await expect(frame.boxShadow, 'the frame in danger').toContain(danger);
      await expect(frame.boxShadow, 'no frame in the accent').not.toContain(accent);
      await expect(frame.outlineStyle, 'the outline of the focus').toBe('solid');
    }),
};

/**
 * Forced colours (emulated, in Chromium only): the check of the chosen preset stays, and the chosen chip of a
 * narrow window is the colour of a selection. The rules for these are the DateRangePicker's, which the popup of
 * the range carries by its classes.
 */
export const ForcedColors: Story = {
  tags: ['no-visual'],
  render: () => <Sheet room={431} defaultFilter={RANGE_ONLY(['2026-11-08', '2026-11-14'])} />,
  play: ({ canvasElement }) =>
    atSize(1280, 720, async () => {
      const { cdp, server } = await import('vitest/browser');
      const real = await realUserEvent();
      if (server.browser !== 'chromium' || !real) return;
      const session = cdp();
      await session.send('Emulation.setEmulatedMedia', {
        features: [{ name: 'forced-colors', value: 'active' }],
      });
      try {
        await waitFor(() => expect(matchMedia('(forced-colors: active)').matches).toBe(true));
        const root = gridsIn(canvasElement)[0]!;
        const popup = await openRange(real, root);
        // The range is the preset "7 ngày qua": its row has the check, which the mode does not hide.
        const chosen = popup.querySelector<HTMLElement>('[role="option"][aria-selected="true"]')!;
        await expect(chosen).toHaveTextContent('7 ngày qua');
        const check = chosen.querySelector<SVGElement>('.flg-menu-item-icon svg')!;
        await expect(check).not.toBeNull();
        await expect(getComputedStyle(check).display).not.toBe('none');
        await expect(getComputedStyle(check).visibility).toBe('visible');
        await real.keyboard('{Escape}');
        await waitFor(() => expect(isShown(popup)).toBe(false), RENDER_UPDATE);

        // On a narrow window the presets are chips; the chosen one is Highlight.
        const viewport = await withViewport(async (set) => {
          await set.set(700);
          await real.click(rangeFieldOf(root));
          await waitFor(() => expect(isShown(popup)).toBe(true), RENDER_UPDATE);
          await waitFor(() => expect(popup.querySelector('.flg-date-range-chip')).not.toBeNull());
          const pressed = popup.querySelector<HTMLElement>(
            '.flg-date-range-chip[aria-pressed="true"]',
          )!;
          await expect(pressed).toHaveTextContent('7 ngày qua');
          const probe = document.createElement('i');
          probe.style.backgroundColor = 'Highlight';
          canvasElement.append(probe);
          const highlight = getComputedStyle(probe).backgroundColor;
          probe.remove();
          await expect(getComputedStyle(pressed).backgroundColor).toBe(highlight);
          return true;
        });
        await expect(viewport !== undefined).toBe(true);
      } finally {
        await restoreEmulatedMedia(session);
      }
    }),
};

/** The story clock: it says 14 November 2026 and is the real `Date` in every other way. */
export const ClockHelper: Story = {
  tags: ['no-visual'],
  render: () => <div />,
  play: async () => {
    // The meta's clock is on: the real Date is the constructor of its prototype, which the proxy hands out as it is.
    const outer = globalThis.Date;
    const Real = Date.prototype.constructor as DateConstructor;
    const early = new Date(0);
    await expect(Real.now(), 'the real clock').not.toBe(STORY_NOW);
    globalThis.Date = Real;
    try {
      const undo = onClock()();
      await expect(Date.now()).toBe(STORY_NOW);
      await expect(new Date().getTime()).toBe(STORY_NOW);
      await expect(typeof Date()).toBe('string');
      await expect(new Date(2020, 0, 1).getFullYear()).toBe(2020);
      await expect(Date.UTC(2026, 10, 14, 12)).toBe(STORY_NOW);
      await expect(new Date(0) instanceof Date).toBe(true);
      await expect(early instanceof Date, 'a Date made before the clock was set').toBe(true);
      await expect(globalThis.Date).not.toBe(Real);
      // A subclass made while the clock is on is built as itself, at the fixed time when given nothing.
      class Shift extends Date {
        hour(): number {
          return this.getUTCHours();
        }
      }
      const shift = new Shift();
      await expect(shift instanceof Shift, 'new Sub() is a Sub').toBe(true);
      await expect(shift instanceof Date).toBe(true);
      await expect(shift.getTime(), 'new Sub() is at the fixed time').toBe(STORY_NOW);
      await expect(shift.hour()).toBe(12);
      await expect(new Shift(0).getTime()).toBe(0);
      await expect(Reflect.construct(Date, [0], Shift) instanceof Shift).toBe(true);
      undo();
      await expect(globalThis.Date, 'the cleanup puts the real Date back').toBe(Real);
      await expect(Date.now()).not.toBe(STORY_NOW);
    } finally {
      globalThis.Date = outer;
    }
  },
};
