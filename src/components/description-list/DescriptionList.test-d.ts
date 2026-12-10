import type { HTMLAttributes, ReactNode } from 'react';
import { describe, expectTypeOf, it, test } from 'vitest';
import {
  DescriptionItem as DescriptionItemFromRoot,
  DescriptionList as DescriptionListFromRoot,
} from '../../index';
import type {
  DescriptionItemProps as RootDescriptionItemProps,
  DescriptionListLabels as RootDescriptionListLabels,
  DescriptionListProps as RootDescriptionListProps,
  DescriptionListVariant as RootDescriptionListVariant,
} from '../../index';
import { DescriptionItem, DescriptionList } from './DescriptionList';
import type {
  DescriptionItemProps,
  DescriptionListLabels,
  DescriptionListProps,
  DescriptionListVariant,
} from './DescriptionList';

describe('DescriptionList types', () => {
  it('types the props of the list', () => {
    expectTypeOf<DescriptionListProps>().toBeObject();
    expectTypeOf<DescriptionListProps['columns']>().toEqualTypeOf<1 | 2 | 3 | undefined>();
    expectTypeOf<DescriptionListProps['variant']>().toEqualTypeOf<
      DescriptionListVariant | undefined
    >();
    expectTypeOf<DescriptionListVariant>().toEqualTypeOf<'divided' | 'inset'>();
    expectTypeOf<DescriptionListProps['layout']>().toEqualTypeOf<
      'horizontal' | 'vertical' | undefined
    >();
    expectTypeOf<DescriptionListProps['size']>().toEqualTypeOf<'sm' | 'md' | undefined>();
    expectTypeOf<DescriptionListProps['labels']>().toEqualTypeOf<
      Partial<DescriptionListLabels> | undefined
    >();
    expectTypeOf<DescriptionListLabels>().toEqualTypeOf<{ empty: string }>();
    expectTypeOf<DescriptionListProps>().toExtend<HTMLAttributes<HTMLDListElement>>();
  });

  it('types the props of the item', () => {
    expectTypeOf<DescriptionItemProps>().toBeObject();
    expectTypeOf<DescriptionItemProps['label']>().toEqualTypeOf<ReactNode>();
    expectTypeOf<DescriptionItemProps['children']>().toEqualTypeOf<ReactNode>();
    expectTypeOf<DescriptionItemProps['span']>().toEqualTypeOf<boolean | undefined>();
  });

  it('refuses a column count, a variant and a missing label it does not have', () => {
    // @ts-expect-error columns is 1, 2 or 3
    const columns: DescriptionListProps = { columns: 4 };
    // @ts-expect-error variant is divided or inset
    const variant: DescriptionListProps = { variant: 'cards' };
    // @ts-expect-error label is required
    const item: DescriptionItemProps = { span: true };
    void [columns, variant, item];
  });

  it('is a forwardRef component of each element', () => {
    expectTypeOf(DescriptionList).toBeObject();
    expectTypeOf(DescriptionItem).toBeObject();
  });

  test('the package root exports the components and their types', () => {
    expectTypeOf(DescriptionList).toEqualTypeOf(DescriptionListFromRoot);
    expectTypeOf(DescriptionItem).toEqualTypeOf(DescriptionItemFromRoot);
    expectTypeOf<RootDescriptionListProps>().toEqualTypeOf<DescriptionListProps>();
    expectTypeOf<RootDescriptionItemProps>().toEqualTypeOf<DescriptionItemProps>();
    expectTypeOf<RootDescriptionListLabels>().toEqualTypeOf<DescriptionListLabels>();
    expectTypeOf<RootDescriptionListVariant>().toEqualTypeOf<DescriptionListVariant>();
  });
});
