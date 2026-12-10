import { useState } from 'react';
import type { ReactNode } from 'react';
import { DescriptionItem, InlineEdit } from '../../index';
import type { InlineEditLabels, InlineEditProps, RatingLabels, StatLabels } from '../../index';

// What the customer and the employee share: the day of the data, the words of the blocks in
// Vietnamese, and a row of a record that keeps its own value.

/**
 * The data of the example are of 14 November 2026: an app leaves `now` out, and the Timeline reads
 * the clock.
 */
export const EXAMPLE_NOW = '2026-11-14T12:00:00+07:00';
export const EXAMPLE_ZONE = 'Asia/Ho_Chi_Minh';

export const STAT_LABELS: Partial<StatLabels> = {
  increase: (amount) => `Tăng ${amount}`,
  decrease: (amount) => `Giảm ${amount}`,
  unchanged: 'Không đổi',
};

export const RATING_WORDS = ['Rất kém', 'Kém', 'Được', 'Tốt', 'Rất tốt'] as const;
export const RATING_LABELS: Partial<RatingLabels> = {
  value: (n, max, word) => (word ? `${n} trên ${max} sao, ${word}` : `${n} trên ${max} sao`),
  readOnly: (value, max) => `Được đánh giá ${String(value).replace('.', ',')} trên ${max}`,
  noValue: 'Chưa có đánh giá',
};

export const EDIT_LABELS: Partial<InlineEditLabels> = {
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

/**
 * A row of the record: an InlineEdit in a DescriptionItem. The value is kept here, as the app's
 * store would keep it, and `onSave` is where the app would send it.
 */
export function EditRow<T = string>({
  label,
  initial,
  span,
  ...props
}: Omit<InlineEditProps<T>, 'value' | 'onSave' | 'labels'> & {
  label: ReactNode;
  initial: T;
  span?: boolean;
}) {
  const [value, setValue] = useState(initial);
  return (
    <DescriptionItem label={label} span={span}>
      <InlineEdit<T> {...props} value={value} onSave={setValue} labels={EDIT_LABELS} />
    </DescriptionItem>
  );
}
