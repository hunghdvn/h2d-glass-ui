export type InlineEditPhase = 'idle' | 'editing' | 'saving';

export interface InlineEditError {
  kind: 'invalid' | 'failed';
  message: string;
}

export interface InlineEditState<T> {
  phase: InlineEditPhase;
  draft: T;
  start: T;
  error: InlineEditError | null;
}

export type InlineEditAction<T> =
  | { type: 'start'; draft: T }
  | { type: 'change'; draft: T }
  | { type: 'invalid'; message: string }
  | { type: 'saving' }
  | { type: 'saved' }
  | { type: 'failed'; message: string }
  | { type: 'cancel' }
  | { type: 'lock' };

export type CommitPlan<T> =
  | { kind: 'ignore' }
  | { kind: 'unchanged' }
  | { kind: 'invalid'; message: string }
  | { kind: 'threw'; error: unknown }
  | { kind: 'save'; next: T };

export function initialState<T>(value: T): InlineEditState<T> {
  return { phase: 'idle', draft: value, start: value, error: null };
}

// Every (phase, action) pair not in the transition table returns the same `state` object, so React
// skips the render.
export function inlineEditReducer<T>(
  state: InlineEditState<T>,
  action: InlineEditAction<T>,
): InlineEditState<T> {
  const { phase } = state;
  if (phase === 'idle' && action.type === 'start') {
    return { phase: 'editing', draft: action.draft, start: action.draft, error: null };
  }
  if (phase === 'editing') {
    switch (action.type) {
      case 'change':
        return { ...state, draft: action.draft };
      case 'invalid':
        return { ...state, error: { kind: 'invalid', message: action.message } };
      case 'saving':
        return { ...state, phase: 'saving', error: null };
      case 'saved':
        return { ...state, phase: 'idle', error: null };
      case 'failed':
        return { ...state, phase: 'editing', error: { kind: 'failed', message: action.message } };
      case 'cancel':
      case 'lock':
        return { ...state, phase: 'idle', error: null };
      default:
        return state;
    }
  }
  if (phase === 'saving') {
    switch (action.type) {
      case 'saved':
        return { ...state, phase: 'idle', error: null };
      case 'failed':
        return { ...state, phase: 'editing', error: { kind: 'failed', message: action.message } };
      default:
        return state;
    }
  }
  return state;
}

// Decides what a commit (Enter, leaving the editor) does. `validate` returns a message to refuse
// the value, or undefined or '' to accept it. An untouched value closes without calling `validate`.
export function planCommit<T>(
  state: InlineEditState<T>,
  validate?: (next: T) => string | undefined,
): CommitPlan<T> {
  if (state.phase !== 'editing') return { kind: 'ignore' };
  if (sameValue(state.draft, state.start)) return { kind: 'unchanged' };
  let message: string | undefined;
  try {
    message = validate?.(state.draft);
  } catch (error) {
    return { kind: 'threw', error };
  }
  if (typeof message === 'string' && message !== '') return { kind: 'invalid', message };
  return { kind: 'save', next: state.draft };
}

// The message of an Error that has one, else the fallback. The error's own text never leaves here
// unless it is a real message.
export function failureMessage(error: unknown, fallback: string): string {
  return error instanceof Error && error.message !== '' ? error.message : fallback;
}

// Object.is, but two Dates are one when they are the same instant (as the DataGrid compares them),
// and two arrays when they have the same length and each item is one. Other objects are compared by
// reference.
export function sameValue(a: unknown, b: unknown): boolean {
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((item, i) => sameItem(item, b[i]));
  }
  return sameItem(a, b);
}

function sameItem(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return Object.is(a.getTime(), b.getTime());
  return Object.is(a, b);
}

export function isEmptyValue(value: unknown): boolean {
  return (
    value === null ||
    value === undefined ||
    value === '' ||
    (Array.isArray(value) && value.length === 0)
  );
}
