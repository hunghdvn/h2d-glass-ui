import { useEffect, useRef, useState } from 'react';
import type { ChangeEvent, FocusEvent, KeyboardEvent, RefObject } from 'react';
import { isComposing } from './roving';
import { useFormReset } from './use-form-reset';
import { useIsoLayoutEffect } from './use-iso-layout-effect';
import { useWriteOnCommit } from './use-write-on-commit';

export type EntryFault = 'invalid' | 'unavailable' | 'incomplete';
export type EntryReading<T> = { value: T | null } | { fault: EntryFault };

export interface UseTypedEntryOptions<T> {
  value: T | null;
  onCommit: (value: T | null) => void; // a committed value that differs from `value`
  textOf: (value: T | null) => string;
  read: (text: string) => EntryReading<T>; // non-empty text that is not the text of `value` (any, with `readsHeldText`)
  syncKey: string; // changes whenever the text must follow the value
  limits: readonly unknown[]; // what `read` depends on; same length on every render
  messages: { invalid: string; unavailable: string; incomplete?: string };
  readOnly: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  // On Enter, before React renders, and again a task later with the value held (the timer is not
  // cleared, so it can run after unmount): the caller must allow a hidden input that is gone.
  writeHidden: (value: T | null) => void;
  announce: (text: string) => void;
  isInside: (to: Node | null) => boolean; // focus that went there has not left the control
  onLeave?: ((to: Node | null) => void) | undefined; // after a real leave was judged
  defaultValue: T | null;
  controlled: boolean;
  onReset: () => void; // puts the value back on a form reset
  form?: string | undefined;
  /** Two values that are the same to the user, so a typed or chosen value equal to the held one keeps the held one. */
  equals?: ((a: T, b: T) => boolean) | undefined;
  /**
   * What is wrong with empty text, asked when it is read and when the text of no value is written:
   * a fault keeps it as typed (the empty end of a DateRangePicker's incomplete range); `null`, or no
   * function, makes it no value.
   */
  emptyFault?: (() => EntryFault | null) | undefined;
  /**
   * Reads the text of the held value with `read` too, as any other text: the held value is then not
   * one to take as it is (a DateRangePicker's input can hold a date of a draft, which is judged with
   * what the other input says). Without it, that text says the held value, judged or not.
   */
  readsHeldText?: boolean | undefined;
  /**
   * Writes the text again when `key` changes and `syncKey` does not (a DateRangePicker's locale):
   * `text` gets the text on screen and the key it was written under, and its answer is the text on
   * screen from then on. What was wrong with the text stays, as does a message already said for it.
   * A `syncKey` that changes in the same render wins: the text is the value's.
   */
  retext?: { key: string; text: (text: string, previousKey: string) => string } | undefined;
}

export interface TypedEntry<T> {
  text: string;
  inputProps: {
    value: string;
    onChange: (event: ChangeEvent<HTMLInputElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void;
    onBlur: (event: FocusEvent<HTMLElement>) => void;
  };
  fault: EntryFault | null;
  message: string | null;
  // `judge` and Enter leave a read-only input alone; `commit` and `readPending` leave that check to the caller.
  commit: (value: T | null) => void; // a value chosen in the popup
  judge: () => void;
  readPending: () => T | null; // commits readable text, leaves other text unjudged; the value read and committed, else the value held
  clearFault: () => void;
  /**
   * Says why the text stays, for a caller that reads the text itself (a DateRangePicker reads both of
   * its inputs as one): once for each text unless `again`. The fault must be the one `read` gives
   * that text, which judges it again whenever the fault or the limits change.
   */
  refuse: (fault: EntryFault, again: boolean) => void;
}

/**
 * The text a user types into a date or time input, and what becomes of it: read when they leave or
 * press Enter, committed when it says a value, kept as typed with a message when it does not.
 */
export function useTypedEntry<T>(options: UseTypedEntryOptions<T>): TypedEntry<T> {
  const {
    value,
    onCommit,
    textOf,
    read: readText,
    syncKey,
    limits,
    messages,
    readOnly,
    inputRef,
    writeHidden,
    announce,
    isInside,
    onLeave,
    defaultValue,
    controlled,
    onReset,
    form,
    equals = Object.is,
    emptyFault,
    readsHeldText = false,
    retext,
  } = options;

  // What is wrong with the text that stays in the input, if anything. The message is made from the
  // messages when it is shown, so a translation that arrives later is used.
  const [fault, setFault] = useState<EntryFault | null>(null);
  const messageOf = (why: EntryFault) =>
    why === 'incomplete' ? (messages.incomplete ?? messages.invalid) : messages[why];
  const message = fault === null ? null : messageOf(fault);

  const [text, setText] = useState(() => textOf(value));
  // The text as it stood when its fault was last said. Leaving with that very text is not a new
  // request: judging it again would say the same message again. Any edit forgets it; Enter, being
  // the user's explicit act, says it again.
  const lastFaulty = useRef<string | null>(null);
  // A value that changes brings its text with it, and so does a locale. What the user types does
  // not: the text only follows the value when the value is what moved.
  const syncedKey = useRef(syncKey);
  useIsoLayoutEffect(() => {
    if (syncedKey.current === syncKey) return;
    syncedKey.current = syncKey;
    const next = textOf(value);
    setText(next);
    // The text is the value's again, so whatever was wrong with the typed text is gone; only empty
    // text can still be wrong (`emptyFault`), as it is when it is read. A DateRangePicker says its
    // range is incomplete in the task that empties that end, and this render must not unsay it.
    const kept = next.trim() === '' ? (emptyFault?.() ?? null) : null;
    lastFaulty.current = kept === null ? null : next;
    setFault(kept);
    // `syncKey` is the key; only a change of the key matters.
  }, [syncKey]);
  // A new `retext` key alone writes the text on screen again, typed or not, and leaves its verdict as
  // it was: nothing is read, nothing committed. With a new `syncKey` too, the text is the value's
  // already (above), written as this render says.
  const retextSeen = useRef({ key: retext?.key, syncKey });
  useIsoLayoutEffect(() => {
    const seen = retextSeen.current;
    retextSeen.current = { key: retext?.key, syncKey };
    if (!retext || seen.key === undefined || seen.key === retext.key || seen.syncKey !== syncKey) {
      return;
    }
    const next = retext.text(text, seen.key);
    if (next === text) return;
    // A message said for the text is said for the same words: leaving them says nothing new.
    if (lastFaulty.current === text) lastFaulty.current = next;
    setText(next);
    // Only a change of either key matters.
  }, [retext?.key, syncKey]);
  const latestValue = useRef(value);
  useWriteOnCommit(() => {
    latestValue.current = value;
  });

  /**
   * What the text says: a value that can be chosen, or `null` for no value (empty text); else why it
   * stays as typed.
   */
  const read = (): EntryReading<T> => {
    // The text of the value it holds says that value, judged or not: a value the parent set before
    // `min` moved past it is submitted as it is, and passing through the field (focus, then leave,
    // or Enter on it) must not turn it into a message that blocks the same form.
    if (value !== null && text === textOf(value) && !readsHeldText) return { value };
    if (text.trim() === '') {
      const why = emptyFault?.() ?? null;
      return why === null ? { value: null } : { fault: why };
    }
    return readText(text);
  };
  const clearFault = () => {
    lastFaulty.current = null;
    setFault(null);
    // The browser's check is what stops a submit, and a submit can follow before React renders.
    inputRef.current?.setCustomValidity('');
  };
  /** Says why the text stays, once for each text unless `again`. */
  const refuse = (reading: { fault: EntryFault }, again: boolean) => {
    setFault(reading.fault);
    if (!again && lastFaulty.current === text) return;
    lastFaulty.current = text;
    announce(messageOf(reading.fault));
  };
  // A parent that refuses a value never renders it, so the text would stay as typed beside the value
  // the form submits (and `required` would count it as met). A task later, when the parent has had
  // its say, the text goes back to the value's, as Combobox resyncs its hidden select after Enter.
  // Not when the user has typed since: that text is theirs.
  const edits = useRef(0);
  const resyncTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(resyncTimer.current), []);
  const resyncText = () => {
    const seen = edits.current;
    clearTimeout(resyncTimer.current);
    resyncTimer.current = setTimeout(() => {
      if (edits.current === seen) setText(textOf(latestValue.current));
    }, 0);
  };
  /** Makes what the text says the value, and writes the text in its own format. */
  const sameAsHeld = (next: T | null) =>
    next === null || value === null ? next === value : equals(next, value);
  const commit = (next: T | null) => {
    clearFault();
    // A value that changes brings its text (see `syncKey`); the one already chosen only has its
    // text put back in the format, as typed another way ("11/14/26").
    if (sameAsHeld(next)) setText(textOf(value));
    else {
      onCommit(next);
      resyncText();
    }
  };

  // A fault is a verdict on the text under the limits of that moment. When the limits change, the
  // text that was judged (not one the user has edited since) is judged again: a value that has become
  // available is the user's own typed value becoming valid, so it is committed (and reported, as a
  // typed value is); one that is still not is kept, with the message it now earns. It acts only when
  // the verdict differs from the stored one, so an inline limit, new on every render, settles at once
  // and cannot loop.
  const rejudge = useRef(() => {});
  useWriteOnCommit(() => {
    rejudge.current = () => {
      if (fault === null || lastFaulty.current !== text || readOnly) return;
      const reading = read();
      if ('value' in reading) commit(reading.value);
      else if (reading.fault !== fault) setFault(reading.fault);
    };
  });
  useEffect(() => {
    rejudge.current();
    // The limits are what this follows; a function passed inline is new on every render, which only
    // runs the check again, and a check that finds the stored verdict does nothing.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the caller's limits are the dependency list
  }, [fault, text, readOnly, ...limits]);

  const handleChange = (event: ChangeEvent<HTMLInputElement>) => {
    lastFaulty.current = null;
    edits.current += 1;
    setText(event.target.value);
  };
  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Keys that pick or move through a composition belong to the input method.
    if (isComposing(event)) return;
    // Enter with Ctrl, Alt or Meta held is Enter too: Firefox submits the form on any of them.
    if (event.key === 'Enter' && !readOnly) {
      const reading = read();
      if ('fault' in reading) {
        // Text that stays must not submit the form with the old value beside it.
        event.preventDefault();
        refuse(reading, true);
        return;
      }
      // Spaces are no value, and the browser's `required` check counts them as a value. The commit
      // below clears them, but only when React renders, which can be after the browser has checked,
      // so they go from the input now (as leaving them does, a render before the check).
      if (reading.value === null && event.currentTarget.value !== '') {
        event.currentTarget.value = '';
      }
      commit(reading.value);
      // The form submits right after this keydown, perhaps before React has rendered the new value
      // into the hidden input, so it goes there now (as NumberInput does for its hidden input). It
      // is put back in step a task later, when the submit has read it: a parent that refuses the
      // value never renders a new one, and the hidden input must not keep what was written here.
      writeHidden(sameAsHeld(reading.value) ? value : reading.value);
      setTimeout(() => writeHidden(latestValue.current), 0);
    }
  };
  /**
   * Leaving reads the text. Focus that stays inside the control is no leaving; opening reads the text
   * itself. Another window taking the focus is no leaving of the text either: the user comes back to
   * what they were typing.
   */
  const judge = () => {
    if (readOnly) return;
    const reading = read();
    if ('value' in reading) commit(reading.value);
    else refuse(reading, false);
  };
  const handleBlur = (event: FocusEvent<HTMLElement>) => {
    const to = event.relatedTarget as Node | null;
    if (isInside(to)) return;
    if (!to && !document.hasFocus()) return;
    judge();
    onLeave?.(to);
  };
  const readPending = (): T | null => {
    const reading = read();
    if ('value' in reading) {
      commit(reading.value);
      return sameAsHeld(reading.value) ? value : reading.value;
    }
    return value;
  };

  // The hidden input is what is submitted, and the browser does not reset it: a hidden input has no
  // value of its own to go back to. An uncontrolled picker goes back to its default, a controlled one
  // keeps its value, and either way the text is put back to the value's.
  useFormReset(
    inputRef,
    () => {
      clearFault();
      onReset();
      setText(textOf(controlled ? latestValue.current : defaultValue));
    },
    form,
  );

  // The input says it is not valid, which is what stops a submit and what its bubble reads.
  useIsoLayoutEffect(() => {
    inputRef.current?.setCustomValidity(message ?? '');
  }, [message]);

  return {
    text,
    inputProps: {
      value: text,
      onChange: handleChange,
      onKeyDown: handleKeyDown,
      onBlur: handleBlur,
    },
    fault,
    message,
    commit,
    judge,
    readPending,
    clearFault,
    refuse: (why, again) => refuse({ fault: why }, again),
  };
}
