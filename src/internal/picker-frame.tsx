import { clsx } from 'clsx';
import type {
  ButtonHTMLAttributes,
  CSSProperties,
  InputHTMLAttributes,
  ReactElement,
  ReactNode,
  Ref,
} from 'react';
import { dataAttr } from './data-attr';
import { focusInput } from './focus-input';
import { hasContent } from './has-content';

export interface PickerFrameProps {
  /** On the element around the input. */
  className?: string;
  /** On the element around the input. */
  style?: CSSProperties;
  size: 'sm' | 'md' | 'lg';
  invalid: boolean;
  disabled: boolean;
  frameRef: Ref<HTMLDivElement>;
  startContent: ReactNode;
  /** The text input's props; the frame sets its `type`, `autoComplete`, `form` and `disabled`. */
  input: InputHTMLAttributes<HTMLInputElement> & { ref: Ref<HTMLInputElement> };
  /** The button's props, its icon as `children`; the frame sets its `type`, class and `disabled`. */
  button: ButtonHTMLAttributes<HTMLButtonElement> & { ref: Ref<HTMLButtonElement> };
  hiddenRef: Ref<HTMLInputElement>;
  name: string | undefined;
  form: string | undefined;
  /** What the hidden input submits. */
  hiddenValue: string;
  error: { id: string; message: string } | null;
  region: ReactElement;
  /** The popup. */
  children: ReactNode;
}

/**
 * The frame of a picker: a text input and a button inside the frame of an Input, then the hidden
 * input that takes the value to a form, the popup, the picker's own error and its live region.
 */
export function PickerFrame(props: PickerFrameProps): ReactElement {
  const {
    className,
    style,
    size,
    invalid,
    disabled,
    frameRef,
    startContent,
    input,
    button,
    hiddenRef,
    name,
    form,
    hiddenValue,
    error,
    region,
    children,
  } = props;
  return (
    <div
      className={clsx('flg-date-picker', className)}
      style={style}
      data-size={size}
      data-invalid={dataAttr(invalid)}
      data-disabled={dataAttr(disabled)}
    >
      {/* The frame only forwards presses to the input; keyboard users reach the input directly. */}
      {/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
      <div
        ref={frameRef}
        className="flg-input"
        data-size={size}
        data-invalid={dataAttr(invalid)}
        data-disabled={dataAttr(disabled)}
        onMouseDown={focusInput}
      >
        {hasContent(startContent) ? (
          <span className="flg-input-adornment">{startContent}</span>
        ) : null}
        <input {...input} type="text" autoComplete="off" form={form} disabled={disabled} />
        <button {...button} type="button" className="flg-date-picker-button" disabled={disabled} />
      </div>
      {/* `form` goes here too: a picker outside its form submits the value there, beside the text. */}
      <input
        ref={hiddenRef}
        type="hidden"
        name={name}
        form={form}
        value={hiddenValue}
        disabled={disabled}
      />
      {children}
      {error ? (
        <p id={error.id} className="flg-field-error">
          {error.message}
        </p>
      ) : null}
      {region}
    </div>
  );
}
