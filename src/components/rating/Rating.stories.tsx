import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { expect, fn, userEvent, waitFor, within } from 'storybook/test';
import { realUserEvent } from '../../../.storybook/real-input';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card/Card';
import { Field } from '../field/Field';
import { Rating } from './Rating';
import type { RatingProps } from './Rating';

const meta = {
  title: 'Components/Rating',
  component: Rating,
  // The stories write each Rating out, so the controls have nothing to drive.
  args: { 'aria-label': 'Điểm' },
} satisfies Meta<typeof Rating>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The words of the mockup (S2), in Vietnamese. */
const vi = {
  labels: {
    value: (n: number, max: number, word?: string) =>
      word ? `${n} trên ${max} sao, ${word}` : `${n} trên ${max} sao`,
    readOnly: (v: number, m: number) => `Được đánh giá ${String(v).replace('.', ',')} trên ${m}`,
    noValue: 'Chưa có đánh giá',
  },
} satisfies Pick<RatingProps, 'labels'>;

const WORDS = ['Tệ', 'Tạm', 'Ổn', 'Tốt', 'Rất tốt'] as const;

/** The tag above each block of the mockup: a small muted line, as the page's own `mk-tag`. */
const tagStyle: CSSProperties = {
  margin: 0,
  color: 'var(--flg-text-muted)',
  font: '600 10px var(--flg-font-sans)',
  letterSpacing: '.06em',
  textTransform: 'uppercase',
};

function Cell({ id, tag, children }: { id: string; tag: string; children: ReactNode }) {
  return (
    <div data-testid={id} style={{ display: 'flex', flexDirection: 'column', gap: 6, minWidth: 0 }}>
      <span style={tagStyle}>{tag}</span>
      {children}
    </div>
  );
}

const starsOf = (root: Element) =>
  Array.from(root.querySelectorAll<HTMLElement>('.flg-rating-star'));
const fillOf = (star: HTMLElement) => star.style.getPropertyValue('--flg-rating-fill');
const radiosOf = (root: Element) =>
  Array.from(root.querySelectorAll<HTMLInputElement>('input.flg-rating-input'));
const checkedOf = (root: Element) => radiosOf(root).find((radio) => radio.checked) ?? null;
const labelOf = (root: Element) => root.querySelector('.flg-rating-label')?.textContent ?? null;

const HEART = (
  <svg viewBox="0 0 24 24" fill="currentColor">
    <path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" />
  </svg>
);

/**
 * S2 (a) to (h), in the card of the mockup: not rated, a value with words, the pointer over the
 * second star (the harness hovers it, through `data-visual-hover`), the keyboard focus, half a star,
 * read-only with an average, disabled, and a Field that reports an error. The widths of the text are
 * the font's, so none is asserted.
 */
export const RatingStates: Story = {
  tags: ['visual-after-play'],
  render: () => (
    <Card style={{ width: 644 }}>
      <CardHeader>
        <CardTitle>Đánh giá</CardTitle>
        <CardDescription>
          Đánh giá năm 2026 của Lê Thu Hà · điểm lead Công ty TNHH An Phát
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
            gap: '14px 24px',
          }}
        >
          <Cell id="cell-a" tag="(a) Nhập, chưa chấm">
            <Field label="Chấm điểm lead">
              <Rating {...vi} />
            </Field>
          </Cell>
          <Cell id="cell-b" tag="(b) Giá trị 4, có valueLabels">
            <Field label="Chuyên môn">
              <Rating {...vi} defaultValue={4} valueLabels={WORDS} />
            </Field>
          </Cell>
          <Cell id="cell-c" tag="(c) Giá trị 4, con trỏ ở mức 2 (xem trước)">
            <Field label="Chuyên môn">
              <Rating {...vi} defaultValue={4} valueLabels={WORDS} />
            </Field>
          </Cell>
          <Cell id="cell-d" tag="(d) Focus bàn phím (mức đang chọn)">
            <Field label="Làm việc nhóm">
              <Rating {...vi} defaultValue={4} valueLabels={WORDS} />
            </Field>
          </Cell>
          <Cell id="cell-e" tag="(e) Bước nửa, giá trị 3,5">
            <Field label="Mức độ hài lòng">
              <Rating {...vi} defaultValue={3.5} precision={0.5} />
            </Field>
          </Cell>
          <Cell id="cell-f" tag="(f) Chỉ đọc 4,3">
            <Field label="Khách hàng đánh giá">
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <Rating {...vi} readOnly value={4.3} />
                <span
                  style={{
                    font: '600 var(--flg-text-sm) var(--flg-font-sans)',
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  4,3
                </span>
                <span
                  style={{
                    marginLeft: -6,
                    color: 'var(--flg-text-muted)',
                    fontSize: 'var(--flg-text-xs)',
                  }}
                >
                  (128 đánh giá)
                </span>
              </div>
            </Field>
          </Cell>
          <Cell id="cell-g" tag="(g) Vô hiệu">
            <Field label="Đánh giá của quản lý" disabled>
              <Rating {...vi} defaultValue={3} valueLabels={WORDS} />
            </Field>
          </Cell>
          <Cell id="cell-h" tag="(h) Field báo lỗi">
            <Field label="Chấm điểm lead" required error="Vui lòng chấm điểm">
              <Rating {...vi} />
            </Field>
          </Cell>
        </div>
      </CardContent>
    </Card>
  ),
  play: async ({ canvas }) => {
    const cell = (id: string) => canvas.getByTestId(id);
    const root = (id: string) => cell(id).querySelector<HTMLElement>('.flg-rating')!;

    // (c): the pointer is over the second star, which the harness moves the real mouse to.
    starsOf(root('cell-c'))[1]!.setAttribute('data-visual-hover', '');
    // (d): the keyboard focus is on the chosen level.
    const dRadio = within(cell('cell-d')).getByRole('radio', { name: '4 trên 5 sao, Tốt' });
    dRadio.focus({ focusVisible: true });
    await expect(dRadio).toHaveFocus();

    // A star is a 28px cell with a 22px shape in it, and the stars and the word are 10px apart.
    const first = starsOf(root('cell-a'))[0]!;
    const box = first.getBoundingClientRect();
    await expect([box.width, box.height]).toEqual([28, 28]);
    const shape = first.querySelector('svg.flg-rating-shape')!.getBoundingClientRect();
    await expect([shape.width, shape.height]).toEqual([22, 22]);
    await expect(getComputedStyle(root('cell-b')).columnGap).toBe('10px');
    await expect(getComputedStyle(first.querySelector('input')!).opacity).toBe('0');

    // (b): the word of the level, in the accent text colour, semibold.
    const word = cell('cell-b').querySelector('.flg-rating-label')!;
    await expect(word.textContent).toBe('Tốt');
    await expect(getComputedStyle(word).fontWeight).toBe('600');

    // (e): the fourth star is half filled.
    const e = starsOf(root('cell-e'));
    await expect(fillOf(e[3]!)).toBe('0.5');
    await expect(fillOf(e[2]!)).toBe('1');

    // (f): an image, named for its value.
    await expect(
      within(cell('cell-f')).getByRole('img', { name: 'Được đánh giá 4,3 trên 5' }),
    ).toBeTruthy();

    // (g) is half as strong; (h) is invalid, and its error is the words of the Field.
    await expect(getComputedStyle(root('cell-g')).opacity).toBe('0.5');
    await expect(root('cell-h')).toHaveAttribute('data-invalid', '');
    await expect(cell('cell-h')).toHaveTextContent('Vui lòng chấm điểm');

    // (d): the ring is an outline in every mode (the glow of the box-shadow is not drawn in all).
    await expect(getComputedStyle(starsOf(root('cell-d'))[3]!).outlineStyle).toBe('solid');
  },
};

/**
 * S2 (i), and an `icon` of its own, which the mockup does not draw: a star cell of 22, 28 and 36px
 * with a Rating of the same minimum height, and a heart in place of the star.
 */
export const RatingSizes: Story = {
  render: () => (
    <div style={{ display: 'flex', alignItems: 'center', gap: 32 }}>
      <Rating {...vi} size="sm" defaultValue={4} aria-label="Nhỏ" />
      <Rating {...vi} size="md" defaultValue={4} aria-label="Vừa" />
      <Rating {...vi} size="lg" defaultValue={4} aria-label="Lớn" />
      <Rating {...vi} size="md" defaultValue={3} aria-label="Tim" icon={HEART} />
    </div>
  ),
  play: async ({ canvas }) => {
    const sizes = ['Nhỏ', 'Vừa', 'Lớn'];
    const expected = [22, 28, 36];
    sizes.forEach((name, index) => {
      const root = canvas.getByRole('radiogroup', { name });
      const star = getComputedStyle(starsOf(root)[0]!);
      expect([star.width, star.height]).toEqual([`${expected[index]}px`, `${expected[index]}px`]);
      expect(getComputedStyle(root).minHeight).toBe(`${expected[index]}px`);
    });
    // The icon is drawn twice in a star (empty and filled), and the star has no layer of its own.
    const heart = canvas.getByRole('radiogroup', { name: 'Tim' });
    await expect(starsOf(heart)).toHaveLength(5);
    await expect(starsOf(heart)[0]!.querySelectorAll('.flg-rating-shape')).toHaveLength(2);
    await expect(getComputedStyle(starsOf(heart)[0]!, '::after').content).toBe('none');
  },
};

const onPointerChange = fn();

/**
 * Choosing a star swells it once: what is drawn of it, and not its radio, which would lie over the
 * edge of the star before it. Nothing swells when the page shows or when a level is cleared.
 */
export const RatingPop: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ '--flg-duration-normal': '10s' } as CSSProperties}>
      <Rating {...vi} aria-label="Điểm" defaultValue={2} />
      <div data-flg-motion="lively" style={{ '--flg-duration-normal': '10s' } as CSSProperties}>
        <Rating {...vi} aria-label="Sao" defaultValue={2} />
        <Rating {...vi} aria-label="Tim" defaultValue={2} icon={HEART} />
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    const root = canvas.getByRole('radiogroup', { name: 'Điểm' });
    const star = starsOf(root)[3]!;
    // The hover and the fill of a star have transitions of their own, which are not the pop.
    const pops = () =>
      root
        .getAnimations({ subtree: true })
        .filter((animation) => !(animation instanceof CSSTransition));
    await expect(pops()).toHaveLength(0);
    await userEvent.click(radiosOf(root)[3]!);
    const shape = star.querySelector('.flg-rating-shape')!;
    const parts = pops().map((animation) => animation.effect as KeyframeEffect);
    await expect(parts.map((part) => [part.target, part.pseudoElement])).toEqual([
      [shape, null],
      [star, '::after'],
    ]);
    const hold = (animations: Animation[]) => {
      for (const animation of animations) {
        animation.pause();
        animation.effect!.updateTiming({ easing: 'linear' });
        animation.currentTime = 5000;
      }
    };
    const swells = pops();
    hold(swells);
    await expect(Number(getComputedStyle(shape).scale)).toBeCloseTo(1.175, 2);
    await expect(Number(getComputedStyle(star, '::after').scale)).toBeCloseTo(1.175, 2);
    await expect(getComputedStyle(star).scale).toBe('none');
    for (const animation of swells) animation.cancel();

    // At its largest, in lively too, a star leaves the edges of its neighbours to them.
    for (const name of ['Sao', 'Tim']) {
      const group = canvas.getByRole('radiogroup', { name });
      await userEvent.click(radiosOf(group)[3]!);
      const both = group
        .getAnimations({ subtree: true })
        .filter((animation) => !(animation instanceof CSSTransition));
      await expect(both).toHaveLength(2);
      hold(both);
      const { left, right, top, height } = starsOf(group)[3]!.getBoundingClientRect();
      const under = (x: number) => document.elementFromPoint(x, top + height / 2);
      await expect(under(left - 1)).toBe(radiosOf(group)[2]);
      await expect(under(left + 1)).toBe(radiosOf(group)[3]);
      await expect(under(right + 1)).toBe(radiosOf(group)[4]);
    }

    await userEvent.click(radiosOf(root)[3]!);
    await expect(checkedOf(root)).toBeNull();
    await expect(pops()).toHaveLength(0);
  },
};

/**
 * Half stars under the real mouse: a quarter of the way into a star is half of it, three quarters is
 * the whole of it; the stars follow the pointer and go back when it leaves; a press chooses, and a
 * second press on the chosen level clears it, with the stars showing it at once. The Rating stands
 * in the middle of the stage, so the stars would move if the word beside them changed its width.
 */
export const RatingPointerPreview: Story = {
  tags: ['no-visual'],
  render: () => (
    <Rating
      {...vi}
      aria-label="Điểm"
      precision={0.5}
      valueLabels={WORDS}
      onValueChange={onPointerChange}
    />
  ),
  play: async ({ canvas }) => {
    const real = await realUserEvent();
    if (!real) return;
    onPointerChange.mockClear();
    const root = canvas.getByRole('radiogroup', { name: 'Điểm' });
    const fourth = starsOf(root)[3]!;
    const at = (x: number) => ({ x: fourth.getBoundingClientRect().width * x, y: 14 });
    // The first star: the star under the pointer grows (scale 1.15), and a box measured with its
    // transform moves by 2px once that transition ends.
    const first = starsOf(root)[0]!;
    const left = first.getBoundingClientRect().left;

    await real.hover(fourth, { position: at(0.25) });
    await waitFor(() => expect(fillOf(starsOf(root)[3]!)).toBe('0.5'));
    // The word of 3.5 is the word of the fourth star.
    await expect(labelOf(root)).toBe('Tốt');
    await expect(fillOf(starsOf(root)[2]!)).toBe('1');
    // The word keeps the room of the longest one, so the stars, and the one under the pointer, stay
    // where they were (within a rounding of the layout: WebKit on Linux moves them by a thousandth
    // of a pixel).
    await expect(Math.abs(first.getBoundingClientRect().left - left)).toBeLessThan(0.5);

    await real.hover(fourth, { position: at(0.75) });
    await waitFor(() => expect(fillOf(starsOf(root)[3]!)).toBe('1'));

    await real.unhover(fourth);
    await waitFor(() => expect(fillOf(starsOf(root)[3]!)).toBe('0'));
    await expect(labelOf(root)).toBeNull();
    await expect(checkedOf(root)).toBeNull();

    await real.click(fourth, { position: at(0.75) });
    await waitFor(() => expect(onPointerChange).toHaveBeenLastCalledWith(4));
    await expect(checkedOf(root)!.value).toBe('4');

    // The same spot again is a second press on the chosen level: the value is cleared, and the stars
    // show that without the pointer moving.
    await real.click(fourth, { position: at(0.75) });
    await waitFor(() => expect(onPointerChange).toHaveBeenLastCalledWith(null));
    await expect(checkedOf(root)).toBeNull();
    await waitFor(() => expect(fillOf(starsOf(root)[3]!)).toBe('0'));
  },
};

const onKeyChange = fn();

/**
 * The keys of a group of radios: Tab reaches the chosen level (the first one while nothing is
 * chosen), the arrows move the choice, Space on the chosen level clears it with the focus kept, and
 * Space again chooses it. At the ends Chromium and Firefox wrap round; WebKit does not wrap a native
 * radio group, so the choice stays where it is and nothing is reported.
 */
export const RatingKeys: Story = {
  tags: ['no-visual'],
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
      <Rating {...vi} defaultValue={4} aria-label="Đã chấm" onValueChange={onKeyChange} />
      <Rating {...vi} aria-label="Chưa chấm" />
    </div>
  ),
  play: async ({ canvas }) => {
    const real = await realUserEvent();
    if (!real) return;
    onKeyChange.mockClear();
    const webkit =
      navigator.userAgent.includes('AppleWebKit') && !navigator.userAgent.includes('Chrome');
    const rated = canvas.getByRole('radiogroup', { name: 'Đã chấm' });
    const radio = (root: HTMLElement, n: number) =>
      within(root).getByRole('radio', { name: `${n} trên 5 sao` });
    const expectChosen = async (n: number) => {
      await waitFor(() => expect(checkedOf(rated)?.value).toBe(String(n)));
      await expect(radio(rated, n)).toHaveFocus();
    };

    // Tab reaches the chosen level; in a group with none chosen, the first.
    await real.tab();
    await expect(radio(rated, 4)).toHaveFocus();
    await real.tab();
    await expect(radio(canvas.getByRole('radiogroup', { name: 'Chưa chấm' }), 1)).toHaveFocus();
    await real.tab({ shift: true });
    await expect(radio(rated, 4)).toHaveFocus();

    await real.keyboard('{ArrowRight}');
    await expectChosen(5);
    await expect(onKeyChange).toHaveBeenLastCalledWith(5);
    await real.keyboard('{ArrowLeft}');
    await expectChosen(4);
    await real.keyboard('{ArrowDown}');
    await expectChosen(5);

    // Past the last star: round to the first, except in WebKit, where 5 stays chosen, not only focused.
    const calls = onKeyChange.mock.calls.length;
    await real.keyboard('{ArrowRight}');
    if (webkit) {
      await expectChosen(5);
      await expect(onKeyChange.mock.calls).toHaveLength(calls);
    } else {
      await expectChosen(1);
      await expect(onKeyChange).toHaveBeenLastCalledWith(1);
    }

    // Back to the first star (it is there already where the keys wrap).
    for (let press = 0; press < 5 && checkedOf(rated)?.value !== '1'; press += 1) {
      await real.keyboard('{ArrowLeft}');
    }
    await expectChosen(1);
    // Before the first star: round to the last, except in WebKit.
    await real.keyboard('{ArrowUp}');
    await expectChosen(webkit ? 1 : 5);

    // Space on the chosen level clears it, and the focus stays where it is.
    const chosen = checkedOf(rated)!;
    await real.keyboard(' ');
    await waitFor(() => expect(checkedOf(rated)).toBeNull());
    await expect(onKeyChange).toHaveBeenLastCalledWith(null);
    await expect(chosen).toHaveFocus();
    // Space on a level that is not chosen is the browser's: it chooses it again.
    await real.keyboard(' ');
    await waitFor(() => expect(checkedOf(rated)).toBe(chosen));
    await expect(chosen).toHaveFocus();
  },
};

function FormOfRatings() {
  const [sent, setSent] = useState('');
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        setSent(
          ['score', 'note', 'avg'].map((name) => `${name}=${String(data.get(name))}`).join(';'),
        );
      }}
    >
      <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
        <Rating {...vi} name="score" precision={0.5} defaultValue={2} aria-label="Điểm" />
        <Rating {...vi} name="note" aria-label="Ghi chú" />
        <Rating {...vi} name="avg" readOnly value={4.3} />
        <div style={{ display: 'flex', gap: 8 }}>
          <button type="submit">Gửi</button>
          <button type="reset">Đặt lại</button>
        </div>
        <output data-testid="sent">{sent}</output>
      </div>
    </form>
  );
}

/**
 * The value reaches the form as the radio's: `"4"`, `"3.5"`, nothing for a Rating not rated; a reset
 * puts it back to `defaultValue`; a read-only one with a `name` sends its value through a hidden input.
 */
export const RatingForm: Story = {
  tags: ['no-visual'],
  render: () => <FormOfRatings />,
  play: async ({ canvas }) => {
    const send = async () => {
      await userEvent.click(canvas.getByRole('button', { name: 'Gửi' }));
    };
    const sent = canvas.getByTestId('sent');

    await send();
    await waitFor(() => expect(sent).toHaveTextContent('score=2;note=null;avg=4.3'));

    await userEvent.click(
      within(canvas.getByRole('radiogroup', { name: 'Điểm' })).getByRole('radio', {
        name: '4 trên 5 sao',
      }),
    );
    await send();
    await waitFor(() => expect(sent).toHaveTextContent('score=4;note=null;avg=4.3'));

    await userEvent.click(canvas.getByRole('radio', { name: '3.5 trên 5 sao' }));
    await send();
    await waitFor(() => expect(sent).toHaveTextContent('score=3.5;note=null;avg=4.3'));

    await userEvent.click(canvas.getByRole('button', { name: 'Đặt lại' }));
    await waitFor(() =>
      expect(
        within(canvas.getByRole('radiogroup', { name: 'Điểm' })).getByRole('radio', {
          name: '2 trên 5 sao',
        }),
      ).toBeChecked(),
    );
    await send();
    await waitFor(() => expect(sent).toHaveTextContent('score=2;note=null;avg=4.3'));
  },
};
