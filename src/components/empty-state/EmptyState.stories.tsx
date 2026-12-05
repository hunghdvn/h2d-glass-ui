import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties, ReactNode } from 'react';
import { expect } from 'storybook/test';
import { CalendarIcon, PlusIcon, UploadIcon, strokeIcon } from '../../internal/icons';
import { Button } from '../button/Button';
import { Card, CardContent, CardHeader, CardTitle } from '../card/Card';
import { EmptyState } from './EmptyState';
import type { EmptyStateProps } from './EmptyState';

const meta = {
  title: 'Components/EmptyState',
  component: EmptyState,
  // The stories write each block out, so the controls have nothing to drive.
  args: { title: 'Chưa có hoạt động nào' },
} satisfies Meta<typeof EmptyState>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The icons of the mockup's blocks: the page's own, not the library's (but the plus, calendar and upload). */
const UsersIcon = () => (
  <svg {...strokeIcon}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
    <path d="M16 3.13a4 4 0 0 1 0 7.75" />
  </svg>
);
const CloudOffIcon = () => (
  <svg {...strokeIcon}>
    <path d="m2 2 20 20" />
    <path d="M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193" />
    <path d="M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07" />
  </svg>
);
const RefreshIcon = () => (
  <svg {...strokeIcon}>
    <path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8" />
    <path d="M21 3v5h-5" />
  </svg>
);

/** The three blocks of the mockup (N1 and N2, (a), (c), (d)), each in the variant it is drawn in. */
const blocks = (variant: EmptyStateProps['variant']) =>
  ({
    activity: {
      variant,
      size: 'md',
      headingLevel: 4,
      title: 'Chưa có hoạt động nào',
      description: 'Ghi chú, cuộc gọi và email với khách hàng sẽ hiện ở đây.',
      actions: (
        <>
          <Button variant="primary">
            <PlusIcon />
            Thêm ghi chú
          </Button>
          <Button variant="secondary">
            <CalendarIcon />
            Lên lịch hẹn
          </Button>
        </>
      ),
    },
    customers: {
      variant,
      size: 'lg',
      icon: <UsersIcon />,
      title: 'Bạn chưa có khách hàng nào',
      description: 'Thêm khách hàng đầu tiên hoặc nhập từ tệp CSV.',
      actions: (
        <>
          <Button variant="primary">
            <PlusIcon />
            Thêm khách hàng
          </Button>
          <Button variant="secondary">
            <UploadIcon />
            Nhập từ CSV
          </Button>
        </>
      ),
    },
    failed: {
      variant,
      size: 'md',
      tone: 'danger',
      headingLevel: 4,
      icon: <CloudOffIcon />,
      title: 'Không tải được dữ liệu',
      description: 'Kiểm tra kết nối rồi thử lại.',
      actions: (
        <Button variant="secondary">
          <RefreshIcon />
          Thử lại
        </Button>
      ),
    },
  }) satisfies Record<string, EmptyStateProps>;

/** The box of a Card of the mockup: a heading, and the EmptyState in the space under it. */
const slot: CSSProperties = {
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  justifyContent: 'center',
};

function ActivityCard({ width, children }: { width: number; children: ReactNode }) {
  return (
    <Card style={{ width, boxSizing: 'border-box' }}>
      <CardHeader>
        <CardTitle>Hoạt động</CardTitle>
      </CardHeader>
      <CardContent style={slot}>{children}</CardContent>
    </Card>
  );
}

/** The page of N1 and N2 (c): its heading and sub-heading, and the EmptyState filling what is left. */
function Page({
  width,
  variant,
  children,
}: {
  width: number;
  variant: EmptyStateProps['variant'];
  children: ReactNode;
}) {
  return (
    <div
      className="page"
      style={{
        width,
        display: 'flex',
        flexDirection: 'column',
        gap: 8,
        boxSizing: 'border-box',
        padding: '16px 20px 20px',
        border: '1px solid var(--flg-control-border)',
        borderRadius: 'var(--flg-radius-lg)',
        fontFamily: 'var(--flg-font-sans)',
      }}
    >
      <div>
        <div
          style={{
            color: 'var(--flg-text)',
            fontSize: 'var(--flg-text-md)',
            fontWeight: 'var(--flg-weight-semibold)',
            lineHeight: 1.3,
          }}
        >
          Khách hàng
        </div>
        <div style={{ color: 'var(--flg-text-muted)', fontSize: 'var(--flg-text-xs)' }}>
          CRM · 0 khách hàng
        </div>
      </div>
      <div
        style={{
          flex: 1,
          display: 'flex',
          flexDirection: 'column',
          justifyContent: variant === 'row' ? 'flex-start' : 'center',
        }}
      >
        {children}
      </div>
    </div>
  );
}

/** The three blocks laid out as the mockup lays them: a Card above, and a page beside a Card. */
function Blocks({ variant }: { variant: NonNullable<EmptyStateProps['variant']> }) {
  const b = blocks(variant);
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 20, width: 1332 }}>
      <div>
        <ActivityCard width={520}>
          <EmptyState {...b.activity} />
        </ActivityCard>
      </div>
      <div style={{ display: 'flex', alignItems: 'stretch', gap: 20 }}>
        <Page width={892} variant={variant}>
          <EmptyState {...b.customers} />
        </Page>
        <ActivityCard width={420}>
          <EmptyState {...b.failed} />
        </ActivityCard>
      </div>
    </div>
  );
}

const emptyStates = (root: HTMLElement) =>
  Array.from(root.querySelectorAll<HTMLElement>('.flg-empty-state'));
const part = (state: Element, selector: string) => state.querySelector<HTMLElement>(selector)!;

/**
 * N1 (a), (c), (d): the icon in a glass disc with a pale ring, centred over the words and the
 * buttons. The disc is 56px at `md` and 76px at `lg`; the title 15.5px and 20px; the buttons are
 * 12px under the words, plus the 6px between the parts of the block. The text widths are the font's,
 * so none is asserted.
 */
export const EmptyStateDisc: Story = {
  tags: ['viewport-1440x900'],
  render: () => <Blocks variant="disc" />,
  play: async ({ canvasElement }) => {
    const [activity, customers, failed] = emptyStates(canvasElement);
    const disc = (state: Element) => {
      const box = part(state, '.flg-empty-state-icon').getBoundingClientRect();
      return [box.width, box.height];
    };
    await expect(disc(activity!)).toEqual([56, 56]);
    await expect(disc(customers!)).toEqual([76, 76]);
    await expect(disc(failed!)).toEqual([56, 56]);
    await expect(getComputedStyle(part(activity!, '.flg-empty-state-title')).fontSize).toBe(
      '15.5px',
    );
    await expect(getComputedStyle(part(customers!, '.flg-empty-state-title')).fontSize).toBe(
      '20px',
    );
    // The buttons are 18px under the words: 6px between the parts, then 12px of their own.
    const text = part(activity!, '.flg-empty-state-text').getBoundingClientRect();
    const actions = part(activity!, '.flg-empty-state-actions').getBoundingClientRect();
    await expect(actions.top - text.bottom).toBeCloseTo(18, 1);
    await expect(getComputedStyle(part(activity!, '.flg-empty-state-description')).maxWidth).toBe(
      '340px',
    );
    await expect(getComputedStyle(part(customers!, '.flg-empty-state-description')).maxWidth).toBe(
      '440px',
    );
    await expect(activity!.querySelector('[role]')).toBeNull();
    await expect(failed).toHaveAttribute('data-tone', 'danger');
    // The ring and the glass are not drawn in every mode, so the shadow is asserted in the ones that do.
    if (
      !matchMedia('(forced-colors: active)').matches &&
      !matchMedia('(prefers-contrast: more)').matches
    ) {
      await expect(getComputedStyle(part(activity!, '.flg-empty-state-icon')).boxShadow).not.toBe(
        'none',
      );
    }
  },
};

/**
 * N2 (a), (c), (d): a compact row. In a Card of 520px the block is narrower than 560px, so the buttons
 * go under the words, in the second column; on the page they are at the end of the row. The tile is
 * 40px at `md` and 56px at `lg`.
 */
export const EmptyStateRow: Story = {
  tags: ['viewport-1440x900'],
  render: () => <Blocks variant="row" />,
  play: async ({ canvasElement }) => {
    const [activity, customers, failed] = emptyStates(canvasElement);
    const tile = (state: Element) => {
      const box = part(state, '.flg-empty-state-icon').getBoundingClientRect();
      return [box.width, box.height];
    };
    await expect(tile(activity!)).toEqual([40, 40]);
    await expect(tile(customers!)).toEqual([56, 56]);
    for (const narrow of [activity!, failed!]) {
      const text = part(narrow, '.flg-empty-state-text').getBoundingClientRect();
      const actions = part(narrow, '.flg-empty-state-actions');
      await expect(actions.getBoundingClientRect().top).toBeGreaterThanOrEqual(text.bottom);
      await expect(getComputedStyle(actions).gridColumnStart).toBe('2');
    }
    const text = part(customers!, '.flg-empty-state-text').getBoundingClientRect();
    const actions = part(customers!, '.flg-empty-state-actions').getBoundingClientRect();
    await expect(actions.top).toBeLessThan(text.bottom);
    await expect(actions.left).toBeGreaterThanOrEqual(text.right);
  },
};

/** The line N2 turns at: a `row` block of 559px has its buttons under the words, one of 560px has them beside. */
export const EmptyStateRowWidths: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {[559, 560].map((width) => (
        <div key={width} style={{ width }} data-width={width}>
          <EmptyState {...blocks('row').activity} headingLevel={3} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const place = (width: number) => {
      const box = canvasElement.querySelector(`[data-width="${width}"]`)!;
      const text = part(box, '.flg-empty-state-text').getBoundingClientRect();
      return part(box, '.flg-empty-state-actions').getBoundingClientRect().top - text.bottom;
    };
    await expect(place(559)).toBeGreaterThanOrEqual(0);
    const wide = canvasElement.querySelector('[data-width="560"]')!;
    const text = part(wide, '.flg-empty-state-text').getBoundingClientRect();
    await expect(part(wide, '.flg-empty-state-actions').getBoundingClientRect().top).toBeLessThan(
      text.bottom,
    );
  },
};

/** A container sizes itself from outside, so in a flex row a `row` block must fill it, not shrink to nothing. */
export const EmptyStateInFlexRow: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', width: 600 }} data-testid="flex-parent">
      <EmptyState {...blocks('row').failed} />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const [state] = emptyStates(canvasElement);
    await expect(state!.offsetWidth).toBe(600);
  },
};

/** A `row` without an icon has no icon column: the buttons are at the end of the row, or under the words from their left edge. */
export const EmptyStateRowNoIcon: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 16 }}>
      {[559, 560].map((width) => (
        <div key={width} style={{ width }} data-width={width}>
          <EmptyState {...blocks('row').activity} headingLevel={3} icon={false} />
        </div>
      ))}
    </div>
  ),
  play: async ({ canvasElement }) => {
    const rects = (width: number) => {
      const box = canvasElement.querySelector(`[data-width="${width}"]`)!;
      return {
        inner: part(box, '.flg-empty-state-inner').getBoundingClientRect(),
        text: part(box, '.flg-empty-state-text').getBoundingClientRect(),
        actions: part(box, '.flg-empty-state-actions').getBoundingClientRect(),
      };
    };
    const wide = rects(560);
    await expect(wide.actions.top).toBeLessThan(wide.text.bottom);
    await expect(Math.abs(wide.actions.right - wide.inner.right)).toBeLessThanOrEqual(1);
    const narrow = rects(559);
    await expect(narrow.actions.top).toBeGreaterThanOrEqual(narrow.text.bottom);
    await expect(Math.abs(narrow.actions.left - narrow.text.left)).toBeLessThanOrEqual(1);
  },
};
