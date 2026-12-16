import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { holdTimeouts } from '../../../.storybook/clock';
import { MoreIcon, TrashIcon } from '../../../.storybook/icons';
import { onPlatform } from '../../../.storybook/platform';
import { realUserEvent, realUserEventFor } from '../../../.storybook/real-input';
import { afterLayout, withViewport } from '../../../.storybook/viewport';
import { withoutHover } from '../../../.storybook/without-hover';
import {
  AlertCircleIcon,
  CalendarIcon,
  CheckIcon,
  ClockIcon,
  PlusIcon,
} from '../../internal/icons';
import { Avatar } from '../avatar/Avatar';
import { Badge } from '../badge/Badge';
import { Button } from '../button/Button';
import { IconButton } from '../icon-button/IconButton';
import { Rating } from '../rating/Rating';
import { Kanban, KanbanCard, KanbanColumn, MOVED_MS } from './Kanban';
import type { KanbanCardMove, KanbanCardProps, KanbanLabels, KanbanProps } from './Kanban';

/**
 * What the mockups draw with CSS of their own for the content of the app, not of the library: the
 * icon of a Badge and the stars of a Rating in a card (`.mk-board .flg-badge>svg`,
 * `.mk-c1-meta>.flg-rating`, `.flg-rating-stars`), and the bar of the phone frame of KM1
 * (`.mk-ph-bar`, `.mk-app-title`).
 */
const STORY_CSS = `
.flg-kanban-card .flg-badge > svg { flex: none; width: 11px; height: 11px; }
.flg-kanban-card .flg-rating { margin-right: 2px; }
.flg-kanban-card .flg-rating-stars { margin: 0 -3px; }
.story-kanban-bar {
  position: relative; z-index: 2; display: flex; align-items: center; height: 48px; padding: 0 16px;
}
.story-kanban-title {
  margin: 0; color: var(--flg-text);
  font: var(--flg-weight-semibold) var(--flg-text-md) / 1.3 var(--flg-font-sans);
}
`;

const meta = {
  title: 'Components/Kanban',
  component: Kanban,
  decorators: [
    (Story) => (
      <>
        <style>{STORY_CSS}</style>
        <Story />
      </>
    ),
  ],
  parameters: {
    // Every word of a story is in a landmark, as on a page: each column is a region with a name of
    // its own, the bar of the phone is a banner, and each board is in the `main` of its frame. A
    // board needs one: axe takes the name of the board (a group) for content of its own, which no
    // column holds.
    a11y: { config: { rules: [{ id: 'region', enabled: true }] } },
  },
} satisfies Meta<typeof Kanban>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The words of the mockups, in Vietnamese. */
const VI: Partial<KanbanLabels> = {
  cardCount: (_count, text) => `${text} thẻ`,
  limit: (text) => `giới hạn ${text}`,
  overLimit: (text) => `vượt giới hạn ${text}`,
  loading: 'đang tải',
  emptyColumn: 'Chưa có thẻ',
  collapseColumn: (column) => `Thu gọn cột ${column}`,
  collapsedColumn: (column, count) => `${column}, ${count}`,
  locked: 'Đã khoá',
  moveCard: (card) => `Dời ${card}`,
  keyHelp: (modifier, sorted) =>
    sorted
      ? `Nhấn ${modifier}+Shift với phím mũi tên trái hay phải để dời thẻ sang cột khác, hoặc Shift+F10 để mở menu dời.`
      : `Nhấn ${modifier}+Shift với phím mũi tên để dời thẻ, hoặc Shift+F10 để mở menu dời.`,
  moveTo: 'Chuyển sang',
  refused: 'không nhận',
  moveUp: 'Lên',
  moveDown: 'Xuống',
  moveToTop: 'Lên đầu',
  moveToBottom: 'Xuống cuối',
  cannotDrop: 'Không nhận thẻ này',
  cardMoved: (card, column, position, count) =>
    `${card} đã sang ${column}, vị trí ${position} trên ${count}`,
  cardMovedToColumn: (card, column) => `${card} đã sang ${column}`,
  cardMovedCollapsed: (card, column) => `${card} đã sang đầu cột ${column}, cột đang thu gọn`,
  cannotMove: (card, column, reason) => `${card} không sang ${column} được: ${reason}`,
  cardLocked: (card) => `${card} đã khoá, không dời được`,
  orderSorted: 'Bảng này tự sắp thẻ, nên thẻ chỉ dời được sang cột khác.',
};

const vi = { locale: 'vi-VN', labels: VI } satisfies Partial<KanbanProps>;

// ---------------------------------------------------------------------------------------------------
// The data of the mockups: the deals of Lumen CRM and the candidates of "Chuyên viên kinh doanh".

type Initials = 'TB' | 'LH' | 'PH' | 'VL' | 'ĐK' | 'BT' | 'HN';
const PEOPLE: Record<Initials, string> = {
  TB: 'Trần Quốc Bảo',
  LH: 'Lê Thu Hà',
  PH: 'Phạm Gia Huy',
  VL: 'Võ Ngọc Lan',
  ĐK: 'Đặng Minh Khoa',
  BT: 'Bùi Thanh Tâm',
  HN: 'Hoàng Yến Nhi',
};
const person = (who: Initials) => <Avatar size="sm" alt={PEOPLE[who]} fallback={who} />;

/** A date in the meta row: a plain `span` with an icon, which the library styles. */
const day = (text: string) => (
  <span>
    <CalendarIcon />
    {text}
  </span>
);
const signed = (text: string) => (
  <span>
    <CheckIcon />
    {text}
  </span>
);
/** The colours of an overdue or waiting mark are the app's (KC1 `.mk-danger`, `.mk-warn`). */
const OVERDUE = (
  <span style={{ color: 'var(--flg-danger)', fontWeight: 500 }}>
    <AlertCircleIcon />
    10/11 · Quá hạn 4 ngày
  </span>
);

interface Deal {
  value: string;
  title: string;
  company: string;
  amount: string;
  /** After the amount: a date, a signature or an overdue mark. */
  when?: ReactNode;
  owner: Initials;
  badge?: ReactNode;
  locked?: boolean;
}

/** The amount, then "·" and the date when there is one (KC1). */
const dealMeta = (amount: string, when: ReactNode) => (
  <>
    <strong>{amount}</strong>
    {when === undefined ? null : (
      <>
        <span>·</span>
        {when}
      </>
    )}
  </>
);

/** A deal of KC1: a link to its page. */
const dealCard = (deal: Deal, extra?: Partial<KanbanCardProps>) => (
  <KanbanCard
    key={deal.value}
    value={deal.value}
    title={deal.title}
    href={`#deal-${deal.value}`}
    description={deal.company}
    badge={deal.badge}
    meta={dealMeta(deal.amount, deal.when)}
    end={person(deal.owner)}
    locked={deal.locked}
    {...extra}
  />
);

const PROSPECT: Deal[] = [
  {
    value: 'p1',
    title: 'Phần mềm kế toán',
    company: 'Công ty CP Minh Long',
    amount: '85.000.000 ₫',
    when: day('30/11'),
    owner: 'PH',
  },
  {
    value: 'p2',
    title: 'Thiết bị văn phòng',
    company: 'Hoà Bình Group',
    amount: '240.000.000 ₫',
    when: day('15/12'),
    owner: 'VL',
  },
  {
    value: 'p3',
    title: 'Đào tạo nhân sự',
    company: 'Sao Việt Academy',
    amount: '60.000.000 ₫',
    owner: 'PH',
  },
  {
    value: 'p4',
    title: 'Camera an ninh',
    company: 'Khách sạn Biển Xanh',
    amount: '400.000.000 ₫',
    when: day('05/12'),
    owner: 'TB',
  },
];
const CONTACT: Deal[] = [
  {
    value: 'c1',
    title: 'Gói CRM 50 người dùng',
    company: 'Đại Dương Logistics',
    amount: '450.000.000 ₫',
    when: day('28/11'),
    owner: 'VL',
  },
  {
    value: 'c2',
    title: 'Bảo trì hệ thống 2027',
    company: 'Cảng Tân Thuận',
    amount: '180.000.000 ₫',
    when: OVERDUE,
    owner: 'TB',
  },
];
const NEGOTIATION: Deal[] = [
  {
    value: 'n1',
    title: 'Gia hạn hợp đồng 2027',
    company: 'Công ty TNHH An Phát',
    badge: <Badge variant="warning">Ưu tiên cao</Badge>,
    amount: '1.200.000.000 ₫',
    when: day('20/11'),
    owner: 'TB',
  },
  {
    value: 'n2',
    title: 'Nâng cấp máy chủ',
    company: 'Ngân hàng Phương Nam',
    amount: '2.300.000.000 ₫',
    when: day('30/11'),
    owner: 'LH',
  },
  {
    value: 'n3',
    title: 'Bản quyền Office 365',
    company: 'Trường Quốc tế Á Châu',
    amount: '320.000.000 ₫',
    when: day('25/11'),
    owner: 'PH',
  },
  {
    value: 'n4',
    title: 'Tủ điện công nghiệp',
    company: 'Nhà máy Đức Thành',
    amount: '760.000.000 ₫',
    when: day('02/12'),
    owner: 'VL',
  },
];
const WON: Deal[] = [
  {
    value: 'w1',
    title: 'Hệ thống chấm công',
    company: 'Siêu thị Mai Linh',
    amount: '150.000.000 ₫',
    when: signed('Đã ký 12/11'),
    owner: 'LH',
    locked: true,
  },
  {
    value: 'w2',
    title: 'Website thương mại',
    company: 'Thời trang Cỏ May',
    amount: '95.000.000 ₫',
    when: signed('Đã ký 09/11'),
    owner: 'PH',
  },
];
const LOST = [
  'Phần mềm bán hàng',
  'Máy in văn phòng',
  'Gói bảo hành 2026',
  'Màn hình LED',
  'Tổng đài IP',
];
/** The five lost deals: a collapsed column only counts them. `prefix` keeps the values apart. */
const lostCards = (prefix: string) =>
  LOST.map((title, at) => (
    <KanbanCard
      key={at}
      value={`${prefix}${at + 1}`}
      title={title}
      href={`#deal-${prefix}${at + 1}`}
    />
  ));

/** The app's buttons at the head of a column of deals, before the collapse button. */
const dealActions = (column: string) => (
  <>
    <IconButton variant="ghost" size="sm" aria-label="Thêm deal">
      <PlusIcon />
    </IconButton>
    <IconButton variant="ghost" size="sm" aria-label={`Thao tác cột ${column}`}>
      <MoreIcon />
    </IconButton>
  </>
);
const ADD_DEAL = (
  <Button variant="ghost" size="sm">
    <PlusIcon />
    Thêm deal
  </Button>
);

/** The board of KB1 (a) and KM1 (a): "Chốt thua" starts collapsed. */
const PIPELINE = [
  <KanbanColumn
    key="prospect"
    value="prospect"
    title="Tiềm năng"
    summary="785 tr ₫"
    actions={dealActions('Tiềm năng')}
    footer={ADD_DEAL}
    collapsible
  >
    {PROSPECT.map((deal) => dealCard(deal))}
  </KanbanColumn>,
  <KanbanColumn
    key="contact"
    value="contact"
    title="Tiếp cận"
    summary="630 tr ₫"
    actions={dealActions('Tiếp cận')}
    footer={ADD_DEAL}
    collapsible
  >
    {CONTACT.map((deal) => dealCard(deal))}
  </KanbanColumn>,
  <KanbanColumn
    key="negotiation"
    value="negotiation"
    title="Đàm phán"
    tone="accent"
    limit={3}
    summary="4,58 tỷ ₫"
    actions={dealActions('Đàm phán')}
    footer={ADD_DEAL}
    collapsible
  >
    {NEGOTIATION.map((deal) => dealCard(deal))}
  </KanbanColumn>,
  <KanbanColumn
    key="won"
    value="won"
    title="Chốt thắng"
    tone="success"
    summary="245 tr ₫"
    actions={dealActions('Chốt thắng')}
    footer={ADD_DEAL}
    collapsible
  >
    {WON.map((deal) => dealCard(deal))}
  </KanbanColumn>,
  <KanbanColumn
    key="lost"
    value="lost"
    title="Chốt thua"
    tone="danger"
    actions={dealActions('Chốt thua')}
    footer={ADD_DEAL}
    collapsible
    defaultCollapsed
  >
    {lostCards('l')}
  </KanbanColumn>,
];

/** The candidates of the column "Phỏng vấn" (KC1 (f)). */
const INTERVIEW = [
  <KanbanCard
    key="h1"
    value="h1"
    title="Đặng Minh Khoa"
    href="#candidate-h1"
    description="TopCV · 2 năm kinh nghiệm"
    meta={
      <>
        <Rating
          size="sm"
          readOnly
          value={4}
          labels={{ readOnly: (value, max) => `Đánh giá ${value} trên ${max}` }}
        />
        <span>
          <ClockIcon />3 ngày ở bước này
        </span>
      </>
    }
    end={person('ĐK')}
  />,
  <KanbanCard
    key="h2"
    value="h2"
    title="Bùi Thanh Tâm"
    href="#candidate-h2"
    description="LinkedIn"
    meta={
      <Badge variant="accent">
        <ClockIcon />
        Phỏng vấn 16/11 09:00
      </Badge>
    }
    end={person('BT')}
  />,
  <KanbanCard
    key="h3"
    value="h3"
    title="Hoàng Yến Nhi"
    href="#candidate-h3"
    description="Giới thiệu nội bộ"
    meta={
      <span style={{ color: 'var(--flg-warning)', fontWeight: 500 }}>
        <AlertCircleIcon />8 ngày ở bước này
      </span>
    }
    end={person('HN')}
  />,
];

/** The app's buttons at the head of a column of candidates. */
const candidateActions = (column: string) => (
  <>
    <IconButton variant="ghost" size="sm" aria-label="Thêm ứng viên">
      <PlusIcon />
    </IconButton>
    <IconButton variant="ghost" size="sm" aria-label={`Thao tác cột ${column}`}>
      <MoreIcon />
    </IconButton>
  </>
);
const ADD_CANDIDATE = (
  <Button variant="ghost" size="sm">
    <PlusIcon />
    Thêm ứng viên
  </Button>
);

// ---------------------------------------------------------------------------------------------------
// The looks. What is asserted here holds in every mode the harness shoots (no background, outline,
// shadow, mask or pseudo-element), and no width that the font decides is pinned. Every board has a
// width of its own of 600px or more, unless narrow widths are the point: a board is a container,
// and under 600px it draws the narrow layout.

const WAIT = { timeout: 3000 };

const all = (root: Element, selector: string) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));
const css = (element: Element) => getComputedStyle(element);
const box = (element: Element) => element.getBoundingClientRect();
const size = (element: Element) => [box(element).width, box(element).height];

/** A length within half a pixel of what it should be: the engines round a box differently. */
async function near(actual: number, expected: number, what: string) {
  await expect(
    Math.abs(actual - expected),
    `${what} is ${actual}px, not ${expected}px`,
  ).toBeLessThanOrEqual(0.5);
}

const rootOf = (canvas: Element) => canvas.querySelector<HTMLElement>('.flg-kanban')!;
/** The open column with this name. */
function column(root: Element, name: string): HTMLElement {
  const found = all(root, 'section.flg-kanban-column').find(
    (section) => section.querySelector('.flg-kanban-column-title')?.textContent === name,
  );
  if (!found) throw new Error(`There is no open column "${name}".`);
  return found;
}
const bodyOf = (section: Element) => section.querySelector<HTMLElement>('.flg-kanban-column-body')!;
/** The card with this title. */
function card(root: Element, title: string): HTMLElement {
  const found = all(root, '.flg-kanban-card').find(
    (item) => item.querySelector('.flg-kanban-card-title')?.textContent === title,
  );
  if (!found) throw new Error(`There is no card "${title}".`);
  return found;
}

/**
 * KB1 (a): the pipeline of deals, 1292 × 440px (four columns of 300px, the strip and four gaps of
 * 12px). "Tiềm năng" is scrolled to its end in the play, so its body fades at the top; "Đàm phán"
 * is over its limit (a warning Badge "4 / 3") and fades at the bottom; "Chốt thua" is collapsed.
 */
export const KanbanBoard: Story = {
  tags: ['viewport-1440x720', 'visual-after-play'],
  render: () => (
    <main style={{ width: 1292, height: 440 }}>
      <Kanban aria-label="Pipeline bán hàng" {...vi}>
        {PIPELINE}
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    const prospect = column(root, 'Tiềm năng');
    const prospectBody = bodyOf(prospect);
    prospectBody.scrollTop = prospectBody.scrollHeight;
    await waitFor(() => expect(prospectBody).toHaveAttribute('data-at-end'), WAIT);

    const open = all(root, 'section.flg-kanban-column:not(.flg-kanban-strip)');
    await expect(open).toHaveLength(4);
    for (const section of open) await near(box(section).width, 300, 'an open column');
    await near(box(root.querySelector('.flg-kanban-strip')!).width, 44, 'the strip');
    await expect(css(root.querySelector('.flg-kanban-scroller')!).columnGap).toBe('12px');

    await expect(css(prospect.querySelector('.flg-kanban-column-head')!).padding).toBe(
      '10px 8px 6px 14px',
    );
    await expect(size(prospect.querySelector('.flg-kanban-dot')!)).toEqual([8, 8]);
    const title = css(prospect.querySelector('.flg-kanban-column-title')!);
    await expect(title.fontSize).toBe('15.5px');
    await expect(title.fontWeight).toBe('600');
    await expect(css(prospect.querySelector('.flg-kanban-count')!).fontSize).toBe('12.5px');
    const summary = css(prospect.querySelector('.flg-kanban-column-summary')!);
    await expect(summary.fontSize).toBe('11.5px');
    await expect(summary.paddingLeft).toBe('14px');
    await expect(css(prospectBody).padding).toBe('4px 10px 8px');
    await expect(css(prospect.querySelector('.flg-kanban-cards')!).rowGap).toBe('8px');
    await expect(css(prospect.querySelector('.flg-kanban-column-footer')!).padding).toBe(
      '2px 8px 8px',
    );

    // Only the two columns of four cards are longer than the board lets them be.
    const negotiation = column(root, 'Đàm phán');
    await expect(prospectBody).toHaveAttribute('data-overflow');
    await expect(bodyOf(negotiation)).toHaveAttribute('data-overflow');
    await expect(bodyOf(negotiation)).toHaveAttribute('data-at-start');
    for (const name of ['Tiếp cận', 'Chốt thắng']) {
      await expect(bodyOf(column(root, name))).not.toHaveAttribute('data-overflow');
    }
    await expect(negotiation).toHaveAttribute('data-over-limit');
    await expect(
      negotiation.querySelector('.flg-kanban-count .flg-badge[data-variant="warning"]'),
    ).toHaveTextContent('4 / 3');
  },
};

/**
 * KB1 (b): two boards of columns of 246px, 10px apart. The first: an empty column, a loading one
 * and a collapsed one under the pointer; it has no height, so its columns are as tall as the
 * longest. The second is 168px tall, so the body of "Phỏng vấn" overflows and fades at the bottom
 * (in place of the mockup's crop); its collapse button has the keyboard focus.
 */
export const KanbanColumnStates: Story = {
  tags: ['visual-after-play'],
  render: () => (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 10, width: 600 }}>
      <div style={{ width: 600 }}>
        <Kanban aria-label="Chuyên viên kinh doanh" columnWidth={246} {...vi}>
          <KanbanColumn
            value="hired"
            title="Nhận việc"
            tone="success"
            empty="Chưa có ứng viên"
            actions={candidateActions('Nhận việc')}
            footer={ADD_CANDIDATE}
            collapsible
          />
          <KanbanColumn
            value="applied"
            title="Ứng tuyển"
            loading
            actions={candidateActions('Ứng tuyển')}
            footer={ADD_CANDIDATE}
            collapsible
          />
          <KanbanColumn value="lost" title="Chốt thua" tone="danger" collapsible defaultCollapsed>
            {lostCards('l')}
          </KanbanColumn>
        </Kanban>
      </div>
      <div style={{ width: 600, height: 168 }}>
        <Kanban aria-label="Chuyên viên kinh doanh: phỏng vấn" columnWidth={246} {...vi}>
          <KanbanColumn
            value="interview"
            title="Phỏng vấn"
            tone="accent"
            actions={candidateActions('Phỏng vấn')}
            collapsible
          >
            {INTERVIEW}
          </KanbanColumn>
        </Kanban>
      </div>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const collapse = canvasElement.querySelector<HTMLElement>(
      '[aria-label="Thu gọn cột Phỏng vấn"]',
    )!;
    collapse.focus({ focusVisible: true });
    await expect(collapse).toHaveFocus();
    const strip = canvasElement.querySelector<HTMLElement>('.flg-kanban-strip')!;
    strip.setAttribute('data-visual-hover', '');

    const empty = canvasElement.querySelector<HTMLElement>('.flg-kanban-empty')!;
    await expect(box(empty).height).toBeGreaterThanOrEqual(88);
    await expect(size(empty.querySelector('svg')!)).toEqual([18, 18]);
    await expect(all(canvasElement, 'li.flg-kanban-skeleton')).toHaveLength(3);
    const loading = column(canvasElement, 'Ứng tuyển');
    await expect(size(loading.querySelector('.flg-kanban-count .flg-skeleton')!)).toEqual([18, 12]);
    await near(box(strip).width, 44, 'the strip');
    await waitFor(
      () => expect(bodyOf(column(canvasElement, 'Phỏng vấn'))).toHaveAttribute('data-overflow'),
      WAIT,
    );
  },
};

/**
 * KB1 (c): the strip of a collapsed column at its real size (the mockup zooms it 1.4×), at rest and
 * with the keyboard focus, 28px apart. Both are strips of one board of 600 × 300px: the second
 * column has a margin of 16px, which with the gap of 12px makes the 28px. The two strips are the
 * same column drawn twice, so their regions share a name, which `landmark-unique` would refuse.
 */
export const KanbanStrip: Story = {
  tags: ['visual-after-play'],
  parameters: {
    a11y: {
      config: {
        rules: [
          { id: 'region', enabled: true },
          { id: 'landmark-unique', enabled: false },
        ],
      },
    },
  },
  render: () => (
    <main style={{ width: 600, height: 300 }}>
      <Kanban aria-label="Pipeline bán hàng" {...vi}>
        <KanbanColumn
          value="lost-rest"
          title="Chốt thua"
          tone="danger"
          collapsible
          defaultCollapsed
        >
          {lostCards('a')}
        </KanbanColumn>
        <KanbanColumn
          value="lost-focus"
          title="Chốt thua"
          tone="danger"
          collapsible
          defaultCollapsed
          style={{ marginLeft: 16 }}
        >
          {lostCards('b')}
        </KanbanColumn>
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const strips = all(canvasElement, '.flg-kanban-strip');
    await expect(strips).toHaveLength(2);
    const button = strips[1]!.querySelector<HTMLElement>('.flg-kanban-strip-button')!;
    button.focus({ focusVisible: true });
    await expect(button).toHaveFocus();
    for (const strip of strips) {
      await near(box(strip).width, 44, 'a strip');
      await near(box(strip).height, 300, 'a strip');
      const inner = strip.querySelector<HTMLElement>('.flg-kanban-strip-button')!;
      await expect(size(inner.querySelector('svg')!)).toEqual([16, 16]);
      await expect(size(inner.querySelector('.flg-kanban-dot')!)).toEqual([8, 8]);
      await expect(css(inner.querySelector('.flg-kanban-strip-name')!).writingMode).toBe(
        'vertical-rl',
      );
      await expect(inner).toHaveAttribute('aria-expanded', 'false');
      await expect(inner).toHaveAccessibleName('Chốt thua, 5 thẻ');
    }
    await near(box(strips[1]!).left - box(strips[0]!).right, 28, 'the space between the strips');
  },
};

/**
 * KM1 (a): the board on a phone of 360 × 640px, under the bar of the app, 572px tall. Under 600px
 * a column is 85% of the board (306px) and the row snaps one column to the middle, 27px from each
 * edge, so the columns beside it show 19px; "Đàm phán" is the one in the middle. The window of the
 * story test has a size of its own, so the play sets the phone's to measure (the harness shoots at
 * the size of the tag, where it only brings "Đàm phán" to the middle).
 */
export const KanbanPhone: Story = {
  tags: ['viewport-360x640'],
  parameters: { stage: 'page' },
  render: () => (
    <>
      <header className="story-kanban-bar">
        <p className="story-kanban-title">Pipeline bán hàng</p>
      </header>
      <main style={{ height: 572 }}>
        <Kanban aria-label="Pipeline bán hàng" {...vi}>
          {PIPELINE}
        </Kanban>
      </main>
    </>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    const scroller = root.querySelector<HTMLElement>('.flg-kanban-scroller')!;
    const negotiation = column(root, 'Đàm phán');
    const centre = async () => {
      negotiation.scrollIntoView({ inline: 'center', block: 'nearest' });
      await waitFor(() => {
        const middle = box(negotiation).left + box(negotiation).width / 2;
        const row = box(scroller).left + box(scroller).width / 2;
        expect(Math.abs(middle - row), '"Đàm phán" is in the middle of the row').toBeLessThan(1);
      }, WAIT);
    };
    const ran = await withViewport(async (viewport) => {
      await viewport.set(360, 640);
      await centre();
      await near(box(negotiation).width, 306, 'a column on a phone');
      const row = css(scroller);
      await expect(row.columnGap).toBe('8px');
      await expect(row.scrollSnapType).toContain('mandatory');
      await expect(row.paddingLeft).toBe('27px');
      await near(box(negotiation).left - box(root).left, 27, 'the column in the middle');
      return true;
    });
    // Outside the story tests the window is already the phone the harness shoots.
    if (ran !== true) await centre();
  },
};

/** The sizes of KC1, read on its first card ("Gia hạn hợp đồng 2027", with a Badge). */
async function checkCards(root: Element) {
  const first = card(root, 'Gia hạn hợp đồng 2027');
  await expect(css(first).padding).toBe('9px 12px 10px');
  const title = css(first.querySelector('.flg-kanban-card-title')!);
  await expect(title.fontSize).toBe('12.5px');
  await expect(title.lineHeight).toBe('18px');
  await expect(title.fontWeight).toBe('600');
  const sub = css(first.querySelector('.flg-kanban-card-sub')!);
  await expect(sub.marginTop).toBe('1px');
  await expect(sub.lineHeight).toBe('18px');
  const meta = first.querySelector<HTMLElement>('.flg-kanban-card-meta')!;
  await expect(css(meta).minHeight).toBe('24px');
  await expect(css(meta).marginTop).toBe('6px');
  await expect(css(meta).columnGap).toBe('6px');
  await expect(css(meta.querySelector(':scope > strong')!).fontWeight).toBe('500');
  await expect(size(meta.querySelector(':scope > span:not([class]) > svg')!)).toEqual([12, 12]);
  await expect(size(meta.querySelector('.flg-kanban-card-end .flg-avatar')!)).toEqual([24, 24]);
  await expect(css(first.querySelector('.flg-kanban-card-badge')!).flexShrink).toBe('0');
  // A card is a tint over the glass of its column: nothing in it blurs what is behind (spec §3.12).
  for (const item of all(root, '.flg-kanban-card')) {
    for (const element of [item, ...all(item, '*')]) {
      const style = css(element);
      for (const name of ['backdrop-filter', '-webkit-backdrop-filter']) {
        const value = style.getPropertyValue(name);
        if (value !== '') await expect(value, `${name} of a card`).toBe('none');
      }
    }
  }
}

/** The column of KC1 (a) to (d): "Đàm phán" with its total, no limit and no buttons. */
const negotiationColumn = (currentOne?: string) => (
  <KanbanColumn value="negotiation" title="Đàm phán" tone="accent" summary="4,58 tỷ ₫">
    {NEGOTIATION.map((deal) =>
      dealCard(deal, deal.value === currentOne ? { current: true } : undefined),
    )}
  </KanbanColumn>
);

/** KC1 (a): the four deals of "Đàm phán" at rest, in a column of 300px. */
export const KanbanCards: Story = {
  render: () => (
    <main style={{ width: 600 }}>
      <Kanban aria-label="Pipeline bán hàng" {...vi}>
        {negotiationColumn()}
      </Kanban>
    </main>
  ),
  play: ({ canvasElement }) => checkCards(canvasElement),
};

/**
 * KC1 (d): the same column, "Bản quyền Office 365" `current` (open in a Drawer beside the board):
 * an accent edge, the selected background and the selected colour of its title.
 */
export const KanbanCardCurrent: Story = {
  render: () => (
    <main style={{ width: 600 }}>
      <Kanban aria-label="Pipeline bán hàng" {...vi}>
        {negotiationColumn('n3')}
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    await checkCards(canvasElement);
    const current = card(canvasElement, 'Bản quyền Office 365');
    await expect(current).toHaveAttribute('data-current');
    await expect(current.querySelector('a.flg-kanban-card-title')).toHaveAttribute(
      'aria-current',
      'true',
    );
  },
};

/**
 * KC1 (e): a locked card, signed off ("Hệ thống chấm công", the lock where the handle of a board
 * that moves would be), and an overdue one ("Bảo trì hệ thống 2027"), in two columns of 300px.
 */
export const KanbanCardKinds: Story = {
  render: () => (
    <main style={{ width: 612 }}>
      <Kanban aria-label="Pipeline bán hàng" {...vi}>
        <KanbanColumn value="won" title="Chốt thắng" tone="success" summary="245 tr ₫">
          {WON.map((deal) => dealCard(deal))}
        </KanbanColumn>
        <KanbanColumn value="contact" title="Tiếp cận" summary="630 tr ₫">
          {CONTACT.map((deal) => dealCard(deal))}
        </KanbanColumn>
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const signedOff = card(canvasElement, 'Hệ thống chấm công');
    const lock = signedOff.querySelector<HTMLElement>('.flg-kanban-card-lock')!;
    await expect(size(lock)).toEqual([14, 14]);
    await expect(size(lock.querySelector('svg')!)).toEqual([14, 14]);
    await expect(css(lock).top).toBe('8px');
    await expect(css(lock).right).toBe('9px');
    const word = lock.querySelector<HTMLElement>('.flg-visually-hidden')!;
    await expect(word).toHaveTextContent('Đã khoá');
    await expect(signedOff.querySelector('a.flg-kanban-card-title')).toHaveAttribute(
      'aria-describedby',
      word.id,
    );
  },
};

/** KC1 (f): the three candidates of "Phỏng vấn": a Rating, an accent Badge, a waiting mark. */
export const KanbanCardsHrm: Story = {
  render: () => (
    <main style={{ width: 600 }}>
      <Kanban aria-label="Chuyên viên kinh doanh" {...vi}>
        <KanbanColumn value="interview" title="Phỏng vấn" tone="accent">
          {INTERVIEW}
        </KanbanColumn>
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const rating = canvasElement.querySelector('.flg-kanban-card-meta > .flg-rating')!;
    await expect(rating).toHaveAttribute('data-size', 'sm');
    await expect(
      canvasElement.querySelector('.flg-kanban-card-meta .flg-badge[data-variant="accent"] svg'),
    ).not.toBeNull();
    await expect(all(canvasElement, '.flg-kanban-card-end > .flg-avatar')).toHaveLength(3);
    // P8.2: the meta row is 24px tall at least, holds the Rating of a size that fits it, and the
    // Avatar at its end is 24px.
    const first = card(canvasElement, 'Đặng Minh Khoa');
    const meta = first.querySelector<HTMLElement>('.flg-kanban-card-meta')!;
    await expect(box(meta).height).toBeGreaterThanOrEqual(24);
    await expect(meta.contains(rating)).toBe(true);
    await expect(rating).toHaveAttribute('data-size', 'sm');
    await expect(size(meta.querySelector('.flg-kanban-card-end .flg-avatar')!)).toEqual([24, 24]);
  },
};

// ---------------------------------------------------------------------------------------------------
// Moving: the handle, the flag of a card that has just moved, and the menu (spec phase 9 §4.3).

type Lanes = Record<string, Deal[]>;

/** The lanes after the move: the card leaves its place and is inserted where `to` says. */
function applyMove(lanes: Lanes, move: KanbanCardMove): Lanes {
  const source = lanes[move.from.column] ?? [];
  const taken = source[move.from.index]!;
  const next: Lanes = {
    ...lanes,
    [move.from.column]: source.filter((_, at) => at !== move.from.index),
  };
  const target = [...(next[move.to.column] ?? [])];
  target.splice(move.to.index, 0, taken);
  next[move.to.column] = target;
  return next;
}

/** A board that holds its cards in state and applies every move at once, as an app does. */
function MovingBoard({
  start,
  columns,
  ...props
}: Omit<KanbanProps, 'children' | 'onCardMove'> & {
  start: Lanes;
  columns: (lanes: Lanes) => ReactNode;
}) {
  const [lanes, setLanes] = useState(start);
  return (
    <Kanban {...props} onCardMove={(move) => setLanes((now) => applyMove(now, move))}>
      {columns(lanes)}
    </Kanban>
  );
}

/** The handle of a card. */
const handleOf = (item: Element) =>
  item.querySelector<HTMLElement>(':scope > button.flg-kanban-handle')!;

/** Real input where there is some (the stories run), and synthetic input where not (the shots). */
async function input() {
  return (await realUserEvent()) ?? userEvent;
}

const dealColumn = (
  value: string,
  title: string,
  deals: Deal[],
  extra?: Partial<React.ComponentProps<typeof KanbanColumn>>,
) => (
  <KanbanColumn key={value} value={value} title={title} {...extra}>
    {deals.map((deal) => dealCard(deal))}
  </KanbanColumn>
);

/**
 * KC1 (b) (c) (d) on a board that moves: "Đàm phán" in a column of 300px, with the handle of "Gia
 * hạn hợp đồng 2027" under the pointer, the keyboard focus on the link of "Nâng cấp máy chủ"
 * (handle shown), "Bản quyền Office 365" `current` and "Tủ điện công nghiệp" at rest (no handle).
 */
export const KanbanCardStates: Story = {
  tags: ['visual-after-play'],
  render: () => (
    <main style={{ width: 600 }}>
      <Kanban aria-label="Pipeline bán hàng" onCardMove={() => {}} {...vi}>
        <KanbanColumn value="negotiation" title="Đàm phán" tone="accent" summary="4,58 tỷ ₫">
          {NEGOTIATION.map((deal) =>
            dealCard(deal, deal.value === 'n3' ? { current: true } : undefined),
          )}
        </KanbanColumn>
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    const hovered = card(root, 'Gia hạn hợp đồng 2027');
    hovered.setAttribute('data-visual-hover', '');
    const focused = card(root, 'Nâng cấp máy chủ');
    linkOf(focused)!.focus({ focusVisible: true });
    await expect(linkOf(focused)).toHaveFocus();

    const handle = handleOf(focused);
    await expect(size(handle)).toEqual([20, 24]);
    // Where the corner is: the card has a border of 1px, so the offsets are read from the style.
    await expect(css(handle).top).toBe('5px');
    await expect(css(handle).right).toBe('5px');
    await expect(css(handle).opacity).toBe('1');
    await expect(size(handle.querySelector('svg')!)).toEqual([8, 14]);
    await expect(css(handleOf(card(root, 'Tủ điện công nghiệp'))).opacity).toBe('0');
    await expect(css(focused.querySelector('.flg-kanban-card-title')!).paddingRight).toBe('16px');
  },
};

/** KC1 (g): a finger. The handle is always there, 28px, with an area of 40px round it. */
export const KanbanCardTouch: Story = {
  beforeEach: [withoutHover('flg-kanban')],
  render: () => (
    <main style={{ width: 600 }}>
      <Kanban aria-label="Pipeline bán hàng" onCardMove={() => {}} {...vi}>
        <KanbanColumn
          value="negotiation"
          title="Đàm phán"
          tone="accent"
          summary="4,58 tỷ ₫"
          count={4}
        >
          {dealCard(NEGOTIATION[0]!)}
        </KanbanColumn>
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const item = card(canvasElement, 'Gia hạn hợp đồng 2027');
    const handle = handleOf(item);
    await expect(size(handle)).toEqual([28, 28]);
    await expect(css(handle).top).toBe('4px');
    await expect(css(handle).right).toBe('4px');
    await expect(css(handle).opacity).toBe('1');
    await expect(css(item.querySelector('.flg-kanban-card-title')!).paddingRight).toBe('28px');
  },
};

/**
 * KD1 (e): right after `Ctrl+Shift+→` on "Gia hạn hợp đồng 2027": it is at the top of "Chốt
 * thắng", has the keyboard focus and the strip of a card that has just moved. The timer that takes
 * the flag off is held, so the strip is still there when the shot is taken.
 */
const hold = holdTimeouts(MOVED_MS);
export const KanbanMoved: Story = {
  tags: ['visual-after-play', 'reduced-motion'],
  beforeEach: [onPlatform('other'), hold.beforeEach],
  render: () => (
    <main style={{ width: 600 }}>
      <MovingBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        {...vi}
        start={{ negotiation: NEGOTIATION, won: WON }}
        columns={(lanes) => [
          dealColumn('negotiation', 'Đàm phán', lanes.negotiation!, {
            tone: 'accent',
            summary: '4,58 tỷ ₫',
          }),
          dealColumn('won', 'Chốt thắng', lanes.won!, { tone: 'success', summary: '245 tr ₫' }),
        ]}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    const link = linkOf(card(root, 'Gia hạn hợp đồng 2027'))!;
    link.focus({ focusVisible: true });
    await expect(link).toHaveFocus();
    hold.arm();
    const user = await input();
    await user.keyboard('{Control>}{Shift>}{ArrowRight}{/Shift}{/Control}');
    await waitFor(() => {
      const first = column(root, 'Chốt thắng').querySelector('.flg-kanban-cards > li')!;
      expect(first.querySelector('.flg-kanban-card-title')).toHaveTextContent(
        'Gia hạn hợp đồng 2027',
      );
      expect(first).toHaveAttribute('data-moved');
    }, WAIT);
    await expect(all(root, 'li[data-moved]')).toHaveLength(1);
    await expect(hold.held()).toEqual([MOVED_MS]);
    await waitFor(
      () => expect(document.activeElement).toBe(linkOf(card(root, 'Gia hạn hợp đồng 2027'))),
      WAIT,
    );
  },
};

/** The five columns of KB1; "Tiềm năng" does not take a card (the menu says so). */
const refuseProspect: NonNullable<KanbanProps['canMove']> = (_card, _from, to) => to !== 'prospect';

/** Opens the menu of "Gia hạn hợp đồng 2027" and puts the pointer on "Chốt thắng". */
async function openMenu(root: Element) {
  const item = card(root, 'Gia hạn hợp đồng 2027');
  const user = await input();
  await user.click(handleOf(item));
  const menu = await waitFor(() => {
    const found = document.querySelector<HTMLElement>('.flg-kanban-menu');
    expect(found).not.toBeNull();
    expect(handleOf(item)).toHaveAttribute('aria-expanded', 'true');
    return found!;
  }, WAIT);
  const choice = (name: string) =>
    within(menu).getByRole('menuitemradio', { name: new RegExp(name) });
  choice('Chốt thắng').setAttribute('data-visual-hover', '');
  return { menu, choice };
}

/**
 * KD1 (f): the menu of "Gia hạn hợp đồng 2027", opened from its handle on a board of five columns:
 * "Tiềm năng" is dimmed with "không nhận", "Đàm phán" has the check, "Chốt thắng" is under the
 * pointer.
 */
export const KanbanMoveMenu: Story = {
  tags: ['viewport-1440x720', 'visual-after-play'],
  render: () => (
    <main style={{ width: 1376, minHeight: 560 }}>
      <Kanban
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        onCardMove={() => {}}
        canMove={refuseProspect}
        {...vi}
      >
        {PIPELINE}
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    // Outside the story tests the window is already the 1440px the harness shoots.
    const ran = await withViewport(async (viewport) => {
      await viewport.set(1440, 720);
      const { menu, choice } = await openMenu(root);
      await expect(css(menu).minWidth).toBe('250px');
      await expect(box(menu).width).toBeGreaterThanOrEqual(250 - 0.5);
      const frame = canvasElement.querySelector('main')!;
      await expect(box(menu).bottom).toBeLessThanOrEqual(box(frame).bottom + 0.5);
      await expect(choice('Đàm phán').querySelector('.flg-menu-item-icon svg')).not.toBeNull();
      await expect(choice('Tiềm năng')).toHaveAttribute('aria-disabled', 'true');
      return true;
    });
    if (ran !== true) await openMenu(root);
  },
};

/** KM1 (c): the same menu on a phone, from the 28px handle, with "Đàm phán" in the middle. */
export const KanbanPhoneMenu: Story = {
  tags: ['viewport-360x640'],
  beforeEach: [withoutHover('flg-kanban')],
  parameters: { stage: 'page' },
  render: () => (
    <>
      <header className="story-kanban-bar">
        <p className="story-kanban-title">Pipeline bán hàng</p>
      </header>
      <main style={{ height: 572 }}>
        <Kanban
          aria-label="Pipeline bán hàng"
          onCardMove={() => {}}
          canMove={refuseProspect}
          {...vi}
        >
          {PIPELINE}
        </Kanban>
      </main>
    </>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    const scroller = root.querySelector<HTMLElement>('.flg-kanban-scroller')!;
    const negotiation = column(root, 'Đàm phán');
    const centre = async () => {
      negotiation.scrollIntoView({ inline: 'center', block: 'nearest' });
      await waitFor(() => {
        const middle = box(negotiation).left + box(negotiation).width / 2;
        const row = box(scroller).left + box(scroller).width / 2;
        expect(Math.abs(middle - row), '"Đàm phán" is in the middle of the row').toBeLessThan(1);
      }, WAIT);
    };
    const ran = await withViewport(async (viewport) => {
      await viewport.set(360, 640);
      await centre();
      return true;
    });
    if (ran !== true) await centre();
    const { menu } = await openMenu(root);
    await expect(box(menu).bottom).toBeLessThanOrEqual(640);
  },
};

/**
 * What the mockups do not draw: columns of 260px, a limit not reached ("2 / 3"), the five tones, a
 * long column name cut with "…", a card with content of its own, a card whose title is a button, a
 * plain card, an empty column with its own words, and a long card in a narrow column (spec Review
 * Focus 2): the description is cut, the Badge keeps its size and the meta row wraps, so nothing
 * runs out of the card. The board has no height, so its columns are as tall as the longest.
 */
export const KanbanOptions: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <main style={{ width: 1348 }}>
      <Kanban aria-label="Việc nội bộ" columnWidth={260} {...vi}>
        <KanbanColumn value="todo" title="Cần làm" tone="neutral" limit={3}>
          <KanbanCard
            value="t1"
            title="Chuẩn bị báo giá quý 1"
            href="#task-t1"
            description="Phòng Kinh doanh"
            meta={day('18/11')}
            end={person('TB')}
          />
          <KanbanCard value="t2" title="Gửi hợp đồng mẫu cho An Phát" href="#task-t2">
            <p style={{ margin: 0 }}>Kèm phụ lục bảo hành và lịch thanh toán.</p>
          </KanbanCard>
        </KanbanColumn>
        <KanbanColumn value="doing" title="Đang làm" tone="accent">
          <KanbanCard
            value="d1"
            title="Rà soát hồ sơ ứng viên"
            description="Tuyển dụng"
            onSelect={fn()}
          />
        </KanbanColumn>
        <KanbanColumn
          value="waiting"
          title="Chờ khách hàng phản hồi về điều khoản thanh toán"
          tone="success"
        >
          <KanbanCard
            value="x1"
            title="Gia hạn hợp đồng bảo trì hệ thống máy chủ toàn quốc 2027"
            href="#task-x1"
            description="Tổng Công ty Cổ phần Vận tải Đa phương thức Miền Nam"
            badge={<Badge variant="danger">Rủi ro cao</Badge>}
            meta={dealMeta('12.400.000.000 ₫', OVERDUE)}
            end={person('LH')}
          />
        </KanbanColumn>
        <KanbanColumn
          value="review"
          title="Chờ duyệt"
          tone="warning"
          empty="Không có đơn nào chờ duyệt"
        />
        <KanbanColumn value="rejected" title="Từ chối" tone="danger">
          <KanbanCard value="r1" title="Đề xuất mua máy chiếu" />
        </KanbanColumn>
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    const sections = all(root, 'section.flg-kanban-column');
    for (const section of sections) await near(box(section).width, 260, 'a column');
    await expect(sections.map((section) => section.dataset.tone)).toEqual([
      'neutral',
      'accent',
      'success',
      'warning',
      'danger',
    ]);

    const todo = column(root, 'Cần làm');
    await expect(todo.querySelector('.flg-kanban-count > [aria-hidden="true"]')).toHaveTextContent(
      '2 / 3',
    );
    await expect(todo.querySelector('.flg-badge')).toBeNull();
    await expect(todo).not.toHaveAttribute('data-over-limit');

    const longName = sections[2]!.querySelector<HTMLElement>('.flg-kanban-column-title')!;
    await expect(longName.scrollWidth).toBeGreaterThan(longName.clientWidth);
    await expect(
      card(root, 'Rà soát hồ sơ ứng viên').querySelector('.flg-kanban-card-title')!.tagName,
    ).toBe('BUTTON');
    await expect(card(root, 'Đề xuất mua máy chiếu')).not.toHaveAttribute('data-interactive');
    await expect(column(root, 'Chờ duyệt').querySelector('.flg-kanban-empty')).toHaveTextContent(
      'Không có đơn nào chờ duyệt',
    );

    // A long card in a column of 260px: nothing runs out of the card or the column.
    const long = card(root, 'Gia hạn hợp đồng bảo trì hệ thống máy chủ toàn quốc 2027');
    await expect(long.scrollWidth).toBeLessThanOrEqual(long.clientWidth + 1);
    const body = bodyOf(sections[2]!);
    await expect(body.scrollWidth).toBeLessThanOrEqual(body.clientWidth);
    const description = long.querySelector<HTMLElement>('.flg-kanban-card-description')!;
    await expect(description.scrollWidth).toBeGreaterThan(description.clientWidth);
    for (const badge of all(long, '.flg-kanban-card-badge, .flg-kanban-card-badge .flg-badge')) {
      await expect(badge.scrollWidth).toBeLessThanOrEqual(badge.clientWidth);
    }
    await expect(box(long.querySelector('.flg-kanban-card-meta')!).height).toBeGreaterThan(24);
  },
};

// ---------------------------------------------------------------------------------------------------
// The behaviour (spec §7 layer 2): what jsdom has no layout or focus for, in the real engines. The
// keys and presses are real (Playwright, `.storybook/real-input.ts`): without them a story skips
// the part that needs them. The boards are in a `main`, and the story's own buttons in a `nav`.

type TaskKind = 'link' | 'plain';

/** A card of KC1's three rows, 88px tall: a link, or a plain card that takes no focus. */
const task = (value: string, kind: TaskKind) => (
  <KanbanCard
    key={value}
    value={value}
    title={`Việc ${value}`}
    href={kind === 'link' ? `#task-${value}` : undefined}
    description="Phòng Kinh doanh"
    meta={day('18/11')}
  />
);
const tasks = (prefix: string, kinds: readonly TaskKind[]) =>
  kinds.map((kind, at) => task(`${prefix}${at + 1}`, kind));
const times = (count: number, kind: TaskKind): TaskKind[] =>
  Array.from({ length: count }, () => kind);

/** The link of a card, which is its focus point; null on a plain card. */
const linkOf = (item: Element) =>
  item.querySelector<HTMLElement>(':scope > .flg-kanban-card-head > a.flg-kanban-card-title');
/** The vertical middle of a box, as the board measures it for ←/→. */
const middle = (element: Element) => box(element).top + box(element).height / 2;
/** The horizontal middle of a box. */
const middleX = (element: Element) => box(element).left + box(element).width / 2;

/**
 * Where ←/→ from `from` (a card's `<li>` or a strip's button) lands in the open column `section`,
 * by the board's rule (spec §3.5): the link of the card whose middle is nearest, the upper one on a
 * tie. Measured as the board measures it, before the key is pressed.
 */
function nearestIn(section: Element, from: Element): HTMLElement {
  const y = middle(from);
  let best: HTMLElement | null = null;
  let gap = Number.POSITIVE_INFINITY;
  for (const item of all(section, 'li.flg-kanban-card')) {
    const link = linkOf(item);
    if (!link) continue;
    const next = Math.abs(middle(item) - y);
    if (next < gap) [best, gap] = [link, next];
  }
  if (!best) throw new Error('No card of the column takes the focus.');
  return best;
}

/** That the box of `inner`, grown by `by` on each side, is inside the box of `outer` (±0.5px). */
async function staysInside(inner: Element, outer: Element, by: number, what: string) {
  const a = box(inner);
  const b = box(outer);
  const out = Math.max(
    b.left - (a.left - by),
    a.right + by - b.right,
    b.top - (a.top - by),
    a.bottom + by - b.bottom,
  );
  await expect(out, `${what} runs ${out}px out`).toBeLessThanOrEqual(0.5);
}

/** Whether a scroll box fades at an edge (either spelling of the mask). */
const masked = (element: Element) =>
  ['mask-image', '-webkit-mask-image'].some((name) => {
    const value = css(element).getPropertyValue(name);
    return value !== '' && value !== 'none';
  });

/**
 * The arrow keys on a real keyboard (spec §3.5), on the columns of the unit test that crosses the
 * board: ↑/↓, Home and End in a column; → past an empty, a loading and an all-plain column to the
 * card whose middle is nearest, then onto a strip, which takes no ↑/↓, and on past it; a key with
 * Shift is left to the browser. ↓ at the last card that takes the focus is cancelled, so its column
 * does not scroll: the last card of "Xong" is plain, so that one is in view at the top of a body
 * that can still scroll (a focused card partly hidden, WebKit scrolls into view on its own, late).
 * The board is 360px tall with columns of 220px: 1436px wide, so its row does not scroll.
 */
export const KanbanArrowKeys: Story = {
  tags: ['no-visual'],
  render: () => (
    <main style={{ width: 1436, height: 360 }}>
      <Kanban aria-label="Việc của nhóm" columnWidth={220} {...vi}>
        <KanbanColumn value="todo" title="Cần làm">
          {tasks('a', ['link', 'link', 'link'])}
        </KanbanColumn>
        <KanbanColumn value="review" title="Chờ duyệt" empty="Không có việc chờ duyệt" />
        <KanbanColumn value="sync" title="Đồng bộ" loading>
          {tasks('l', ['link', 'link'])}
        </KanbanColumn>
        <KanbanColumn value="notes" title="Ghi chú">
          {tasks('p', ['plain', 'plain'])}
        </KanbanColumn>
        <KanbanColumn value="doing" title="Đang làm">
          {tasks('b', ['link', 'link', 'plain', 'link'])}
        </KanbanColumn>
        <KanbanColumn value="paused" title="Tạm dừng" collapsible defaultCollapsed>
          {tasks('s', ['link'])}
        </KanbanColumn>
        <KanbanColumn value="done" title="Xong">
          {tasks('c', ['link', 'link', 'link', 'plain'])}
        </KanbanColumn>
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEventFor('KanbanArrowKeys: the arrow keys of a real keyboard');
    if (!real) return;
    const root = rootOf(canvasElement);
    const link = (title: string) => linkOf(card(root, title))!;
    // Whether the board cancelled the last key: the page hears it after the board.
    let cancelled: boolean | null = null;
    const note = (event: KeyboardEvent) => {
      cancelled = event.defaultPrevented;
    };
    const press = async (keys: string, to: HTMLElement, cancels = true) => {
      cancelled = null;
      await real.keyboard(keys);
      await expect(to).toHaveFocus();
      await expect(cancelled, `${keys} is ${cancels ? '' : 'not '}cancelled`).toBe(cancels);
    };
    window.addEventListener('keydown', note);
    try {
      // Up and down a column, to its ends and no further.
      link('Việc a1').focus();
      await press('{ArrowDown}', link('Việc a2'));
      await press('{ArrowDown}', link('Việc a3'));
      await press('{ArrowDown}', link('Việc a3'));
      await press('{ArrowUp}', link('Việc a2'));
      await press('{Home}', link('Việc a1'));
      await press('{End}', link('Việc a3'));

      // → skips "Chờ duyệt" (empty), "Đồng bộ" (loading) and "Ghi chú" (plain cards only). From
      // the third card, as in the unit test: b2 and b4 are as near (b3 is plain), and b2 is the
      // upper.
      const doing = column(root, 'Đang làm');
      await press('{ArrowRight}', nearestIn(doing, link('Việc a3').closest('li')!));
      // ↓ skips the plain card.
      await press('{Home}', link('Việc b1'));
      await press('{ArrowDown}', link('Việc b2'));
      await press('{ArrowDown}', link('Việc b4'));
      const strip = within(root).getByRole('button', { name: 'Tạm dừng, 1 thẻ' });
      await press('{ArrowRight}', strip);
      await press('{ArrowDown}', strip, false);
      await press('{ArrowUp}', strip, false);
      const done = column(root, 'Xong');
      await press('{ArrowRight}', nearestIn(done, strip));

      // The last card of "Xong" that takes the focus, in view, with the body at its top.
      const body = bodyOf(done);
      await expect(body).toHaveAttribute('data-overflow');
      await expect(body).toHaveAttribute('data-at-start');
      await press('{End}', link('Việc c3'));
      await expect(body.scrollTop).toBe(0);
      await press('{ArrowDown}', link('Việc c3'));
      await afterLayout();
      await afterLayout();
      await expect(body.scrollTop, 'the body of "Xong" did not scroll').toBe(0);

      await press('{Shift>}{ArrowDown}{/Shift}', link('Việc c3'), false);
      await press('{ArrowRight}', link('Việc c3'));
      await press('{ArrowLeft}', strip);
    } finally {
      window.removeEventListener('keydown', note);
    }
  },
};

/**
 * Narrow widths (spec §3.11), with the frame set to a width in the play. At 599px a column is 85%
 * of the board (509.15px) and the row snaps; at 600px it is 300px and nothing snaps. A
 * `columnWidth` of "20rem" is 320px at 600px, and gives way to the narrow width at 599px (Review
 * Focus 4). At 360px the real → and ← take the focus to the card beside, its column comes to the
 * middle, and the row snaps there. The frame starts at 600px; the two boards are as wide as it.
 */
export const KanbanNarrowKeys: Story = {
  tags: ['no-visual'],
  render: () => (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 16, width: 600 }}>
      <Kanban aria-label="Pipeline bán hàng" {...vi}>
        {PIPELINE}
      </Kanban>
      <Kanban aria-label="Chuyên viên kinh doanh" columnWidth="20rem" {...vi}>
        <KanbanColumn value="interview" title="Phỏng vấn" tone="accent">
          {INTERVIEW}
        </KanbanColumn>
        <KanbanColumn value="hired" title="Nhận việc" tone="success" empty="Chưa có ứng viên" />
      </Kanban>
    </main>
  ),
  play: async ({ canvasElement }) => {
    const frame = canvasElement.querySelector<HTMLElement>('main')!;
    const [pipeline, people] = all(canvasElement, '.flg-kanban') as [HTMLElement, HTMLElement];
    const open = (board: Element) => all(board, 'section.flg-kanban-column:not(.flg-kanban-strip)');
    const rowOf = (board: Element) => board.querySelector<HTMLElement>('.flg-kanban-scroller')!;
    const at = async (width: number) => {
      frame.style.width = `${width}px`;
      await afterLayout();
      await near(box(pipeline).width, width, 'the board');
    };

    await at(599);
    for (const board of [pipeline, people]) {
      for (const section of open(board))
        await near(box(section).width, 509.15, 'a column at 599px');
      await expect(css(rowOf(board)).scrollSnapType).toContain('mandatory');
    }
    await at(600);
    for (const section of open(pipeline)) await near(box(section).width, 300, 'a column at 600px');
    for (const section of open(people)) await near(box(section).width, 320, 'a column of 20rem');
    for (const board of [pipeline, people]) {
      await expect(css(rowOf(board)).scrollSnapType).toBe('none');
    }

    await at(360);
    const real = await realUserEventFor('KanbanNarrowKeys: the arrow keys of a real keyboard');
    if (!real) return;
    const row = rowOf(pipeline);
    const [first, second, third] = open(pipeline) as [HTMLElement, HTMLElement, HTMLElement];
    const centred = (section: HTMLElement, name: string) =>
      waitFor(() => {
        const gap = middleX(section) - middleX(row);
        expect(Math.abs(gap), `"${name}" is ${gap}px from the middle of the row`).toBeLessThan(1);
      }, WAIT);
    const focusIn = (section: HTMLElement, name: string) =>
      waitFor(() => {
        const focused = document.activeElement;
        expect(focused?.matches('a.flg-kanban-card-title'), 'a card has the focus').toBe(true);
        expect(section.contains(focused), `the focus is in "${name}"`).toBe(true);
      }, WAIT);

    await centred(first, 'Tiềm năng');
    linkOf(all(first, 'li.flg-kanban-card')[0]!)!.focus();
    await real.keyboard('{ArrowRight}');
    await focusIn(second, 'Tiếp cận');
    await centred(second, 'Tiếp cận');
    await real.keyboard('{ArrowRight}');
    await focusIn(third, 'Đàm phán');
    await centred(third, 'Đàm phán');
    await real.keyboard('{ArrowLeft}');
    await focusIn(second, 'Tiếp cận');
    await centred(second, 'Tiếp cận');
    // The engines' own scroll to a focused element already centres it, so the row is also shown to
    // snap: scrolled 60px off, it comes back to the column in the middle.
    row.scrollLeft += 60;
    await centred(second, 'Tiếp cận');
  },
};

/** The story's own button adds cards to "Ít". */
function ScrollEdgesBoards() {
  const [few, setFew] = useState(1);
  return (
    <>
      <nav aria-label="Story">
        <Button onClick={() => setFew((count) => count + 1)}>Thêm thẻ</Button>
      </nav>
      <main style={{ display: 'flex', flexDirection: 'column', gap: 16, width: 924 }}>
        <div style={{ width: 924, height: 320 }}>
          <Kanban aria-label="Mép cuộn" {...vi}>
            <KanbanColumn value="prospect" title="Tiềm năng">
              {tasks('p', times(6, 'plain'))}
            </KanbanColumn>
            <KanbanColumn value="negotiation" title="Đàm phán" tone="accent">
              {tasks('n', times(6, 'link'))}
            </KanbanColumn>
            <KanbanColumn value="few" title="Ít">
              {tasks('f', times(few, 'plain'))}
            </KanbanColumn>
          </Kanban>
        </div>
        <div style={{ width: 668 }}>
          <Kanban aria-label="Mép cuộn, không chiều cao" {...vi}>
            <KanbanColumn value="lost" title="Chốt thua" tone="danger" collapsible defaultCollapsed>
              {lostCards('l')}
            </KanbanColumn>
            <KanbanColumn value="contact" title="Tiếp cận">
              {CONTACT.map((deal) => dealCard(deal))}
            </KanbanColumn>
            <KanbanColumn value="interview" title="Phỏng vấn" tone="accent">
              {INTERVIEW}
            </KanbanColumn>
          </Kanban>
        </div>
      </main>
    </>
  );
}

/**
 * The edges of the scroll boxes (spec §3.5, §3.12). A board 320px tall (924px wide): "Tiềm năng"
 * has six plain cards, so its body overflows with nothing inside for Tab and is a named group with
 * a stop of its own; "Đàm phán" overflows with six links, which are its stops; "Ít" grows with the
 * story's button. The focus ring of a card at the top of a body, and of a strip at the start of
 * the row, is not cut. A board with no height (668px wide) has columns as tall as the longest, and
 * no body overflows.
 */
export const KanbanScrollEdges: Story = {
  tags: ['no-visual'],
  render: () => <ScrollEdgesBoards />,
  play: async ({ canvasElement }) => {
    const page = within(canvasElement);
    const [edges, free] = all(canvasElement, '.flg-kanban') as [HTMLElement, HTMLElement];
    for (const section of all(edges, 'section.flg-kanban-column')) {
      await near(box(section).height, 320, 'a column of a board 320px tall');
    }

    const prospect = bodyOf(column(edges, 'Tiềm năng'));
    await waitFor(() => expect(prospect).toHaveAttribute('data-overflow'), WAIT);
    await expect(prospect).toHaveAttribute('data-at-start');
    await expect(prospect).not.toHaveAttribute('data-at-end');
    await expect(masked(prospect), 'the body of "Tiềm năng" fades').toBe(true);
    await expect(page.getByRole('group', { name: 'Tiềm năng' })).toBe(prospect);
    await expect(prospect.tabIndex).toBe(0);
    const negotiation = bodyOf(column(edges, 'Đàm phán'));
    await expect(negotiation).toHaveAttribute('data-overflow');
    await expect(negotiation).not.toHaveAttribute('tabindex');

    prospect.scrollTop = prospect.scrollHeight;
    await waitFor(() => expect(prospect).toHaveAttribute('data-at-end'), WAIT);
    await expect(prospect).not.toHaveAttribute('data-at-start');

    // The ring of the first card of "Đàm phán" (2px wide, 2px out) is inside its body, which clips
    // what is painted outside it.
    const first = all(negotiation, 'li.flg-kanban-card')[0]!;
    const firstLink = linkOf(first)!;
    firstLink.focus({ focusVisible: true });
    await expect(firstLink).toHaveFocus();
    await expect(css(first).outlineStyle).toBe('solid');
    await staysInside(first, negotiation, 4, 'the ring of the first card of "Đàm phán"');
    // And the ring of a strip at the start of a row is inside the row.
    const strip = free.querySelector<HTMLElement>('.flg-kanban-strip')!;
    strip.querySelector<HTMLElement>('.flg-kanban-strip-button')!.focus({ focusVisible: true });
    await expect(css(strip).outlineStyle).toBe('solid');
    await staysInside(
      strip,
      free.querySelector('.flg-kanban-scroller')!,
      4,
      'the ring of the strip',
    );

    const sections = all(free, 'section.flg-kanban-column');
    await expect(sections).toHaveLength(3);
    for (const section of sections) {
      await near(
        box(section).height,
        box(sections[0]!).height,
        'a column of a board with no height',
      );
    }
    for (const body of all(free, '.flg-kanban-column-body')) {
      await expect(body).not.toHaveAttribute('data-overflow');
    }

    const few = bodyOf(column(edges, 'Ít'));
    await expect(few).not.toHaveAttribute('data-overflow');
    const real = await realUserEventFor('KanbanScrollEdges: the presses of the button "Thêm thẻ"');
    if (!real) return;
    const add = page.getByRole('button', { name: 'Thêm thẻ' });
    for (let count = 0; count < 5; count += 1) await real.click(add);
    await waitFor(() => expect(all(few, 'li.flg-kanban-card')).toHaveLength(6), WAIT);
    await waitFor(() => expect(few).toHaveAttribute('data-overflow'), WAIT);
    await expect(page.getByRole('group', { name: 'Ít' })).toBe(few);
  },
};

/** The queries of one board. */
type Board = ReturnType<typeof within>;

/** What the app hears from the column it holds in its state, and from the one it never changes. */
const heldChange = fn();
const fixedChange = fn();

/** A board whose column holds its own state, one whose app holds it, one whose app never moves. */
function CollapseBoards() {
  const [collapsed, setCollapsed] = useState(false);
  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 16, width: 600 }}>
      <Kanban aria-label="Cột tự giữ" {...vi}>
        <KanbanColumn value="prospect" title="Tiềm năng" collapsible defaultCollapsed={false}>
          {PROSPECT.map((deal) => dealCard(deal))}
        </KanbanColumn>
      </Kanban>
      <Kanban aria-label="Ứng dụng giữ" {...vi}>
        <KanbanColumn
          value="negotiation"
          title="Đàm phán"
          tone="accent"
          collapsible
          collapsed={collapsed}
          onCollapsedChange={(next) => {
            heldChange(next);
            setCollapsed(next);
          }}
        >
          {NEGOTIATION.map((deal) => dealCard(deal))}
        </KanbanColumn>
      </Kanban>
      <Kanban aria-label="Ứng dụng không đổi" {...vi}>
        <KanbanColumn
          value="lost"
          title="Chốt thua"
          tone="danger"
          collapsible
          collapsed
          onCollapsedChange={fixedChange}
        >
          {lostCards('l')}
        </KanbanColumn>
      </Kanban>
    </main>
  );
}

/**
 * Collapsing (spec §3.7), with real presses, on three boards of 600px. A press of a collapse button
 * that has the focus gives the focus to the strip, and a press of the strip gives it to the
 * collapse button of the column that opened. WebKit gives no focus to a button that is clicked, so
 * there a click moves none, and the focus is put on a button as a keyboard user has it and pressed
 * with Enter. A controlled column hears `true`, then `false`; a column the app never changes stays
 * a strip, and the focus stays on it.
 */
export const KanbanCollapse: Story = {
  tags: ['no-visual'],
  render: () => <CollapseBoards />,
  play: async ({ canvasElement }) => {
    heldChange.mockClear();
    fixedChange.mockClear();
    const real = await realUserEventFor('KanbanCollapse: real presses of the collapse buttons');
    if (!real) return;
    const boards = all(canvasElement, '.flg-kanban').map((board) => within(board));
    const [own, held, fixed] = boards as [Board, Board, Board];
    const button = (board: Board, name: string) =>
      waitFor(() => board.getByRole('button', { name }), WAIT);
    /** A real click, and whether the button had the focus when it was clicked. */
    const click = async (target: HTMLElement) => {
      let focused = false;
      const note = () => {
        focused = target.ownerDocument.activeElement === target;
      };
      target.addEventListener('click', note, { once: true });
      await real.click(target);
      return focused;
    };

    // The column that holds its own state: a click, then the keys.
    const collapse = await button(own, 'Thu gọn cột Tiềm năng');
    const focusedAtClick = await click(collapse);
    let strip = await button(own, 'Tiềm năng, 4 thẻ');
    await expect(strip).toHaveAttribute('aria-expanded', 'false');
    if (focusedAtClick) await waitFor(() => expect(strip).toHaveFocus(), WAIT);
    else await expect(strip).not.toHaveFocus();
    strip.focus();
    await real.keyboard('{Enter}');
    const reopened = await button(own, 'Thu gọn cột Tiềm năng');
    await waitFor(() => expect(reopened).toHaveFocus(), WAIT);
    await real.keyboard('{Enter}');
    strip = await button(own, 'Tiềm năng, 4 thẻ');
    await waitFor(() => expect(strip).toHaveFocus(), WAIT);
    await expect(strip).toHaveAttribute('aria-expanded', 'false');

    // The column the app holds: it hears `true`, then `false`.
    await click(await button(held, 'Thu gọn cột Đàm phán'));
    await click(await button(held, 'Đàm phán, 4 thẻ'));
    await button(held, 'Thu gọn cột Đàm phán');
    await expect(heldChange.mock.calls).toEqual([[true], [false]]);

    // The column the app never changes: it hears `false`, and stays a strip with the focus.
    const fixedStrip = await button(fixed, 'Chốt thua, 5 thẻ');
    const focusedOnFixed = await click(fixedStrip);
    await expect(fixedChange).toHaveBeenLastCalledWith(false);
    await expect(fixed.getByRole('button', { name: 'Chốt thua, 5 thẻ' })).toBe(fixedStrip);
    if (focusedOnFixed) await expect(fixedStrip).toHaveFocus();
    fixedStrip.focus();
    await real.keyboard('{Enter}');
    await expect(fixedChange).toHaveBeenCalledTimes(2);
    await expect(fixedChange).toHaveBeenLastCalledWith(false);
    await afterLayout();
    await expect(fixed.getByRole('button', { name: 'Chốt thua, 5 thẻ' })).toBe(fixedStrip);
    await expect(fixedStrip).toHaveFocus();
    await expect(fixedStrip).toHaveAttribute('aria-expanded', 'false');
  },
};

/** The columns of the story that deletes cards, and their cards. */
const QUEUE = ['h1', 'h2', 'h3', 'h4', 'h5'];
const DONE = ['x1', 'x2'];

/**
 * A control of the app's with a state of its own: once pressed it is the text "Xong", and a reload
 * of the board's data lands in a later task.
 */
function MarkDone({ onDone }: { onDone: () => void }) {
  const [done, setDone] = useState(false);
  if (done) return <span>Xong</span>;
  return (
    <Button
      variant="ghost"
      size="sm"
      onClick={() => {
        setDone(true);
        setTimeout(onDone, 0);
      }}
    >
      Đánh dấu xong
    </Button>
  );
}

/**
 * A board whose app deletes cards in two ways: Delete on the link of a card, which the story hears
 * on the board (so nothing else takes the focus first), and the button "Xoá" in a card. Card h4
 * also holds "Đánh dấu xong" (MarkDone), whose reload the foot of "Hàng đợi" counts.
 */
function FocusLossBoard() {
  const [columns, setColumns] = useState({ queue: QUEUE, done: DONE });
  const [reloads, setReloads] = useState(0);
  const reload = () => setReloads((count) => count + 1);
  const remove = (value: string) =>
    setColumns((all) => ({
      queue: all.queue.filter((one) => one !== value),
      done: all.done.filter((one) => one !== value),
    }));
  const onKeyDown = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const href = event.target instanceof HTMLElement ? event.target.getAttribute('href') : null;
    if (event.key !== 'Delete' || !href?.startsWith('#xoa-')) return;
    event.preventDefault();
    remove(href.slice('#xoa-'.length));
  };
  const cardsOf = (values: string[]) =>
    values.map((value) => (
      <KanbanCard
        key={value}
        value={value}
        title={`Việc ${value}`}
        href={`#xoa-${value}`}
        description="Phòng Kinh doanh"
        meta={day('18/11')}
        end={
          <IconButton
            variant="ghost"
            size="sm"
            aria-label={`Xoá Việc ${value}`}
            onClick={() => remove(value)}
          >
            <TrashIcon />
          </IconButton>
        }
      >
        {value === 'h4' ? <MarkDone onDone={reload} /> : null}
      </KanbanCard>
    ));
  return (
    <main style={{ width: 612 }}>
      <Kanban aria-label="Xoá thẻ" onKeyDown={onKeyDown} {...vi}>
        <KanbanColumn
          value="queue"
          title="Hàng đợi"
          footer={reloads > 0 ? <span>Đã tải lại {reloads}</span> : undefined}
        >
          {cardsOf(columns.queue)}
        </KanbanColumn>
        <KanbanColumn value="done" title="Đã xong" tone="success">
          {cardsOf(columns.done)}
        </KanbanColumn>
      </Kanban>
    </main>
  );
}

/**
 * The focus when the app deletes the card that has it (spec §3.7), with real keys (612px, two
 * columns of 300px). Delete on a card's link, which the story handles on the board: the focus goes
 * to the card now at its place, and from the last card to the one above it. Then Enter on the
 * button "Xoá" inside a card: the same, though the focus was on the button and not on the card's
 * link. The last card of a column that cannot collapse gives the focus to the column itself. And
 * Enter on "Đánh dấu xong", a control that the app's own render takes out of its card (the card
 * stays): the focus is left on the page, and the reload of the board that lands later does not
 * pull it back to the card.
 */
export const KanbanFocusLoss: Story = {
  tags: ['no-visual'],
  render: () => <FocusLossBoard />,
  play: async ({ canvasElement }) => {
    const real = await realUserEventFor('KanbanFocusLoss: Delete and Enter of a real keyboard');
    if (!real) return;
    const root = rootOf(canvasElement);
    const link = (title: string) => linkOf(card(root, title))!;
    const gone = (title: string) => waitFor(() => expect(() => card(root, title)).toThrow(), WAIT);
    const focusOn = (title: string) => waitFor(() => expect(link(title)).toHaveFocus(), WAIT);

    // Delete on a card: the card now at its place takes the focus.
    link('Việc h2').focus();
    await real.keyboard('{Delete}');
    await gone('Việc h2');
    await focusOn('Việc h3');
    // On the last card: the place is kept in the column, so the card above it.
    link('Việc h5').focus();
    await real.keyboard('{Delete}');
    await gone('Việc h5');
    await focusOn('Việc h4');

    // The button in a card, which has the focus itself: the same.
    within(root).getByRole('button', { name: 'Xoá Việc h1' }).focus();
    await real.keyboard('{Enter}');
    await gone('Việc h1');
    await focusOn('Việc h3');
    within(root).getByRole('button', { name: 'Xoá Việc x2' }).focus();
    await real.keyboard('{Enter}');
    await gone('Việc x2');
    await focusOn('Việc x1');
    // The last card of a column with no collapse button: the column, until the focus leaves it.
    within(root).getByRole('button', { name: 'Xoá Việc x1' }).focus();
    await real.keyboard('{Enter}');
    await gone('Việc x1');
    const done = column(root, 'Đã xong');
    await waitFor(() => expect(done).toHaveFocus(), WAIT);
    await expect(done).toHaveAttribute('tabindex', '-1');
    link('Việc h3').focus();
    await expect(done).not.toHaveAttribute('tabindex');

    // A control that the app takes out of its card on its own, then a reload of the board in a
    // later task: the board leaves the focus where the page put it.
    within(root).getByRole('button', { name: 'Đánh dấu xong' }).focus();
    await real.keyboard('{Enter}');
    await waitFor(() => expect(within(root).getByText('Đã tải lại 1')).toBeVisible(), WAIT);
    await expect(within(card(root, 'Việc h4')).getByText('Xong')).toBeVisible();
    await expect(link('Việc h4')).not.toHaveFocus();
    await expect(document.activeElement).toBe(document.body);
  },
};

/** A board of plain cards whose bodies take the focus, and one whose row of columns takes it. */
function FocusRingsBoards() {
  return (
    <main style={{ display: 'flex', flexDirection: 'column', gap: 16, width: 612 }}>
      <div style={{ width: 612, height: 260 }}>
        <Kanban aria-label="Vòng của cột" {...vi}>
          <KanbanColumn value="notes" title="Ghi chú">
            {tasks('p', times(5, 'plain'))}
          </KanbanColumn>
          <KanbanColumn value="links" title="Liên kết" tone="accent">
            {tasks('k', ['link'])}
          </KanbanColumn>
        </Kanban>
      </div>
      <div style={{ width: 612 }}>
        <Kanban aria-label="Vòng của hàng cột" {...vi}>
          {['Mục 1', 'Mục 2', 'Mục 3'].map((title, at) => (
            <KanbanColumn key={title} value={title} title={title}>
              {tasks(`r${at + 1}-`, ['plain'])}
            </KanbanColumn>
          ))}
        </Kanban>
      </div>
    </main>
  );
}

/**
 * Where the ring of a box that takes the focus is drawn (spec §3.5, §3.7). A body of plain cards
 * that overflows (a board 260px tall) has its ring round its column, as a strip has, and keeps its
 * fades. A row of columns that overflows with nothing inside for Tab (three columns of plain cards
 * in 612px) has its ring round the board, and a column given the focus itself has one round it.
 * And a press on the words of a plain card stays on the card, where on a card that opens something
 * it falls through to the link.
 */
export const KanbanFocusRings: Story = {
  tags: ['no-visual'],
  render: () => <FocusRingsBoards />,
  play: async ({ canvasElement }) => {
    const [first, second] = all(canvasElement, '.flg-kanban') as [HTMLElement, HTMLElement];
    const ring = async (element: Element, what: string) => {
      await expect(css(element).outlineStyle, `the ring of ${what}`).toBe('solid');
      await expect(css(element).outlineWidth).toBe('2px');
      await expect(css(element).outlineOffset).toBe('2px');
    };

    // The body of "Ghi chú": its column has the ring, it keeps its fades, and the ring is not cut.
    const notes = column(first, 'Ghi chú');
    const body = bodyOf(notes);
    await waitFor(() => expect(body).toHaveAttribute('tabindex', '0'), WAIT);
    body.focus({ focusVisible: true });
    await expect(body).toHaveFocus();
    await ring(notes, 'the column of a body with the focus');
    await expect(css(body).outlineStyle).toBe('none');
    await expect(masked(body), 'the body keeps its fades').toBe(true);
    await staysInside(notes, first.querySelector('.flg-kanban-scroller')!, 4, 'the ring');
    body.blur();
    await expect(css(notes).outlineStyle).toBe('none');

    // A column given the focus itself, as the board does when its last card goes.
    const links = column(first, 'Liên kết');
    links.setAttribute('tabindex', '-1');
    links.focus({ focusVisible: true });
    await expect(links).toHaveFocus();
    await ring(links, 'a column with the focus');
    links.blur();
    links.removeAttribute('tabindex');

    // The row of the second board: the board has the ring.
    const row = second.querySelector<HTMLElement>('.flg-kanban-scroller')!;
    await waitFor(() => expect(row).toHaveAttribute('tabindex', '0'), WAIT);
    row.focus({ focusVisible: true });
    await expect(row).toHaveFocus();
    await ring(second, 'the board of a row with the focus');
    await expect(css(row).outlineStyle).toBe('none');
    row.blur();

    // The rows under the title pass a press through only on a card that opens something.
    const plain = card(first, 'Việc p1').querySelector('.flg-kanban-card-sub')!;
    await expect(css(plain).pointerEvents).toBe('auto');
    const linked = card(first, 'Việc k1').querySelector('.flg-kanban-card-sub')!;
    await expect(css(linked).pointerEvents).toBe('none');
  },
};
