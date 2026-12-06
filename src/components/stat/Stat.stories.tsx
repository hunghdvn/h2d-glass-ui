import type { Meta, StoryObj } from '@storybook/react-vite';
import type { CSSProperties, ReactNode } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';
import { realUserEvent } from '../../../.storybook/real-input';
import { CalendarIcon, strokeIcon } from '../../internal/icons';
import { Card, CardContent, CardHeader, CardTitle } from '../card/Card';
import { Stat } from './Stat';
import type { StatProps } from './Stat';

const meta = {
  title: 'Components/Stat',
  component: Stat,
  // The stories write each card out, so the controls have nothing to drive.
  args: { label: 'Doanh thu', value: 0 },
} satisfies Meta<typeof Stat>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The icons of the mockup's four cards: the page's own, not the library's (but the calendar). */
const BanknoteIcon = () => (
  <svg {...strokeIcon}>
    <rect x="2" y="6" width="20" height="12" rx="2" />
    <circle cx="12" cy="12" r="2" />
    <path d="M6 12h.01M18 12h.01" />
  </svg>
);
const BriefcaseIcon = () => (
  <svg {...strokeIcon}>
    <path d="M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16" />
    <rect x="2" y="6" width="20" height="14" rx="2" />
  </svg>
);
const UserMinusIcon = () => (
  <svg {...strokeIcon}>
    <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
    <circle cx="9" cy="7" r="4" />
    <path d="M22 11h-6" />
  </svg>
);

const vi = {
  locale: 'vi-VN',
  labels: {
    increase: (amount: string) => `Tăng ${amount}`,
    decrease: (amount: string) => `Giảm ${amount}`,
    unchanged: 'Không đổi',
  },
} satisfies Pick<StatProps, 'locale' | 'labels'>;

const REVENUE_TREND = [920, 980, 950, 1040, 1100, 1070, 1180, 1280];
const LEAVING_TREND = [2.6, 2.7, 2.6, 2.8, 2.9, 2.8, 3, 3.2];

/** The four cards of the mockup (K1), each a link, so that the whole card can be pressed. */
const cards = {
  revenue: {
    ...vi,
    label: 'Doanh thu tháng 11',
    icon: <BanknoteIcon />,
    value: '1,28 tỷ ₫',
    delta: 0.125,
    comparison: 'so với tháng 10',
    trend: REVENUE_TREND,
    href: '#stat-revenue',
  },
  deals: {
    ...vi,
    label: 'Deal đang mở',
    icon: <BriefcaseIcon />,
    value: 24,
    delta: -3,
    deltaFormat: {},
    comparison: 'so với tuần trước',
    href: '#stat-deals',
  },
  leaving: {
    ...vi,
    label: 'Tỷ lệ nghỉ việc',
    icon: <UserMinusIcon />,
    value: 0.032,
    format: { style: 'percent', maximumFractionDigits: 1 },
    delta: 0.4,
    deltaFormat: (delta: number, locale: string) =>
      `${new Intl.NumberFormat(locale).format(delta)} điểm`,
    goodDirection: 'down',
    comparison: 'so với quý 3',
    trend: LEAVING_TREND,
    href: '#stat-leaving',
  },
  leave: {
    ...vi,
    label: 'Ngày phép còn lại',
    icon: <CalendarIcon />,
    value: 9,
    suffix: '/ 12 ngày',
    progress: { value: 9, max: 12, label: 'Đã dùng 3 ngày', valueText: 'còn 75%' },
    href: '#stat-leave',
  },
} satisfies Record<string, StatProps>;

const grid = (columns: number, gap: number, width: number): CSSProperties => ({
  display: 'grid',
  gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))`,
  gap,
  width,
});

function Row({ children }: { children: ReactNode }) {
  return <div style={grid(4, 16, 1280)}>{children}</div>;
}

/** What the chip shows to the eye: the text of its `aria-hidden` span, not the words hidden for readers. */
const chipText = (card: Element) =>
  card.querySelector('.flg-stat-delta > span[aria-hidden="true"]')!.textContent;

const statsOf = (root: HTMLElement) => Array.from(root.querySelectorAll<HTMLElement>('.flg-stat'));

/**
 * K1 (a): a row of four cards, a grid of the app's own. The number is 28px, the sparkline 84 by 30
 * beside it, and the chip, in the colour of the news, is followed by the comparison. The bar of the
 * last card takes the place of the chip's row. The text widths are the font's, so none is asserted.
 */
export const StatRow: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <Row>
      <Stat {...cards.revenue} />
      <Stat {...cards.deals} />
      <Stat {...cards.leaving} />
      <Stat {...cards.leave} />
    </Row>
  ),
  play: async ({ canvasElement }) => {
    const [revenue, deals, leaving, leave] = statsOf(canvasElement);
    const value = getComputedStyle(revenue!.querySelector('.flg-stat-value')!);
    await expect(value.fontSize).toBe('28px');
    await expect(value.fontWeight).toBe('600');
    await expect(getComputedStyle(revenue!.querySelector('.flg-stat-label')!).fontSize).toBe(
      '12.5px',
    );
    const box = getComputedStyle(revenue!);
    await expect(box.padding).toBe('16px');
    await expect(box.rowGap).toBe('8px');
    const trend = revenue!.querySelector('.flg-stat-trend')!.getBoundingClientRect();
    await expect([trend.width, trend.height]).toEqual([84, 30]);
    await expect(getComputedStyle(revenue!.querySelector('.flg-stat-delta')!).padding).toBe(
      '3px 8px 3px 6px',
    );
    await expect(getComputedStyle(revenue!.querySelector('.flg-stat-mid')!).minHeight).toBe('32px');
    await expect(leaving!.querySelector('.flg-stat-delta')).toHaveAttribute('data-trend', 'bad');
    await expect(chipText(leaving!)).toBe('+0,4 điểm');
    await expect(chipText(deals!)).toBe('−3');
    await expect(leave!.querySelector('[role="progressbar"]')).toHaveAttribute(
      'aria-valuetext',
      'còn 75%',
    );
  },
};

/**
 * K1 (b), (c): the first card under the pointer (the harness hovers it, through `data-visual-hover`),
 * the second with the keyboard focus, which the play gives it, and the third while it loads.
 */
export const StatStates: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <Row>
      <Stat {...cards.revenue} data-visual-hover="" />
      <Stat {...cards.deals} />
      <Stat {...cards.leaving} loading />
      <Stat {...cards.leave} />
    </Row>
  ),
  play: async ({ canvas, canvasElement }) => {
    const link = canvas.getByRole('link', { name: 'Deal đang mở' });
    link.focus({ focusVisible: true });
    await expect(link).toHaveFocus();
    await expect(link.matches(':focus-visible')).toBe(true);
    // The ring is an outline in every mode: the glow of the box-shadow is not drawn in all of them.
    await expect(getComputedStyle(link.closest('.flg-stat')!).outlineStyle).toBe('solid');
    const [, , loading] = statsOf(canvasElement);
    await expect(loading).toHaveAttribute('aria-busy', 'true');
  },
};

/** K1 (d), (e): the same cards in about 650px, two by two, and a card with an icon beside one without. */
export const StatCompact: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 28 }}>
      <div style={grid(2, 12, 650)}>
        <Stat {...cards.revenue} />
        <Stat {...cards.deals} />
        <Stat {...cards.leaving} />
        <Stat {...cards.leave} />
      </div>
      <div style={{ ...grid(2, 12, 650), flex: 1 }}>
        <Stat {...cards.deals} />
        <Stat {...cards.deals} icon={undefined} />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const all = statsOf(canvasElement);
    await expect(all).toHaveLength(6);
    await expect(all[4]!.querySelector('.flg-stat-icon')).not.toBeNull();
    await expect(all[5]!.querySelector('.flg-stat-icon')).toBeNull();
  },
};

/**
 * What the mockup does not draw: `size="sm"`, a Stat with no glass inside a Card, a change that is
 * neither good nor bad (a neutral chip with its arrow), and a change of zero (a chip with no arrow,
 * and the bar in a row of its own).
 */
export const StatOptions: Story = {
  tags: ['viewport-1440x720'],
  render: () => (
    <Row>
      <Stat {...cards.revenue} size="sm" />
      <Card>
        <CardHeader>
          <CardTitle>Tổng quan</CardTitle>
        </CardHeader>
        <CardContent>
          <Stat {...cards.deals} surface={false} />
        </CardContent>
      </Card>
      <Stat
        {...vi}
        label="Khách hàng mới"
        icon={<UserMinusIcon />}
        value={18}
        delta={0.05}
        goodDirection="none"
        comparison="so với tuần trước"
        href="#stat-customers"
      />
      <Stat {...cards.leave} delta={0} />
    </Row>
  ),
  play: async ({ canvasElement }) => {
    const [small, inCard, customers, zero] = statsOf(canvasElement);
    await expect(getComputedStyle(small!.querySelector('.flg-stat-value')!).fontSize).toBe('20px');
    await expect(getComputedStyle(small!).padding).toBe('12px');
    await expect(inCard!.classList.contains('flg-surface')).toBe(false);
    await expect(getComputedStyle(inCard!).padding).toBe('0px');
    await expect(customers!.querySelector('.flg-stat-delta')).toHaveAttribute(
      'data-trend',
      'neutral',
    );
    await expect(customers!.querySelector('.flg-stat-delta svg')).not.toBeNull();
    await expect(zero!.querySelector('.flg-stat-delta')).toHaveAttribute('data-trend', 'neutral');
    await expect(zero!.querySelector('.flg-stat-delta svg')).toBeNull();
    const bar = zero!.querySelector('[role="progressbar"]')!;
    await expect(bar.parentElement).toBe(zero);
  },
};

const onPressCard = fn();

/**
 * A press anywhere on a card that can be pressed is a press of its label, which is stretched over it:
 * on the number or the line with a button, on the comparison with a link, on the number with a
 * router's link. Real mouse input, since a hit test is what the stretched label is for.
 */
export const StatPressAnywhere: Story = {
  tags: ['no-visual'],
  render: () => {
    return (
      <div style={grid(3, 16, 1280)}>
        <Stat
          {...cards.revenue}
          href={undefined}
          onSelect={onPressCard}
          data-testid="button-card"
        />
        <Stat
          {...cards.deals}
          progress={cards.leave.progress}
          href="#stat-revenue"
          data-testid="link-card"
        />
        <Stat
          {...cards.leaving}
          href="#stat-router"
          // The content is in `children`, which the linter cannot see through the props.
          // eslint-disable-next-line jsx-a11y/anchor-has-content
          renderLink={(props) => <a {...props} data-router="" />}
          data-testid="router-card"
        />
        <Stat
          {...cards.deals}
          loading
          href="#stat-revenue"
          // eslint-disable-next-line jsx-a11y/anchor-has-content
          renderLink={(props) => <a {...props} data-loading-router="" />}
          data-testid="loading-card"
        />
      </div>
    );
  },
  play: async ({ canvas }) => {
    const real = await realUserEvent();
    if (!real) return;
    const buttonCard = canvas.getByTestId('button-card');
    onPressCard.mockClear();
    // A press is made on the card at the offset of the part, so that the card is what Playwright
    // aims at; what lies under that point is the label, stretched over the card.
    const pressOn = async (card: HTMLElement, part: Element) => {
      const corner = card.getBoundingClientRect();
      const rect = part.getBoundingClientRect();
      const spot = {
        x: rect.x + rect.width / 2 - corner.x,
        y: rect.y + rect.height / 2 - corner.y,
      };
      const hit = document.elementFromPoint(corner.x + spot.x, corner.y + spot.y);
      await expect(card.querySelector('.flg-stat-label')!.contains(hit)).toBe(true);
      await real.click(card, { position: spot });
    };
    for (const part of ['.flg-stat-value', '.flg-stat-trend']) {
      await pressOn(buttonCard, buttonCard.querySelector(part)!);
    }
    await waitFor(() => expect(onPressCard).toHaveBeenCalledTimes(2));

    const linkCard = canvas.getByTestId('link-card');
    // The browser is not left to follow the fragment, which would move this page under the runner:
    // the press is seen on its way to the link, and stopped there.
    const link = linkCard.querySelector<HTMLAnchorElement>('a.flg-stat-label')!;
    const followed: boolean[] = [];
    const guard = (event: MouseEvent) => {
      if (event.target !== link) return;
      followed.push(!event.defaultPrevented);
      event.preventDefault();
    };
    window.addEventListener('click', guard);
    try {
      await pressOn(linkCard, linkCard.querySelector('.flg-stat-comparison')!);
      await waitFor(() => expect(followed).toEqual([true]));
      // The bar is a part of the card too: a press on it follows the link, not nothing.
      await pressOn(linkCard, linkCard.querySelector('.flg-progress-track')!);
      await waitFor(() => expect(followed).toEqual([true, true]));
    } finally {
      window.removeEventListener('click', guard);
    }
    await expect(link.getAttribute('href')).toBe('#stat-revenue');

    const routerCard = canvas.getByTestId('router-card');
    const routerLink = routerCard.querySelector<HTMLElement>('[data-router]')!;
    let routed = 0;
    routerLink.addEventListener('click', (event) => {
      event.preventDefault();
      routed += 1;
    });
    await pressOn(routerCard, routerCard.querySelector('.flg-stat-value')!);
    await waitFor(() => expect(routed).toBe(1));

    // A card that is loading can still be pressed: the skeletons let the press through to the link.
    const loadingCard = canvas.getByTestId('loading-card');
    const loadingLink = loadingCard.querySelector<HTMLElement>('[data-loading-router]')!;
    let loadingRouted = 0;
    loadingLink.addEventListener('click', (event) => {
      event.preventDefault();
      loadingRouted += 1;
    });
    const skeletons = loadingCard.querySelectorAll('.flg-skeleton');
    await expect(skeletons).toHaveLength(2);
    for (const [index, skeleton] of Array.from(skeletons).entries()) {
      await pressOn(loadingCard, skeleton);
      await waitFor(() => expect(loadingRouted).toBe(index + 1));
    }
  },
};

/** Tab reaches the label, and the ring is drawn on the card, above its neighbours; Enter presses a button. */
export const StatKeyboardRing: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={grid(2, 16, 640)}>
      <Stat {...cards.deals} href={undefined} onSelect={fn()} data-testid="button-card" />
      <Stat {...cards.revenue} data-testid="link-card" />
    </div>
  ),
  play: async ({ canvas }) => {
    // Real keys when the runner has them: after a real mouse press (the story before) only a real key
    // makes the focus visible, as it does for a person.
    const real = await realUserEvent();
    const ringOf = (card: HTMLElement) => {
      const style = getComputedStyle(card);
      return [style.outlineStyle, style.zIndex];
    };

    // Tab reaches the button in every engine; Safari's Tab skips links, so the link is given the focus.
    await (real ?? userEvent).tab();
    const button = canvas.getByRole('button', { name: 'Deal đang mở' });
    await expect(button).toHaveFocus();
    await expect(button.matches(':focus-visible')).toBe(true);
    await expect(ringOf(canvas.getByTestId('button-card'))).toEqual(['solid', '1']);
    let presses = 0;
    button.addEventListener('click', () => (presses += 1));
    await (real ?? userEvent).keyboard('{Enter}');
    await waitFor(() => expect(presses).toBe(1));

    const link = canvas.getByRole('link', { name: 'Doanh thu tháng 11' });
    link.focus({ focusVisible: true });
    await expect(link).toHaveFocus();
    await expect(link.matches(':focus-visible')).toBe(true);
    await expect(ringOf(canvas.getByTestId('link-card'))).toEqual(['solid', '1']);
    // The ring goes with the focus.
    await expect(ringOf(canvas.getByTestId('button-card'))).toEqual(['none', 'auto']);
  },
};
