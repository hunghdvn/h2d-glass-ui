import { render, screen } from '@testing-library/react';
import { createRef, memo } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { DescriptionItem, DescriptionList, useDescriptionItem } from './DescriptionList';

const said = (m: string) => `${WARN_PREFIX} ${m}`;

beforeEach(() => {
  resetDevWarnings();
});
afterEach(() => {
  vi.restoreAllMocks();
});

describe('DescriptionList', () => {
  it('renders a dl with one div per pair, as spec §6.3 draws it', () => {
    render(
      <DescriptionList columns={2} aria-label="Staff">
        <DescriptionItem label="Email">
          <a href="mailto:thuha@lumen.vn">thuha@lumen.vn</a>
        </DescriptionItem>
        <DescriptionItem label="Ghi chú" span />
      </DescriptionList>,
    );
    const dl = document.querySelector('dl')!;
    expect(dl).toHaveAttribute('class', 'flg-description-list');
    expect(dl).toHaveAttribute('aria-label', 'Staff');
    expect({ ...dl.dataset }).toEqual({
      variant: 'divided',
      layout: 'horizontal',
      columns: '2',
      size: 'md',
    });
    const [email, note] = document.querySelectorAll('dl > div.flg-description-item');
    expect(email!.children[0]!.tagName).toBe('DT');
    expect(email!.children[0]).toHaveClass('flg-description-label');
    expect(email!.children[0]!.id).not.toBe('');
    expect(email!.children[1]).toHaveClass('flg-description-value');
    expect(email).not.toHaveAttribute('data-span');
    expect(note).toHaveAttribute('data-span', '');
    expect(note!.querySelector('dd > span.flg-description-empty')!.textContent).toBe('—');
  });

  it.each([
    ['null', null],
    ['undefined', undefined],
    ['false', false],
    ['an empty string', ''],
    ['an empty array', []],
  ])('shows labels.empty for %s (RF3)', (_, value) => {
    render(
      <DescriptionList>
        <DescriptionItem label="Ghi chú">{value}</DescriptionItem>
      </DescriptionList>,
    );
    expect(document.querySelector('.flg-description-empty')!.textContent).toBe('—');
  });

  it('shows 0 as 0, and the words of labels.empty when the app gives them', () => {
    render(
      <DescriptionList labels={{ empty: 'Chưa có' }}>
        <DescriptionItem label="Số con">{0}</DescriptionItem>
        <DescriptionItem label="Ghi chú" />
      </DescriptionList>,
    );
    expect(screen.getByText('0').closest('dd')).not.toBeNull();
    expect(document.querySelectorAll('.flg-description-empty')).toHaveLength(1);
    expect(document.querySelector('.flg-description-empty')!.textContent).toBe('Chưa có');
  });

  it('hands the id of its label and the empty words of the list to what it holds', () => {
    const seen: unknown[] = [];
    function Spy() {
      seen.push(useDescriptionItem());
      return null;
    }
    render(
      <>
        <Spy />
        <DescriptionList labels={{ empty: 'Chưa có' }}>
          <DescriptionItem label="Email">
            <Spy />
          </DescriptionItem>
        </DescriptionList>
      </>,
    );
    expect(seen[0]).toBeNull();
    expect(seen.at(-1)).toEqual({ labelId: screen.getByText('Email').id, empty: 'Chưa có' });
  });

  it.each([
    [{ columns: 4 }, '<DescriptionList> columns is 1, 2 or 3; 1 is used.', 'columns', '1'],
    [
      { variant: 'cards' },
      "<DescriptionList> variant is 'divided' or 'inset'; 'divided' is used.",
      'variant',
      'divided',
    ],
    [
      { layout: 'grid' },
      "<DescriptionList> layout is 'horizontal' or 'vertical'; 'horizontal' is used.",
      'layout',
      'horizontal',
    ],
    [{ size: 'lg' }, "<DescriptionList> size is 'sm' or 'md'; 'md' is used.", 'size', 'md'],
  ])('warns once about %o and uses the default', (props, message, key, used) => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <DescriptionList {...(props as object)}>
        <DescriptionItem label="A">1</DescriptionItem>
      </DescriptionList>,
    );
    expect(warn).toHaveBeenCalledExactlyOnceWith(said(message));
    expect(document.querySelector('dl')!.dataset[key]).toBe(used);
  });

  it('warns when a DescriptionItem is not inside a DescriptionList, and still renders it', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(<DescriptionItem label="Email" />);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said(
        '<DescriptionItem> must be inside a DescriptionList: a <dt> outside a <dl> is not valid HTML.',
      ),
    );
    expect(document.querySelector('dt')!.textContent).toBe('Email');
    expect(document.querySelector('dd > .flg-description-empty')!.textContent).toBe('—');
  });

  it('does not warn for a well-placed item', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <DescriptionList>
        <DescriptionItem label="A">1</DescriptionItem>
      </DescriptionList>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('merges className, forwards refs and passes the other props to the root', () => {
    const listRef = createRef<HTMLDListElement>();
    const itemRef = createRef<HTMLDivElement>();
    render(
      <DescriptionList ref={listRef} className="mine" data-x="1">
        <DescriptionItem ref={itemRef} label="A" className="item" data-y="2">
          v
        </DescriptionItem>
      </DescriptionList>,
    );
    const dl = document.querySelector('dl')!;
    expect(listRef.current).toBe(dl);
    expect(dl).toHaveClass('flg-description-list', 'mine');
    expect(dl).toHaveAttribute('data-x', '1');
    const item = document.querySelector('.flg-description-item')!;
    expect(itemRef.current).toBe(item);
    expect(item).toHaveClass('item');
    expect(item).toHaveAttribute('data-y', '2');
  });

  it('renders on the server and hydrates without a mismatch', async () => {
    const tree = (
      <DescriptionList columns={2}>
        <DescriptionItem label="Email">a@b.vn</DescriptionItem>
        <DescriptionItem label="Ghi chú" />
      </DescriptionList>
    );
    const html = renderToString(tree);
    expect(html).toContain('<dl class="flg-description-list"');
    expect(html).toContain('data-columns="2"');
    expect(html).toContain('<dt class="flg-description-label" id=');
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const host = document.createElement('div');
    host.innerHTML = html;
    document.body.append(host);
    await act(async () => {
      hydrateRoot(host, tree);
    });
    expect(error).not.toHaveBeenCalled();
    host.remove();
  });

  it('hands its consumers the same context while its words and the label stay the same', () => {
    let renders = 0;
    const Spy = memo(function Spy() {
      useDescriptionItem();
      renders += 1;
      return null;
    });
    const spy = <Spy />;
    const Page = ({ n }: { n: number }) => (
      <DescriptionList data-n={n}>
        <DescriptionItem label="Email">{spy}</DescriptionItem>
      </DescriptionList>
    );
    const { rerender } = render(<Page n={1} />);
    rerender(<Page n={2} />);
    expect(renders).toBe(1);
  });
});
