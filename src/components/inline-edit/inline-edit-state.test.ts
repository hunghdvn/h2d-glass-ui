import { describe, expect, it, vi } from 'vitest';
import {
  failureMessage,
  initialState,
  inlineEditReducer,
  isEmptyValue,
  planCommit,
  sameValue,
  type InlineEditState,
} from './inline-edit-state';

const editing = (draft: string, start = 'a@b.vn'): InlineEditState<string> => ({
  phase: 'editing',
  draft,
  start,
  error: null,
});

describe('sameValue', () => {
  it('is Object.is, and item by item for two arrays', () => {
    expect(sameValue('a', 'a')).toBe(true);
    expect(sameValue(Number.NaN, Number.NaN)).toBe(true);
    expect(sameValue(0, -0)).toBe(false);
    expect(sameValue(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameValue(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(sameValue(['a'], ['a', 'b'])).toBe(false);
    expect(sameValue([{}], [{}])).toBe(false);
    expect(sameValue([], '')).toBe(false);
  });

  it('is the instant for two Dates, as the DataGrid compares them, also item by item', () => {
    const day = Date.UTC(2026, 11, 9);
    expect(sameValue(new Date(day), new Date(day))).toBe(true);
    expect(sameValue(new Date(day), new Date(day + 1))).toBe(false);
    expect(sameValue(new Date(Number.NaN), new Date(Number.NaN))).toBe(true);
    expect(sameValue(new Date(day), day)).toBe(false);
    expect(sameValue([new Date(day)], [new Date(day)])).toBe(true);
    expect(sameValue({ at: day }, { at: day })).toBe(false);
  });
});

describe('isEmptyValue', () => {
  it('is null, undefined, an empty string or an empty array, and not 0 or false', () => {
    expect([null, undefined, '', []].map(isEmptyValue)).toEqual([true, true, true, true]);
    expect([0, false, ' ', ['']].map(isEmptyValue)).toEqual([false, false, false, false]);
  });
});

describe('planCommit (spec phase 8 §3.7)', () => {
  it('ignores a commit that is not made while editing', () => {
    expect(planCommit(initialState('a'))).toEqual({ kind: 'ignore' });
    expect(planCommit({ ...editing('x'), phase: 'saving' })).toEqual({ kind: 'ignore' });
  });
  it('closes an untouched value without asking validate, even one validate would refuse (RF1)', () => {
    const validate = vi.fn(() => 'Not an email');
    expect(planCommit(editing('not-an-email', 'not-an-email'), validate)).toEqual({
      kind: 'unchanged',
    });
    expect(validate).not.toHaveBeenCalled();
  });
  it('refuses a changed value validate answers with words, and saves on undefined or an empty string', () => {
    expect(planCommit(editing('x@'), () => 'Not an email')).toEqual({
      kind: 'invalid',
      message: 'Not an email',
    });
    expect(planCommit(editing('x@y.vn'), () => undefined)).toEqual({
      kind: 'save',
      next: 'x@y.vn',
    });
    expect(planCommit(editing('x@y.vn'), () => '')).toEqual({ kind: 'save', next: 'x@y.vn' });
  });
  it('hands back what a throwing validate threw', () => {
    const error = new Error('boom');
    expect(
      planCommit(editing('x'), () => {
        throw error;
      }),
    ).toEqual({ kind: 'threw', error });
  });
});

describe('failureMessage', () => {
  it('is the message of an Error that has one, and the fallback for anything else', () => {
    expect(failureMessage(new Error('Network down'), "Couldn't save. Try again.")).toBe(
      'Network down',
    );
    expect(failureMessage(new Error(''), 'F')).toBe('F');
    expect(failureMessage('Network down', 'F')).toBe('F');
    expect(failureMessage(undefined, 'F')).toBe('F');
  });
});

describe('inlineEditReducer', () => {
  // One `it` per row of the table above, plus:
  it('idle + start: editing, with the draft as both draft and start, and no error', () => {
    expect(inlineEditReducer(initialState('a'), { type: 'start', draft: 'b' })).toEqual({
      phase: 'editing',
      draft: 'b',
      start: 'b',
      error: null,
    });
  });
  it('editing + change: the new draft, and the error is kept', () => {
    const withError: InlineEditState<string> = {
      ...editing('x'),
      error: { kind: 'invalid', message: 'Not an email' },
    };
    expect(inlineEditReducer(withError, { type: 'change', draft: 'y' })).toEqual({
      phase: 'editing',
      draft: 'y',
      start: 'a@b.vn',
      error: { kind: 'invalid', message: 'Not an email' },
    });
  });
  it('editing + invalid: the error is invalid with the message', () => {
    expect(inlineEditReducer(editing('x'), { type: 'invalid', message: 'Not an email' })).toEqual({
      phase: 'editing',
      draft: 'x',
      start: 'a@b.vn',
      error: { kind: 'invalid', message: 'Not an email' },
    });
  });
  it('editing + saving: saving, with no error', () => {
    const withError: InlineEditState<string> = {
      ...editing('x'),
      error: { kind: 'invalid', message: 'Not an email' },
    };
    expect(inlineEditReducer(withError, { type: 'saving' })).toEqual({
      phase: 'saving',
      draft: 'x',
      start: 'a@b.vn',
      error: null,
    });
  });
  it('editing and saving + saved: idle, with no error', () => {
    expect(inlineEditReducer(editing('x'), { type: 'saved' })).toEqual({
      phase: 'idle',
      draft: 'x',
      start: 'a@b.vn',
      error: null,
    });
    const saving = { ...editing('x'), phase: 'saving' as const };
    expect(inlineEditReducer(saving, { type: 'saved' })).toMatchObject({
      phase: 'idle',
      error: null,
    });
  });
  it('editing and saving + failed: back to editing with the draft kept and a failed error', () => {
    const failed = {
      phase: 'editing',
      draft: 'x',
      start: 'a@b.vn',
      error: { kind: 'failed', message: 'Network down' },
    };
    expect(inlineEditReducer(editing('x'), { type: 'failed', message: 'Network down' })).toEqual(
      failed,
    );
    const saving = { ...editing('x'), phase: 'saving' as const };
    expect(inlineEditReducer(saving, { type: 'failed', message: 'Network down' })).toEqual(failed);
  });
  it('editing + cancel and editing + lock: idle, with no error', () => {
    for (const type of ['cancel', 'lock'] as const) {
      expect(inlineEditReducer(editing('x'), { type })).toEqual({
        phase: 'idle',
        draft: 'x',
        start: 'a@b.vn',
        error: null,
      });
    }
  });
  it('saving + cancel, lock, change or start: the very same state comes back', () => {
    const saving = { ...editing('x'), phase: 'saving' as const };
    for (const type of ['cancel', 'lock'] as const) {
      expect(inlineEditReducer(saving, { type })).toBe(saving);
    }
    expect(inlineEditReducer(saving, { type: 'change', draft: 'y' })).toBe(saving);
    expect(inlineEditReducer(saving, { type: 'start', draft: 'y' })).toBe(saving);
  });
  it('keeps the draft through a failed save and back to editing', () => {
    const saving = inlineEditReducer(editing('x@y.vn'), { type: 'saving' });
    expect(inlineEditReducer(saving, { type: 'failed', message: 'Network down' })).toEqual({
      phase: 'editing',
      draft: 'x@y.vn',
      start: 'a@b.vn',
      error: { kind: 'failed', message: 'Network down' },
    });
  });
  it('ignores Esc, a change and readOnly while saving: the very same state comes back', () => {
    const saving = { ...editing('x'), phase: 'saving' as const };
    for (const type of ['cancel', 'lock'] as const)
      expect(inlineEditReducer(saving, { type })).toBe(saving);
    expect(inlineEditReducer(saving, { type: 'change', draft: 'y' })).toBe(saving);
  });
  it('drops the draft when readOnly or disabled turns on while editing', () => {
    expect(inlineEditReducer(editing('x'), { type: 'lock' })).toMatchObject({
      phase: 'idle',
      error: null,
    });
  });
});
