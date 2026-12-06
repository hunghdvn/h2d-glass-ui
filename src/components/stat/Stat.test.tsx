import { act, fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import type { ReactElement } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { Stat } from './Stat';
import type { StatLinkProps } from './Stat';

const K1 = {
  label: 'Doanh thu tháng 11',
  value: '1,28 tỷ ₫',
  delta: 0.125,
  comparison: 'so với tháng 10',
  icon: <svg data-icon="" />,
  trend: [920, 980, 950, 1040, 1100, 1070, 1180, 1280],
  locale: 'vi-VN',
  labels: { increase: (a: string) => `Tăng ${a}` },
};

let warn: ReturnType<typeof vi.spyOn>;
let consoleError: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetDevWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

const said = (message: string) => `${WARN_PREFIX} ${message}`;

describe('Stat', () => {
  it('draws K1: the head, the number with its line, and the foot with the chip and the comparison', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(<Stat ref={ref} {...K1} className="mine" data-testid="s" />);
    const root = container.firstElementChild as HTMLElement;
    expect(ref.current).toBe(root);
    expect(root).toHaveClass('flg-stat', 'flg-surface', 'mine');
    expect(root).toHaveAttribute('data-testid', 's');
    expect(root).toHaveAttribute('data-size', 'md');
    expect(root).toHaveAttribute('data-trend', 'good');
    expect([...root.children].map((c) => c.className)).toEqual([
      'flg-stat-head',
      'flg-stat-mid',
      'flg-stat-foot',
    ]);
    expect(root.querySelector('.flg-stat-icon')).toHaveAttribute('aria-hidden', 'true');
    expect(root.querySelector('.flg-stat-label')!.tagName).toBe('SPAN');
    const line = root.querySelector('svg.flg-stat-trend')!;
    expect(line).toHaveAttribute('viewBox', '0 0 100 32');
    expect(line).toHaveAttribute('preserveAspectRatio', 'none');
    expect(line).toHaveAttribute('aria-hidden', 'true');
    expect(line).toHaveAttribute('focusable', 'false');
    expect(line.querySelector('polyline')).toHaveAttribute(
      'points',
      '0,29 14.29,24.67 28.57,26.83 42.86,20.33 57.14,16 71.43,18.17 85.71,10.22 100,3',
    );
    const chip = root.querySelector('.flg-stat-delta')!;
    expect(chip).toHaveAttribute('data-trend', 'good');
    expect(chip.textContent).toBe('+12,5%Tăng 12,5%');
    expect(chip.querySelector('.flg-visually-hidden')).toHaveTextContent('Tăng 12,5%');
    expect(root.querySelector('.flg-stat-comparison')).toHaveTextContent('so với tháng 10');
  });

  it('leaves out what it is not given', () => {
    const { container } = render(<Stat label="Deals" value={24} />);
    const root = container.firstElementChild as HTMLElement;
    expect([...root.children].map((c) => c.className)).toEqual(['flg-stat-head', 'flg-stat-mid']);
    expect(root.querySelector('svg')).toBeNull();
    expect(root).not.toHaveAttribute('data-trend');
    expect(root).not.toHaveAttribute('data-interactive');
    expect(root).not.toHaveAttribute('aria-busy');
  });

  it('writes the suffix after a space, inside the element of the number', () => {
    render(<Stat label="Leave" value={9} suffix="/ 12 ngày" />);
    expect(document.querySelector('.flg-stat-value')!.textContent).toBe('9 / 12 ngày');
    expect(document.querySelector('.flg-stat-value > .flg-stat-suffix')).not.toBeNull();
  });

  // RF2
  it('shows 0 as a number, and noValue for null', () => {
    const { rerender } = render(<Stat label="x" value={0} />);
    expect(document.querySelector('.flg-stat-value')!.textContent).toBe('0');
    rerender(<Stat label="x" value={null} labels={{ noValue: 'Chưa có' }} />);
    expect(document.querySelector('.flg-stat-value')).toHaveTextContent('Chưa có');
  });

  it('says Down and No change in words, and draws no arrow for no change', () => {
    const { rerender } = render(<Stat label="x" value={24} delta={-3} deltaFormat={{}} />);
    expect(document.querySelector('.flg-stat-delta')!.textContent).toBe('\u22123Down 3');
    rerender(<Stat label="x" value={24} delta={0} />);
    const chip = document.querySelector('.flg-stat-delta')!;
    expect(chip.textContent).toBe('0%No change');
    expect(chip.querySelector('svg')).toBeNull();
    expect(chip).toHaveAttribute('data-trend', 'neutral');
  });

  it('reads goodDirection="down": a rise is bad, on the card and on the chip, with the arrow up', () => {
    render(
      <Stat
        label="Tỷ lệ nghỉ việc"
        value="3,2%"
        delta={0.4}
        deltaFormat={(d, l) => `${new Intl.NumberFormat(l).format(d)} điểm`}
        goodDirection="down"
        locale="vi-VN"
      />,
    );
    expect(document.querySelector('.flg-stat')).toHaveAttribute('data-trend', 'bad');
    expect(document.querySelector('.flg-stat-delta')).toHaveAttribute('data-trend', 'bad');
    expect(document.querySelector('.flg-stat-delta path')).toHaveAttribute('d', 'M12 19V5');
  });

  it('draws the bar in the foot without a delta, named by the label, in the percent of the locale', () => {
    render(
      <Stat label="Ngày phép còn lại" value={9} locale="vi-VN" progress={{ value: 9, max: 12 }} />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Ngày phép còn lại' });
    expect(bar.parentElement).toHaveClass('flg-stat-foot');
    expect(bar).toHaveAttribute('data-variant', 'thin');
    expect(bar).toHaveAttribute('aria-valuetext', '75%');
    expect(bar.querySelector('.flg-progress-value')).toHaveTextContent('75%');
  });

  it('hands valueText and the label of the progress to the bar', () => {
    render(
      <Stat
        label="Leave"
        value={9}
        progress={{ value: 9, max: 12, label: 'Đã dùng 3 ngày', valueText: 'còn 75%' }}
      />,
    );
    const bar = screen.getByRole('progressbar', { name: 'Đã dùng 3 ngày' });
    expect(bar).toHaveAttribute('aria-valuetext', 'còn 75%');
    expect(bar).not.toHaveAttribute('aria-label');
  });

  it('names the bar from a number label, and from progress.label when the label is a node', () => {
    const { unmount } = render(<Stat label={42} value={9} progress={{ value: 9, max: 12 }} />);
    expect(screen.getByRole('progressbar', { name: '42' })).toBeInTheDocument();
    unmount();
    render(
      <Stat
        label={<em>Leave</em>}
        value={9}
        progress={{ value: 9, max: 12, label: 'Leave used' }}
      />,
    );
    expect(screen.getByRole('progressbar', { name: 'Leave used' })).toBeInTheDocument();
  });

  it('puts the bar on a row of its own after the foot when there is a delta too', () => {
    render(<Stat label="Leave" value={9} delta={-0.1} progress={{ value: 9, max: 12 }} />);
    const bar = screen.getByRole('progressbar');
    expect(bar.parentElement).toHaveClass('flg-stat');
    expect(bar.previousElementSibling).toHaveClass('flg-stat-foot');
  });

  it('puts the bar after the comparison in the foot when there is no delta', () => {
    render(
      <Stat label="Leave" value={9} comparison="so với 2025" progress={{ value: 9, max: 12 }} />,
    );
    const bar = screen.getByRole('progressbar');
    expect(bar.parentElement).toHaveClass('flg-stat-foot');
    expect(bar.previousElementSibling).toHaveClass('flg-stat-comparison');
  });

  it('draws the foot for a comparison alone', () => {
    const { container } = render(<Stat label="x" value={1} comparison="so với 2025" />);
    const root = container.firstElementChild as HTMLElement;
    expect([...root.children].map((c) => c.className)).toEqual([
      'flg-stat-head',
      'flg-stat-mid',
      'flg-stat-foot',
    ]);
  });

  it('draws no bar for a value that is not finite, and warns', () => {
    render(<Stat label="Leave" value={9} progress={{ value: Number.NaN }} />);
    expect(screen.queryByRole('progressbar')).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      said('<Stat> progress.value is not a finite number; no bar is drawn.'),
    );
  });

  it('makes the label a link stretched over the card, and hands its props to renderLink', () => {
    const renderLink = vi.fn(({ children, ...props }: StatLinkProps) => (
      <a {...props} data-router="">
        {children}
      </a>
    ));
    render(<Stat label="Revenue" value={1} href="/revenue" renderLink={renderLink} />);
    expect(renderLink).toHaveBeenCalledExactlyOnceWith({
      href: '/revenue',
      className: 'flg-stat-label',
      children: 'Revenue',
    });
    expect(screen.getByRole('link', { name: 'Revenue' })).toHaveAttribute('data-router', '');
    expect(document.querySelector('.flg-stat')).toHaveAttribute('data-interactive', '');
  });

  it('makes the label a button with onSelect', () => {
    const onSelect = vi.fn();
    render(<Stat label="Deals" value={24} onSelect={onSelect} />);
    const button = screen.getByRole('button', { name: 'Deals' });
    expect(button).toHaveAttribute('type', 'button');
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledOnce();
  });

  it('makes a link of href and onSelect together, and warns', () => {
    const onSelect = vi.fn();
    render(<Stat label="Deals" value={24} href="/deals" onSelect={onSelect} />);
    expect(screen.getByRole('link', { name: 'Deals' })).toHaveAttribute('href', '/deals');
    expect(screen.queryByRole('button')).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      said('<Stat> has both href and onSelect; the href wins and onSelect is ignored.'),
    );
  });

  it('is not pressable without a label, and warns', () => {
    render(<Stat label="" value={24} href="/deals" />);
    expect(document.querySelector('a')).toBeNull();
    expect(document.querySelector('.flg-stat')).not.toHaveAttribute('data-interactive');
    expect(warn).toHaveBeenCalledWith(
      said(
        '<Stat> href, onSelect and renderLink need a label: the link or button is the label, stretched over the card. Without one the card is not pressable.',
      ),
    );
  });

  it('warns about renderLink without href', () => {
    render(
      <Stat label="x" value={1} renderLink={({ children, ...p }) => <a {...p}>{children}</a>} />,
    );
    expect(warn).toHaveBeenCalledWith(said('<Stat> renderLink has no effect without href.'));
  });

  it('uses md and warns for a size that is not sm or md', () => {
    render(<Stat label="x" value={1} size={'xl' as never} />);
    expect(document.querySelector('.flg-stat')).toHaveAttribute('data-size', 'md');
    expect(warn).toHaveBeenCalledWith(said("<Stat> size is 'sm' or 'md'; 'md' is used."));
  });

  it('reads an unknown goodDirection as up, and warns', () => {
    render(<Stat label="x" value={1} delta={0.1} goodDirection={'sideways' as never} />);
    expect(document.querySelector('.flg-stat')).toHaveAttribute('data-trend', 'good');
    expect(warn).toHaveBeenCalledWith(
      said("<Stat> goodDirection is 'up', 'down' or 'none'; 'up' is used."),
    );
  });

  it('draws no chip for a delta that is not finite, and warns', () => {
    const { container } = render(<Stat label="x" value={1} delta={Number.NaN} />);
    expect(container.querySelector('.flg-stat-delta')).toBeNull();
    expect(container.firstElementChild).not.toHaveAttribute('data-trend');
    expect(container.querySelector('.flg-stat-foot')).toBeNull();
    expect(warn).toHaveBeenCalledWith(
      said('<Stat> delta is not a finite number; no change is shown.'),
    );
  });

  it('shows skeletons while loading, keeps the label and its link, and draws no line, chip or bar', () => {
    render(<Stat {...K1} href="/revenue" progress={{ value: 1 }} loading />);
    const root = document.querySelector('.flg-stat')!;
    expect(root).toHaveAttribute('aria-busy', 'true');
    expect(root).not.toHaveAttribute('data-trend');
    const rect = root.querySelector<HTMLElement>(
      '.flg-stat-mid > .flg-skeleton[data-shape="rect"]',
    )!;
    expect([rect.style.width, rect.style.height]).toEqual(['58%', '32px']);
    expect(
      root.querySelector<HTMLElement>('.flg-stat-foot > .flg-skeleton[data-shape="text"]')!.style
        .width,
    ).toBe('72%');
    expect(root.querySelector('.flg-stat-trend, .flg-stat-delta, [role="progressbar"]')).toBeNull();
    expect(screen.getByRole('link', { name: 'Doanh thu tháng 11' })).toHaveAttribute(
      'href',
      '/revenue',
    );
  });

  it('does not look at delta, trend and progress while loading, so they warn about nothing', () => {
    render(
      <Stat
        label="x"
        value={1}
        delta={Number.NaN}
        trend={[1]}
        progress={{ value: Number.NaN }}
        loading
      />,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('has no glass with surface={false}', () => {
    render(<Stat label="x" value={1} surface={false} />);
    expect(document.querySelector('.flg-stat')).not.toHaveClass('flg-surface');
    expect(document.querySelector('.flg-stat')).toHaveAttribute('data-surface', 'false');
  });

  // RF3
  it('renders on a server, every part, and a format Intl refuses does not throw', () => {
    const html = renderToString(
      <Stat {...K1} href="/revenue" progress={{ value: 9, max: 12, valueText: 'còn 75%' }} />,
    );
    expect(html).toContain('class="flg-stat flg-surface"');
    expect(html).toContain('points="0,29 14.29,24.67');
    expect(html).toContain('aria-valuetext="còn 75%"');
    expect(() =>
      renderToString(
        <Stat
          label="x"
          value={5}
          format={{ style: 'currency' }}
          delta={1}
          deltaFormat={{ style: 'currency' }}
        />,
      ),
    ).not.toThrow();
  });

  it('hydrates the HTML of the server with no mismatch', async () => {
    const element: ReactElement = (
      <Stat {...K1} href="/revenue" progress={{ value: 9, max: 12, valueText: 'còn 75%' }} />
    );
    const host = document.createElement('div');
    host.innerHTML = renderToString(element);
    document.body.append(host);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(host, element);
    });
    expect(consoleError).not.toHaveBeenCalled();
    act(() => root!.unmount());
    host.remove();
  });
});
