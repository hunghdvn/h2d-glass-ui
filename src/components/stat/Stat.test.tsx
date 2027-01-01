import { act, fireEvent, render, screen } from '@testing-library/react';
import * as ReactModule from 'react';
import { Profiler, StrictMode, Suspense, createRef, useEffect } from 'react';
import type { CSSProperties, ReactElement, ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { hydrateRoot } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { fakeAnimations } from '../../../tests/fake-animations';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { Stat } from './Stat';
import type { StatLinkProps, StatProps } from './Stat';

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
beforeEach(() => {
  resetDevWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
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
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const element: ReactElement = (
      <Stat {...K1} href="/revenue" progress={{ value: 9, max: 12, valueText: 'còn 75%' }} />
    );
    const host = document.createElement('div');
    host.innerHTML = renderToString(element);
    // React 18 warns about a layout effect in a server render, which is the test's jsdom: a real
    // server has no document, and the library takes a plain effect there. Anything else still fails.
    const others = consoleError.mock.calls.filter(
      ([message]) => !String(message).includes('useLayoutEffect does nothing on the server'),
    );
    expect(others).toEqual([]);
    consoleError.mockClear();
    document.body.append(host);
    let root: ReturnType<typeof hydrateRoot> | undefined;
    await act(async () => {
      root = hydrateRoot(host, element);
    });
    expect(consoleError).not.toHaveBeenCalled();
    act(() => root!.unmount());
    host.remove();
    consoleError.mockRestore();
  });
});

// React 19.2 has <Activity>; React 18 has not, so the test that uses it runs on React 19 only. A
// namespace import, so that the missing export is undefined rather than an error on React 18.
const Activity = (ReactModule as { Activity?: typeof ReactModule.Activity }).Activity;

// How it looks on its way, and that it goes at all in a browser, is in `MotionStat.stories.tsx`.
describe('the number of a Stat that changes', () => {
  let web: ReturnType<typeof fakeAnimations>;
  /** What waits for the next frame, which only a test draws. */
  let frames: Map<number, FrameRequestCallback>;
  beforeEach(() => {
    web = fakeAnimations();
    frames = new Map();
    let last = 0;
    vi.spyOn(globalThis, 'requestAnimationFrame').mockImplementation((callback) => {
      last += 1;
      frames.set(last, callback);
      return last;
    });
    vi.spyOn(globalThis, 'cancelAnimationFrame').mockImplementation((id) => void frames.delete(id));
  });
  afterEach(() => web.remove());

  const COUNTS = { '--flg-duration-count': '550ms' } as CSSProperties;
  const PERCENT = { style: 'percent', maximumFractionDigits: 1 } as const;
  const stat = (props: Partial<StatProps>) => (
    <div style={COUNTS}>
      <Stat label="x" value={null} {...props} />
    </div>
  );
  const number = () => document.querySelector<HTMLElement>('.flg-stat-value')!;
  /** What the eye sees of it: not what is there for a screen reader alone. */
  const seen = () => {
    const copy = number().cloneNode(true) as HTMLElement;
    copy.querySelector('.flg-visually-hidden')?.remove();
    return copy.textContent;
  };
  /** What a screen reader reads of it. */
  const told = () => {
    const copy = number().cloneNode(true) as HTMLElement;
    copy.querySelector('[aria-hidden]')?.remove();
    return copy.textContent;
  };
  const isCounting = () => number().querySelector('[aria-hidden]') !== null;
  /** Draws a frame in which the last count has come this far. */
  const draw = (progress: number | null) => {
    web.animations.at(-1)!.effect.getComputedTiming.mockReturnValue({ progress });
    act(() => {
      const due = [...frames.values()];
      frames.clear();
      for (const callback of due) callback(0);
    });
  };
  /** The browser has begun with the last count, and has it this far until it is told another time. */
  const begin = (startTime: number, progress: number) => {
    const animation = web.animations.at(-1)!;
    const timing = animation.effect.getComputedTiming.mockReturnValue({ progress });
    animation.startTime = startTime;
    animation.timeline.currentTime = 700;
    Object.defineProperty(animation, 'currentTime', {
      set: (time: number) => timing.mockReturnValue({ progress: time / 550 }),
    });
  };
  /** No animation runs any more, and no frame is asked for. */
  const expectStopped = () => {
    for (const { cancel } of web.animations) expect(cancel).toHaveBeenCalled();
    expect(frames.size).toBe(0);
  };
  /** Nothing is left of any count: it reads as a Stat that always had this value. */
  const expectAtRest = (props: Partial<StatProps>) => {
    expectStopped();
    const html = number().outerHTML;
    const other = render(stat(props));
    expect(html).toBe(other.container.querySelector('.flg-stat-value')!.outerHTML);
    other.unmount();
  };

  it('counts from the one that is there, and says the new one to a screen reader', () => {
    const at = (value: number): Partial<StatProps> => ({
      value,
      format: PERCENT,
      locale: 'vi-VN',
      suffix: '/ tháng',
    });
    const { rerender } = render(stat(at(0.028)));
    const element = number();
    const suffix = element.querySelector('.flg-stat-suffix');
    rerender(stat(at(0.5)));
    expect(web.animate).toHaveBeenCalledExactlyOnceWith([], { duration: 550, fill: 'both' });
    expect(web.animate.mock.contexts).toEqual([element]);
    expect(seen()).toBe('2,8% / tháng');
    expect(told()).toBe('50% / tháng');
    draw(0.5);
    expect(seen()).toBe('47,1% / tháng');
    expect(told()).toBe('50% / tháng');
    draw(1);
    expectAtRest(at(0.5));
    // What an app has in the suffix, as a button with the focus, stays as it is.
    expect(number()).toBe(element);
    expect(element.querySelector('.flg-stat-suffix')).toBe(suffix);
  });

  describe('on a page that a server has written', () => {
    /** Takes over `html`, which a server has written, with the Stat that the browser writes. */
    const hydrate = async (html: string, props: Partial<StatProps>) => {
      const reported = vi.fn();
      vi.spyOn(console, 'error').mockImplementation(reported);
      const host = document.body.appendChild(document.createElement('div'));
      host.innerHTML = html;
      const written: string[] = [];
      const observer = new MutationObserver((records) => {
        written.push(...records.map(({ type }) => type));
      });
      observer.observe(host, { characterData: true, childList: true, subtree: true });
      let root: ReturnType<typeof hydrateRoot>;
      await act(async () => {
        root = hydrateRoot(host, stat(props), { onRecoverableError: reported });
      });
      onTestFinished(() => {
        act(() => root.unmount());
        host.remove();
      });
      return {
        reported,
        written,
        rerender: (next: Partial<StatProps>) => act(() => root.render(stat(next))),
      };
    };
    const servedWith = (props: Partial<StatProps>) => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      return renderToString(stat(props));
    };

    // A server and a browser do not write every number of every language alike: in Spanish, 1280
    // million euros are "1280\u00a0M\u00a0€" in Node and "1280\u00a0M€" in Safari.
    it.each([
      ['', undefined],
      [' and its suffix', 'nhân sự'],
    ])('writes a number%s as the browser does, and counts from it', async (_, suffix) => {
      const around = suffix ? ` ${suffix}` : '';
      const html = servedWith({ value: 1280, suffix });
      expect(html).toContain('1,280');
      expect(html).not.toMatch(/hydration/i);
      const { reported, written, rerender } = await hydrate(html.replace('1,280', '1.280'), {
        value: 1280,
        suffix,
      });
      expect(reported).not.toHaveBeenCalled();
      expect(number().textContent).toBe(`1,280${around}`);
      expect(written).toEqual(['characterData']);

      const served = number();
      rerender({ value: 1290, suffix });
      expect(number()).toBe(served);
      expect(web.animate).toHaveBeenCalledOnce();
      draw(0);
      expect(seen()).toBe(`1,280${around}`);
      draw(1);
      expectStopped();
      expect(isCounting()).toBe(false);
      expect(served.textContent).toBe(`1,290${around}`);
    });

    it('shows the number of the browser when the server had another one, with no count', async () => {
      const html = servedWith({ value: 0, suffix: 'days' });
      const { reported } = await hydrate(html, { value: 1234, suffix: 'days' });
      expect(number().textContent).toBe('1,234 days');
      expect(reported).not.toHaveBeenCalled();
      expect(web.animate).not.toHaveBeenCalled();
    });

    it('leaves a text of the app to React, which reports one that differs and puts it right', async () => {
      const { reported } = await hydrate(servedWith({ value: '0 deals' }), { value: '12 deals' });
      expect(reported).toHaveBeenCalled();
      expect(number().textContent).toBe('12 deals');
    });

    it('writes nothing when both read alike, nor after a later commit', async () => {
      const props = { value: 1280, suffix: 'deals' };
      const { reported, written, rerender } = await hydrate(servedWith(props), props);
      expect(reported).not.toHaveBeenCalled();
      expect(written).toEqual([]);
      // An extension of the browser has written in it since.
      number().firstChild!.nodeValue = '1 280';
      rerender({ ...props, comparison: 'this month' });
      expect(number().textContent).toBe('1 280 deals');
    });
  });

  it('shows whole numbers between two whole numbers', () => {
    const { rerender } = render(stat({ value: 1200 }));
    rerender(stat({ value: 1350 }));
    const all: string[] = [];
    for (let progress = 0; progress < 1; progress += 0.04) {
      draw(progress);
      all.push(seen()!);
    }
    expect(all.filter((one) => !/^1,\d{3}$/.test(one))).toEqual([]);
    expect([all[0], all.at(-1)]).toEqual(['1,200', '1,350']);
    expect(all).toEqual([...all].sort());
  });

  it('shows as many decimals as the two numbers have, without the noise of floating point', () => {
    const { rerender } = render(stat({ value: 0.1 + 0.2 }));
    rerender(stat({ value: 0.7 * 3 }));
    const all: string[] = [];
    for (let progress = 0; progress < 1; progress += 0.04) {
      draw(progress);
      all.push(seen()!);
    }
    expect(all.filter((one) => !/^[012](\.\d)?$/.test(one))).toEqual([]);
  });

  // With one less for a moment, the sign and the suffix after the number would move back and forth.
  it.each([
    ['a percent', 0.028, 0.5, PERCENT, /^\d+\.\d%$/],
    ['two that have as many', 1.25, 9.75, undefined, /^\d\.\d\d$/],
    ['a sum', 0.7 * 3, 5, undefined, /^\d\.\d$/],
    [
      'a sum of money',
      0.1 + 0.2,
      0.7 * 3,
      { style: 'currency', currency: 'USD' },
      /^\$[012]\.\d0$/,
    ],
    ['all that there are', 0.1 + 0.2, 1, { maximumFractionDigits: 20 }, /^\d\.\d$/],
    ['one that is rounded', 1.2004, 5, undefined, /^\d\.\d$/],
    ['two that are rounded', 0.50012, 0.60034, PERCENT, /^\d\d%$/],
    [
      'a currency',
      1200,
      1350.5,
      { style: 'currency', currency: 'USD', trailingZeroDisplay: 'stripIfInteger' },
      /^\$1,\d{3}\.\d\d$/,
    ],
    [
      'an increment of one, which is none',
      1.5,
      20,
      {
        style: 'currency',
        currency: 'USD',
        roundingIncrement: 1,
        trailingZeroDisplay: 'stripIfInteger',
      },
      /^\$\d+\.\d\d$/,
    ],
    // Each of these digits is two units of a string.
    [
      'digits beyond the basic plane',
      12.345,
      5,
      { numberingSystem: 'mathsans' },
      /^\p{Nd}+\.\p{Nd}{3}$/u,
    ],
  ] as const)('keeps its decimals on the way, as many as an end shows: %s', (...row) => {
    const [, from, to, format, looksRight] = row;
    const at = (value: number) => ({ value, format });
    for (const [start, end] of [
      [from, to],
      [to, from],
    ] as const) {
      const { rerender, unmount } = render(stat(at(start)));
      rerender(stat(at(end)));
      const all: string[] = [];
      for (let progress = 0; progress < 1; progress += 0.02) {
        draw(progress);
        all.push(seen()!);
      }
      expect(all.filter((one) => !looksRight.test(one))).toEqual([]);
      draw(1);
      expectAtRest(at(end));
      unmount();
    }
  });

  it('keeps its decimals when it changes again, and has those of another format', () => {
    const at = (value: number, format: StatProps['format'] = PERCENT) => stat({ value, format });
    const { rerender } = render(at(0.028));
    rerender(at(0.5));
    draw(0.2);
    for (const value of [0.6, 0.7, 0.8]) {
      rerender(at(value));
      expect(seen()).toMatch(/^\d\d\.\d%$/);
      draw(0.999);
      expect(seen()).toBe(`${value * 100}.0%`);
    }
    rerender(at(0.8, { style: 'percent' }));
    expect(seen()).toBe('80%');
    rerender(at(0.8, { minimumFractionDigits: 2 }));
    // 2.8% is 0.028.
    expect(seen()).toBe('0.800');
  });

  it('makes a format for a count, and none for a frame', () => {
    const { rerender } = render(stat({ value: 1.5, locale: 'sv-SE' }));
    const takenApart = vi.spyOn(Intl.NumberFormat.prototype, 'formatToParts');
    const made = vi.spyOn(Intl, 'NumberFormat');
    rerender(stat({ value: 20, locale: 'sv-SE' }));
    expect(seen()).toBe('1,5');
    expect(made).toHaveBeenCalledOnce();
    expect(takenApart).toHaveBeenCalled();
    takenApart.mockClear();
    for (let progress = 0; progress < 1; progress += 0.02) draw(progress);
    expect(seen()).toBe('20,0');
    expect(made).toHaveBeenCalledOnce();
    expect(takenApart).not.toHaveBeenCalled();
  });

  it.each([
    ['a very small number', 0, 9e-7, { maximumFractionDigits: 8 }, '0.0000008', '0.0000009'],
    ['a very large number', 1e21, 5e21, { notation: 'scientific' }, '4.75E21', '5E21'],
    ['a percent', 1, 2, { style: 'percent' }, '194%', '200%'],
    ['a currency', 1200, 1350, { style: 'currency', currency: 'USD' }, '$1,341.00', '$1,350.00'],
    ['a compact number', 1.2e6, 3e6, { notation: 'compact' }, '2.9M', '3M'],
    ['a unit', 3, 9.5, { style: 'unit', unit: 'hour' }, '9.1 hr', '9.5 hr'],
    ['decimals that are always there', 1, 2, { minimumFractionDigits: 2 }, '2.00', '2.00'],
    ['significant digits', 1234, 5678, { maximumSignificantDigits: 2 }, '5,400', '5,700'],
    [
      'significant digits without the zeros of a whole number',
      1,
      17,
      { minimumSignificantDigits: 3, trailingZeroDisplay: 'stripIfInteger' },
      '16',
      '17',
    ],
    [
      'steps of half a dollar without the zeros of a whole number',
      1,
      20,
      {
        style: 'currency',
        currency: 'USD',
        roundingIncrement: 50,
        trailingZeroDisplay: 'stripIfInteger',
      },
      '$19',
      '$20',
    ],
  ] as const)('writes %s with the format of the Stat', (_, from, to, format, half, end) => {
    const { rerender } = render(stat({ value: from, format }));
    rerender(stat({ value: to, format: { ...format } }));
    draw(0.5);
    expect([seen(), told()]).toEqual([half, end]);
    draw(1);
    expectAtRest({ value: to, format });
    expect(seen()).toBe(end);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([
    ['no currency', { style: 'currency' }],
    // With the decimals of a count, Intl would take it, and only the count would be in dollars.
    ['decimals', { style: 'currency', currency: 'USD', minimumFractionDigits: 101 }],
  ] as const)('warns once about a format that Intl refuses: %s', (_, format) => {
    const { rerender } = render(stat({ value: 1, format }));
    rerender(stat({ value: 9, format: { ...format } }));
    for (const progress of [0, 0.1, 0.2, 0.5]) draw(progress);
    expect(seen()).toBe('9');
    draw(1);
    expect(warn).toHaveBeenCalledOnce();
  });

  it.each([
    ['from below to zero', -5, 0, {}],
    ['through zero', -0.4, 0.4, {}],
    ['between two that are written without decimals', -5, 0.25, { maximumFractionDigits: 0 }],
    ['in percent', -0.05, 0, { style: 'percent' }],
  ] as const)('never shows minus zero %s', (_, from, to, format) => {
    const { rerender } = render(stat({ value: from, format }));
    rerender(stat({ value: to, format }));
    const all = new Set<string>();
    for (let progress = 0; progress < 1; progress += 0.02) {
      draw(progress);
      all.add(seen()!);
    }
    expect([...all].filter((one) => /^-0(\.0+)?%?$/.test(one))).toEqual([]);
    expect([...all].some((one) => /^0(\.0+)?%?$/.test(one))).toBe(true);
  });

  it('shows a number at once that is further away than a number can be', () => {
    const { rerender } = render(stat({ value: -Number.MAX_VALUE }));
    rerender(stat({ value: Number.MAX_VALUE }));
    expectAtRest({ value: Number.MAX_VALUE });
    expect(web.animate).not.toHaveBeenCalled();
  });

  it('goes on from the number that is seen when it changes again', () => {
    const { rerender } = render(stat({ value: 0 }));
    rerender(stat({ value: 100 }));
    draw(0.5);
    expect(seen()).toBe('94');
    rerender(stat({ value: 1000 }));
    expect([seen(), told()]).toEqual(['94', '1,000']);
    expect(web.animations).toHaveLength(2);
    expect(web.animations[0]!.cancel).toHaveBeenCalled();
    draw(0.5);
    expect(seen()).toBe('943');

    // Back to where it came from, and then to what is seen by chance.
    rerender(stat({ value: 0 }));
    expect([seen(), told()]).toEqual(['943', '0']);
    draw(0.5);
    expect(seen()).toBe('59');
    rerender(stat({ value: 59 }));
    expect(web.animations).toHaveLength(3);
    expectAtRest({ value: 59 });
  });

  it('is at the new value when it has come there, for the count after it', () => {
    const { rerender } = render(stat({ value: 0 }));
    rerender(stat({ value: 100 }));
    draw(0.5);
    draw(1);
    rerender(stat({ value: 200 }));
    expect(seen()).toBe('100');
  });

  it('is at the new value when something else ends or cancels all that moves', () => {
    const { rerender } = render(stat({ value: 0 }));
    rerender(stat({ value: 100 }));
    draw(0.5);
    draw(null);
    expectAtRest({ value: 100 });

    // Before its first frame, too. It began 550ms ago then, as the browser tells it.
    rerender(stat({ value: 200 }));
    begin(-550, 1);
    draw(1);
    expectAtRest({ value: 200 });
  });

  it('comes near a value that changes at each frame, in steps smaller than what is seen', () => {
    const { rerender } = render(stat({ value: 0 }));
    for (let frame = 0; frame < 80; frame += 1) {
      rerender(stat({ value: 3 + (frame % 2) }));
      web.animations.at(-1)!.effect.getComputedTiming.mockReturnValue({ progress: 0.03 });
    }
    expect(seen()).toMatch(/^[34]$/);
    // And nothing piles up.
    expect(web.animations.filter(({ cancel }) => !cancel.mock.calls.length).length).toBeLessThan(2);
    expect(frames.size).toBeLessThan(2);
  });

  // An animation begins with the next frame, so none would get on if each of them waited for it.
  it('goes on at the time of the count that it takes over from', () => {
    const { rerender } = render(stat({ value: 0 }));
    rerender(stat({ value: 100 }));
    rerender(stat({ value: 200 }));
    const [, second] = web.animations;
    expect(second!.startTime).toBeNull();
    second!.startTime = 1000;
    second!.timeline.currentTime = 1016;
    rerender(stat({ value: 300 }));
    expect(web.animations[2]!.startTime).toBe(1016);
  });

  // WebKit can begin it at a time before the commit, and a commit that builds a page takes a while.
  it.each([
    ['is half over', 0.5],
    ['is over', 1],
  ])('begins with its first frame, also when the browser says that it %s by then', (_, late) => {
    const { rerender } = render(stat({ value: 0 }));
    rerender(stat({ value: 1000 }));
    begin(0, late);
    draw(late);
    expect([isCounting(), seen()]).toEqual([true, '0']);
    // From there on, it is as far as the browser says.
    draw(0.5);
    expect(seen()).toBe('938');
    draw(1);

    // Another value, before a frame was drawn: nobody has seen a number on the way.
    rerender(stat({ value: 2000 }));
    begin(0, late);
    rerender(stat({ value: 3000 }));
    expect(seen()).toBe('1,000');
    expect(web.animations.at(-1)!.startTime).toBe(700);
  });

  const SUDDEN: [string, Partial<StatProps>, (() => void)?][] = [
    ['nothing', { value: null }],
    ['words', { value: 'Hôm nay' }],
    ['an element', { value: <em>12</em> }],
    ['a number that is not finite', { value: Number.NaN }],
    [
      'a number, on a page that is hidden',
      { value: 7 },
      () => vi.spyOn(document, 'hidden', 'get').mockReturnValue(true),
    ],
    ['a number, without motion', { value: 7, style: { '--flg-duration-count': '0ms' } as never }],
    ['a number, where nothing can be animated', { value: 7 }, () => web.remove()],
  ];
  it.each(SUDDEN)('shows %s at once, at rest and during a count', (_, props, before) => {
    const { rerender } = render(stat({ value: 1200 }));
    rerender(stat({ value: 1350 }));
    draw(0.3);
    expect(isCounting()).toBe(true);
    before?.();
    rerender(stat(props));
    expect(isCounting()).toBe(false);
    expectAtRest(props);
    expect(web.animations).toHaveLength(1);

    // And the other way round, which begins with no number, or from rest.
    rerender(stat({ ...props, value: 8 }));
    expect(isCounting()).toBe(false);
    expect(seen()).toBe('8');
    expect(web.animations).toHaveLength(1);
  });

  // Such as a component that asks for data: what it does when it appears would be done twice.
  it('mounts a component once that comes in the middle of a count', () => {
    const calls: string[] = [];
    function Probe() {
      useEffect(() => {
        calls.push('mount');
        return () => void calls.push('unmount');
      }, []);
      return <b>12</b>;
    }
    const { rerender } = render(stat({ value: 1200 }));
    rerender(stat({ value: 1350 }));
    draw(0.3);
    rerender(stat({ value: <Probe /> }));
    expect(seen()).toBe('12');
    expect(calls).toEqual(['mount']);
  });

  it('does not count when it appears, after loading, or for another format or locale', () => {
    const { rerender } = render(stat({ value: 1200 }));
    rerender(stat({ value: 1200, format: { minimumFractionDigits: 2 } }));
    rerender(stat({ value: 1200, format: { style: 'percent' } }));
    rerender(stat({ value: 1200, format: { style: 'percent' }, locale: 'de-DE' }));
    expect(seen()).toBe('120.000\u00a0%');
    rerender(stat({ value: 1200, loading: true }));
    rerender(stat({ value: 1350 }));
    expect(seen()).toBe('1,350');
    expect(web.animate).not.toHaveBeenCalled();
  });

  // Half a second of wrong money is worse than no count: 1,280,000,000 dong as as many dollars.
  const USD = { style: 'currency', currency: 'USD' } as const;
  const UNLIKE: [string, Partial<StatProps>, Partial<StatProps>][] = [
    [
      'currency',
      { value: 1_280_000_000, format: { style: 'currency', currency: 'VND' } },
      { value: 51_200, format: USD },
    ],
    ['style', { value: 1200 }, { value: 0.5, format: { style: 'percent' } }],
    [
      'number of decimals',
      { value: 1200, format: USD },
      { value: 9, format: { ...USD, maximumFractionDigits: 0 } },
    ],
    ['locale', { value: 1200 }, { value: 1350, locale: 'de-DE' }],
  ];
  it.each(UNLIKE)('shows a number at once that comes with another %s', (_, before, after) => {
    const { rerender } = render(stat(before));
    rerender(stat(after));
    expectAtRest(after);
    expect(web.animate).not.toHaveBeenCalled();

    // And in the middle of a count, too.
    rerender(stat({ ...after, value: 77_000 }));
    draw(0.3);
    expect(isCounting()).toBe(true);
    rerender(stat(before));
    expectAtRest(before);
    expect(web.animate).toHaveBeenCalledOnce();

    // The next one comes from a number that was seen.
    rerender(stat({ ...before, value: 2 }));
    expect(isCounting()).toBe(true);
  });

  it('counts to a number with other options when the one that is there reads the same in them', () => {
    const { rerender } = render(stat({ value: 1200 }));
    rerender(stat({ value: 1350.5, format: { maximumFractionDigits: 1 }, locale: 'en' }));
    expect(seen()).toBe('1,200.0');
    draw(0.5);
    expect(seen()).toBe('1,341.1');
    // The next one takes over from what is seen, whatever has changed since the count began.
    rerender(stat({ value: 1350.5, format: USD }));
    expect(seen()).toBe('$1,341.10');
    rerender(stat({ value: 9, format: { ...USD } }));
    expect([isCounting(), seen()]).toEqual([true, '$1,341.10']);
    rerender(stat({ value: 8 }));
    expectAtRest({ value: 8 });
  });

  // 950 million to 1.2 billion would read "950 billion" at first. What counts is how the suffix reads.
  const Unit = ({ name }: { name: string }) => <small>{name}</small>;
  const OTHER_UNITS: [string, ReactNode, ReactNode][] = [
    ['a string', 'triệu', 'tỷ'],
    ['an element', <Unit key="x" name="triệu" />, <Unit key="x" name="tỷ" />],
    ['one that comes', undefined, 'tỷ'],
    ['one that goes', 'triệu', undefined],
    ['an icon that comes', undefined, <svg key="x" />],
  ];
  it.each(OTHER_UNITS)('shows a number at once that comes with another suffix: %s', (...row) => {
    const [, unit, other] = row;
    const { rerender } = render(stat({ value: 950, suffix: unit }));
    rerender(stat({ value: 1.2, suffix: other }));
    expectAtRest({ value: 1.2, suffix: other });
    expect(web.animate).not.toHaveBeenCalled();

    // And in the middle of a count, too.
    rerender(stat({ value: 9.5, suffix: other }));
    draw(0.3);
    expect(isCounting()).toBe(true);
    rerender(stat({ value: 700, suffix: unit }));
    expectAtRest({ value: 700, suffix: unit });
    expect(web.animate).toHaveBeenCalledOnce();

    // The next count begins there.
    rerender(stat({ value: 800, suffix: unit }));
    expect([isCounting(), number().firstChild!.textContent]).toEqual([true, '700']);
  });

  it.each(OTHER_UNITS)('ends a count when the suffix changes on its way: %s', (...row) => {
    const [, unit, other] = row;
    const { rerender } = render(stat({ value: 950, suffix: unit }));
    // At rest, it is a new suffix, and no more.
    rerender(stat({ value: 950, suffix: other }));
    expectAtRest({ value: 950, suffix: other });
    expect(web.animate).not.toHaveBeenCalled();

    rerender(stat({ value: 1000, suffix: other }));
    draw(0.3);
    rerender(stat({ value: 1000, suffix: unit }));
    expect(isCounting()).toBe(false);
    expectAtRest({ value: 1000, suffix: unit });

    // The next count begins where this one ended.
    rerender(stat({ value: 2000, suffix: unit }));
    expect([isCounting(), number().firstChild!.textContent]).toEqual([true, '1,000']);
  });

  it('counts before a suffix that is made anew and reads the same', () => {
    const { rerender } = render(stat({ value: 950, suffix: <Unit name="triệu" /> }));
    const at = (value: number, suffix: ReactNode) => stat({ value, suffix });
    rerender(at(990, <Unit name="triệu" />));
    draw(0.5);
    expect(seen()).toBe('988 triệu');
    rerender(at(990, <Unit name="triệu" />));
    rerender(at(990, 'triệu'));
    expect([isCounting(), seen()]).toEqual([true, '988 triệu']);
    rerender(at(900, <b>triệu</b>));
    expect([isCounting(), seen()]).toEqual([true, '988 triệu']);
  });

  it('goes on in the format and the locale that it gets on its way', () => {
    const { rerender } = render(stat({ value: 0 }));
    rerender(stat({ value: 1000 }));
    draw(0.5);
    rerender(stat({ value: 1000, locale: 'de-DE', format: { minimumFractionDigits: 1 } }));
    expect([seen(), told()]).toEqual(['938,0', '1.000,0']);
    draw(0.6);
    expect(seen()).toBe('974,0');

    // Two decimals of a percent are its whole numbers, also when it was none at first.
    rerender(stat({ value: 1000, format: { style: 'percent' } }));
    expect(seen()).toBe('97,440%');
    expect(web.animations).toHaveLength(1);
  });

  // React can take a while to take the count off the page.
  it('reads as it does at rest from its last frame on', () => {
    const { rerender } = render(stat({ value: 0.028, format: PERCENT }));
    rerender(stat({ value: 0.5, format: PERCENT }));
    draw(0.999);
    expect(seen()).toBe('50.0%');
    web.animations[0]!.effect.getComputedTiming.mockReturnValue({ progress: 1 });
    act(() => {
      for (const callback of frames.values()) callback(0);
      expect([isCounting(), seen()]).toEqual([true, '50%']);
    });
    expectAtRest({ value: 0.5, format: PERCENT });
  });

  // A screen reader says what is added to such a region. With the number twice in it, once hidden and
  // once as it stays, it would say it twice.
  it('says the number once in a live region, when it has come there', () => {
    const region = (value: number) => <div role="status">{stat({ value, suffix: 'deals' })}</div>;
    const { rerender, container } = render(region(1200));
    const observer = new MutationObserver(() => {});
    observer.observe(container, { childList: true, characterData: true, subtree: true });
    /** The text that came into the region since the last time, but for what is no part of it. */
    const additions = () =>
      observer
        .takeRecords()
        .flatMap(({ type, target, addedNodes }) =>
          type === 'characterData' ? [target] : [...addedNodes],
        )
        .filter((node) => {
          const element = node instanceof Element ? node : node.parentElement;
          return element?.isConnected && !element.closest('[aria-hidden], [aria-live="off"]');
        })
        .map((node) => node.textContent);
    rerender(region(1350));
    draw(0.3);
    draw(0.6);
    expect(told()).toBe('1,350 deals');
    expect(additions()).toEqual([]);
    draw(1);
    expect(additions()).toEqual(['1,350']);
  });

  // React would hold them for as long as it builds something in the background.
  it('draws its frames without React', () => {
    const commits = vi.fn();
    const page = (value: number) => (
      <Profiler id="stat" onRender={commits}>
        {stat({ value })}
      </Profiler>
    );
    const { rerender } = render(page(0));
    rerender(page(1000));
    commits.mockClear();
    for (const progress of [0.1, 0.2, 0.3, 0.4, 0.5]) draw(progress);
    expect(seen()).toBe('938');
    expect(commits).not.toHaveBeenCalled();
  });

  // The translation of a browser puts elements of its own where the text was. React then fails to take
  // the text out, and the app with it.
  it('shows the number as ever on a page that was translated', () => {
    const { rerender } = render(stat({ value: 1200 }));
    const text = number().firstChild as Text;
    const font = document.createElement('font');
    text.replaceWith(font);
    font.append('1 200');
    rerender(stat({ value: 1350 }));
    expect(number().innerHTML).toBe('<font>1 200</font>');
    expect(web.animate).not.toHaveBeenCalled();
  });

  it('goes on and comes to rest on a page that is translated during a count', () => {
    const error = vi.spyOn(console, 'error');
    const at = (value: number) => ({ value, suffix: 'deals' });
    const { rerender } = render(stat(at(1200)));
    rerender(stat(at(1350)));
    draw(0.3);
    const suffix = number().querySelector('.flg-stat-suffix')!;
    for (const element of number().children) {
      const font = document.createElement('font');
      font.append(element.textContent);
      element.replaceChildren(font);
    }
    draw(0.5);
    expect([seen(), told()]).toEqual(['1,341 deals', '1,350 deals']);
    rerender(stat(at(1400)));
    draw(0.5);
    expect([seen(), told()]).toEqual(['1,396 deals', '1,400 deals']);
    draw(1);
    expectStopped();
    expect(number().innerHTML).toBe(`1,400${suffix.outerHTML}`);
    expect(error).not.toHaveBeenCalled();
  });

  it('leaves nothing behind when it goes in the middle of a count', () => {
    const error = vi.spyOn(console, 'error');
    const { rerender, unmount } = render(stat({ value: 0 }));
    rerender(stat({ value: 100 }));
    draw(0.5);
    unmount();
    expectStopped();
    expect(error).not.toHaveBeenCalled();
  });

  it('counts once in StrictMode', () => {
    const page = (value: number) => <StrictMode>{stat({ value })}</StrictMode>;
    const { rerender } = render(page(0));
    expect(web.animate).not.toHaveBeenCalled();
    rerender(page(100));
    expect(web.animate).toHaveBeenCalledOnce();
    draw(0.5);
    expect(seen()).toBe('94');
    draw(1);
    expectAtRest({ value: 100 });
  });

  /** Hides what is in it, and keeps its state. */
  const HIDES: [string, ((isHidden: boolean, child: ReactElement) => ReactElement)?][] = [
    [
      'an Activity',
      Activity &&
        ((isHidden, child) => <Activity mode={isHidden ? 'hidden' : 'visible'}>{child}</Activity>),
    ],
    [
      'a Suspense',
      (isHidden, child) => (
        <Suspense fallback="Wait">
          {child}
          {isHidden ? <Waits /> : null}
        </Suspense>
      ),
    ],
  ];
  const forever = new Promise<never>(() => {});
  function Waits(): never {
    // What a component throws that waits for data.
    throw forever;
  }
  it.each(HIDES.filter(([, hide]) => hide))('stops while %s hides it', async (_, hide) => {
    const page = (value: number, isHidden: boolean) => hide!(isHidden, stat({ value }));
    const { rerender } = render(page(0, false));
    rerender(page(100, false));
    draw(0.5);
    await act(async () => rerender(page(100, true)));
    expectStopped();

    // It goes on from there once it is seen again.
    await act(async () => rerender(page(100, false)));
    expect([seen(), told()]).toEqual(['94', '100']);
    draw(1);
    expectAtRest({ value: 100 });
  });

  it.skipIf(!Activity)('does not count from a number that nobody has seen yet', async () => {
    const Hideable = Activity!;
    const page = (value: number, mode: 'hidden' | 'visible') => (
      <Hideable mode={mode}>{stat({ value })}</Hideable>
    );
    const { rerender } = render(page(0, 'hidden'));
    await act(async () => rerender(page(100, 'hidden')));
    await act(async () => rerender(page(100, 'visible')));
    expect(seen()).toBe('100');
    expect(web.animate).not.toHaveBeenCalled();
  });
});
