import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { expect, fn, waitFor } from 'storybook/test';
import { MoreIcon } from '../../../.storybook/icons';
import { withViewport } from '../../../.storybook/viewport';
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
import { Kanban, KanbanCard, KanbanColumn } from './Kanban';
import type { KanbanCardProps, KanbanLabels, KanbanProps } from './Kanban';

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
