import { render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { EmptyState } from './EmptyState';

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  resetDevWarnings();
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('EmptyState', () => {
  it('draws N1 by default: the icon, an h3, the description and the actions, with no role', () => {
    const ref = createRef<HTMLDivElement>();
    const { container } = render(
      <EmptyState
        ref={ref}
        title="Chưa có hoạt động nào"
        description="Ghi chú, cuộc gọi và email…"
        actions={<button type="button">Thêm ghi chú</button>}
        className="mine"
      />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect(ref.current).toBe(root);
    expect(root).toHaveClass('flg-empty-state', 'mine');
    expect([root.dataset.variant, root.dataset.size, root.dataset.tone]).toEqual([
      'disc',
      'md',
      'neutral',
    ]);
    expect(root).not.toHaveAttribute('role');
    const inner = root.firstElementChild as HTMLElement;
    expect(inner).toHaveClass('flg-empty-state-inner');
    expect([...inner.children].map((c) => c.className)).toEqual([
      'flg-empty-state-icon',
      'flg-empty-state-text',
      'flg-empty-state-actions',
    ]);
    expect(inner.children[0]).toHaveAttribute('aria-hidden', 'true');
    expect(inner.children[0]!.querySelectorAll('path')[0]).toHaveAttribute(
      'd',
      'M22 12h-6l-2 3h-4l-2-3H2',
    );
    const heading = screen.getByRole('heading', { level: 3, name: 'Chưa có hoạt động nào' });
    expect(heading).toHaveClass('flg-empty-state-title');
    expect(heading.nextElementSibling!.tagName).toBe('P');
    expect(heading.nextElementSibling).toHaveClass('flg-empty-state-description');
  });

  it('takes its heading level from headingLevel, and 3 with a warning outside 2 to 6', () => {
    const { rerender } = render(<EmptyState title="x" headingLevel={4} />);
    expect(screen.getByRole('heading', { level: 4 })).toBeInTheDocument();
    rerender(<EmptyState title="x" headingLevel={1 as never} />);
    expect(screen.getByRole('heading', { level: 3 })).toBeInTheDocument();
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `${WARN_PREFIX} <EmptyState> headingLevel is a whole number from 2 to 6; 3 is used.`,
    );
  });

  // RF5
  it('draws only the title when it has nothing else, in both variants', () => {
    for (const variant of ['disc', 'row'] as const) {
      const { container, unmount } = render(
        <EmptyState
          variant={variant}
          title="Không có kết quả"
          icon={false}
          description=""
          actions={null}
        />,
      );
      const inner = container.querySelector('.flg-empty-state-inner')!;
      expect([...inner.children].map((c) => c.className)).toEqual(['flg-empty-state-text']);
      expect([...inner.children[0]!.children].map((c) => c.className)).toEqual([
        'flg-empty-state-title',
      ]);
      unmount();
    }
  });

  it('draws an icon of its own in the icon box, and none for null', () => {
    const { container, rerender } = render(<EmptyState title="x" icon={<svg data-mine="" />} />);
    const box = container.querySelector('.flg-empty-state-icon')!;
    expect(box.querySelector('svg[data-mine]')).not.toBeNull();
    expect(box.querySelector('path')).toBeNull();
    expect(container.firstElementChild).not.toHaveAttribute('data-no-icon');
    rerender(<EmptyState title="x" icon={null} />);
    expect(container.querySelector('.flg-empty-state-icon')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('data-no-icon', '');
  });

  it('writes variant, size and tone as data attributes', () => {
    const { container } = render(<EmptyState title="x" variant="row" size="lg" tone="danger" />);
    const root = container.firstElementChild as HTMLElement;
    expect([root.dataset.variant, root.dataset.size, root.dataset.tone]).toEqual([
      'row',
      'lg',
      'danger',
    ]);
  });

  it('uses the defaults, with a warning, for a value it does not know', () => {
    const { container } = render(
      <EmptyState
        title="x"
        variant={'grid' as never}
        size={'xl' as never}
        tone={'accent' as never}
      />,
    );
    const root = container.firstElementChild as HTMLElement;
    expect([root.dataset.variant, root.dataset.size, root.dataset.tone]).toEqual([
      'disc',
      'md',
      'neutral',
    ]);
    expect(warn.mock.calls.map((call: unknown[]) => call[0])).toEqual([
      `${WARN_PREFIX} <EmptyState> variant is 'disc' or 'row'; 'disc' is used.`,
      `${WARN_PREFIX} <EmptyState> size is 'sm', 'md' or 'lg'; 'md' is used.`,
      `${WARN_PREFIX} <EmptyState> tone is 'neutral' or 'danger'; 'neutral' is used.`,
    ]);
  });

  it('is written whole on the server', () => {
    expect(renderToString(<EmptyState title="x" headingLevel={2} />)).toContain(
      '<h2 class="flg-empty-state-title">x</h2>',
    );
  });
});
