import type { MouseEvent, ReactElement, ReactNode } from 'react';
import { describe, expectTypeOf, it } from 'vitest';
import type { StatLinkProps, StatProgress, StatProps } from './Stat';

describe('Stat types', () => {
  it('types its props', () => {
    expectTypeOf<StatProps>().toBeObject();
    expectTypeOf<StatProps['value']>().toEqualTypeOf<ReactNode>();
    expectTypeOf<StatProps['deltaFormat']>().toEqualTypeOf<
      Intl.NumberFormatOptions | ((delta: number, locale: string) => string) | undefined
    >();
    expectTypeOf<StatProps['size']>().toEqualTypeOf<'sm' | 'md' | undefined>();
    expectTypeOf<StatProps['goodDirection']>().toEqualTypeOf<'up' | 'down' | 'none' | undefined>();
    expectTypeOf<NonNullable<StatProps['onSelect']>>().toEqualTypeOf<
      (event: MouseEvent<HTMLButtonElement>) => void
    >();
  });

  it('types the progress and the link', () => {
    expectTypeOf<StatProgress['valueText']>().toEqualTypeOf<string | undefined>();
    // @ts-expect-error valueText is a string: a Server Component hands it to the client bar
    const bad: StatProgress = { value: 1, valueText: {} as ReactElement };
    void bad;
    expectTypeOf<StatLinkProps['href']>().toEqualTypeOf<string>();
    expectTypeOf<StatLinkProps['className']>().toEqualTypeOf<string>();
  });
});
