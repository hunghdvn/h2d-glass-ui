import {
  act,
  cleanup,
  createEvent,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { createRef, useState } from 'react';
import type { ReactElement } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { Field } from '../field/Field';
import { Rating } from './Rating';

const WORDS = ['Tệ', 'Tạm', 'Ổn', 'Tốt', 'Rất tốt'];

const radio = (name: string) => screen.getByRole('radio', { name });
const radios = () => screen.getAllByRole('radio') as HTMLInputElement[];
const stars = () => [
  ...document.querySelectorAll<HTMLElement>('.flg-rating-stars > .flg-rating-star'),
];
const star = (i: number) => stars()[i]!;
// The fill of every star; a star without one reads NaN, so a missing property cannot pass for 0.
const fills = () =>
  stars().map((s) => {
    const fill = s.style.getPropertyValue('--flg-rating-fill');
    return fill === '' ? Number.NaN : Number(fill);
  });
// Star `i` spans [i * width, (i + 1) * width) on the screen.
const stubStars = (width: number) =>
  stars().forEach((s, i) => {
    vi.spyOn(s, 'getBoundingClientRect').mockReturnValue({
      x: i * width,
      y: 0,
      left: i * width,
      top: 0,
      right: (i + 1) * width,
      bottom: width,
      width,
      height: width,
      toJSON: () => ({}),
    });
  });
// Fires a keydown and says whether the component took it (prevented the browser's default).
const press = (element: HTMLElement, pressed: string): boolean => {
  const event = createEvent.keyDown(element, { key: pressed, bubbles: true, cancelable: true });
  act(() => {
    fireEvent(element, event);
  });
  return event.defaultPrevented;
};
// The repeat of a held key: the same keydown, with `repeat` set.
const pressHeld = (element: HTMLElement, pressed: string): boolean => {
  const event = createEvent.keyDown(element, {
    key: pressed,
    repeat: true,
    bubbles: true,
    cancelable: true,
  });
  act(() => {
    fireEvent(element, event);
  });
  return event.defaultPrevented;
};
const said = (message: string) => `${WARN_PREFIX} ${message}`;
// React 18 warns about a layout effect in a server render, which is the test's jsdom: a real
// server has no document, and the library takes a plain effect there. Anything else still fails.
const onServer = (element: ReactElement): string => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const html = renderToString(element);
  const others = error.mock.calls.filter(
    ([message]) => !String(message).includes('useLayoutEffect does nothing on the server'),
  );
  error.mockRestore();
  expect(others).toEqual([]);
  return html;
};
const silence = () => vi.spyOn(console, 'warn').mockImplementation(() => {});

describe('Rating', () => {
  beforeEach(() => resetDevWarnings());
  afterEach(() => vi.restoreAllMocks());

  it('is a radiogroup of five stars, one native radio each, named for its level', () => {
    render(<Rating aria-label="Score" />);
    const group = screen.getByRole('radiogroup', { name: 'Score' });
    expect(group).toHaveClass('flg-rating');
    expect(group.querySelectorAll('.flg-rating-star')).toHaveLength(5);
    expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual([
      '1 out of 5 stars',
      '2 out of 5 stars',
      '3 out of 5 stars',
      '4 out of 5 stars',
      '5 out of 5 stars',
    ]);
    expect(new Set(screen.getAllByRole('radio').map((r) => r.getAttribute('name'))).size).toBe(1);
    expect(screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(false);
    expect(group.querySelector('.flg-rating-label')).toBeNull();
  });

  it('puts its ref, class, size and other props on the root, and a star shape in every star', () => {
    const ref = createRef<HTMLDivElement>();
    render(<Rating ref={ref} aria-label="Score" className="mine" data-testid="r" />);
    const group = screen.getByRole('radiogroup', { name: 'Score' });
    expect(ref.current).toBe(group);
    expect(group).toHaveClass('flg-rating', 'mine');
    expect(group).toHaveAttribute('data-testid', 'r');
    expect(group).toHaveAttribute('data-size', 'md');
    expect(group).not.toHaveAttribute('data-disabled');
    expect(group).not.toHaveAttribute('data-invalid');
    stars().forEach((s) => {
      expect(s.querySelector(':scope > svg.flg-rating-shape')).toHaveAttribute(
        'aria-hidden',
        'true',
      );
      expect(s).not.toHaveAttribute('data-icon');
    });
    radios().forEach((r) => {
      expect(r).toHaveClass('flg-rating-input');
      expect(r).not.toHaveAttribute('data-half');
    });
  });

  it('names each radio with the word of its star, and shows the word of the value', () => {
    render(<Rating aria-label="Skill" defaultValue={4} valueLabels={WORDS} />);
    expect(radio('4 out of 5 stars, Tốt')).toBeChecked();
    expect(document.querySelector('.flg-rating-label')).toHaveTextContent('Tốt');
    expect(document.querySelector('.flg-rating-label')).toHaveAttribute('aria-hidden', 'true');
    expect(fills()).toEqual([1, 1, 1, 1, 0]);
    expect(
      [...document.querySelectorAll('.flg-rating-star')].map((s) => s.hasAttribute('data-filled')),
    ).toEqual([true, true, true, true, false]);
  });

  it('has two radios a star with precision 0.5, and fills half a star for 3.5', () => {
    render(<Rating aria-label="x" precision={0.5} defaultValue={3.5} />);
    expect(screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual([
      '0.5',
      '1',
      '1.5',
      '2',
      '2.5',
      '3',
      '3.5',
      '4',
      '4.5',
      '5',
    ]);
    expect((screen.getAllByRole('radio')[6] as HTMLInputElement).checked).toBe(true);
    expect(screen.getAllByRole('radio')[6]).toHaveAttribute('data-half', 'start');
    expect(fills()).toEqual([1, 1, 1, 0.5, 0]);
    expect(radios().map((r) => r.dataset.half)).toEqual(
      Array.from({ length: 5 }, () => ['start', 'end']).flat(),
    );
    expect(radios()[7]).toHaveAccessibleName('4 out of 5 stars');
    expect(radios()[6]).toHaveAccessibleName('3.5 out of 5 stars');
  });

  it('names a half by the word of the star it is in', () => {
    render(<Rating aria-label="x" precision={0.5} valueLabels={WORDS} defaultValue={3.5} />);
    expect(radio('3.5 out of 5 stars, Tốt')).toBeChecked();
    expect(document.querySelector('.flg-rating-label')).toHaveTextContent('Tốt');
  });

  it('previews the level under the pointer and its word, and goes back when the pointer leaves', () => {
    render(<Rating aria-label="x" defaultValue={4} valueLabels={WORDS} />);
    stubStars(28);
    fireEvent.pointerMove(star(1), { pointerType: 'mouse', clientX: 40 });
    expect(fills()).toEqual([1, 1, 0, 0, 0]);
    expect(document.querySelector('.flg-rating-label')).toHaveTextContent('Tạm');
    expect(star(1)).toHaveAttribute('data-hovered');
    expect(document.querySelectorAll('[data-hovered]')).toHaveLength(1);
    expect(radio('4 out of 5 stars, Tốt')).toBeChecked();
    fireEvent.pointerLeave(document.querySelector('.flg-rating-stars')!);
    expect(fills()).toEqual([1, 1, 1, 1, 0]);
    expect(document.querySelector('[data-hovered]')).toBeNull();
  });

  it('previews half a star with precision 0.5 by where the pointer is in it', () => {
    render(<Rating aria-label="x" precision={0.5} />);
    stubStars(28);
    fireEvent.pointerMove(star(3), { pointerType: 'mouse', clientX: 84 + 10 });
    expect(fills()).toEqual([1, 1, 1, 0.5, 0]);
    expect(star(3)).toHaveAttribute('data-hovered');
    fireEvent.pointerMove(star(3), { pointerType: 'mouse', clientX: 84 + 20 });
    expect(fills()).toEqual([1, 1, 1, 1, 0]);
    expect(star(3)).toHaveAttribute('data-hovered');
  });

  it('previews nothing for touch, and nothing while disabled', () => {
    const { unmount } = render(<Rating aria-label="x" defaultValue={4} />);
    stubStars(28);
    fireEvent.pointerMove(star(1), { pointerType: 'touch', clientX: 40 });
    expect(fills()).toEqual([1, 1, 1, 1, 0]);
    expect(document.querySelector('[data-hovered]')).toBeNull();
    unmount();

    render(<Rating aria-label="x" defaultValue={4} disabled />);
    stubStars(28);
    fireEvent.pointerMove(star(1), { pointerType: 'mouse', clientX: 40 });
    expect(fills()).toEqual([1, 1, 1, 1, 0]);
    expect(document.querySelector('[data-hovered]')).toBeNull();
  });

  it('chooses a level with a press, and clears with a press on the chosen one', () => {
    const onValueChange = vi.fn();
    render(<Rating aria-label="x" defaultValue={4} onValueChange={onValueChange} />);
    fireEvent.click(radio('2 out of 5 stars'));
    fireEvent.click(radio('2 out of 5 stars'));
    expect(onValueChange.mock.calls).toEqual([[2], [null]]);
    expect(screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(false);
    expect(fills()).toEqual([0, 0, 0, 0, 0]);
  });

  it('shows a clear by the pointer at once: the preview of the star under it goes', () => {
    render(<Rating aria-label="x" defaultValue={4} valueLabels={WORDS} />);
    stubStars(28);
    fireEvent.pointerMove(star(3), { pointerType: 'mouse', clientX: 84 + 14 });
    expect(star(3)).toHaveAttribute('data-hovered');
    fireEvent.click(radio('4 out of 5 stars, Tốt'));
    expect(radios().some((r) => r.checked)).toBe(false);
    expect(fills()).toEqual([0, 0, 0, 0, 0]);
    expect(document.querySelector('.flg-rating-label')).toBeNull();
    expect(document.querySelector('[data-hovered]')).toBeNull();
    // The next move over the stars brings the preview back.
    fireEvent.pointerMove(star(1), { pointerType: 'mouse', clientX: 28 + 14 });
    expect(fills()).toEqual([1, 1, 0, 0, 0]);
    expect(document.querySelector('.flg-rating-label')).toHaveTextContent('Tạm');
  });

  it('shows a level chosen away from the pointer at once, as an arrow key does', () => {
    render(<Rating aria-label="x" defaultValue={4} valueLabels={WORDS} />);
    stubStars(28);
    fireEvent.pointerMove(star(1), { pointerType: 'mouse', clientX: 28 + 14 });
    expect(fills()).toEqual([1, 1, 0, 0, 0]);
    fireEvent.click(radio('5 out of 5 stars, Rất tốt'));
    expect(fills()).toEqual([1, 1, 1, 1, 1]);
    expect(document.querySelector('.flg-rating-label')).toHaveTextContent('Rất tốt');
    expect(document.querySelector('[data-hovered]')).toBeNull();
  });

  it('keeps the chosen level on a second press with allowClear={false}', () => {
    const onValueChange = vi.fn();
    render(
      <Rating aria-label="x" defaultValue={4} allowClear={false} onValueChange={onValueChange} />,
    );
    fireEvent.click(radio('4 out of 5 stars'));
    fireEvent.click(radio('4 out of 5 stars'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(radio('4 out of 5 stars')).toBeChecked();
    act(() => radio('4 out of 5 stars').focus());
    expect(press(radio('4 out of 5 stars'), ' ')).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('clears with Space on the chosen level, and leaves Space on another to the browser', () => {
    const onValueChange = vi.fn();
    render(<Rating aria-label="x" defaultValue={4} onValueChange={onValueChange} />);
    act(() => radio('4 out of 5 stars').focus());
    expect(press(radio('4 out of 5 stars'), ' ')).toBe(true);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(document.activeElement).toBe(radio('4 out of 5 stars'));
    expect(press(radio('2 out of 5 stars'), ' ')).toBe(false);
  });

  it('is not cleared by the click an arrow key sends to the chosen level', async () => {
    // A browser moves the choice of a radio group with the arrow keys by clicking the radio it
    // moves to, once the keydown has gone through the page. Measured: from a radio that is not
    // chosen onto the chosen one (Chromium, Firefox, WebKit), and in Firefox on a group of one star.
    const arrowClicks = (key: string, from: HTMLElement, onto: HTMLElement) => {
      const click = () => onto.click();
      document.addEventListener('keydown', click, { once: true });
      press(from, key);
    };
    const onValueChange = vi.fn();
    render(<Rating aria-label="x" defaultValue={5} onValueChange={onValueChange} />);
    act(() => radio('4 out of 5 stars').focus());
    arrowClicks('ArrowRight', radio('4 out of 5 stars'), radio('5 out of 5 stars'));
    expect(onValueChange).not.toHaveBeenCalled();
    expect(radio('5 out of 5 stars')).toBeChecked();
    arrowClicks('ArrowDown', radio('5 out of 5 stars'), radio('5 out of 5 stars'));
    expect(onValueChange).not.toHaveBeenCalled();
    // A press after the key is a press again.
    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    fireEvent.click(radio('5 out of 5 stars'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
    // The click of an arrow key onto a level that is not chosen still chooses it.
    arrowClicks('ArrowRight', radio('5 out of 5 stars'), radio('1 out of 5 stars'));
    expect(onValueChange).toHaveBeenLastCalledWith(1);
    expect(radio('1 out of 5 stars')).toBeChecked();
  });

  it('asks a controlled parent and shows what it holds', () => {
    const onValueChange = vi.fn();
    const { rerender } = render(<Rating aria-label="x" value={2} onValueChange={onValueChange} />);
    fireEvent.click(radio('4 out of 5 stars'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(4);
    expect(radio('2 out of 5 stars')).toBeChecked();
    expect(radio('4 out of 5 stars')).not.toBeChecked();
    fireEvent.click(radio('2 out of 5 stars'));
    expect(onValueChange).toHaveBeenLastCalledWith(null);
    expect(radio('2 out of 5 stars')).toBeChecked();
    rerender(<Rating aria-label="x" value={null} onValueChange={onValueChange} />);
    expect(screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(false);
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it('submits the level, "3.5" for a half, and nothing while not rated; form reaches every radio', () => {
    const first = render(
      <>
        <form id="f" />
        <Rating aria-label="x" name="score" form="f" defaultValue={4} />
      </>,
    );
    const outside = first.container.querySelector('form')!;
    radios().forEach((r) => expect(r).toHaveProperty('form', outside));
    expect(new FormData(outside).get('score')).toBe('4');
    first.unmount();

    const half = render(
      <form>
        <Rating aria-label="x" name="score" precision={0.5} defaultValue={3.5} />
      </form>,
    );
    expect(new FormData(half.container.querySelector('form')!).get('score')).toBe('3.5');
    half.unmount();

    const none = render(
      <form>
        <Rating aria-label="x" name="score" />
      </form>,
    );
    expect(new FormData(none.container.querySelector('form')!).has('score')).toBe(false);
  });

  it('goes back to its default after a form reset, uncontrolled and controlled', async () => {
    const onValueChange = vi.fn();
    const withDefault = render(
      <form>
        <Rating aria-label="x" name="score" defaultValue={4} onValueChange={onValueChange} />
      </form>,
    );
    let form = withDefault.container.querySelector('form')!;
    stubStars(28);
    fireEvent.click(radio('2 out of 5 stars'));
    fireEvent.pointerMove(star(0), { pointerType: 'mouse', clientX: 10 });
    expect(star(0)).toHaveAttribute('data-hovered');
    act(() => form.reset());
    await waitFor(() => expect(fills()).toEqual([1, 1, 1, 1, 0]));
    expect(radio('4 out of 5 stars')).toBeChecked();
    expect(radio('2 out of 5 stars')).not.toBeChecked();
    expect(document.querySelector('[data-hovered]')).toBeNull();
    expect(new FormData(form).get('score')).toBe('4');
    expect(onValueChange.mock.calls).toEqual([[2]]);
    withDefault.unmount();

    const noDefault = render(
      <form>
        <Rating aria-label="x" name="score" />
      </form>,
    );
    form = noDefault.container.querySelector('form')!;
    fireEvent.click(radio('3 out of 5 stars'));
    act(() => form.reset());
    await waitFor(() => expect(fills()).toEqual([0, 0, 0, 0, 0]));
    expect(radios().some((r) => r.checked)).toBe(false);
    expect(new FormData(form).has('score')).toBe(false);
    noDefault.unmount();

    function Held() {
      const [value, setValue] = useState<number | null>(2);
      return <Rating aria-label="x" name="score" value={value} onValueChange={setValue} />;
    }
    const controlled = render(
      <form>
        <Held />
      </form>,
    );
    form = controlled.container.querySelector('form')!;
    fireEvent.click(radio('5 out of 5 stars'));
    expect(radio('5 out of 5 stars')).toBeChecked();
    act(() => form.reset());
    await waitFor(() => expect(radio('5 out of 5 stars')).toBeChecked());
    expect(radio('2 out of 5 stars')).not.toBeChecked();
    expect(new FormData(form).get('score')).toBe('5');
  });

  // RF4
  it('takes a defaultValue off the steps as the nearest step: checked, sent and reset to it, with one warning', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const onValueChange = vi.fn();
    const { container } = render(
      <form>
        <Rating aria-label="Score" name="score" defaultValue={3.7} onValueChange={onValueChange} />
      </form>,
    );
    const form = container.querySelector('form')!;
    expect(radio('4 out of 5 stars')).toBeChecked();
    expect(new FormData(form).get('score')).toBe('4');
    expect(onValueChange).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      `${WARN_PREFIX} <Rating> defaultValue is not a multiple of precision; it is rounded to the nearest step.`,
    );
    expect(press(radio('4 out of 5 stars'), ' ')).toBe(true);
    expect(new FormData(form).has('score')).toBe(false);
    act(() => form.reset());
    await waitFor(() => expect(radio('4 out of 5 stars')).toBeChecked());
    expect(new FormData(form).get('score')).toBe('4');
    await waitFor(() => expect(fills()).toEqual([1, 1, 1, 1, 0]));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
    expect(warn).toHaveBeenCalledOnce();
  });

  // RF4
  it('shows a controlled value off the steps at the nearest step, and writes it back after a reset', async () => {
    const warn = silence();
    const onValueChange = vi.fn();
    const { container } = render(
      <form>
        <Rating aria-label="x" name="score" value={3.7} onValueChange={onValueChange} />
      </form>,
    );
    const form = container.querySelector('form')!;
    expect(radio('4 out of 5 stars')).toBeChecked();
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> value is not a multiple of precision; it is rounded to the nearest step.'),
    );
    fireEvent.click(radio('2 out of 5 stars'));
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(2);
    expect(radio('4 out of 5 stars')).toBeChecked();
    act(() => form.reset());
    await waitFor(() => expect(radio('4 out of 5 stars')).toBeChecked());
    expect(radio('2 out of 5 stars')).not.toBeChecked();
    expect(new FormData(form).get('score')).toBe('4');
  });

  // RF4
  it('reads defaultValue={0} as not rated: nothing checked or sent, no warning, and back to it on reset', async () => {
    const warn = silence();
    const { container } = render(
      <form>
        <Rating aria-label="x" name="score" defaultValue={0} />
      </form>,
    );
    const form = container.querySelector('form')!;
    expect(radios().some((r) => r.checked)).toBe(false);
    expect(new FormData(form).has('score')).toBe(false);
    expect(fills()).toEqual([0, 0, 0, 0, 0]);
    expect(warn).not.toHaveBeenCalled();
    fireEvent.click(radio('3 out of 5 stars'));
    expect(new FormData(form).get('score')).toBe('3');
    act(() => form.reset());
    await waitFor(() => expect(fills()).toEqual([0, 0, 0, 0, 0]));
    expect(radios().some((r) => r.checked)).toBe(false);
    expect(new FormData(form).has('score')).toBe(false);
    expect(warn).not.toHaveBeenCalled();
  });

  it('is named, described, required and made invalid by its Field', () => {
    render(
      <Field
        label="Chấm điểm lead"
        description="Một đến năm sao"
        error="Vui lòng chấm điểm"
        required
      >
        <Rating />
      </Field>,
    );
    const group = screen.getByRole('radiogroup', { name: 'Chấm điểm lead' });
    expect(group).toHaveAttribute('aria-required', 'true');
    expect(group).toHaveAttribute('data-invalid');
    expect(group).toHaveAccessibleDescription('Một đến năm sao Vui lòng chấm điểm');
    screen.getAllByRole('radio').forEach((r) => expect(r).toBeRequired());
  });

  it('disables every radio in a disabled Field, and a press changes nothing', () => {
    const onValueChange = vi.fn();
    render(
      <Field label="Score" disabled>
        <Rating defaultValue={2} onValueChange={onValueChange} />
      </Field>,
    );
    const group = screen.getByRole('radiogroup', { name: 'Score' });
    expect(group).toHaveAttribute('data-disabled');
    radios().forEach((r) => expect(r).toBeDisabled());
    fireEvent.click(radio('4 out of 5 stars'));
    fireEvent.click(radio('2 out of 5 stars'));
    expect(press(radio('2 out of 5 stars'), ' ')).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
    expect(radio('2 out of 5 stars')).toBeChecked();
  });

  it('is an image named for its value while read-only, with a hidden input for a name', () => {
    const { container, rerender } = render(<Rating readOnly value={4.3} name="avg" />);
    expect(screen.getByRole('img', { name: 'Rated 4.3 out of 5' })).toHaveAttribute(
      'data-readonly',
    );
    expect(screen.queryAllByRole('radio')).toHaveLength(0);
    expect(fills()).toEqual([1, 1, 1, 1, 0.3]);
    expect(container.querySelector('input[type="hidden"]')).toHaveProperty('value', '4.3');
    rerender(<Rating readOnly value={null} name="avg" labels={{ noValue: 'Chưa có đánh giá' }} />);
    expect(screen.getByRole('img', { name: 'Chưa có đánh giá' })).toBeInTheDocument();
    expect(container.querySelector('input[type="hidden"]')).toHaveProperty('value', '');
    rerender(
      <Rating
        readOnly
        value={4.3}
        labels={{ readOnly: (v, m) => `Được đánh giá ${String(v).replace('.', ',')} trên ${m}` }}
      />,
    );
    expect(screen.getByRole('img', { name: 'Được đánh giá 4,3 trên 5' })).toBeInTheDocument();
  });

  it('reads an average with at most one decimal, and hands a caller the raw value', () => {
    const { container, rerender } = render(<Rating readOnly value={13 / 3} name="avg" />);
    expect(screen.getByRole('img', { name: 'Rated 4.3 out of 5' })).toBeInTheDocument();
    expect(container.querySelector('input[type="hidden"]')).toHaveValue(String(13 / 3));
    rerender(<Rating readOnly value={4} name="avg" />);
    expect(screen.getByRole('img', { name: 'Rated 4 out of 5' })).toBeInTheDocument();
    const readOnly = vi.fn((v: number, m: number) => `${v} of ${m}`);
    rerender(<Rating readOnly value={13 / 3} name="avg" labels={{ readOnly }} />);
    expect(readOnly).toHaveBeenCalledWith(13 / 3, 5);
  });

  it('warns once when it is inside a Field but not its direct child', () => {
    const warn = silence();
    render(
      <Field label="Score">
        <div>
          <Rating aria-label="Score" />
        </div>
      </Field>,
    );
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said(
        'Rating is inside a Field but is not its direct child, so the Field cannot label it. ' +
          'Make Rating the direct child of Field.',
      ),
    );
    warn.mockClear();
    resetDevWarnings();
    cleanup();
    render(
      <Field label="Score">
        <Rating />
      </Field>,
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('is no control of a Field while read-only: no labelledby, no describedby, no word, no preview', () => {
    const warn = silence();
    render(
      <Field label="Average" description="From 128 reviews">
        <Rating readOnly value={4} valueLabels={WORDS} size="lg" className="mine" />
      </Field>,
    );
    const image = screen.getByRole('img', { name: 'Rated 4 out of 5' });
    expect(image).toHaveClass('flg-rating', 'mine');
    expect(image).toHaveAttribute('data-size', 'lg');
    expect(image).not.toHaveAttribute('aria-labelledby');
    expect(image).not.toHaveAttribute('aria-describedby');
    expect(image).not.toHaveAttribute('aria-required');
    expect(image).not.toHaveAttribute('aria-invalid');
    expect(image.querySelector('.flg-rating-label')).toBeNull();
    expect(image.querySelector('input')).toBeNull();
    stubStars(28);
    fireEvent.pointerMove(star(1), { pointerType: 'mouse', clientX: 40 });
    expect(fills()).toEqual([1, 1, 1, 1, 0]);
    expect(document.querySelector('[data-hovered]')).toBeNull();
    expect(warn).not.toHaveBeenCalled();
  });

  it('draws ten stars for max={10}', () => {
    render(<Rating aria-label="x" max={10} defaultValue={7} />);
    expect(stars()).toHaveLength(10);
    expect(radios()).toHaveLength(10);
    expect(radio('10 out of 10 stars')).not.toBeChecked();
    expect(radio('7 out of 10 stars')).toBeChecked();
  });

  it('draws five stars for a max that is not a whole number, with a warning', () => {
    const warn = silence();
    render(<Rating aria-label="x" max={2.5} />);
    expect(stars()).toHaveLength(5);
    expect(radio('5 out of 5 stars')).toBeInTheDocument();
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> max is a whole number of 1 or more; 5 is used.'),
    );
  });

  it('takes whole stars for a precision other than 1 or 0.5, with a warning', () => {
    const warn = silence();
    render(<Rating aria-label="x" precision={0.3 as never} />);
    expect(radios()).toHaveLength(5);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> precision is 1 or 0.5; 1 is used.'),
    );
  });

  it('clamps a value above max to the last star, with a warning', () => {
    const warn = silence();
    render(<Rating aria-label="x" value={7} onValueChange={() => {}} />);
    expect(radio('5 out of 5 stars')).toBeChecked();
    expect(fills()).toEqual([1, 1, 1, 1, 1]);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> value is outside the range of the stars; it is clamped into it.'),
    );
  });

  it('reads a defaultValue that is not a finite number as not rated, with a warning', () => {
    const warn = silence();
    render(<Rating aria-label="x" defaultValue={Number.NaN} />);
    expect(radios().some((r) => r.checked)).toBe(false);
    expect(fills()).toEqual([0, 0, 0, 0, 0]);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> defaultValue is not a finite number; it is read as not rated.'),
    );
  });

  it('reads a defaultValue that rounds to 0 as not rated, with the warning about steps', () => {
    const warn = silence();
    render(<Rating aria-label="x" defaultValue={0.2} />);
    expect(radios().some((r) => r.checked)).toBe(false);
    expect(fills()).toEqual([0, 0, 0, 0, 0]);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said(
        '<Rating> defaultValue is not a multiple of precision; it is rounded to the nearest step.',
      ),
    );
  });

  it('reads a value below 0 as not rated, with the warning about the range', () => {
    const warn = silence();
    render(<Rating aria-label="x" value={-1} onValueChange={() => {}} />);
    expect(radios().some((r) => r.checked)).toBe(false);
    expect(fills()).toEqual([0, 0, 0, 0, 0]);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> value is outside the range of the stars; it is clamped into it.'),
    );
  });

  it('names a read-only value of 0 as not rated, with an empty hidden input and no fill', () => {
    const warn = silence();
    const { container } = render(<Rating readOnly value={0} name="avg" />);
    expect(screen.getByRole('img', { name: 'Not rated' })).toBeInTheDocument();
    expect(container.querySelector('input[type="hidden"]')).toHaveProperty('value', '');
    expect(fills()).toEqual([0, 0, 0, 0, 0]);
    expect(warn).not.toHaveBeenCalled();
  });

  it('names a star past the end of valueLabels without a word, with a warning', () => {
    const warn = silence();
    render(<Rating aria-label="x" valueLabels={['a', 'b', 'c']} defaultValue={4} />);
    expect(radio('4 out of 5 stars')).toBeChecked();
    expect(radio('3 out of 5 stars, c')).toBeInTheDocument();
    expect(document.querySelector('.flg-rating-label')).toBeNull();
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> valueLabels does not have max words; a star past its end has no word.'),
    );
  });

  it('warns about onValueChange while read-only', () => {
    const warn = silence();
    render(<Rating readOnly value={3} onValueChange={() => {}} />);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> onValueChange is never called while readOnly.'),
    );
  });

  it('clamps a read-only value above max to full stars, with a warning', () => {
    const warn = silence();
    render(<Rating readOnly value={7} />);
    expect(screen.getByRole('img', { name: 'Rated 5 out of 5' })).toBeInTheDocument();
    expect(fills()).toEqual([1, 1, 1, 1, 1]);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> value is outside the range of the stars; it is clamped into it.'),
    );
  });

  it('uses the md size for a size it does not have, with a warning', () => {
    const warn = silence();
    render(<Rating aria-label="x" size={'xl' as never} />);
    expect(screen.getByRole('radiogroup')).toHaveAttribute('data-size', 'md');
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said("<Rating> size is 'sm', 'md' or 'lg'; 'md' is used."),
    );
  });

  it('warns about a Rating without a name', () => {
    const warn = silence();
    render(<Rating />);
    expect(warn).toHaveBeenCalledExactlyOnceWith(
      said('<Rating> needs a name: pass aria-label or aria-labelledby.'),
    );
  });

  it('draws an icon of its own twice in every star, the second one the fill', () => {
    render(<Rating aria-label="x" icon={<svg data-mine="" />} defaultValue={3} />);
    expect(document.querySelector('svg.flg-rating-shape')).toBeNull();
    stars().forEach((s) => {
      expect(s).toHaveAttribute('data-icon');
      const shapes = s.querySelectorAll(':scope > .flg-rating-shape');
      expect(shapes).toHaveLength(2);
      shapes.forEach((shape) => {
        expect(shape.tagName).toBe('SPAN');
        expect(shape).toHaveAttribute('aria-hidden', 'true');
        expect(shape.querySelector('[data-mine]')).not.toBeNull();
      });
      expect(shapes[0]).not.toHaveAttribute('data-fill');
      expect(shapes[1]).toHaveAttribute('data-fill');
    });
  });

  it('names the radios with translated labels', () => {
    render(
      <Rating
        aria-label="x"
        valueLabels={WORDS}
        labels={{
          value: (n, max, word) =>
            word ? `${n} trên ${max} sao, ${word}` : `${n} trên ${max} sao`,
        }}
      />,
    );
    expect(radio('4 trên 5 sao, Tốt')).toBeInTheDocument();
    expect(radio('1 trên 5 sao, Tệ')).toBeInTheDocument();
  });

  it('renders on a server with its value checked', () => {
    const html = onServer(<Rating aria-label="x" defaultValue={4} />);
    expect(html).toContain('role="radiogroup"');
    expect(html.match(/checked=""/g)).toHaveLength(1);
    expect(html).toContain('--flg-rating-fill:1');
  });

  it('hydrates the HTML of the server with no mismatch', async () => {
    const element: ReactElement = (
      <Rating aria-label="x" defaultValue={3.5} precision={0.5} valueLabels={WORDS} />
    );
    const host = document.createElement('div');
    host.innerHTML = onServer(element);
    document.body.append(host);
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => {});
    const recoverable = vi.fn();
    let root: ReturnType<typeof hydrateRoot> | undefined;
    // The root is the test's own, which the cleanup of Testing Library does not know about.
    onTestFinished(() => {
      act(() => root?.unmount());
      host.remove();
    });
    await act(async () => {
      root = hydrateRoot(host, element, { onRecoverableError: recoverable });
    });
    expect(consoleError).not.toHaveBeenCalled();
    expect(recoverable).not.toHaveBeenCalled();
    expect(radio('3.5 out of 5 stars, Tốt')).toBeChecked();
    expect(fills()).toEqual([1, 1, 1, 0.5, 0]);
  });
});

describe('a held Space and the form value of a read-only rating', () => {
  it('keeps a held Space from choosing the star again after it cleared it', () => {
    const onValueChange = vi.fn();
    render(<Rating aria-label="Score" defaultValue={4} onValueChange={onValueChange} />);
    const four = screen.getByRole('radio', { name: '4 out of 5 stars' });
    expect(press(four, ' ')).toBe(true);
    expect(pressHeld(four, ' ')).toBe(true);
    expect(pressHeld(four, ' ')).toBe(true);
    expect(four).not.toBeChecked();
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
    // A new press is the browser's again: Space on a star that is not chosen chooses it.
    expect(press(four, ' ')).toBe(false);
  });

  it('sends the read-only value with the form, also through the form attribute', () => {
    render(
      <>
        <form data-testid="inside">
          <Rating readOnly value={4.3} name="avg" />
        </form>
        <form id="outside" data-testid="outside" />
        <Rating readOnly value={4} name="score" form="outside" />
      </>,
    );
    expect(new FormData(screen.getByTestId('inside') as HTMLFormElement).get('avg')).toBe('4.3');
    expect(new FormData(screen.getByTestId('outside') as HTMLFormElement).get('score')).toBe('4');
  });
});
