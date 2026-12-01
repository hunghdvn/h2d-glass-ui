# h2d-glass-ui giai đoạn 7, Plan A: `time.ts`, ô gõ dùng chung và `TimePicker`: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `TimePicker` công khai (hình T1) trên ba phần nội bộ mới: `time.ts`, `useTypedEntry` (ô gõ tách nguyên từ DatePicker) và `checkedTime`; DatePicker dùng hook mà không đổi gì nhìn thấy được.

**Architecture:** `time.ts` là hàm thuần trên chuỗi `'HH:mm'`/`'HH:mm:ss'`, mọi chữ qua `dateTimeFormat` của `intl.ts`. `useTypedEntry` là code ô gõ của `DatePicker.tsx` dời sang, làm trước TimePicker, với test cũ của DatePicker làm chốt chặn. `TimePicker` là combobox trên khung DatePicker (focus luôn ở ô gõ). Danh sách là listbox `popover="auto"` của Select, dựng bằng `time-list.tsx`, mà Plan B dùng lại với focus ở chính danh sách.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6 browser mode, Playwright 1.63), `@floating-ui/dom` 1.8, size-limit 14.1. Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-01-h2d-glass-ui-phase-7-design.md`:
- Task 1: §3.2, §3.3 (trừ "Tháng"), §5 `time.ts`, `checkedTime`.
- Task 2: §3.5, §5 `use-typed-entry.ts`, §9 mục 2, §10 dòng tách hook.
- Task 3: §1, §3.1, §3.7, §3.8, §4.6, §5 (cảnh báo), §6.1, §6.3 "TimePicker", §7 lớp 1, §10 dòng `step` 1.
- Task 4: §3.9, §4.3 T1, §4.4, §4.5, §7 `check:dist-css`.
- Task 5: §7 lớp 2, 3, 5; §10 dòng ICU.
- Task 6: §7 test kiểu, `index.test.ts`, `check:rsc`; §8.

**Chia task:** brief đề xuất năm task; task 5 của brief được tách thành Task 5 (story) và Task 6 (gói, docs), vì hai phần có vòng test riêng và reviewer có thể nhận phần này mà từ chối phần kia. `check:use-client` vào Task 3: lệnh fail ngay khi `TimePicker.tsx` có `'use client'` mà chưa có tên trong danh sách.

## Global Constraints

- Nhánh `feat/phase-7-plan-a`, tạo từ `feat/phase-7-spec`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-7/p7a/`.
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`; không thư viện ngày giờ; không dev dependency mới.
- Giá trị là chuỗi, không `Date`: nhận `'HH:mm'` hay `'HH:mm:ss'` (giờ 00–23); viết `'HH:mm'`, `'HH:mm:ss'` khi `precision="second"`.
- Mặc định: `step` 30, `precision` `'minute'`, `locale` `'en-US'`, `size` `'md'`, `hourCycle` theo locale, placeholder `timePattern`. Chữ: `openList` và `list` "Choose time", `invalidTime` "Invalid time", `unavailableTime` "This time is not available".
- `devWarn`, không throw. Lời mới dạng `<TimePicker> …`, không chứa giá trị. Lời cũ của `checkedIso`/`checkedLimits` cho ngày không đổi.
- Theme mặc định đúng T1 (`.superpowers/mockups/pages/phase-7-time.src.html` `t1`, `.superpowers/mockups/shots/t1.png`). Không token mới, không dòng §4.9 mới.
- DatePicker không đổi API, DOM, CSS, hành vi, pixel. `DatePicker.test.tsx`, `.stories.tsx`, `.test-d.ts` không đổi một byte.
- Ngoài phạm vi: DateTimePicker, Calendar, khoảng ngày, grid, giây trong danh sách, khoảng giờ qua nửa đêm, RTL.
- CSS ở `src/styles/components/time-picker.css`, nạp ngay sau `date-picker.css`; lớp `flg-time-*`, vào `core.css`.
- Chữ trong repo bằng tiếng Anh.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi cùng lệnh với `--project unit-react18`. `unit-react18` chỉ nhận `*.test.tsx`: test `.ts` chỉ chạy ở `unit`. Script: `--project scripts`.
- Story: một thư mục, một project, một trình duyệt mỗi lần: `pnpm vitest run --project storybook-light --browser=chromium <thư mục>`, rồi `firefox`, `webkit`, rồi ba lần với `storybook-dark` ("sáu lần chạy story"). Không chạy cả bộ.
- Lệnh có trình duyệt: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw`; không cài trình duyệt.
- Không `pnpm test:fixtures`; không dùng hay kill cổng 5173, 4173, 5174, 4174. Không ghi ảnh chuẩn ở máy.
- Được chạy: `typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:package`, `check:contrast`, `check:docs-tables`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR.

## Review Focus

1. **Giá trị có giây từ backend** (`'08:30:00'` của cột `time`, `'08:30:15'`), `precision="minute"`: chữ `08:30`; focus, rời, Enter không đổi giá trị, không gọi `onValueChange`, input ẩn giữ chuỗi; ✓ ở 08:30 chỉ khi giây là `00` (Task 3, RF1).
2. **Trong Dialog modal:** Esc thứ nhất chỉ đóng danh sách (focus ở ô gõ, Dialog mở), Esc thứ hai đóng Dialog (Task 5, `InADialog`).
3. **Cha controlled từ chối giờ** (giờ kết thúc trước giờ bắt đầu): dòng vừa chọn hay giờ vừa gõ về chữ của giá trị cha sau một task (Task 3, RF3).
4. **Bộ gõ đang soạn** (Telex trên macOS, tiếng Nhật, Hàn): ↓, ↑, Enter khi soạn không mở, không dời, không chọn (Task 3, RF4).
5. **`min`, `max`, `step` đổi khi đang mở** (ô "đến" có `min` theo ô "từ"): dòng bàn phím giữ theo giờ nếu còn, không thì bỏ; `aria-activedescendant` không trỏ vào option không có (Task 3, RF5).

---

### Task 1: `time.ts` và `checkedTime`

**Files:**
- Create: `src/internal/time.ts`, `src/internal/time.test.ts`, `src/internal/date-props.test.ts`
- Modify: `src/internal/date-props.ts`

**Interfaces:**
- Consumes: `dateTimeFormat` (`intl.ts`), `devWarn`, `checkedIso`, `compareIso`.
- Produces (`time.ts`):
  - `type HourCycle = 'h12' | 'h23'`; `type TimePrecision = 'minute' | 'second'`; `interface TimeOptions { hourCycle: HourCycle; precision: TimePrecision }`
  - `isIsoTime(value: unknown): value is string`; `timeToSeconds(time: string): number`; `secondsToTime(seconds: number, precision: TimePrecision): string`
  - `compareTime(a: string, b: string): -1 | 0 | 1` (theo giây); `canonicalTime(time: string): string`
  - `hourCycleOf(locale: string, given?: HourCycle): HourCycle`
  - `formatTime(time: string, locale: string, options: TimeOptions): string`
  - `timeParts(time: string, locale: string, hourCycle: HourCycle): { clock: string; period: string | null; periodFirst: boolean }` (luôn giờ:phút)
  - `timePattern(locale: string, options: TimeOptions): string`
  - `parseTime(text: string, locale: string, options: { precision: TimePrecision }): string | null`
  - `timeSlots(options: { step: number; min?: string | undefined; max?: string | undefined }): string[]` (`'HH:mm'`)
  - `nearestSlot(slots: readonly string[], time: string): number` (`-1` khi rỗng)
  - `interface TimeLimits { min?: string | undefined; max?: string | undefined; isTimeUnavailable?: ((time: string) => boolean) | undefined }`; `isTimeUnavailableIn(time: string, limits: TimeLimits): boolean`
- Produces (`date-props.ts`): `checkedTime(component: string, name: string, value: string | null | undefined): string | undefined`; `checkedLimits(component, minProp, maxProp, kind: 'date' | 'time' = 'date')`.

- [ ] **Step 1: Viết test**

`time.test.ts`. `P(text, locale = 'en-US', precision = 'minute')` là `parseTime`; `F(time, locale, hc = hourCycleOf(locale), precision = 'minute')` là `formatTime`; `n(s)` là `s.replace(/\s/gu, ' ')`.

```ts
expect(['00:00', '23:59', '23:59:59', '08:30'].every(isIsoTime)).toBe(true);
expect(['24:00', '8:30', '08:60', '08:30:60', '08:30:5', 830, null].some(isIsoTime)).toBe(false);
expect([timeToSeconds('08:30:15'), secondsToTime(30615, 'minute'), secondsToTime(30615, 'second')])
  .toEqual([30615, '08:30', '08:30:15']);
expect([compareTime('08:30', '08:30:00'), compareTime('08:30', '08:31')]).toEqual([0, -1]);
expect(['08:30:00', '08:30:15', '08:30'].map(canonicalTime)).toEqual(['08:30', '08:30:15', '08:30']);

for (const l of ['vi-VN', 'en-GB', 'de-DE', 'ja-JP', 'sv-SE', 'fr-CA']) expect(hourCycleOf(l)).toBe('h23');
for (const l of ['en-US', 'ko-KR']) expect(hourCycleOf(l)).toBe('h12');
expect(hourCycleOf('en-US', 'h23')).toBe('h23');

expect([F('14:30', 'vi-VN'), F('08:30', 'vi-VN'), F('14:30', 'en-GB'), F('14:30', 'de-DE'), F('14:30', 'sv-SE')])
  .toEqual(['14:30', '08:30', '14:30', '14:30', '14:30']);
expect([n(F('14:30', 'en-US')), n(F('08:30', 'en-US')), F('14:30', 'ja-JP', 'h12'),
  n(F('14:30', 'ko-KR')), n(F('14:30', 'fr-CA'))]).toEqual(['2:30 PM', '8:30 AM', '午後2:30', '오후 2:30', '14 h 30']);
expect([F('14:30:15', 'vi-VN', 'h23', 'second'), n(F('14:30:15', 'en-US', 'h12', 'second')), F('14:30:15', 'vi-VN')])
  .toEqual(['14:30:15', '2:30:15 PM', '14:30']);

expect(timeParts('08:30', 'en-US', 'h12')).toEqual({ clock: '8:30', period: 'AM', periodFirst: false });
expect(timeParts('14:30', 'ko-KR', 'h12')).toEqual({ clock: '2:30', period: '오후', periodFirst: true });
expect(timeParts('08:30', 'vi-VN', 'h23')).toEqual({ clock: '08:30', period: null, periodFirst: false });

const T = (l: string, hc = hourCycleOf(l), p: TimePrecision = 'minute') => n(timePattern(l, { hourCycle: hc, precision: p }));
expect([T('vi-VN'), T('en-US'), T('fr-CA'), T('vi-VN', 'h23', 'second'), T('ja-JP', 'h12')])
  .toEqual(['hh:mm', 'hh:mm AM', 'hh h mm', 'hh:mm:ss', '午前hh:mm']);

const reads: Array<[string, string, string?, TimePrecision?]> = [
  ['14:30', '14:30'], ['1430', '14:30'], ['14h30', '14:30'], ['14h', '14:00'], ['2:30 pm', '14:30'],
  ['2:30p', '14:30'], ['2p', '14:00'], ['9', '09:00'], ['930', '09:30'], ['14.30', '14:30'],
  ['2:30', '02:30'], ['12 am', '00:00'], ['12pm', '12:00'], ['2:30\u202fPM', '14:30'], ['  14 : 30 ', '14:30'],
  ['14 h 30', '14:30', 'fr-CA'], ['2:30 CH', '14:30', 'vi-VN'], ['午後2:30', '14:30', 'ja-JP'],
  ['PM 2:30', '14:30', 'ko-KR'], ['오후 2:30', '14:30', 'ko-KR'],
  ['14:30:15', '14:30'], ['14:30:15', '14:30:15', 'en-US', 'second'], ['143015', '14:30'],
  ['143015', '14:30:15', 'en-US', 'second'], ['14:30', '14:30:00', 'en-US', 'second'],
];
for (const [text, time, l, p] of reads) expect(P(text, l, p)).toBe(time);
for (const text of ['25:00', '24:00', '14:60', '13 pm', '0 am', '14:5', '12345', 'abc', '', 'pm']) expect(P(text)).toBeNull();

for (const l of ['vi-VN', 'en-US', 'en-GB', 'de-DE', 'ja-JP', 'ko-KR', 'fr-CA', 'sv-SE'])
  for (const hc of ['h12', 'h23'] as const)
    for (let m = 0; m < 1440; m += 1) {
      const t = secondsToTime(m * 60, 'minute');
      expect(P(F(t, l, hc), l)).toBe(t);
    }

const day = timeSlots({ step: 30, min: '06:00', max: '22:00' });
expect([timeSlots({ step: 30 }).length, timeSlots({ step: 30 }).at(-1), day.length, day[0], day.at(-1)])
  .toEqual([48, '23:30', 33, '06:00', '22:00']);
expect(timeSlots({ step: 30, max: '01:00' })).toEqual(['00:00', '00:30', '01:00']);
const odd = timeSlots({ step: 45, min: '08:15' });
expect([odd.slice(0, 3), odd.length, odd.at(-1)]).toEqual([['08:15', '09:00', '09:45'], 21, '23:15']);
expect([timeSlots({ step: 1 }).length, timeSlots({ step: 30, min: '06:00:30' })[0]]).toEqual([1440, '06:01']);
expect([nearestSlot(day, '08:31'), nearestSlot(day, '08:45'), nearestSlot(day, '05:00'), nearestSlot(day, '23:00'),
  nearestSlot([], '08:00')]).toEqual([5, 5, 0, 32, -1]);

expect([isTimeUnavailableIn('05:30', { min: '06:00' }), isTimeUnavailableIn('22:30', { max: '22:00' }),
  isTimeUnavailableIn('12:00', { isTimeUnavailable: (t) => t === '12:00' }),
  isTimeUnavailableIn('22:00', { min: '06:00', max: '22:00' })]).toEqual([true, true, true, false]);
```

`date-props.test.ts` (`console.warn` bị spy, `resetDevWarnings()` trước mỗi test):
- `checkedTime('TimePicker', 'value', '8:30')` → `undefined`, cảnh báo `` `${WARN_PREFIX} <TimePicker> value is not a time written HH:mm or HH:mm:ss; it is ignored.` ``; `'08:30'`, `'08:30:00'` trả nguyên; `null`, `undefined` → `undefined`, không cảnh báo.
- `checkedLimits('TimePicker', '22:00', '06:00', 'time')` → hai `undefined`, cảnh báo `` `${WARN_PREFIX} <TimePicker> min is after max; both are ignored. A range that passes midnight is not supported.` ``; `('07:00', 'soon', 'time')` → `{ min: '07:00', max: undefined }` và lời của `checkedTime` cho `max`.
- `checkedLimits('DatePicker', '2026-12-01', '2026-11-01')` vẫn ra đúng lời cũ `DatePicker: min (2026-12-01) is after max (2026-11-01); both are ignored.`

- [ ] **Step 2: Chạy, thấy fail**

Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/time.test.ts src/internal/date-props.test.ts`
Expected: FAIL: thiếu `./time`, thiếu `checkedTime`.

- [ ] **Step 3: Viết `time.ts`, sửa `date-props.ts`**

- `formatTime`: `{ hour: h23 ? '2-digit' : 'numeric', minute: '2-digit', second: precision === 'second' ? '2-digit' : undefined, hourCycle, timeZone: 'UTC', calendar: 'gregory', numberingSystem: 'latn' }` trên `Date.UTC(2026, 0, 1) + timeToSeconds(time) * 1000`. `timeParts` dùng `formatToParts` của bộ đó (phút): `clock` nối các phần từ phần số đầu tới phần số cuối; `period` là phần `dayPeriod`; `periodFirst` khi nó đứng trước `hour`.
- `hourCycleOf`: `given` thắng; không có thì `resolvedOptions().hourCycle` của `{ hour: 'numeric', timeZone: 'UTC' }`; `h11` → `h12`, `h24` và `undefined` → `h23`.
- `timePattern`: chữ của `00:00` (hay `00:00:00`), các dãy chữ số lần lượt thành `hh`, `mm`, `ss`.
- `parseTime` theo bảy bước của §3.3, với hai điểm chữ ký không quyết:
  - Chuẩn hoá: mọi dãy `\s` (gồm U+202F, U+00A0) thành một dấu cách, bỏ hai đầu, `toLocaleLowerCase(locale)`. Chữ buổi của locale (`dayPeriod` của 01:00 và 13:00, `h12`) chuẩn hoá cùng cách.
  - Ứng viên buổi (của locale, `a.m.`, `p.m.`, `am`, `pm`, `a`, `p`) thử ở đầu rồi ở cuối, dài trước. Phần số khớp một trong ba mẫu: `^\d{1,6}$` (độ dài 5 bị từ chối); `^(\d{1,2})(?:\s?[:.h]\s?|\s)(\d{2})(?:(?:\s?[:.h]\s?|\s)(\d{2}))?$`; `^(\d{1,2})\s?h$`.
- `timeSlots`: theo phút, từ `min` (giây khác 0 thì từ phút tròn kế tiếp; không có thì 00:00), bước `step`, tới `max` tính cả đầu (không có thì 23:59). `nearestSlot`: khoảng cách giây nhỏ nhất, bằng nhau thì chỉ số nhỏ hơn.
- `checkedTime` như `checkedIso` với `isIsoTime`. `checkedLimits(..., 'time')` đọc bằng `checkedTime`, so bằng `compareTime`; nhánh `'date'` không đổi.

- [ ] **Step 4: Chạy, thấy qua.** Run: như Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/internal/time.ts src/internal/time.test.ts src/internal/date-props.ts src/internal/date-props.test.ts
git commit -m "feat(internal): read, write and list wall-clock times

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: `useTypedEntry`, tách từ DatePicker

**Files:**
- Create: `src/internal/use-typed-entry.ts`, `src/internal/use-typed-entry.test.tsx`
- Modify: `src/components/date-picker/DatePicker.tsx`

**Interfaces:**
- Consumes: `useWriteOnCommit`, `useIsoLayoutEffect`, `useFormReset`, `hasModifier`, `isComposing`.
- Produces (Plan B, C dựa vào):

```ts
export type EntryFault = 'invalid' | 'unavailable' | 'incomplete';
export type EntryReading<T> = { value: T | null } | { fault: EntryFault };

export interface UseTypedEntryOptions<T> {
  value: T | null;
  onCommit: (value: T | null) => void; // a committed value that differs from `value`
  textOf: (value: T | null) => string;
  read: (text: string) => EntryReading<T>; // non-empty text that is not the text of `value`
  syncKey: string; // changes whenever the text must follow the value
  limits: readonly unknown[]; // what `read` depends on; same length on every render
  messages: { invalid: string; unavailable: string; incomplete?: string };
  readOnly: boolean;
  inputRef: RefObject<HTMLInputElement | null>;
  writeHidden: (value: T | null) => void; // on Enter, before React renders
  announce: (text: string) => void;
  isInside: (to: Node | null) => boolean; // focus that went there has not left the control
  onLeave?: ((to: Node | null) => void) | undefined; // after a real leave was judged
  defaultValue: T | null;
  controlled: boolean;
  onReset: () => void; // puts the value back on a form reset
  form?: string | undefined;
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
  commit: (value: T | null) => void; // a value chosen in the popup
  judge: () => void;
  readPending: () => T | null; // commits readable text, leaves other text unjudged; the value held after
  clearFault: () => void;
}
export function useTypedEntry<T>(options: UseTypedEntryOptions<T>): TypedEntry<T>;
```

`commit` và giá trị trả về của `readPending` thêm vào danh sách §5: chọn ngày trong popup phải qua `commit` của hook (bỏ lời báo, resync), và TimePicker cần giá trị vừa đọc để đặt dòng bàn phím trong cùng sự kiện mở.

- [ ] **Step 1: Viết test của hook**

Harness: `useControllableState<string | null>` (prop `value` cho chế độ controlled); `textOf = (v) => (v === null ? '' : v.padStart(3, '0'))`; `read` nhận `/^\d{1,3}$/` thành `String(Number(text))`, `{ fault: 'unavailable' }` khi số đó có trong prop `blocked`, còn lại `{ fault: 'invalid' }`; `messages = { invalid: 'Bad', unavailable: 'Taken' }`. DOM: `<form>`, input text (`inputProps`), một `<button>` (trong `isInside`), input ẩn `name="n"`, `<output>{message}</output>`. `document.hasFocus` mock trả `true`.

1. `shows the text of the value and follows a new syncKey, dropping the fault`: `defaultValue '7'` → `'007'`; gõ `'x'`, rời; rerender `syncKey` khác → `'007'`, `<output>` rỗng.
2. `commits readable text on leave and writes it back; keeps other text with its message`: `'42'` → `onValueChange('42')`, `'042'`; `'x'` → `<output>` `'Bad'`, chữ `'x'`, `input.validationMessage === 'Bad'`.
3. `announces a message once for the same text, and again after an edit`.
4. `does not judge the text of the value it holds`: controlled `'7'`, `blocked=['7']`, rời → không fault, không `onValueChange`.
5. `commits on Enter, writing the hidden input before a render, and puts it back a task after a refusing parent`: controlled, `onValueChange` không làm gì; gõ `'5'`, Enter → `hidden.value === '5'` ngay sau keydown; sau một task `hidden.value` và chữ về giá trị cũ. Enter với `'x'` → `defaultPrevented`.
6. `judges a stored fault again when a limit changes, and settles with an inline limit`: `'9'` với `blocked=['9']` → `'Taken'`; rerender nhiều lần với `blocked={['9']}` mới → `announce`, `onValueChange` không được gọi thêm; rerender `blocked=[]` → `onValueChange('9')`, `<output>` rỗng.
7. `ignores a leave into isInside and one to another window`: blur sang nút → không judge; `hasFocus` trả `false`, blur không `relatedTarget` → không judge; `onLeave` chỉ được gọi sau lần rời thật.
8. `resets to the default on a form reset and clears the fault`: `form.reset()`, một task → `'007'`, `<output>` rỗng, `onReset` một lần.
9. `readPending commits readable text, leaves other text unjudged and returns the value held`: `'3'` → trả `'3'`; `'x'` → trả `'3'`, không fault.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/use-typed-entry.test.tsx`. Expected: FAIL: thiếu `./use-typed-entry`.

- [ ] **Step 3: Viết hook**

Dời nguyên các phần đọc chữ của `DatePicker.tsx`, giữ comment: `fault`, `text` và hiệu ứng `syncKey`, `latestValue`, `read`, `lastFaulty`, `clearFault`, `refuse`, resync, `commit`, xét lại (dòng 145–278, trừ `useControlError`, `useFieldProps`, `checkedLimits`, `useControllableState`); `handleChange`; nhánh Enter của `handleKeyDown`; `judge`; phần kiểm của `handleLeave`; `useFormReset`; hiệu ứng `setCustomValidity`. Chỗ khác bản gốc:
- `onBlur`: `isInside(to)` → về; `!to && !document.hasFocus()` → về; `judge()`; `onLeave?.(to)`. DatePicker đưa `!to && pressingButton.current` vào `isInside`: cả ba điều kiện đều `return` trước `judge` như bản gốc, nên thứ tự mới không đổi hành vi.
- Xét lại: deps `[fault, text, readOnly, ...limits]`, kèm `// eslint-disable-next-line react-hooks/exhaustive-deps -- the caller's limits are the dependency list`.
- Enter: `writeHidden(reading.value)`, rồi `setTimeout(() => writeHidden(latestValue.current), 0)`.
- Reset: `clearFault(); onReset(); setText(textOf(controlled ? latestValue.current : defaultValue))`.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2, rồi với `--project unit-react18`. Expected: PASS (9).

- [ ] **Step 5: Commit**

```bash
git add src/internal/use-typed-entry.ts src/internal/use-typed-entry.test.tsx
git commit -m "feat(internal): useTypedEntry, the typed text of a date or time input

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: DatePicker gọi hook**

Thứ tự: `useAnnounce`, `useControllableState`, `useTypedEntry`, `useControlError(entry.message)`, `useFieldProps`. Options:
- `syncKey` là `` `${value ?? ''}|${locale}` ``; `limits` là `[min, max, isDateUnavailable]`; `messages` lấy từ `labels` với mặc định cũ.
- `isInside` là `!!(inputRef.current?.contains(to) || buttonRef.current?.contains(to) || contentRef.current?.contains(to) || (!to && pressingButton.current))`.
- `onLeave: (to) => { if (open && to) closeLater(); }`; `onReset: () => resetValue(defaultDate)`; `controlled: valueProp !== undefined`.

`openCalendar` gọi `entry.readPending()`; `handlePopupClick` gọi `entry.commit(date)`; `handlePopupBlur` gọi `closeLater(entry.judge)`; `handleKeyDown` giữ Alt+↓ rồi gọi `entry.inputProps.onKeyDown`; nút lịch `onBlur={entry.inputProps.onBlur}`. JSX không đổi.

- [ ] **Step 7: Chốt chặn**

Run:
1. `git diff --exit-code feat/phase-7-spec -- src/components/date-picker/DatePicker.test.tsx src/components/date-picker/DatePicker.stories.tsx src/components/date-picker/DatePicker.test-d.ts`
2. Unit (hai project): `src/components/date-picker src/components/data-grid/DataGrid.filter-ranges.test.tsx src/components/data-grid/DataGrid.controls-words.test.tsx` (grid vẽ DatePicker trong ô lọc).
3. Sáu lần chạy story của `src/components/date-picker`.
4. `pnpm typecheck && pnpm lint`

Expected: không diff, mọi test PASS. Test cũ fail thì sửa hook hay DatePicker, không sửa test. Ảnh chuẩn của DatePicker được kiểm ở CI.

- [ ] **Step 8: Commit**

```bash
git add src/components/date-picker/DatePicker.tsx
git commit -m "refactor(date-picker): read the typed text through useTypedEntry

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: `ClockIcon`, `time-list.tsx`, `TimePicker`

**Files:**
- Create: `src/components/time-picker/TimePicker.tsx`, `src/components/time-picker/time-list.tsx`, `src/components/time-picker/TimePicker.test.tsx`
- Modify: `src/internal/icons.tsx`, `src/internal/icons.test.tsx`, `scripts/check-use-client.ts`

**Interfaces:**
- Consumes: Task 1, Task 2; các primitive mà DatePicker dùng; `CheckIcon`.
- Produces:
  - `ClockIcon(props: SVGProps<SVGSVGElement>)`: `strokeIcon`, `<circle cx="12" cy="12" r="10" />`, `<path d="M12 6v6l4 2" />`.
  - `time-list.tsx` (không `'use client'`): `interface TimeListProps extends HTMLAttributes<HTMLDivElement> { id: string; slots: readonly string[]; value: string | null; active: string | null; locale: string; hourCycle: HourCycle; isUnavailable: (slot: string) => boolean; onChoose: (slot: string) => void }`; `TimeList = forwardRef<HTMLDivElement, TimeListProps>` (`<div role="listbox" {...rest}>` và các dòng); `timeOptionId(listId: string, slot: string): string` = `` `${listId}-${slot.replace(':', '')}` ``; `centerRow(list: HTMLElement, slot: string): void`; `revealRow(list: HTMLElement, slot: string): void`. `active` là giờ, không phải chỉ số.
  - `TimePicker`, `TimePickerProps` (`interface … extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'size' | 'min' | 'max' | 'step'>`, các prop của §6.3, `className`, `style`), `TimePickerLabels`.

**Quyết định spec để ngỏ:**
- **Dòng:** `<div role="option" id={timeOptionId(id, slot)} data-time={slot} aria-selected aria-disabled data-highlighted class="flg-menu-item flg-select-option flg-time-option" aria-label={formatTime(slot, locale, { hourCycle, precision: 'minute' })}>`. Con: `span.flg-menu-item-icon[aria-hidden]` (`CheckIcon` khi `timeToSeconds(slot) === timeToSeconds(value)`), rồi `span.flg-time-option-clock`, `span.flg-time-option-period` theo `periodFirst` (không có span buổi ở `h23`). Hai span là con trực tiếp của dòng flex, như DOM của T1. `aria-label` có vì hai span liền nhau sẽ đọc thành "8:30AM".
- **Dòng bàn phím khi mở:**

  | Mở bằng | Giá trị có trong danh sách | Giá trị lệch bước | Không giá trị |
  |---|---|---|---|
  | ↓ / ↑ | dòng của giá trị | `nearestSlot` | dòng đầu / dòng cuối |
  | nút, Alt+↓, `defaultOpen`, `open` | không có | không có | không có |

  Hàng thứ hai đọc "Alt+↓ và nút không đặt dòng nào" của §6.3 cho cả khi có giá trị, theo "(hay dòng ✓)" của câu cuộn và T1 (d) (✓ ở 8:30 AM, không dòng nào được tô). ↓/↑ khi đang mở mà chưa có dòng bàn phím (sau khi gõ) cũng theo bảng.
- **Cuộn:** trong `onPlaced` của `useFloating`, `centerRow` dòng bàn phím, không có thì dòng ✓, rồi dòng `nearestSlot(value)`; không giá trị thì `scrollTop` 0. `centerRow`: `list.scrollTop = row.offsetTop + row.offsetHeight / 2 - list.clientHeight / 2` (trình duyệt kẹp; T1 ra 14). Phím dời dòng: `revealRow` (`scrollIntoView({ block: 'nearest' })`).
- **Enter khi mở:** dòng không bị khoá thì `preventDefault`, chọn, đóng. Dòng bị khoá: `preventDefault`, không làm gì. Không có dòng: `preventDefault`, chốt chữ như Enter khi đóng (đọc được thì thành giá trị, không đọc được thì lời báo), rồi `request(false)`; form **không** được gửi khi danh sách đang mở, như Combobox (Claude chốt khi duyệt plan: spec §6.3 "đọc chữ như Enter khi đóng" là về việc đọc chữ, không về việc gửi form). Enter lần nữa khi đã đóng thì gửi như DatePicker.
- **Tab khi mở:** `request(false)`, không `preventDefault`. **Esc:** không bao giờ `preventDefault`.
- **Rời ô:** `isInside` gồm ô gõ, nút, danh sách; `onLeave: (to) => { if (open && to) closeLater(); }` (một task sau, như DatePicker).
- **Danh sách đổi khi đang mở:** layout effect trên `slots.join()`: `active` không còn trong `slots` thì thành `null`.
- **Định vị:** `useFloating({ reference: () => frameRef.current, side: 'bottom', align: 'start', offset: 6, maxHeight: 312, matchWidth: true, onPlaced })`; `usePopover(..., { restoreFocusTo: () => inputRef.current })`.
- **Hook:** `syncKey` là `` `${value ?? ''}|${locale}|${hourCycle}|${precision}` ``; `limits` là `[min, max, isTimeUnavailable]`. `read`: `parseTime`; `null` → `invalid`; `isTimeUnavailableIn` → `unavailable`; còn lại là giá trị. `onReset: () => { resetValue(defaultTime); request(false); }`.
- **Chọn:** giá trị là `slot`, hay `` `${slot}:00` `` khi `precision="second"`; `entry.commit`, `request(false)`; không làm gì khi chỉ đọc. `isTimeUnavailable` nhận giờ ở đúng dạng của giá trị.
- **Prop sai:** `step` không phải số nguyên 1–1440 → 30, lời `<TimePicker> step is a whole number of minutes from 1 to 1440; 30 is used.`; `hourCycle` lạ → theo locale, `<TimePicker> hourCycle is 'h12' or 'h23'; the one of the locale is used.`; `precision` lạ → `'minute'`, `<TimePicker> precision is 'minute' or 'second'; 'minute' is used.`
- **DOM:** khối "Cấu trúc (T1)" của §6.3. Danh sách luôn có trong DOM (`aria-controls` trỏ vào nó), dòng chỉ khi mở (`slots={open ? slots : []}`). Danh sách và nút `onMouseDown` gọi `preventDefault`. Mở luôn qua `openList(how: 'down' | 'up' | 'plain')`: không làm gì khi `disabled` hay `readOnly`; `entry.readPending()`; đặt `active` theo bảng với giá trị nó trả; `request(true)`. Nút: `useTriggerPress(open, (wasOpen) => (wasOpen ? request(false) : openList('plain')))`. Trở thành `disabled` khi mở thì đóng.

- [ ] **Step 1: Viết test**

`icons.test.tsx`: `ClockIcon pins its shapes` (`viewBox` `'0 0 24 24'`, `aria-hidden`, `circle` 12/12/10, `d` là `['M12 6v6l4 2']`).

`TimePicker.test.tsx` dựng như `DatePicker.test.tsx` (stub popover, `hasFocus` mock, `resetDevWarnings`). Helper: `input()` (`getByRole('combobox')`), `button()` (tên "Choose time"), `list()`, `option(t)` (`[data-time="t"]`), `active()` (`[data-highlighted]`), `key`, `type`, `leave`, `aTaskLater`, `n`. Khung `TP` có `aria-label="Start"`. Mọi lời cảnh báo so đúng từng chữ, có `WARN_PREFIX`.

Mỗi `describe` dưới đây là một nhóm test; tên test viết sau dấu hai chấm của từng ý, giá trị là của assertion.
- **Markup:**
  - `renders the text, the hidden value and no rows on the server`: `renderToString`, `vi-VN`, `'14:30'` → ô gõ `'14:30'`, `role="combobox"`, `aria-expanded="false"`, input ẩn `'14:30'`, không `.flg-time-option`; `en-US` → `n(value) === '2:30 PM'`.
  - `is a frame with a combobox and a clock button out of the Tab order`: gốc `.flg-date-picker.flg-time-picker[data-size="md"]`; ô gõ `aria-autocomplete="none"`, `autocomplete="off"`, `aria-controls` = id danh sách; nút `tabindex="-1"`, `aria-haspopup="listbox"`, `circle[r="10"]`; `fireEvent.mouseDown` trên nút và danh sách trả `false`; danh sách `popover="auto"`, lớp `flg-surface flg-menu flg-select-listbox flg-time-list`, tên "Choose time".
  - `takes the pattern of the locale as its placeholder, unless one is given`: `'hh:mm'`, `'hh:mm AM'` (`en-US`), `'hh:mm:ss'` (giây). Thêm `takes every word from labels` và `sends ref, id, required, aria-* and HTML props to the input; className and style to the root`.
- **Danh sách:**
  - `lists the times of step from min to max and checks the value`: `vi-VN`, 06:00–22:00, `08:30` → 33 dòng `'06:00'`…`'22:00'`, chỉ 08:30 `aria-selected="true"` có `svg`, không span buổi.
  - `writes en-US rows as clock then period, and ko-KR with the period first`: tên `'8:30 AM'`, clock `'8:30'`, rồi period `'AM'`; `ko-KR` `'오후'` trước `'2:30'`.
  - `counts from min with an odd step, and lists 1440 rows at step 1`: `step={45} min="08:15"` → `08:15, 09:00, 09:45`…, 21 dòng.
  - `keeps the rows isTimeUnavailable locks, and does not choose them`: `aria-disabled="true"`; bấm → không `onValueChange`, vẫn mở.
  - `lists minutes with precision second and chooses :00`: bấm 09:00 → `'09:00:00'`, input ẩn `'09:00:00'`.
- **Mở:**
  - `puts the keyboard row by the table`: mỗi ô của bảng, kiểm `active()` và `aria-activedescendant` (= `option(t).id`, hay không có); ô gõ và nút `aria-expanded="true"`.
  - `opens on the nearest time for a value off the step, the earlier on a tie, with no row checked`: `08:31` và `08:45` → 08:30.
  - `reads typed text before opening, without judging text it cannot read`: `'1430'`, ↓ → `onValueChange('14:30')`, `active()` 14:30; `'abc'`, ↓ → mở, không lời báo.
  - `asks a controlling parent instead of opening`: `open={false}`, bấm nút → `onOpenChange(true)`, vẫn đóng.
  - `opens nothing while read-only or disabled, and closes when it becomes disabled`: nút `aria-disabled="true"` khi chỉ đọc.
- **Phím khi mở**, một test cho mỗi dòng của bảng phím §6.3, với các giá trị:
  - ↓/↑ dừng ở hai đầu; Home, End.
  - Enter ở 09:00 trong `<form onSubmit={submit}>` → `'09:00'`, đóng, `submit` không được gọi.
  - Enter trên dòng bị khoá → không gì.
  - Alt+↓, `'1015'`, Enter trong `<form onSubmit={submit}>` → `'10:15'`, đóng, `submit` không được gọi; Enter lần nữa → `submit` được gọi.
  - ↓, gõ `'0945'` → không `data-highlighted`, không `aria-activedescendant`; Enter → `'09:45'`.
  - Alt+↑ giữ chữ; `'7'`, Tab → đóng, `leave()` → `'07:00'`.
  - `fireEvent.keyDown(input(), { key: 'Escape' })` trả `true`, mở hay đóng.
- **Con trỏ:**
  - `chooses a row on a press and closes, with the focus kept in the input`.
  - `moves nothing when the pointer goes over a row`: `pointerMove`, `mouseEnter` trên 10:00 khi dòng bàn phím là 09:00 → vẫn 09:00.
- **Gõ:**
  - `reads every typed form on leave and writes it back in the locale`: `'1430'` → `'14:30'`, `'14h'` → `'14:00'`, `'9'` → `'09:00'` (`vi-VN`); `'2p'` → `'2:00 PM'`/`'14:00'`, `'2:30'` → `'2:30 AM'`/`'02:30'` (`en-US`).
  - `keeps a typed time off the step, and follows a value the parent changes without reporting it`: `'08:31'`; rerender `value="10:00"` → chữ `'10:00'`, không `onValueChange`.
  - `says "Invalid time" and "This time is not available", keeping text and value`: `'25:70'`; `'05:30'` với `min="06:00"`; `'12:00'` bị khoá.
- **Form, Field:**
  - `submits HH:mm, HH:mm:ss at second precision, and '' without a value; form goes on both inputs`.
  - `resets to defaultValue, drops the message and closes`.
  - `disables the input, the button and the hidden input together`.
  - `takes label, description, required and disabled from a Field, and gives it its message`: tên "Start", mô tả trong `aria-describedby`, không `p.flg-field-error` riêng.
- **Cảnh báo dev** (so đúng từng chữ, có `WARN_PREFIX`):
  - `ignores a value, defaultValue, min or max that is no time`: lời của `checkedTime` cho bốn tên; `value="8:30"` cho TimePicker controlled rỗng.
  - `ignores min after max`: lời của Task 1; 48 dòng.
  - `uses 30 for a bad step`: `0`, `1.5`, `1441`, `NaN`; 48 dòng.
  - `uses the defaults for an unknown hourCycle or precision`: `'h24'`, `'hour'`.

Review Focus:
- RF1 `keeps a value with seconds under minute precision`: `defaultValue="08:30:00"` → chữ `'08:30'`, input ẩn `'08:30:00'`, 08:30 có ✓; `leave()`, Enter → không `onValueChange`, input ẩn `'08:30:00'`. `'08:30:15'` → không dòng nào có ✓; ↓ → `active()` 08:30.
- RF3 `puts the text back a task after a controlled parent refuses a row or a typed time`: `value="09:00" onValueChange={() => {}}`; bấm 10:00, `aTaskLater()` → chữ và input ẩn `'09:00'`; gõ `'1100'`, `leave()`, một task → `'09:00'`.
- RF4 `leaves keys to an input method while it composes`: `key('ArrowDown', { isComposing: true })` → đóng; mở, `key('Enter', { isComposing: true })` → vẫn mở, không `onValueChange`; `key('ArrowDown', { keyCode: 229 })` → `active()` không đổi.
- RF5 `keeps the keyboard row by its time when the rows change while open`: End (23:30), rerender `max="12:00"` → không `data-highlighted`, không `aria-activedescendant`, rồi ↓ → 00:00; ở 08:30, rerender `step={15}` → vẫn 08:30.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/time-picker src/internal/icons.test.tsx`. Expected: FAIL: thiếu `./TimePicker`, thiếu `ClockIcon`.

- [ ] **Step 3: `ClockIcon`, `time-list.tsx`, `TimePicker.tsx`** theo Interfaces và các quyết định trên. Thêm `'src/components/time-picker/TimePicker.tsx'` vào `CLIENT_MODULES` (`scripts/check-use-client.ts`), sau DatePicker.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2, rồi `--project unit-react18`; rồi `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client`. Expected: PASS; `check:use-client` đếm thêm một module client.

- [ ] **Step 5: Commit**

```bash
git add src/internal/icons.tsx src/internal/icons.test.tsx src/components/time-picker/TimePicker.tsx src/components/time-picker/time-list.tsx src/components/time-picker/TimePicker.test.tsx scripts/check-use-client.ts
git commit -m "feat(time-picker): a combobox that reads typed times and lists them

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: CSS, forced colors, lớp của gói, nhãn tương phản

**Files:**
- Create: `src/styles/components/time-picker.css`
- Modify: `src/styles/index.css`, `src/styles/preferences.css`, `scripts/check-dist-css.ts`, `scripts/contrast-exceptions.ts`, `scripts/lib/contrast.test.ts`, `docs/superpowers/specs/2026-10-01-fl-glass-ui-phase-0-1-design.md` (§4.9)

**Interfaces:**
- Consumes: lớp DOM của Task 3.
- Produces: `flg-time-picker`, `flg-time-list`, `flg-time-option`, `flg-time-option-clock`, `flg-time-option-period` trong `styles.css` và `core.css`.

- [ ] **Step 1: Test trước**

Thêm năm lớp vào `SHIPPED_CLASSES`, sau `'flg-date-picker-popup'`. Trong `contrast.test.ts`, test `names the TimePicker in the rows it shares (spec phase 7 §4.4)`, với `d(row)` là `KNOWN_EXCEPTIONS.find((e) => e.row === row)!.description`:

```ts
expect(d(1)).toContain('the frame of a TimePicker');
expect(d(2)).toContain('the clock button of a TimePicker');
expect(d(6)).toContain('the AM/PM of a time in the list of a TimePicker');
expect(d(8)).toContain('a time in the list of a TimePicker');
expect(d(9)).toContain('the AM/PM of the highlighted time in the list of a TimePicker');
expect(d(12)).toContain('the AM/PM of a time in the list of a TimePicker under the pointer');
```

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm build && pnpm check:dist-css`; `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/contrast.test.ts`. Expected: `check:dist-css` nêu năm lớp thiếu ở `styles.css` và `core.css`; test nhãn FAIL.

- [ ] **Step 3: `time-picker.css`** (`@layer flg.components`; `@import` ngay sau `date-picker.css` trong `src/styles/index.css`)

Giá trị là của §4.3 T1; khung, nút, viền khi mở, lỗi và dòng bàn phím đã có ở `date-picker.css` và `menu.css`. Selector:
- `.flg-time-picker > .flg-input > input`, `.flg-time-list`: chữ số đều.
- `.flg-time-list`: 312px (thắng `.flg-select-listbox` vì nạp sau), thanh cuộn mảnh.
- `.flg-time-option-clock`: `min-width`, `text-align: end`. `.flg-time-option-period`: màu mờ. `.flg-time-option-clock + .flg-time-option-period` và `.flg-time-option-period + .flg-time-option-clock`: `margin-left: 5px`. Cộng `gap` 8px của dòng thì buổi cách giờ 13px, đúng ảnh T1: spec ghi 5px theo `.mk-ap`, nhưng ở T1 hai span là con của dòng flex.
- `.flg-time-option[data-highlighted] .flg-time-option-period`: `var(--flg-highlight-icon)`. Đây là quy tắc AM/PM của `prefers-contrast: more` (§4.4): token này bằng `--flg-text-muted` ở theme mặc định, bằng `--flg-highlight-text` ở chế độ đó. Vì vậy `preferences.css` không có khối `prefers-contrast` nào.
- `.flg-time-option[aria-disabled='true']`: bốn giá trị của dòng bị khoá.
- `@media (hover: hover) { .flg-time-option:not([data-highlighted], [aria-disabled='true']):hover }`: nền `--flg-control-track`.

`preferences.css`, trong khối `forced-colors` có sẵn, sau luật `.flg-select-option`: `.flg-time-option-period { color: inherit; }`; `.flg-time-option[aria-disabled='true'] { color: GrayText; opacity: 1; }`; `.flg-time-option:not([data-highlighted]):hover { background: none; }`. `:not` để dòng bàn phím đang bị rê chuột giữ `Highlight`.

- [ ] **Step 4: Nhãn §4.9** (cùng cặp màu, không check mới)

`contrast-exceptions.ts`:
- Dòng 1: `(input, ` → `(input, the frame of a TimePicker, `.
- Dòng 6: sau `the weekday row of a Calendar, ` thêm `the AM/PM of a time in the list of a TimePicker, `.
- Dòng 8: `a highlighted menu item or Select option` → `a highlighted menu item, Select option or a time in the list of a TimePicker`.
- Dòng 9: sau `(the icon at the end of an item of a ThemeMenuGroup too)` thêm `, the AM/PM of the highlighted time in the list of a TimePicker`.
- Dòng 12: trước `, and the count of a Nav` thêm `, the AM/PM of a time in the list of a TimePicker under the pointer`.

Spec 0+1 §4.9, cùng năm dòng, tiếng Việt, mỗi chỗ ghi "(giai đoạn 7, Plan A)": khung của TimePicker; chữ AM/PM của giờ trong danh sách; dòng bàn phím của danh sách giờ; chữ AM/PM trên dòng bàn phím; chữ AM/PM trên dòng đang rê chuột.

- [ ] **Step 5: Chạy, thấy qua.** Run: `pnpm build && pnpm check:dist-css && pnpm check:contrast`; test `contrast.test.ts` (scripts); `src/docs/ExceptionTable.test.tsx` (unit); `pnpm lint && pnpm format:check`. Expected: PASS; không cặp, không ngoại lệ mới; bảng vẫn 43 dòng.

- [ ] **Step 6: Commit**

```bash
git add src/styles/components/time-picker.css src/styles/index.css src/styles/preferences.css scripts/check-dist-css.ts scripts/contrast-exceptions.ts scripts/lib/contrast.test.ts docs/superpowers/specs/2026-10-01-fl-glass-ui-phase-0-1-design.md
git commit -m "feat(time-picker): the list of T1, its forced colours and its contrast rows

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Story

**Files:**
- Create: `src/components/time-picker/TimePicker.stories.tsx`

**Interfaces:**
- Consumes: Task 3–4; `Field`, `Dialog`; `realUserEvent`, `settled`.
- Produces: story giao diện `components-timepicker--time-fields`, `--time-list-open`, `--time-list-open-en-us`, `--time-list-unavailable`; bảy story `no-visual`.

`meta`: `title: 'Components/TimePicker'`, `args: { onValueChange: fn(), onOpenChange: fn() }`, `parameters: { stage: 'viewport' }`. Nội dung của T1: `Field` "Giờ vào ca" rộng 200px, `placeSelf: 'start'`, `locale="vi-VN"`, `labels={VI}` ("Chọn giờ" cho `openList` và `list`, "Giờ không hợp lệ", "Giờ này không chọn được"). Danh sách ở top layer không làm stage cao thêm: story nào mở nó cũng kiểm đáy danh sách nằm trong stage (như `endsInsideTheStage` của `DataGridFiltering.stories.tsx`).

Story giao diện:
1. `TimeFields` (T1 (a), (b), (e)): lưới `repeat(3, 200px)`, cách 16px: trống; `defaultValue="08:30"`; play gõ `'25:70'` rồi Tab. Kiểm: khung 200; placeholder `'hh:mm'`; `aria-invalid="true"` và lỗi Field `'Giờ không hợp lệ'` ở ô thứ ba; `fontVariantNumeric` `'tabular-nums'`; nút 24 × 24, `svg` 16 × 16; cuối play không phần tử nào có focus.
2. `TimeListOpen` (T1 (c)): 06:00–22:00, `08:30`; play focus, `{ArrowDown}{ArrowDown}`, `settled`. Kiểm: cách khung 6px, mép trái bằng khung, rộng 200, cao 312, `paddingTop` `'4px'`, dòng cao 30, `scrollTop` 14, 33 dòng, ✓ ở 08:30, 09:00 là dòng bàn phím và đích `aria-activedescendant`. Cuối: `data-visual-hover` trên dòng 10:00.
3. `TimeListOpenEnUS` (T1 (d)): như trên, `locale="en-US"`, play `{Alt>}{ArrowDown}{/Alt}`. Kiểm: `n(value) === '8:30 AM'`; không dòng nào được tô; ✓ ở 8:30 AM; `scrollTop` 14; mép phải clock của 8:30 và 10:00 bằng nhau; clock rộng ≥ 31; `period.left − clock.right` là 13 (±0.5).
4. `TimeListUnavailable` (ngoài mockup): 06:00–22:00, `08:31`, `isTimeUnavailable` khoá 07:00 và 07:30; play `{ArrowDown}`. Kiểm: không dòng nào `aria-selected="true"`; 08:30 là dòng bàn phím; 07:00 `aria-disabled="true"`, `opacity` `'0.45'`, `textDecorationLine` `'line-through'`; `scrollTop` 14.

Story `no-visual`:
5. `Keys` (`en-US`, 06:00–22:00, `08:30`): mọi phím của bảng §6.3. End → đáy dòng 10:00 PM không quá đáy danh sách; Home → `scrollTop` 0; chữ buổi của dòng bàn phím cùng màu với `.flg-menu-item-icon` của nó; Esc thật đóng, giữ chữ; Tab đóng.
6. `Typing`, mỗi locale một ô, rời bằng Tab: `vi-VN` `'1430'`, `'14h30'`, `'9'`; `en-US` `'2:30 pm'` → `'2:30 PM'`, và `'2:30\u202fPM'` dán vào; `fr-CA` `'14 h 30'`; `ja-JP` `'午後2:30'` → giá trị `'14:30'`. Ba engine chạy story này: chốt của dòng ICU ở §10.
7. `Pointer`: rê chuột thật lên một dòng → `data-highlighted` không đổi, nền dòng đó không trong suốt; bấm thật chọn, đóng, focus ở ô gõ; bấm nút hai lần mở rồi đóng.
8. `InAForm`: `'1430'` Enter → `FormData.get('start') === '14:30'`; ô `precision="second"` gửi `'17:00:00'`; reset về mặc định, không lời báo.
9. `InAField`: nhãn đặt tên combobox, `aria-describedby` có mô tả, `'abc'` rời → lỗi ở Field.
10. `ReadOnly`: ↓, Alt+↓, nút không mở; nút `aria-disabled="true"`.
11. `InADialog` (Review Focus 2): trong `Dialog` modal, mở bằng ↓; Esc thật → danh sách đóng, `dialog.open` vẫn `true`, focus ở ô gõ; Esc lần hai → `dialog.open` `false`.

- [ ] **Step 1: Viết story theo danh sách trên.**

- [ ] **Step 2: Chạy.** Run: sáu lần chạy story của `src/components/time-picker`. Expected: PASS, cả axe sau play function. Code đã có từ Task 3–4 nên không có bước đỏ. Kiểm tra fail thì sửa component hay CSS; chỉ sửa kiểm tra khi nó nói khác spec, và ghi lý do vào ledger.

- [ ] **Step 3: Commit**

```bash
git add src/components/time-picker/TimePicker.stories.tsx
git commit -m "test(time-picker): the looks of T1 and the behaviour in real browsers

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Export, test kiểu, `check:rsc`, docs, size-limit

**Files:**
- Create: `src/components/time-picker/index.ts`, `src/components/time-picker/TimePicker.test-d.ts`, `src/components/time-picker/TimePicker.mdx`
- Modify: `src/index.ts`, `src/index.test.ts`, `scripts/rsc-probe.mjs`, `src/docs/Accessibility.mdx`, `.size-limit.json`

**Interfaces:**
- Consumes: Task 3, story của Task 5.
- Produces: trong `src/index.ts`, sau dòng DatePicker: `export { TimePicker } from './components/time-picker'` và `export type { TimePickerLabels, TimePickerProps } from './components/time-picker'`.

- [ ] **Step 1: Test trước**

- `index.test.ts`: thêm `'TimePicker'` vào danh sách đã sắp, giữa `'ThemeSwitch'` và `'Toaster'`.
- `TimePicker.test-d.ts` theo `DatePicker.test-d.ts`: `value` là `string | null | undefined`; `defaultValue` là `string | undefined`; `onValueChange` là `((value: string | null) => void) | undefined`; `size` chỉ ba cỡ (`@ts-expect-error` `'xl'`); `hourCycle` là `'h12' | 'h23' | undefined`; `precision` là `'minute' | 'second' | undefined`; `step` là `number | undefined`; `min`, `max` là `string | undefined` (`@ts-expect-error` `new Date()`); `TimePickerLabels` có bốn khoá; nhận `required`, `name`, `placeholder`, `'aria-label'`, `onBlur`; `TimePickerProps` là object thường.

Run: `pnpm vitest run --project unit --maxWorkers=3 src/index.test.ts`. Expected: FAIL: thiếu `'TimePicker'`.

- [ ] **Step 2: Export.** `time-picker/index.ts` và `src/index.ts`. Run: `pnpm vitest run --project unit --maxWorkers=3 src/index.test.ts src/components/time-picker/TimePicker.test-d.ts`. Expected: PASS.

- [ ] **Step 3: Ca `check:rsc`**

Sau ca DataGrid, cùng mẫu: `label: 'TimePicker is a client component: a Server Component that renders it hands it to the client'`, `file: '../dist/index.js'`, `exportName: 'TimePicker'`, `clients: [{ file: '../dist/components/time-picker/TimePicker.js', exportName: 'TimePicker' }]`, `element: (C) => createElement(C, { name: 'start', defaultValue: '08:30', locale: 'vi-VN' })`, `expect: { type: { client: 'TimePicker' } }`. `check` ném lỗi khi ba prop không tới nơi. HTML từ server (§3.8) đã có ở test 1 của Task 3.

Run: `pnpm build && pnpm check:rsc`. Expected: PASS, có ca mới.

- [ ] **Step 4: Docs**

- `TimePicker.mdx`: các mục của `DatePicker.mdx` (đổi ngày thành giờ, mỗi mục có `Canvas` của story ở Task 5), với nội dung §8 nêu. Plan thêm ba điều: chữ không có buổi luôn đọc 24 giờ (`2:30` là 02:30 ở `en-US`); khoảng giờ qua nửa đêm không được hỗ trợ; "Do and don't" khuyên `step` ≥ 5, hai TimePicker cho một khoảng giờ, không dùng cho thời lượng.
- `Accessibility.mdx`, "Advanced inputs":
  - Gạch **TimePicker**: combobox; giờ được trỏ đọc qua `aria-activedescendant` ("8:30 AM", "selected"); nút đồng hồ ngoài thứ tự Tab vì phím của ô gõ đã mở được danh sách.
  - "Live regions" thêm TimePicker.
  - Câu chỉ tới bảng thêm "TimePicker (its part in rows 1, 6, 8, 9 and 12)".

Run: `pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS.

- [ ] **Step 5: size-limit**

Run `pnpm build && pnpm exec size-limit --json`. Đặt `limit` = `Math.ceil(size × 1.1)` B cho đúng "JS (all exports)", "CSS (styles.css)", "CSS (core.css)" (§8). Không dùng `pnpm size:record`, vì nó tính lại cả sáu mục. "JS (DataGrid)" tăng nhẹ (grid dùng DatePicker) và phải còn dưới giới hạn cũ; không thì dừng, báo lại. Ghi mức tăng vào ledger cho mô tả PR.

Run: `pnpm check:package`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/time-picker/index.ts src/components/time-picker/TimePicker.test-d.ts src/components/time-picker/TimePicker.mdx src/index.ts src/index.test.ts scripts/rsc-probe.mjs src/docs/Accessibility.mdx .size-limit.json
git commit -m "feat(time-picker): export TimePicker, with its docs and package checks

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/internal src/components/time-picker src/components/date-picker src/index.test.ts src/docs`; `unit-react18` với `src/internal src/components/time-picker src/components/date-picker`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast`
5. Sáu lần chạy story của `src/components/time-picker` và của `src/components/date-picker`.

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver) ghi "chưa kiểm tra" cho mô tả PR, trừ khi chủ dự án làm. Rồi hỏi chủ dự án có push không.

Khi chủ dự án nói push (không phải bước của plan): `gh workflow run visual-update.yml` phải ghi đúng 32 ảnh mới, là bốn story giao diện × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors`, và không ghi lại ảnh nào của DatePicker. Mỗi ảnh được so với T1 (`.superpowers/mockups/shots/t1.png`) trước khi mở PR: `TimeFields` với (a), (b), (e); `TimeListOpen` với (c), gồm dòng 10:00 đang rê chuột; `TimeListOpenEnUS` với (d).
