import { act, render, screen, within } from '@testing-library/react';
import { Fragment, Profiler, createRef, useEffect, useLayoutEffect, useState } from 'react';
import type { CSSProperties, ReactElement, ReactNode, Ref } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAnimations } from '../../../tests/fake-animations';
import { IS_REACT_19 } from '../../internal/react-version';
import { NOW_TICK_MS } from '../../internal/use-now';
import { forgetMachineTimeZone } from '../../internal/use-time-zone';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { List, ListItem } from '../list/List';
import { Timeline, TimelineItem } from './Timeline';
import type { TimelineProps } from './Timeline';

const said = (m: string) => `${WARN_PREFIX} ${m}`;
const VI = {
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  tomorrow: 'Ngày mai',
  upcoming: 'Sắp tới',
  upcomingItem: 'Sắp diễn ra:',
};
const NOW = '2026-11-14T12:00:00+07:00';
const ZONE = 'Asia/Ho_Chi_Minh';

const ITEMS = [
  <TimelineItem
    key="meet"
    upcoming
    icon={<svg />}
    title="Hẹn gặp Công ty TNHH An Phát"
    time="2026-11-16T14:30:00+07:00"
    meta="Trần Quốc Bảo · Tại văn phòng An Phát"
    end={<span />}
  />,
  <TimelineItem
    key="stage"
    tone="accent"
    icon={<svg />}
    title="Trần Quốc Bảo chuyển giai đoạn Tiếp cận → Đàm phán"
    time="2026-11-14T10:42:00+07:00"
    end={<span />}
  />,
  <TimelineItem
    key="call"
    icon={<svg />}
    title="Cuộc gọi với Nguyễn Minh Anh"
    time="2026-11-14T09:15:00+07:00"
    meta="12 phút · Gọi đi"
    end={<button type="button">Thao tác khác</button>}
  >
    Khách muốn giảm 5% nếu ký 2 năm.
  </TimelineItem>,
  <TimelineItem
    key="mail"
    icon={<svg />}
    title="Email: Báo giá gia hạn 2027"
    time="2026-11-13T16:20:00+07:00"
    meta="Gửi tới minhanh@anphat.vn"
    end={<span />}
  >
    <p>Anh Minh Anh, em gửi báo giá.</p>
  </TimelineItem>,
  <TimelineItem
    key="note"
    icon={<svg />}
    title="Lê Thu Hà thêm ghi chú"
    time="2026-11-13T11:05:00+07:00"
    end={<span />}
  >
    Ba dòng
  </TimelineItem>,
  <TimelineItem
    key="deal"
    tone="success"
    icon={<svg />}
    title="Tạo deal Gia hạn hợp đồng 2027"
    time="2026-11-05T08:30:00+07:00"
    end={<span />}
  />,
];

function Deal(props: Partial<TimelineProps>) {
  return (
    <Timeline
      groupBy="day"
      locale="vi-VN"
      now={NOW}
      timeZone={ZONE}
      labels={VI}
      aria-label="Hoạt động"
      {...props}
    >
      {ITEMS}
    </Timeline>
  );
}

const root = () => document.querySelector<HTMLElement>('.flg-timeline')!;
const labels = () =>
  [...document.querySelectorAll('.flg-timeline-group-label')].map((n) => n.textContent);
const item = (title: string) =>
  [...document.querySelectorAll<HTMLElement>('.flg-timeline-item')].find((n) =>
    n.querySelector('.flg-timeline-title')!.textContent!.includes(title),
  )!;
// React 18 warns about a layout effect in a server render, which is the test's jsdom: a real
// server has no document, and the library takes a plain effect there. Anything else still fails.
const onServer = (element: ReactElement): string => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const html = renderToString(element);
  const others = error.mock.calls.filter(
    ([message]) => !String(message).includes('useLayoutEffect does nothing on the server'),
  );
  error.mockRestore();
  expect(others).toEqual([]);
  return html;
};
const hydrated = async (html: string, element: ReactElement) => {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  let app!: ReturnType<typeof hydrateRoot>;
  await act(async () => {
    app = hydrateRoot(host, element);
  });
  const rerender = (next: ReactElement) => act(async () => app.render(next));
  return { host, rerender };
};
const hydrate = async (html: string, element: ReactElement) => (await hydrated(html, element)).host;
const fakeMachineZone = (zone: string) => {
  const resolved = Intl.DateTimeFormat.prototype.resolvedOptions;
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockImplementation(function (
    this: Intl.DateTimeFormat,
  ) {
    return { ...resolved.call(this), timeZone: zone };
  });
  forgetMachineTimeZone();
};

beforeEach(() => {
  resetDevWarnings();
  forgetMachineTimeZone();
});
afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  forgetMachineTimeZone();
  document.body.innerHTML = '';
});

describe('Timeline', () => {
  it('renders rail with a nested list per group, as spec §6.3 draws it', () => {
    render(<Deal />);
    const list = screen.getByRole('list', { name: 'Hoạt động' });
    expect(list.tagName).toBe('OL');
    expect(list).toHaveClass('flg-timeline');
    expect({ ...list.dataset }).toEqual({ variant: 'rail', size: 'md', hasEnd: '' });
    const groups = [...list.children];
    expect(groups.every((g) => g.className === 'flg-timeline-group')).toBe(true);
    expect(groups.map((g) => g.querySelector('.flg-timeline-group-label')!.textContent)).toEqual([
      'Sắp tới',
      'Hôm nay',
      'Hôm qua',
      '05/11/2026',
    ]);
    expect(groups[0]).toHaveAttribute('data-upcoming', '');
    const today = screen.getByRole('list', { name: 'Hôm nay' });
    expect(today).toHaveClass('flg-timeline-items');
    const [stage] = within(today).getAllByRole('listitem');
    expect(within(today).getAllByRole('listitem')).toHaveLength(2);
    expect({ ...stage!.dataset }).toEqual({ tone: 'accent' });
    expect(stage!.querySelector('.flg-timeline-mark')).toHaveAttribute('aria-hidden', 'true');
    const time = stage!.querySelector('.flg-timeline-head > time.flg-timeline-time')!;
    expect(time).toHaveAttribute('datetime', '2026-11-14T10:42:00+07:00');
    expect(time).toHaveAttribute('title', 'Thứ Bảy, 14/11/2026 10:42');
    expect(time.textContent).toBe('10:42');
    expect(stage!.querySelector('.flg-timeline-meta')).toHaveAttribute('data-time-only', '');
    expect(list.querySelectorAll('.flg-timeline-end')).toHaveLength(6);
    const meet = groups[0]!.querySelector('.flg-timeline-item')!;
    expect(meet).toHaveAttribute('data-upcoming', '');
    expect(meet.querySelector('.flg-timeline-title > .flg-visually-hidden')!.textContent).toBe(
      'Sắp diễn ra: ',
    );
    expect(meet.querySelector('.flg-timeline-head > time')!.textContent).toBe(
      'Thứ Hai, 16/11 · 14:30',
    );
    expect(meet.querySelector('.flg-timeline-meta-time')!.textContent).toBe(
      'Thứ Hai, 16/11 · 14:30 · ',
    );
    expect(meet).not.toHaveAttribute('data-time-only');
  });

  it('puts the content of an item in the head, the meta and the body, in that order', () => {
    render(<Deal />);
    const call = item('Cuộc gọi').querySelector('.flg-timeline-content')!;
    expect([...call.children].map((c) => c.className)).toEqual([
      'flg-timeline-head',
      'flg-timeline-meta',
      'flg-timeline-body',
    ]);
    expect([...item('Cuộc gọi').children].map((c) => c.className)).toEqual([
      'flg-timeline-mark',
      'flg-timeline-content',
    ]);
    expect(call.querySelector('.flg-timeline-meta')!.textContent).toBe('09:15 · 12 phút · Gọi đi');
    expect(call.querySelector('.flg-timeline-end button')).toHaveTextContent('Thao tác khác');
    expect(item('Tạo deal').querySelector('.flg-timeline-body')).toBeNull();
  });

  it('draws gutter with the time in its own column, on two lines when it has a date', () => {
    render(<Deal variant="gutter" />);
    const meet = item('Hẹn gặp');
    expect([...meet.children].map((c) => c.tagName)).toEqual(['DIV', 'SPAN', 'DIV']);
    expect([...meet.children].map((c) => c.className)).toEqual([
      'flg-timeline-when',
      'flg-timeline-mark',
      'flg-timeline-content',
    ]);
    expect(root().querySelector('.flg-timeline-head > time')).toBeNull();
    expect(root().querySelector('.flg-timeline-meta-time')).toBeNull();
    const spans = [...meet.querySelectorAll('.flg-timeline-when time > span')];
    expect(spans.map((s) => s.textContent)).toEqual(['14:30', ' · ', 'Thứ Hai, 16/11']);
    expect(spans[1]).toHaveClass('flg-visually-hidden');
    expect(spans[2]).toHaveClass('flg-timeline-day');
    expect(item('chuyển giai đoạn').querySelector('.flg-timeline-when time')!.textContent).toBe(
      '10:42',
    );
    expect(item('chuyển giai đoạn').querySelector('.flg-timeline-when time > span')).toBeNull();
    const head = document.querySelector('.flg-timeline-group-head')!;
    expect(head.tagName).toBe('DIV');
    expect([...head.children].map((c) => c.className)).toEqual([
      'flg-timeline-group-label',
      'flg-timeline-group-node',
      'flg-timeline-group-rule',
    ]);
    expect(head.querySelector('.flg-timeline-group-label')).toHaveAttribute('id');
    expect(head.querySelector('.flg-timeline-group-node')).toHaveAttribute('aria-hidden', 'true');
    expect(head.querySelector('.flg-timeline-group-rule')).toHaveAttribute('aria-hidden', 'true');
  });

  it('writes the date and the time of an ungrouped gutter item on two lines', () => {
    render(<Deal variant="gutter" groupBy="none" />);
    const stage = item('chuyển giai đoạn');
    expect(root()).toHaveAttribute('data-dates', '');
    const spans = [...stage.querySelectorAll('.flg-timeline-when time > span')];
    expect(spans.map((s) => s.textContent)).toEqual(['10:42', ' · ', '14/11/2026']);
  });

  it('writes a gutter item given the time format as one line', () => {
    render(<Deal variant="gutter" groupBy="none" timeFormat="time" />);
    const when = item('chuyển giai đoạn').querySelector('.flg-timeline-when time')!;
    expect(when.textContent).toBe('10:42');
    expect(when.querySelector('span')).toBeNull();
  });

  it('writes a date-only upcoming item of a gutter as one line', () => {
    render(
      <Timeline variant="gutter" groupBy="day" locale="vi-VN" now={NOW} timeZone={ZONE}>
        <TimelineItem upcoming title="Họp" time="2026-11-16" />
      </Timeline>,
    );
    const time = document.querySelector('.flg-timeline-when time')!;
    expect(time.textContent).toBe('Thứ Hai, 16/11');
    expect(time.querySelector('.flg-timeline-day')).toBeNull();
  });

  it('draws cards with a glass card around the content and a pill group head', () => {
    render(<Deal variant="cards" />);
    const call = item('Cuộc gọi').querySelector('.flg-timeline-content')!;
    expect(call).toHaveClass('flg-timeline-card', 'flg-surface');
    expect([...call.children].map((c) => c.className)).toEqual([
      'flg-timeline-head',
      'flg-timeline-meta',
      'flg-timeline-body',
    ]);
    const head = document.querySelector('.flg-timeline-group-head')!;
    expect(head.tagName).toBe('DIV');
    expect([...head.children].map((c) => c.className)).toEqual(['flg-timeline-group-label']);
    expect(head.firstElementChild!.tagName).toBe('SPAN');
    expect(root().querySelector('.flg-timeline-meta-time')).toBeNull();
    expect(item('Cuộc gọi').querySelector('.flg-timeline-head > time')).not.toBeNull();
  });

  it('draws no groups without groupBy, and says an upcoming item is upcoming', () => {
    render(<Deal groupBy={undefined} />);
    expect(root().querySelector('.flg-timeline-group, .flg-timeline-items')).toBeNull();
    const items = [...root().children];
    expect(items).toHaveLength(6);
    expect(items.every((i) => i.matches('li.flg-timeline-item'))).toBe(true);
    expect(items[0]).toHaveAttribute('data-upcoming', '');
    expect(items[0]!.querySelector('.flg-visually-hidden')!.textContent).toBe('Sắp diễn ra: ');
    expect(items[1]!.querySelector('.flg-timeline-head > time')!.textContent).toBe(
      '14/11/2026 · 10:42',
    );
  });

  it('puts an item without a time before the first group straight in the list', () => {
    render(
      <Timeline groupBy="day" locale="vi-VN" now={NOW} timeZone={ZONE} labels={VI}>
        <TimelineItem title="Không giờ" />
        <TimelineItem title="Một" time="2026-11-14T10:42:00+07:00" />
        <TimelineItem title="Giữa" />
        <TimelineItem title="Hai" time="2026-11-13T10:42:00+07:00" />
      </Timeline>,
    );
    const [first, group, second] = [...root().children];
    expect(first).toHaveClass('flg-timeline-item');
    expect(first!.textContent).toContain('Không giờ');
    expect(group).toHaveClass('flg-timeline-group');
    expect([...group!.querySelectorAll('.flg-timeline-title')].map((n) => n.textContent)).toEqual([
      'Một',
      'Giữa',
    ]);
    expect(second).toHaveClass('flg-timeline-group');
    expect(root().children).toHaveLength(3);
  });

  it('groups by month and writes the month, and the date with the time', () => {
    render(<Deal groupBy="month" />);
    expect(labels()).toEqual(['Sắp tới', 'tháng 11 năm 2026']);
    expect(item('chuyển giai đoạn').querySelector('.flg-timeline-head > time')!.textContent).toBe(
      '14/11/2026 · 10:42',
    );
    expect(root()).toHaveAttribute('data-dates', '');
  });

  it('words a month in English by default', () => {
    render(
      <Timeline groupBy="month" timeZone={ZONE} now={NOW}>
        <TimelineItem title="x" time="2026-11-14T10:42:00+07:00" />
      </Timeline>,
    );
    expect(labels()).toEqual(['November 2026']);
  });

  it('writes the digits of a month label in Latin, like every other string of the Timeline', () => {
    render(
      <Timeline groupBy="month" locale="ar-EG" timeZone={ZONE} now={NOW}>
        <TimelineItem title="x" time="2026-11-14T10:42:00+07:00" />
      </Timeline>,
    );
    expect(labels()[0]).toContain('2026');
    expect(labels()[0]).not.toMatch(/[٠-٩۰-۹]/);
  });

  it('words the time of a relative timeline as a distance, except upcoming and date-only items', () => {
    render(
      <Timeline groupBy="day" timeFormat="relative" locale="vi-VN" now={NOW} timeZone={ZONE}>
        <TimelineItem upcoming title="a" time="2026-11-16T14:30:00+07:00" />
        <TimelineItem title="b" time="2026-11-14T10:42:00+07:00" />
        <TimelineItem title="c" time="2021-03-03" />
      </Timeline>,
    );
    const texts = [...document.querySelectorAll('.flg-timeline-head > time')].map(
      (t) => t.textContent,
    );
    expect(texts).toEqual(['Thứ Hai, 16/11 · 14:30', '1 giờ trước', '03/03/2021']);
    expect(root()).toHaveAttribute('data-dates', '');
  });

  // A narrow `gutter` widens its column when a time can be a full date (review of PR #65).
  it.each([
    ['date', { timeFormat: 'date' }, ['2026-11-14T10:42:00+07:00'], true],
    ['datetime', { timeFormat: 'datetime' }, ['2026-11-14T10:42:00+07:00'], true],
    ['relative', { timeFormat: 'relative' }, ['2026-11-14T10:42:00+07:00'], true],
    [
      'relative before now',
      { timeFormat: 'relative', now: undefined },
      ['2026-11-14T10:42:00+07:00'],
      true,
    ],
    ['time', { timeFormat: 'time' }, ['2026-11-14T10:42:00+07:00'], false],
    ['time, a date', { timeFormat: 'time' }, ['2026-11-14T10:42:00+07:00', '2021-03-03'], true],
    ['time by month, a date', { groupBy: 'month', timeFormat: 'time' }, ['2021-03-03'], true],
    ['time by day, a date', { groupBy: 'day' }, ['2026-11-14T10:42:00+07:00', '2021-03-03'], false],
    ['time, an upcoming date', { timeFormat: 'time' }, ['upcoming 2026-11-16'], false],
  ] as const)('sets data-dates or not under %s', (_, props, times, dates) => {
    render(
      <Timeline variant="gutter" locale="vi-VN" now={NOW} timeZone={ZONE} {...props}>
        {times.map((time) =>
          time.startsWith('upcoming ') ? (
            <TimelineItem key={time} upcoming title="x" time={time.slice(9)} />
          ) : (
            <TimelineItem key={time} title="x" time={time} />
          ),
        )}
      </Timeline>,
    );
    expect(root().hasAttribute('data-dates')).toBe(dates);
    expect(root()).not.toHaveAttribute('data-time-format');
  });

  it('reads the items through a Fragment and nested arrays, in order', () => {
    render(
      <Timeline>
        <>
          <TimelineItem title="A" />
          {[<TimelineItem key="b" title="B" />, [<TimelineItem key="c" title="C" />]]}
        </>
        <Fragment>
          <TimelineItem title="D" />
        </Fragment>
      </Timeline>,
    );
    expect([...document.querySelectorAll('.flg-timeline-title')].map((n) => n.textContent)).toEqual(
      ['A', 'B', 'C', 'D'],
    );
  });

  it.runIf(IS_REACT_19)('reads an item that came as a lazy reference', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const lazy = {
      ...(<TimelineItem title="Lazy" time="2026-11-14T08:00:00+07:00" />),
      type: {
        $$typeof: Symbol.for('react.lazy'),
        _payload: TimelineItem,
        _init: (x: unknown) => x,
      },
    } as unknown as ReactNode;
    render(<Timeline timeZone={ZONE}>{lazy}</Timeline>);
    expect(document.querySelector('.flg-timeline-title')!.textContent).toBe('Lazy');
    expect(warn).not.toHaveBeenCalled();
  });

  it('has no data-has-end and no end cell when no item has an end', () => {
    render(
      <Timeline>
        <TimelineItem title="A" />
      </Timeline>,
    );
    expect(root()).not.toHaveAttribute('data-has-end');
    expect(root().querySelector('.flg-timeline-end')).toBeNull();
  });

  it('puts className and style of an item on its li, the rest on the list', () => {
    const ref = createRef<HTMLOListElement>();
    render(
      <Timeline ref={ref} id="t" aria-label="Lịch" size="sm" className="mine">
        <TimelineItem title="A" className="own" style={{ color: 'red' }} />
      </Timeline>,
    );
    expect(ref.current).toBe(root());
    expect(root()).toHaveAttribute('id', 't');
    expect(root()).toHaveClass('flg-timeline', 'mine');
    expect(root().dataset.size).toBe('sm');
    const li = root().querySelector('li')!;
    expect(li).toHaveClass('flg-timeline-item', 'own');
    expect(li.style.color).toBe('red');
  });

  it('draws no <time> anywhere for an item whose time text is empty', () => {
    render(
      <Timeline groupBy="day" locale="vi-VN" now={NOW} timeZone={ZONE}>
        <TimelineItem title="Ngày" time="2021-03-03" />
        <TimelineItem title="Có dòng phụ" time="2021-03-03" meta="Ai đó" />
      </Timeline>,
    );
    expect(root().querySelector('time, .flg-timeline-time, .flg-timeline-meta-time')).toBeNull();
    expect(root().querySelector('[data-time-only]')).toBeNull();
    expect(item('Ngày').querySelector('.flg-timeline-meta')).toBeNull();
    expect(item('Có dòng phụ').querySelector('.flg-timeline-meta')!.textContent).toBe('Ai đó');
  });

  it('draws the time of an item with no meta alone in a time-only meta line', () => {
    render(
      <Timeline timeZone={ZONE} locale="vi-VN">
        <TimelineItem title="x" time="2026-11-14T10:42:00+07:00" />
      </Timeline>,
    );
    const meta = root().querySelector('.flg-timeline-meta')!;
    expect(meta).toHaveAttribute('data-time-only', '');
    expect(meta.querySelector('.flg-timeline-meta-time')!.textContent).toBe('14/11/2026 · 10:42');
  });
});

describe('Timeline empty and upcoming-only', () => {
  it.each([
    ['an empty array', <Timeline key="a">{[]}</Timeline>],
    [
      'null and false',
      <Timeline key="b">
        {null}
        {false}
      </Timeline>,
    ],
    [
      'an empty array grouped by day',
      <Timeline key="c" groupBy="day">
        {[]}
      </Timeline>,
    ],
  ])('draws an empty list for %s without a warning', (_name, element) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(element);
    expect(root().tagName).toBe('OL');
    expect(root().children).toHaveLength(0);
    expect(root()).not.toHaveAttribute('data-has-end');
    expect(warn).not.toHaveBeenCalled();
  });

  it('draws one upcoming group for items that are only upcoming', () => {
    render(
      <Timeline groupBy="day" labels={VI} now={NOW} timeZone={ZONE}>
        <TimelineItem upcoming title="a" time="2026-11-16T14:30:00+07:00" />
        <TimelineItem upcoming title="b" />
      </Timeline>,
    );
    const groups = root().querySelectorAll('li.flg-timeline-group');
    expect(groups).toHaveLength(1);
    expect(groups[0]).toHaveAttribute('data-upcoming', '');
    expect(labels()).toEqual(['Sắp tới']);
  });
});

describe('Timeline zones', () => {
  it('groups by the zone and keeps the written instant (written offset differs)', () => {
    render(
      <Timeline groupBy="day" locale="vi-VN" now={NOW} timeZone={ZONE} labels={VI}>
        <TimelineItem title="x" time="2026-11-13T22:30:00-05:00" />
      </Timeline>,
    );
    expect(labels()).toEqual(['Hôm nay']);
    const time = root().querySelector('time')!;
    expect(time.textContent).toBe('10:30');
    expect(time).toHaveAttribute('datetime', '2026-11-13T22:30:00-05:00');
  });

  it.each([
    ['Pacific/Kiritimati', ['Hôm nay', 'Hôm qua']],
    ['Pacific/Pago_Pago', ['Ngày mai', 'Hôm nay']],
  ])('keeps a date-only item on its own day in %s', (zone, expected) => {
    render(
      <Timeline groupBy="day" locale="vi-VN" now={NOW} timeZone={zone} labels={VI}>
        <TimelineItem title="a" time="2026-11-14" />
        <TimelineItem title="b" time="2026-11-13" />
      </Timeline>,
    );
    expect(labels()).toEqual(expected);
    const groups = root().querySelectorAll('.flg-timeline-group');
    expect(groups[0]!.textContent).toContain('a');
    expect(groups[1]!.textContent).toContain('b');
    expect(groups[0]!.textContent).not.toContain('b');
  });

  // The review of PR #65: Thursday 13:00 seen on Saturday at noon is in the 12/11 group, so it is
  // two days back, not "yesterday"; and the same instants move a day in New York.
  it.each([
    [ZONE, ['Hôm qua', '12/11/2026', '20/09/2026'], ['Hôm qua', 'Hôm kia', '1 tháng trước']],
    ['America/New_York', ['12/11/2026', '19/09/2026'], ['Hôm kia', 'Hôm kia', '1 tháng trước']],
  ])('counts the days of a relative time as its day group in %s', (zone, groups, texts) => {
    render(
      <Timeline
        groupBy="day"
        timeFormat="relative"
        locale="vi-VN"
        labels={VI}
        now={NOW}
        timeZone={zone}
      >
        <TimelineItem title="a" time="2026-11-12T23:00:00-05:00" />
        <TimelineItem title="b" time="2026-11-12T13:00:00+07:00" />
        <TimelineItem title="c" time="2026-09-20T09:00:00+07:00" />
      </Timeline>,
    );
    expect(labels()).toEqual(groups);
    expect(
      [...document.querySelectorAll('.flg-timeline-head > time')].map((t) => t.textContent),
    ).toEqual(texts);
  });

  it.each(['Pacific/Kiritimati', 'Pacific/Pago_Pago'])(
    'writes a date-only item as a date under relative in %s',
    (zone) => {
      render(
        <Timeline timeFormat="relative" locale="vi-VN" now={NOW} timeZone={zone}>
          <TimelineItem title="a" time="2026-11-14" />
        </Timeline>,
      );
      expect(root().querySelector('time')!.textContent).toBe('14/11/2026');
    },
  );
});

describe('Timeline clock', () => {
  it('turns Today into Yesterday after midnight, with no reload', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse('2026-11-14T16:59:30Z'));
    render(
      <Timeline groupBy="day" timeZone={ZONE} labels={VI} locale="vi-VN">
        <TimelineItem title="x" time="2026-11-14T10:42:00+07:00" />
      </Timeline>,
    );
    expect(labels()).toEqual(['Hôm nay']);
    act(() => {
      vi.advanceTimersByTime(NOW_TICK_MS);
    });
    expect(labels()).toEqual(['Hôm qua']);
  });

  it('holds no timer with a given now', () => {
    vi.useFakeTimers();
    render(<Deal />);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('ticks under relative with a past moment and no now, with no day groups', () => {
    vi.useFakeTimers();
    render(
      <Timeline timeFormat="relative" timeZone={ZONE}>
        <TimelineItem title="a" time="2026-11-14T10:42:00+07:00" />
      </Timeline>,
    );
    expect(vi.getTimerCount()).toBe(1);
  });

  it('holds no timer under relative when only upcoming and date-only items are there', () => {
    vi.useFakeTimers();
    render(
      <Timeline timeFormat="relative" timeZone={ZONE}>
        <TimelineItem upcoming title="a" time="2026-11-16T14:30:00+07:00" />
        <TimelineItem title="b" time="2021-03-03" />
      </Timeline>,
    );
    expect(vi.getTimerCount()).toBe(0);
  });

  it('holds no timer without day groups or relative time', () => {
    vi.useFakeTimers();
    render(
      <Timeline timeFormat="datetime" timeZone={ZONE}>
        <TimelineItem title="a" time="2026-11-14T10:42:00+07:00" />
      </Timeline>,
    );
    expect(vi.getTimerCount()).toBe(0);
  });

  it('reads the clock when now is not an instant', () => {
    vi.useFakeTimers();
    vi.setSystemTime(Date.parse('2026-11-14T05:00:00Z'));
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Timeline groupBy="day" now="2026-11-14T12:00" timeZone={ZONE} labels={VI} locale="vi-VN">
        <TimelineItem title="x" time="2026-11-14T10:42:00+07:00" />
      </Timeline>,
    );
    expect(labels()).toEqual(['Hôm nay']);
    expect(vi.getTimerCount()).toBe(1);
  });
});

describe('Timeline warnings', () => {
  const warned = (jsx: ReactElement, message: string) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(jsx);
    expect(warn.mock.calls.map((c) => c[0])).toEqual([said(message)]);
  };

  it('warns about a variant it does not have and uses rail', () => {
    warned(
      <Timeline variant={'list' as 'rail'}>
        <TimelineItem title="x" />
      </Timeline>,
      "<Timeline> variant is 'rail', 'gutter' or 'cards'; 'rail' is used.",
    );
    expect(root().dataset.variant).toBe('rail');
  });

  it('warns about a groupBy it does not have and uses none', () => {
    warned(
      <Timeline groupBy={'week' as 'day'}>
        <TimelineItem title="x" time="2026-11-14" />
      </Timeline>,
      "<Timeline> groupBy is 'none', 'day' or 'month'; 'none' is used.",
    );
    expect(root().querySelector('.flg-timeline-group')).toBeNull();
  });

  it('warns about a size it does not have and uses md', () => {
    warned(
      <Timeline size={'lg' as 'sm'}>
        <TimelineItem title="x" />
      </Timeline>,
      "<Timeline> size is 'sm' or 'md'; 'md' is used.",
    );
    expect(root().dataset.size).toBe('md');
  });

  it('warns about a timeFormat it does not have and uses the default of groupBy', () => {
    warned(
      <Timeline groupBy="day" timeFormat={'iso' as 'time'} locale="vi-VN" timeZone={ZONE}>
        <TimelineItem title="x" time="2026-11-14T10:42:00+07:00" />
      </Timeline>,
      "<Timeline> timeFormat is 'time', 'date', 'datetime' or 'relative'; the default of groupBy is used.",
    );
    expect(root().querySelector('time')!.textContent).toBe('10:42');
    expect(root()).not.toHaveAttribute('data-dates');
  });

  it('warns about a zone Intl does not know and uses the zone of the device', () => {
    fakeMachineZone('Asia/Tokyo');
    warned(
      <Timeline timeZone="Mars/Base" locale="vi-VN">
        <TimelineItem title="x" time="2026-11-14T00:30:00Z" />
      </Timeline>,
      '<Timeline> timeZone is not a time zone Intl knows; the zone of the device is used.',
    );
    expect(root().querySelector('time')!.textContent).toBe('14/11/2026 · 09:30');
  });

  it('warns about a now that is not an instant and reads the clock', () => {
    warned(
      <Timeline now="2026-11-14T12:00">
        <TimelineItem title="x" />
      </Timeline>,
      '<Timeline> now is not an ISO 8601 date-time with an offset (Z or +hh:mm); it is ignored.',
    );
  });

  it('warns about a tone it does not have and uses neutral', () => {
    warned(
      <Timeline>
        <TimelineItem title="x" tone={'info' as 'accent'} />
      </Timeline>,
      "<TimelineItem> tone is 'neutral', 'accent', 'success', 'warning' or 'danger'; 'neutral' is used.",
    );
    expect(document.querySelector('.flg-timeline-item')).toHaveAttribute('data-tone', 'neutral');
  });

  it('warns about a time it cannot read and draws the item without one', () => {
    warned(
      <Timeline>
        <TimelineItem title="x" time="14/11/2026" />
      </Timeline>,
      '<TimelineItem> time is not a date written YYYY-MM-DD nor an ISO 8601 date-time with an offset (Z or +hh:mm); the item has no time.',
    );
    expect(root().querySelector('time')).toBeNull();
  });

  it('warns about a child that is not a TimelineItem and leaves it out', () => {
    warned(
      <Timeline>
        <li>x</li>
      </Timeline>,
      '<Timeline> has a child that is not a <TimelineItem>; it is left out. Map your data to TimelineItem elements: a component of your own that renders one is not read.',
    );
    expect(root().children).toHaveLength(0);
  });

  it('warns about a TimelineItem outside a Timeline and renders nothing', () => {
    warned(
      <div data-testid="x">
        <TimelineItem title="x" />
      </div>,
      '<TimelineItem> rendered outside <Timeline>. Write the items as children of the Timeline: a component of your own that renders a TimelineItem is not read.',
    );
    expect(screen.getByTestId('x')).toBeEmptyDOMElement();
  });
});

describe('Timeline on the server', () => {
  it('is the HTML it was before its items could slide', () => {
    const html = onServer(
      <Timeline
        groupBy="day"
        locale="vi-VN"
        now={NOW}
        timeZone={ZONE}
        labels={VI}
        aria-label="Hoạt động"
        className="mine"
        id="log"
      >
        <TimelineItem title="Ghi chú" />
        <TimelineItem title="Cuộc gọi" time="2026-11-14T09:15:00+07:00" tone="accent">
          Khách đồng ý.
        </TimelineItem>
      </Timeline>,
    );
    // React 18 and 19 write an id in different ways.
    expect(html.replaceAll(/"[^"]+-0"/g, '"day"')).toBe(
      '<ol role="list" class="flg-timeline mine" data-variant="rail" data-size="md" aria-label="Hoạt động" id="log">' +
        '<li class="flg-timeline-item" data-tone="neutral"><span class="flg-timeline-mark" aria-hidden="true"></span>' +
        '<div class="flg-timeline-content"><div class="flg-timeline-head"><span class="flg-timeline-title">Ghi chú</span></div></div></li>' +
        '<li class="flg-timeline-group"><div id="day" class="flg-timeline-group-label">Hôm nay</div>' +
        '<ol class="flg-timeline-items" role="list" aria-labelledby="day">' +
        '<li class="flg-timeline-item" data-tone="accent"><span class="flg-timeline-mark" aria-hidden="true"></span>' +
        '<div class="flg-timeline-content"><div class="flg-timeline-head"><span class="flg-timeline-title">Cuộc gọi</span>' +
        '<time class="flg-timeline-time" dateTime="2026-11-14T09:15:00+07:00" title="Thứ Bảy, 14/11/2026 09:15">09:15</time></div>' +
        '<div class="flg-timeline-meta" data-time-only=""><span class="flg-timeline-meta-time">' +
        '<time dateTime="2026-11-14T09:15:00+07:00" title="Thứ Bảy, 14/11/2026 09:15">09:15</time></span></div>' +
        '<div class="flg-timeline-body">Khách đồng ý.</div></div></li></ol></li></ol>',
    );
  });

  it('writes Today, Yesterday and a distance from a given now and zone, and hydrates', async () => {
    const onRender = vi.fn();
    const tree = (
      <Profiler id="t" onRender={onRender}>
        <Deal timeFormat="relative" />
      </Profiler>
    );
    const html = onServer(tree);
    expect(html).toContain('Hôm nay');
    expect(html).toContain('Hôm qua');
    expect(html).toContain('1 giờ trước');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = await hydrate(html, tree);
    expect(error).not.toHaveBeenCalled();
    expect(onRender).toHaveBeenCalledTimes(1);
    expect(host.querySelector('.flg-timeline')).not.toBeNull();
  });

  it('words dates before it knows the now, then Today and a distance after mounting', async () => {
    vi.useFakeTimers({ toFake: ['Date', 'setTimeout', 'clearTimeout'] });
    vi.setSystemTime(Date.parse('2026-11-14T05:00:00Z'));
    const tree = (
      <Timeline
        groupBy="day"
        timeFormat="relative"
        timeZone={ZONE}
        locale="vi-VN"
        labels={VI}
        aria-label="Hoạt động"
      >
        {ITEMS}
      </Timeline>
    );
    const html = onServer(tree);
    const before = document.createElement('div');
    before.innerHTML = html;
    expect(
      [...before.querySelectorAll('.flg-timeline-group-label')].map((n) => n.textContent),
    ).toEqual(['Sắp tới', '14/11/2026', '13/11/2026', '05/11/2026']);
    expect(html).not.toContain('Hôm nay');
    const stage = [...before.querySelectorAll('.flg-timeline-item')][1]!;
    expect(stage.querySelector('.flg-timeline-head > time')!.textContent).toBe(
      '14/11/2026 · 10:42',
    );
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = await hydrate(html, tree);
    expect(error).not.toHaveBeenCalled();
    expect(
      [...host.querySelectorAll('.flg-timeline-group-label')].map((n) => n.textContent),
    ).toEqual(['Sắp tới', 'Hôm nay', 'Hôm qua', '05/11/2026']);
    expect(
      [...host.querySelectorAll('.flg-timeline-item')][1]!.querySelector(
        '.flg-timeline-head > time',
      )!.textContent,
    ).toBe('1 giờ trước');
  });

  it('words the time by the written offset on the server and by the zone of the machine after', async () => {
    const tree = (
      <Timeline groupBy="day" now={NOW} labels={VI} locale="vi-VN">
        <TimelineItem title="a" time="2026-11-14T03:42:00Z" />
        <TimelineItem title="b" time="2026-11-13T22:30:00-05:00" />
      </Timeline>
    );
    const html = onServer(tree);
    const before = document.createElement('div');
    before.innerHTML = html;
    expect(
      [...before.querySelectorAll('.flg-timeline-group-label')].map((n) => n.textContent),
    ).toEqual(['Hôm nay', 'Hôm qua']);
    expect(
      [...before.querySelectorAll('.flg-timeline-head > time')].map((t) => t.textContent),
    ).toEqual(['03:42', '22:30']);
    fakeMachineZone('America/New_York');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = await hydrate(html, tree);
    expect(error).not.toHaveBeenCalled();
    expect(
      [...host.querySelectorAll('.flg-timeline-group-label')].map((n) => n.textContent),
    ).toEqual(['Hôm qua']);
    expect(
      [...host.querySelectorAll('.flg-timeline-head > time')].map((t) => t.textContent),
    ).toEqual(['22:42', '22:30']);
  });
});

describe('Timeline keys', () => {
  it('keeps a group and its items mounted when an item is added at the top of the group', () => {
    const call = (
      <TimelineItem
        key="call"
        title="Cuộc gọi"
        time="2026-11-14T09:15:00+07:00"
        end={<button type="button">Thao tác khác</button>}
      />
    );
    const tree = (items: ReactNode) => (
      <Timeline groupBy="day" locale="vi-VN" now={NOW} timeZone={ZONE}>
        {items}
      </Timeline>
    );
    const { rerender } = render(tree([call]));
    const button = screen.getByRole('button', { name: 'Thao tác khác' });
    button.focus();
    rerender(
      tree([<TimelineItem key="new" title="Ghi chú mới" time="2026-11-14T11:00:00+07:00" />, call]),
    );
    expect(screen.getByRole('button', { name: 'Thao tác khác' })).toBe(button);
    expect(button).toHaveFocus();
  });
});

describe('the ref of a Timeline', () => {
  const OneItem = ({ of, title = 'A' }: { of: Ref<HTMLOListElement>; title?: string }) => (
    <Timeline ref={of}>
      <TimelineItem title={title} />
    </Timeline>
  );

  it('is called with the <ol> once, however often the list renders, and with null when it goes', () => {
    const calls: (HTMLOListElement | null)[] = [];
    const ref = (list: HTMLOListElement | null) => {
      calls.push(list);
    };
    const { rerender, unmount } = render(<OneItem of={ref} />);
    const list = root();
    expect(calls).toEqual([list]);
    rerender(<OneItem of={ref} title="B" />);
    expect(calls).toEqual([list]);
    unmount();
    expect(calls).toEqual([list, null]);
  });

  it('passes from one ref to the next', () => {
    const [first, second] = [createRef<HTMLOListElement>(), createRef<HTMLOListElement>()];
    const { rerender } = render(<OneItem of={first} />);
    expect(first.current).toBe(root());
    rerender(<OneItem of={second} />);
    expect([first.current, second.current]).toEqual([null, root()]);
  });
});

// How far each row slides is in `list-motion.test.tsx`, and what is seen of it in
// `MotionTimeline.stories.tsx`.
describe('the items of a Timeline', () => {
  let fake: ReturnType<typeof fakeAnimations>;
  beforeEach(() => {
    fake = fakeAnimations();
    // jsdom lays nothing out: all that is a row in some list lies under the one before it, 50px high.
    // What is in the body of an item moves with it. The first label has no room over it (timeline.css).
    const ROW = '.flg-timeline-item, .flg-timeline-group > :first-child, .flg-list-item';
    const FIRST = '.flg-timeline-group:first-child > :first-child';
    vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (
      this: Element,
    ) {
      let top = 0;
      for (const row of root().querySelectorAll(ROW)) {
        const height = row.matches(FIRST) ? 38 : 50;
        if (row === this) return new DOMRect(0, top, 300, height);
        top += height;
      }
      return this === root() ? new DOMRect(0, 0, 300, top) : new DOMRect();
    });
  });
  afterEach(() => {
    vi.restoreAllMocks();
    fake.remove();
  });

  const THEME = {
    '--flg-duration-normal': '300ms',
    '--flg-duration-exit': '180ms',
    '--flg-stagger': '26ms',
  } as CSSProperties;

  const CALL = <TimelineItem key="Call" title="Call" time="2026-11-14T10:00:00+07:00" />;
  const MAIL = <TimelineItem key="Mail" title="Mail" time="2026-11-14T09:00:00+07:00" />;
  const NOTE = <TimelineItem key="Note" title="Note" time="2026-11-13T11:00:00+07:00" />;
  const IDEA = <TimelineItem key="Idea" title="Idea" />;
  const DEAL = <TimelineItem key="Deal" title="Deal" time="2026-11-05T08:00:00+07:00" />;

  const nameOf = (row: Element) =>
    (row.querySelector('.flg-timeline-title, .flg-timeline-group-label') ?? row).textContent;
  /** The rows that began to move, by their titles and labels, in the order they began in. */
  const moved = () => [
    ...new Set((fake.animate.mock.contexts as unknown as Element[]).map(nameOf)),
  ];
  /** What the rows fade in that are gone. */
  const shells = () => document.querySelectorAll('[data-flg-leaving]');

  function show(items: ReactNode, props: Partial<TimelineProps> = {}) {
    const listOf = (children: ReactNode) => (
      <Timeline groupBy="day" now={NOW} timeZone={ZONE} style={THEME} {...props}>
        {children}
      </Timeline>
    );
    const { rerender } = render(listOf(items));
    return async (next: ReactNode) => {
      rerender(listOf(next));
      await Promise.resolve();
    };
  }

  it('do not move as they first show, or when they stay the same', async () => {
    const change = show([CALL, MAIL, NOTE]);
    await change([CALL, MAIL, NOTE]);
    expect(labels()).toEqual(['Today', 'Yesterday']);
    expect(fake.animate).not.toHaveBeenCalled();
  });

  it('close the gap that the last one of a day leaves, which fades in copies of the lists it was in', async () => {
    const change = show([CALL, MAIL, NOTE, DEAL], { variant: 'gutter', size: 'sm' });
    const mail = item('Mail');
    await change([CALL, NOTE, DEAL]);
    // The days under it close up with their labels.
    expect(moved()).toEqual(['Yesterday', 'Note', '11/05/2026', 'Deal', 'Mail']);
    expect(labels()).toEqual(['Today', 'Yesterday', '11/05/2026']);
    expect(shells()).toHaveLength(1);
    expect(root().nextElementSibling).toBe(shells()[0]);
    const copy = shells()[0]!.querySelector('ol.flg-timeline')!;
    expect(copy).toHaveAttribute('data-variant', 'gutter');
    expect(copy).toHaveAttribute('data-size', 'sm');
    expect(
      copy.querySelector(
        'ol.flg-timeline > li.flg-timeline-group > ol.flg-timeline-items > li.flg-timeline-item',
      ),
    ).toBe(mail);
  });

  it('make room for a new one at the top of a day, whose label stays', async () => {
    const change = show([MAIL, NOTE]);
    await change([CALL, MAIL, NOTE]);
    expect(moved()).toEqual(['Call', 'Mail', 'Yesterday', 'Note']);
  });

  it('take the label of their day with them when the last one goes', async () => {
    const change = show([CALL, NOTE, DEAL]);
    const day = item('Note').closest('.flg-timeline-group')!;
    const rows = [day.querySelector('.flg-timeline-group-label'), item('Note')];
    await change([CALL, DEAL]);
    expect(moved()).toEqual(['11/05/2026', 'Deal', 'Yesterday', 'Note']);
    expect(shells()).toHaveLength(1);
    expect([...shells()[0]!.querySelectorAll('.flg-timeline :not([data-flg-shell])')]).toEqual(
      expect.arrayContaining(rows),
    );
  });

  it('keep the label of their day right over them when another day comes before it, or goes', async () => {
    const change = show([NOTE]);
    /** Where the rows of yesterday start from. */
    const starts = () =>
      fake.animate.mock.calls
        .filter((_, index) =>
          ['Yesterday', 'Note'].includes(
            nameOf(fake.animate.mock.contexts[index] as unknown as Element)!,
          ),
        )
        .map(([frames]) => frames[0]!.translate);
    await change([CALL, NOTE]);
    // The label is 12px higher now, and its words are at the bottom of it.
    expect(starts()).toEqual(['0px -100px', '0px -100px']);
    fake.animate.mockClear();
    await change([NOTE]);
    expect(starts()).toEqual(['0px 100px', '0px 100px']);
  });

  it('leave one day and come in another when their time changes', async () => {
    const change = show([CALL, MAIL, NOTE]);
    const mail = item('Mail');
    await change([
      CALL,
      NOTE,
      <TimelineItem key="Mail" title="Mail" time="2026-11-13T09:00:00+07:00" />,
    ]);
    // React builds the item again in the list of another day.
    expect(item('Mail')).not.toBe(mail);
    expect(shells()[0]!.contains(mail)).toBe(true);
    expect(moved()).toEqual(['Yesterday', 'Note', 'Mail']);
  });

  it('slide in a Timeline without groups as well', async () => {
    const change = show([CALL, MAIL, NOTE], { groupBy: 'none' });
    await change([CALL, NOTE]);
    expect(moved()).toEqual(['Note', 'Mail']);
  });

  it('do not count what their bodies hold, be it another Timeline or a List', async () => {
    const thread = (
      <TimelineItem key="Thread" title="Thread" time="2026-11-13T12:00:00+07:00">
        <Timeline groupBy="day" now={NOW} timeZone={ZONE}>
          <TimelineItem title="Reply" time="2026-11-13T12:30:00+07:00" />
        </Timeline>
        <List>
          <ListItem title="File" />
        </List>
      </TimelineItem>
    );
    const change = show([CALL, MAIL, thread]);
    await change([CALL, thread]);
    // What is in an item goes along with it, and would move twice as far if it slid by itself.
    expect(moved()).toEqual(['Yesterday', 'Thread', 'Mail']);
  });

  it.each(['after', 'before'] as const)(
    'do not count the copy of a menu that fades in the group its item was in, %s the others',
    async (side) => {
      const change = show([CALL, MAIL, NOTE]);
      const day = item('Call').closest('.flg-timeline-group')!;
      const menu = document.createElement('div');
      menu.innerHTML = '<div>Delete</div><div>Rename</div>';
      for (const one of [menu, ...menu.children]) {
        one.getBoundingClientRect = () => new DOMRect(200, 60, 180, 40);
      }
      const changed = change([CALL, NOTE]);
      // Where `leaving.ts` puts it when the item is deleted from it: before the list of the others when
      // the page gives a margin to all but the last.
      day.querySelector('.flg-timeline-items')![side](menu);
      await changed;
      expect(moved()).toEqual(['Yesterday', 'Note', 'Mail']);
      fake.animate.mockClear();
      await change([CALL]);
      expect(moved()).toEqual(['Yesterday', 'Note']);
    },
  );

  it('do not move when the zone of the machine is read, which gives them other days', async () => {
    fakeMachineZone('America/New_York');
    const tree = (
      <Timeline groupBy="day" now={NOW} style={THEME}>
        <TimelineItem title="Call" time="2026-11-14T03:42:00Z" />
        <TimelineItem title="Mail" time="2026-11-13T22:30:00-05:00" />
      </Timeline>
    );
    const html = onServer(tree);
    expect(html).toContain('Today');
    await hydrate(html, tree);
    await Promise.resolve();
    // The one of today is another element by now, in the list of yesterday.
    expect(root().querySelectorAll('.flg-timeline-group')).toHaveLength(1);
    expect(moved()).toEqual([]);
    expect(shells()).toHaveLength(0);
  });

  it('do not move when that zone is read as the app renders them again, and do after it', async () => {
    fakeMachineZone('America/New_York');
    /** As a page that shows more once it is there. Its render and the zone are one change. */
    const Page = ({ more = false }: { more?: boolean }) => {
      const [isThere, setThere] = useState(false);
      useEffect(() => setThere(true), []);
      return (
        <div data-there={isThere}>
          <Timeline groupBy="day" now={NOW} style={THEME}>
            {more && <TimelineItem key="Lead" title="Lead" time="2026-11-13T22:50:00-05:00" />}
            <TimelineItem key="Call" title="Call" time="2026-11-14T03:42:00Z" />
            <TimelineItem key="Mail" title="Mail" time="2026-11-13T22:30:00-05:00" />
          </Timeline>
        </div>
      );
    };
    const html = onServer(<Page />);
    const { host, rerender } = await hydrated(html, <Page />);
    await Promise.resolve();
    expect(host.firstElementChild).toHaveAttribute('data-there', 'true');
    expect(root().querySelectorAll('.flg-timeline-group')).toHaveLength(1);
    expect(moved()).toEqual([]);
    expect(shells()).toHaveLength(0);
    await rerender(<Page more />);
    expect(moved()).toEqual(['Lead', 'Call', 'Mail']);
  });

  it.each([
    ['day', 'month'],
    ['none', 'day'],
    ['month', 'none'],
  ] as const)(
    'do not move from groups by %s to groups by %s, and do after it',
    async (was, now) => {
      // What has no time is before all groups, and those to come keep theirs: these rows stay.
      const items = (...more: ReactNode[]) => [
        IDEA,
        <TimelineItem key="Visit" title="Visit" time="2026-11-16T09:00:00+07:00" upcoming />,
        ...more,
        MAIL,
        NOTE,
        DEAL,
      ];
      const listOf = (groupBy: TimelineProps['groupBy'], children: ReactNode) => (
        <Timeline groupBy={groupBy} now={NOW} timeZone={ZONE} style={THEME}>
          {children}
        </Timeline>
      );
      const { rerender } = render(listOf(was, items()));
      rerender(listOf(now, items()));
      await Promise.resolve();
      expect(moved()).toEqual([]);
      expect(shells()).toHaveLength(0);
      rerender(listOf(now, items(CALL)));
      await Promise.resolve();
      expect(moved()).toEqual(expect.arrayContaining(['Call', 'Mail', 'Note', 'Deal']));
    },
  );

  it('do not move when they are grouped in another way before they could', async () => {
    /** Groups the items by day as soon as there are more of them. */
    const Page = ({ children }: { children: ReactNode[] }) => {
      const [groupBy, setGroupBy] = useState<'day' | 'none'>('none');
      useLayoutEffect(() => setGroupBy(children.length > 3 ? 'day' : 'none'), [children.length]);
      return (
        <Timeline groupBy={groupBy} now={NOW} timeZone={ZONE} style={THEME}>
          {children}
        </Timeline>
      );
    };
    const { rerender } = render(<Page>{[IDEA, CALL, NOTE]}</Page>);
    rerender(<Page>{[IDEA, CALL, NOTE, DEAL]}</Page>);
    await Promise.resolve();
    expect(labels()).toEqual(['Today', 'Yesterday', '11/05/2026']);
    expect(moved()).toEqual([]);
  });
});
