import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { expect, fn, userEvent, waitFor } from 'storybook/test';
import { holdTimeouts, onClock } from '../../../.storybook/clock';
import { onPlatform } from '../../../.storybook/platform';
import { realUserEvent, settled } from '../../../.storybook/real-input';
import { Avatar } from '../avatar/Avatar';
import { Badge } from '../badge/Badge';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '../card/Card';
import { DatePicker } from '../date-picker/DatePicker';
import { DescriptionItem, DescriptionList } from '../description-list/DescriptionList';
import type { DescriptionListProps } from '../description-list/DescriptionList';
import { Radio } from '../radio-group/Radio';
import { RadioGroup } from '../radio-group/RadioGroup';
import { Select, SelectItem } from '../select/Select';
import { SegmentedControl } from '../segmented-control/SegmentedControl';
import { SegmentedControlItem } from '../segmented-control/SegmentedControlItem';
import { Surface } from '../surface/Surface';
import { Switch } from '../switch/Switch';
import { InlineEdit, SAVED_MS } from './InlineEdit';
import type { InlineEditEditorProps, InlineEditLabels, InlineEditProps } from './InlineEdit';

const meta = {
  title: 'Components/InlineEdit',
  component: InlineEdit,
  // Every story draws its own record; these only satisfy the required props.
  args: { value: '', onSave: fn() },
} satisfies Meta<InlineEditProps<string>>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The words of the mockup, in Vietnamese. */
const VI: Partial<InlineEditLabels> = {
  edit: 'Sửa',
  hint: ({ save, cancel }) => (
    <>
      {save} để lưu · {cancel} để huỷ
    </>
  ),
  saving: 'Đang lưu…',
  saved: 'Đã lưu',
  saveFailed: 'Không lưu được. Thử lại.',
};

/** The second of "Saved" is held while a story looks at it (`.storybook/clock.ts`). */
const hold = holdTimeouts(SAVED_MS);
/** Every `waitFor` after `hold.arm()`: its own 1000ms timer would be held. */
const HELD = { timeout: 3000 } as const;

/** A person in a value, as the mockup writes one: the Avatar no higher than the line of text. */
function Person({ initials, name }: { initials: string; name: string }) {
  return (
    <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, verticalAlign: 'top' }}>
      {/* The name is written beside it, so the Avatar is hidden. */}
      <Avatar size="sm" alt="" fallback={initials} style={{ margin: '-2.625px 0' }} />
      {name}
    </span>
  );
}

type Save<T> = (next: T) => void | Promise<void>;

/**
 * A row of the record: an InlineEdit in a DescriptionItem, its value kept in the state of the
 * story. `save` is what the app does with the value; the row shows the value once it has.
 */
function Field<T>({
  label,
  initial,
  save,
  hover = false,
  ...props
}: Omit<InlineEditProps<T>, 'value' | 'onSave' | 'labels'> & {
  label: string;
  initial: T;
  save?: Save<T> | undefined;
  /** The harness hovers this row (`data-visual-hover`). */
  hover?: boolean | undefined;
}) {
  const [value, setValue] = useState(initial);
  const onSave = (next: T) => {
    const result = save?.(next);
    if (result instanceof Promise) return result.then(() => setValue(next));
    setValue(next);
    return undefined;
  };
  return (
    <DescriptionItem label={label} data-visual-hover={hover ? '' : undefined}>
      <InlineEdit<T> {...props} value={value} onSave={onSave} labels={VI} />
    </DescriptionItem>
  );
}

interface RowProps<T> {
  initial?: T;
  save?: Save<T>;
  hover?: boolean;
}

const isEmail = (value: string) =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? undefined : 'Email không hợp lệ';
const mailto = (email: string) => <a href={`mailto:${email}`}>{email}</a>;
const tel = (phone: string) => <a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a>;
/** `2026-11-20` as the page writes it, `20/11/2026`. */
const dayMonthYear = (iso: string | null) =>
  iso === null ? '' : iso.split('-').reverse().join('/');

const STAGES = ['Tiềm năng', 'Tiếp cận', 'Đàm phán', 'Chốt'];
const NOTE = 'Ưu tiên gọi buổi sáng. Quyết định cuối do giám đốc tài chính.';

/**
 * The editors of the app, drawn by a render function. `commit` and `cancel` are taken out before
 * the rest is spread, since the control has no prop of those names, and `onValueChange` too, so
 * that the handler written on the control is the one it gets. The choice saves at once, so
 * `onValueChange` is `commit` itself.
 */
function stageEditor({
  value,
  commit,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  cancel: _cancel,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onValueChange: _change,
  ...props
}: InlineEditEditorProps<string>) {
  return (
    <Select {...props} value={value} onValueChange={commit}>
      {STAGES.map((stage) => (
        <SelectItem key={stage} value={stage}>
          {stage}
        </SelectItem>
      ))}
    </Select>
  );
}

function birthdayEditor({
  value,
  commit,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  cancel: _cancel,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onValueChange: _change,
  ...props
}: InlineEditEditorProps<string | null>) {
  return <DatePicker {...props} value={value} onValueChange={commit} locale="vi-VN" />;
}

function EmailRow({ initial = 'minhanh@anphat.vn', ...rest }: RowProps<string>) {
  return <Field label="Email" initial={initial} validate={isEmail} display={mailto} {...rest} />;
}

function PhoneRow({ initial = '0903 412 785', ...rest }: RowProps<string>) {
  return <Field label="Điện thoại" initial={initial} display={tel} {...rest} />;
}

function StageRow({ initial = 'Đàm phán', ...rest }: RowProps<string>) {
  return (
    <Field
      label="Giai đoạn"
      initial={initial}
      editor={stageEditor}
      display={(stage) => <Badge variant="accent">{stage}</Badge>}
      {...rest}
    />
  );
}

/** Read only: the user may not change the owner, so there is no button and no band. */
function OwnerRow({ hover = false }: { hover?: boolean }) {
  return (
    <DescriptionItem label="Chủ sở hữu" data-visual-hover={hover ? '' : undefined}>
      <InlineEdit
        readOnly
        value="Trần Quốc Bảo"
        onSave={() => undefined}
        display={(name) => <Person initials="TB" name={name} />}
        labels={VI}
      />
    </DescriptionItem>
  );
}

function BirthdayRow({ initial = null, ...rest }: RowProps<string | null>) {
  return (
    <Field<string | null>
      label="Ngày sinh nhật"
      initial={initial}
      placeholder="Thêm ngày sinh nhật"
      editor={birthdayEditor}
      display={dayMonthYear}
      {...rest}
    />
  );
}

function NoteRow({ initial = NOTE, ...rest }: RowProps<string>) {
  return <Field label="Ghi chú" initial={initial} editor="textarea" {...rest} />;
}

/** The contact card of E2 (a), 436px wide. */
function ContactCard({
  id,
  variant = 'divided',
  children,
}: {
  id: string;
  variant?: DescriptionListProps['variant'];
  children: ReactNode;
}) {
  return (
    <Card data-testid={id} style={{ width: 436, boxSizing: 'border-box' }}>
      <CardHeader>
        <CardTitle>Nguyễn Minh Anh</CardTitle>
        <CardDescription>Liên hệ · Công ty TNHH An Phát</CardDescription>
      </CardHeader>
      <CardContent>
        <DescriptionList variant={variant}>{children}</DescriptionList>
      </CardContent>
    </Card>
  );
}

/** A slice of the mockup: a few rows of `divided` on the glass, 436px wide. */
function Slice({ style, children, ...props }: HTMLAttributes<HTMLDivElement>) {
  return (
    <Surface
      style={{ width: 436, boxSizing: 'border-box', padding: '4px 18px', ...style }}
      {...props}
    >
      <DescriptionList>{children}</DescriptionList>
    </Surface>
  );
}

/** A column of cards and slices, 12px apart, as the mockup lays them out. */
function Column({ children }: { children: ReactNode }) {
  return <div style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>{children}</div>;
}

/** Somewhere to put the focus when a story leaves an InlineEdit. It draws nothing. */
function Away() {
  return <div tabIndex={-1} data-testid="away" style={{ outline: 'none' }} />;
}

const part = (root: Element, id: string) =>
  root.querySelector<HTMLElement>(`[data-testid="${id}"]`)!;
const itemsIn = (root: Element) =>
  Array.from(root.querySelectorAll<HTMLElement>('.flg-description-item'));
const itemOf = (root: Element, label: string) =>
  itemsIn(root).find((item) => item.querySelector('dt')!.textContent === label)!;
const editOf = (root: Element) => root.querySelector<HTMLElement>('.flg-inline-edit')!;
const buttonOf = (root: Element) =>
  root.querySelector<HTMLButtonElement>('.flg-inline-edit-button');
const savedOf = (root: Element) => root.querySelector<HTMLElement>('.flg-inline-edit-saved');
const fieldOf = (root: Element) =>
  root.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    '.flg-inline-edit-editor :is(input:not([type="hidden"]), textarea)',
  );
const css = (element: Element, pseudo?: string) => getComputedStyle(element, pseudo);
const box = (element: Element) => element.getBoundingClientRect();
/** Long enough for the task after a `focusout` in which an InlineEdit decides it was left. */
const aMoment = () => new Promise<void>((resolve) => setTimeout(resolve, 50));

/**
 * Takes the real pointer off the rows, for a play that looks at a row with no pointer over it: the
 * story files share one page, so the pointer is wherever an earlier story left it, and a row under
 * it shows its edit button and its band. It goes to the top left corner of the stage, in its
 * padding, and no row is under it then. `unhover` is not enough here: it moves the pointer to the
 * middle of the page, which can be a row of the story (the owner of InlineEditRest).
 */
async function pointerOffTheRows(canvasElement: HTMLElement) {
  const real = await realUserEvent();
  if (!real) return;
  const stage = canvasElement.querySelector<HTMLElement>('[data-testid="flg-stage"]')!;
  await real.hover(stage, { position: { x: 1, y: 1 } });
  // HELD: a story may call it after `hold.arm()`, when a 1000ms timer of waitFor would be held.
  await waitFor(() => expect(stage.querySelector('.flg-description-item:hover')).toBeNull(), HELD);
}

/** The editor's text field once the edit has opened, with the focus in it. */
async function openField(root: Element, options = HELD) {
  return waitFor(() => {
    const field = fieldOf(root);
    expect(field).toHaveFocus();
    return field!;
  }, options);
}

/** Opens the edit of a row with its button and types `text` in place of the value. */
async function retype(root: Element, text: string) {
  await userEvent.click(buttonOf(root)!);
  const field = await openField(root);
  await userEvent.clear(field);
  await userEvent.type(field, text);
  return field;
}

/**
 * E2 (a), (h), (i): the contact card at rest, the empty birthday that invites a value, and the
 * read-only owner under the pointer (the harness hovers it, through `data-visual-hover`), which
 * has no band and no button. A row that holds an InlineEdit has 4px of padding (3px on the first)
 * and a label as high as the 28px of the InlineEdit, so it is as high resting as editing.
 */
export const InlineEditRest: Story = {
  render: () => (
    <Column>
      <ContactCard id="record">
        <EmailRow />
        <PhoneRow />
        <StageRow />
        <OwnerRow />
        <BirthdayRow />
        <NoteRow />
      </ContactCard>
      <Slice data-testid="birthday">
        <BirthdayRow />
      </Slice>
      <Slice data-testid="owner">
        <OwnerRow hover />
      </Slice>
    </Column>
  ),
  play: async ({ canvasElement }) => {
    await pointerOffTheRows(canvasElement);
    const items = itemsIn(part(canvasElement, 'record'));
    await expect(items).toHaveLength(6);
    await expect(items.map((item) => css(item).paddingTop)).toEqual([
      '3px',
      '4px',
      '4px',
      '4px',
      '4px',
      '4px',
    ]);
    for (const item of items) {
      await expect(css(item).paddingBottom).toBe('4px');
      await expect(css(item.querySelector('dt')!).lineHeight).toBe('28px');
    }
    const email = editOf(items[0]!);
    await expect(css(email).minHeight).toBe('28px');
    await expect(css(email).columnGap).toBe('8px');
    const value = email.querySelector('.flg-inline-edit-value')!;
    await expect(Number.parseFloat(css(value).paddingTop)).toBeCloseTo(4.625, 1);
    const button = buttonOf(email)!;
    await expect(button).toHaveAccessibleName('Sửa Email');
    await expect(css(button).opacity).toBe('0');
    await expect([box(button).width, box(button).height]).toEqual([28, 28]);

    const invite = part(canvasElement, 'birthday').querySelector('.flg-inline-edit-invite')!;
    await expect(invite).toHaveTextContent('Thêm ngày sinh nhật');
    await expect(css(invite).columnGap).toBe('4px');
    await expect(css(invite).fontWeight).toBe('500');
    const plus = invite.querySelector('svg')!;
    await expect([box(plus).width, box(plus).height]).toEqual([14, 14]);

    // The owner is read only: no button, in the card and under the pointer.
    await expect(buttonOf(part(canvasElement, 'owner'))).toBeNull();
    await expect(buttonOf(itemOf(part(canvasElement, 'record'), 'Chủ sở hữu'))).toBeNull();
  },
};

/**
 * E2 (b), (c): the Email row under the pointer (the harness hovers it) shows its band and its
 * edit button; the edit button of the Phone row has the keyboard focus and its ring.
 */
export const InlineEditHoverFocus: Story = {
  tags: ['visual-after-play'],
  render: () => (
    <Column>
      <Slice data-testid="hover">
        <EmailRow hover />
      </Slice>
      <Slice data-testid="focus">
        <PhoneRow />
      </Slice>
    </Column>
  ),
  play: async ({ canvasElement }) => {
    const button = buttonOf(part(canvasElement, 'focus'))!;
    await expect(button).toHaveAccessibleName('Sửa Điện thoại');
    button.focus({ focusVisible: true });
    await expect(button).toHaveFocus();
    await expect(css(button).opacity).toBe('1');
    await expect(css(button).outlineStyle).toBe('solid');
  },
};

/**
 * E2 (d), (f), (g): an email that `validate` refuses (its message takes the place of the hint),
 * a phone number being saved (the field locked, a Spinner and "Đang lưu…"), and a note whose save
 * failed (the message above the hint, the draft kept, the focus back in the textarea). One page
 * has one focus, so (d) has no ring (spec phase 8, Claude's choice 23).
 */
export const InlineEditEditing: Story = {
  tags: ['visual-after-play'],
  beforeEach: onPlatform('other'),
  render: () => (
    <Column>
      <Slice data-testid="invalid">
        <EmailRow />
      </Slice>
      <Slice data-testid="saving">
        {/* A save that never ends. */}
        <PhoneRow save={() => new Promise<void>(() => undefined)} />
      </Slice>
      <Slice data-testid="failed">
        {/* A save that fails with no message of its own. */}
        <NoteRow save={() => Promise.reject(new Error())} />
      </Slice>
    </Column>
  ),
  play: async ({ canvasElement }) => {
    const invalid = part(canvasElement, 'invalid');
    await retype(invalid, 'minhanh@anphat');
    await userEvent.keyboard('{Enter}');
    await waitFor(() =>
      expect(invalid.querySelector('p.flg-field-error')).toHaveTextContent('Email không hợp lệ'),
    );

    const saving = part(canvasElement, 'saving');
    await retype(saving, '0903 412 786');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(editOf(saving)).toHaveAttribute('data-state', 'saving'));

    const failed = part(canvasElement, 'failed');
    await userEvent.click(buttonOf(failed)!);
    const note = await openField(failed);
    await userEvent.type(note, ' Gửi báo giá trước thứ Hai.', { skipClick: true });
    await userEvent.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() =>
      expect(failed.querySelector('p.flg-field-error')).toHaveTextContent(
        'Không lưu được. Thử lại.',
      ),
    );

    // (d): refused, the field marked, the message in place of the hint.
    await expect(invalid.querySelector('.flg-input')).toHaveAttribute('data-invalid');
    await expect(invalid.querySelector('.flg-inline-edit-hint')).toBeNull();
    await expect(editOf(invalid)).toHaveAttribute('data-state', 'editing');
    // (f): locked while saving.
    await expect(fieldOf(saving)).toHaveProperty('readOnly', true);
    await expect(fieldOf(saving)).toHaveValue('0903 412 786');
    const busy = saving.querySelector('.flg-inline-edit-hint')!;
    await expect(css(busy).columnGap).toBe('6px');
    await expect(busy).toHaveTextContent('Đang lưu…');
    // (g): the draft kept, the message, then the hint with its three keys.
    await expect(note).toHaveValue(`${NOTE} Gửi báo giá trước thứ Hai.`);
    await expect(box(note).height).toBe(84);
    await expect(css(note).resize).toBe('none');
    const error = failed.querySelector('p.flg-field-error')!;
    const hint = failed.querySelector('.flg-inline-edit-hint')!;
    await expect(error.nextElementSibling).toBe(hint);
    await expect(Array.from(hint.querySelectorAll('.flg-kbd'), (key) => key.textContent)).toEqual([
      'Ctrl',
      'Enter',
      'Esc',
    ]);
    await waitFor(() => expect(note).toHaveFocus());
  },
};

/**
 * E2 (e): the stage edited with a Select, its listbox open on "Đàm phán" with "Chốt" under the
 * keys. The listbox is in the top layer, over the rows below; the slice keeps 64px under them, so
 * that it ends inside the stage the harness shoots.
 */
export const InlineEditSelect: Story = {
  tags: ['visual-after-play'],
  beforeEach: onPlatform('other'),
  render: () => (
    <Slice data-testid="stage" style={{ paddingBottom: 64 }}>
      <StageRow />
      <OwnerRow />
      <BirthdayRow />
    </Slice>
  ),
  play: async ({ canvasElement }) => {
    const row = itemOf(part(canvasElement, 'stage'), 'Giai đoạn');
    await userEvent.click(buttonOf(row)!);
    const trigger = await waitFor(() => {
      const found = row.querySelector<HTMLElement>('[role="combobox"]');
      expect(found).toHaveFocus();
      return found!;
    });
    await userEvent.keyboard('{ArrowDown}');
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
    await userEvent.keyboard('{ArrowDown}');
    const listbox = row.querySelector<HTMLElement>('[role="listbox"]')!;
    const option = (name: string) =>
      Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]')).find(
        (one) => one.textContent === name,
      )!;
    await waitFor(() => expect(option('Chốt')).toHaveAttribute('data-highlighted'));
    await expect(option('Đàm phán')).toHaveAttribute('aria-selected', 'true');
    await settled(listbox);
    const stage = canvasElement.querySelector<HTMLElement>('[data-testid="flg-stage"]')!;
    const room = box(stage).bottom - Number.parseFloat(css(stage).paddingBottom);
    await expect(box(listbox).bottom, 'the listbox ends inside the stage').toBeLessThanOrEqual(
      room,
    );
  },
};

/**
 * E2 (j): the phone number just saved, by leaving the field. For the second of "Saved" the row
 * has the flash band, and "✓ Đã lưu" stands at the end of the row where the hidden edit button
 * was: the button is out of the flow then, still hidden and still in the order of Tab. The timer
 * that ends the second is held, so the shot shows it.
 */
export const InlineEditSaved: Story = {
  tags: ['visual-after-play'],
  beforeEach: [onPlatform('other'), hold.beforeEach],
  render: () => (
    <div>
      <Slice data-testid="saved">
        <PhoneRow />
      </Slice>
      <Away />
    </div>
  ),
  play: async ({ canvasElement }) => {
    await pointerOffTheRows(canvasElement);
    const slice = part(canvasElement, 'saved');
    await retype(slice, '0903 412 786');
    hold.arm();
    part(canvasElement, 'away').focus();
    const root = editOf(slice);
    await waitFor(() => expect(root).toHaveAttribute('data-saved', 'shown'), HELD);
    await expect(hold.held()).toEqual([SAVED_MS]);
    const button = buttonOf(slice)!;
    await expect(css(button).position).toBe('absolute');
    await expect(css(button).opacity).toBe('0');
    const saved = savedOf(root)!;
    await expect(saved).toHaveTextContent('Đã lưu');
    await expect(Math.abs(box(saved).right - box(root).right)).toBeLessThanOrEqual(1);
    await expect(root.querySelector('.flg-inline-edit-value')).toHaveTextContent('0903 412 786');
  },
};

/**
 * Out of the mockup: the record on `inset` (P3). A row that holds an InlineEdit has 4px of padding
 * at the top and bottom; its band is its own background, which darkens under the pointer (the
 * Email row, hovered by the harness), flashes after a save (the phone number, left for the note)
 * and stays the band of P3 while editing (the note). No item draws a `::before`.
 */
export const InlineEditInset: Story = {
  tags: ['visual-after-play'],
  beforeEach: [onPlatform('other'), hold.beforeEach],
  render: () => (
    <ContactCard id="inset" variant="inset">
      <EmailRow hover />
      <PhoneRow />
      <StageRow />
      <NoteRow />
    </ContactCard>
  ),
  play: async ({ canvasElement }) => {
    hold.arm();
    const card = part(canvasElement, 'inset');
    const phone = itemOf(card, 'Điện thoại');
    const note = itemOf(card, 'Ghi chú');
    await retype(phone, '0903 412 786');
    await userEvent.click(buttonOf(note)!);
    await waitFor(() => expect(editOf(phone)).toHaveAttribute('data-saved', 'shown'), HELD);
    await waitFor(() => expect(editOf(note)).toHaveAttribute('data-state', 'editing'), HELD);
    await openField(note);
    for (const item of itemsIn(card)) {
      await expect(css(item).padding).toBe('4px 12px');
      await expect(css(item, '::before').content).toBe('none');
    }
  },
};

/**
 * Spec phase 8 §7: a save made with the keyboard brings the focus back to the edit button, which
 * shows, with "Đã lưu" before it and never under it, and the live region says "Đã lưu"; the
 * second ends, fades and goes. A choice made with a real mouse in a Select gives the focus to the
 * button too, which shows by `:focus` though `:focus-visible` does not match. Left, the button
 * hides and leaves the flow; the row under the real pointer shows it in the flow again.
 */
export const InlineEditSavedKeyboard: Story = {
  tags: ['no-visual'],
  beforeEach: [onPlatform('other'), hold.beforeEach],
  render: () => (
    <div>
      <ContactCard id="record">
        <EmailRow />
        <StageRow />
      </ContactCard>
      <Away />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const card = part(canvasElement, 'record');
    const email = itemOf(card, 'Email');
    const root = editOf(email);
    hold.arm();
    buttonOf(email)!.focus();
    await userEvent.keyboard('{Enter}');
    const field = await openField(email);
    await userEvent.clear(field);
    await userEvent.type(field, 'minh.anh@anphat.vn');
    await userEvent.keyboard('{Enter}');
    const button = buttonOf(email)!;
    await waitFor(() => expect(button).toHaveFocus(), HELD);
    await expect(root).toHaveAttribute('data-saved', 'shown');
    await expect(css(button).opacity).toBe('1');
    await expect(css(button).position).not.toBe('absolute');
    const saved = savedOf(root)!;
    await expect(saved.nextElementSibling).toBe(button);
    await expect(box(saved).right).toBeLessThanOrEqual(box(button).left);
    await waitFor(
      () => expect(root.querySelector('[aria-live]')).toHaveTextContent('Đã lưu'),
      HELD,
    );
    await expect(hold.held()).toEqual([SAVED_MS]);
    hold.release();
    await waitFor(() => expect(root).toHaveAttribute('data-saved', 'fading'), HELD);
    await waitFor(() => expect(root).not.toHaveAttribute('data-saved'), HELD);

    const real = await realUserEvent();
    if (!real) return;
    hold.arm();
    const stage = itemOf(card, 'Giai đoạn');
    await real.click(buttonOf(stage)!);
    const trigger = await waitFor(() => {
      const found = stage.querySelector<HTMLElement>('[role="combobox"]');
      expect(found).toHaveFocus();
      return found!;
    }, HELD);
    await real.click(trigger);
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'), HELD);
    const listbox = stage.querySelector<HTMLElement>('[role="listbox"]')!;
    await settled(listbox);
    const close = Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (one) => one.textContent === 'Chốt',
    )!;
    await real.click(close);
    const stageButton = await waitFor(() => {
      const found = buttonOf(stage);
      expect(found?.matches(':focus')).toBe(true);
      return found!;
    }, HELD);
    await expect(stage.querySelector('.flg-badge')).toHaveTextContent('Chốt');
    await expect(css(stageButton).opacity).toBe('1');
    const stageSaved = savedOf(stage)!;
    await expect(stageSaved.nextElementSibling).toBe(stageButton);
    await expect(box(stageSaved).right).toBeLessThanOrEqual(box(stageButton).left);

    // Left (and not under the pointer), the button hides and leaves the flow; the row under the
    // real pointer shows it in the flow again, after "Đã lưu".
    part(canvasElement, 'away').focus();
    await real.hover(card.querySelector('.flg-card-title')!);
    await waitFor(() => expect(css(stageButton).position).toBe('absolute'), HELD);
    await expect(css(stageButton).opacity).toBe('0');
    await real.hover(stage.querySelector('dt')!);
    await waitFor(() => expect(css(stageButton).position).not.toBe('absolute'), HELD);
    await expect(css(stageButton).opacity).toBe('1');
    await expect(box(stageSaved).right).toBeLessThanOrEqual(box(stageButton).left);
  },
};

const keys = { email: fn(), note: fn(), phone: fn(), submit: fn() };
/** The save of the phone number, which the story settles when it chooses. */
let phoneSave: { resolve: () => void; reject: (error: Error) => void } | null = null;

/**
 * Layer 2 of spec phase 8 §7, with real keys: Enter saves, Esc cancels, and the focus comes back
 * to the edit button; in the textarea Enter is a new line and Ctrl+Enter saves; while a save runs
 * the field is read only and keeps the focus, and Enter and Esc do nothing; a save that ends gives
 * the focus to the button, one that fails gives it to the field with the message. The rows are in
 * a form, which no Enter of theirs submits.
 */
export const InlineEditKeys: Story = {
  tags: ['no-visual'],
  beforeEach: onPlatform('other'),
  render: () => (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        keys.submit();
      }}
    >
      <Slice data-testid="keys">
        <EmailRow save={keys.email} />
        <NoteRow save={keys.note} />
        <PhoneRow
          save={(next) => {
            keys.phone(next);
            return new Promise<void>((resolve, reject) => {
              phoneSave = { resolve, reject };
            });
          }}
        />
      </Slice>
      <button type="submit">Lưu hồ sơ</button>
    </form>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    for (const spy of Object.values(keys)) spy.mockClear();
    phoneSave = null;
    const slice = part(canvasElement, 'keys');

    // Enter saves, and the focus is back on the button.
    const email = itemOf(slice, 'Email');
    buttonOf(email)!.focus();
    await real.keyboard('{Enter}');
    await real.fill(await openField(email), 'minh.anh@anphat.vn');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(buttonOf(email)).toHaveFocus());
    await expect(keys.email).toHaveBeenCalledOnce();
    await expect(keys.email).toHaveBeenCalledWith('minh.anh@anphat.vn');
    await expect(email.querySelector('a')).toHaveTextContent('minh.anh@anphat.vn');

    // Esc cancels: nothing saved, the value as it was, the focus on the button.
    await real.keyboard('{Enter}');
    await real.fill(await openField(email), 'khac@anphat.vn');
    await real.keyboard('{Escape}');
    await waitFor(() => expect(buttonOf(email)).toHaveFocus());
    await expect(keys.email).toHaveBeenCalledOnce();
    await expect(email.querySelector('a')).toHaveTextContent('minh.anh@anphat.vn');

    // The textarea: Enter is a new line, Ctrl+Enter saves.
    const note = itemOf(slice, 'Ghi chú');
    buttonOf(note)!.focus();
    await real.keyboard('{Enter}');
    const textarea = await openField(note);
    await real.keyboard('{Enter}');
    await expect(textarea).toHaveValue(`${NOTE}\n`);
    await expect(editOf(note)).toHaveAttribute('data-state', 'editing');
    await expect(keys.note).not.toHaveBeenCalled();
    await real.keyboard('{Control>}{Enter}{/Control}');
    await waitFor(() => expect(buttonOf(note)).toHaveFocus());
    await expect(keys.note).toHaveBeenCalledOnce();
    await expect(keys.note).toHaveBeenCalledWith(`${NOTE}\n`);

    // Saving: read only, the focus kept, Enter and Esc do nothing; then the save ends.
    const phone = itemOf(slice, 'Điện thoại');
    buttonOf(phone)!.focus();
    await real.keyboard('{Enter}');
    let field = await openField(phone);
    await real.fill(field, '0903 412 786');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(editOf(phone)).toHaveAttribute('data-state', 'saving'));
    await expect(field).toHaveProperty('readOnly', true);
    await expect(field).toHaveFocus();
    await real.keyboard('{Enter}');
    await real.keyboard('{Escape}');
    await expect(editOf(phone)).toHaveAttribute('data-state', 'saving');
    await expect(field).toHaveFocus();
    await expect(keys.phone).toHaveBeenCalledOnce();
    await expect(keys.phone).toHaveBeenCalledWith('0903 412 786');
    phoneSave!.resolve();
    await waitFor(() => expect(buttonOf(phone)).toHaveFocus());
    await expect(phone.querySelector('a')).toHaveTextContent('0903 412 786');

    // A save that fails: the message, and the focus in the field with the draft.
    await real.keyboard('{Enter}');
    field = await openField(phone);
    await real.fill(field, '0903 412 787');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(editOf(phone)).toHaveAttribute('data-state', 'saving'));
    phoneSave!.reject(new Error('Mạng lỗi'));
    await waitFor(() =>
      expect(phone.querySelector('p.flg-field-error')).toHaveTextContent('Mạng lỗi'),
    );
    await waitFor(() => expect(fieldOf(phone)).toHaveFocus());
    await expect(fieldOf(phone)).toHaveValue('0903 412 787');
    await real.keyboard('{Escape}');
    await waitFor(() => expect(buttonOf(phone)).toHaveFocus());

    // No Enter of the rows submitted the form around them (RF5).
    await expect(keys.submit).not.toHaveBeenCalled();
  },
};

const popups = { stage: fn(), birthday: fn(), email: fn() };

/**
 * Layer 2 of spec phase 8 §7: an editor's own popup keeps its keys and is not leaving. In the
 * Select, Enter opens the listbox and Enter chooses, which saves once; Esc closes the listbox and
 * a second Esc cancels. The calendar of the DatePicker takes the focus into its dialog in the top
 * layer and the edit goes on; a day pressed saves it. A press outside saves the email and leaves
 * the focus where it went.
 */
export const InlineEditPopups: Story = {
  tags: ['no-visual'],
  beforeEach: [onClock(), onPlatform('other')],
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
      <Slice data-testid="popups">
        <StageRow save={popups.stage} />
        <BirthdayRow save={popups.birthday} />
        <EmailRow save={popups.email} />
      </Slice>
      <button type="button">Ngoài</button>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    for (const spy of Object.values(popups)) spy.mockClear();
    const slice = part(canvasElement, 'popups');

    const stage = itemOf(slice, 'Giai đoạn');
    buttonOf(stage)!.focus();
    await real.keyboard('{Enter}');
    const trigger = await waitFor(() => {
      const found = stage.querySelector<HTMLElement>('[role="combobox"]');
      expect(found).toHaveFocus();
      return found!;
    });
    await real.keyboard('{Enter}');
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
    await real.keyboard('{ArrowDown}');
    await real.keyboard('{Enter}');
    await waitFor(() => expect(buttonOf(stage)).toHaveFocus());
    await expect(popups.stage).toHaveBeenCalledOnce();
    await expect(popups.stage).toHaveBeenCalledWith('Chốt');
    await expect(stage.querySelector('.flg-badge')).toHaveTextContent('Chốt');

    await real.keyboard('{Enter}');
    const again = await waitFor(() => {
      const found = stage.querySelector<HTMLElement>('[role="combobox"]');
      expect(found).toHaveFocus();
      return found!;
    });
    await real.keyboard('{Enter}');
    await waitFor(() => expect(again).toHaveAttribute('aria-expanded', 'true'));
    await real.keyboard('{Escape}');
    await waitFor(() => expect(again).toHaveAttribute('aria-expanded', 'false'));
    await expect(editOf(stage)).toHaveAttribute('data-state', 'editing');
    await real.keyboard('{Escape}');
    await waitFor(() => expect(buttonOf(stage)).toHaveFocus());
    await expect(popups.stage).toHaveBeenCalledOnce();

    const birthday = itemOf(slice, 'Ngày sinh nhật');
    await real.click(buttonOf(birthday)!);
    await openField(birthday);
    await real.click(birthday.querySelector<HTMLElement>('button[aria-label="Choose date"]')!);
    const dialog = birthday.querySelector<HTMLElement>('[role="dialog"]')!;
    await waitFor(() => expect(dialog.matches(':popover-open')).toBe(true));
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true));
    await expect(editOf(birthday)).toHaveAttribute('data-state', 'editing');
    await expect(popups.birthday).not.toHaveBeenCalled();
    await real.click(dialog.querySelector<HTMLElement>('button[data-date="2026-11-20"]')!);
    await waitFor(() => expect(editOf(birthday)).toHaveAttribute('data-state', 'idle'));
    await expect(popups.birthday).toHaveBeenCalledOnce();
    await expect(popups.birthday).toHaveBeenCalledWith('2026-11-20');
    await expect(birthday.querySelector('.flg-inline-edit-value')).toHaveTextContent('20/11/2026');

    const email = itemOf(slice, 'Email');
    await real.click(buttonOf(email)!);
    const emailField = await openField(email);
    // A press on the hint, or on the message of a refused value, is a press inside: the edit goes
    // on, with the focus in the field, and nothing is saved (only a press outside is leaving).
    await real.fill(emailField, 'minh.anh@anphat.vnx');
    await real.click(email.querySelector<HTMLElement>('.flg-inline-edit-hint')!);
    await aMoment();
    await expect(editOf(email)).toHaveAttribute('data-state', 'editing');
    await expect(emailField).toHaveFocus();
    await real.fill(emailField, 'minh.anh@anphat');
    await real.keyboard('{Enter}');
    const message = await waitFor(() => {
      const found = email.querySelector<HTMLElement>('p.flg-field-error');
      expect(found).toHaveTextContent('Email không hợp lệ');
      return found!;
    });
    await real.click(message);
    await aMoment();
    await expect(editOf(email)).toHaveAttribute('data-state', 'editing');
    await expect(emailField).toHaveFocus();
    await expect(popups.email).not.toHaveBeenCalled();
    await real.fill(emailField, 'minh.anh@anphat.vn');
    const outside = canvasElement.querySelector<HTMLButtonElement>(
      'button[type="button"]:not([class])',
    )!;
    await expect(outside).toHaveTextContent('Ngoài');
    // A press that moves the focus in every engine (WebKit focuses a pressed button only on Linux).
    await userEvent.click(outside);
    await waitFor(() => expect(editOf(email)).toHaveAttribute('data-state', 'idle'));
    await expect(popups.email).toHaveBeenCalledOnce();
    await expect(popups.email).toHaveBeenCalledWith('minh.anh@anphat.vn');
    await expect(outside).toHaveFocus();

    // A date typed and left is saved by the DatePicker in its own blur, while the focus is on its
    // way out: a save made by leaving, so the focus goes where the user put it and not back to the
    // edit button. Tab passes the button of the calendar, then reaches the next row (the link of
    // its value, or its edit button where the browser's Tab skips links).
    const { server } = await import('vitest/browser');
    await real.click(buttonOf(birthday)!);
    await real.fill(await openField(birthday), '21/11/2026');
    await real.tab();
    await real.tab();
    await waitFor(() => expect(editOf(birthday)).toHaveAttribute('data-state', 'idle'));
    await expect(popups.birthday).toHaveBeenLastCalledWith('2026-11-21');
    await waitFor(() => expect(email.contains(document.activeElement)).toBe(true));
    await expect(buttonOf(birthday)).not.toHaveFocus();

    // A press elsewhere, with real input: the page renders the save before the focus moves.
    await real.click(buttonOf(birthday)!);
    await real.fill(await openField(birthday), '22/11/2026');
    await real.click(outside);
    await waitFor(() => expect(editOf(birthday)).toHaveAttribute('data-state', 'idle'));
    await expect(popups.birthday).toHaveBeenLastCalledWith('2026-11-22');
    await expect(buttonOf(birthday)).not.toHaveFocus();
    // Where a press puts the focus is the engine's: WebKit focuses a pressed button on Linux, and
    // leaves the focus on the page on Windows and macOS. Either way it is not taken back.
    if (server.browser === 'webkit') {
      await waitFor(() => expect([outside, document.body]).toContain(document.activeElement));
    } else await waitFor(() => expect(outside).toHaveFocus());

    // Text the DatePicker cannot read is not lost on leaving: the edit stays, with the message of
    // the DatePicker, and the focus goes on where the user put it.
    const saves = popups.birthday.mock.calls.length;
    await real.click(buttonOf(birthday)!);
    const dateField = await openField(birthday);
    await real.fill(dateField, '99/99/2026');
    await real.tab();
    await real.tab();
    await waitFor(() => expect(email.contains(document.activeElement)).toBe(true));
    await aMoment();
    await expect(editOf(birthday)).toHaveAttribute('data-state', 'editing');
    await expect(dateField).toHaveValue('99/99/2026');
    await expect(birthday.querySelector('p.flg-field-error')).toHaveTextContent('Invalid date');
    await expect(popups.birthday).toHaveBeenCalledTimes(saves);
  },
};

/**
 * A screen with no hover, for the rules of the InlineEdit alone: the media rules of the page that
 * hold `.flg-inline-edit` and ask for `(hover: none)` turn to `all`, and those that ask for
 * `(hover: hover)` to `not all`; the cleanup turns them back. Touch emulation would say the same
 * through the media queries, but it belongs to the page that the story files after this one share,
 * and turning it off does not bring `(hover: hover)` back on a machine with no mouse (Linux on CI;
 * see the Tabs stories). These rules are in this file's own document.
 */
function withoutHover(): () => void {
  const changed: Array<[MediaList, string]> = [];
  const visit = (rules: CSSRuleList) => {
    for (const rule of Array.from(rules)) {
      if (rule instanceof CSSMediaRule && rule.cssText.includes('flg-inline-edit')) {
        const text = rule.media.mediaText;
        const none = /\(hover:\s*none\)/.test(text);
        if (none || /\(hover:\s*hover\)/.test(text)) {
          changed.push([rule.media, text]);
          rule.media.mediaText = none ? 'all' : 'not all';
        }
      }
      if (rule instanceof CSSImportRule && rule.styleSheet) visit(rule.styleSheet.cssRules);
      else if ('cssRules' in rule) visit((rule as CSSGroupingRule).cssRules);
    }
  };
  for (const sheet of Array.from(document.styleSheets)) visit(sheet.cssRules);
  return () => {
    for (const [media, text] of changed) media.mediaText = text;
  };
}

/**
 * On a screen with no hover the edit button always shows, and after a save "Đã lưu" stands before
 * it, with the button in the flow (spec phase 8 §4.3, point DescriptionList 7).
 */
export const InlineEditTouch: Story = {
  tags: ['no-visual'],
  beforeEach: [onPlatform('other'), hold.beforeEach, withoutHover],
  render: () => (
    <Slice data-testid="touch">
      <PhoneRow />
    </Slice>
  ),
  play: async ({ canvasElement }) => {
    const slice = part(canvasElement, 'touch');
    const root = editOf(slice);
    const button = buttonOf(slice)!;
    await expect(css(button).opacity).toBe('1');
    hold.arm();
    await retype(slice, '0903 412 786');
    await userEvent.keyboard('{Enter}');
    await waitFor(() => expect(root).toHaveAttribute('data-saved', 'shown'), HELD);
    const after = buttonOf(slice)!;
    await expect(css(after).opacity).toBe('1');
    await expect(css(after).position).not.toBe('absolute');
    const saved = savedOf(root)!;
    await expect(saved.nextElementSibling).toBe(after);
    await expect(box(saved).right).toBeLessThanOrEqual(box(after).left);
  },
};

/**
 * Reduced motion (emulated, in Chromium only): no flash band after a save, and "Đã lưu" goes at
 * once when its second ends. Without it the band is the flash.
 */
export const InlineEditReducedMotion: Story = {
  tags: ['no-visual'],
  beforeEach: [onPlatform('other'), hold.beforeEach],
  render: () => (
    <div>
      <Slice data-testid="motion">
        <PhoneRow />
      </Slice>
      <Away />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const { cdp, server } = await import('vitest/browser');
    if (server.browser !== 'chromium') return;
    await pointerOffTheRows(canvasElement);
    const slice = part(canvasElement, 'motion');
    const item = itemsIn(slice)[0]!;
    const root = editOf(slice);
    const away = part(canvasElement, 'away');
    const saveByLeaving = async (text: string) => {
      await retype(slice, text);
      hold.arm();
      away.focus();
      await waitFor(() => expect(root).toHaveAttribute('data-saved', 'shown'), HELD);
    };

    await saveByLeaving('0903 412 786');
    await expect(css(item, '::before').backgroundColor).not.toBe('rgba(0, 0, 0, 0)');
    hold.release();
    await waitFor(() => expect(root).not.toHaveAttribute('data-saved'), HELD);

    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      await waitFor(() =>
        expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true),
      );
      await saveByLeaving('0903 412 787');
      await expect(css(item, '::before').backgroundColor).toBe('rgba(0, 0, 0, 0)');
      const saved = savedOf(root)!;
      await expect(saved).toHaveTextContent('Đã lưu');
      await expect(css(saved).transitionDuration).toBe('0s');
      hold.release();
      await waitFor(() => expect(root).not.toHaveAttribute('data-saved'), HELD);
    } finally {
      await session.send('Emulation.setEmulatedMedia', { features: [] });
    }
  },
};

const LONG_EMAIL = 'averyveryverylongaddressforthelistthatdoesnotbreak@lumen-example.vn';

/**
 * RF2: an email with no place to break, in a list of 324px (`divided` and `inset`) and in an
 * InlineEdit of 324px on its own. The text wraps, the Card does not scroll sideways, and the edit
 * button stays in the row; editing, the field is no wider than the value.
 */
export const InlineEditLongValue: Story = {
  tags: ['no-visual'],
  beforeEach: onPlatform('other'),
  render: () => (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: 24 }}>
      {(['divided', 'inset'] as const).map((variant) => (
        // 324px of list: 18px of content and 1px of edge on each side.
        <Card key={variant} data-testid={`long-${variant}`} style={{ width: 362 }}>
          <CardContent>
            <DescriptionList variant={variant}>
              <EmailRow initial={LONG_EMAIL} />
            </DescriptionList>
          </CardContent>
        </Card>
      ))}
      <div data-testid="long-alone" style={{ width: 324 }}>
        {/* Named by its aria-label, as in the title of a Card: the play ends editing, and axe
            finds the field named by that label itself, not by a hidden text (label-title-only). */}
        <InlineEdit
          aria-label="Email"
          value={LONG_EMAIL}
          onSave={() => undefined}
          display={mailto}
          labels={VI}
        />
      </div>
    </div>
  ),
  play: async ({ canvasElement }) => {
    for (const variant of ['divided', 'inset']) {
      const card = part(canvasElement, `long-${variant}`);
      await expect(box(card.querySelector('.flg-description-list')!).width).toBe(324);
      const item = itemsIn(card)[0]!;
      const root = editOf(item);
      const value = root.querySelector('.flg-inline-edit-value')!;
      await expect(box(value).height).toBeGreaterThan(28);
      await expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
      await expect(root.scrollWidth).toBeLessThanOrEqual(root.clientWidth);
      await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
      await expect(box(buttonOf(item)!).right).toBeLessThanOrEqual(box(item).right);

      await userEvent.click(buttonOf(item)!);
      await openField(item);
      const dd = item.querySelector('dd')!;
      await expect(box(item.querySelector('.flg-input')!).width).toBeLessThanOrEqual(box(dd).width);
      await expect(card.scrollWidth).toBeLessThanOrEqual(card.clientWidth);
      await userEvent.keyboard('{Escape}');
    }

    const alone = part(canvasElement, 'long-alone');
    const root = editOf(alone);
    await expect(box(root).width).toBe(324);
    const value = root.querySelector('.flg-inline-edit-value')!;
    await expect(value.scrollWidth).toBeLessThanOrEqual(value.clientWidth);
    await expect(box(buttonOf(alone)!).right).toBeLessThanOrEqual(box(root).right);
    await userEvent.click(buttonOf(alone)!);
    await openField(alone);
    await expect(box(alone.querySelector('.flg-input')!).width).toBeLessThanOrEqual(324);
  },
};

const pressInside = { birthday: fn(), phase: fn(), priority: fn(), verified: fn() };
const PHASES = ['Tiếp cận', 'Đàm phán', 'Chốt'];
const PRIORITIES = ['Thấp', 'Vừa', 'Cao'];

/** A SegmentedControl that saves when the edit is left, not at the press (no `commit`). */
function phaseEditor({
  value,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  commit: _commit,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  cancel: _cancel,
  onValueChange,
  ...props
}: InlineEditEditorProps<string>) {
  return (
    <SegmentedControl {...props} value={value} onValueChange={onValueChange}>
      {PHASES.map((phase) => (
        <SegmentedControlItem key={phase} value={phase}>
          {phase}
        </SegmentedControlItem>
      ))}
    </SegmentedControl>
  );
}

/**
 * A RadioGroup, saved when the edit is left. Unlike a SegmentedControl, whose radio lies over its
 * whole option, the words of each label sit beside its radio, so a press on them is on the label.
 */
function priorityEditor({
  value,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  commit: _commit,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  cancel: _cancel,
  onValueChange,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  size: _size,
  ...props
}: InlineEditEditorProps<string>) {
  return (
    <RadioGroup {...props} orientation="horizontal" value={value} onValueChange={onValueChange}>
      {PRIORITIES.map((priority) => (
        <Radio key={priority} value={priority}>
          {priority}
        </Radio>
      ))}
    </RadioGroup>
  );
}

function verifiedEditor({
  value,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  commit: _commit,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  cancel: _cancel,
  onValueChange,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  size: _size,
  ...props
}: InlineEditEditorProps<boolean>) {
  return <Switch {...props} checked={value} onCheckedChange={onValueChange} />;
}

/**
 * A press inside the editor that moves the focus nowhere is not leaving. WebKit does not focus a
 * pressed button or a native checkbox or radio, so the focus goes nowhere on each press here;
 * before the fix in useFocusLeave a task later counted that as leaving. The calendar button and
 * "Next month" of a DatePicker, the radio of a SegmentedControl, the words of a label of a
 * RadioGroup and a Switch keep the edit open; a press outside then saves it. The pressed radio, or
 * the radio of the pressed label, has the focus after the press.
 */
export const InlineEditPressInside: Story = {
  tags: ['no-visual'],
  beforeEach: [onClock(), onPlatform('other')],
  render: () => (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, alignItems: 'flex-start' }}>
      <Slice data-testid="press-inside">
        <Field<string | null>
          label="Ngày sinh nhật"
          initial={null}
          placeholder="Thêm ngày sinh nhật"
          editor={birthdayEditor}
          display={dayMonthYear}
          save={pressInside.birthday}
        />
        <Field<string>
          label="Giai đoạn"
          initial="Tiếp cận"
          editor={phaseEditor}
          save={pressInside.phase}
        />
        <Field<string>
          label="Ưu tiên"
          initial="Vừa"
          editor={priorityEditor}
          save={pressInside.priority}
        />
        <Field<boolean>
          label="Đã xác minh"
          initial={false}
          editor={verifiedEditor}
          display={(on) => (on ? 'Có' : 'Không')}
          save={pressInside.verified}
        />
      </Slice>
      <button type="button">Ngoài</button>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    for (const spy of Object.values(pressInside)) spy.mockClear();
    const slice = part(canvasElement, 'press-inside');
    const outside = canvasElement.querySelector<HTMLButtonElement>(
      'button[type="button"]:not([class])',
    )!;
    await expect(outside).toHaveTextContent('Ngoài');

    const birthday = itemOf(slice, 'Ngày sinh nhật');
    await real.click(buttonOf(birthday)!);
    await openField(birthday);
    await real.click(birthday.querySelector<HTMLElement>('button[aria-label="Choose date"]')!);
    const dialog = birthday.querySelector<HTMLElement>('[role="dialog"]')!;
    await waitFor(() => expect(dialog.matches(':popover-open')).toBe(true));
    await real.click(dialog.querySelector<HTMLElement>('button[aria-label="Next month"]')!);
    await aMoment();
    await expect(editOf(birthday)).toHaveAttribute('data-state', 'editing');
    await expect(pressInside.birthday).not.toHaveBeenCalled();
    await expect(editOf(birthday).contains(document.activeElement)).toBe(true);
    await real.click(dialog.querySelector<HTMLElement>('button[data-date="2026-12-20"]')!);
    await waitFor(() => expect(editOf(birthday)).toHaveAttribute('data-state', 'idle'));
    await expect(pressInside.birthday).toHaveBeenCalledOnce();
    await expect(pressInside.birthday).toHaveBeenCalledWith('2026-12-20');

    const phase = itemOf(slice, 'Giai đoạn');
    await real.click(buttonOf(phase)!);
    await waitFor(() => expect(editOf(phase).contains(document.activeElement)).toBe(true));
    const chot = phase.querySelector<HTMLElement>('input[value="Chốt"]')!;
    await real.click(chot.closest('label')!);
    await aMoment();
    await expect(editOf(phase)).toHaveAttribute('data-state', 'editing');
    await expect(pressInside.phase).not.toHaveBeenCalled();
    // The pressed option's radio has the focus, in WebKit too (review of PR #65).
    await expect(document.activeElement).toBe(chot);
    // WebKit does not focus the button "Ngoài": the focus after this press is not asserted.
    await real.click(outside);
    await waitFor(() => expect(editOf(phase)).toHaveAttribute('data-state', 'idle'));
    await expect(pressInside.phase).toHaveBeenCalledOnce();
    await expect(pressInside.phase).toHaveBeenCalledWith('Chốt');

    // The words of a label beside its radio: WebKit focuses nothing on the press, and the focus
    // goes to the radio of the label, not back to "Vừa" (review of PR #65).
    const priority = itemOf(slice, 'Ưu tiên');
    await real.click(buttonOf(priority)!);
    await waitFor(() => expect(editOf(priority).contains(document.activeElement)).toBe(true));
    const high = priority.querySelector<HTMLInputElement>('input[value="Cao"]')!;
    await real.click(high.closest('label')!.querySelector<HTMLElement>('.flg-radio-label')!);
    await aMoment();
    await expect(editOf(priority)).toHaveAttribute('data-state', 'editing');
    await expect(high).toBeChecked();
    await expect(pressInside.priority).not.toHaveBeenCalled();
    await expect(document.activeElement).toBe(high);
    await real.click(outside);
    await waitFor(() => expect(editOf(priority)).toHaveAttribute('data-state', 'idle'));
    await expect(pressInside.priority).toHaveBeenCalledOnce();
    await expect(pressInside.priority).toHaveBeenCalledWith('Cao');

    const verified = itemOf(slice, 'Đã xác minh');
    await real.click(buttonOf(verified)!);
    await waitFor(() => expect(editOf(verified).contains(document.activeElement)).toBe(true));
    await real.click(verified.querySelector<HTMLElement>('.flg-switch')!);
    await aMoment();
    await expect(editOf(verified)).toHaveAttribute('data-state', 'editing');
    await expect(pressInside.verified).not.toHaveBeenCalled();
    await expect(editOf(verified).contains(document.activeElement)).toBe(true);
    await real.click(outside);
    await waitFor(() => expect(editOf(verified)).toHaveAttribute('data-state', 'idle'));
    await expect(pressInside.verified).toHaveBeenCalledOnce();
    await expect(pressInside.verified).toHaveBeenCalledWith(true);
  },
};

const pressPanel = { stage: fn(), phase: fn() };

/**
 * A press on a button of the editor, inside a focusable ancestor (a Tabs panel, a Dialog). WebKit
 * focuses no pressed button: it sends the focus to the nearest focusable ancestor, which is outside
 * the InlineEdit. That is not leaving: the Select opens, the SegmentedControl keeps its edit.
 */
export const InlineEditPressInsidePanel: Story = {
  tags: ['no-visual'],
  beforeEach: [onClock(), onPlatform('other')],
  render: () => (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
    <div tabIndex={0} role="group" aria-label="Panel" data-testid="press-panel">
      <Slice style={{ paddingBottom: 64 }}>
        <Field<string>
          label="Giai đoạn"
          initial="Đàm phán"
          editor={stageEditor}
          save={pressPanel.stage}
        />
        <Field<string>
          label="Bước"
          initial="Tiếp cận"
          editor={phaseEditor}
          save={pressPanel.phase}
        />
      </Slice>
      <button type="button">Ngoài</button>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    for (const spy of Object.values(pressPanel)) spy.mockClear();
    const panel = part(canvasElement, 'press-panel');
    const outside = panel.querySelector<HTMLButtonElement>('button[type="button"]:not([class])')!;
    await expect(outside).toHaveTextContent('Ngoài');

    const stage = itemOf(panel, 'Giai đoạn');
    await real.click(buttonOf(stage)!);
    const trigger = await waitFor(() => {
      const found = stage.querySelector<HTMLElement>('[role="combobox"]');
      expect(found).toHaveFocus();
      return found!;
    });
    await real.click(trigger);
    await waitFor(() => expect(trigger).toHaveAttribute('aria-expanded', 'true'));
    await expect(editOf(stage)).toHaveAttribute('data-state', 'editing');
    const listbox = stage.querySelector<HTMLElement>('[role="listbox"]')!;
    await settled(listbox);
    const option = Array.from(listbox.querySelectorAll<HTMLElement>('[role="option"]')).find(
      (one) => one.textContent === 'Chốt',
    )!;
    await real.click(option);
    await waitFor(() => expect(editOf(stage)).toHaveAttribute('data-state', 'idle'));
    await expect(pressPanel.stage).toHaveBeenCalledOnce();
    await expect(pressPanel.stage).toHaveBeenCalledWith('Chốt');

    const phase = itemOf(panel, 'Bước');
    await real.click(buttonOf(phase)!);
    await waitFor(() => expect(editOf(phase).contains(document.activeElement)).toBe(true));
    const chot = phase.querySelector<HTMLElement>('input[value="Chốt"]')!;
    await real.click(chot.closest('label')!);
    await aMoment();
    await expect(editOf(phase)).toHaveAttribute('data-state', 'editing');
    await expect(pressPanel.phase).not.toHaveBeenCalled();
    // The pressed option's radio has the focus, not the panel nor "Tiếp cận" (review of PR #65).
    await expect(document.activeElement).toBe(chot);
    await real.click(outside);
    await waitFor(() => expect(editOf(phase)).toHaveAttribute('data-state', 'idle'));
    await expect(pressPanel.phase).toHaveBeenCalledOnce();
    await expect(pressPanel.phase).toHaveBeenCalledWith('Chốt');
  },
};
