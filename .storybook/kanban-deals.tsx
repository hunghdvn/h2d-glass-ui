// The data, the boards and the words that the story files of Kanban share: the decorators and the
// parameters of their `meta`, the deals of the mockups and the apps that move them. Here, and not in a
// story file, so that the story files read one copy.

import type { Decorator } from '@storybook/react-vite';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Avatar } from '../src/components/avatar/Avatar';
import { Badge } from '../src/components/badge/Badge';
import { Button } from '../src/components/button/Button';
import { IconButton } from '../src/components/icon-button/IconButton';
import { Kanban, KanbanCard, KanbanColumn } from '../src/components/kanban/Kanban';
import type {
  KanbanCardMove,
  KanbanCardProps,
  KanbanLabels,
  KanbanProps,
} from '../src/components/kanban/Kanban';
import { AlertCircleIcon, CalendarIcon, CheckIcon, PlusIcon } from '../src/internal/icons';
import { MoreIcon } from './icons';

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

/** The CSS of the mockups on every story of Kanban. */
export const kanbanDecorators: Decorator[] = [
  (Story) => (
    <>
      <style>{STORY_CSS}</style>
      <Story />
    </>
  ),
];

export const kanbanParameters = {
  // Every word of a story is in a landmark, as on a page: each column is a region with a name of
  // its own, the bar of the phone is a banner, and each board is in the `main` of its frame. A
  // board needs one: axe takes the name of the board (a group) for content of its own, which no
  // column holds.
  a11y: { config: { rules: [{ id: 'region', enabled: true }] } },
};

/** The words of the mockups, in Vietnamese. */
export const VI: Partial<KanbanLabels> = {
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

export const vi = { locale: 'vi-VN', labels: VI } satisfies Partial<KanbanProps>;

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

export const person = (who: Initials) => <Avatar size="sm" alt={PEOPLE[who]} fallback={who} />;

/** A date in the meta row: a plain `span` with an icon, which the library styles. */
export const day = (text: string) => (
  <span>
    <CalendarIcon />
    {text}
  </span>
);

export const signed = (text: string) => (
  <span>
    <CheckIcon />
    {text}
  </span>
);

/** The colours of an overdue or waiting mark are the app's (KC1 `.mk-danger`, `.mk-warn`). */
export const OVERDUE = (
  <span style={{ color: 'var(--flg-danger)', fontWeight: 500 }}>
    <AlertCircleIcon />
    10/11 · Quá hạn 4 ngày
  </span>
);

export interface Deal {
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
export const dealMeta = (amount: string, when: ReactNode) => (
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
export const dealCard = (deal: Deal, extra?: Partial<KanbanCardProps>) => (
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

export const PROSPECT: Deal[] = [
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

export const CONTACT: Deal[] = [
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

export const NEGOTIATION: Deal[] = [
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

export const WON: Deal[] = [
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

export const LOST = [
  'Phần mềm bán hàng',
  'Máy in văn phòng',
  'Gói bảo hành 2026',
  'Màn hình LED',
  'Tổng đài IP',
];

/** The app's buttons at the head of a column of deals, before the collapse button. */
export const dealActions = (column: string) => (
  <>
    <IconButton variant="ghost" size="sm" aria-label="Thêm deal">
      <PlusIcon />
    </IconButton>
    <IconButton variant="ghost" size="sm" aria-label={`Thao tác cột ${column}`}>
      <MoreIcon />
    </IconButton>
  </>
);

export const ADD_DEAL = (
  <Button variant="ghost" size="sm">
    <PlusIcon />
    Thêm deal
  </Button>
);

export type Lanes = Record<string, Deal[]>;

/** The lanes after the move: the card leaves its place and is inserted where `to` says. */
export function applyMove(lanes: Lanes, move: KanbanCardMove): Lanes {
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
export function MovingBoard({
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

export const dealColumn = (
  value: string,
  title: string,
  deals: Deal[],
  extra?: Partial<React.ComponentProps<typeof KanbanColumn>>,
) => (
  <KanbanColumn key={value} value={value} title={title} {...extra}>
    {deals.map((deal) => dealCard(deal))}
  </KanbanColumn>
);

/** The amount of a deal, as a number. */
const amountOf = (deal: Deal) => Number(deal.amount.replace(/\D/g, ''));

/**
 * The total of a lane as a column summary writes it: "4,58 tỷ ₫" from a billion up, "245 tr ₫"
 * below. A board that moves cards works it out from its lanes, as an app does, so it follows a move.
 */
export function totalOf(deals: readonly Deal[]): string {
  const sum = deals.reduce((all, deal) => all + amountOf(deal), 0);
  return sum >= 1e9
    ? `${(Math.round(sum / 1e7) / 100).toFixed(2).replace('.', ',')} tỷ ₫`
    : `${Math.round(sum / 1e6)} tr ₫`;
}

/** The five columns of KB1; "Tiềm năng" does not take a card (the menu says so). */
export const refuseProspect: NonNullable<KanbanProps['canMove']> = (_card, _from, to) =>
  to !== 'prospect';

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
export const dragColumns = (lanes: Lanes) =>
  Object.entries(lanes).map(([value, deals]) => {
    const { title, extra } = DRAG_COLUMNS[value]!;
    return dealColumn(value, title, deals, {
      summary: value === 'lost' ? undefined : totalOf(deals),
      actions: dealActions(title),
      footer: ADD_DEAL,
      ...extra,
    });
  });

/** The lost deals as data, for a board that holds its cards in state; their column is collapsed. */
export const LOST_DEALS: Deal[] = LOST.map((title, at) => ({
  value: `l${at + 1}`,
  title,
  company: 'Đã đóng',
  amount: '0 ₫',
  owner: 'TB',
}));

/**
 * A board whose app holds its cards in state, tells the story of each move it is asked for
 * (`heard`), and changes its data for it at once, with `apply`: `applyMove`, or its own when it
 * keeps its columns sorted.
 */
export function AnsweringBoard({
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
export const byAmount = (deals: readonly Deal[]) =>
  [...deals].sort((a, b) => amountOf(a) - amountOf(b));

/** A move as the app of a sorted board makes it: the card goes where its amount puts it. */
export function applySorted(lanes: Lanes, move: KanbanCardMove): Lanes {
  const next = applyMove(lanes, move);
  return { ...next, [move.to.column]: byAmount(next[move.to.column] ?? []) };
}
