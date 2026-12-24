import { fireEvent, render, renderHook, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Kanban, KanbanColumn } from '../../index';
import { dealCard, useDealCards } from './cards';
import { INITIAL_DEALS } from './deals';

const dealOf = (id: string) => INITIAL_DEALS.find((deal) => deal.id === id)!;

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
