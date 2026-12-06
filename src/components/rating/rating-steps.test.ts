import { describe, expect, it } from 'vitest';
import { fillOf, ratingSteps, snapToStep, valueAtPointer } from './rating-steps';

describe('rating-steps', () => {
  it('lists the steps of 5 and 10 stars, whole and half', () => {
    expect(ratingSteps(5, 1)).toEqual([1, 2, 3, 4, 5]);
    expect(ratingSteps(5, 0.5)).toEqual([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
    expect(ratingSteps(10, 1)).toHaveLength(10);
    expect(ratingSteps(10, 0.5)).toHaveLength(20);
    expect(ratingSteps(10, 0.5).at(-1)).toBe(10);
  });
  it('rounds to the nearest step, a half up, and clamps into 0 to max, 0 being not rated', () => {
    expect([3.7, 3.2, 3.5].map((v) => snapToStep(v, 5, 1))).toEqual([4, 3, 4]);
    expect([3.74, 3.75, 5.2].map((v) => snapToStep(v, 5, 0.5))).toEqual([3.5, 4, 5]);
    expect([0.2, 0.5, 0, -2, 7].map((v) => snapToStep(v, 5, 1))).toEqual([0, 1, 0, 0, 5]);
    expect([0.2, 0.25, 0].map((v) => snapToStep(v, 5, 0.5))).toEqual([0, 0.5, 0]);
    expect(Object.is(snapToStep(-0.2, 5, 1), 0)).toBe(true);
  });
  it('fills each star by its part of the value', () => {
    expect([0, 1, 2, 3, 4].map((index) => fillOf(4.3, index))).toEqual([1, 1, 1, 1, 0.3]);
    expect(fillOf(3.5, 3)).toBe(0.5);
    expect(fillOf(0.25, 0)).toBe(0.25);
    expect(fillOf(null, 0)).toBe(0);
  });
  it('reads the star, and its half with precision 0.5, under the pointer', () => {
    expect([valueAtPointer(5, 28, 3, 1), valueAtPointer(27, 28, 3, 1)]).toEqual([4, 4]);
    expect([valueAtPointer(13.99, 28, 3, 0.5), valueAtPointer(14, 28, 3, 0.5)]).toEqual([3.5, 4]);
    expect([valueAtPointer(-3, 28, 0, 0.5), valueAtPointer(40, 28, 0, 0.5)]).toEqual([0.5, 1]);
  });
});
