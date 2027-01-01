import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { createRef, useMemo, useState } from 'react';
import type { MouseEvent, ReactElement, ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { Avatar } from '../avatar/Avatar';
import { Badge } from '../badge/Badge';
import { Kanban, KanbanCard, KanbanColumn } from './Kanban';
import type { KanbanCardLinkProps, KanbanOrder, KanbanProps } from './Kanban';
import { pointOf } from './kanban-dom';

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
const W2 =
  '<Kanban> has two columns with the same value; the later one is drawn, but no card moves to it or out of it. Give each column a value of its own.';
const W3 =
  '<Kanban> has two cards with the same value; the later one is drawn, but it never moves. Give each card a value of its own.';
const W4 = '<Kanban> headingLevel is 2, 3, 4, 5 or 6; 3 is used.';
const W5 = '<Kanban> columnWidth is a number of pixels above 0 or a CSS length; 300px is used.';
const W6 =
  '<KanbanColumn> rendered outside <Kanban>. Write the columns as children of the Kanban: a component of your own that renders a KanbanColumn is not read.';
const W7 =
  '<KanbanColumn> has a child that is not a <KanbanCard>; it is left out. Map your data to KanbanCard elements: a component of your own that renders one is not read.';
const W8 =
  '<KanbanColumn> title is not text; pass textValue. Until then the column is named by its value.';
const W9 =
  "<KanbanColumn> tone is 'neutral', 'accent', 'success', 'warning' or 'danger'; 'neutral' is used.";
const W10 =
  '<KanbanColumn> count is not a whole number of 0 or more; the number of cards given is shown.';
const W11 = '<KanbanColumn> limit is not a whole number of 0 or more; the column has no limit.';
const W12 =
  '<KanbanColumn> collapsed or defaultCollapsed is set without collapsible; the column is collapsed all the same, but once open it has no button to collapse it.';
const W13 =
  '<KanbanColumn> collapsed is set without onCollapsedChange, so the column stays as it is. Use defaultCollapsed for a column the user opens and closes.';
const W18 =
  '<Kanban> canMove or order is set without onCardMove; it has no effect, and the board stays read-only.';
const W20 = "<Kanban> order is 'manual' or 'sorted'; 'manual' is used.";
const W15 =
  '<KanbanCard> title is not text; pass textValue. Until then the card is named by its value.';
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
/** Hydrates `html` in a host of its own in the body; the test unmounts it and takes it away. */
const hydrate = async (html: string, element: ReactElement) => {
  const host = document.createElement('div');
  host.innerHTML = html;
  document.body.append(host);
  let root!: Root;
  await act(async () => {
    root = hydrateRoot(host, element);
  });
  return { host, root };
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

  it.each<[string, string, () => ReactElement]>([
    [
      'W2',
      W2,
      () => (
        <Kanban aria-label="b">
          <KanbanColumn value="a" title="A" />
          <KanbanColumn value="a" title="A again" />
        </Kanban>
      ),
    ],
    [
      'W3',
      W3,
      () => (
        <Kanban aria-label="b">
          <KanbanColumn value="a" title="A">
            <KanbanCard value={7} title="x" />
            <KanbanCard value={7} title="y" />
          </KanbanColumn>
        </Kanban>
      ),
    ],
    [
      'W8',
      W8,
      () => (
        <Kanban aria-label="b">
          <KanbanColumn value="a" title={<b>X</b>} />
        </Kanban>
      ),
    ],
    [
      'W9',
      W9,
      () => (
        <Kanban aria-label="b">
          {/* @ts-expect-error a tone that is none of the five */}
          <KanbanColumn value="a" title="A" tone="info" />
        </Kanban>
      ),
    ],
    [
      'W10',
      W10,
      () => (
        <Kanban aria-label="b">
          <KanbanColumn value="a" title="A" count={1.5} />
        </Kanban>
      ),
    ],
    [
      'W11',
      W11,
      () => (
        <Kanban aria-label="b">
          <KanbanColumn value="a" title="A" limit={-1} />
        </Kanban>
      ),
    ],
    [
      'W12',
      W12,
      () => (
        <Kanban aria-label="b">
          <KanbanColumn value="a" title="A" defaultCollapsed />
        </Kanban>
      ),
    ],
    [
      'W15',
      W15,
      () => (
        <Kanban aria-label="b">
          <KanbanColumn value="a" title="A">
            <KanbanCard value="a1" title={<b>X</b>} />
          </KanbanColumn>
        </Kanban>
      ),
    ],
  ])('warns %s once through <Kanban>', (_name, message, board) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { rerender } = render(board());
    rerender(board());
    expect(warn.mock.calls.filter(([m]) => m === said(message))).toHaveLength(1);
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('reads a count in Vietnamese with the Vietnamese labels', () => {
    render(
      <Kanban aria-label="b" locale="vi-VN" labels={VI}>
        <KanbanColumn value="n" title="Đàm phán" count={1200} limit={1000} />
      </Kanban>,
    );
    const count = countOf('Đàm phán');
    expect(shown(count)).toBe('1.200 / 1.000');
    expect(hidden(count)).toBe('1.200 thẻ, vượt giới hạn 1.000');
  });

  it('calls onCollapsedChange with true, then false, on a controlled column', () => {
    const onChange = vi.fn();
    function Controlled() {
      const [collapsed, setCollapsed] = useState(false);
      return (
        <Kanban aria-label="b">
          <KanbanColumn
            value="n"
            title="Đàm phán"
            collapsible
            collapsed={collapsed}
            onCollapsedChange={(c) => {
              onChange(c);
              setCollapsed(c);
            }}
          >
            {cards(['n1'])}
          </KanbanColumn>
        </Kanban>
      );
    }
    render(<Controlled />);
    fireEvent.click(screen.getByRole('button', { name: 'Collapse Đàm phán' }));
    fireEvent.click(screen.getByRole('button', { name: 'Đàm phán, 1 card' }));
    expect(onChange.mock.calls).toEqual([[true], [false]]);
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

  it.each([['300'], [' 300 '], ['0'], ['12.5'], ['1e3']])(
    'ignores a columnWidth that is a bare number in a string, %j, and warns once (W5)',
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
    const { host: hydrated, root: hydratedRoot } = await hydrate(html, element);
    onTestFinished(() => {
      act(() => hydratedRoot.unmount());
      hydrated.remove();
    });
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

  it('keeps the hidden word of a plain locked card', () => {
    render(Board(<KanbanCard value="d" title={TITLE} locked />));
    expect(item().querySelector('.flg-visually-hidden')!.textContent).toBe('Locked');
    expect(item().hasAttribute('tabindex')).toBe(false);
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

type Kind = 'link' | 'plain';
/** Cards named `${prefix}${i}`: a link where the kind says so, plain text otherwise. */
const deck = (prefix: string, kinds: Kind[]) =>
  kinds.map((kind, i) => (
    <KanbanCard
      key={i}
      value={`${prefix}${i}`}
      title={`${prefix}${i}`}
      href={kind === 'link' ? `#${prefix}${i}` : undefined}
    />
  ));
const links = (ids: string[]) =>
  ids.map((id) => <KanbanCard key={id} value={id} title={id} href={`#${id}`} />);

/**
 * jsdom lays nothing out. The k-th card of each column spans 100k to 100k + 80px from the top; the
 * button of a strip spans 0 to 400px.
 */
function mockRects() {
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    let top = 0;
    let height = 0;
    if (this.matches('li.flg-kanban-card')) {
      top = 100 * Array.from(this.parentElement!.children).indexOf(this);
      height = 80;
    } else if (this.matches('button.flg-kanban-strip-button')) {
      height = 400;
    }
    return {
      top,
      bottom: top + height,
      height,
      left: 0,
      right: 0,
      width: 0,
      x: 0,
      y: top,
    } as DOMRect;
  });
}

/** Presses a key where the focus is; false when the board cancelled it. */
const press = (key: string, init: Record<string, unknown> = {}) =>
  fireEvent.keyDown(document.activeElement!, { key, ...init });
const focusOn = (el: HTMLElement) => act(() => el.focus());

describe('arrow keys', () => {
  it('moves among the links of a column, and holds at its ends', () => {
    const { container } = render(
      <Kanban aria-label="Keys">
        <KanbanColumn value="a" title="A">
          {links(['a1', 'a2', 'a3'])}
        </KanbanColumn>
      </Kanban>,
    );
    const link = (name: string) => within(container).getByRole('link', { name });
    focusOn(link('a2'));
    expect(press('ArrowDown')).toBe(false);
    expect(document.activeElement).toBe(link('a3'));
    // At the end the key does nothing, and is still cancelled so the column does not scroll.
    expect(press('ArrowDown')).toBe(false);
    expect(document.activeElement).toBe(link('a3'));
    expect(press('Home')).toBe(false);
    expect(document.activeElement).toBe(link('a1'));
    expect(press('ArrowUp')).toBe(false);
    expect(document.activeElement).toBe(link('a1'));
    expect(press('End')).toBe(false);
    expect(document.activeElement).toBe(link('a3'));
    expect(press('ArrowUp')).toBe(false);
    expect(document.activeElement).toBe(link('a2'));
  });

  it('skips the plain cards of a read-only board', () => {
    const { container } = render(
      <Kanban aria-label="Keys">
        <KanbanColumn value="a" title="A">
          {deck('a', ['link', 'plain', 'link'])}
        </KanbanColumn>
      </Kanban>,
    );
    focusOn(within(container).getByRole('link', { name: 'a0' }));
    press('ArrowDown');
    expect(document.activeElement).toBe(within(container).getByRole('link', { name: 'a2' }));
    press('ArrowUp');
    expect(document.activeElement).toBe(within(container).getByRole('link', { name: 'a0' }));
  });

  it('crosses to the nearest card, past empty, loading and plain columns, and stops at a strip', () => {
    mockRects();
    const { container } = render(
      <Kanban aria-label="Keys">
        <KanbanColumn value="a" title="A">
          {deck('a', ['link', 'link', 'link'])}
        </KanbanColumn>
        <KanbanColumn value="empty" title="Empty" />
        <KanbanColumn value="loading" title="Loading" loading>
          {deck('l', ['link', 'link'])}
        </KanbanColumn>
        <KanbanColumn value="plain" title="Plain">
          {deck('p', ['plain', 'plain'])}
        </KanbanColumn>
        <KanbanColumn value="b" title="B">
          {deck('b', ['link', 'link', 'plain', 'link'])}
        </KanbanColumn>
        <KanbanColumn value="strip" title="Strip" collapsible defaultCollapsed>
          {deck('s', ['link'])}
        </KanbanColumn>
        <KanbanColumn value="c" title="C">
          {deck('c', ['link', 'link', 'link', 'link'])}
        </KanbanColumn>
      </Kanban>,
    );
    const link = (name: string) => within(container).getByRole('link', { name });
    // a2's middle is at 240px: b2 (240px) is plain, so b1 (140px) and b3 (340px) are as near, and
    // the upper one wins.
    focusOn(link('a2'));
    expect(press('ArrowRight')).toBe(false);
    expect(document.activeElement).toBe(link('b1'));
    expect(press('ArrowLeft')).toBe(false);
    expect(document.activeElement).toBe(link('a1'));
    press('ArrowRight');
    expect(press('ArrowRight')).toBe(false);
    const strip = within(container).getByRole('button', { name: 'Strip, 1 card' });
    expect(document.activeElement).toBe(strip);
    // The strip's middle is at 200px: c2 (240px) is nearer than c1 (140px).
    expect(press('ArrowRight')).toBe(false);
    expect(document.activeElement).toBe(link('c2'));
    expect(press('ArrowRight')).toBe(false);
    expect(document.activeElement).toBe(link('c2'));
    press('ArrowLeft');
    expect(document.activeElement).toBe(strip);
    // A strip takes no other key.
    expect(press('Home')).toBe(true);
    expect(document.activeElement).toBe(strip);
  });

  it('goes from strip to strip when every column is collapsed (Review Focus 5)', () => {
    mockRects();
    const { container } = render(
      <Kanban aria-label="Keys">
        {['a', 'b', 'c'].map((v) => (
          <KanbanColumn key={v} value={v} title={v.toUpperCase()} collapsible defaultCollapsed>
            {deck(v, ['link'])}
          </KanbanColumn>
        ))}
      </Kanban>,
    );
    const strip = (name: string) => within(container).getByRole('button', { name });
    focusOn(strip('A, 1 card'));
    expect(press('ArrowRight')).toBe(false);
    expect(document.activeElement).toBe(strip('B, 1 card'));
    expect(press('ArrowDown')).toBe(true);
    expect(press('ArrowUp')).toBe(true);
    expect(document.activeElement).toBe(strip('B, 1 card'));
    press('ArrowRight');
    expect(press('ArrowRight')).toBe(false);
    expect(document.activeElement).toBe(strip('C, 1 card'));
    press('ArrowLeft');
    press('ArrowLeft');
    expect(press('ArrowLeft')).toBe(false);
    expect(document.activeElement).toBe(strip('A, 1 card'));
  });

  it('leaves keys with a modifier, from elsewhere, default-prevented or composing alone', () => {
    const onKeyDown = vi.fn();
    const { container, rerender } = render(
      <Kanban aria-label="Keys" onKeyDown={onKeyDown}>
        <KanbanColumn value="a" title="A" collapsible>
          {links(['a1', 'a2'])}
        </KanbanColumn>
      </Kanban>,
    );
    const a1 = within(container).getByRole('link', { name: 'a1' });
    focusOn(a1);
    for (const modifier of ['shiftKey', 'ctrlKey', 'altKey', 'metaKey']) {
      expect(press('ArrowDown', { [modifier]: true })).toBe(true);
      expect(document.activeElement).toBe(a1);
    }
    expect(press('ArrowDown', { isComposing: true })).toBe(true);
    expect(document.activeElement).toBe(a1);
    expect(press('Enter')).toBe(true);
    expect(onKeyDown).toHaveBeenCalledTimes(6);
    // The app's own handler runs first, and a key it cancelled is its own.
    rerender(
      <Kanban aria-label="Keys" onKeyDown={(event) => event.preventDefault()}>
        <KanbanColumn value="a" title="A" collapsible>
          {links(['a1', 'a2'])}
        </KanbanColumn>
      </Kanban>,
    );
    press('ArrowDown');
    expect(document.activeElement).toBe(a1);
    focusOn(within(container).getByRole('button', { name: 'Collapse A' }));
    rerender(
      <Kanban aria-label="Keys">
        <KanbanColumn value="a" title="A" collapsible>
          {links(['a1', 'a2'])}
        </KanbanColumn>
      </Kanban>,
    );
    expect(press('ArrowDown')).toBe(true);
    expect(press('ArrowRight')).toBe(true);
    expect(document.activeElement).toBe(
      within(container).getByRole('button', { name: 'Collapse A' }),
    );
  });

  it('leaves the keys of a board inside a card to that board', () => {
    const { container } = render(
      <Kanban aria-label="Outer">
        <KanbanColumn value="a" title="A">
          <KanbanCard value="x" title="x" href="#x">
            <Kanban aria-label="Inner">
              <KanbanColumn value="i" title="I">
                {links(['i1', 'i2'])}
              </KanbanColumn>
            </Kanban>
          </KanbanCard>
          <KanbanCard value="y" title="y" href="#y" />
        </KanbanColumn>
      </Kanban>,
    );
    focusOn(within(container).getByRole('link', { name: 'i1' }));
    press('ArrowDown');
    expect(document.activeElement).toBe(within(container).getByRole('link', { name: 'i2' }));
    expect(press('ArrowDown')).toBe(false);
    expect(document.activeElement).toBe(within(container).getByRole('link', { name: 'i2' }));
    // The inner board cancels its keys, so the outer one never reads them: it must not take the
    // inner card for a place of its own either.
    const outer = within(container).getByRole('group', { name: 'Outer' });
    expect(pointOf(outer, within(container).getByRole('link', { name: 'i2' }))).toBeNull();
    expect(pointOf(outer, within(container).getByRole('link', { name: 'y' }))).toEqual({
      column: 0,
      card: 1,
    });
  });
});

describe('focus', () => {
  it('moves the focus from the collapse button to the strip, and back', () => {
    const { container } = render(
      <Kanban aria-label="Toggle">
        <KanbanColumn value="n" title="Đàm phán" collapsible>
          {links(['n1'])}
        </KanbanColumn>
      </Kanban>,
    );
    const collapse = () => within(container).getByRole('button', { name: 'Collapse Đàm phán' });
    const strip = () => within(container).getByRole('button', { name: 'Đàm phán, 1 card' });
    focusOn(collapse());
    fireEvent.click(collapse());
    expect(document.activeElement).toBe(strip());
    fireEvent.click(strip());
    expect(document.activeElement).toBe(collapse());
    // A press while the focus is elsewhere leaves it there.
    act(() => collapse().blur());
    fireEvent.click(collapse());
    expect(strip()).toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(strip());
    expect(document.activeElement).toBe(document.body);
  });

  it('keeps the focus where it was when a controlled column is not collapsed', async () => {
    const onCollapsedChange = vi.fn();
    const board = (collapsed: boolean) => (
      <Kanban aria-label="Held">
        <KanbanColumn
          value="n"
          title="Đàm phán"
          collapsible
          collapsed={collapsed}
          onCollapsedChange={onCollapsedChange}
        >
          {links(['n1'])}
        </KanbanColumn>
      </Kanban>
    );
    const { container, rerender } = render(board(false));
    const collapse = within(container).getByRole('button', { name: 'Collapse Đàm phán' });
    focusOn(collapse);
    fireEvent.click(collapse);
    expect(onCollapsedChange).toHaveBeenCalledWith(true);
    expect(document.activeElement).toBe(collapse);
    // The request was for the commit of the press (Claude chốt 10): once the focus has gone to the
    // page, the app collapsing the column at a later commit does not act on it, or the focus would
    // be pulled back to the strip.
    await act(async () => collapse.blur());
    rerender(board(true));
    expect(within(container).getByRole('button', { name: 'Đàm phán, 1 card' })).not.toBe(
      document.activeElement,
    );
    expect(document.activeElement).toBe(document.body);
  });

  it('follows a card that the app moves, and a column the app collapses', () => {
    const board = (contact: string[], negotiation: string[], collapsed = false) => (
      <Kanban aria-label="Moving">
        <KanbanColumn
          value="contact"
          title="Tiếp cận"
          collapsible
          collapsed={collapsed}
          onCollapsedChange={() => {}}
        >
          {links(contact)}
        </KanbanColumn>
        <KanbanColumn value="negotiation" title="Đàm phán">
          {links(negotiation)}
        </KanbanColumn>
      </Kanban>
    );
    const { container, rerender } = render(board(['c1'], ['n1', 'n2', 'n3']));
    const n2 = within(container).getByRole('link', { name: 'n2' });
    focusOn(n2);
    rerender(board(['c1', 'n2'], ['n1', 'n3']));
    const moved = within(container).getByRole('link', { name: 'n2' });
    expect(moved).not.toBe(n2);
    expect(moved.closest('section')).toBe(
      within(container).getByRole('region', { name: 'Tiếp cận' }),
    );
    expect(document.activeElement).toBe(moved);
    rerender(board(['c1', 'n2'], ['n1', 'n3'], true));
    expect(document.activeElement).toBe(
      within(container).getByRole('button', { name: 'Tiếp cận, 2 cards' }),
    );
  });

  it('gives the focus to the card now at its place when the focused card goes', () => {
    const board = (cards: ReactNode) => (
      <Kanban aria-label="Gone">
        <KanbanColumn value="n" title="Đàm phán">
          {cards}
        </KanbanColumn>
        <KanbanColumn value="m" title="Other">
          {links(['m1'])}
        </KanbanColumn>
      </Kanban>
    );
    const { container, rerender } = render(board(links(['n1', 'n2', 'n3', 'n4'])));
    const link = (name: string) => within(container).getByRole('link', { name });
    focusOn(link('n2'));
    rerender(board(links(['n1', 'n3', 'n4'])));
    expect(document.activeElement).toBe(link('n3'));
    // The last card goes: the place is kept in the column.
    focusOn(link('n4'));
    rerender(board(links(['n1', 'n3'])));
    expect(document.activeElement).toBe(link('n3'));
    // A card that moved up keeps its new place: k4 is the third card once k1 goes.
    rerender(board(links(['k1', 'k2', 'k3', 'k4', 'k5', 'k6'])));
    focusOn(link('k4'));
    rerender(board(links(['k2', 'k3', 'k4', 'k5', 'k6'])));
    expect(document.activeElement).toBe(link('k4'));
    rerender(board(links(['k2', 'k3', 'k5', 'k6'])));
    expect(document.activeElement).toBe(link('k5'));
    // The card at that place is plain: the nearest that takes the focus, the one below first.
    rerender(board(deck('x', ['link', 'link', 'plain', 'link'])));
    focusOn(link('x1'));
    rerender(board(deck('x', ['link', 'link', 'plain', 'link']).filter((_, i) => i !== 1)));
    expect(document.activeElement).toBe(link('x3'));
    rerender(board(deck('y', ['link', 'link', 'plain', 'plain', 'link'])));
    focusOn(link('y1'));
    rerender(
      board(deck('y', ['link', 'link', 'plain', 'plain', 'link']).filter((_, i) => i !== 1)),
    );
    expect(document.activeElement).toBe(link('y0'));
  });

  it('gives the focus to the collapse button, else to the column, when no card is left', () => {
    const board = (a: string[], b: string[] | null) => (
      <Kanban aria-label="Last">
        <KanbanColumn value="a" title="A" collapsible>
          {links(a)}
        </KanbanColumn>
        {b ? (
          <KanbanColumn value="b" title="B">
            {links(b)}
          </KanbanColumn>
        ) : null}
      </Kanban>
    );
    const { container, rerender } = render(board(['a1'], ['b1']));
    focusOn(within(container).getByRole('link', { name: 'a1' }));
    rerender(board([], ['b1']));
    const collapse = within(container).getByRole('button', { name: 'Collapse A' });
    expect(document.activeElement).toBe(collapse);
    focusOn(within(container).getByRole('link', { name: 'b1' }));
    rerender(board([], []));
    const section = within(container).getByRole('region', { name: 'B' });
    expect(document.activeElement).toBe(section);
    expect(section).toHaveAttribute('tabindex', '-1');
    focusOn(collapse);
    expect(section).not.toHaveAttribute('tabindex');
    // A column that went with its card leaves the focus where the page put it.
    rerender(board([], ['b1']));
    focusOn(within(container).getByRole('link', { name: 'b1' }));
    rerender(board([], null));
    expect(document.activeElement).toBe(document.body);
  });

  it('counts a loading column as one with no card (R13)', () => {
    const board = (loading: boolean, collapsible: boolean) => (
      <Kanban aria-label="Loading">
        <KanbanColumn value="a" title="A" loading={loading} collapsible={collapsible}>
          {links(['a1', 'a2'])}
        </KanbanColumn>
      </Kanban>
    );
    const { container, rerender } = render(board(false, true));
    focusOn(within(container).getByRole('link', { name: 'a1' }));
    rerender(board(true, true));
    expect(document.activeElement).toBe(
      within(container).getByRole('button', { name: 'Collapse A' }),
    );
    rerender(board(false, false));
    focusOn(within(container).getByRole('link', { name: 'a2' }));
    rerender(board(true, false));
    expect(document.activeElement).toBe(within(container).getByRole('region', { name: 'A' }));
  });

  it('scrolls what it gives the focus to into view itself, the whole card when it is one', () => {
    // The browser may scroll for a focus some milliseconds after it, when cards are on their way
    // already (WebKit). jsdom has no scrollIntoView: it is noted here.
    const calls: [string, Element, unknown][] = [];
    Element.prototype.scrollIntoView = function (this: Element, options?: unknown) {
      calls.push(['scroll', this, options]);
    };
    const focus = vi.spyOn(HTMLElement.prototype, 'focus');
    onTestFinished(() => {
      focus.mockRestore();
      delete (Element.prototype as Partial<Element>).scrollIntoView;
    });
    /** Changes the board, which focuses `target` and shows `around`, its card, and then that. */
    const expectShown = (
      change: () => void,
      target: () => HTMLElement,
      around?: () => HTMLElement,
    ) => {
      calls.length = 0;
      focus.mockClear();
      change();
      expect(document.activeElement).toBe(target());
      expect(focus.mock.calls).toEqual([[{ preventScroll: true }]]);
      // The title after its card, of which only one end may be in sight by then.
      const shown = around ? [around(), target()] : [target()];
      expect(calls).toEqual(
        shown.map((one) => [
          'scroll',
          one,
          { block: 'nearest', inline: 'nearest', behavior: 'instant' },
        ]),
      );
    };
    const inner = (
      <Kanban aria-label="Inner">
        <KanbanColumn value="i" title="I" collapsible>
          {links(['i1'])}
        </KanbanColumn>
      </Kanban>
    );
    const board = (a: string[], b: string[], isCollapsed = false) => (
      <Kanban aria-label="Shown">
        <KanbanColumn
          value="a"
          title="A"
          collapsible
          collapsed={isCollapsed}
          onCollapsedChange={() => {}}
        >
          {links(a)}
        </KanbanColumn>
        <KanbanColumn value="b" title="B">
          {links(b)}
        </KanbanColumn>
        <KanbanColumn value="c" title="C">
          <KanbanCard value="around" title="around" href="#around">
            {inner}
          </KanbanCard>
        </KanbanColumn>
      </Kanban>
    );
    const { container, rerender } = render(board(['a1', 'a2'], ['b1']));
    const on = within(container);
    const link = (name: string) => on.getByRole('link', { name });
    const cardOf = (name: string) => link(name).closest<HTMLElement>('li')!;
    focusOn(link('a1'));
    expectShown(
      () => rerender(board(['a2'], ['b1'])),
      () => link('a2'),
      () => cardOf('a2'),
    );
    expectShown(
      () => rerender(board([], ['b1', 'a2'])),
      () => link('a2'),
      () => cardOf('a2'),
    );
    expectShown(
      () => rerender(board([], ['b1'])),
      () => link('b1'),
      () => cardOf('b1'),
    );
    expectShown(
      () => rerender(board([], [])),
      () => on.getByRole('region', { name: 'B' }),
    );
    focusOn(on.getByRole('button', { name: 'Collapse A' }));
    expectShown(
      () => rerender(board([], [], true)),
      () => on.getByRole('button', { name: 'A, 0 cards' }),
    );
    expectShown(
      () => rerender(board([], [], false)),
      () => on.getByRole('button', { name: 'Collapse A' }),
    );
    // The button of a board inside a card: the button, not the card around that board.
    focusOn(on.getByRole('button', { name: 'Collapse I' }));
    expectShown(
      () => fireEvent.click(on.getByRole('button', { name: 'Collapse I' })),
      () => on.getByRole('button', { name: 'I, 1 card' }),
    );
  });

  it('leaves the focus on the page when it had left the board before the card went', async () => {
    const board = (ids: string[]) => (
      <Kanban aria-label="Away">
        <KanbanColumn value="a" title="A">
          {links(ids)}
        </KanbanColumn>
      </Kanban>
    );
    const { container, rerender } = render(board(['a1', 'a2']));
    const a1 = within(container).getByRole('link', { name: 'a1' });
    focusOn(a1);
    // A press on the page outside any control: the focus goes to the body, the link stays.
    await act(async () => {
      a1.blur();
    });
    rerender(board(['a2']));
    expect(document.activeElement).toBe(document.body);
  });

  it('writes no edge or focus attribute in the server HTML', () => {
    const html = onServer(<Deals />);
    expect(html).not.toMatch(/data-overflow|data-at-|tabindex="0"/);
    const host = document.createElement('div');
    host.innerHTML = html;
    expect([...host.querySelectorAll('[role="group"]')]).toEqual([
      host.querySelector('.flg-kanban'),
    ]);
    expect(host.querySelector('[tabindex]')).toBeNull();
  });
});

describe('focus inside a card', () => {
  type Columns = Record<string, Kind[]>;
  /**
   * A board whose cards each hold two buttons of the app's: one that removes the card and one that
   * moves it to the next column. `kinds` gives each column its cards: a link or a plain card.
   */
  function Board({ start, collapsible = false }: { start: Columns; collapsible?: boolean }) {
    const [columns, setColumns] = useState(() =>
      Object.entries(start).map(([key, kinds]) => ({
        key,
        cards: kinds.map((kind, i) => ({ id: `${key}${i}`, kind })),
      })),
    );
    const remove = (id: string) =>
      setColumns((all) => all.map((c) => ({ ...c, cards: c.cards.filter((x) => x.id !== id) })));
    const move = (id: string) =>
      setColumns((all) => {
        const from = all.findIndex((c) => c.cards.some((x) => x.id === id));
        const moved = all[from]!.cards.find((x) => x.id === id)!;
        return all.map((c, i) => ({
          ...c,
          cards:
            i === from
              ? c.cards.filter((x) => x.id !== id)
              : i === from + 1
                ? [moved, ...c.cards]
                : c.cards,
        }));
      });
    return (
      <Kanban aria-label="Inside">
        {columns.map((c) => (
          <KanbanColumn key={c.key} value={c.key} title={c.key} collapsible={collapsible}>
            {c.cards.map(({ id, kind }) => (
              <KanbanCard
                key={id}
                value={id}
                title={id}
                href={kind === 'link' ? `#${id}` : undefined}
                meta={
                  <button type="button" onClick={() => move(id)}>
                    Move {id}
                  </button>
                }
                end={
                  <button type="button" onClick={() => remove(id)}>
                    Remove {id}
                  </button>
                }
              />
            ))}
          </KanbanColumn>
        ))}
      </Kanban>
    );
  }
  /** Presses a button of the app's in a card as a keyboard user does: the focus is on it. */
  const pressIn = (container: HTMLElement, name: string) => {
    const button = within(container).getByRole('button', { name });
    focusOn(button);
    fireEvent.click(button);
  };

  it('gives the focus to the card now at its place when a button in the card removes it', () => {
    const { container } = render(<Board start={{ a: ['link', 'link', 'link'] }} />);
    pressIn(container, 'Remove a1');
    expect(document.activeElement).toBe(within(container).getByRole('link', { name: 'a2' }));
    // The last card: the place is kept in the column.
    pressIn(container, 'Remove a2');
    expect(document.activeElement).toBe(within(container).getByRole('link', { name: 'a0' }));
  });

  it('follows a card that a button in it moves to another column', () => {
    const { container } = render(<Board start={{ a: ['link', 'link'], b: ['link'] }} />);
    const before = within(container).getByRole('link', { name: 'a1' });
    pressIn(container, 'Move a1');
    const moved = within(container).getByRole('link', { name: 'a1' });
    expect(moved).not.toBe(before);
    expect(moved.closest('section')).toBe(within(container).getByRole('region', { name: 'b' }));
    expect(document.activeElement).toBe(moved);
  });

  it('gives the focus to the nearest card when a button in a plain card removes it', () => {
    const { container } = render(<Board start={{ a: ['link', 'plain', 'plain', 'link'] }} />);
    pressIn(container, 'Remove a1');
    // a2, now at its place, is plain: the nearest that takes the focus, the one below first.
    expect(document.activeElement).toBe(within(container).getByRole('link', { name: 'a3' }));
  });

  it('gives the focus to the collapse button, else to the column, after the last card', () => {
    const first = render(<Board start={{ a: ['plain'] }} collapsible />);
    pressIn(first.container, 'Remove a0');
    expect(document.activeElement).toBe(
      within(first.container).getByRole('button', { name: 'Collapse a' }),
    );
    first.unmount();
    const { container } = render(<Board start={{ a: ['plain'] }} />);
    pressIn(container, 'Remove a0');
    const section = within(container).getByRole('region', { name: 'a' });
    expect(document.activeElement).toBe(section);
    expect(section).toHaveAttribute('tabindex', '-1');
  });

  it('holds its own card around a board drawn inside it, not the cards of that board', () => {
    const outer = (ids: string[]) => (
      <Kanban aria-label="Outer">
        <KanbanColumn value="a" title="A">
          {ids.map((id) => (
            <KanbanCard key={id} value={id} title={id} href={`#${id}`}>
              <Kanban aria-label={`Inner ${id}`}>
                <KanbanColumn value="i" title={`I ${id}`}>
                  {links([`${id}-i1`, `${id}-i2`])}
                </KanbanColumn>
              </Kanban>
            </KanbanCard>
          ))}
        </KanbanColumn>
      </Kanban>
    );
    const { container, rerender } = render(outer(['x', 'y']));
    focusOn(within(container).getByRole('link', { name: 'x-i2' }));
    rerender(outer(['y']));
    expect(document.activeElement).toBe(within(container).getByRole('link', { name: 'y' }));
  });

  /** A control of the app's with a state of its own: once pressed it is the text "Done". */
  function DoneButton({ id, onDone }: { id: string; onDone?: () => void }) {
    const [done, setDone] = useState(false);
    if (done) return <span>Done</span>;
    return (
      <button
        type="button"
        onClick={() => {
          setDone(true);
          onDone?.();
        }}
      >
        Mark {id} done
      </button>
    );
  }
  /**
   * A board whose cards each hold a DoneButton. `other` is the title of the second column, which a
   * test changes to commit the board again (a refresh of its data); with `moveOnDone` the press
   * also moves the card to the second column.
   */
  function MarkBoard({ other, moveOnDone = false }: { other: string; moveOnDone?: boolean }) {
    const [columns, setColumns] = useState({ a: ['a0', 'a1'], b: ['b0'] });
    const move = (id: string) =>
      setColumns((all) => ({ a: all.a.filter((one) => one !== id), b: [id, ...all.b] }));
    const cardsOf = (ids: string[]) =>
      ids.map((id) => (
        <KanbanCard
          key={id}
          value={id}
          title={id}
          href={`#${id}`}
          meta={<DoneButton id={id} onDone={moveOnDone ? () => move(id) : undefined} />}
        />
      ));
    return (
      <Kanban aria-label="Marks">
        <KanbanColumn value="a" title="a">
          {cardsOf(columns.a)}
        </KanbanColumn>
        <KanbanColumn value="b" title={other}>
          {cardsOf(columns.b)}
        </KanbanColumn>
      </Kanban>
    );
  }

  it('lets go of a control that the app takes out of a card on its own, and a later commit of the board leaves the focus alone', async () => {
    const { container, rerender } = render(<MarkBoard other="b" />);
    const button = within(container).getByRole('button', { name: 'Mark a0 done' });
    focusOn(button);
    fireEvent.click(button);
    // Only the control rendered again: the board had no commit, and the focus is on the page.
    await act(async () => {});
    expect(within(container).getByText('Done')).toBeInTheDocument();
    expect(document.activeElement).toBe(document.body);
    // A refresh of the board's data, later: the focus stays where the page has it.
    rerender(<MarkBoard other="b, refreshed" />);
    expect(document.activeElement).toBe(document.body);
    rerender(<MarkBoard other="b, refreshed again" />);
    expect(document.activeElement).toBe(document.body);
  });

  it('still follows the card when one press hides the control and moves the card', () => {
    const { container } = render(<MarkBoard other="b" moveOnDone />);
    const button = within(container).getByRole('button', { name: 'Mark a0 done' });
    focusOn(button);
    // One handler, one batched commit, which is the board's: the card that went with the control
    // is followed to its new column (Claude chốt 9 (b)).
    fireEvent.click(button);
    const moved = within(container).getByRole('link', { name: 'a0' });
    expect(moved.closest('section')).toBe(within(container).getByRole('region', { name: 'b' }));
    expect(document.activeElement).toBe(moved);
  });
});

describe('focus after opening a column with no collapse button', () => {
  it('gives the focus to the column, with a tabindex of -1 until the focus leaves it', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container } = render(
      <Kanban aria-label="No button">
        <KanbanColumn value="a" title="A" defaultCollapsed>
          {links(['a1'])}
        </KanbanColumn>
        <KanbanColumn value="b" title="B">
          {links(['b1'])}
        </KanbanColumn>
      </Kanban>,
    );
    const strip = within(container).getByRole('button', { name: 'A, 1 card' });
    focusOn(strip);
    fireEvent.click(strip);
    const section = within(container).getByRole('region', { name: 'A' });
    // Collapsed without `collapsible` (W12): once open, it has no button to collapse it.
    expect(within(section).queryByRole('button')).toBeNull();
    expect(document.activeElement).toBe(section);
    expect(section).toHaveAttribute('tabindex', '-1');
    focusOn(within(container).getByRole('link', { name: 'b1' }));
    expect(section).not.toHaveAttribute('tabindex');
  });
});

describe('the strip', () => {
  it('is named by its button only: its name has no tooltip of its own', () => {
    render(<Deals />);
    const strip = screen.getByRole('button', { name: 'Chốt thua, 5 thẻ' });
    const name = strip.querySelector('.flg-kanban-strip-name')!;
    expect(name).toHaveTextContent('Chốt thua');
    expect(name).not.toHaveAttribute('title');
  });
});

describe('a collapse button or a strip that leaves with the focus', () => {
  const board = (column: { collapsed: boolean; collapsible?: boolean } | null) => (
    <Kanban aria-label="Later">
      {column ? (
        <KanbanColumn
          value="n"
          title="Đàm phán"
          collapsible={column.collapsible ?? true}
          collapsed={column.collapsed}
          onCollapsedChange={() => {}}
        >
          {links(['n1'])}
        </KanbanColumn>
      ) : null}
      <KanbanColumn value="m" title="Other">
        {links(['m1'])}
      </KanbanColumn>
    </Kanban>
  );
  const button = (container: HTMLElement, name: string) =>
    within(container).getByRole('button', { name });

  it('gives the focus to the strip when the app collapses the column at a later commit', () => {
    const { container, rerender } = render(board({ collapsed: false }));
    const collapse = button(container, 'Collapse Đàm phán');
    focusOn(collapse);
    // The app leaves the column as it is at the press, and collapses it later.
    fireEvent.click(collapse);
    expect(document.activeElement).toBe(collapse);
    rerender(board({ collapsed: true }));
    expect(document.activeElement).toBe(button(container, 'Đàm phán, 1 card'));
  });

  it('gives the focus to the collapse button when the app opens the column later', () => {
    const { container, rerender } = render(board({ collapsed: true }));
    focusOn(button(container, 'Đàm phán, 1 card'));
    rerender(board({ collapsed: false }));
    expect(document.activeElement).toBe(button(container, 'Collapse Đàm phán'));
  });

  it('leaves the focus on the page when the column goes with its button', () => {
    const { container, rerender } = render(board({ collapsed: false }));
    focusOn(button(container, 'Collapse Đàm phán'));
    rerender(board(null));
    expect(document.activeElement).toBe(document.body);
  });

  it('gives the focus to a column opened later that has no collapse button', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container, rerender } = render(board({ collapsed: true, collapsible: false }));
    focusOn(button(container, 'Đàm phán, 1 card'));
    rerender(board({ collapsed: false, collapsible: false }));
    const section = within(container).getByRole('region', { name: 'Đàm phán' });
    expect(document.activeElement).toBe(section);
    expect(section).toHaveAttribute('tabindex', '-1');
    focusOn(within(container).getByRole('link', { name: 'm1' }));
    expect(section).not.toHaveAttribute('tabindex');
  });

  describe('Kanban move props', () => {
    it('warns for canMove or order without onCardMove (W18)', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const count = () => warn.mock.calls.filter(([m]) => m === said(W18)).length;
      render(<Deals canMove={() => true} />);
      expect(count()).toBe(1);
      resetDevWarnings();
      warn.mockClear();
      render(<Deals order="sorted" />);
      expect(count()).toBe(1);
    });

    it('warns for an order out of range (W20)', () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      render(<Deals onCardMove={() => {}} order={'random' as KanbanOrder} />);
      expect(warn.mock.calls.filter(([m]) => m === said(W20))).toHaveLength(1);
      expect(warn.mock.calls.filter(([m]) => m === said(W18))).toHaveLength(0);
    });

    it('puts no move prop on the root', () => {
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      render(<Deals onCardMove={() => {}} canMove={() => true} order="sorted" />);
      const el = screen.getByRole('group', { name: 'Pipeline bán hàng' });
      for (const name of ['oncardmove', 'canmove', 'order']) {
        expect(el.hasAttribute(name)).toBe(false);
      }
      expect(error).not.toHaveBeenCalled();
    });
  });
});
