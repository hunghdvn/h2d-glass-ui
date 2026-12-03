import { useEffect, useMemo, useRef } from 'react';
import type {
  FocusEvent,
  ForwardedRef,
  MutableRefObject,
  ReactElement,
  Ref,
  RefObject,
} from 'react';
import { useControlError, useFieldProps } from './field-context';
import type { FieldControlProps } from './field-context';
import { joinIds } from './join-ids';
import { mergeRefs } from './merge-refs';
import { useAnnounce } from './use-announce';
import { useControllableState } from './use-controllable-state';
import { useIsoLayoutEffect } from './use-iso-layout-effect';
import { usePopoverState } from './use-popover-trigger';
import type { PopoverState } from './use-popover-trigger';
import { useTypedEntry } from './use-typed-entry';
import type { TypedEntry, UseTypedEntryOptions } from './use-typed-entry';

export interface UsePickerFieldOptions<T> {
  name: string; // 'DatePicker': the states warn as 'DatePicker value' and 'DatePicker open'
  ref: ForwardedRef<HTMLInputElement>;
  value: T | null | undefined; // the checked prop: undefined leaves the value to the picker
  defaultValue: T | null;
  onValueChange: ((value: T | null) => void) | undefined;
  open: boolean | undefined;
  defaultOpen: boolean;
  onOpenChange: ((open: boolean) => void) | undefined;
  // `syncKey` is what else writes the text (a locale, an hour cycle): the value is added to it here,
  // since the picker holds the value and a value that changes brings its text with it.
  entry: Pick<
    UseTypedEntryOptions<T>,
    'textOf' | 'read' | 'syncKey' | 'limits' | 'messages' | 'equals'
  >;
  hiddenText: (value: T | null) => string; // what the hidden input holds, rendered and on Enter
  readOnly: boolean;
  form: string | undefined;
  field: FieldControlProps; // id, invalid, required, disabled, aria-describedby, aria-invalid as passed
  closesOnReset: boolean;
}

export interface PickerField<T> extends PopoverState<HTMLDivElement> {
  value: T | null;
  frameRef: RefObject<HTMLDivElement | null>;
  inputRef: MutableRefObject<HTMLInputElement | null>;
  mergedRef: Ref<HTMLInputElement>;
  buttonRef: RefObject<HTMLButtonElement | null>;
  hiddenRef: RefObject<HTMLInputElement | null>;
  closeLater: (before?: () => void) => void;
  entry: TypedEntry<T>;
  ownError: { id: string; message: string } | null;
  fieldProps: ReturnType<typeof useFieldProps>;
  invalid: boolean;
  disabled: boolean;
  announce: (text: string) => void;
  region: ReactElement;
  markButtonPress: () => void; // the button's onMouseDown when it is in the Tab order
  popupBlur: (event: FocusEvent<HTMLElement>) => void; // the popup's onBlur when focus goes into it
}

/**
 * The part of a picker around its text input, the same in each: the value and the open state, the
 * typed entry with its hidden input, the Field, and when the user has left. The popup, how it opens
 * and its keys are the picker's own; `PickerFrame` draws the frame around them.
 */
export function usePickerField<T>(options: UsePickerFieldOptions<T>): PickerField<T> {
  const {
    name,
    ref,
    value: valueProp,
    defaultValue,
    onValueChange,
    open: openProp,
    defaultOpen,
    onOpenChange,
    entry: entryOptions,
    hiddenText,
    readOnly,
    form,
    field,
    closesOnReset,
  } = options;
  const { announce, region } = useAnnounce();

  // --- The value, and the text that stands for it.
  const [value, setValue, resetValue] = useControllableState<T | null>({
    // `null` is a controlled picker without a value; `undefined` leaves the value to the picker.
    value: valueProp,
    defaultValue,
    onChange: onValueChange,
    name: `${name} value`,
  });

  const frameRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const mergedRef = useMemo(() => mergeRefs(ref, inputRef), [ref]);
  const buttonRef = useRef<HTMLButtonElement>(null);
  const hiddenRef = useRef<HTMLInputElement>(null);

  // Set by a press on the button for the blur it brings: that blur is the mousedown's default
  // action, in the same task. Not at pointerdown: on a touch screen (iOS) the mouse events come only
  // after the finger lifts and the wait for a second tap, some 350 ms later.
  const pressingButton = useRef(false);
  // --- Open state.
  const popover = usePopoverState<HTMLDivElement>({
    open: openProp,
    defaultOpen,
    onOpenChange,
    name: `${name} open`,
  });
  const { open, request, contentRef } = popover;

  // A popup still open when the focus leaves the picker closes, and the focus stays where the user
  // sent it. It closes a task later, when the focus has arrived: while the `focusout` is dispatched
  // the document has no focused element, and a popup that closes then would send the focus back to
  // the input.
  const leaveTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(leaveTimer.current), []);
  const closeLater = (before?: () => void) => {
    clearTimeout(leaveTimer.current);
    leaveTimer.current = setTimeout(() => {
      before?.();
      request(false);
    }, 0);
  };

  const pressTimer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(pressTimer.current), []);
  const markButtonPress = () => {
    pressingButton.current = true;
    clearTimeout(pressTimer.current);
    pressTimer.current = setTimeout(() => {
      pressingButton.current = false;
    }, 0);
  };

  const entry = useTypedEntry<T>({
    value,
    onCommit: setValue,
    textOf: entryOptions.textOf,
    // The text of the value it holds is the entry's to read; this is any other text.
    read: entryOptions.read,
    // A value that changes brings its text with it, and so does anything that writes it.
    syncKey: `${value ?? ''}|${entryOptions.syncKey}`,
    limits: entryOptions.limits,
    messages: entryOptions.messages,
    equals: entryOptions.equals,
    readOnly,
    inputRef,
    writeHidden: (next) => {
      if (hiddenRef.current) hiddenRef.current.value = hiddenText(next);
    },
    announce,
    // Focus that stays among the input, the button and the popup is no leaving. Safari does not
    // focus a pressed button: a press on a button in the Tab order (`markButtonPress`) leaves the
    // input for nowhere, the page still focused. That press opens the popup, and opening does not
    // judge text the user has not left.
    isInside: (to) =>
      !!(
        inputRef.current?.contains(to) ||
        buttonRef.current?.contains(to) ||
        contentRef.current?.contains(to) ||
        (!to && pressingButton.current)
      ),
    // Shift+Tab from the popup goes past the button and the input, and out: the popup closes as
    // when the focus leaves it forward. A press that leaves the focus nowhere is the light dismiss's.
    onLeave: (to) => {
      if (open && to) closeLater();
    },
    defaultValue,
    controlled: valueProp !== undefined,
    onReset: () => {
      resetValue(defaultValue);
      if (closesOnReset) request(false);
    },
    form,
  });
  // The message goes to the Field, which shows it unless it has an `error` of its own, or comes back
  // here to be shown under the frame.
  const ownError = useControlError(entry.message);
  const fieldProps = useFieldProps({
    id: field.id,
    invalid: field.invalid ?? (entry.message === null ? undefined : true),
    required: field.required,
    disabled: field.disabled,
    'aria-describedby': joinIds(field['aria-describedby'], ownError?.id),
    'aria-invalid': field['aria-invalid'],
  });
  const { invalid, disabled = false } = fieldProps;

  // A picker that becomes disabled while open closes, as a native control does.
  useIsoLayoutEffect(() => {
    if (disabled && open) request(false);
  }, [disabled, open, request]);

  // Focus that moves on from the popup to anything but the input or the button closes it (Tab out
  // of it; see `closeLater`). A press that leaves focus nowhere (Safari does not focus a pressed
  // button) is no leaving.
  const popupBlur = (event: FocusEvent<HTMLElement>) => {
    const to = event.relatedTarget as Node | null;
    if (!to || contentRef.current?.contains(to)) return;
    if (to === inputRef.current || buttonRef.current?.contains(to)) return;
    // Leaving from the popup is leaving the picker too: text that waited (opening does not judge it)
    // must not close the popup unseen and leave the form with a value beside "11/2".
    closeLater(entry.judge);
  };

  return {
    ...popover,
    value,
    frameRef,
    inputRef,
    mergedRef,
    buttonRef,
    hiddenRef,
    closeLater,
    entry,
    ownError,
    fieldProps,
    invalid,
    disabled,
    announce,
    region,
    markButtonPress,
    popupBlur,
  };
}
