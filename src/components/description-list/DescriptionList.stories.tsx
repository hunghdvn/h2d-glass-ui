import type { Meta, StoryObj } from '@storybook/react-vite';
import type { ReactNode } from 'react';
import { expect } from 'storybook/test';
import { afterLayout } from '../../../.storybook/viewport';
import { Avatar } from '../avatar/Avatar';
import { Card, CardContent, CardHeader, CardTitle } from '../card/Card';
import { DescriptionItem, DescriptionList } from './DescriptionList';
import type { DescriptionListProps } from './DescriptionList';

const meta = {
  title: 'Components/DescriptionList',
  component: DescriptionList,
} satisfies Meta<typeof DescriptionList>;

export default meta;
type Story = StoryObj<typeof meta>;

/** A person in a value, as the mockup writes one: the Avatar no higher than the line of text. */
function Person({ initials, name }: { initials: string; name: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, verticalAlign: 'top' }}>
      {/* The name is written beside it, so the Avatar is hidden. */}
      <Avatar size="sm" alt="" fallback={initials} style={{ margin: '-2.625px 0' }} />
      {name}
    </span>
  );
}

/** The record of the mockup (P1 and P3 (a), (b)): ten items, the address on a row of its own. */
const employee = (
  <>
    <DescriptionItem label="Mã NV">NV-0142</DescriptionItem>
    <DescriptionItem label="Họ và tên">Lê Thu Hà</DescriptionItem>
    <DescriptionItem label="Email">
      <a href="mailto:thuha@lumen.vn">thuha@lumen.vn</a>
    </DescriptionItem>
    <DescriptionItem label="Điện thoại">0912 384 551</DescriptionItem>
    <DescriptionItem label="Phòng ban">Kinh doanh</DescriptionItem>
    <DescriptionItem label="Chức danh">Trưởng nhóm</DescriptionItem>
    <DescriptionItem label="Ngày vào làm">03/03/2021</DescriptionItem>
    <DescriptionItem label="Quản lý trực tiếp">
      <Person initials="TB" name="Trần Quốc Bảo" />
    </DescriptionItem>
    <DescriptionItem label="Địa chỉ" span>
      12 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh
    </DescriptionItem>
    <DescriptionItem label="Ghi chú">{null}</DescriptionItem>
  </>
);

/** The four items of the other layout (P1 and P3 (c)). */
const work = (
  <>
    <DescriptionItem label="Mã NV">NV-0142</DescriptionItem>
    <DescriptionItem label="Phòng ban">Kinh doanh</DescriptionItem>
    <DescriptionItem label="Chức danh">Trưởng nhóm</DescriptionItem>
    <DescriptionItem label="Ngày vào làm">03/03/2021</DescriptionItem>
  </>
);

/** Seven items, the fourth a note on a row of its own, for what the mockup does not draw. */
const seven = (
  <>
    <DescriptionItem label="Mã NV">NV-0142</DescriptionItem>
    <DescriptionItem label="Họ và tên">Lê Thu Hà</DescriptionItem>
    <DescriptionItem label="Email">
      <a href="mailto:thuha@lumen.vn">thuha@lumen.vn</a>
    </DescriptionItem>
    <DescriptionItem label="Ghi chú" span>
      Chuyển sang nhóm Khách hàng doanh nghiệp từ tháng 01/2027.
    </DescriptionItem>
    <DescriptionItem label="Phòng ban">Kinh doanh</DescriptionItem>
    <DescriptionItem label="Chức danh">Trưởng nhóm</DescriptionItem>
    <DescriptionItem label="Ngày vào làm">03/03/2021</DescriptionItem>
  </>
);

/** A Card of the mockup: a title over the list, as wide as the mockup draws it. */
function InfoCard({
  id,
  width,
  title,
  children,
}: {
  id: string;
  width: number;
  title: string;
  children: ReactNode;
}) {
  return (
    <Card data-testid={id} style={{ width, boxSizing: 'border-box' }}>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

/**
 * The page of P1 and P3: (a) the record in a Card of 650px and (c) the other layout under it, and
 * (b) the record in a Card of 360px beside them. (b) asks for two columns too: its list is 322px
 * wide (the 18px of the content and the 1px edge of the Surface on each side), so it shows one.
 */
function Board({ variant }: { variant: NonNullable<DescriptionListProps['variant']> }) {
  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: '650px 360px',
        gap: 24,
        alignItems: 'start',
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 16, minWidth: 0 }}>
        <InfoCard id="record" width={650} title="Thông tin nhân sự">
          <DescriptionList variant={variant} columns={2}>
            {employee}
          </DescriptionList>
        </InfoCard>
        <InfoCard id="work" width={650} title="Công việc">
          <DescriptionList variant={variant} layout="vertical" columns={2}>
            {work}
          </DescriptionList>
        </InfoCard>
      </div>
      <InfoCard id="phone" width={360} title="Thông tin nhân sự">
        <DescriptionList variant={variant} columns={2}>
          {employee}
        </DescriptionList>
      </InfoCard>
    </div>
  );
}

const listIn = (root: Element, id: string) =>
  root.querySelector<HTMLElement>(`[data-testid="${id}"] .flg-description-list`)!;
const itemsOf = (list: Element) =>
  Array.from(list.querySelectorAll<HTMLElement>(':scope > .flg-description-item'));
const itemLabelled = (list: Element, label: string) =>
  itemsOf(list).find((item) => item.querySelector('dt')!.textContent === label)!;
/** How many columns are shown: the number of different left edges of the items. */
const columnsShown = (list: Element) =>
  new Set(itemsOf(list).map((item) => Math.round(item.getBoundingClientRect().left))).size;
const css = (element: Element) => getComputedStyle(element);

/**
 * P1 (a), (b), (c): a column of labels 112px wide and a rule of 1px over every item but those of
 * the first row; the address takes a whole row and has the rule under it. The widths of the text
 * are the font's, so none is asserted.
 */
export const DescriptionListDivided: Story = {
  render: () => <Board variant="divided" />,
  play: async ({ canvasElement }) => {
    const record = listIn(canvasElement, 'record');
    await expect(css(record).gridTemplateColumns.split(' ')).toHaveLength(2);
    await expect(columnsShown(record)).toBe(2);
    const [first, second, third] = itemsOf(record);
    await expect(css(third!).gridTemplateColumns).toMatch(/^112px \S+$/);
    await expect(css(third!).columnGap).toBe('12px');
    await expect(css(third!).padding).toBe('9px 0px');
    for (const item of [first!, second!]) {
      await expect(css(item).borderTopWidth).toBe('0px');
      await expect(css(item).paddingTop).toBe('8px');
    }
    await expect(css(third!).borderTopWidth).toBe('1px');
    await expect(css(itemLabelled(record, 'Địa chỉ')).gridColumn).toBe('1 / -1');
    await expect(css(record.querySelector('a[href]')!).textUnderlineOffset).toBe('2px');
    await expect(itemLabelled(record, 'Ghi chú').querySelector('dd')).toHaveTextContent('—');

    const label = css(listIn(canvasElement, 'work').querySelector('.flg-description-label')!);
    await expect(label.fontSize).toBe('11.5px');
    await expect(label.fontWeight).toBe('500');

    const phone = listIn(canvasElement, 'phone');
    await expect(phone.getBoundingClientRect().width).toBeLessThan(480);
    await expect(columnsShown(phone)).toBe(1);
  },
};

/**
 * P3 (a), (b), (c): each item is a rounded band, the label at the start and the value at the end,
 * in the medium weight. The band itself is not asserted: contrast-more and forced colours draw a
 * frame in its place.
 */
export const DescriptionListInset: Story = {
  render: () => <Board variant="inset" />,
  play: async ({ canvasElement }) => {
    const record = listIn(canvasElement, 'record');
    await expect(css(record).columnGap).toBe('6px');
    await expect(css(record).rowGap).toBe('4px');
    await expect(columnsShown(record)).toBe(2);
    const item = css(itemsOf(record)[0]!);
    await expect(item.padding).toBe('8px 12px');
    await expect(item.borderRadius).toBe('8px');
    await expect(item.display).toBe('flex');
    const value = css(record.querySelector('.flg-description-value')!);
    await expect(value.textAlign).toBe('end');
    await expect(value.fontWeight).toBe('500');
    await expect(columnsShown(listIn(canvasElement, 'phone'))).toBe(1);
  },
};

/**
 * What the mockup does not draw: (a) three columns in a list of 800px, with a note on a row of its
 * own in the fourth place; (b) the same list at 700px, where three columns become two; (c)
 * `size="sm"` of both variants in Cards of 360px.
 */
export const DescriptionListOptions: Story = {
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {/* The content of a Card is 19px in from each side (18px and the 1px edge of the Surface), so
          these lists are 800px and 700px. */}
      <InfoCard id="three" width={838} title="Thông tin nhân sự">
        <DescriptionList columns={3}>{seven}</DescriptionList>
      </InfoCard>
      <InfoCard id="three-at-700" width={738} title="Thông tin nhân sự">
        <DescriptionList columns={3}>{seven}</DescriptionList>
      </InfoCard>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 24 }}>
        <InfoCard id="small-divided" width={360} title="Thông tin nhân sự">
          <DescriptionList size="sm">{seven}</DescriptionList>
        </InfoCard>
        <InfoCard id="small-inset" width={360} title="Thông tin nhân sự">
          <DescriptionList variant="inset" size="sm">
            {seven}
          </DescriptionList>
        </InfoCard>
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const three = listIn(canvasElement, 'three');
    await expect(three.getBoundingClientRect().width).toBe(800);
    const items = itemsOf(three);
    await expect(
      new Set(items.slice(0, 3).map((item) => Math.round(item.getBoundingClientRect().left))).size,
    ).toBe(3);
    for (const item of items.slice(4)) await expect(css(item).borderTopWidth).toBe('0px');
    await expect(css(itemLabelled(three, 'Ghi chú')).borderBottomWidth).toBe('1px');

    const atSeven = listIn(canvasElement, 'three-at-700');
    await expect(atSeven.getBoundingClientRect().width).toBe(700);
    await expect(columnsShown(atSeven)).toBe(2);

    const smallDivided = listIn(canvasElement, 'small-divided');
    const smallInset = listIn(canvasElement, 'small-inset');
    await expect(css(smallDivided).fontSize).toBe('11.5px');
    await expect(css(smallInset).fontSize).toBe('11.5px');
    const row = css(itemsOf(smallDivided)[1]!);
    await expect(row.gridTemplateColumns).toMatch(/^96px \S+$/);
    await expect(row.padding).toBe('6px 0px');
    await expect(css(itemsOf(smallInset)[1]!).padding).toBe('6px 10px');
  },
};

const six = (
  <>
    <DescriptionItem label="Mã NV">NV-0142</DescriptionItem>
    <DescriptionItem label="Họ và tên">Lê Thu Hà</DescriptionItem>
    <DescriptionItem label="Điện thoại">0912 384 551</DescriptionItem>
    <DescriptionItem label="Phòng ban">Kinh doanh</DescriptionItem>
    <DescriptionItem label="Chức danh">Trưởng nhóm</DescriptionItem>
    <DescriptionItem label="Ngày vào làm">03/03/2021</DescriptionItem>
  </>
);

const LONG_ADDRESS = 'Tầng 12, toà nhà Lumen, 25 Lý Thường Kiệt, phường Cửa Nam, Hà Nội';
const LONG_EMAIL = 'averyveryverylongaddressforthelistthatdoesnotbreak@lumen-example.vn';
const LONG_URL =
  'https://lumen-example.vn/nhan-su/ho-so/NV-0142/tai-lieu/hop-dong-lao-dong-2021.pdf';

/**
 * The widths the columns turn at, measured on the list itself: one column at 479px and two at
 * 480px (`columns={2}`), two at 719px and three at 720px (`columns={3}`). A list in a flex row
 * fills it, although a container does not size itself from its content. A long address and a URL
 * with no space wrap inside a list of 324px, and neither the value nor the Card scrolls sideways.
 */
export const DescriptionListWidths: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      <div data-testid="frame-2" style={{ width: 480 }}>
        <DescriptionList columns={2}>{six}</DescriptionList>
      </div>
      <div data-testid="frame-3" style={{ width: 720 }}>
        <DescriptionList columns={3}>{six}</DescriptionList>
      </div>
      <div data-testid="flex-row" style={{ display: 'flex', width: 600 }}>
        <DescriptionList columns={2}>{six}</DescriptionList>
      </div>
      <div style={{ display: 'flex', alignItems: 'flex-start', gap: 24 }}>
        {(['divided', 'inset'] as const).map((variant) => (
          // 324px of list, 18px of content and 1px of edge on each side.
          <InfoCard key={variant} id={`long-${variant}`} width={362} title="Liên hệ">
            <DescriptionList variant={variant} columns={2}>
              <DescriptionItem label="Email">
                <a href={`mailto:${LONG_EMAIL}`}>{LONG_EMAIL}</a>
              </DescriptionItem>
              <DescriptionItem label="Hợp đồng">{LONG_URL}</DescriptionItem>
            </DescriptionList>
          </InfoCard>
        ))}
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const frame = (id: string) =>
      canvasElement.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
    const shownAt = async (id: string, width: number) => {
      frame(id).style.width = `${width}px`;
      await afterLayout();
      const list = frame(id).querySelector('.flg-description-list')!;
      await expect(list.getBoundingClientRect().width).toBe(width);
      return columnsShown(list);
    };
    await expect(await shownAt('frame-2', 479)).toBe(1);
    await expect(await shownAt('frame-2', 480)).toBe(2);
    await expect(await shownAt('frame-3', 719)).toBe(2);
    await expect(await shownAt('frame-3', 720)).toBe(3);

    const inRow = frame('flex-row').querySelector('.flg-description-list')!;
    await expect(inRow.getBoundingClientRect().width).toBe(600);

    for (const variant of ['divided', 'inset']) {
      const card = frame(`long-${variant}`);
      await expect(card.querySelector('.flg-description-list')!.getBoundingClientRect().width).toBe(
        324,
      );
      for (const value of card.querySelectorAll('dd')) {
        await expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
      }
      await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
    }
  },
};

/**
 * A long label in a narrow `inset` column (three columns of 236px) wraps at half the item and stays
 * on its band, and the value beside it keeps a line of its own. A short label beside a long value
 * keeps its one line, and the value wraps.
 */
export const DescriptionListInsetLongLabel: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ width: 720 }}>
      <DescriptionList variant="inset" columns={3}>
        <DescriptionItem label="Ngày ký hợp đồng gần nhất">12/03/2026</DescriptionItem>
        <DescriptionItem label="Địa chỉ">{LONG_ADDRESS}</DescriptionItem>
        <DescriptionItem label="Email">thuha@lumen.vn</DescriptionItem>
      </DescriptionList>
    </div>
  ),
  play: async ({ canvasElement }) => {
    await afterLayout();
    const items = Array.from(canvasElement.querySelectorAll<HTMLElement>('.flg-description-item'));
    const lines = (element: Element) => {
      const height = element.getBoundingClientRect().height;
      return Math.round(height / Number.parseFloat(getComputedStyle(element).lineHeight));
    };
    const [contract, address] = items.map((item) => {
      const box = item.getBoundingClientRect();
      const padding = Number.parseFloat(getComputedStyle(item).paddingRight);
      const label = item.querySelector('dt')!;
      const value = item.querySelector('dd')!;
      return { box, padding, label, value };
    });
    await expect(columnsShown(canvasElement.querySelector('.flg-description-list')!)).toBe(3);
    // The long label: no wider than half the item, on the band, before the value, in two lines.
    const label = contract!.label.getBoundingClientRect();
    await expect(label.width).toBeLessThanOrEqual(contract!.box.width / 2);
    await expect(label.right).toBeLessThanOrEqual(contract!.box.right - contract!.padding);
    await expect(label.right).toBeLessThanOrEqual(contract!.value.getBoundingClientRect().left);
    await expect(lines(contract!.label)).toBe(2);
    await expect(lines(contract!.value)).toBe(1);
    await expect(contract!.value.scrollWidth).toBeLessThanOrEqual(contract!.value.clientWidth);
    // The short label beside a long value keeps its line; the value wraps.
    await expect(lines(address!.label)).toBe(1);
    await expect(lines(address!.value)).toBeGreaterThan(1);
  },
};

/**
 * The rules of `divided`, read from the borders of each item (1 is a line of 1px), for an item
 * that takes a whole row at the start, in the middle and at the end, with one, two and three
 * columns shown. The first row has no line over it, an item on a row of its own has one under it
 * unless it is the last, and the row after it has none over it.
 */
const LINES: Record<1 | 2 | 3, Record<0 | 3 | 6, { tops: number[]; bottoms: number[] }>> = {
  1: {
    0: { tops: [0, 0, 1, 1, 1, 1, 1], bottoms: [1, 0, 0, 0, 0, 0, 0] },
    3: { tops: [0, 1, 1, 1, 0, 1, 1], bottoms: [0, 0, 0, 1, 0, 0, 0] },
    6: { tops: [0, 1, 1, 1, 1, 1, 1], bottoms: [0, 0, 0, 0, 0, 0, 0] },
  },
  2: {
    0: { tops: [0, 0, 0, 1, 1, 1, 1], bottoms: [1, 0, 0, 0, 0, 0, 0] },
    3: { tops: [0, 0, 1, 1, 0, 0, 1], bottoms: [0, 0, 0, 1, 0, 0, 0] },
    6: { tops: [0, 0, 1, 1, 1, 1, 1], bottoms: [0, 0, 0, 0, 0, 0, 0] },
  },
  3: {
    0: { tops: [0, 0, 0, 0, 1, 1, 1], bottoms: [1, 0, 0, 0, 0, 0, 0] },
    3: { tops: [0, 0, 0, 1, 0, 0, 0], bottoms: [0, 0, 0, 1, 0, 0, 0] },
    6: { tops: [0, 0, 0, 1, 1, 1, 1], bottoms: [0, 0, 0, 0, 0, 0, 0] },
  },
};

/** The four lists: 400px with two columns shows one, 600px with two or three two, 800px three. */
const FRAMES = [
  { width: 400, columns: 2, shown: 1 },
  { width: 600, columns: 2, shown: 2 },
  { width: 600, columns: 3, shown: 2 },
  { width: 800, columns: 3, shown: 3 },
] as const;
const SPANS = [0, 3, 6] as const;

export const DescriptionListLines: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {FRAMES.flatMap((frame) =>
        SPANS.map((span) => (
          <div
            key={`${frame.width}-${frame.columns}-${span}`}
            data-testid={`lines-${frame.width}-${frame.columns}-${span}`}
            style={{ width: frame.width }}
          >
            <DescriptionList columns={frame.columns}>
              {Array.from({ length: 7 }, (_, index) => (
                <DescriptionItem key={index} label={`Mục ${index + 1}`} span={index === span}>
                  Giá trị {index + 1}
                </DescriptionItem>
              ))}
            </DescriptionList>
          </div>
        )),
      )}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const width = (value: string) => (value === '1px' ? 1 : 0);
    for (const frame of FRAMES) {
      for (const span of SPANS) {
        const list = listIn(canvasElement, `lines-${frame.width}-${frame.columns}-${span}`);
        await expect(columnsShown(list)).toBe(frame.shown);
        const items = itemsOf(list);
        await expect({
          tops: items.map((item) => width(css(item).borderTopWidth)),
          bottoms: items.map((item) => width(css(item).borderBottomWidth)),
        }).toEqual(LINES[frame.shown][span]);
        // The first row is 1px shorter at the top; every other item keeps its 9px, the row after an
        // item on a row of its own too.
        const firstRow = span === 0 ? 1 : Math.min(frame.shown, span);
        await expect(items.map((item) => css(item).paddingTop)).toEqual(
          items.map((_, index) => (index < firstRow ? '8px' : '9px')),
        );
      }
    }
  },
};
