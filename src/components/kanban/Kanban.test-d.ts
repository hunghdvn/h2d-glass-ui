import type { HTMLAttributes, MouseEvent, ReactElement, ReactNode } from 'react';
import { describe, expectTypeOf, it, test } from 'vitest';
import {
  Kanban as KanbanFromRoot,
  KanbanCard as KanbanCardFromRoot,
  KanbanColumn as KanbanColumnFromRoot,
} from '../../index';
import type {
  KanbanCardLinkProps as RootKanbanCardLinkProps,
  KanbanCardProps as RootKanbanCardProps,
  KanbanColumnProps as RootKanbanColumnProps,
  KanbanKey as RootKanbanKey,
  KanbanLabels as RootKanbanLabels,
  KanbanProps as RootKanbanProps,
  KanbanTone as RootKanbanTone,
} from '../../index';
import { Kanban, KanbanCard, KanbanColumn } from './Kanban';
import type {
  KanbanCardLinkProps,
  KanbanCardProps,
  KanbanColumnProps,
  KanbanKey,
  KanbanLabels,
  KanbanProps,
  KanbanTone,
} from './Kanban';

describe('Kanban types', () => {
  it('types the key and the tone', () => {
    expectTypeOf<KanbanKey>().toEqualTypeOf<string | number>();
    // @ts-expect-error a key is a string or a number
    const bad: KanbanKey = true;
    void bad;
    expectTypeOf<KanbanTone>().toEqualTypeOf<
      'neutral' | 'accent' | 'success' | 'warning' | 'danger'
    >();
    // @ts-expect-error not a tone
    const info: KanbanTone = 'info';
    void info;
  });

  it('types the props of the board', () => {
    expectTypeOf<KanbanProps>().toBeObject();
    expectTypeOf<KanbanProps['headingLevel']>().toEqualTypeOf<2 | 3 | 4 | 5 | 6 | undefined>();
    // @ts-expect-error 1 is not a heading level of a column
    const level: KanbanProps['headingLevel'] = 1;
    void level;
    expectTypeOf<KanbanProps['columnWidth']>().toEqualTypeOf<number | string | undefined>();
    expectTypeOf<KanbanProps['renderLink']>().toEqualTypeOf<
      ((props: KanbanCardLinkProps) => ReactElement) | undefined
    >();
    expectTypeOf<KanbanProps['labels']>().toEqualTypeOf<Partial<KanbanLabels> | undefined>();
    expectTypeOf<KanbanProps>().toExtend<Omit<HTMLAttributes<HTMLDivElement>, 'children'>>();
  });

  it('types the link props', () => {
    expectTypeOf<KanbanCardLinkProps['href']>().toEqualTypeOf<string>();
    expectTypeOf<KanbanCardLinkProps['className']>().toEqualTypeOf<string>();
    expectTypeOf<KanbanCardLinkProps['children']>().toEqualTypeOf<ReactNode>();
    expectTypeOf<KanbanCardLinkProps>().toExtend<
      import('react').AnchorHTMLAttributes<HTMLAnchorElement>
    >();
  });

  it('types the props of the column', () => {
    expectTypeOf<KanbanColumnProps>().toBeObject();
    expectTypeOf<KanbanColumnProps['value']>().toEqualTypeOf<KanbanKey>();
    expectTypeOf<KanbanColumnProps['title']>().toEqualTypeOf<ReactNode>();
    expectTypeOf<KanbanColumnProps['onCollapsedChange']>().toEqualTypeOf<
      ((collapsed: boolean) => void) | undefined
    >();
  });

  it('types the props of the card', () => {
    expectTypeOf<KanbanCardProps>().toBeObject();
    expectTypeOf<KanbanCardProps['value']>().toEqualTypeOf<KanbanKey>();
    expectTypeOf<KanbanCardProps['title']>().toEqualTypeOf<ReactNode>();
    expectTypeOf<KanbanCardProps['renderLink']>().toEqualTypeOf<
      ((props: KanbanCardLinkProps) => ReactElement) | undefined
    >();
    expectTypeOf<KanbanCardProps['onSelect']>().toEqualTypeOf<
      ((event: MouseEvent<HTMLButtonElement>) => void) | undefined
    >();
  });

  test('the package root exports the components and their types', () => {
    expectTypeOf(KanbanFromRoot).toEqualTypeOf(Kanban);
    expectTypeOf(KanbanColumnFromRoot).toEqualTypeOf(KanbanColumn);
    expectTypeOf(KanbanCardFromRoot).toEqualTypeOf(KanbanCard);
    expectTypeOf<RootKanbanProps>().toEqualTypeOf<KanbanProps>();
    expectTypeOf<RootKanbanColumnProps>().toEqualTypeOf<KanbanColumnProps>();
    expectTypeOf<RootKanbanCardProps>().toEqualTypeOf<KanbanCardProps>();
    expectTypeOf<RootKanbanCardLinkProps>().toEqualTypeOf<KanbanCardLinkProps>();
    expectTypeOf<RootKanbanKey>().toEqualTypeOf<KanbanKey>();
    expectTypeOf<RootKanbanTone>().toEqualTypeOf<KanbanTone>();
    expectTypeOf<RootKanbanLabels>().toEqualTypeOf<KanbanLabels>();
  });
});
