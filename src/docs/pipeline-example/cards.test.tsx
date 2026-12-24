import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Kanban, KanbanColumn } from '../../index';
import { INITIAL_CANDIDATES } from './candidates';
import { candidateCard, dealCard, useDealCards } from './cards';
import { INITIAL_DEALS } from './deals';

const dealOf = (id: string) => INITIAL_DEALS.find((deal) => deal.id === id)!;
const candidateOf = (id: string) => INITIAL_CANDIDATES.find((entry) => entry.id === id)!;
/** The text a card shows, without the words for a screen reader only. */
const shown = (element: Element) => {
  const copy = element.cloneNode(true) as Element;
  copy.querySelectorAll('.pipeline-hidden').forEach((node) => node.remove());
  return copy.textContent;
};

describe('the cards of the pipeline', () => {
  it('draws the facts of KC1', () => {
    const onOpen = vi.fn();
    render(
      <Kanban aria-label="Thử" locale="vi-VN">
        <KanbanColumn value="x" title="X">
          {dealCard(dealOf('c2'), { current: false, onOpen })}
          {dealCard(dealOf('w1'), { current: false, onOpen })}
        </KanbanColumn>
      </Kanban>,
    );
    expect(screen.getByText('180.000.000 ₫')).toBeInTheDocument();
    expect(screen.getByText('10/11 · Quá hạn 4 ngày')).toBeInTheDocument();
    expect(screen.getByText('Đã ký 12/11')).toBeInTheDocument();
    expect(screen.getByText('Hệ thống chấm công').closest('li')).toHaveAttribute('data-locked');
    fireEvent.click(screen.getByRole('button', { name: 'Bảo trì hệ thống 2027' }));
    expect(onOpen).toHaveBeenCalledWith('c2');
  });

  it('shows the step of a candidate short and says it whole', () => {
    render(
      <Kanban aria-label="Thử" locale="vi-VN">
        <KanbanColumn value="x" title="X">
          {candidateCard(candidateOf('a4'))}
          {candidateCard(candidateOf('h2'))}
          {candidateCard({ ...candidateOf('a1'), days: 0 })}
        </KanbanColumn>
      </Kanban>,
    );
    const cardOf = (name: string) => screen.getByText(name).closest('li')!;
    const late = cardOf('Vũ Quang Huy');
    expect(late).toHaveTextContent('9 ngày ở bước này');
    expect(shown(late)).toContain('9 ngày');
    expect(shown(late)).not.toContain('bước này');
    const interview = cardOf('Bùi Thanh Tâm');
    expect(interview).toHaveTextContent('Phỏng vấn 16/11 09:00');
    expect(shown(interview)).toContain('16/11 09:00');
    expect(shown(interview)).not.toContain('Phỏng vấn');
    const fresh = cardOf('Nguyễn Thu Trang');
    expect(fresh).toHaveTextContent('Mới vào bước này');
    expect(shown(fresh)).toContain('Mới vào');
    expect(shown(fresh)).not.toContain('bước này');
  });

  it('keeps the element of a deal that did not change', () => {
    const onOpen = vi.fn();
    const n1 = dealOf('n1');
    const n2 = dealOf('n2');
    const { result, rerender } = renderHook(
      ({ currentId }: { currentId: string | null }) => useDealCards(currentId, onOpen),
      { initialProps: { currentId: null as string | null } },
    );
    const first = result.current(n1);
    const other = result.current(n2);
    expect(result.current(n1)).toBe(first);
    expect(result.current({ ...n1, title: 'Gia hạn hợp đồng 2028' })).not.toBe(first);

    rerender({ currentId: 'n1' });
    const open = result.current(n1);
    expect(open).not.toBe(first);
    expect(open.props).toMatchObject({ current: true });
    expect(result.current(n2)).toBe(other);
  });
});
