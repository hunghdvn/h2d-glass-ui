import type { Meta, StoryObj } from '@storybook/react-vite';
import { ViewTransition, startTransition, useRef, useState } from 'react';
import type { KeyboardEvent as ReactKeyboardEvent, ReactNode } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { holdTimeouts } from '../../../.storybook/clock';
import { MoreIcon, TrashIcon } from '../../../.storybook/icons';
import { onPlatform } from '../../../.storybook/platform';
import {
  realFinger,
  realUserEvent,
  realUserEventFor,
  settled,
} from '../../../.storybook/real-input';
import type { RealUserEvent } from '../../../.storybook/real-input';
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
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '../dialog/Dialog';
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

/** The amount of a deal, as a number. */
const amountOf = (deal: Deal) => Number(deal.amount.replace(/\D/g, ''));

/**
 * The total of a lane as a column summary writes it: "4,58 tỷ ₫" from a billion up, "245 tr ₫"
 * below. A board that moves cards works it out from its lanes, as an app does, so it follows a move.
 */
function totalOf(deals: readonly Deal[]): string {
  const sum = deals.reduce((all, deal) => all + amountOf(deal), 0);
  return sum >= 1e9
    ? `${(Math.round(sum / 1e7) / 100).toFixed(2).replace('.', ',')} tỷ ₫`
    : `${Math.round(sum / 1e6)} tr ₫`;
}

/**
 * KD1 (e): right after `Ctrl+Shift+→` on "Gia hạn hợp đồng 2027": it is at the top of "Chốt
 * thắng", has the keyboard focus and the strip of a card that has just moved. The app has worked
 * out both totals again, and "Đàm phán" is back at its limit ("3 / 3"). The timer that takes the
 * flag off is held, so the strip is still there when the shot is taken.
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
            limit: 3,
            summary: totalOf(lanes.negotiation!),
          }),
          dealColumn('won', 'Chốt thắng', lanes.won!, {
            tone: 'success',
            summary: totalOf(lanes.won!),
          }),
        ]}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    await expect(column(root, 'Đàm phán')).toHaveTextContent('4,58 tỷ ₫');
    await expect(column(root, 'Đàm phán')).toHaveAttribute('data-over-limit');
    await expect(column(root, 'Chốt thắng')).toHaveTextContent('245 tr ₫');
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
    await expect(column(root, 'Đàm phán')).toHaveTextContent('3,38 tỷ ₫');
    await expect(column(root, 'Đàm phán')).not.toHaveAttribute('data-over-limit');
    await expect(column(root, 'Chốt thắng')).toHaveTextContent('1,45 tỷ ₫');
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

// ---------------------------------------------------------------------------------------------------
// Dragging (KD1 (a) to (d), spec phase 9 §4.3): boards of columns of 272px whose app moves a card as
// soon as it is asked. A drag cannot be left half done from a play function, so the play marks "Gia
// hạn hợp đồng 2027" with `data-visual-drag="dx,dy"`, and the harness presses the middle of it, moves
// the mouse by that much and shoots with the button down (tests/visual/stories.visual.ts). The press
// is at the middle of the card, so the pointer stops at the middle of the floating card. The play
// works out where it stops from the layout, and proves it clear of every zone that scrolls by
// itself, so the shot does not depend on time. The story tests drag nothing: the board is at rest
// there, and the play checks that it looks as a board that moves did before the drag came.

/** The zone along an edge where a drag scrolls by itself (auto-scroll.ts), in px. */
const ZONE = 40;
/** The tilt of the floating card (KD1 `.mk-d1 .mk-fly`), in degrees. */
const TILT = 2.5;

type Edges = Pick<DOMRect, 'left' | 'top' | 'right' | 'bottom'>;

/** The pointer stops `ZONE` px or more inside `outer`, on every side. */
async function clearOf(point: { x: number; y: number }, outer: Edges, what: string) {
  const room = Math.min(
    point.x - outer.left,
    outer.right - point.x,
    point.y - outer.top,
    outer.bottom - point.y,
  );
  await expect(room, `the pointer stops ${room}px inside ${what}`).toBeGreaterThanOrEqual(ZONE);
}

/** The columns of KD1, by value: KB1's heads and feet, with the app's buttons. */
const DRAG_COLUMNS: Record<
  string,
  { title: string; extra?: Partial<React.ComponentProps<typeof KanbanColumn>> }
> = {
  prospect: { title: 'Tiềm năng' },
  contact: { title: 'Tiếp cận' },
  negotiation: { title: 'Đàm phán', extra: { tone: 'accent', limit: 3 } },
  won: { title: 'Chốt thắng', extra: { tone: 'success' } },
  lost: {
    title: 'Chốt thua',
    extra: { tone: 'danger', collapsible: true, defaultCollapsed: true },
  },
};

/** The columns of a board of KD1 from the lanes of its app, which works the totals out again. */
const dragColumns = (lanes: Lanes) =>
  Object.entries(lanes).map(([value, deals]) => {
    const { title, extra } = DRAG_COLUMNS[value]!;
    return dealColumn(value, title, deals, {
      summary: value === 'lost' ? undefined : totalOf(deals),
      actions: dealActions(title),
      footer: ADD_DEAL,
      ...extra,
    });
  });

/**
 * A board that moves cards, at rest. Each list has its slot, dashed in every mode (KD1 `.mk-slot`),
 * each open column has the layer it shows when it refuses a card, and each strip its own slot
 * (`.mk-sslot`). None of them takes room or draws anything until a drag shows it, and nor does the
 * floating card: `display: none`, since a slot that were only invisible would still take the gap
 * of 8px of its list, and the slot of a strip the gap of 10px of its button. So a board that moves
 * looks as it did before the drag came: each list is as tall as its cards and the gaps between them.
 */
async function checkAtRest(root: HTMLElement) {
  const open = all(root, 'section.flg-kanban-column:not(.flg-kanban-strip)');
  const slots = all(root, 'li.flg-kanban-slot');
  await expect(slots).toHaveLength(open.length);
  for (const slot of [...slots, ...all(root, '.flg-kanban-strip-slot')]) {
    await expect(css(slot).borderStyle).toBe('dashed');
  }
  await expect(all(root, '.flg-kanban-refusal')).toHaveLength(open.length);
  await expect(all(root, '.flg-kanban-strip-slot')).toHaveLength(
    all(root, '.flg-kanban-strip').length,
  );
  for (const part of all(
    root,
    'li.flg-kanban-slot, .flg-kanban-refusal, .flg-kanban-strip-slot, .flg-kanban-drag',
  )) {
    await expect(css(part).display, `${part.className} at rest`).toBe('none');
  }
  for (const list of all(root, 'ol.flg-kanban-cards')) {
    const cards = all(list, ':scope > li.flg-kanban-card');
    const tall = cards.reduce((sum, item) => sum + box(item).height, 0);
    await near(box(list).height, tall + 8 * Math.max(cards.length - 1, 0), 'a list at rest');
  }
}

/** The middle of the room under the cards of an open column: its body, below its last card. */
function roomUnder(section: HTMLElement): number {
  const cards = all(section, 'li.flg-kanban-card');
  return (box(cards[cards.length - 1]!).bottom + box(bodyOf(section)).bottom) / 2;
}

/** Where the harness lets go of the pointer: over `target`, at `x`, `y` (client coordinates). */
interface Hold {
  target: HTMLElement;
  x: number;
  y: number;
}

/**
 * Marks "Gia hạn hợp đồng 2027" to be dragged to the point `at` gives, and proves what the shot
 * needs: the pointer stops on its target, `ZONE` px or more inside the row of columns, the body of
 * the target when it overflows, and the window the harness shoots at (1280 × 720); the floating card
 * (the card moved by as much, tilted round its middle) is inside the frame, top to bottom, and
 * inside the stage that the shot is cut from. The frame is centred in the stage, so the distance is
 * the same at any size of the window: it is worked out at the size of the story test, then marked.
 */
async function holdOver(canvas: HTMLElement, at: (root: HTMLElement) => Hold) {
  const root = rootOf(canvas);
  const frame = canvas.querySelector('main')!;
  const plan = () => {
    const item = card(root, 'Gia hạn hợp đồng 2027');
    const from = box(item);
    const hold = at(root);
    const start = { x: from.left + from.width / 2, y: from.top + from.height / 2 };
    const dx = Math.round(hold.x - start.x);
    const dy = Math.round(hold.y - start.y);
    const x = start.x + dx;
    const y = start.y + dy;
    const turn = (TILT * Math.PI) / 180;
    const halfWidth = (from.width * Math.cos(turn) + from.height * Math.sin(turn)) / 2;
    const halfHeight = (from.width * Math.sin(turn) + from.height * Math.cos(turn)) / 2;
    const copy = {
      left: x - halfWidth,
      right: x + halfWidth,
      top: y - halfHeight,
      bottom: y + halfHeight,
    };
    return { item, target: hold.target, dx, dy, x, y, copy };
  };
  const check = async (p: ReturnType<typeof plan>) => {
    const target = box(p.target);
    await expect(
      p.x > target.left && p.x < target.right && p.y > target.top && p.y < target.bottom,
      'the pointer stops on its target',
    ).toBe(true);
    await clearOf(p, box(root.querySelector('.flg-kanban-scroller')!), 'the row of columns');
    const body = p.target.querySelector<HTMLElement>(':scope > .flg-kanban-column-body');
    if (body && body.scrollHeight > body.clientHeight) {
      await clearOf(p, box(body), 'the body of the target column');
    }
    await expect(p.copy.top, 'the top of the floating card').toBeGreaterThanOrEqual(box(frame).top);
    await expect(p.copy.bottom, 'the bottom of the floating card').toBeLessThanOrEqual(
      box(frame).bottom,
    );
  };
  // Outside the story tests the window is already the 1280 × 720 the harness shoots.
  await withViewport(async (viewport) => {
    await viewport.set(1280, 720);
    const p = plan();
    await check(p);
    const view = { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight };
    await clearOf(p, view, 'the window');
    const stage = box(canvas.querySelector('[data-testid="flg-stage"]')!);
    await expect(p.copy.left, 'the floating card in the shot').toBeGreaterThanOrEqual(stage.left);
    await expect(p.copy.right, 'the floating card in the shot').toBeLessThanOrEqual(stage.right);
  });
  const p = plan();
  await check(p);
  p.item.setAttribute('data-visual-drag', `${p.dx},${p.dy}`);
}

/**
 * KD1 (a): "Gia hạn hợp đồng 2027" lifted out of "Đàm phán" and held over "Chốt thắng", between its
 * two cards. The floating card is tilted; its place in "Đàm phán" has closed; "Chốt thắng" is the
 * target, with the dashed slot where the card would land, between "Hệ thống chấm công" and "Website
 * thương mại", which has moved down for it. The pointer stops in the middle of the column, in the
 * middle of the gap of 8px between the two cards.
 */
export const KanbanDragBetween: Story = {
  tags: ['visual-after-play', 'reduced-motion'],
  render: () => (
    <main style={{ width: 612 }}>
      <MovingBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        {...vi}
        start={{ negotiation: NEGOTIATION, won: WON, lost: LOST_DEALS }}
        columns={dragColumns}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    await checkAtRest(root);
    await near(
      box(card(root, 'Website thương mại')).top - box(card(root, 'Hệ thống chấm công')).bottom,
      8,
      'the gap between the two cards of "Chốt thắng"',
    );
    await holdOver(canvasElement, (board) => {
      const won = column(board, 'Chốt thắng');
      return { target: won, x: middleX(won), y: box(card(board, 'Hệ thống chấm công')).bottom + 4 };
    });
  },
};

/**
 * KD1 (b), with `canMove` that turns "Tiềm năng" down (Claude's choice 17, the words of KD1:
 * `canMove = false`, so the label says `cannotDrop`): the card held over "Tiềm năng", as KD1 (b)
 * holds it, over its third card (the pointer at the middle of it), under the label and the second
 * card, which it would hide if it were higher. The column is hatched, its cards dimmed to 45%, with
 * the label "Không nhận thẻ này"; no slot opens there. KD1 (b) draws the column the card came from
 * closed, but spec §1 and §3.4 (5), agreed after the mockup, put the slot back at the old place of
 * the card when the target refuses it (where it would go back to): the slot is at the top of "Đàm
 * phán".
 */
export const KanbanDragRefused: Story = {
  tags: ['visual-after-play'],
  render: () => (
    <main style={{ width: 840 }}>
      <MovingBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        canMove={refuseProspect}
        {...vi}
        start={{ prospect: PROSPECT, contact: CONTACT, negotiation: NEGOTIATION }}
        columns={dragColumns}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    await checkAtRest(root);
    await holdOver(canvasElement, (board) => {
      const prospect = column(board, 'Tiềm năng');
      return {
        target: prospect,
        x: middleX(prospect),
        y: middle(card(board, 'Đào tạo nhân sự')),
      };
    });
  },
};

/**
 * KD1 (c): the card held over the strip of "Chốt thua", the last column, collapsed, low on it as KD1
 * (c) holds it (level with the middle of the room under the cards of "Chốt thắng"), so the words of
 * the strip show above it. The strip is the target, with a small slot between its count and its
 * name: the card would go to the top of the column. The place of the card in "Đàm phán" has closed.
 * The frame is at least 400px tall, as KD1 (c).
 */
export const KanbanDragStrip: Story = {
  tags: ['visual-after-play', 'reduced-motion'],
  render: () => (
    <main style={{ width: 612, minHeight: 400 }}>
      <MovingBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        {...vi}
        start={{ negotiation: NEGOTIATION, won: WON, lost: LOST_DEALS }}
        columns={dragColumns}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    await checkAtRest(root);
    // KD1 (c) draws the slot of a strip that is the target after the count, before the name
    // (`.mk-sslot`). The play lights the strip as the drag does, reads where the slot is, and puts
    // the strip back at rest before the harness drags.
    const lit = root.querySelector<HTMLElement>('.flg-kanban-strip')!;
    const part = (name: string) => lit.querySelector<HTMLElement>(`.flg-kanban-strip-${name}`)!;
    lit.setAttribute('data-drop', 'target');
    try {
      await expect(box(part('slot')).top, 'the slot is under the count').toBeGreaterThanOrEqual(
        box(part('count')).bottom,
      );
      await expect(box(part('slot')).bottom, 'the slot is over the name').toBeLessThanOrEqual(
        box(part('name')).top,
      );
    } finally {
      lit.removeAttribute('data-drop');
    }
    await expect(css(part('slot')).display).toBe('none');
    await holdOver(canvasElement, (board) => {
      const strip = board.querySelector<HTMLElement>('.flg-kanban-strip')!;
      return { target: strip, x: middleX(strip), y: roomUnder(column(board, 'Chốt thắng')) };
    });
  },
};

/**
 * KD1 (d): a board whose app keeps each column in an order of its own (`order="sorted"`, by the date
 * of signing), so a card goes to a column, not to a place in it. The card held over "Chốt thắng", in
 * the room under its cards as KD1 (d) holds it, so both cards show: the whole column is the target,
 * and no slot opens. The frame is at least 482px tall, as KD1 (d).
 */
export const KanbanDragSorted: Story = {
  tags: ['visual-after-play'],
  render: () => (
    <main style={{ width: 600, minHeight: 482 }}>
      <MovingBoard
        aria-label="Pipeline bán hàng"
        columnWidth={272}
        order="sorted"
        {...vi}
        start={{ negotiation: NEGOTIATION, won: WON }}
        columns={dragColumns}
      />
    </main>
  ),
  play: async ({ canvasElement }) => {
    const root = rootOf(canvasElement);
    await checkAtRest(root);
    await holdOver(canvasElement, (board) => {
      const won = column(board, 'Chốt thắng');
      return { target: won, x: middleX(won), y: roomUnder(won) };
    });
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

// ---------------------------------------------------------------------------------------------------
// Moving with the keys and the menu (spec §7 layer 2, B1), in the real engines: the keys, presses
// and right presses are real (Playwright). A play without real input fails clearly on CI and is
// skipped elsewhere. Each board is in a `main`; the story's own buttons are in a `nav`, and a play
// presses them from code (`click()`), so that the focus stays where the user left it.

/** The lost deals as data, for a board that holds its cards in state; their column is collapsed. */
const LOST_DEALS: Deal[] = LOST.map((title, at) => ({
  value: `l${at + 1}`,
  title,
  company: 'Đã đóng',
  amount: '0 ₫',
  owner: 'TB',
}));

/** A deal that turns up in "Chốt thắng" while a card waits for the app's answer. */
const NEW_DEAL: Deal = {
  value: 'w3',
  title: 'Máy chiếu hội trường',
  company: 'Trường Quốc tế Á Châu',
  amount: '120.000.000 ₫',
  when: signed('Đã ký 14/11'),
  owner: 'VL',
};

/**
 * A board whose app holds its cards in state, tells the story of each move it is asked for
 * (`heard`), and changes its data for it at once, with `apply`: `applyMove`, or its own when it
 * keeps its columns sorted.
 */
function AnsweringBoard({
  start,
  columns,
  heard,
  apply = applyMove,
  answer,
  ...props
}: Omit<KanbanProps, 'children' | 'onCardMove'> & {
  start: Lanes;
  columns: (lanes: Lanes) => ReactNode;
  heard: (move: KanbanCardMove) => void;
  apply?: (lanes: Lanes, move: KanbanCardMove) => Lanes;
  /** When the app answers: it calls `now` then; at once without it. */
  answer?: (now: () => void) => void;
}) {
  const [lanes, setLanes] = useState(start);
  return (
    <Kanban
      {...props}
      onCardMove={(move) => {
        heard(move);
        const now = () => setLanes((before) => apply(before, move));
        if (answer) answer(now);
        else now();
      }}
    >
      {columns(lanes)}
    </Kanban>
  );
}

/** The deals from the smallest amount up: how the app of a sorted board keeps a column. */
const byAmount = (deals: readonly Deal[]) => [...deals].sort((a, b) => amountOf(a) - amountOf(b));
/** A move as the app of a sorted board makes it: the card goes where its amount puts it. */
function applySorted(lanes: Lanes, move: KanbanCardMove): Lanes {
  const next = applyMove(lanes, move);
  return { ...next, [move.to.column]: byAmount(next[move.to.column] ?? []) };
}

const delay = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

/** A task, then two frames: a sentence that a key asked for has been said, and drawn, by then. */
async function settle() {
  await delay(0);
  await afterLayout();
}

/** The move keys away from Apple systems: Control and Shift with an arrow, held for `times`. */
const moveKeys = (arrow: string, times = 1) =>
  times === 1
    ? `{Control>}{Shift>}{${arrow}}{/Shift}{/Control}`
    : `{Control>}{Shift>}{${arrow}>${times}}{/${arrow}}{/Shift}{/Control}`;

/**
 * Real keys, and whether the board cancelled the last key that went down: the window hears a key
 * after the board. `stop` takes the listener off.
 */
function keysOf(real: RealUserEvent) {
  let cancelled: boolean | null = null;
  const note = (event: KeyboardEvent) => {
    cancelled = event.defaultPrevented;
  };
  window.addEventListener('keydown', note);
  return {
    press: async (keys: string) => {
      cancelled = null;
      await real.keyboard(keys);
      return cancelled;
    },
    stop: () => window.removeEventListener('keydown', note),
  };
}

/**
 * The live region of a board, read by its text: `says` waits until it says `sentence`, and checks
 * that this is the one thing it said since the last check; `saysLast` waits for `sentence` and
 * passes over what was said before it (the sentences of a held key, which a later one may cut);
 * `silent` checks that it said nothing new. A sentence said again is new: the region is emptied
 * first.
 */
function voiceOf(root: Element) {
  const region = root.querySelector<HTMLElement>(':scope > [aria-live="polite"]')!;
  const said: string[] = [];
  let heard = 0;
  const observer = new MutationObserver(() => {
    const text = region.textContent ?? '';
    if (text !== '') said.push(text);
  });
  observer.observe(region, { childList: true, characterData: true, subtree: true });
  return {
    says: async (sentence: string) => {
      await waitFor(() => expect(region.textContent).toBe(sentence), WAIT);
      await expect(said.slice(heard)).toEqual([sentence]);
      heard = said.length;
    },
    saysLast: async (sentence: string) => {
      await waitFor(() => expect(region.textContent).toBe(sentence), WAIT);
      await expect(said.at(-1)).toBe(sentence);
      heard = said.length;
    },
    silent: async () => {
      await settle();
      await expect(said.slice(heard), 'nothing new is said').toEqual([]);
    },
    stop: () => observer.disconnect(),
  };
}

/** The cards that have the mark of a card that has just moved. */
const marked = (root: Element) => all(root, 'li[data-moved]');

/** Where the card with this title stands: the name of its column, and its index there. */
function whereIs(root: Element, title: string) {
  const item = card(root, title);
  const section = item.closest('section.flg-kanban-column')!;
  return {
    column: section.querySelector('.flg-kanban-column-title')?.textContent,
    index: all(section, 'li.flg-kanban-card').indexOf(item),
  };
}

/**
 * That the focus followed the card with this title to `index` of the column `name`, and that the
 * card alone has the mark of a card just moved (spec §3.7).
 */
async function followed(root: Element, title: string, name: string, index: number) {
  await waitFor(() => {
    expect(whereIs(root, title)).toEqual({ column: name, index });
    expect(linkOf(card(root, title))).toHaveFocus();
    expect(marked(root)).toEqual([card(root, title)]);
  }, WAIT);
}

/** That the card with this title is still at `index` of `name`, with the focus and no mark. */
async function stays(root: Element, title: string, name: string, index: number) {
  await settle();
  await expect(whereIs(root, title)).toEqual({ column: name, index });
  await expect(linkOf(card(root, title))).toHaveFocus();
  await expect(marked(root)).toEqual([]);
}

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
      await followed(pipeline, n1, 'Đàm phán', 1);
      await keys.press(moveKeys('ArrowDown'));
      await voice.says(`${n1} đã sang Đàm phán, vị trí 3 trên 4`);
      await keys.press(moveKeys('ArrowDown'));
      await voice.says(`${n1} đã sang Đàm phán, vị trí 4 trên 4`);
      await followed(pipeline, n1, 'Đàm phán', 3);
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
      await followed(pipeline, n1, 'Tiếp cận', 2);
      await keys.press(moveKeys('ArrowRight'));
      await expect(keyMoves).toHaveBeenLastCalledWith({
        card: 'n1',
        from: { column: 'contact', index: 2 },
        to: { column: 'negotiation', index: 2, after: 'n3', before: 'n4' },
      });
      await voice.says(`${n1} đã sang Đàm phán, vị trí 3 trên 4`);
      await followed(pipeline, n1, 'Đàm phán', 2);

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
      await followed(pipeline, 'Website thương mại', 'Tạm dừng', 0);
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
      await followed(pipeline, 'Nâng cấp máy chủ', 'Đàm phán', 3);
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
      await followed(pipeline, 'Nâng cấp máy chủ', 'Đàm phán', 2);

      // The sorted board: ↓ says that it sorts, once for a held key; "Đã ký" refuses "Nâng cấp
      // máy chủ" with the app's reason; and → puts "Gia hạn hợp đồng 2027" where the app sorts it.
      voice.stop();
      const sortedVoice = voiceOf(sorted);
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
      await followed(sorted, n1, 'Đã ký', 2);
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
    let first: Element | null = null;
    try {
      // A move answered in a view transition: the end only.
      await lateFont();
      vtLink(n1).focus();
      await real.keyboard(moveKeys('ArrowRight'));
      await followed(transitions, n1, 'Đã chốt', 0);
      if (chromium) await expect(started, 'the move ran as a view transition').toHaveLength(1);

      // Delete, with which the app removes the card that has the focus.
      await lateFont();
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
        await followed(root, n1, 'Đàm phán', 3);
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
      await followed(root, n1, 'Chốt thắng', 0);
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
      await followed(root, 'Nâng cấp máy chủ', 'Đàm phán', 1);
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
    await followed(root, n1, 'Đàm phán', 1);
    await waitFor(() => expect(marked(root)).toEqual([]), WAIT);
    await real.keyboard(moveKeys('ArrowRight'));
    await expect(askedMoves).toHaveBeenLastCalledWith({
      card: 'n1',
      from: { column: 'negotiation', index: 1 },
      to: { column: 'won', index: 1, after: 'w1', before: 'w2' },
    });
    await confirm();
    await followed(root, n1, 'Chốt thắng', 1);
    await expect(askedMoves).toHaveBeenCalledTimes(2);
  },
};

// ---------------------------------------------------------------------------------------------------
// Dragging, in the real engines (spec §3.4, §3.7, §3.10; §7 layers 2 and 3). Vitest's userEvent has
// no press that stays down, so a drag that a play holds is made of pointer events the browser does
// not know, of the pointer `HELD`: the board follows a pointer of any id the same, and the layout,
// the styles and the scrolling are the browser's. No real input has that id. A real hover moves
// the real mouse with no button down, which would end a drag of the real mouse's own pointer. What
// only real input shows is real: a drop (`real.dragAndDrop`), the click that it must not make and
// the text that it must not select, and the hover and the wheel that come while a drag is held.

/** The pointer of a drag that a play holds. */
const HELD = 7;

/** A `beforeEach`: a drag that the play left held is cancelled when the story goes. */
const letGo = () => () => {
  document.dispatchEvent(
    new PointerEvent('pointercancel', { bubbles: true, pointerId: HELD, isPrimary: true }),
  );
};

interface Point {
  x: number;
  y: number;
}

/** The middle of the box of `element`, in client coordinates. */
const centreOf = (element: Element): Point => ({ x: middleX(element), y: middle(element) });

/** A drag held by the pointer `HELD`. */
interface HeldDrag {
  /** Whether the board cancelled the press. */
  pressCancelled: boolean;
  /**
   * Moves the pointer to `point`, and waits for two frames: the board draws a move in the next one.
   * Resolves to whether the move went uncancelled.
   */
  to: (point: Point) => Promise<boolean>;
  /** Lets go of the button where the pointer is: a drop. */
  up: () => void;
  /** The browser takes the pointer back (`pointercancel`). */
  cancel: () => void;
}

/**
 * Presses `element` at `at` with the pointer `HELD`: a mouse, which sends its `mousedown` after the
 * `pointerdown` as a browser does, or a finger, which sends none.
 */
function pressHeld(
  element: Element,
  type: 'mouse' | 'touch' = 'mouse',
  at: Point = centreOf(element),
): HeldDrag {
  let point = at;
  const send = (target: EventTarget, name: string) =>
    target.dispatchEvent(
      new PointerEvent(name, {
        bubbles: true,
        cancelable: true,
        composed: true,
        pointerId: HELD,
        isPrimary: true,
        pointerType: type,
        button: 0,
        buttons: name === 'pointerup' || name === 'pointercancel' ? 0 : 1,
        clientX: point.x,
        clientY: point.y,
      }),
    );
  const pressCancelled = !send(element, 'pointerdown');
  if (type === 'mouse') {
    element.dispatchEvent(
      new MouseEvent('mousedown', {
        bubbles: true,
        cancelable: true,
        composed: true,
        button: 0,
        buttons: 1,
        clientX: point.x,
        clientY: point.y,
      }),
    );
  }
  return {
    pressCancelled,
    to: async (next) => {
      point = next;
      const kept = send(document, 'pointermove');
      await afterLayout();
      return kept;
    },
    up: () => void send(document, 'pointerup'),
    cancel: () => void send(document, 'pointercancel'),
  };
}

/** Waits until the board shows that a card is dragged, and for the frame that draws it. */
async function lifted(root: HTMLElement) {
  await waitFor(() => expect(root).toHaveAttribute('data-dragging'), WAIT);
  await afterLayout();
}

/** The popover of a board, which holds the floating card of a drag. */
const popoverOf = (root: Element) => root.querySelector<HTMLElement>(':scope > .flg-kanban-drag')!;
/** The floating card of a drag: the copy of the card in the popover of its board. */
const floatingOf = (root: Element) =>
  popoverOf(root).querySelector<HTMLElement>(':scope > [data-floating]');
/** The animations of `element`, out of all that the page runs. */
const animationsOf = (element: Element | null) =>
  document
    .getAnimations()
    .filter((animation) => (animation.effect as KeyframeEffect | null)?.target === element);

/** Waits for the end of a drag: the floating card has landed (no animation of it runs) and gone. */
async function landed(root: HTMLElement) {
  const copy = floatingOf(root);
  await waitFor(() => {
    expect(root).not.toHaveAttribute('data-dragging');
    expect(animationsOf(copy)).toEqual([]);
    expect(floatingOf(root)).toBeNull();
    expect(popoverOf(root).matches(':popover-open')).toBe(false);
  }, WAIT);
}

/** The alpha of a computed colour, in whichever syntax the engine writes it. */
function alphaOf(color: string): number {
  if (color === 'transparent') return 0;
  const slash = /\/\s*([\d.]+)(%?)\s*\)$/.exec(color);
  if (slash) return Number(slash[1]) / (slash[2] === '%' ? 100 : 1);
  const rgba = /^rgba\(([^)]*)\)$/.exec(color);
  return rgba ? Number(rgba[1]!.split(',')[3]) : 1;
}

/** `point` from the top left corner of the padding box of `element`, as Playwright places it. */
const relativeTo = (element: Element, point: Point) => ({
  x: point.x - box(element).left - element.clientLeft,
  y: point.y - box(element).top - element.clientTop,
});

/** A real drag of `item`, pressed at its middle and let go at `point`, over `target`. */
async function dropAt(real: RealUserEvent, item: Element, target: Element, point: Point) {
  await real.dragAndDrop(item, target, { targetPosition: relativeTo(target, point) });
}

/**
 * Where the pointer puts the slot at `index` of the open column `section` (spec §3.4, step 4): half
 * way between the middles of the cards on either side of the place, across the middle of the
 * column. The list is the one without `dragged`, where a card after it stands higher by its height
 * and the gap of 8px. Measured at rest, before the press: a drag shifts the cards.
 */
function slotPoint(section: HTMLElement, index: number, dragged?: HTMLElement): Point {
  const items = all(section, 'ol.flg-kanban-cards > li.flg-kanban-card');
  const from = dragged ? items.indexOf(dragged) : -1;
  const lift = from < 0 ? 0 : box(dragged!).height + 8;
  const middles = items
    .filter((item) => item !== dragged)
    .map((item) => middle(item) - (from >= 0 && items.indexOf(item) > from ? lift : 0));
  const list = box(section.querySelector('ol.flg-kanban-cards')!);
  const above = index === 0 ? list.top : middles[index - 1]!;
  const below = index === middles.length ? above + 48 : middles[index]!;
  return { x: middleX(section), y: (above + below) / 2 };
}

/**
 * Counts the drags that start on the page, as they start: each marks `<html>` with the cursor of a
 * drag, at once, before its board renders.
 */
function dragsSeen() {
  const records: MutationRecord[] = [];
  const observer = new MutationObserver((list) => records.push(...list));
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['data-flg-kanban-cursor'],
    attributeOldValue: true,
  });
  return {
    count: () => {
      records.push(...observer.takeRecords());
      return records.filter((record) => record.oldValue === null).length;
    },
    stop: () => observer.disconnect(),
  };
}

/**
 * The click guard of a play that presses links (a play does not navigate): each `click` that comes
 * up to the window is noted and cancelled. The click of a drag, which the board stops, never does.
 */
function clicksOf() {
  const heard: EventTarget[] = [];
  const note = (event: MouseEvent) => {
    if (event.target) heard.push(event.target);
    event.preventDefault();
  };
  window.addEventListener('click', note);
  return { heard, stop: () => window.removeEventListener('click', note) };
}

/** Runs `run` in a window of `width` × `height` where the story tests can set it, else as it is. */
async function atSize(width: number, height: number, run: () => Promise<void>) {
  const ran = await withViewport(async (viewport) => {
    await viewport.set(width, height);
    await run();
    return true;
  });
  if (ran !== true) await run();
}

/**
 * Waits frame by frame until `done` holds, for `ms` at most: a scroller moves in each frame, so the
 * play catches it where it is, however late a timer would come on a slow runner.
 */
async function frameUntil(done: () => boolean, what: string, ms = 5000) {
  const end = performance.now() + ms;
  while (!done()) {
    if (performance.now() > end) throw new Error(`Not within ${ms} ms: ${what}.`);
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
}

/** A duration of the theme, `ms` or `s`, in milliseconds. */
const msOf = (value: string) => Number.parseFloat(value) * (value.trim().endsWith('ms') ? 1 : 1000);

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
