import type { KanbanTone } from '../../index';

// The deals of the sales pipeline, and what the app does with them: amounts, dates, the filter and
// the moves. No React here.

export type StageId = 'prospect' | 'contact' | 'negotiation' | 'won' | 'lost';
export type OwnerId = 'TB' | 'LH' | 'PH' | 'VL';

export interface DealActivity {
  id: string;
  time: string;
  title: string;
  tone?: 'accent' | 'success' | 'danger';
  note?: string;
}

export interface Deal {
  id: string;
  title: string;
  company: string;
  /** In dong. */
  amount: number;
  stage: StageId;
  owner: OwnerId;
  /** The day it should close, `YYYY-MM-DD`. */
  due?: string;
  /** A signed deal does not move. */
  signedOn?: string;
  priority?: boolean;
  negotiated?: boolean;
  lostReason?: string;
  /** The newest first. */
  activities: readonly DealActivity[];
}

export interface Stage {
  id: StageId;
  title: string;
  tone: KanbanTone;
  limit?: number;
  collapsed?: boolean;
}

/** Where a deal is, told by its neighbours in the stage. */
export interface DealPlace {
  stage: StageId;
  after: string | null;
  before: string | null;
}

export interface DealFilter {
  query: string;
  owner: OwnerId | 'all';
}

/** The data are of 14 November 2026: an app reads the clock. */
export const EXAMPLE_TODAY = '2026-11-14';
export const EXAMPLE_NOW = '2026-11-14T12:00:00+07:00';
export const EXAMPLE_ZONE = 'Asia/Ho_Chi_Minh';

export const STAGES: readonly Stage[] = [
  { id: 'prospect', title: 'Tiềm năng', tone: 'neutral' },
  { id: 'contact', title: 'Tiếp cận', tone: 'neutral' },
  { id: 'negotiation', title: 'Đàm phán', tone: 'accent', limit: 3 },
  { id: 'won', title: 'Chốt thắng', tone: 'success' },
  { id: 'lost', title: 'Chốt thua', tone: 'danger', collapsed: true },
];

export const OWNERS: Readonly<Record<OwnerId, string>> = {
  TB: 'Trần Quốc Bảo',
  LH: 'Lê Thu Hà',
  PH: 'Phạm Gia Huy',
  VL: 'Võ Ngọc Lan',
};

export const LOST_REASONS: readonly string[] = [
  'Giá cao hơn đối thủ',
  'Khách hoãn dự án',
  'Không đủ ngân sách',
  'Chọn nhà cung cấp khác',
  'Khác',
];

/** A deal with its activities: those given, the newest first, then the day it was made. */
const deal = (
  fields: Omit<Deal, 'activities'>,
  created: string,
  later: readonly DealActivity[] = [],
): Deal => ({
  ...fields,
  activities: [
    ...later,
    { id: `${fields.id}-created`, time: `${created}:00+07:00`, title: 'Tạo deal', tone: 'success' },
  ],
});

/** In the order of the table rows: within a stage, that is the order of the column. */
export const INITIAL_DEALS: readonly Deal[] = [
  deal(
    {
      id: 'p1',
      title: 'Phần mềm kế toán',
      company: 'Công ty CP Minh Long',
      amount: 85_000_000,
      stage: 'prospect',
      owner: 'PH',
      due: '2026-11-30',
    },
    '2026-11-02T09:00',
  ),
  deal(
    {
      id: 'p2',
      title: 'Thiết bị văn phòng',
      company: 'Hoà Bình Group',
      amount: 240_000_000,
      stage: 'prospect',
      owner: 'VL',
      due: '2026-12-15',
    },
    '2026-11-04T10:30',
  ),
  deal(
    {
      id: 'p3',
      title: 'Đào tạo nhân sự',
      company: 'Sao Việt Academy',
      amount: 60_000_000,
      stage: 'prospect',
      owner: 'PH',
    },
    '2026-11-06T14:00',
  ),
  deal(
    {
      id: 'p4',
      title: 'Camera an ninh',
      company: 'Khách sạn Biển Xanh',
      amount: 400_000_000,
      stage: 'prospect',
      owner: 'TB',
      due: '2026-12-05',
    },
    '2026-11-09T08:45',
  ),
  deal(
    {
      id: 'c1',
      title: 'Gói CRM 50 người dùng',
      company: 'Đại Dương Logistics',
      amount: 450_000_000,
      stage: 'contact',
      owner: 'VL',
      due: '2026-11-28',
    },
    '2026-10-20T09:15',
  ),
  deal(
    {
      id: 'c2',
      title: 'Bảo trì hệ thống 2027',
      company: 'Cảng Tân Thuận',
      amount: 180_000_000,
      stage: 'contact',
      owner: 'TB',
      due: '2026-11-10',
    },
    '2026-10-15T15:00',
  ),
  deal(
    {
      id: 'n1',
      title: 'Gia hạn hợp đồng 2027',
      company: 'Công ty TNHH An Phát',
      amount: 1_200_000_000,
      stage: 'negotiation',
      owner: 'TB',
      due: '2026-11-20',
      priority: true,
      negotiated: true,
    },
    '2026-11-05T08:30',
    [
      { id: 'n1-call', time: '2026-11-14T09:15:00+07:00', title: 'Cuộc gọi với Nguyễn Minh Anh' },
      { id: 'n1-email', time: '2026-11-13T16:20:00+07:00', title: 'Email: Báo giá gia hạn 2027' },
    ],
  ),
  deal(
    {
      id: 'n2',
      title: 'Nâng cấp máy chủ',
      company: 'Ngân hàng Phương Nam',
      amount: 2_300_000_000,
      stage: 'negotiation',
      owner: 'LH',
      due: '2026-11-30',
      negotiated: true,
    },
    '2026-10-08T10:00',
  ),
  deal(
    {
      id: 'n3',
      title: 'Bản quyền Office 365',
      company: 'Trường Quốc tế Á Châu',
      amount: 320_000_000,
      stage: 'negotiation',
      owner: 'PH',
      due: '2026-11-25',
      negotiated: true,
    },
    '2026-10-12T11:20',
  ),
  deal(
    {
      id: 'n4',
      title: 'Tủ điện công nghiệp',
      company: 'Nhà máy Đức Thành',
      amount: 760_000_000,
      stage: 'negotiation',
      owner: 'VL',
      due: '2026-12-02',
      negotiated: true,
    },
    '2026-10-18T13:40',
  ),
  deal(
    {
      id: 'w1',
      title: 'Hệ thống chấm công',
      company: 'Siêu thị Mai Linh',
      amount: 150_000_000,
      stage: 'won',
      owner: 'LH',
      signedOn: '2026-11-12',
      negotiated: true,
    },
    '2026-09-22T09:30',
  ),
  deal(
    {
      id: 'w2',
      title: 'Website thương mại',
      company: 'Thời trang Cỏ May',
      amount: 95_000_000,
      stage: 'won',
      owner: 'PH',
      signedOn: '2026-11-09',
      negotiated: true,
    },
    '2026-09-30T16:00',
  ),
  deal(
    {
      id: 'l1',
      title: 'Phần mềm bán hàng',
      company: 'Cửa hàng Thiên Phú',
      amount: 120_000_000,
      stage: 'lost',
      owner: 'PH',
      lostReason: 'Giá cao hơn đối thủ',
      negotiated: true,
    },
    '2026-09-14T10:00',
  ),
  deal(
    {
      id: 'l2',
      title: 'Máy in văn phòng',
      company: 'Văn phòng luật Hồng Đức',
      amount: 45_000_000,
      stage: 'lost',
      owner: 'VL',
      lostReason: 'Khách hoãn dự án',
      negotiated: true,
    },
    '2026-09-18T11:00',
  ),
  deal(
    {
      id: 'l3',
      title: 'Gói bảo hành 2026',
      company: 'Bệnh viện Tâm An',
      amount: 210_000_000,
      stage: 'lost',
      owner: 'TB',
      lostReason: 'Chọn nhà cung cấp khác',
      negotiated: true,
    },
    '2026-09-25T14:30',
  ),
  deal(
    {
      id: 'l4',
      title: 'Màn hình LED',
      company: 'Trung tâm Hội nghị Sông Hàn',
      amount: 530_000_000,
      stage: 'lost',
      owner: 'LH',
      lostReason: 'Không đủ ngân sách',
      negotiated: true,
    },
    '2026-10-01T09:00',
  ),
  deal(
    {
      id: 'l5',
      title: 'Tổng đài IP',
      company: 'Công ty Vận tải Bắc Nam',
      amount: 95_000_000,
      stage: 'lost',
      owner: 'PH',
      lostReason: 'Giá cao hơn đối thủ',
      negotiated: true,
    },
    '2026-10-05T15:30',
  ),
];

/** `1.200.000.000 ₫`, on a card. A plain space: the currency style puts a no-break one. */
export const moneyFull = (amount: number): string =>
  `${new Intl.NumberFormat('vi-VN').format(amount)} ₫`;

/**
 * The total of a column: "785 tr ₫" in millions, and "4,58 tỷ ₫" once that rounds to a thousand
 * millions or more, so 999.6 million is "1,00 tỷ ₫" and never "1000 tr ₫".
 */
export function moneyShort(amount: number): string {
  if (amount === 0) return '0 ₫';
  const millions = Math.round(amount / 1e6);
  return millions >= 1000
    ? `${(Math.round(amount / 1e7) / 100).toFixed(2).replace('.', ',')} tỷ ₫`
    : `${millions} tr ₫`;
}

/** `2026-11-20` as `20/11`. */
export const dayMonth = (date: string): string => `${date.slice(8, 10)}/${date.slice(5, 7)}`;

/** The days from one `YYYY-MM-DD` to another. */
export const daysBetween = (from: string, to: string): number =>
  Math.round((Date.parse(to) - Date.parse(from)) / 86_400_000);

/** Without case and accents; `đ` has no decomposition, so it is replaced by hand. */
const fold = (text: string) =>
  text.toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd');

export const matchesFilter = (deal: Deal, filter: DealFilter): boolean =>
  (filter.owner === 'all' || deal.owner === filter.owner) &&
  fold(deal.title).includes(fold(filter.query));

export function placeOf(deals: readonly Deal[], id: string): DealPlace | null {
  const deal = deals.find((other) => other.id === id);
  if (!deal) return null;
  const column = deals.filter((other) => other.stage === deal.stage);
  const at = column.indexOf(deal);
  return {
    stage: deal.stage,
    after: column[at - 1]?.id ?? null,
    before: column[at + 1]?.id ?? null,
  };
}

/**
 * The deals with one moved: just after `after`, else just before `before`. With neither in the
 * stage, it goes to the end of the stage if it was last there (`before` is `null`), else to its
 * start; and to the end of the list if the stage has no deal. A neighbour counts only while it is
 * in `place.stage`: one that has left it since (a deal put back after a failed save, whose
 * neighbour moved meanwhile) is passed over. Keys and not an index, so a move on a filtered board
 * lands right among the deals it does not show. Every other deal keeps its object.
 */
export function placeDeal(
  deals: readonly Deal[],
  id: string,
  place: DealPlace,
  change?: Partial<Omit<Deal, 'id' | 'stage'>>,
): Deal[] {
  const taken = deals.find((deal) => deal.id === id);
  if (!taken) return [...deals];
  const rest = deals.filter((deal) => deal !== taken);
  // A neighbour counts only while it is still in the stage.
  const inStage = (other: string | null) =>
    rest.findIndex((deal) => deal.id === other && deal.stage === place.stage);
  const after = inStage(place.after);
  let at = after < 0 ? inStage(place.before) : after + 1;
  if (at < 0 && place.after !== null && place.before === null) {
    // It was last, and the deal before it has left: it goes back to the end of the stage.
    const last = rest.findLastIndex((deal) => deal.stage === place.stage);
    at = last < 0 ? rest.length : last + 1;
  }
  if (at < 0) at = rest.findIndex((deal) => deal.stage === place.stage);
  if (at < 0) at = rest.length;
  rest.splice(at, 0, { ...taken, ...change, stage: place.stage });
  return rest;
}
