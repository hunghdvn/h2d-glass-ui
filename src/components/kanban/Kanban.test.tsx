import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef, useMemo, useState } from 'react';
import type { MouseEvent, ReactElement, ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { Avatar } from '../avatar/Avatar';
import { Badge } from '../badge/Badge';
import { Kanban, KanbanCard, KanbanColumn } from './Kanban';
import type { KanbanCardLinkProps, KanbanProps } from './Kanban';

const said = (m: string) => `${WARN_PREFIX} ${m}`;
const VI = {
  cardCount: (_n: number, t: string) => `${t} thẻ`,
  limit: (t: string) => `giới hạn ${t}`,
  overLimit: (t: string) => `vượt giới hạn ${t}`,
  loading: 'đang tải',
  collapseColumn: (c: string) => `Thu gọn cột ${c}`,
  collapsedColumn: (c: string, n: string) => `${c}, ${n}`,
};

const W1 =
  '<Kanban> has a child that is not a <KanbanColumn>; it is left out. Map your data to KanbanColumn elements: a component of your own that renders one is not read.';
const W4 = '<Kanban> headingLevel is 2, 3, 4, 5 or 6; 3 is used.';
const W5 = '<Kanban> columnWidth is a number of pixels above 0 or a CSS length; 300px is used.';
const W6 =
  '<KanbanColumn> rendered outside <Kanban>. Write the columns as children of the Kanban: a component of your own that renders a KanbanColumn is not read.';
const W7 =
  '<KanbanColumn> has a child that is not a <KanbanCard>; it is left out. Map your data to KanbanCard elements: a component of your own that renders one is not read.';
const W13 =
  '<KanbanColumn> collapsed is set without onCollapsedChange, so the column stays as it is. Use defaultCollapsed for a column the user opens and closes.';
const W14 =
  '<KanbanCard> rendered outside <Kanban>. Write the cards as children of a KanbanColumn: a component of your own that renders a KanbanCard is not read.';

const cards = (ids: string[]) => ids.map((id) => <KanbanCard key={id} value={id} title={id} />);

function Deals({ extra, ...props }: Partial<KanbanProps> & { extra?: ReactNode }) {
  return (
    <Kanban aria-label="Pipeline bán hàng" locale="vi-VN" labels={VI} {...props}>
      <KanbanColumn value="prospect" title="Tiềm năng" summary="785 tr ₫" collapsible>
        {cards(['p1', 'p2', 'p3', 'p4'])}
      </KanbanColumn>
      <KanbanColumn value="negotiation" title="Đàm phán" tone="accent" limit={3} collapsible>
        {cards(['n1', 'n2', 'n3', 'n4'])}
      </KanbanColumn>
      <KanbanColumn value="lost" title="Chốt thua" collapsible defaultCollapsed>
        <KanbanCard value="l1" title="Phần mềm bán hàng" />
        {cards(['l2', 'l3', 'l4', 'l5'])}
      </KanbanColumn>
      {extra}
    </Kanban>
  );
}

const root = () => document.querySelector<HTMLElement>('.flg-kanban')!;
const column = (name: string) => screen.getByRole('region', { name });
const countOf = (name: string) => column(name).querySelector<HTMLElement>('.flg-kanban-count')!;
const shown = (el: HTMLElement) => el.querySelector('[aria-hidden="true"]')!.textContent;
const hidden = (el: HTMLElement) => el.querySelector('.flg-visually-hidden')!.textContent;

// React 18 warns about a layout effect in a server render, which is the test's jsdom.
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
const hydrate = async (html: string, element: ReactElement) => {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  await act(async () => {
    hydrateRoot(host, element);
  });
  return host;
};

beforeEach(() => {
  resetDevWarnings();
  vi.restoreAllMocks();
});

describe('Kanban', () => {
  it('renders regions, headings, lists and counts as spec §3.8 reads them', () => {
    render(<Deals />);
    const rootEl = screen.getByRole('group', { name: 'Pipeline bán hàng' });
    expect(rootEl).toHaveClass('flg-kanban');
    expect(screen.getAllByRole('region')).toEqual(
      ['Tiềm năng', 'Đàm phán', 'Chốt thua, 5 thẻ'].map((name) =>
        screen.getByRole('region', { name }),
      ),
    );
    expect(screen.getByRole('heading', { level: 3, name: 'Tiềm năng' })).toHaveClass(
      'flg-kanban-column-title',
    );
    const deal = screen.getByRole('region', { name: 'Đàm phán' });
    expect(deal).toHaveAttribute('data-tone', 'accent');
    expect(deal).toHaveAttribute('data-over-limit', '');
    expect(
      within(screen.getByRole('list', { name: 'Đàm phán' })).getAllByRole('listitem'),
    ).toHaveLength(4);
    const count = deal.querySelector('.flg-kanban-count')!;
    expect(
      count.querySelector('[aria-hidden="true"] .flg-badge[data-variant="warning"]'),
    ).toHaveTextContent('4 / 3');
    expect(count.querySelector('.flg-badge svg')).not.toBeNull();
    expect(count.querySelector('.flg-visually-hidden')).toHaveTextContent('4 thẻ, vượt giới hạn 3');
    const collapse = within(deal).getByRole('button', { name: 'Thu gọn cột Đàm phán' });
    expect(collapse).not.toHaveAttribute('aria-expanded');
    expect(collapse).toBe(deal.querySelector('.flg-kanban-column-actions')!.lastElementChild);
    const strip = screen.getByRole('button', { name: 'Chốt thua, 5 thẻ' });
    expect(strip).toHaveAttribute('aria-expanded', 'false');
    expect(strip.closest('section')).toHaveClass(
      'flg-kanban-column',
      'flg-kanban-strip',
      'flg-surface',
    );
    expect(strip.closest('section')).toHaveAttribute('aria-labelledby', strip.id);
    expect(strip.parentElement!.tagName).toBe('H3');
    expect(strip.querySelector('.flg-kanban-strip-count')).toHaveTextContent('5');
    expect(screen.queryByText('Phần mềm bán hàng')).toBeNull();
  });

  it('formats the numbers by the locale (vi-VN)', () => {
    render(
      <Kanban aria-label="b" locale="vi-VN">
        <KanbanColumn value="a" title="A" count={1200} limit={1000} />
      </Kanban>,
    );
    expect(shown(countOf('A'))).toBe('1.200 / 1.000');
    expect(hidden(countOf('A'))).toBe('1.200 cards, over the limit of 1.000');
  });

  it('formats the numbers with the default locale and labels', () => {
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="A" count={1200} limit={1000} />
        <KanbanColumn value="b" title="B">
          <KanbanCard value="x" title="x" />
        </KanbanColumn>
      </Kanban>,
    );
    expect(shown(countOf('A'))).toBe('1,200 / 1,000');
    expect(hidden(countOf('A'))).toBe('1,200 cards, over the limit of 1,000');
    expect(hidden(countOf('B'))).toBe('1 card');
  });

  it('shows a column under its limit without the warning look (Review Focus 3)', () => {
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="A" limit={3}>
          {cards(['x', 'y'])}
        </KanbanColumn>
      </Kanban>,
    );
    expect(shown(countOf('A'))).toBe('2 / 3');
    expect(countOf('A').querySelector('.flg-badge')).toBeNull();
    expect(column('A')).not.toHaveAttribute('data-over-limit');
    expect(hidden(countOf('A'))).toBe('2 cards, limit 3');
  });

  it('shows the count of the app, not the cards drawn', () => {
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="A" count={2}>
          {cards(['a', 'b', 'c', 'd', 'e'])}
        </KanbanColumn>
      </Kanban>,
    );
    expect(shown(countOf('A'))).toBe('2');
    expect(within(screen.getByRole('list', { name: 'A' })).getAllByRole('listitem')).toHaveLength(
      5,
    );
  });

  it('treats limit 0 as a limit: 0 / 0 is not over, 1 / 0 is', () => {
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="A" limit={0} />
        <KanbanColumn value="b" title="B" limit={0}>
          {cards(['x'])}
        </KanbanColumn>
      </Kanban>,
    );
    expect(shown(countOf('A'))).toBe('0 / 0');
    expect(column('A')).not.toHaveAttribute('data-over-limit');
    expect(shown(countOf('B'))).toBe('1 / 0');
    expect(column('B')).toHaveAttribute('data-over-limit', '');
  });

  it('draws an empty column', () => {
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="A" />
        <KanbanColumn value="b" title="B" empty="Chưa có ứng viên" />
      </Kanban>,
    );
    const empty = column('A').querySelector('.flg-kanban-empty')!;
    expect(empty.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    expect(empty).toHaveTextContent('No cards');
    const list = column('A').querySelector('ol')!;
    expect(empty.nextElementSibling).toBe(list);
    expect(list).toHaveAttribute('aria-hidden', 'true');
    expect(list.children).toHaveLength(0);
    expect(shown(countOf('A'))).toBe('0');
    expect(hidden(countOf('A'))).toBe('0 cards');
    expect(column('B').querySelector('.flg-kanban-empty')).toHaveTextContent('Chưa có ứng viên');
  });

  it('draws a loading column with three skeleton cards and a skeleton count', () => {
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="Ứng tuyển" loading>
          {cards(['x', 'y'])}
        </KanbanColumn>
        <KanbanColumn value="b" title="Ứng tuyển 2" loading collapsible defaultCollapsed />
      </Kanban>,
    );
    const list = column('Ứng tuyển').querySelector('ol')!;
    expect(list).toHaveAttribute('aria-busy', 'true');
    expect(list.querySelectorAll('li.flg-kanban-skeleton[aria-hidden="true"]')).toHaveLength(3);
    expect(list.children).toHaveLength(3);
    expect(column('Ứng tuyển').querySelector('.flg-kanban-empty')).toBeNull();
    const count = countOf('Ứng tuyển');
    expect(count.querySelector('.flg-skeleton')).not.toBeNull();
    expect(count.textContent).toBe('Loading');
    expect(hidden(count)).toBe('Loading');
    const strip = screen.getByRole('button', { name: 'Ứng tuyển 2, Loading' });
    expect(strip.querySelector('.flg-kanban-strip-count .flg-skeleton')).not.toBeNull();
  });

  it('draws no actions, summary or footer unless given', () => {
    const { unmount } = render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="A" />
      </Kanban>,
    );
    expect(document.querySelector('.flg-kanban-column-actions')).toBeNull();
    expect(document.querySelector('.flg-kanban-column-summary')).toBeNull();
    expect(document.querySelector('.flg-kanban-column-footer')).toBeNull();
    unmount();
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="A" footer={<button type="button">Add</button>} />
      </Kanban>,
    );
    const footer = document.querySelector('.flg-kanban-column-footer')!;
    expect(footer.tagName).toBe('DIV');
    expect(footer).toBe(column('A').lastElementChild);
  });

  it('puts the actions before the collapse button', () => {
    render(
      <Kanban aria-label="b">
        <KanbanColumn
          value="a"
          title="A"
          collapsible
          actions={<button type="button">More</button>}
        />
      </Kanban>,
    );
    const actions = document.querySelector('.flg-kanban-column-actions')!;
    expect(actions.firstElementChild).toHaveTextContent('More');
    expect(actions.lastElementChild).toHaveAttribute('data-collapse', '');
  });

  it('collapses and opens a column the board holds (uncontrolled)', () => {
    const onChange = vi.fn();
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="n" title="Đàm phán" collapsible onCollapsedChange={onChange}>
          {cards(['n1', 'n2', 'n3', 'n4'])}
        </KanbanColumn>
      </Kanban>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Đàm phán' }));
    const strip = screen.getByRole('button', { name: 'Đàm phán, 4 cards' });
    expect(strip).toHaveAttribute('aria-expanded', 'false');
    expect(onChange).toHaveBeenCalledTimes(1);
    expect(onChange).toHaveBeenLastCalledWith(true);
    fireEvent.click(strip);
    expect(screen.getByRole('region', { name: 'Đàm phán' })).toBeInTheDocument();
    expect(onChange).toHaveBeenCalledTimes(2);
    expect(onChange).toHaveBeenLastCalledWith(false);
  });

  it('follows a controlled collapsed', () => {
    function Controlled() {
      const [collapsed, setCollapsed] = useState(false);
      return (
        <Kanban aria-label="b">
          <KanbanColumn
            value="n"
            title="Đàm phán"
            collapsible
            collapsed={collapsed}
            onCollapsedChange={setCollapsed}
          >
            {cards(['n1'])}
          </KanbanColumn>
        </Kanban>
      );
    }
    render(<Controlled />);
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Đàm phán' }));
    fireEvent.click(screen.getByRole('button', { name: 'Đàm phán, 1 card' }));
    expect(screen.getByRole('region', { name: 'Đàm phán' })).toBeInTheDocument();
  });

  it('keeps a controlled strip when the app does not change its state', () => {
    const onChange = vi.fn();
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="n" title="N" collapsible collapsed onCollapsedChange={onChange} />
      </Kanban>,
    );
    fireEvent.click(screen.getByRole('button', { name: 'N, 0 cards' }));
    expect(onChange).toHaveBeenCalledWith(false);
    expect(screen.getByRole('button', { name: 'N, 0 cards' })).toBeInTheDocument();
  });

  it('warns for collapsed without a handler and does not change', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="n" title="N" collapsible collapsed />
      </Kanban>,
    );
    expect(warn).toHaveBeenCalledWith(said(W13));
    fireEvent.click(screen.getByRole('button', { name: 'N, 0 cards' }));
    expect(screen.getByRole('button', { name: 'N, 0 cards' })).toBeInTheDocument();
  });

  it('puts the heading level on the column and the strip', () => {
    render(<Deals headingLevel={2} />);
    expect(screen.getByRole('heading', { level: 2, name: 'Tiềm năng' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Chốt thua, 5 thẻ' }).parentElement!.tagName).toBe(
      'H2',
    );
  });

  it('warns for a heading level out of range and uses h3 (W4)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Deals headingLevel={7 as 2} />);
    expect(warn).toHaveBeenCalledWith(said(W4));
    expect(screen.getByRole('heading', { level: 3, name: 'Tiềm năng' })).toBeInTheDocument();
  });

  it.each([
    [260, '260px'],
    ['20rem', '20rem'],
    ['calc(100% / 3)', 'calc(100% / 3)'],
  ])('sets --flg-kanban-column-width from %s (Review Focus 4)', (width, expected) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<Deals columnWidth={width} />);
    expect(root().style.getPropertyValue('--flg-kanban-column-width')).toBe(expected);
    expect(warn).not.toHaveBeenCalled();
  });

  it.each([[Number.NaN], [0], [-1], [Number.POSITIVE_INFINITY], [''], ['  ']])(
    'ignores columnWidth %j and warns once (W5)',
    (width) => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<Deals columnWidth={width} />);
      expect(root().style.getPropertyValue('--flg-kanban-column-width')).toBe('');
      expect(warn.mock.calls.filter(([m]) => m === said(W5))).toHaveLength(1);
    },
  );

  it('forwards the ref to the root div and names the group', () => {
    const ref = createRef<HTMLDivElement>();
    render(
      <>
        <Kanban ref={ref} aria-label="Named" />
        <Kanban data-testid="plain" />
      </>,
    );
    expect(ref.current).toBe(screen.getByRole('group', { name: 'Named' }));
    expect(ref.current!.tagName).toBe('DIV');
    expect(screen.getByTestId('plain')).not.toHaveAttribute('role');
  });

  it('puts className and style of a column on its section and strip, of a card on its li', () => {
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="A" className="mine" style={{ marginLeft: 16 }}>
          <KanbanCard value="x" title="X" className="card-mine" style={{ marginTop: 3 }} />
        </KanbanColumn>
        <KanbanColumn
          value="b"
          title="B"
          collapsible
          defaultCollapsed
          className="mine"
          style={{ marginLeft: 16 }}
        />
      </Kanban>,
    );
    for (const name of ['A', 'B, 0 cards']) {
      const section = column(name);
      expect(section.tagName).toBe('SECTION');
      expect(section).toHaveClass('mine');
      expect(section.style.marginLeft).toBe('16px');
    }
    const li = screen.getByRole('listitem');
    expect(li).toHaveClass('flg-kanban-card', 'card-mine');
    expect(li.style.marginTop).toBe('3px');
  });

  it('warns outside a board (W6, W14) and for a stranger (W1)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const a = render(<KanbanColumn value="x" title="x" />);
    expect(a.container).toBeEmptyDOMElement();
    const b = render(<KanbanCard value="x" title="x" />);
    expect(b.container).toBeEmptyDOMElement();
    render(
      <Kanban aria-label="b">
        <div />
      </Kanban>,
    );
    expect(warn).toHaveBeenCalledWith(said(W6));
    expect(warn).toHaveBeenCalledWith(said(W14));
    expect(warn).toHaveBeenCalledWith(said(W1));
    expect(warn).toHaveBeenCalledTimes(3);
  });

  it('reads past a card the app wrapped, with one warning (Review Focus 1)', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    function DealCard() {
      return <KanbanCard value="b" title="b" />;
    }
    render(
      <Kanban aria-label="b">
        <KanbanColumn value="a" title="A">
          <KanbanCard value="a" title="a" />
          <DealCard />
          <KanbanCard value="c" title="c" />
        </KanbanColumn>
      </Kanban>,
    );
    expect(warn.mock.calls.filter(([m]) => m === said(W7))).toHaveLength(1);
    expect(
      within(screen.getByRole('list', { name: 'A' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent),
    ).toEqual(['a', 'c']);
    expect(shown(countOf('A'))).toBe('2');
  });

  it.each([
    ['no children', <Kanban key="1" aria-label="Trống" />],
    [
      'an empty array',
      <Kanban key="2" aria-label="Trống">
        {[]}
      </Kanban>,
    ],
    [
      'null',
      <Kanban key="3" aria-label="Trống">
        {null}
      </Kanban>,
    ],
  ])('draws an empty board for %s without a warning (Review Focus 5)', (_name, element) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(element);
    expect(root()).toHaveClass('flg-kanban');
    expect(root().children).toHaveLength(1);
    expect(root().firstElementChild).toHaveClass('flg-kanban-scroller');
    expect(root().firstElementChild!.children).toHaveLength(0);
    expect(warn).not.toHaveBeenCalled();
  });

  it('draws only strips when every column starts collapsed', () => {
    render(
      <Kanban aria-label="b">
        {['a', 'b', 'c'].map((v) => (
          <KanbanColumn key={v} value={v} title={v} collapsible defaultCollapsed>
            {cards([`${v}1`])}
          </KanbanColumn>
        ))}
      </Kanban>,
    );
    expect(document.querySelectorAll('.flg-kanban-strip')).toHaveLength(3);
    expect(document.querySelector('.flg-kanban-column-body')).toBeNull();
  });

  it('writes the same HTML on the server and after hydration', async () => {
    const element = (
      <Deals
        extra={
          <>
            <KanbanColumn value="big" title="Big" count={1200} />
            <KanbanColumn value="busy" title="Busy" loading />
          </>
        }
      />
    );
    const html = onServer(element);
    expect(html).toContain('1.200');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain('aria-expanded="false"');
    const host = document.createElement('div');
    host.innerHTML = html;
    const before = host.querySelectorAll('section.flg-kanban-column').length;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const hydrated = await hydrate(html, element);
    expect(error).not.toHaveBeenCalled();
    expect(hydrated.querySelectorAll('section.flg-kanban-column')).toHaveLength(before);
  });
});

const W16 = '<KanbanCard> has both href and onSelect; the href wins and onSelect is ignored.';
const W17 = '<KanbanCard> renderLink has no effect without href.';

const Board = (card: ReactElement, props: Partial<KanbanProps> = {}) => (
  <Kanban aria-label="Pipeline" {...props}>
    <KanbanColumn value="c" title="Cột">
      {card}
    </KanbanColumn>
  </Kanban>
);
const TITLE = 'Gia hạn hợp đồng 2027';
// A test above leaves a hydrated host in the body, so look inside this board's column.
const item = () => column('Cột').querySelector<HTMLElement>('li.flg-kanban-card')!;

describe('cards', () => {
  it('draws a link card as KC1, its parts in order', () => {
    render(
      Board(
        <KanbanCard
          value="d"
          title={TITLE}
          href="/deals/42"
          description="Công ty A"
          badge={<Badge variant="warning">Ưu tiên cao</Badge>}
          meta={<strong>1.200.000.000 ₫</strong>}
          end={<Avatar alt="An" fallback="A" />}
        >
          <p>x</p>
        </KanbanCard>,
      ),
    );
    const li = item();
    expect(li.hasAttribute('data-interactive')).toBe(true);
    expect([...li.children].map((c) => c.className)).toEqual([
      'flg-kanban-card-head',
      'flg-kanban-card-sub',
      'flg-kanban-card-meta',
      'flg-kanban-card-content',
    ]);
    const link = screen.getByRole('link', { name: TITLE });
    expect(link.getAttribute('href')).toBe('/deals/42');
    expect(link.className).toBe('flg-kanban-card-title');
    expect(link.id.endsWith('-title')).toBe(true);
    const meta = li.querySelector('.flg-kanban-card-meta')!;
    expect(meta.querySelector(':scope > strong')).not.toBeNull();
    expect(meta.lastElementChild!.className).toBe('flg-kanban-card-end');
  });

  it('leaves out the parts with nothing in them', () => {
    const { rerender } = render(Board(<KanbanCard value="d" title="T" />));
    expect(item().querySelector('.flg-kanban-card-sub')).toBeNull();
    expect(item().querySelector('.flg-kanban-card-meta')).toBeNull();
    rerender(Board(<KanbanCard value="d" title="T" badge="B" />));
    const sub = item().querySelector('.flg-kanban-card-sub')!;
    expect([...sub.children].map((c) => c.className)).toEqual(['flg-kanban-card-badge']);
    rerender(Board(<KanbanCard value="d" title="T" end="E" />));
    const meta = item().querySelector('.flg-kanban-card-meta')!;
    expect([...meta.children].map((c) => c.className)).toEqual(['flg-kanban-card-end']);
    for (const empty of [false, '', null]) {
      rerender(
        Board(
          <KanbanCard value="d" title="T">
            {empty}
          </KanbanCard>,
        ),
      );
      expect(item().querySelector('.flg-kanban-card-content')).toBeNull();
    }
  });

  it('makes the title a button with onSelect', () => {
    let seen: EventTarget | null = null;
    let native: unknown = null;
    const onSelect = vi.fn((e: MouseEvent<HTMLButtonElement>) => {
      seen = e.currentTarget;
      native = e.nativeEvent;
    });
    render(Board(<KanbanCard value="d" title={TITLE} onSelect={onSelect} />));
    const button = screen.getByRole('button', { name: TITLE });
    expect(button.getAttribute('type')).toBe('button');
    expect(button.className).toBe('flg-kanban-card-title');
    expect(item().hasAttribute('data-interactive')).toBe(true);
    fireEvent.click(button);
    expect(onSelect).toHaveBeenCalledTimes(1);
    expect(seen).toBe(button);
    expect(native instanceof MouseEvent).toBe(true);
  });

  it('prefers the href when a card has both, and warns (W16)', () => {
    const onSelect = vi.fn();
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(Board(<KanbanCard value="d" title={TITLE} href="/x" onSelect={onSelect} />));
    expect(warn).toHaveBeenCalledWith(said(W16));
    const link = screen.getByRole('link', { name: TITLE });
    fireEvent.click(link);
    expect(onSelect).not.toHaveBeenCalled();
    expect(screen.queryByRole('button', { name: TITLE })).toBeNull();
    warn.mockRestore();
  });

  it('draws a card with neither as plain text, which the keyboard skips on a read-only board', () => {
    render(Board(<KanbanCard value="d" title={TITLE} description="D" end="E" />));
    const li = item();
    const title = li.querySelector('.flg-kanban-card-title')!;
    expect(title.tagName).toBe('SPAN');
    expect(title.id.endsWith('-title')).toBe(true);
    expect(li.hasAttribute('tabindex')).toBe(false);
    expect(li.hasAttribute('data-interactive')).toBe(false);
    expect(li.querySelector('[tabindex]')).toBeNull();
  });

  it("hands renderLink the props of the link, the card's own before the board's", () => {
    const boardLink = vi.fn((p: KanbanCardLinkProps) => (
      <a {...p} data-board="">
        {p.children}
      </a>
    ));
    const cardLink = vi.fn((p: KanbanCardLinkProps) => (
      <a {...p} data-card="">
        {p.children}
      </a>
    ));
    const { rerender } = render(
      Board(<KanbanCard value="d" title={TITLE} href="/deals/42" />, { renderLink: boardLink }),
    );
    expect(boardLink).toHaveBeenCalledWith({
      href: '/deals/42',
      className: 'flg-kanban-card-title',
      id: expect.stringMatching(/-title$/),
      children: TITLE,
    });
    expect(item().querySelector('[data-board]')).not.toBeNull();
    boardLink.mockClear();
    rerender(
      Board(<KanbanCard value="d" title={TITLE} href="/deals/42" renderLink={cardLink} />, {
        renderLink: boardLink,
      }),
    );
    expect(cardLink).toHaveBeenCalled();
    expect(boardLink).not.toHaveBeenCalled();
    expect(item().querySelector('[data-card]')).not.toBeNull();
  });

  it('warns for a renderLink without href (W17) and draws a span', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const renderLink = vi.fn((p: KanbanCardLinkProps) => <a {...p}>{p.children}</a>);
    render(Board(<KanbanCard value="d" title={TITLE} renderLink={renderLink} />));
    expect(warn).toHaveBeenCalledWith(said(W17));
    expect(renderLink).not.toHaveBeenCalled();
    expect(item().querySelector('span.flg-kanban-card-title')).not.toBeNull();
    warn.mockRestore();
  });

  it('marks the current card on its focus point, else on the item', () => {
    const { rerender } = render(Board(<KanbanCard value="d" title={TITLE} href="/x" current />));
    expect(screen.getByRole('link', { name: TITLE }).getAttribute('aria-current')).toBe('true');
    expect(item().hasAttribute('data-current')).toBe(true);
    expect(item().hasAttribute('aria-current')).toBe(false);
    rerender(Board(<KanbanCard value="d" title={TITLE} current />));
    expect(item().getAttribute('aria-current')).toBe('true');
    expect(item().hasAttribute('data-current')).toBe(true);
  });

  it('locks a card with a hidden word that describes its focus point', () => {
    const { rerender } = render(Board(<KanbanCard value="d" title={TITLE} href="/x" locked />));
    const head = item().querySelector('.flg-kanban-card-head')!;
    const lock = head.querySelector(':scope > .flg-kanban-card-lock')!;
    expect(head.firstElementChild!.className).toBe('flg-kanban-card-title');
    expect(head.lastElementChild).toBe(lock);
    expect(lock.querySelector('svg')!.getAttribute('aria-hidden')).toBe('true');
    const word = lock.querySelector('.flg-visually-hidden')!;
    expect(word.textContent).toBe('Locked');
    expect(screen.getByRole('link', { name: TITLE }).getAttribute('aria-describedby')).toBe(
      word.id,
    );
    expect(item().hasAttribute('data-locked')).toBe(true);
    rerender(
      Board(<KanbanCard value="d" title={TITLE} href="/x" locked />, {
        labels: { locked: 'Đã khoá' },
      }),
    );
    expect(item().querySelector('.flg-visually-hidden')!.textContent).toBe('Đã khoá');
    rerender(Board(<KanbanCard value="d" title={TITLE} locked />));
    expect(item().querySelector('[aria-describedby]')).toBeNull();
  });

  it('renders a card again only when its own props change (§3.12)', () => {
    const spy = vi.fn((p: KanbanCardLinkProps) => <a {...p}>{p.children}</a>);
    let flip = () => {};
    let bump = () => {};
    let swap = () => {};
    let renew = () => {};
    function App() {
      const [open, setOpen] = useState(true);
      const [tick, setTick] = useState(0);
      const [link, setLink] = useState<KanbanProps['renderLink']>(undefined);
      const [version, setVersion] = useState(0);
      flip = () => setOpen((o) => !o);
      bump = () => setTick((t) => t + 1);
      swap = () => setLink(() => (p: KanbanCardLinkProps) => <a {...p}>{p.children}</a>);
      renew = () => setVersion((v) => v + 1);
      const card = useMemo(
        () => <KanbanCard value="d" title={TITLE} href="/x" renderLink={spy} />,
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [version],
      );
      return (
        <Kanban aria-label="B" renderLink={link} data-tick={tick}>
          <KanbanColumn value="a" title="A">
            {card}
          </KanbanColumn>
          <KanbanColumn
            value="b"
            title="B"
            collapsible
            collapsed={!open}
            onCollapsedChange={() => {}}
          >
            <KanbanCard value="e" title="E" />
          </KanbanColumn>
        </Kanban>
      );
    }
    render(<App />);
    const first = spy.mock.calls.length;
    expect(first).toBeGreaterThan(0);
    act(() => flip());
    expect(spy).toHaveBeenCalledTimes(first);
    act(() => bump());
    expect(spy).toHaveBeenCalledTimes(first);
    act(() => renew());
    expect(spy).toHaveBeenCalledTimes(first + 1);
    act(() => swap());
    expect(spy).toHaveBeenCalledTimes(first + 2);
  });
});
