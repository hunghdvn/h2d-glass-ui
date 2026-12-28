import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { expect, waitFor } from 'storybook/test';
import { holdTimeouts, movableClock, onClock } from '../../../.storybook/clock';
import { restoreEmulatedMedia } from '../../../.storybook/emulated-media';
import { realUserEvent, realUserEventFor } from '../../../.storybook/real-input';
import { afterLayout } from '../../../.storybook/viewport';
import {
  AlertCircleIcon,
  ArrowIcon,
  CalendarIcon,
  FileIcon,
  MoreVerticalIcon,
  PlusIcon,
  strokeIcon,
} from '../../internal/icons';
import { NOW_TICK_MS } from '../../internal/use-now';
import { Avatar } from '../avatar/Avatar';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card/Card';
import { IconButton } from '../icon-button/IconButton';
import { Timeline, TimelineItem } from './Timeline';
import type { TimelineLabels, TimelineProps } from './Timeline';

/**
 * What the content of the mockup draws with classes of its own (`.mk-tl-verb`, `.mk-tl-muted`,
 * `.mk-tl-file`): the content of the app, not of the library. And the title of a Timeline set
 * on the page, as TL3 sets it (`.mk-title`).
 */
const STORY_CSS = `
.story-tl-verb { font-weight: var(--flg-weight-regular); }
.story-tl-muted { color: var(--flg-text-muted); }
.story-tl-file {
  display: inline-flex; align-items: center; gap: 6px; margin-top: 8px;
  padding: 4px 10px 4px 8px; border: 1px solid var(--flg-control-border);
  border-radius: var(--flg-radius-md); background: var(--flg-control-bg-secondary);
  color: var(--flg-text); font-size: var(--flg-text-xs); font-weight: var(--flg-weight-medium);
  line-height: 1.3; text-decoration: none;
}
.story-tl-file svg { flex: none; width: 14px; height: 14px; color: var(--flg-text-muted); }
.story-tl-file span { color: var(--flg-text-muted); font-weight: var(--flg-weight-regular); }
.story-tl-page { display: flex; flex-direction: column; gap: 12px; font-family: var(--flg-font-sans); }
.story-tl-title {
  margin: 0; color: var(--flg-text);
  font: var(--flg-weight-semibold) var(--flg-text-md) var(--flg-font-sans);
}
`;

const meta = {
  title: 'Components/Timeline',
  component: Timeline,
  // The stories write each Timeline out, so the controls have nothing to drive.
  args: { children: null },
  decorators: [
    (Story) => (
      <>
        <style>{STORY_CSS}</style>
        <Story />
      </>
    ),
  ],
} satisfies Meta<typeof Timeline>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The words of the mockup, in Vietnamese. */
const VI: Partial<TimelineLabels> = {
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  tomorrow: 'Ngày mai',
  upcoming: 'Sắp tới',
  upcomingItem: 'Sắp diễn ra:',
};

/** Saturday 14 November 2026 at noon in Hồ Chí Minh City, the day of the mockup. */
const vi = {
  locale: 'vi-VN',
  labels: VI,
  now: '2026-11-14T12:00:00+07:00',
  timeZone: 'Asia/Ho_Chi_Minh',
} satisfies Partial<TimelineProps>;

/** The icons of the kinds of activity: the app's own, drawn as the mockup draws them. */
const PhoneIcon = () => (
  <svg {...strokeIcon}>
    <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z" />
  </svg>
);
const MailIcon = () => (
  <svg {...strokeIcon}>
    <rect x="2" y="4" width="20" height="16" rx="2" />
    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
  </svg>
);
const LogInIcon = () => (
  <svg {...strokeIcon}>
    <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
    <path d="m10 17 5-5-5-5" />
    <path d="M15 12H3" />
  </svg>
);
const FileCheckIcon = () => (
  <svg {...strokeIcon}>
    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
    <path d="M14 2v6h6" />
    <path d="m9 15 2 2 4-4" />
  </svg>
);
const TrendingUpIcon = () => (
  <svg {...strokeIcon}>
    <path d="m22 7-8.5 8.5-5-5L2 17" />
    <path d="M16 7h6v6" />
  </svg>
);
const SwapIcon = () => (
  <svg {...strokeIcon}>
    <path d="m16 3 4 4-4 4" />
    <path d="M20 7H4" />
    <path d="m8 21-4-4 4-4" />
    <path d="M4 17h16" />
  </svg>
);

const MoreButton = () => (
  <IconButton variant="ghost" size="sm" aria-label="Thao tác khác">
    <MoreVerticalIcon />
  </IconButton>
);

/** The activity of the deal of the mockup (TL1–3 (a)), newest first. */
const crm = {
  meeting: (
    <TimelineItem
      key="meeting"
      upcoming
      icon={<CalendarIcon />}
      title="Hẹn gặp Công ty TNHH An Phát"
      time="2026-11-16T14:30:00+07:00"
      meta="Trần Quốc Bảo · Tại văn phòng An Phát"
    />
  ),
  stage: (
    <TimelineItem
      key="stage"
      tone="accent"
      icon={<ArrowIcon direction="right" />}
      title={
        <>
          Trần Quốc Bảo <span className="story-tl-verb">chuyển giai đoạn</span>{' '}
          <strong>Tiếp cận → Đàm phán</strong>
        </>
      }
      time="2026-11-14T10:42:00+07:00"
    />
  ),
  call: (
    <TimelineItem
      key="call"
      icon={<PhoneIcon />}
      title="Cuộc gọi với Nguyễn Minh Anh"
      time="2026-11-14T09:15:00+07:00"
      meta="12 phút · Gọi đi"
      end={<MoreButton />}
    >
      <p>Khách muốn giảm 5% nếu ký 2 năm. Gửi lại báo giá trước thứ Hai.</p>
    </TimelineItem>
  ),
  email: (
    <TimelineItem
      key="email"
      icon={<MailIcon />}
      title="Email: Báo giá gia hạn 2027"
      time="2026-11-13T16:20:00+07:00"
      meta="Gửi tới minhanh@anphat.vn"
    >
      <p className="story-tl-muted">
        Kính gửi chị Minh Anh, Lumen gửi chị báo giá gia hạn hợp đồng năm 2027 cho 120 tài khoản,
        đơn giá giữ nguyên như năm 2026. Nếu ký 2 năm, bên em áp dụng thêm ưu đãi như đã trao đổi
        qua điện thoại…
      </p>
      <a className="story-tl-file" href="#bao-gia-2027">
        <FileIcon />
        BaoGia_2027.pdf<span>· 284 KB</span>
      </a>
    </TimelineItem>
  ),
  note: (
    <TimelineItem
      key="note"
      icon={<Avatar alt="" fallback="LH" />}
      title={
        <>
          Lê Thu Hà <span className="story-tl-verb">thêm ghi chú</span>
        </>
      }
      time="2026-11-13T11:05:00+07:00"
    >
      <p>
        Khách đang so sánh với gói của đối thủ (rẻ hơn khoảng 8%).
        <br />
        Nên nhấn mạnh hỗ trợ 24/7 và phần tích hợp chấm công làm riêng cho An Phát.
        <br />
        Chị Minh Anh cần trình giám đốc duyệt trước 20/11.
      </p>
    </TimelineItem>
  ),
  deal: (
    <TimelineItem
      key="deal"
      tone="success"
      icon={<PlusIcon />}
      title="Tạo deal Gia hạn hợp đồng 2027 — 1.200.000.000 ₫"
      time="2026-11-05T08:30:00+07:00"
    />
  ),
};
const CRM = [crm.meeting, crm.stage, crm.call, crm.email, crm.note, crm.deal];
/** (d): the first four items. */
const CRM_PHONE = [crm.meeting, crm.stage, crm.call, crm.email];
/** (b): the call, whose "…" has the keyboard focus, and the email under the pointer. */
const CRM_SLICE = [crm.call, crm.email];

/** The career of the employee of the mockup (TL1–3 (c)), oldest first, dates only. */
const HRM = [
  <TimelineItem
    key="join"
    tone="success"
    icon={<LogInIcon />}
    title="Vào làm — Nhân viên kinh doanh"
    time="2021-03-03"
    meta="Phòng Kinh doanh · Hợp đồng 12 tháng"
  />,
  <TimelineItem
    key="contract"
    icon={<FileCheckIcon />}
    title="Ký hợp đồng không xác định thời hạn"
    time="2023-03-03"
    meta="Hợp đồng lao động 0142/2023/HĐLĐ"
  />,
  <TimelineItem
    key="promotion"
    tone="accent"
    icon={<TrendingUpIcon />}
    title="Thăng chức Trưởng nhóm"
    time="2024-07-01"
    meta="Quyết định 118/QĐ-NS"
  />,
  <TimelineItem
    key="transfer"
    tone="warning"
    icon={<SwapIcon />}
    title="Điều chuyển sang Kinh doanh miền Nam"
    time="2026-09-01"
    meta="Quyết định 342/QĐ-NS · Quản lý: Trần Quốc Bảo"
  />,
];

const DEAL = 'Deal “Gia hạn hợp đồng 2027” · Công ty TNHH An Phát';

/** A Card of the mockup: `rail` and `gutter` have no glass of their own, so they sit in one. */
function InCard({
  id,
  width,
  title,
  description,
  children,
}: {
  id: string;
  width: number;
  title?: string;
  description?: string;
  children: ReactNode;
}) {
  return (
    <Card data-testid={id} style={{ width }}>
      {title === undefined ? null : (
        <CardHeader>
          <CardTitle>{title}</CardTitle>
          {description === undefined ? null : <CardDescription>{description}</CardDescription>}
        </CardHeader>
      )}
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/** `cards` straight on the page, under a title of the page (TL3). */
function OnPage({
  id,
  width,
  title,
  children,
}: {
  id: string;
  width: number;
  title?: string;
  children: ReactNode;
}) {
  return (
    <div data-testid={id} className="story-tl-page" style={{ width }}>
      {title === undefined ? null : <h3 className="story-tl-title">{title}</h3>}
      {children}
    </div>
  );
}

/** A column of 640px: (c) over (b), 20px apart. */
function Column({ children }: { children: ReactNode }) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: 640 }}>{children}</div>
  );
}

const part = (root: Element, id: string) =>
  root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const all = (root: Element, selector: string) =>
  Array.from(root.querySelectorAll<HTMLElement>(selector));
const css = (element: Element, pseudo?: string) => getComputedStyle(element, pseudo);
const box = (element: Element) => element.getBoundingClientRect();
const size = (element: Element) => [box(element).width, box(element).height];
const itemsOf = (root: Element) => all(root, '.flg-timeline-item');
const itemTitled = (root: Element, start: string) =>
  itemsOf(root).find((item) =>
    item.querySelector('.flg-timeline-title')!.textContent!.includes(start),
  )!;
/** The harness hovers this item (`data-visual-hover`); an item takes no attribute of the app's. */
const hoverItem = (root: Element, start: string) =>
  itemTitled(root, start).setAttribute('data-visual-hover', '');
/** The "…" of the call has the keyboard focus, with its ring in every mode. */
async function focusMore(root: Element) {
  const more = root.querySelector<HTMLButtonElement>('[aria-label="Thao tác khác"]')!;
  more.focus({ focusVisible: true });
  await expect(more).toHaveFocus();
  await expect(css(more).outlineStyle).toBe('solid');
}

/**
 * TL1 (a): the activity of a deal in groups of a day, newest first, with the times at the end of
 * the titles. The upcoming meeting has a dashed mark and a muted title, the note of a person has
 * her Avatar for a mark, and the call has a "…" whose cell every item keeps. The widths of the
 * text are the font's, so none is asserted.
 */
export const TimelineRail: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <InCard id="a" width={1280} title="Hoạt động" description={DEAL}>
      <Timeline {...vi} groupBy="day">
        {CRM}
      </Timeline>
    </InCard>
  ),
  play: async ({ canvasElement }) => {
    const root = part(canvasElement, 'a');
    const items = itemsOf(root);
    await expect(items).toHaveLength(6);
    await expect(size(items[1]!.querySelector('.flg-timeline-mark')!)).toEqual([24, 24]);
    await expect(css(items[1]!).columnGap).toBe('12px');
    await expect(items.map((item) => css(item).paddingBottom)).toEqual([
      '18px',
      '18px',
      '18px',
      '18px',
      '18px',
      '0px',
    ]);
    const labels = all(root, '.flg-timeline-group-label');
    await expect(labels.slice(0, 3).map((label) => label.textContent)).toEqual([
      'Sắp tới',
      'Hôm nay',
      'Hôm qua',
    ]);
    await expect(css(labels[1]!).fontSize).toBe('10.5px');
    await expect(css(labels[1]!).textTransform).toBe('uppercase');
    await expect(labels.map((label) => css(label).paddingTop)).toEqual([
      '0px',
      '12px',
      '12px',
      '12px',
    ]);
    const title = css(itemTitled(root, 'Trần Quốc Bảo').querySelector('.flg-timeline-title')!);
    await expect(title.fontWeight).toBe('500');
    await expect(title.lineHeight).toBe('18px');
    await expect(css(items[1]!.querySelector('.flg-timeline-time')!).fontSize).toBe('11.5px');
    const call = itemTitled(root, 'Cuộc gọi');
    await expect(css(call.querySelector('.flg-timeline-meta')!).marginTop).toBe('1px');
    const body = css(call.querySelector('.flg-timeline-body')!);
    await expect(body.marginTop).toBe('6px');
    await expect(body.maxWidth).toBe('680px');
    await expect(size(root.querySelector('.flg-avatar')!)).toEqual([24, 24]);
  },
};

/**
 * TL1 (c), then (b): the career of an employee at `size="sm"`, with no groups and dates only; and
 * a slice of the activity, the "…" of the call with the keyboard focus and the email under the
 * pointer, which changes nothing. (b) has the label "Hôm nay" over the call, which the mockup cuts
 * off.
 */
export const TimelineRailStates: Story = {
  tags: ['visual-after-play'],
  render: () => (
    <Column>
      <InCard
        id="c"
        width={640}
        title="Quá trình công tác"
        description="Lê Thu Hà · NV-0142 · Phòng Kinh doanh"
      >
        <Timeline {...vi} size="sm">
          {HRM}
        </Timeline>
      </InCard>
      <InCard id="b" width={640}>
        <Timeline {...vi} groupBy="day">
          {CRM_SLICE}
        </Timeline>
      </InCard>
    </Column>
  ),
  play: async ({ canvasElement }) => {
    const slice = part(canvasElement, 'b');
    hoverItem(slice, 'Email');
    await focusMore(slice);
    const career = part(canvasElement, 'c');
    await expect(size(career.querySelector('.flg-timeline-mark')!)).toEqual([22, 22]);
    await expect(career.querySelector('.flg-timeline-time')).toHaveTextContent('03/03/2021');
    await expect(css(itemsOf(career)[0]!).columnGap).toBe('10px');
    await expect(css(itemsOf(career)[0]!).paddingBottom).toBe('12px');
  },
};

/**
 * TL1 (d): the first four items in a Card of 360px, where the Timeline is under 480px wide. The
 * time moves to the start of the line under the title; an item with no such line has one for the
 * time alone.
 */
export const TimelineRailNarrow: Story = {
  render: () => (
    <InCard id="d" width={360} title="Hoạt động" description="Gia hạn hợp đồng 2027">
      <Timeline {...vi} groupBy="day">
        {CRM_PHONE}
      </Timeline>
    </InCard>
  ),
  play: async ({ canvasElement }) => {
    const root = part(canvasElement, 'd');
    await expect(box(root.querySelector('.flg-timeline')!).width).toBeLessThan(480);
    for (const time of all(root, '.flg-timeline-head > .flg-timeline-time')) {
      await expect(css(time).display).toBe('none');
    }
    for (const copy of all(root, '.flg-timeline-meta-time')) {
      await expect(css(copy).display).not.toBe('none');
    }
    const stage = itemTitled(root, 'Trần Quốc Bảo').querySelector('.flg-timeline-meta')!;
    await expect(css(stage).display).toBe('block');
    await expect(stage.textContent).toBe('10:42');
  },
};

/**
 * TL2 (a): the same activity with a column of times at the start and the rail in the middle. A
 * group label sits in the column of times, with a node on the rail and a rule across the content;
 * the upcoming meeting writes its day under its time.
 */
export const TimelineGutter: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <InCard id="a" width={1280} title="Hoạt động" description={DEAL}>
      <Timeline {...vi} variant="gutter" groupBy="day">
        {CRM}
      </Timeline>
    </InCard>
  ),
  play: async ({ canvasElement }) => {
    const root = part(canvasElement, 'a');
    const items = itemsOf(root);
    await expect(box(items[1]!.querySelector('.flg-timeline-when')!).width).toBe(96);
    await expect(size(items[1]!.querySelector('.flg-timeline-mark')!)).toEqual([28, 28]);
    await expect(css(items[1]!).columnGap).toBe('14px');
    await expect(all(root, '.flg-timeline-group-head').map((head) => css(head).padding)).toEqual([
      '0px 0px 16px',
      '6px 0px 16px',
      '6px 0px 16px',
      '6px 0px 16px',
    ]);
    await expect(size(root.querySelector('.flg-timeline-group-node')!)).toEqual([10, 10]);
    await expect(items[0]!.querySelector('.flg-timeline-when .flg-timeline-day')).not.toBeNull();
    await expect(size(root.querySelector('.flg-avatar')!)).toEqual([28, 28]);
  },
};

/**
 * TL2 (c), then (b): the career at `size="sm"`, and the slice of the activity with the email under
 * the pointer, whose band joins its time to its content.
 */
export const TimelineGutterStates: Story = {
  tags: ['visual-after-play'],
  render: () => (
    <Column>
      <InCard
        id="c"
        width={640}
        title="Quá trình công tác"
        description="Lê Thu Hà · NV-0142 · Phòng Kinh doanh"
      >
        <Timeline {...vi} variant="gutter" size="sm">
          {HRM}
        </Timeline>
      </InCard>
      <InCard id="b" width={640}>
        <Timeline {...vi} variant="gutter" groupBy="day">
          {CRM_SLICE}
        </Timeline>
      </InCard>
    </Column>
  ),
  play: async ({ canvasElement }) => {
    const slice = part(canvasElement, 'b');
    hoverItem(slice, 'Email');
    await focusMore(slice);
    await expect(all(slice, '.flg-timeline-group-head').map((head) => css(head).padding)).toEqual([
      '0px 0px 16px',
      '6px 0px 16px',
    ]);
    const career = part(canvasElement, 'c');
    await expect(box(career.querySelector('.flg-timeline-when')!).width).toBe(72);
    await expect(size(career.querySelector('.flg-timeline-mark')!)).toEqual([24, 24]);
    await expect(career.querySelector('.flg-timeline-when')).toHaveTextContent('03/03/2021');
  },
};

/**
 * TL2 (d): in a Card of 360px the column of times is 50px, and each group label is a row of its
 * own, off the rail: no node, and the rail stops 4px over it.
 */
export const TimelineGutterNarrow: Story = {
  render: () => (
    <InCard id="d" width={360} title="Hoạt động" description="Gia hạn hợp đồng 2027">
      <Timeline {...vi} variant="gutter" groupBy="day">
        {CRM_PHONE}
      </Timeline>
    </InCard>
  ),
  play: async ({ canvasElement }) => {
    const root = part(canvasElement, 'd');
    const items = itemsOf(root);
    await expect(box(items[1]!.querySelector('.flg-timeline-when')!).width).toBe(50);
    await expect(css(items[1]!).columnGap).toBe('10px');
    await expect(all(root, '.flg-timeline-group-head').map((head) => css(head).padding)).toEqual([
      '0px 0px 14px',
      '2px 0px 14px',
      '2px 0px 14px',
    ]);
    for (const node of all(root, '.flg-timeline-group-node')) {
      await expect(css(node).display).toBe('none');
    }
    await expect(items[0]!.querySelector('.flg-timeline-when .flg-timeline-day')).not.toBeNull();
  },
};

/**
 * TL3 (a): a pane of glass for each item, straight on the page under its title, hung on the rail
 * by a short line from its tile. A group label is a pill on the rail; a card with a line under the
 * title puts that line first.
 */
export const TimelineCards: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <OnPage id="a" width={1280} title="Hoạt động">
      <Timeline {...vi} variant="cards" groupBy="day">
        {CRM}
      </Timeline>
    </OnPage>
  ),
  play: async ({ canvasElement }) => {
    const root = part(canvasElement, 'a');
    const items = itemsOf(root);
    const tile = css(items[1]!.querySelector('.flg-timeline-mark')!);
    await expect(size(items[1]!.querySelector('.flg-timeline-mark')!)).toEqual([32, 32]);
    await expect(tile.marginTop).toBe('3px');
    await expect(tile.borderRadius).toBe('8px');
    await expect(css(items[1]!.querySelector('.flg-timeline-card')!).padding).toBe(
      '10px 14px 12px',
    );
    await expect(css(items[1]!).columnGap).toBe('14px');
    const pill = root.querySelector('.flg-timeline-group-label')!;
    await expect(box(pill).height).toBe(22);
    await expect(css(pill).padding).toBe('0px 10px');
    // With a line under the title, that line is above the title; the DOM keeps the title first.
    const call = itemTitled(root, 'Cuộc gọi');
    await expect(box(call.querySelector('.flg-timeline-meta')!).top).toBeLessThan(
      box(call.querySelector('.flg-timeline-title')!).top,
    );
    await expect(size(root.querySelector('.flg-avatar')!)).toEqual([32, 32]);
  },
};

/**
 * TL3 (c), then (b): the career at `size="sm"` on the page, and the slice of the activity with the
 * email under the pointer, which does not change its card.
 */
export const TimelineCardsStates: Story = {
  tags: ['visual-after-play'],
  render: () => (
    <Column>
      <OnPage id="c" width={640} title="Quá trình công tác">
        <Timeline {...vi} variant="cards" size="sm">
          {HRM}
        </Timeline>
      </OnPage>
      <OnPage id="b" width={640}>
        <Timeline {...vi} variant="cards" groupBy="day">
          {CRM_SLICE}
        </Timeline>
      </OnPage>
    </Column>
  ),
  play: async ({ canvasElement }) => {
    const slice = part(canvasElement, 'b');
    hoverItem(slice, 'Email');
    await focusMore(slice);
    const career = part(canvasElement, 'c');
    await expect(size(career.querySelector('.flg-timeline-mark')!)).toEqual([26, 26]);
    await expect(css(career.querySelector('.flg-timeline-card')!).padding).toBe('8px 12px 9px');
    await expect(css(itemsOf(career)[0]!).columnGap).toBe('12px');
  },
};

/** TL3 (d): on a phone, 360px of page; the gap is 10px and the cards have less padding. */
export const TimelineCardsNarrow: Story = {
  render: () => (
    <OnPage id="d" width={360} title="Hoạt động">
      <Timeline {...vi} variant="cards" groupBy="day">
        {CRM_PHONE}
      </Timeline>
    </OnPage>
  ),
  play: async ({ canvasElement }) => {
    const root = part(canvasElement, 'd');
    const items = itemsOf(root);
    await expect(css(items[1]!.querySelector('.flg-timeline-card')!).padding).toBe(
      '10px 12px 12px',
    );
    await expect(css(items[1]!).columnGap).toBe('10px');
    await expect(size(items[1]!.querySelector('.flg-timeline-mark')!)).toEqual([32, 32]);
  },
};

/**
 * What the mockup does not draw: (a) `rail` in groups of a month with relative times, five items
 * with no icon (the default dot) and one in the danger tone; (b) `gutter` with no groups, whose
 * `'datetime'` puts the day under the time, with a danger item; (c) `cards` at `size="sm"` with an
 * upcoming item in the accent tone, a danger tile and an Avatar for a mark.
 */
export const TimelineOptions: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <div
      style={{ display: 'grid', gridTemplateColumns: '640px 640px', gap: 12, alignItems: 'start' }}
    >
      <InCard id="a" width={640} title="Nhật ký deal" description={DEAL}>
        <Timeline {...vi} groupBy="month" timeFormat="relative">
          <TimelineItem
            tone="accent"
            title={
              <>
                Trần Quốc Bảo <span className="story-tl-verb">chuyển giai đoạn</span>{' '}
                <strong>Tiếp cận → Đàm phán</strong>
              </>
            }
            time="2026-11-14T10:42:00+07:00"
          />
          <TimelineItem
            tone="danger"
            title="Báo giá lần 1 bị từ chối"
            time="2026-11-02T15:10:00+07:00"
            meta="Lý do: vượt ngân sách năm 2026"
          />
          <TimelineItem title="Gửi báo giá lần 1" time="2026-10-20T09:30:00+07:00" />
          <TimelineItem
            tone="success"
            title="Gặp lần đầu tại văn phòng An Phát"
            time="2026-10-05T14:00:00+07:00"
            meta="Trần Quốc Bảo · Nguyễn Minh Anh"
          />
          <TimelineItem
            title="Khách hàng mới: Công ty TNHH An Phát"
            time="2026-09-28T09:00:00+07:00"
          />
        </Timeline>
      </InCard>
      <InCard id="b" width={640} title="Hoạt động" description={DEAL}>
        <Timeline {...vi} variant="gutter">
          <TimelineItem
            tone="danger"
            icon={<PhoneIcon />}
            title="Cuộc gọi nhỡ từ Nguyễn Minh Anh"
            time="2026-11-14T09:40:00+07:00"
            meta="Chưa gọi lại"
          />
          {crm.email}
          {crm.deal}
        </Timeline>
      </InCard>
      <OnPage id="c" width={640} title="Hoạt động">
        <Timeline {...vi} variant="cards" size="sm">
          <TimelineItem
            upcoming
            tone="accent"
            icon={<CalendarIcon />}
            title="Ký phụ lục gia hạn hợp đồng 2027"
            time="2026-11-18T10:00:00+07:00"
            meta="Tại văn phòng An Phát"
          />
          <TimelineItem
            tone="danger"
            icon={<AlertCircleIcon />}
            title="Hoá đơn tháng 10 quá hạn 15 ngày"
            time="2026-11-14T08:00:00+07:00"
            meta="HĐ-2026-1042 · 96.000.000 ₫"
          />
          {crm.note}
          {crm.deal}
        </Timeline>
      </OnPage>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const rail = part(canvasElement, 'a');
    await expect(all(rail, '.flg-timeline-group')).toHaveLength(3);
    await expect(all(rail, '.flg-timeline-mark:empty')).toHaveLength(5);
    await expect(itemsOf(rail)[1]).toHaveAttribute('data-tone', 'danger');
    // Days of the calendar, and weeks and months counted (review of PR #65).
    await expect(all(rail, '.flg-timeline-head > time').map((time) => time.textContent)).toEqual([
      '1 giờ trước',
      '1 tuần trước',
      '3 tuần trước',
      '1 tháng trước',
      '1 tháng trước',
    ]);
    const gutter = part(canvasElement, 'b');
    await expect(all(gutter, '.flg-timeline-when .flg-timeline-day')).toHaveLength(3);
    const cards = part(canvasElement, 'c');
    await expect(itemsOf(cards)[0]).toHaveAttribute('data-upcoming');
    await expect(itemsOf(cards)[0]).toHaveAttribute('data-tone', 'accent');
    await expect(itemsOf(cards)[1]).toHaveAttribute('data-tone', 'danger');
    await expect(size(cards.querySelector('.flg-avatar')!)).toEqual([26, 26]);
  },
};

const UPCOMING_TONES = ['neutral', 'accent', 'success', 'warning', 'danger'] as const;

/**
 * An upcoming tile of `cards` has no fill, so the colour that goes with the fill of a tone (white,
 * or near black in dark) would leave it empty (review of PR #65). Its icon or dot takes the colour
 * the same tone has on an upcoming mark of `rail`, drawn beside it, so that a change of variant
 * keeps the tone; a neutral one is muted, as the title of the item. In light and dark.
 */
export const TimelineCardsUpcomingTones: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, width: 960 }}>
      {(['rail', 'cards'] as const).map((variant) => (
        <Timeline key={variant} {...vi} variant={variant} data-testid={variant}>
          {UPCOMING_TONES.map((tone, index) => (
            <TimelineItem
              key={tone}
              upcoming
              tone={tone}
              icon={index % 2 === 0 ? <CalendarIcon /> : undefined}
              title={`Hẹn gặp khách hàng ${index + 1}`}
              time={`2026-11-${16 + index}T09:00:00+07:00`}
            />
          ))}
        </Timeline>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const rail = itemsOf(part(canvasElement, 'rail'));
    const cards = itemsOf(part(canvasElement, 'cards'));
    await expect(cards).toHaveLength(UPCOMING_TONES.length);
    for (const [index, tone] of UPCOMING_TONES.entries()) {
      const item = cards[index]!;
      await expect(item).toHaveAttribute('data-tone', tone);
      const mark = css(item.querySelector('.flg-timeline-mark')!).color;
      await expect(mark, tone).toBe(css(rail[index]!.querySelector('.flg-timeline-mark')!).color);
      if (tone === 'neutral') {
        await expect(mark, tone).toBe(css(item.querySelector('.flg-timeline-title')!).color);
      }
    }
  },
};

/**
 * The ends of the segments of rail that the group labels draw stay inside their rows; `count` is
 * how many segments are drawn.
 */
async function segmentsInRows(root: Element, variant: string, count: number) {
  let measured = 0;
  const rows = all(
    root,
    variant === 'rail' ? '.flg-timeline-group-label' : '.flg-timeline-group-head',
  );
  await expect(rows.length).toBeGreaterThan(1);
  for (const [index, row] of rows.entries()) {
    for (const pseudo of ['::before', '::after']) {
      const style = css(row, pseudo);
      if (style.display === 'none' || style.content === 'none' || style.content === 'normal') {
        continue;
      }
      const top = Number.parseFloat(style.top);
      const end = top + Number.parseFloat(style.height);
      const label = `${variant}, row ${index}${pseudo}`;
      await expect(top, label).toBeGreaterThanOrEqual(0);
      await expect(end, label).toBeLessThanOrEqual(box(row).height + 0.5);
      measured += 1;
    }
  }
  await expect(measured, variant).toBe(count);
}

/**
 * The width each look turns at, measured on the Timeline itself (spec phase 8 §3.10): the narrow
 * form at 479px, the wide one at 480px. A Timeline in a flex row fills it, although a container
 * does not size itself from its content. The segments of rail of the group labels stay in their
 * rows. In a narrow `gutter` whose times can be dates, the column is 72px and every date fits in
 * it: `'date'`, `'datetime'`, `'relative'` (dates until the clock is read, and for a date-only
 * item; the clock is the story's own) and `'time'` with a date-only item outside day groups.
 */
export const TimelineWidths: Story = {
  tags: ['no-visual'],
  beforeEach: onClock(),
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {(['rail', 'gutter', 'cards'] as const).map((variant) => (
        <div key={variant} data-testid={variant} style={{ width: 480 }}>
          <Timeline {...vi} variant={variant} groupBy="day">
            {CRM}
          </Timeline>
        </div>
      ))}
      <div data-testid="flex-row" style={{ display: 'flex', width: 600 }}>
        <Timeline {...vi} groupBy="day">
          {CRM_PHONE}
        </Timeline>
      </div>
      <div data-testid="dates" style={{ width: 324 }}>
        <Timeline {...vi} variant="gutter" timeFormat="date">
          {HRM}
        </Timeline>
      </div>
      <div data-testid="datetimes" style={{ width: 324 }}>
        <Timeline {...vi} variant="gutter">
          {CRM_PHONE}
        </Timeline>
      </div>
      <div data-testid="relative" style={{ width: 324 }}>
        <Timeline
          locale="vi-VN"
          labels={VI}
          timeZone="Asia/Ho_Chi_Minh"
          variant="gutter"
          timeFormat="relative"
        >
          {[...CRM_PHONE, HRM[HRM.length - 1]]}
        </Timeline>
      </div>
      <div data-testid="time-dates" style={{ width: 324 }}>
        <Timeline {...vi} variant="gutter" timeFormat="time">
          {HRM}
        </Timeline>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const at = async (id: string, width: number) => {
      const frame = part(canvasElement, id);
      frame.style.width = `${width}px`;
      await afterLayout();
      const timeline = frame.querySelector<HTMLElement>('.flg-timeline')!;
      await expect(box(timeline).width).toBe(width);
      return timeline;
    };
    const heads = (root: Element) => all(root, '.flg-timeline-group-head');

    let rail = await at('rail', 479);
    for (const time of all(rail, '.flg-timeline-head > .flg-timeline-time')) {
      await expect(css(time).display).toBe('none');
    }
    for (const copy of all(rail, '.flg-timeline-meta-time')) {
      await expect(css(copy).display).toBe('inline');
    }
    await segmentsInRows(rail, 'rail', 3);
    rail = await at('rail', 480);
    for (const time of all(rail, '.flg-timeline-head > .flg-timeline-time')) {
      await expect(css(time).display).not.toBe('none');
    }
    for (const copy of all(rail, '.flg-timeline-meta-time')) {
      await expect(css(copy).display).toBe('none');
    }
    await segmentsInRows(rail, 'rail', 3);

    let gutter = await at('gutter', 479);
    await expect(box(gutter.querySelector('.flg-timeline-when')!).width).toBe(50);
    await expect(heads(gutter).map((head) => css(head).padding)).toEqual([
      '0px 0px 14px',
      '2px 0px 14px',
      '2px 0px 14px',
      '2px 0px 14px',
    ]);
    await expect(css(gutter.querySelector('.flg-timeline-group-node')!).display).toBe('none');
    gutter = await at('gutter', 480);
    await expect(box(gutter.querySelector('.flg-timeline-when')!).width).toBe(96);
    await expect(heads(gutter).map((head) => css(head).padding)).toEqual([
      '0px 0px 16px',
      '6px 0px 16px',
      '6px 0px 16px',
      '6px 0px 16px',
    ]);
    await expect(size(gutter.querySelector('.flg-timeline-group-node')!)).toEqual([10, 10]);
    await segmentsInRows(gutter, 'gutter', 7);

    let cards = await at('cards', 479);
    await expect(css(cards.querySelector('.flg-timeline-card')!).padding).toBe('10px 12px 12px');
    await expect(css(itemsOf(cards)[0]!).columnGap).toBe('10px');
    await segmentsInRows(cards, 'cards', 4);
    cards = await at('cards', 480);
    await expect(css(cards.querySelector('.flg-timeline-card')!).padding).toBe('10px 14px 12px');
    await expect(css(itemsOf(cards)[0]!).columnGap).toBe('14px');
    await segmentsInRows(cards, 'cards', 4);

    const inRow = part(canvasElement, 'flex-row').querySelector('.flg-timeline')!;
    await expect(box(inRow).width).toBe(600);

    // The relative times are written once the clock is read.
    await waitFor(() => expect(part(canvasElement, 'relative')).toHaveTextContent('8 giờ trước'));
    for (const id of ['dates', 'datetimes', 'relative', 'time-dates']) {
      const narrow = part(canvasElement, id).querySelector('.flg-timeline')!;
      await expect(box(narrow).width).toBeLessThan(480);
      for (const item of itemsOf(narrow)) {
        const when = item.querySelector('.flg-timeline-when')!;
        await expect(box(when).width, id).toBe(72);
        const time = when.querySelector('time')!;
        await expect(time.scrollWidth, id).toBeLessThanOrEqual(time.clientWidth);
        await expect(box(time).right, id).toBeLessThanOrEqual(
          box(item.querySelector('.flg-timeline-mark')!).left,
        );
      }
    }
  },
};

/**
 * Moves a real pointer to the corner of the stage, off every item: a story before may have left it
 * over one, where the band of `gutter` reaches 10px past the Timeline.
 */
async function pointerOff(canvasElement: HTMLElement) {
  const real = await realUserEvent();
  if (!real) return;
  const stage = canvasElement.querySelector<HTMLElement>('[data-testid="flg-stage"]')!;
  await real.hover(stage, { position: { x: 1, y: 1 } });
  await waitFor(() => expect(stage.querySelector('.flg-timeline-item:hover')).toBeNull());
}

/** Whether the element at the middle of `button` is the button, or something in it. */
const hitsItself = (button: Element) => {
  const { left, top, width, height } = box(button);
  const hit = document.elementFromPoint(left + width / 2, top + height / 2);
  return hit !== null && (hit === button || button.contains(hit));
};

/**
 * One item has a "…" in `end`, so every item keeps a cell of 22px for it, and the times end in one
 * column (spec phase 8, Timeline point 8): the times of `rail` and `cards` and the column of times
 * of `gutter`. Nothing lies over the "…" at its middle.
 */
export const TimelineEndColumn: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16, width: 640 }}>
      {(['rail', 'gutter', 'cards'] as const).map((variant) => (
        <Timeline key={variant} {...vi} variant={variant} groupBy="day" data-testid={variant}>
          {[crm.stage, crm.call, crm.email, crm.deal]}
        </Timeline>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    for (const variant of ['rail', 'gutter', 'cards']) {
      const root = part(canvasElement, variant);
      await expect(root).toHaveAttribute('data-has-end');
      await expect(all(root, '.flg-timeline-end')).toHaveLength(4);
      const ends = all(
        root,
        variant === 'gutter' ? '.flg-timeline-when' : '.flg-timeline-head > .flg-timeline-time',
      ).map((element) => box(element).right);
      await expect(ends).toHaveLength(4);
      for (const end of ends) await expect(Math.abs(end - ends[0]!), variant).toBeLessThan(0.5);
      const more = root.querySelector<HTMLElement>('.flg-timeline-end > button')!;
      more.scrollIntoView({ block: 'center', inline: 'center' });
      await afterLayout();
      await expect(hitsItself(more), variant).toBe(true);
    }
  },
};

/**
 * The band of `gutter` under a real pointer (spec phase 8, Timeline point 6): it is drawn under
 * the item, and the "…" in it is still what is at its middle. With `prefers-contrast: more`
 * (emulated, in Chromium only) there is no band. Without real input it does nothing.
 */
export const TimelineGutterHover: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ width: 640 }}>
      <Timeline {...vi} variant="gutter" groupBy="day">
        {CRM}
      </Timeline>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEventFor('TimelineGutterHover: the band under a real pointer');
    if (!real) return;
    const call = itemTitled(canvasElement, 'Cuộc gọi');
    const more = call.querySelector<HTMLElement>('.flg-timeline-end > button')!;
    more.scrollIntoView({ block: 'center' });
    await afterLayout();
    await real.hover(call.querySelector('.flg-timeline-body')!);
    await waitFor(() => expect(css(call, '::before').backgroundColor).not.toBe('rgba(0, 0, 0, 0)'));
    await expect(css(call, '::before').zIndex).toBe('-1');
    await expect(css(call, '::before').pointerEvents).toBe('none');
    await expect(hitsItself(more)).toBe(true);
    await expect(css(itemTitled(canvasElement, 'Email'), '::before').backgroundColor).toBe(
      'rgba(0, 0, 0, 0)',
    );

    const { cdp, server } = await import('vitest/browser');
    if (server.browser !== 'chromium') return;
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-contrast', value: 'more' }],
    });
    try {
      await waitFor(() => expect(matchMedia('(prefers-contrast: more)').matches).toBe(true));
      await expect(call.matches(':hover')).toBe(true);
      await expect(css(call, '::before').display).toBe('none');
    } finally {
      await restoreEmulatedMedia(session);
    }
  },
};

const TICK_START = Date.parse('2026-11-14T12:05:00+07:00');
/** The clock of the page, moved by the story (`.storybook/clock.ts`). */
const clock = movableClock(TICK_START);
/** The beat of the clock of the Timeline, held until the story lets it go. */
const tick = holdTimeouts(NOW_TICK_MS);
/** Every `waitFor` while the beat is held, as `holdTimeouts` asks. */
const HELD = { timeout: 3000 } as const;

/**
 * A relative time grows with the clock, without a `now` (spec phase 8 §3.4): five minutes after
 * the call it says "5 phút trước", and one beat later, a minute on, "6 phút trước". The beat is a
 * timer of `NOW_TICK_MS`, held so that the story moves the clock before it runs.
 */
export const TimelineRelativeTick: Story = {
  tags: ['no-visual'],
  beforeEach: [clock.beforeEach, tick.beforeEach, () => tick.arm()],
  render: () => (
    <div style={{ width: 480 }}>
      <Timeline locale="vi-VN" labels={VI} timeZone="Asia/Ho_Chi_Minh" timeFormat="relative">
        <TimelineItem
          icon={<PhoneIcon />}
          title="Cuộc gọi với Nguyễn Minh Anh"
          time="2026-11-14T12:00:00+07:00"
        />
      </Timeline>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const time = canvasElement.querySelector('.flg-timeline-head > .flg-timeline-time')!;
    await waitFor(() => expect(time).toHaveTextContent('5 phút trước'), HELD);
    await expect(tick.held()).toEqual([NOW_TICK_MS]);
    clock.set(TICK_START + NOW_TICK_MS);
    tick.release();
    await waitFor(() => expect(time).toHaveTextContent('6 phút trước'), HELD);
  },
};

const LONG_TITLE =
  'Email: averyveryverylongsubjectwithnospacesatallthatgoesonandon@lumen-example.vn';
const LONG_URL =
  'https://lumen-example.vn/crm/deal/gia-han-hop-dong-2027/hoat-dong/email/bao-gia-gia-han-2027';
const LONG_FILE = 'BaoGia_GiaHanHopDong_2027_CongTyTNHHAnPhat_120TaiKhoan_BanCuoiCungDaDuyet.pdf';

/**
 * Text with no place to break, in a Timeline of 322px of each look (a Card of 360px): a title
 * that is an email address, a line under it that is a URL and content that is the name of a file
 * (spec phase 8, Claude's choice 15). The text wraps, nothing scrolls sideways, and the times and
 * the "…" stay in their rows. The "…" hangs 6px past the row by its margin, as in TL1, into the
 * padding of the Card; its icon stays in the row.
 */
export const TimelineLongText: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 16 }}>
      {(['rail', 'gutter', 'cards'] as const).map((variant) => (
        <InCard key={variant} id={variant} width={360}>
          <Timeline {...vi} variant={variant} groupBy="day">
            <TimelineItem
              icon={<MailIcon />}
              title={LONG_TITLE}
              time="2026-11-13T16:20:00+07:00"
              meta={LONG_URL}
              end={<MoreButton />}
            >
              <p>{LONG_FILE}</p>
            </TimelineItem>
            {crm.deal}
          </Timeline>
        </InCard>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    await pointerOff(canvasElement);
    for (const variant of ['rail', 'gutter', 'cards']) {
      const card = part(canvasElement, variant);
      const timeline = card.querySelector<HTMLElement>('.flg-timeline')!;
      await expect(box(timeline).width, variant).toBe(322);
      await expect(card.scrollWidth, variant).toBeLessThanOrEqual(card.clientWidth);
      // The box of the "…" hangs 6px past the row in `rail` and `gutter`; a card holds it.
      const hang = variant === 'cards' ? 0 : 6;
      await expect(timeline.scrollWidth, variant).toBeLessThanOrEqual(timeline.clientWidth + hang);
      for (const item of itemsOf(timeline)) {
        const right = box(item).right;
        for (const text of all(
          item,
          '.flg-timeline-title, .flg-timeline-meta, .flg-timeline-body',
        )) {
          await expect(text.scrollWidth, variant).toBeLessThanOrEqual(text.clientWidth);
        }
        for (const time of all(item, 'time').filter((one) => box(one).width > 0)) {
          await expect(box(time).right, variant).toBeLessThanOrEqual(right);
        }
        const end = item.querySelector('.flg-timeline-end')!;
        await expect(box(end).right, variant).toBeLessThanOrEqual(right);
        const more = end.querySelector('button');
        if (more === null) continue;
        await expect(box(more.querySelector('svg')!).right, variant).toBeLessThanOrEqual(right);
        await expect(box(more).right, variant).toBeLessThanOrEqual(right + hang);
      }
    }
  },
};
