import type { ReactNode } from 'react';
import { describe, expectTypeOf, it } from 'vitest';
import { EmptyState as EmptyStateFromRoot } from '../../index';
import type {
  EmptyStateProps as RootEmptyStateProps,
  EmptyStateVariant as RootEmptyStateVariant,
} from '../../index';
import { EmptyState } from './EmptyState';
import type { EmptyStateProps, EmptyStateVariant } from './EmptyState';

describe('EmptyState types', () => {
  it('types its props', () => {
    expectTypeOf<EmptyStateProps>().toBeObject();
    expectTypeOf<EmptyStateProps['headingLevel']>().toEqualTypeOf<2 | 3 | 4 | 5 | 6 | undefined>();
    expectTypeOf<EmptyStateProps['variant']>().toEqualTypeOf<EmptyStateVariant | undefined>();
    expectTypeOf<EmptyStateVariant>().toEqualTypeOf<'disc' | 'row'>();
    expectTypeOf<EmptyStateProps['tone']>().toEqualTypeOf<'neutral' | 'danger' | undefined>();
    expectTypeOf<EmptyStateProps['size']>().toEqualTypeOf<'sm' | 'md' | 'lg' | undefined>();
    expectTypeOf<EmptyStateProps['title']>().toEqualTypeOf<ReactNode>();
    expectTypeOf(false).toExtend<EmptyStateProps['icon']>();
  });

  it('refuses a heading level and a tone it does not have', () => {
    // @ts-expect-error a heading level is 2 to 6
    const level: EmptyStateProps = { title: 'x', headingLevel: 1 };
    // @ts-expect-error a tone is neutral or danger
    const tone: EmptyStateProps = { title: 'x', tone: 'accent' };
    void [level, tone];
  });

  it('the package root exports the component and its types', () => {
    expectTypeOf(EmptyState).toEqualTypeOf(EmptyStateFromRoot);
    expectTypeOf<RootEmptyStateProps>().toEqualTypeOf<EmptyStateProps>();
    expectTypeOf<RootEmptyStateVariant>().toEqualTypeOf<EmptyStateVariant>();
  });
});
