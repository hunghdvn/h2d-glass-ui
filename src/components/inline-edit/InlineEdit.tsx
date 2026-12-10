'use client';

import { clsx } from 'clsx';
import { forwardRef, useEffect, useId, useMemo, useReducer, useRef, useState } from 'react';
import type {
  ChangeEvent,
  FocusEvent,
  ForwardedRef,
  HTMLAttributes,
  KeyboardEvent,
  MouseEvent,
  ReactElement,
  ReactNode,
  Ref,
} from 'react';
import { composeEventHandlers } from '../../internal/compose-event-handlers';
import { CONTROL_SELECTOR, POPUP_SELECTOR, takesOwnPress } from '../../internal/controls';
import { dataAttr } from '../../internal/data-attr';
import { escapeIsEditors, inOpenControl, savesOnEnter } from '../../internal/editor-keys';
import { FieldContext } from '../../internal/field-context';
import { getFocusables } from '../../internal/focus';
import { hasContent } from '../../internal/has-content';
import { CheckIcon, PencilIcon, PlusIcon } from '../../internal/icons';
import { joinIds } from '../../internal/join-ids';
import { mergeRefs } from '../../internal/merge-refs';
import { isComposing } from '../../internal/roving';
import { useAnnounce } from '../../internal/use-announce';
import { useFocusLeave } from '../../internal/use-focus-leave';
import { useIsoLayoutEffect } from '../../internal/use-iso-layout-effect';
import { useRequireName } from '../../internal/use-require-name';
import { devWarn } from '../../internal/warn';
import { withDefaults } from '../../internal/with-defaults';
import { useDescriptionItem } from '../description-list/DescriptionList';
import { IconButton } from '../icon-button/IconButton';
import { Input } from '../input/Input';
import { Kbd } from '../kbd/Kbd';
import { Spinner } from '../spinner/Spinner';
import { Textarea } from '../textarea/Textarea';
import {
  failureMessage,
  initialState,
  inlineEditReducer,
  isEmptyValue,
  planCommit,
} from './inline-edit-state';
import type { InlineEditPhase } from './inline-edit-state';

/** The words an InlineEdit says; translate them here. */
export interface InlineEditLabels {
  /** The word before the name in the name of the edit button ("Edit Email"). Default "Edit". */
  edit: string;
  /** The key hint; `save` is the Kbd of Enter (textarea: Ctrl/⌘ + Enter), `cancel` of Esc. */
  hint: (keys: { save: ReactNode; cancel: ReactNode }) => ReactNode;
  /** Default "Saving…". */
  saving: string;
  /** Default "Saved". */
  saved: string;
  /** What a failed save says when its error has no message. Default "Couldn't save. Try again." */
  saveFailed: string;
  /** An empty value when it cannot be edited or has no `placeholder`. Default "—". */
  empty: string;
}

/** What an `editor` function is handed: spread the rest on a control of the library. */
export interface InlineEditEditorProps<T> {
  value: T;
  onValueChange: (value: T) => void;
  /** Saves: with no argument the draft; with one, it becomes the draft and is saved (a Select). */
  commit: (value?: T) => void;
  cancel: () => void;
  invalid: boolean;
  disabled: boolean;
  autoFocus: true;
  size: 'sm';
  /**
   * The name always comes by id (the item, the prop, or the hidden span that holds the
   * `aria-label` of the InlineEdit); left out when the InlineEdit has no name (it warns).
   */
  'aria-labelledby'?: string;
  'aria-describedby': string;
}

export type InlineEditProps<T = string> = Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'defaultValue' | 'onChange' | 'placeholder'
> & {
  value: T;
  onSave: (next: T) => void | Promise<void>;
  /** A message refuses the value; `undefined` or `''` accepts it. Asked only on a save. */
  validate?: (next: T) => string | undefined;
  display?: (value: T) => ReactNode;
  /** Invites a value when empty and editable ("Add email"); a string is the placeholder too. */
  placeholder?: ReactNode;
  editor?: 'text' | 'textarea' | ((props: InlineEditEditorProps<T>) => ReactNode);
  readOnly?: boolean;
  disabled?: boolean;
  labels?: Partial<InlineEditLabels>;
};

/** How long "✓ Saved" shows after a save before it fades, in milliseconds. */
export const SAVED_MS = 1000;

const DEFAULT_LABELS: InlineEditLabels = {
  edit: 'Edit',
  hint: ({ save, cancel }) => (
    <>
      {save} to save · {cancel} to cancel
    </>
  ),
  saving: 'Saving…',
  saved: 'Saved',
  saveFailed: "Couldn't save. Try again.",
  empty: '—',
};

/**
 * What asked for a save or a cancel. The focus goes back to the edit button after a key or a call
 * of the editor (`api`), not after the focus left (`leave`): it is wherever the user put it.
 */
type Cause = 'key' | 'api' | 'leave';

/**
 * When a save ends: `now`, in the call that made it; `late`, when its Promise settles; `gone`, when
 * that is while the effects are cleaned up (an unmount, or a hidden Activity that keeps the state):
 * the phase still moves, and nothing is flashed, said or focused.
 */
type Ended = 'now' | 'late' | 'gone';

function isThenable(value: unknown): value is PromiseLike<unknown> {
  return typeof (value as { then?: unknown } | null | undefined)?.then === 'function';
}

/** The longest of a computed `transition-duration` list, in milliseconds (`''` and `0s` are 0). */
function longestMs(durations: string): number {
  return durations.split(',').reduce((longest, part) => {
    const text = part.trim();
    const amount = Number.parseFloat(text);
    if (!Number.isFinite(amount)) return longest;
    return Math.max(longest, text.endsWith('ms') ? amount : amount * 1000);
  }, 0);
}

/**
 * Whether a control in the editor says by its own word that it is not valid (`setCustomValidity`,
 * as a DatePicker does for typed text it cannot read).
 */
function refusesInput(box: HTMLElement | null): boolean {
  if (!box) return false;
  const controls = box.querySelectorAll<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>(
    'input, select, textarea',
  );
  return Array.from(controls).some((control) => control.validity.customError);
}

/** The types of an `<input>` on which Enter does something of its own: it presses or opens it. */
const ENTER_PRESSES = new Set(['button', 'submit', 'reset', 'image', 'file', 'color']);

/**
 * Whether an Enter on `target` does nothing but submit a form around it: an `<input>` that is not
 * pressed by Enter (a text field, a NumberInput, the field of a DatePicker or of a Combobox).
 */
function submitsOnEnter(target: Element): boolean {
  return target instanceof HTMLInputElement && !ENTER_PRESSES.has(target.type);
}

/** Puts the caret after the text, as Enter and F2 do in a grid cell. */
function caretToEnd(control: HTMLInputElement | HTMLTextAreaElement): void {
  // An input of a type with no selection (email, number) has nothing to set.
  if (control.selectionStart === null) return;
  const end = control.value.length;
  control.setSelectionRange(end, end);
}

function InlineEditImpl<T>(
  {
    value,
    onSave,
    validate,
    display,
    placeholder,
    editor = 'text',
    readOnly = false,
    disabled = false,
    labels,
    className,
    onKeyDown,
    onBlurCapture,
    onMouseDown,
    'aria-label': ariaLabel,
    'aria-labelledby': ariaLabelledBy,
    'aria-describedby': ariaDescribedBy,
    ...props
  }: InlineEditProps<T>,
  ref: ForwardedRef<HTMLDivElement>,
) {
  const words = withDefaults(DEFAULT_LABELS, labels);
  const item = useDescriptionItem();
  const editable = !readOnly && !disabled;

  const own = typeof editor === 'function' ? editor : null;
  if (own === null && editor !== 'text' && editor !== 'textarea') {
    devWarn("<InlineEdit> editor is 'text', 'textarea' or a function; 'text' is used.");
  }
  const multiline = own === null && editor === 'textarea';
  if (own === null && value !== null && value !== undefined && typeof value !== 'string') {
    devWarn(
      "<InlineEdit> editor 'text' and 'textarea' edit a string; the value is written with " +
        'String() and saved as a string.',
    );
  }

  // The name: aria-labelledby, else the label of the DescriptionItem, else the aria-label, written
  // into a hidden span so that the button and an editor function point at it the same way (the
  // library's own text field and textarea take the aria-label itself).
  const labelledBy = ariaLabelledBy?.trim() ? ariaLabelledBy : undefined;
  const labelText = ariaLabel?.trim() ? ariaLabel : undefined;
  const nameIsLabel = labelledBy === undefined && item === null && labelText !== undefined;
  const ownNameId = useId();
  const nameId = labelledBy ?? item?.labelId ?? (nameIsLabel ? ownNameId : undefined);
  const editWordId = useId();
  const errorId = useId();
  const hintId = useId();
  useRequireName({ 'aria-label': ariaLabel, 'aria-labelledby': ariaLabelledBy }, 'InlineEdit', {
    active: editable,
    otherName: {
      description: 'put it in a DescriptionItem',
      given: () => item !== null,
      watch: item !== null,
    },
  });

  const [state, dispatch] = useReducer(inlineEditReducer<T>, value, initialState<T>);
  // Written at once wherever they change, for a second handler of the same event: an editor that
  // commits on its own Enter before the root hears it (phase), and one that writes its value in
  // its own keydown or blur, before React renders it (draft; NumberInput).
  const phaseRef = useRef<InlineEditPhase>('idle');
  const draftRef = useRef<T>(state.draft);
  // readOnly or disabled turning true drops an edit at once; a save under way runs to its end.
  const phase: InlineEditPhase = !editable && state.phase === 'editing' ? 'idle' : state.phase;

  const rootRef = useRef<HTMLDivElement>(null);
  const mergedRef = useMemo(() => mergeRefs(ref, rootRef), [ref]);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  const shownPhase = useRef<InlineEditPhase>('idle');
  const focusWanted = useRef<'button' | 'editor' | null>(null);
  const mounted = useRef(false);
  const saveCount = useRef(0);
  const { announce, region } = useAnnounce();
  const [saved, setSaved] = useState<'shown' | 'fading' | null>(null);

  const start = () => {
    if (!editable || phaseRef.current !== 'idle') return;
    const draft = (own === null ? (value == null ? '' : String(value)) : value) as T;
    phaseRef.current = 'editing';
    draftRef.current = draft;
    dispatch({ type: 'start', draft });
    setSaved(null);
  };

  const change = (next: T) => {
    if (phaseRef.current !== 'editing') return;
    draftRef.current = next;
    dispatch({ type: 'change', draft: next });
  };

  // Asks for the focus after an edit closes or a save settles, judged where the focus is now:
  // inside the root, or, for a save that settles late with an editor of the app's, on the body
  // (that editor is disabled while saving, and a browser drops the focus of a disabled control
  // there). A save that ends at once has locked nothing, and the library's own fields are
  // read-only while saving and keep the focus, so the body there is where the user put it.
  const askFocus = (wanted: 'button' | 'editor', late = false) => {
    const root = rootRef.current;
    const doc = root?.ownerDocument;
    const active = doc?.activeElement ?? null;
    const inRoot = active !== null && root !== null && root.contains(active);
    const onBody = late && own !== null && (active === null || active === doc?.body);
    focusWanted.current = inRoot || onBody ? wanted : null;
  };

  const close = (cause: Cause) => {
    phaseRef.current = 'idle';
    dispatch({ type: 'cancel' });
    if (cause === 'leave') focusWanted.current = null;
    else askFocus('button');
  };

  const cancel = (cause: Cause) => {
    if (phaseRef.current === 'editing') close(cause);
  };

  const succeed = (cause: Cause, ended: Ended = 'now') => {
    phaseRef.current = 'idle';
    dispatch({ type: 'saved' });
    if (ended === 'gone') return;
    setSaved('shown');
    announce(words.saved);
    if (cause === 'leave') focusWanted.current = null;
    else askFocus('button', ended === 'late');
  };

  const fail = (message: string, ended: Ended = 'now') => {
    phaseRef.current = 'editing';
    dispatch({ type: 'failed', message });
    if (ended === 'gone') return;
    announce(message);
    askFocus('editor', ended === 'late');
  };

  const save = (next: T, cause: Cause) => {
    if (typeof onSave !== 'function') {
      devWarn('<InlineEdit> onSave is not a function; nothing is saved.');
      close(cause);
      return;
    }
    let result: unknown;
    try {
      result = onSave(next);
    } catch (error) {
      fail(failureMessage(error, words.saveFailed));
      return;
    }
    if (!isThenable(result)) {
      succeed(cause);
      return;
    }
    phaseRef.current = 'saving';
    dispatch({ type: 'saving' });
    // Only the result of the latest save counts. It moves the phase even when it comes while the
    // effects are cleaned up, so a hidden Activity shown again is not left saving.
    const count = ++saveCount.current;
    Promise.resolve(result).then(
      () => {
        if (count === saveCount.current) succeed(cause, mounted.current ? 'late' : 'gone');
      },
      (error: unknown) => {
        if (count === saveCount.current) {
          fail(failureMessage(error, words.saveFailed), mounted.current ? 'late' : 'gone');
        }
      },
    );
  };

  // The `focusout` of the focus leaving the root, heard on its way down. While it is still being
  // dispatched, a save is a save by leaving: an editor that saves in its own blur (a DatePicker
  // reads its typed text there) saves with the focus on its way to where the user put it. Its
  // `eventPhase` says so, NONE once the dispatch is over; a flag cleared in a microtask would not,
  // since a browser runs the microtasks between React's capture and bubble listeners of an event
  // it dispatches itself.
  const leaveEvent = useRef<Event | null>(null);
  // Whether the Enter that opened the editor from the edit button is still held (handleKeyDown).
  const openingEnter = useRef(false);
  const handleBlurCapture = (event: FocusEvent<HTMLDivElement>) => {
    const next = event.relatedTarget;
    if (next instanceof Node && event.currentTarget.contains(next)) return;
    leaveEvent.current = event.nativeEvent;
  };

  const commit = (asked: Cause, given: [value?: T]) => {
    if (phaseRef.current !== 'editing') return;
    const leaving = leaveEvent.current !== null && leaveEvent.current.eventPhase !== Event.NONE;
    const cause: Cause = leaving ? 'leave' : asked;
    if (given.length > 0) change(given[0] as T);
    // Leaving text that an editor of the app's refuses (its control is custom-invalid) is not
    // leaving it for lost: the edit stays, with the control's own message, as it does for a value
    // that validate refuses.
    const refused = () => cause === 'leave' && own !== null && refusesInput(editorRef.current);
    if (refused()) return;
    const plan = planCommit({ ...state, phase: 'editing', draft: draftRef.current }, validate);
    switch (plan.kind) {
      case 'unchanged':
        // A control that refuses its text changes no draft, and may say so only in its next render
        // (Firefox renders after the focus has moved on): that render is due in a microtask
        // queued before this one, so the edit closes after it, unless the control refuses then.
        if (cause === 'leave' && own !== null) {
          queueMicrotask(() => {
            if (phaseRef.current === 'editing' && !refused()) close(cause);
          });
          return;
        }
        close(cause);
        return;
      case 'invalid':
        dispatch({ type: 'invalid', message: plan.message });
        // After a key the field keeps the focus and is described by the message. After leaving
        // the focus is elsewhere, and the edit that stays open would go unsaid.
        if (cause === 'leave') announce(plan.message);
        return;
      case 'threw':
        devWarn('<InlineEdit> validate threw; the value is not saved.');
        fail(failureMessage(plan.error, words.saveFailed));
        return;
      case 'save':
        save(plan.next, cause);
        return;
      case 'ignore':
        return;
    }
  };

  useFocusLeave(rootRef, () => commit('leave', []), phase === 'editing');

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  useIsoLayoutEffect(() => {
    if (editable || state.phase !== 'editing') return;
    phaseRef.current = 'idle';
    dispatch({ type: 'lock' });
  }, [editable, state.phase]);

  // "✓ Saved" shows for SAVED_MS, fades for as long as its own transition lasts (none in jsdom or
  // with reduced motion), then goes. The timers belong to the effects, so effects that run again
  // (a hidden Activity shown again) start them again.
  useEffect(() => {
    if (saved !== 'shown') return;
    const timer = setTimeout(() => setSaved('fading'), SAVED_MS);
    return () => clearTimeout(timer);
  }, [saved]);
  useIsoLayoutEffect(() => {
    if (saved !== 'fading') return;
    const mark = rootRef.current?.querySelector('.flg-inline-edit-saved');
    const ms = mark ? longestMs(getComputedStyle(mark).transitionDuration) : 0;
    const timer = setTimeout(() => setSaved(null), ms);
    return () => clearTimeout(timer);
  }, [saved]);

  // The focus after each render: into the editor when an edit starts (an app's editor may not
  // take `autoFocus`), and where `askFocus` asked for it, if it is still inside the root or on the
  // body (where the editor this render took away leaves it).
  useIsoLayoutEffect(() => {
    const before = shownPhase.current;
    shownPhase.current = phase;
    const wanted = focusWanted.current;
    focusWanted.current = null;
    const root = rootRef.current;
    if (!root) return;
    const doc = root.ownerDocument;
    const box = editorRef.current;
    if (before === 'idle' && phase === 'editing') {
      if (!box) return;
      if (!box.contains(doc.activeElement)) getFocusables(box)[0]?.focus();
      const active = doc.activeElement;
      if (
        (active instanceof HTMLInputElement || active instanceof HTMLTextAreaElement) &&
        box.contains(active)
      ) {
        caretToEnd(active);
      }
      return;
    }
    if (wanted === null) return;
    const active = doc.activeElement;
    if (active !== null && active !== doc.body && !root.contains(active)) return;
    if (wanted === 'button') buttonRef.current?.focus();
    else if (box) getFocusables(box)[0]?.focus();
  });

  const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // A key pressed anew ends the hold of the Enter that opened the editor.
    if (!event.repeat) openingEnter.current = false;
    if (event.defaultPrevented || isComposing(event)) return;
    const root = event.currentTarget;
    const target = event.target;
    if (!(target instanceof Element)) return;
    // The keys of a popup inside the editor (a listbox, a calendar) are the popup's.
    const popup = target.closest(POPUP_SELECTOR);
    if (popup !== null && root.contains(popup)) return;
    if (event.key === 'Enter') {
      if (phase === 'idle') {
        if (target !== buttonRef.current) return;
        // A held Enter does not open again the editor it has just closed. The one that opens it
        // (the browser presses the button after this) is remembered while it is held.
        if (event.repeat) event.preventDefault();
        else openingEnter.current = true;
        return;
      }
      // Its repeats would reach the editor: new lines in a textarea, a press of a button.
      if (event.repeat && openingEnter.current) {
        event.preventDefault();
        return;
      }
      // While saving no Enter saves, and a form around does not submit.
      if (phase === 'saving') {
        event.preventDefault();
        return;
      }
      // The one-line field has no use for an Enter: none submits a form around it (Firefox submits
      // on Shift+Enter and Alt+Enter too), and only the ones below save. In an editor of the app a
      // modified Enter does not either, from an input that Enter does not press: its control may
      // leave that Enter to the browser (a NumberInput does). A bare one saves below.
      const modified = event.altKey || event.shiftKey;
      if (own === null ? !multiline : modified && submitsOnEnter(target)) event.preventDefault();
      if (modified) return;
      const saves =
        event.ctrlKey || event.metaKey
          ? !inOpenControl(target, root)
          : !multiline && savesOnEnter(target, root);
      if (!saves) return;
      // Every Enter that saves keeps a form around from submitting; a held one does not save.
      event.preventDefault();
      if (!event.repeat) commit('key', []);
      return;
    }
    if (event.key === 'Escape' && phase === 'editing') {
      if (event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
      if (escapeIsEditors(target, root)) return;
      event.preventDefault();
      cancel('key');
    }
  };

  // While editing, a press inside the InlineEdit is not leaving: only one outside it is (§3.7). On
  // what is no control (the hint, the message, a gap of the editor) it keeps the focus where it
  // is, in the field. A button of the editor gets the focus, as Chromium gives it: WebKit leaves
  // the focus nowhere, which a task later would count as leaving, before the button's click (the
  // calendar button of a DatePicker). A field, a link and a popup of the editor keep their press.
  // A press in a popup, or on a native checkbox or radio, keeps its default: useFocusLeave keeps
  // the edit open where WebKit sends the focus nowhere.
  const handleMouseDown = (event: MouseEvent<HTMLDivElement>) => {
    if (phase === 'idle') return;
    const root = event.currentTarget;
    const target = event.target;
    if (!(target instanceof Element) || !root.contains(target)) return;
    const control = target.closest(`${CONTROL_SELECTOR}, [tabindex]`);
    if (control === null || !root.contains(control)) {
      event.preventDefault();
      return;
    }
    const popup = target.closest(POPUP_SELECTOR);
    if (popup !== null && root.contains(popup)) return;
    if (
      event.button === 0 &&
      control instanceof HTMLButtonElement &&
      !control.disabled &&
      control !== root.ownerDocument.activeElement
    ) {
      event.preventDefault();
      control.focus({ preventScroll: true });
    }
  };

  const handleValueClick = (event: MouseEvent<HTMLDivElement>) => {
    // A link or a control in the value is pressed for itself; text being selected is not a press.
    if (takesOwnPress(event)) return;
    const selection = event.currentTarget.ownerDocument.getSelection();
    if (
      selection !== null &&
      !selection.isCollapsed &&
      selection.anchorNode !== null &&
      event.currentTarget.contains(selection.anchorNode)
    ) {
      return;
    }
    start();
  };

  const empty = isEmptyValue(value);
  let shown: ReactNode;
  if (!empty) {
    shown = display ? display(value) : Array.isArray(value) ? value.join(', ') : String(value);
  } else if (editable && hasContent(placeholder)) {
    shown = (
      <span className="flg-inline-edit-invite">
        <PlusIcon width={14} height={14} />
        {placeholder}
      </span>
    );
  } else {
    shown = (
      <span className="flg-inline-edit-empty">{labels?.empty ?? item?.empty ?? words.empty}</span>
    );
  }

  let editing: ReactNode = null;
  if (phase !== 'idle') {
    const error = state.error;
    const invalid = error?.kind === 'invalid';
    const saving = phase === 'saving';
    // A refused value's message takes the place of the hint; a failed save's stands above it.
    const describedBy = joinIds(
      error ? errorId : undefined,
      invalid ? undefined : hintId,
      ariaDescribedBy,
    ) as string;
    let control: ReactNode;
    if (own !== null) {
      control = own({
        value: state.draft,
        onValueChange: change,
        commit: (...given: [value?: T]) => commit('api', given),
        cancel: () => cancel('api'),
        invalid,
        disabled: saving,
        autoFocus: true,
        size: 'sm',
        ...(nameId === undefined ? {} : { 'aria-labelledby': nameId }),
        'aria-describedby': describedBy,
      });
    } else {
      // Read-only while saving, so the field keeps the focus.
      const fieldProps = {
        autoFocus: true,
        value: state.draft as unknown as string,
        onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
          change(event.target.value as T),
        readOnly: saving,
        invalid,
        // An aria-label names the field itself: one named only by a hidden text is a finding of
        // axe (label-title-only). The edit button keeps the hidden text, after its word.
        ...(nameIsLabel ? { 'aria-label': labelText } : { 'aria-labelledby': nameId }),
        'aria-describedby': describedBy,
        placeholder: typeof placeholder === 'string' ? placeholder : undefined,
      };
      control = multiline ? <Textarea {...fieldProps} /> : <Input size="sm" {...fieldProps} />;
    }
    const saveKeys = multiline ? (
      <>
        <Kbd keys="mod" /> <Kbd>Enter</Kbd>
      </>
    ) : (
      <Kbd>Enter</Kbd>
    );
    editing = (
      // A Field around the InlineEdit does not name the editor: it has its own name.
      <FieldContext.Provider value={null}>
        <div ref={editorRef} className="flg-inline-edit-editor">
          {control}
          {error ? (
            <p id={errorId} className="flg-field-error">
              {error.message}
            </p>
          ) : null}
          {invalid ? null : (
            <p id={hintId} className="flg-field-description flg-inline-edit-hint">
              {saving ? (
                <>
                  {/* The words follow; the Spinner's own status would say it twice. */}
                  <Spinner size="sm" aria-hidden />
                  {words.saving}
                </>
              ) : (
                words.hint({ save: saveKeys, cancel: <Kbd>Esc</Kbd> })
              )}
            </p>
          )}
        </div>
      </FieldContext.Provider>
    );
  }

  return (
    // Keys and presses of the editor bubble to the root; the root is not a control.
    // eslint-disable-next-line jsx-a11y/no-static-element-interactions
    <div
      ref={mergedRef}
      className={clsx('flg-inline-edit', className)}
      data-state={phase}
      data-editable={dataAttr(editable)}
      data-empty={dataAttr(empty)}
      data-saved={saved ?? undefined}
      onKeyDown={composeEventHandlers(onKeyDown, handleKeyDown)}
      onBlurCapture={composeEventHandlers(onBlurCapture, handleBlurCapture)}
      // A button of the editor that prevents its own mousedown keeps the focus where it is on
      // purpose: the event comes here default-prevented, composeEventHandlers skips handleMouseDown,
      // and the button is not focused.
      onMouseDown={composeEventHandlers(onMouseDown, handleMouseDown)}
      {...props}
    >
      <span hidden id={editWordId}>
        {words.edit}
      </span>
      {nameIsLabel ? (
        <span hidden id={ownNameId}>
          {labelText}
        </span>
      ) : null}
      {phase === 'idle' ? (
        <>
          {/* The keyboard uses the edit button. */}
          {/* eslint-disable-next-line jsx-a11y/click-events-have-key-events,
              jsx-a11y/no-static-element-interactions */}
          <div className="flg-inline-edit-value" onClick={editable ? handleValueClick : undefined}>
            {shown}
          </div>
          {saved === null ? null : (
            <span className="flg-inline-edit-saved" aria-hidden="true">
              <CheckIcon width={14} height={14} />
              {words.saved}
            </span>
          )}
          {editable ? (
            <IconButton
              ref={buttonRef}
              variant="ghost"
              size="sm"
              className="flg-inline-edit-button"
              aria-labelledby={nameId === undefined ? editWordId : `${editWordId} ${nameId}`}
              aria-describedby={ariaDescribedBy}
              onClick={start}
            >
              <PencilIcon width={14} height={14} />
            </IconButton>
          ) : null}
        </>
      ) : (
        editing
      )}
      {region}
    </div>
  );
}

/**
 * One field of a record page edited in place: it rests as the value and an edit button, opens an
 * editor (a text field, a textarea, or what `editor` draws), saves with Enter (Ctrl/⌘+Enter in a
 * textarea) or on leaving, and cancels with Esc. A Promise from `onSave` keeps it saving until it
 * settles; a rejection keeps the draft open with its message. It is a generic component, so `T`
 * is read from `value`; the `forwardRef` is cast to say so, as the DataGrid's is.
 */
export const InlineEdit = forwardRef(InlineEditImpl) as (<T = string>(
  props: InlineEditProps<T> & { ref?: Ref<HTMLDivElement> },
) => ReactElement | null) & { displayName?: string };
InlineEdit.displayName = 'InlineEdit';
