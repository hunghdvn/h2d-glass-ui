import { describe, expectTypeOf, it } from 'vitest';
import { Rating as RatingFromRoot } from '../../index';
import type { RatingLabels as RootRatingLabels, RatingProps as RootRatingProps } from '../../index';
import { Rating } from './Rating';
import type { RatingLabels, RatingProps } from './Rating';

describe('Rating types', () => {
  it('types its props', () => {
    expectTypeOf<RatingProps>().toBeObject();
    expectTypeOf<RatingProps['value']>().toEqualTypeOf<number | null | undefined>();
    expectTypeOf<RatingProps['defaultValue']>().toEqualTypeOf<number | undefined>();
    expectTypeOf<RatingProps['precision']>().toEqualTypeOf<1 | 0.5 | undefined>();
    // @ts-expect-error a step is a whole star or a half
    const quarter: RatingProps = { precision: 0.25 };
    void quarter;
    expectTypeOf<NonNullable<RatingProps['onValueChange']>>().toEqualTypeOf<
      (value: number | null) => void
    >();
    expectTypeOf<RatingProps['labels']>().toEqualTypeOf<Partial<RatingLabels> | undefined>();
  });

  it('types its labels', () => {
    expectTypeOf<keyof RatingLabels>().toEqualTypeOf<'value' | 'readOnly' | 'noValue'>();
    expectTypeOf<RatingLabels['value']>().toEqualTypeOf<
      (n: number, max: number, valueLabel?: string) => string
    >();
  });

  it('the package root exports the component and its types', () => {
    expectTypeOf(Rating).toEqualTypeOf(RatingFromRoot);
    expectTypeOf<RootRatingProps>().toEqualTypeOf<RatingProps>();
    expectTypeOf<RootRatingLabels>().toEqualTypeOf<RatingLabels>();
  });
});
