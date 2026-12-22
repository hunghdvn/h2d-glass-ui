import type {
  AnchorHTMLAttributes,
  HTMLAttributes,
  MouseEvent,
  ReactElement,
  ReactNode,
} from 'react';
import { describe, expectTypeOf, it, test } from 'vitest';
import {
  Kanban as KanbanFromRoot,
  KanbanCard as KanbanCardFromRoot,
  KanbanColumn as KanbanColumnFromRoot,
} from '../../index';
import type {
  KanbanCanMove as RootKanbanCanMove,
  KanbanCardLinkProps as RootKanbanCardLinkProps,
  KanbanCardMove as RootKanbanCardMove,
  KanbanCardProps as RootKanbanCardProps,
  KanbanColumnProps as RootKanbanColumnProps,
  KanbanKey as RootKanbanKey,
  KanbanLabels as RootKanbanLabels,
  KanbanOrder as RootKanbanOrder,
  KanbanProps as RootKanbanProps,
  KanbanTone as RootKanbanTone,
} from '../../index';
import { Kanban, KanbanCard, KanbanColumn } from './Kanban';
import type {
  KanbanCanMove,
  KanbanCardLinkProps,
  KanbanCardMove,
  KanbanCardProps,
  KanbanColumnProps,
  KanbanKey,
  KanbanLabels,
  KanbanOrder,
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
    expectTypeOf<KanbanCardLinkProps>().toExtend<AnchorHTMLAttributes<HTMLAnchorElement>>();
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
    expectTypeOf<RootKanbanCardMove>().toEqualTypeOf<KanbanCardMove>();
    expectTypeOf<RootKanbanCanMove>().toEqualTypeOf<KanbanCanMove>();
    expectTypeOf<RootKanbanOrder>().toEqualTypeOf<KanbanOrder>();
  });

  it('types the move props', () => {
    expectTypeOf<KanbanProps['onCardMove']>().toEqualTypeOf<
      ((move: KanbanCardMove) => void) | undefined
    >();
    expectTypeOf<KanbanCardMove['to']>().toEqualTypeOf<{
      column: KanbanKey;
      index: number;
      after: KanbanKey | null;
      before: KanbanKey | null;
    }>();
    expectTypeOf<KanbanCardMove['from']>().toEqualTypeOf<{ column: KanbanKey; index: number }>();
    expectTypeOf<KanbanCardMove['card']>().toEqualTypeOf<KanbanKey>();
    expectTypeOf<Parameters<KanbanCanMove>>().toEqualTypeOf<
      [card: KanbanKey, from: KanbanKey, to: KanbanKey]
    >();
    expectTypeOf<ReturnType<KanbanCanMove>>().toEqualTypeOf<boolean | string>();
    expectTypeOf<KanbanProps['canMove']>().toEqualTypeOf<KanbanCanMove | undefined>();
    expectTypeOf<KanbanProps['order']>().toEqualTypeOf<KanbanOrder | undefined>();
    // @ts-expect-error not an order
    const order: KanbanProps['order'] = 'random';
    void order;
  });
});
