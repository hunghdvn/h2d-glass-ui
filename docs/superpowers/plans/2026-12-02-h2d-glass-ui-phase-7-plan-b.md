# h2d-glass-ui giai đoạn 7, Plan B: phần dùng chung của picker, `zone.ts` và `DateTimePicker`: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `DateTimePicker` công khai (hình D1) dựng trên ba phần nội bộ mới: phần dùng chung của picker (`usePickerField` và `PickerFrame`, DatePicker và TimePicker chuyển sang dùng mà không đổi gì nhìn thấy được), `zone.ts` với `use-time-zone.ts`, và `checkedInstant`.

**Architecture:** Trước tiên, phần mà DatePicker và TimePicker đang chép của nhau (trạng thái giá trị và popup, ô gõ, Field, đóng khi bị tắt, rời ô, khung JSX) dời vào `usePickerField` và `PickerFrame`; test cũ của hai component là chốt chặn. `zone.ts` là hàm thuần chuyển thời điểm ↔ giờ treo tường qua `Intl.DateTimeFormat#formatToParts`, nhận luôn `parseInstant` và `dayInZone` của engine grid. `DateTimePicker` là khung DatePicker với popup dialog: Calendar | vạch | cột giờ (`TimeList` của Plan A, focus ở chính danh sách); chữ của nó do `date-time.ts` viết và đọc.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6 browser mode, Playwright 1.63), `@floating-ui/dom` 1.8, size-limit 14.1. Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-01-h2d-glass-ui-phase-7-design.md`:
- Task 1: §2 (Plan B, "Thay đổi ở code cũ"), §3.5, §3.7, §9 mục 2; brief Plan B (phần dùng chung).
- Task 2: §3.4, §5 `zone.ts`, `use-time-zone.ts`, `checkedInstant`, dòng `values.ts`; §7 lớp 1 (`zone.ts`); §10 dòng giờ mùa hè.
- Task 3: §1 dòng "Giờ mùa hè"; §3.3 (placeholder); §6.3 "DateTimePicker" phần "Gõ" và "Cột giờ".
- Task 4: §1 các dòng về D1; §3.1, §3.2, §3.7, §3.8; §4.6; §5 (cảnh báo); §6.1; §6.3 "DateTimePicker"; §7 lớp 1, `index.test.ts`, `check:use-client`; §10 dòng múi giờ và hydrate.
- Task 5: §3.9, §4.3 "DateTimePicker (D1)", §4.4, §4.5; §7 `check:dist-css`.
- Task 6: §7 lớp 2, 3, 5, test kiểu, `check:rsc`; §8.

**Chia task:** brief đề xuất năm task; ở đây là sáu, vì hai chỗ:
- Chữ ghép ngày và giờ (`date-time.ts`: viết, đọc, giờ của một ngày, kẹp vào `min`/`max`) tách khỏi component thành Task 3. Nó là hàm thuần với test khứ hồi cạn của riêng nó, và reviewer có thể từ chối quy tắc cắt chữ mà vẫn nhận phần còn lại.
- `index.test.ts` và `check:use-client` nằm ở Task 4 cùng export, không ở task cuối. `pnpm build` ném lỗi với module `'use client'` mà build không chạm tới, và `index.test.ts` so đúng danh sách export (bài học Plan A).

## Global Constraints

- Nhánh `feat/phase-7-plan-b` ở worktree `D:/Repositories/h2d-phase-7-spec`, tạo từ `origin/main` `befce07`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-7/p7b/`.
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`. Không thư viện ngày giờ hay múi giờ (date-fns, Luxon, polyfill Temporal), không dev dependency mới. Múi giờ chỉ qua `Intl.DateTimeFormat#formatToParts`.
- Giá trị là chuỗi, không `Date`. DateTimePicker nhận ISO 8601 có độ lệch (`Z` hay `±hh:mm`; giây và phần lẻ tuỳ có), viết `Date.prototype.toISOString` (`'2026-11-14T07:30:00.000Z'`), giây và mili giây là 0 khi `precision="minute"`. Chuỗi không có độ lệch bị từ chối.
- Mặc định: `step` 30, `precision` `'minute'`, `hourCycle` theo locale, `locale` `'en-US'`, `size` `'md'`, `weekStartsOn` 0, placeholder `datePattern + ' ' + timePattern` (`dd/mm/yyyy hh:mm` ở `vi-VN`).
- Chữ: `openPicker` và `dialog` "Choose date and time", `time` "Time", `invalidDate` "Invalid date", `unavailableDate` "This date is not available".
- Giờ mùa hè: giờ trong khoảng nhảy dời tới sau đúng bằng độ dài khoảng nhảy; giờ xuất hiện hai lần lấy lần đầu (`disambiguation: 'compatible'` của Temporal).
- `devWarn`, không throw. Lời mới dạng `<DateTimePicker> …`, không chứa giá trị. Lời cũ (`checkedIso`, lời ngày của `checkedLimits`, lời của TimePicker) không đổi một chữ.
- Theme mặc định đúng D1 (`.superpowers/mockups/pages/phase-7-time.src.html` phương án `d1`, `.superpowers/mockups/shots/d1.png`). Không token mới, không dòng §4.9 mới.
- DatePicker và TimePicker không đổi API, DOM (cả thứ tự `useId`), CSS, hành vi, pixel. Sáu file `DatePicker.test.tsx`, `.stories.tsx`, `.test-d.ts`, `TimePicker.test.tsx`, `.stories.tsx`, `.test-d.ts` giống `befce07` từng byte.
- Ngoài phạm vi: Calendar `numberOfMonths`, khoảng ngày, MonthPicker, trình sửa của grid (Plan C, D); UI chọn múi; giây trong popup; RTL; changeset (0.6.0 đi với Plan D).
- CSS ở `src/styles/components/date-time-picker.css`, nạp ngay sau `time-picker.css`; lớp mới vào `core.css`.
- Chữ trong repo bằng tiếng Anh.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi cùng lệnh với `--project unit-react18`. `unit-react18` chỉ nhận `*.test.tsx`: test `.ts` chỉ chạy ở `unit`. Script: `--project scripts`.
- Story: một thư mục, một project, một trình duyệt mỗi lần: `pnpm vitest run --project storybook-light --browser=chromium <thư mục>`, rồi `firefox`, `webkit`, rồi ba lần với `storybook-dark` ("sáu lần chạy story"). Không chạy cả bộ.
- Lệnh có trình duyệt chạy với `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw`; không cài trình duyệt.
- Không `pnpm test:fixtures`; không dùng hay kill cổng 5173, 4173, 5174, 4174. Không ghi ảnh chuẩn ở máy.
- Được chạy: `typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:package`, `check:contrast`, `check:docs-tables`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR.

## Review Focus

1. **Trang server không truyền `timeZone`** (Next.js): HTML có ô gõ rỗng và input ẩn có giá trị; hydrate không có cảnh báo; ngay sau đó chữ hiện theo múi của máy (Task 4, RF1).
2. **Giá trị từ backend có độ lệch và giây** (`'2026-11-14T14:30:15+07:00'`), `precision="minute"`: chữ `14/11/2026 14:30`; focus, rời, Enter không gọi `onValueChange`; input ẩn là dạng UTC có giây; không dòng nào có ✓; bấm một ngày thì giây về 0 (Task 4, RF2).
3. **Cha controlled từ chối** (giờ hẹn trước giờ cho phép): chữ gõ, ngày bấm và giờ bấm đều về giá trị của cha sau một task; một lần mở mà cha từ chối không để lại dòng bàn phím cho lần mở sau qua `open` (Task 4, RF3).
4. **Giờ mùa hè trong popup** (`America/New_York`): ngày 2026-03-08 không có dòng 02:00, 02:30; ngày 2026-11-01 có một dòng 01:30, chọn nó ra lần đầu; bấm ngày 08/03 khi giá trị là 02:30 thì ra 03:30 (Task 3 `daySlots`, Task 4 RF4).
5. **"Hôm nay" khác ngày giữa máy và múi** (máy UTC 20:00 ngày 14, múi `Asia/Ho_Chi_Minh` đã sang ngày 15): lịch đánh dấu 15, cột giờ là của ngày 15, chọn giờ ra ngày 15 (Task 4, RF5).

---

### Task 1: Phần dùng chung của picker; DatePicker và TimePicker chuyển sang

**Files:**
- Create: `src/internal/use-picker-field.ts`, `src/internal/picker-frame.tsx`, `src/internal/use-picker-field.test.tsx`
- Modify: `src/internal/date-props.ts`, `src/internal/date-props.test.ts`, `src/components/date-picker/DatePicker.tsx`, `src/components/time-picker/TimePicker.tsx`

**Ranh giới (Claude chốt từ code).** Code mà hai component chép của nhau là phần quanh ô gõ, không phải phần popup:
- `usePickerField` giữ những gì chạm tới ô gõ, trạng thái mở và quy tắc rời ô (danh sách ở Step 3). `isInside` gồm cả cú nhấn nút vừa để focus đi đâu cũng không (Safari): TimePicker không bao giờ đặt cờ đó, nên với nó điều kiện này luôn sai.
- `PickerFrame` vẽ khung: gốc `.flg-date-picker`, `.flg-input` chuyển cú nhấn sang ô gõ, `startContent`, ô gõ, nút, input ẩn, popup (`children`), `p.flg-field-error`, vùng live.
- Ở lại từng component, vì mỗi cái một khác:
  - Kiểm prop (`checkedIso`, `checkedTime`, `checkedInstant`) và `textOf`/`read`/`syncKey`/`limits`/`messages`/`equals` (theo loại giá trị).
  - Popup và nội dung, vai trò (`dialog` hay `listbox`), `useFloating`, `usePopover` (focus vào lưới hay ở lại ô gõ), cách mở (Alt+↓ hay phím combobox), phím.
  - Lời gọi `useId` của popup (thứ tự `useId` là một phần của DOM: TimePicker gọi id danh sách **trước** hook, DatePicker gọi id popup **sau** hook).
  - Phần "hôm nay" và focus lưới của DatePicker: chỉ lịch cần, và mỗi picker đọc hôm nay một cách (DateTimePicker theo múi). Plan C gom lại nếu MonthPicker là bản chép thứ ba.
- `closesOnReset`: TimePicker đóng popup khi form reset, DatePicker hiện không (không đổi hành vi); DateTimePicker đóng (§3.7).

**Interfaces:**
- Consumes: `useTypedEntry` và các kiểu của nó, `useControllableState`, `usePopoverState`, `PopoverState`, `useControlError`, `useFieldProps`, `FieldControlProps`, `useAnnounce`, `mergeRefs`, `focusInput`, `hasContent`, `dataAttr`.
- Produces (`use-picker-field.ts`):

```ts
export interface UsePickerFieldOptions<T> {
  name: string; // 'DatePicker': the states warn as 'DatePicker value' and 'DatePicker open'
  ref: ForwardedRef<HTMLInputElement>;
  value: T | null | undefined; // the checked prop: undefined leaves the value to the picker
  defaultValue: T | null;
  onValueChange: ((value: T | null) => void) | undefined;
  open: boolean | undefined;
  defaultOpen: boolean;
  onOpenChange: ((open: boolean) => void) | undefined;
  entry: Pick<UseTypedEntryOptions<T>, 'textOf' | 'read' | 'syncKey' | 'limits' | 'messages' | 'equals'>;
  hiddenText: (value: T | null) => string; // what the hidden input holds, rendered and on Enter
  readOnly: boolean;
  form: string | undefined;
  field: FieldControlProps; // id, invalid, required, disabled, aria-describedby, aria-invalid as passed
  closesOnReset: boolean;
}
export interface PickerField<T> extends PopoverState<HTMLDivElement> { // open, request, report, contentRef, pendingToggle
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
export function usePickerField<T>(options: UsePickerFieldOptions<T>): PickerField<T>;
```

- Produces (`picker-frame.tsx`, không `'use client'`): `PickerFrame(props: PickerFrameProps): ReactElement` với `PickerFrameProps = { className?: string; style?: CSSProperties; size: 'sm' | 'md' | 'lg'; invalid: boolean; disabled: boolean; frameRef: Ref<HTMLDivElement>; startContent: ReactNode; input: InputHTMLAttributes<HTMLInputElement> & { ref: Ref<HTMLInputElement> }; button: ButtonHTMLAttributes<HTMLButtonElement> & { ref: Ref<HTMLButtonElement> }; hiddenRef: Ref<HTMLInputElement>; name: string | undefined; form: string | undefined; hiddenValue: string; error: { id: string; message: string } | null; region: ReactElement; children: ReactNode }`. Khung đặt `type="text"`, `autoComplete="off"`, `form`, `disabled` lên ô gõ (sau `input`, nên người dùng không ghi đè được, như nay); `type="button"`, `className="flg-date-picker-button"`, `disabled` lên nút; `className` của gốc là `clsx('flg-date-picker', className)`.
- Produces (`date-props.ts`): `checkedTimeOptions(component: string, given: { step: number; hourCycle: unknown; precision: unknown }): { step: number; hourCycle: HourCycle | undefined; precision: TimePrecision }`, kiểm theo đúng thứ tự `step`, `precision`, `hourCycle` với ba lời hiện có của TimePicker, thay `TimePicker` bằng `component`.

- [ ] **Step 1: Viết test**

`use-picker-field.test.tsx`. Harness `Probe` là một picker chữ số dựng bằng `usePickerField<string>` và `PickerFrame`: `read` nhận `/^\d{1,3}$/`, còn lại `{ fault: 'invalid' }`; `textOf` giữ nguyên; `messages.invalid` `'Bad'`; `hiddenText: (v) => (v === null ? '' : `#${v}`)`; popup là `<div>` có `<button>Inside</button>`, gắn `onBlur={popupBlur}`; nút gắn `onMouseDown={markButtonPress}`; ngoài Probe có `<button>Out</button>`. Stub popover và `document.hasFocus` như `DatePicker.test.tsx`.
- `writes the hidden input through hiddenText, rendered and on Enter before a render`: `defaultValue '7'` → input ẩn `'#7'`; gõ `'42'`, Enter → `'#42'` ngay sau keydown.
- `takes a blur to nowhere right after a press on the button for no leave`: gõ `'x'`; `mouseDown` trên nút rồi blur ô gõ không `relatedTarget` → không `p.flg-field-error`; một task sau, blur như vậy lần nữa → `'Bad'`.
- `judges the text and closes a task later when the focus leaves the popup`: mở; gõ `'x'`; focus `Inside` (không xét); blur `Inside` sang `Out` → một task sau có `'Bad'`, `aria-expanded="false"`.
- `closes on a form reset only with closesOnReset`: hai Probe trong một `<form>`, mở cả hai; `form.reset()`, một task → Probe `closesOnReset` đóng, Probe kia vẫn mở.
- `closes when it becomes disabled while open`.
- `gives a Field its message and takes its id, description and disabled`.
- `keeps the order of the ids of a DatePicker (error, then popup) and of a TimePicker (list, then error)`:

```tsx
const withH1 = (id: string) => `${id.slice(0, -1)}H1${id.slice(-1)}`; // the second useId of a component
// renderToString into a container in the document, then hydrateRoot in act: ids keep the server's form.
const date = await hydrated(<DatePicker aria-label="Day" today="2026-11-04" />);
// type 'x', leave → the error <p>
expect(within(date).getByRole('button').getAttribute('aria-controls')).toBe(withH1(errorIn(date).id));
const time = await hydrated(<TimePicker aria-label="Start" />);
// type '25:70', leave
expect(errorIn(time).id).toBe(withH1(within(time).getByRole('combobox').getAttribute('aria-controls')!));
```

`date-props.test.ts`: `checkedTimeOptions('DateTimePicker', { step: 0, hourCycle: 'h24', precision: 'hour' })` → `{ step: 30, hourCycle: undefined, precision: 'minute' }`, ba lời theo thứ tự `` `${WARN_PREFIX} <DateTimePicker> step is a whole number of minutes from 1 to 1440; 30 is used.` ``, `` `… <DateTimePicker> precision is 'minute' or 'second'; 'minute' is used.` ``, `` `… <DateTimePicker> hourCycle is 'h12' or 'h23'; the one of the locale is used.` ``; `{ step: 15, hourCycle: 'h12', precision: 'second' }` trả nguyên, không lời; `1.5`, `1441`, `NaN` → 30.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/use-picker-field.test.tsx src/internal/date-props.test.ts`. Expected: FAIL: thiếu `./use-picker-field`, thiếu `checkedTimeOptions`.

- [ ] **Step 3: Viết `use-picker-field.ts`, `picker-frame.tsx`, `checkedTimeOptions`**

Thân là code của `DatePicker.tsx` dời sang, giữ comment:
- vào hook: `useAnnounce` (dòng 143), `useControllableState` (151–157), các ref (159–163, 168), `usePopoverState` (170–175), `closeLater` (181–189), `useTypedEntry` (192–236), Field (239–248), đóng khi bị tắt (251–254), `pressTimer`/`handleButtonMouseDown` (323–331, thành `markButtonPress`), `handlePopupBlur` (351–358, thành `popupBlur`);
- vào `PickerFrame`: JSX dòng 360–461 trừ popup;
- ở lại DatePicker: kiểm prop (146–148), `unavailable`, `read`/`textOf`, `popupId`, "hôm nay" và focus lưới, cách mở, phím, popup.

Trong hook, thứ tự gọi: `useAnnounce`, `useControllableState`, ref, `usePopoverState`, timer của `closeLater`, timer của `markButtonPress`, `useTypedEntry`, `useControlError` (lời gọi `useId` duy nhất của hook), `useFieldProps`, layout effect đóng khi bị tắt. `onReset`: `resetValue(defaultValue)`, rồi `request(false)` khi `closesOnReset`.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2, rồi `--project unit-react18` với `src/internal/use-picker-field.test.tsx`. Expected: PASS. Test thứ tự id qua cả trước khi hai component chuyển sang: nó là chốt chặn của Step 6.

- [ ] **Step 5: Commit**

```bash
git add src/internal/use-picker-field.ts src/internal/picker-frame.tsx src/internal/use-picker-field.test.tsx src/internal/date-props.ts src/internal/date-props.test.ts
git commit -m "feat(internal): usePickerField and PickerFrame, the shared part of a picker

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: DatePicker và TimePicker gọi hook và khung**

- Prop vẫn được kiểm trước hook, đúng thứ tự cũ, để lời cảnh báo ra theo thứ tự cũ. TimePicker kiểm `step`, `precision`, `hourCycle` bằng `checkedTimeOptions('TimePicker', …)`.
- DatePicker: `usePickerField({ name: 'DatePicker', …, hiddenText: (v) => v ?? '', closesOnReset: false })`, rồi `const popupId = useId()`. Nút: `onMouseDown={markButtonPress}`; popup: `onBlur={popupBlur}`.
- TimePicker: `const listId = useId()` trước hook; `closesOnReset: true`. Nút giữ `onMouseDown={keepFocus}`, `tabIndex={-1}`; danh sách không gắn `popupBlur`.
- JSX: `<PickerFrame …>{popup}</PickerFrame>`. Thuộc tính của ô gõ và nút giữ nguyên giá trị.

- [ ] **Step 7: Chốt chặn**

Run:
1. `git diff --exit-code befce07 -- src/components/date-picker/DatePicker.test.tsx src/components/date-picker/DatePicker.stories.tsx src/components/date-picker/DatePicker.test-d.ts src/components/time-picker/TimePicker.test.tsx src/components/time-picker/TimePicker.stories.tsx src/components/time-picker/TimePicker.test-d.ts`
2. Unit (hai project): `src/internal src/components/date-picker src/components/time-picker src/components/data-grid/DataGrid.filter-ranges.test.tsx src/components/data-grid/DataGrid.controls-words.test.tsx` (grid vẽ DatePicker trong ô lọc).
3. Sáu lần chạy story của `src/components/date-picker`, rồi sáu lần của `src/components/time-picker`.
4. `pnpm typecheck && pnpm lint`

Expected: không diff, mọi test PASS. Test cũ fail thì sửa hook, khung hay component, không sửa test. Ảnh chuẩn của hai component được kiểm ở CI.

- [ ] **Step 8: Commit**

```bash
git add src/components/date-picker/DatePicker.tsx src/components/time-picker/TimePicker.tsx
git commit -m "refactor(date-picker, time-picker): build on usePickerField and PickerFrame

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: `zone.ts`, `use-time-zone.ts`, `checkedInstant`; engine grid dùng `zone.ts`

**Files:**
- Create: `src/internal/zone.ts`, `src/internal/zone.test.ts`, `src/internal/use-time-zone.ts`, `src/internal/use-time-zone.test.tsx`
- Modify: `src/internal/date-props.ts`, `src/internal/date-props.test.ts`, `src/components/data-grid/engine/values.ts`

**Interfaces:**
- Consumes: `dateTimeFormat`, `isIsoDate`, `toIso`, `noSubscription`, `devWarn`.
- Produces (`zone.ts`, không React, không `'use client'`):
  - `interface WallClock { date: string; time: string }` (`'YYYY-MM-DD'`, `'HH:mm:ss'`)
  - `isTimeZone(zone: unknown): zone is string`; `machineTimeZone(): string`
  - `wallClockOf(instant: number, zone: string): WallClock | null` (`null` khi `|instant| > 8.64e15` hay năm trong múi ngoài 1–9999)
  - `offsetAt(instant: number, zone: string): number` (mili giây, dương ở phía đông)
  - `instantOf(date: string, time: string, zone: string): number` (`time` là `'HH:mm'` hay `'HH:mm:ss'`)
  - `todayIn(zone: string): string`; `parseInstant(text: string): number | null`; `dayInZone(instant: number, zone: string): string | null`; `toIsoInstant(ms: number): string | null`
- Produces (`use-time-zone.ts`): `useMachineTimeZone(): string | undefined`.
- Produces (`date-props.ts`): `checkedInstant(component: string, name: string, value: string | null | undefined): string | undefined`; `checkedLimits(component, minProp, maxProp, kind: 'date' | 'time' | 'instant' = 'date')`.

- [ ] **Step 1: Viết test**

`zone.test.ts`, với `at = Date.parse` và `I(date, time, zone) = new Date(instantOf(date, time, zone)).toISOString()`. Bảy thời điểm của §3.4, lần đầu của giờ lặp ở Lord Howe, và giây:

```ts
expect([
  I('2026-03-08', '02:30', 'America/New_York'), I('2026-11-01', '01:30', 'America/New_York'),
  I('2026-03-29', '02:30', 'Europe/Berlin'), I('2026-10-25', '02:30', 'Europe/Berlin'),
  I('2026-11-14', '14:30', 'Asia/Ho_Chi_Minh'), I('2026-09-06', '00:00', 'America/Santiago'),
  I('2026-10-04', '02:15', 'Australia/Lord_Howe'), I('2026-04-05', '01:45', 'Australia/Lord_Howe'),
  I('2026-11-14', '14:30:15', 'UTC'),
]).toEqual([
  '2026-03-08T07:30:00.000Z', '2026-11-01T05:30:00.000Z', '2026-03-29T01:30:00.000Z',
  '2026-10-25T00:30:00.000Z', '2026-11-14T07:30:00.000Z', '2026-09-06T04:00:00.000Z',
  '2026-10-03T15:45:00.000Z', '2026-04-04T14:45:00.000Z', '2026-11-14T14:30:15.000Z',
]);
expect([wallClockOf(at('2026-03-08T07:30:00Z'), 'America/New_York'),
  wallClockOf(at('2026-10-03T15:45:00Z'), 'Australia/Lord_Howe'),
  wallClockOf(at('2026-09-06T04:00:00Z'), 'America/Santiago')]).toEqual([
  { date: '2026-03-08', time: '03:30:00' }, { date: '2026-10-04', time: '02:45:00' },
  { date: '2026-09-06', time: '01:00:00' }]);
expect([offsetAt(at('2026-07-01T00:00:00Z'), 'America/New_York'),
  offsetAt(at('2026-11-14T00:00:00Z'), 'Asia/Ho_Chi_Minh'),
  offsetAt(at('2026-12-01T00:00:00Z'), 'Australia/Lord_Howe')]).toEqual([-4 * 3_600_000, 7 * 3_600_000, 11 * 3_600_000]);
// Every hour of 2026 reads back; the second of a repeated hour reads back as the first, once a year.
const seconds: Record<string, number> = {};
for (const zone of ['America/New_York', 'Europe/Berlin', 'Asia/Ho_Chi_Minh']) {
  seconds[zone] = 0;
  for (let i = at('2026-01-01T00:00:00Z'); i < at('2027-01-01T00:00:00Z'); i += 3_600_000) {
    const wall = wallClockOf(i, zone)!;
    const back = instantOf(wall.date, wall.time, zone);
    expect(wallClockOf(back, zone)).toEqual(wall);
    expect([0, 3_600_000]).toContain(i - back);
    if (back !== i) seconds[zone] += 1;
  }
}
expect(seconds).toEqual({ 'America/New_York': 1, 'Europe/Berlin': 1, 'Asia/Ho_Chi_Minh': 0 });

const base = at('2026-11-05T20:30:00Z');
expect(['2026-11-05T20:30:00Z', '2026-11-05T20:30Z', '2026-11-06T03:30:00+07:00', '2026-11-05T15:00:00-05:30',
  '2026-11-05T20:30:00.1Z', '2026-11-05T20:30:00.250Z', '2026-11-05T20:30:00.123456789Z'].map(parseInstant))
  .toEqual([base, base, base, base, base + 100, base + 250, base + 123]);
for (const text of ['2026-11-05T20:30:00', '2026-11-05', '2026-13-05T20:30:00Z', '2026-02-30T20:30:00Z',
  '2026-11-05T24:00:00Z', '2026-11-05T20:60:00Z', '2026-11-05T20:30:60Z', '2026-11-05T20:30:00+24:00',
  '2026-11-05T20:30:00.1234567890Z', 'not a date']) expect(parseInstant(text)).toBeNull();
expect([toIsoInstant(at('2026-11-14T07:30:00Z')), toIsoInstant(at('0001-01-01T00:00:00Z') - 1),
  toIsoInstant(at('9999-12-31T23:59:59.999Z') + 1), toIsoInstant(Number.NaN)])
  .toEqual(['2026-11-14T07:30:00.000Z', null, null, null]);
expect([isTimeZone('Asia/Ho_Chi_Minh'), isTimeZone('UTC'), isTimeZone('Asia/Hanoi'), isTimeZone('Mars/Olympus'),
  isTimeZone(''), isTimeZone(7)]).toEqual([true, true, false, false, false, false]);
expect(machineTimeZone()).toBe(new Intl.DateTimeFormat().resolvedOptions().timeZone);
expect([dayInZone(at('2026-11-14T17:30:00Z'), 'Asia/Ho_Chi_Minh'), dayInZone(at('2026-11-14T17:30:00Z'), 'UTC'),
  dayInZone(8.64e15 + 1, 'UTC'), dayInZone(at('0000-06-01T00:00:00Z'), 'UTC')])
  .toEqual(['2026-11-15', '2026-11-14', null, null]);
expect([wallClockOf(at('0001-01-01T00:00:00Z'), 'UTC'), wallClockOf(at('0001-01-01T00:00:00Z'), 'America/New_York')])
  .toEqual([{ date: '0001-01-01', time: '00:00:00' }, null]);
// todayIn, with Date faked at 2026-11-14T20:00:00Z (vi.useFakeTimers({ toFake: ['Date'] })):
expect([todayIn('Asia/Ho_Chi_Minh'), todayIn('UTC'), todayIn('America/New_York')]).toEqual(['2026-11-15', '2026-11-14', '2026-11-14']);
```

`use-time-zone.test.tsx`, Probe `<output>{String(useMachineTimeZone())}</output>`, theo test `useApplePlatform` của `platform.test.ts`: `is not known on the server, and is the machine's zone once the page is there` (`renderToString` → `'<output>undefined</output>'`; `render` → `machineTimeZone()`); `is undefined in the render that hydrates, and the zone right after` (Probe ghi mọi giá trị nó render: `[undefined, machineTimeZone()]`).

`date-props.test.ts`:
- `checkedInstant('DateTimePicker', 'value', '2026-11-14T14:30')` → `undefined`, lời `` `${WARN_PREFIX} <DateTimePicker> value is not an ISO 8601 date-time with an offset (Z or +hh:mm); it is ignored.` ``. `'2026-11-14T07:30:00.000Z'` và `'2026-11-14T14:30+07:00'` trả nguyên. `null`, `undefined` → `undefined`, không lời. `'0001-01-01T00:00+01:00'` (năm 0 ở UTC) → `undefined`, có lời.
- `checkedLimits('DateTimePicker', '2026-11-15T00:00Z', '2026-11-14T00:00Z', 'instant')` → hai `undefined`, lời `` `${WARN_PREFIX} <DateTimePicker> min is after max; both are ignored.` ``. `('2026-11-14T08:00+07:00', '2026-11-14T01:00Z', 'instant')` (cùng một thời điểm) → giữ cả hai.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/zone.test.ts src/internal/use-time-zone.test.tsx src/internal/date-props.test.ts`. Expected: FAIL: thiếu `./zone`, `./use-time-zone`, `checkedInstant`.

- [ ] **Step 3: Viết `zone.ts`, `use-time-zone.ts`, sửa `date-props.ts`**

- Một bộ định dạng cho mỗi múi, qua `dateTimeFormat('en-US', { timeZone, calendar: 'gregory', numberingSystem: 'latn', hourCycle: 'h23', era: 'short', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' })`. `era` có mặt để năm trước Công nguyên không bị đọc thành năm 1: `Intl` viết năm của kỷ, và `dayInZone` cũ trả `'0001-06-01'` cho một thời điểm năm 0. Năm thiên văn là `1 − y` khi kỷ là `BC`.
- `isTimeZone`: chuỗi mà `new Intl.DateTimeFormat('en-US', { timeZone })` không ném `RangeError`, nhớ kết quả theo chuỗi. `machineTimeZone`: `resolvedOptions().timeZone ?? 'UTC'`.
- `offsetAt` = giờ treo tường coi như UTC (`setUTCFullYear` cho năm nhỏ, như `date.ts`) − `instant` cắt về giây (`formatToParts` không có mili giây). `instantOf` theo ba bước của §3.4, với `W` là giờ treo tường coi như UTC.
- `parseInstant`: nguyên `DATETIME` và `parseDateTime` của `values.ts`, không sửa. `dayInZone(i, z) = wallClockOf(i, z)?.date ?? null`. `toIsoInstant`: `null` khi không hữu hạn hay năm UTC ngoài 1–9999, còn lại `toISOString()`.
- `useMachineTimeZone`: `useSyncExternalStore(noSubscription, machineTimeZone, () => undefined)`.
- `checkedInstant`: chuỗi mà `parseInstant` đọc được và `toIsoInstant` viết được. `checkedLimits(…, 'instant')` đọc bằng `checkedInstant`, so bằng `parseInstant`; hai nhánh cũ không đổi.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2, rồi `--project unit-react18` với `src/internal/use-time-zone.test.tsx`. Expected: PASS.

- [ ] **Step 5: `values.ts` dùng `zone.ts`**

Bỏ `DATETIME`, `parseDateTime`, `dayInZone` khỏi `values.ts`; import `parseInstant`, `dayInZone` từ `../../../internal/zone`; `read` gọi `parseInstant`. `MAX_INSTANT` ở lại cho `rawText`; bỏ import không còn dùng. `values.test.ts` không đổi: hai hàm vốn riêng tư, test của chúng là test của `toComparable` và `toFilterKey`, và ở lại làm chốt chặn; các ca của chúng đã có bản trực tiếp ở `zone.test.ts`. Khác biệt duy nhất: một `Date` năm 0 trở về trước có khoá lọc `null` thay cho một ngày sai của năm 1 (§3.4: "Năm ngoài 1–9999 không đọc").

Run:
1. `git diff --exit-code befce07 -- src/components/data-grid/engine/values.test.ts`
2. `pnpm vitest run --project unit --maxWorkers=3 src/components/data-grid/engine src/components/data-grid/DataGrid.filter.test.tsx src/components/data-grid/DataGrid.filter-ranges.test.tsx src/components/data-grid/DataGrid.header-filter.test.tsx src/components/data-grid/DataGrid.grouping.test.tsx`, rồi bốn file `.tsx` đó với `--project unit-react18`.
3. `pnpm typecheck && pnpm lint`

Expected: không diff, PASS, kể cả ngân sách của `engine/perf.test.ts`.

- [ ] **Step 6: Commit**

```bash
git add src/internal/zone.ts src/internal/zone.test.ts src/internal/use-time-zone.ts src/internal/use-time-zone.test.tsx src/internal/date-props.ts src/internal/date-props.test.ts src/components/data-grid/engine/values.ts
git commit -m "feat(internal): instants and wall clocks in a time zone, through Intl alone

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: `date-time.ts`, chữ và giờ của DateTimePicker

**Files:**
- Create: `src/components/date-time-picker/date-time.ts`, `src/components/date-time-picker/date-time.test.ts`

**Interfaces:**
- Consumes: `formatDate`, `parseDate`, `datePattern` (`date.ts`); `formatTime`, `parseTime`, `timePattern`, `timeSlots`, `secondsToTime`, `TimeOptions`, `TimePrecision`, `HourCycle` (`time.ts`); `wallClockOf`, `instantOf`, `toIsoInstant`, `WallClock` (Task 2).
- Produces (không `'use client'`):
  - `dateTimeText(date: string, time: string, locale: string, options: TimeOptions): string` = `` `${formatDate(date, locale)} ${formatTime(time, locale, options)}` ``
  - `instantText(instant: number, zone: string, locale: string, options: TimeOptions): string` (`''` khi `wallClockOf` là `null`)
  - `dateTimePattern(locale: string, options: TimeOptions): string` = `` `${datePattern(locale)} ${timePattern(locale, options)}` ``
  - `readDateTimeText(text: string, locale: string, options: { precision: TimePrecision }): WallClock | null` (`time` là `'HH:mm'`, hay `'HH:mm:ss'` khi `precision="second"`)
  - `daySlots(day: string, zone: string, options: { step: number; min?: number | undefined; max?: number | undefined }): string[]`
  - `clampInstant(ms: number, options: { min?: number | undefined; max?: number | undefined; precision: TimePrecision }): number | null`

- [ ] **Step 1: Viết test**

`n(s)` là `s.replace(/\s/gu, ' ')`; `R(text, locale = 'vi-VN', precision = 'minute')` là `readDateTimeText`; `vi = { hourCycle: 'h23', precision: 'minute' }`; `W(date, time)` là `{ date, time }`.

```ts
expect([dateTimeText('2026-11-14', '14:30', 'vi-VN', vi),
  n(dateTimeText('2026-11-14', '14:30', 'en-US', { hourCycle: 'h12', precision: 'minute' })),
  dateTimeText('2026-11-14', '14:30:15', 'vi-VN', { hourCycle: 'h23', precision: 'second' }),
  dateTimePattern('vi-VN', vi), n(dateTimePattern('en-US', { hourCycle: 'h12', precision: 'minute' })),
  instantText(Date.parse('2026-11-14T07:30:00Z'), 'Asia/Ho_Chi_Minh', 'vi-VN', vi)])
  .toEqual(['14/11/2026 14:30', '11/14/2026 2:30 PM', '14/11/2026 14:30:15', 'dd/mm/yyyy hh:mm',
    'mm/dd/yyyy hh:mm AM', '14/11/2026 14:30']);
expect([R('14/11/2026 14:30'), R('14/11/2026'), R('14/11/26 1430'), R('14.11.2026 2:30 pm'),
  R('11/14/2026, 2:30 PM', 'en-US'), R('2026. 11. 14. 오후 2:30', 'ko-KR'), R('2026. 11. 14 오후 2:30', 'ko-KR'),
  R('14.11.2026 г. 14:30', 'bg-BG'), R('2026. 11. 14. du. 2:30', 'hu-HU'),
  R('14/11/2026 14:30:15', 'vi-VN', 'second'), R('14/11/2026', 'vi-VN', 'second'), R('14/11/2026 14:30:15')])
  .toEqual([W('2026-11-14', '14:30'), W('2026-11-14', '00:00'), W('2026-11-14', '14:30'), W('2026-11-14', '14:30'),
    W('2026-11-14', '14:30'), W('2026-11-14', '14:30'), W('2026-11-14', '14:30'), W('2026-11-14', '14:30'),
    W('2026-11-14', '14:30'), W('2026-11-14', '14:30:15'), W('2026-11-14', '00:00:00'), W('2026-11-14', '14:30')]);
for (const text of ['31/11/2026 14:30', '14/11/2026 25:00', '14/11 14:30', '14/11/2026 abc', '14:30', ''])
  expect(R(text)).toBeNull();

// What it writes, it reads back: many locales, both hour cycles, both precisions.
const LOCALES = ['vi-VN', 'en-US', 'en-GB', 'de-DE', 'fr-CA', 'ja-JP', 'ko-KR', 'zh-CN', 'sv-SE', 'bg-BG',
  'hu-HU', 'hr-HR', 'es-MX', 'hi-IN', 'ee'];
for (const locale of LOCALES) for (const hourCycle of ['h12', 'h23'] as const)
  for (const precision of ['minute', 'second'] as const) for (const date of ['2026-11-14', '2026-01-05', '0099-12-31'])
    for (let m = 0; m < 1440; m += 7) {
      const time = secondsToTime(m * 60 + (precision === 'second' ? 17 : 0), precision);
      expect(readDateTimeText(dateTimeText(date, time, locale, { hourCycle, precision }), locale, { precision }),
        `${locale} ${hourCycle} ${precision} ${date} ${time}`).toEqual(W(date, time));
    }

// And an instant around a change of the clocks comes back, the second of a repeated hour as the first.
const back = (iso: string, zone: string, locale: string, hourCycle: HourCycle) => {
  const wall = readDateTimeText(instantText(Date.parse(iso), zone, locale, { hourCycle, precision: 'minute' }),
    locale, { precision: 'minute' })!;
  return toIsoInstant(instantOf(wall.date, wall.time, zone));
};
for (const locale of ['vi-VN', 'en-US']) for (const hc of ['h12', 'h23'] as const) {
  expect([back('2026-03-08T07:30:00.000Z', 'America/New_York', locale, hc),
    back('2026-11-01T05:30:00.000Z', 'America/New_York', locale, hc),
    back('2026-11-01T06:30:00.000Z', 'America/New_York', locale, hc),
    back('2026-10-03T15:45:00.000Z', 'Australia/Lord_Howe', locale, hc),
    back('2026-09-06T04:00:00.000Z', 'America/Santiago', locale, hc)])
    .toEqual(['2026-03-08T07:30:00.000Z', '2026-11-01T05:30:00.000Z', '2026-11-01T05:30:00.000Z',
      '2026-10-03T15:45:00.000Z', '2026-09-06T04:00:00.000Z']);
}

const ny8 = daySlots('2026-03-08', 'America/New_York', { step: 30 });
const ny1 = daySlots('2026-11-01', 'America/New_York', { step: 30 });
expect([ny8.length, ny8.includes('02:00'), ny8.includes('02:30'), ny8.includes('01:30'), ny8.includes('03:00')])
  .toEqual([46, false, false, true, true]);
expect([ny1.length, ny1.filter((s) => s === '01:30').length]).toEqual([48, 1]);
expect([daySlots('2026-09-06', 'America/Santiago', { step: 30 }).slice(0, 2),
  daySlots('2026-10-04', 'Australia/Lord_Howe', { step: 30 }).length]).toEqual([['01:00', '01:30'], 47]);
const work = daySlots('2026-11-14', 'Asia/Ho_Chi_Minh',
  { step: 30, min: Date.parse('2026-11-14T02:00:00Z'), max: Date.parse('2026-11-14T10:00:00Z') });
expect([work.length, work[0], work.at(-1)]).toEqual([17, '09:00', '17:00']);

const C = (ms: string, min?: string, max?: string, precision: TimePrecision = 'minute') => {
  const ms_ = (s?: string) => (s === undefined ? undefined : Date.parse(s));
  const r = clampInstant(Date.parse(ms), { min: ms_(min), max: ms_(max), precision });
  return r === null ? null : new Date(r).toISOString();
};
expect([C('2026-11-20T01:00:00Z', '2026-11-20T02:00:30Z'), C('2026-11-20T01:00:00Z', '2026-11-20T02:00:30Z', undefined, 'second'),
  C('2026-11-20T12:00:00Z', undefined, '2026-11-20T10:00:59Z'), C('2026-11-20T05:00:00Z', '2026-11-20T02:00:00Z', '2026-11-20T10:00:00Z'),
  C('2026-11-20T01:00:00Z', '2026-11-20T02:00:10Z', '2026-11-20T02:00:50Z')])
  .toEqual(['2026-11-20T02:01:00.000Z', '2026-11-20T02:00:30.000Z', '2026-11-20T10:00:00.000Z', '2026-11-20T05:00:00.000Z', null]);
```

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/date-time-picker/date-time.test.ts`. Expected: FAIL: thiếu `./date-time`.

- [ ] **Step 3: Viết `date-time.ts`**

`readDateTimeText` (spec §6.3 "cắt sau nhóm số thứ ba"; cách bỏ phần đuôi của ngày là Claude chốt, để `ko-KR`, `hu-HU`, `bg-BG` đọc lại được chữ chính nó viết):

```text
1. Tìm dãy chữ số thứ ba (/\d+/g). Ít hơn ba dãy: null.
2. date = parseDate(text đến hết dãy thứ ba, locale); null thì null.
3. rest = phần sau dãy thứ ba. Đuôi của ngày ở locale là chữ formatDate('2026-11-14', locale) viết sau chữ số
   cuối ('.' ở ko-KR và hu-HU, ' г.' ở bg-BG, '' ở phần lớn locale). Bỏ khoảng trắng đầu của rest; nếu rest
   (hạ chữ thường theo locale) bắt đầu bằng đuôi đã bỏ khoảng trắng hai đầu, bỏ nó đi. Rồi bỏ mọi khoảng
   trắng và dấu phẩy ở đầu ('11/14/2026, 2:30 PM' là chữ toLocaleString của en-US).
4. rest rỗng: time = '00:00' ('00:00:00' khi precision 'second'). Còn lại: time = parseTime(rest, locale, options);
   null thì null.
```

`daySlots`: các giờ của `timeSlots({ step })` mà `wallClockOf(instantOf(day, slot, zone), zone)` đúng là `{ date: day, time: slot + ':00' }` (bỏ giờ trong khoảng nhảy; giờ lặp chỉ một dòng), và thời điểm đó trong `[min, max]` (cả hai đầu). `clampInstant`: `min` làm tròn lên, `max` làm tròn xuống tới phút (tới giây khi `'second'`); `ms` dưới đầu dưới thì là đầu dưới, trên đầu trên thì là đầu trên; đầu dưới sau đầu trên thì `null`.

- [ ] **Step 4: Chạy, thấy qua.** Run: như Step 2. Expected: PASS. Một locale không qua khứ hồi thì sửa `readDateTimeText` (hay `parseTime`, kèm test ở `time.test.ts`), không bỏ locale khỏi danh sách.

- [ ] **Step 5: Commit**

```bash
git add src/components/date-time-picker/date-time.ts src/components/date-time-picker/date-time.test.ts
git commit -m "feat(date-time-picker): write and read a date with a time in every locale

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: `DateTimePicker`, cùng export

**Files:**
- Create: `src/components/date-time-picker/DateTimePicker.tsx`, `src/components/date-time-picker/index.ts`, `src/components/date-time-picker/DateTimePicker.test.tsx`
- Modify: `src/components/time-picker/time-list.tsx`, `src/index.ts`, `src/index.test.ts`, `scripts/check-use-client.ts`

**Interfaces:**
- Consumes: Task 1–3; `Calendar`, `CalendarLabels`; `TimeList`, `centerRow`, `revealRow`, `timeOptionId`; `CalendarIcon`; `checkedIso`, `checkedLimits`, `checkedInstant`, `checkedTimeOptions`; `hourCycleOf`, `nearestSlot`, `secondsToTime`; `useFloating`, `usePopover`, `useTriggerPress`, `useIsoLayoutEffect`.
- Produces:
  - `TimeListProps.variant?: 'popup' | 'column'` (mặc định `'popup'`: lớp `flg-surface flg-menu flg-select-listbox flg-time-list` như nay; `'column'`: chỉ `flg-time-list`, đúng DOM D1 của §6.3). TimePicker không đổi gì.
  - `DateTimePicker`, `DateTimePickerProps` (`interface … extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'size' | 'min' | 'max' | 'step'>`, các prop của §6.3, `className`, `style`), `DateTimePickerLabels extends CalendarLabels` (năm khoá của §6.3).
  - Trong `src/index.ts`, sau dòng TimePicker: `export { DateTimePicker } from './components/date-time-picker'` và `export type { DateTimePickerLabels, DateTimePickerProps } from './components/date-time-picker'`.

**Quyết định spec để ngỏ:**
- **Múi:** `const machine = useMachineTimeZone()` luôn được gọi. `timeZone` mà `isTimeZone` nhận thì dùng; không thì `devWarn('<DateTimePicker> timeZone is not a time zone Intl knows; the zone of the device is used.')` và dùng `machine`; không truyền thì `machine`. `zone` là `undefined` trên server và trong lần render hydrate.
- **Hook:** `usePickerField<string>({ name: 'DateTimePicker', …, closesOnReset: true })`, rồi `popupId`, `titleId`, `listId` (ba `useId`, theo thứ tự đó).
  - `textOf`: `''` khi không giá trị hay chưa có `zone`; còn lại `instantText(parseInstant(v)!, zone, locale, options)`.
  - `minMs`, `maxMs` = `parseInstant` của `min`, `max` đã kiểm (`undefined` khi không có); mọi phép so dưới đây dùng chúng.
  - `read`: chưa có `zone` thì `invalid`. `readDateTimeText` → `null` là `invalid`. `toIsoInstant(instantOf(date, time, zone))` → `null` là `invalid`. Thời điểm ngoài `[minMs, maxMs]` hay `isDateUnavailable(dayInZone(...))` là `unavailable`. Còn lại là chuỗi ISO đó.
  - `syncKey`: `` `${value ?? ''}|${locale}|${zone ?? ''}|${hourCycle}|${precision}` ``. `limits`: `[min, max, isDateUnavailable]`. `equals`: `parseInstant(a) === parseInstant(b)`.
  - `hiddenText`: `''` khi không giá trị, còn lại `toIsoInstant(parseInstant(v)!)`: form luôn nhận dạng UTC (§3.7), kể cả khi `value` viết `+07:00` hay có giây; bản thân giá trị giữ nguyên.
  - `messages`: `labels.invalidDate`, `labels.unavailableDate` với mặc định ở Global Constraints.
- **Calendar:** `value` = `dayInZone(value)`; `min`, `max` = `dayInZone` của `min`, `max`; `isDateUnavailable`, `weekStartsOn`, `locale`, `labels` như DatePicker; `today` = `todayGiven ?? clock`. `clock` đọc `todayIn(zone)` trong layout effect khi mở (như `clock` của DatePicker, không phải `todayIso()`).
- **Mở:** nút (`useTriggerPress`) hay Alt+↓ (không Ctrl, Meta), như DatePicker. Không làm gì khi `disabled`, `readOnly` hay `zone === undefined`; rồi `entry.readPending()`, `request(true)`. Nội dung popup chỉ render khi `open && zone !== undefined`. Nút trong thứ tự Tab, `onMouseDown={markButtonPress}`; popup `onBlur={popupBlur}`.
- **Khi popup hiện** (`onShown`): focus ngày có tab stop của lưới, với `focusWanted` y như DatePicker; `centerRow` cột giờ ở dòng ✓, không có thì `nearestSlot` của giờ giá trị; không giá trị thì `scrollTop = 0`.
  - Sau `centerRow`, `scrollTop` làm tròn tới bội số gần nhất của chiều cao một dòng (đo `offsetHeight` của dòng, 30px), trong giới hạn cuộn: đầu cột luôn là một dòng trọn vẹn. Đây là hình D1 (b): mockup vẽ tám dòng 13:00–16:30, ✓ 14:30 ở dòng thứ tư; chỉ căn giữa thì đầu và cuối cột hiện nửa dòng 12:30 và 16:30. Claude chốt; luật này chỉ ở DateTimePicker, `centerRow` và TimePicker không đổi (ảnh chuẩn T1 giữ nguyên).
- **Ngày của cột:** `day = dayInZone(value) ?? today`. `slots = daySlots(day, zone, { step, min: minMs, max: maxMs })` (`useMemo`), và rỗng khi `isDateUnavailable(day)` (Claude chốt: một giờ chọn ở đó sẽ ra ngày bị khoá). `TimeList` nhận `variant="column"`, `tabIndex={0}`, `aria-labelledby={titleId}`, `value` là giờ treo tường của giá trị khi có, `isUnavailable` luôn `false`.
- **Dòng bàn phím** (`active`, theo giờ): chỉ có khi danh sách có focus.
  - `onFocus`: `setActive((a) => a ?? rowFor(held))`, với `rowFor` = dòng của giờ giá trị (gần nhất khi lệch bước), không giá trị thì dòng đầu. `onBlur`: `null`.
  - Popup đóng hay `slots` không còn giờ đó: `null` (hai layout effect của TimePicker).
  - `aria-activedescendant` trỏ vào `timeOptionId(listId, current)`.
- **Phím trên danh sách:** ↓/↑ dời một dòng, dừng ở hai đầu; Home/End; mỗi lần dời `revealRow`. Enter (có hay không Ctrl, Alt, Meta) và Space chọn dòng bàn phím. Các phím này `preventDefault`; Esc và Tab để trình duyệt.
- **Bấm (Enter, Space) một ngày** (`onClick` của popup, `button[data-date]` không `aria-disabled`; không làm gì khi `readOnly`):
  1. `time` = giờ treo tường của giá trị (cắt giây khi `'minute'`), không giá trị thì `'00:00'`.
  2. `ms = clampInstant(instantOf(date, time, zone), { min: minMs, max: maxMs, precision })`; `null` thì không làm gì.
  3. `entry.commit(toIsoInstant(ms))`; `setActive(dòng gần nhất với giờ mới)`; focus danh sách (`preventScroll`), `revealRow`. Popup vẫn mở.
- **Chọn một giờ** (bấm dòng, Enter, Space; không làm gì khi `readOnly`): `entry.commit(toIsoInstant(instantOf(day, precision === 'second' ? slot + ':00' : slot, zone)))`, focus ô gõ, `request(false)`.
- **Định vị:** `useFloating({ open, reference: () => frameRef.current, floating: contentRef, side: 'bottom', align: 'start', offset: 6 })`; `usePopover(contentRef, { …, restoreFocusTo: () => inputRef.current, onShown })`.
- **Prop sai:** `checkedTimeOptions('DateTimePicker', …)`; `checkedLimits('DateTimePicker', min, max, 'instant')`; `checkedIso('DateTimePicker', 'today', today)`; `checkedInstant` cho `defaultValue`, `value`. Thứ tự: `step`/`precision`/`hourCycle`, `timeZone`, `min`/`max`, `today`, `defaultValue`, `value`.
- **DOM:** khối "Cấu trúc (D1)" của §6.3. Gốc `PickerFrame` với `className={clsx('flg-date-time-picker', className)}`. Popup `className="flg-surface flg-date-picker-popup flg-date-time-picker-popup"`. Vạch là `<div className="flg-divider" data-orientation="vertical" aria-hidden="true" />`.

- [ ] **Step 1: Viết test**

`index.test.ts`: thêm `'DateTimePicker'` giữa `'DatePicker'` và `'Dialog'`.

`DateTimePicker.test.tsx`, dựng như `DatePicker.test.tsx` (stub popover, `hasFocus` mock, `resetDevWarnings`). Khung `DTP` có `aria-label="Meeting"`, `locale="vi-VN"`, `timeZone="Asia/Ho_Chi_Minh"`, `today="2026-11-14"`. Helper: `input()`, `button()` (tên "Choose date and time"), `popup()`, `list()` (`role="listbox"`, `hidden: true`), `row(t)` (`[data-time="t"]`), `active()`, `day(iso)`, `hidden()`, `key`, `type`, `leave`, `aTaskLater`, `n`. Mọi lời cảnh báo so đúng từng chữ, có `WARN_PREFIX`.

Mỗi ý dưới đây là một test; tên trước dấu hai chấm, giá trị là của assertion.
- **Markup:**
  - `renders the text with a timeZone on the server, and none without, with the hidden value either way`: `renderToString`, `defaultValue="2026-11-14T07:30:00.000Z"`, `name="at"` → ô gõ `'14/11/2026 14:30'`, input ẩn `'2026-11-14T07:30:00.000Z'`, không `.flg-calendar`. Không `timeZone` → ô gõ `''`, placeholder `'dd/mm/yyyy hh:mm'`, input ẩn như trên.
  - `is a frame with a text input and a calendar button in the Tab order`: gốc `.flg-date-picker.flg-date-time-picker[data-size="md"]`; ô gõ `role` textbox, `autocomplete="off"`; nút không `tabindex`, `aria-haspopup="dialog"`, `aria-controls` = id popup, có `rect` (`CalendarIcon`); popup `popover="auto"`, `role="dialog"`, tên "Choose date and time", đúng ba lớp. `en-US`: `n(placeholder) === 'mm/dd/yyyy hh:mm AM'`.
  - `takes every word from labels`; `sends ref, id, required, aria-* and HTML props to the input; className and style to the root`.
- **Popup:**
  - `opens on the month of the value, the focus on its day, with the time column beside the calendar`: `defaultValue="2026-11-17T07:30:00.000Z"`, bấm nút → tiêu đề lịch `'tháng 11 năm 2026'`; `document.activeElement === day('2026-11-17')`; vạch `[data-orientation="vertical"][aria-hidden="true"]`; tiêu đề cột `'Time'` có id = `aria-labelledby` của danh sách; danh sách `className === 'flg-time-list'`, `tabindex="0"`; 48 dòng; chỉ 14:30 `aria-selected="true"`; không `data-highlighted`.
  - `opens on today's month without a value and lists today's times`: focus ở 2026-11-14.
  - `keeps the time and the popup open when a day is pressed, and sends the focus to the time column`: bấm 2026-11-20 → `onValueChange('2026-11-20T07:30:00.000Z')`, chữ `'20/11/2026 14:30'`, `aria-expanded="true"`, `document.activeElement === list()`, `active()` 14:30.
  - `sets 00:00 when a day is pressed without a value` → `'2026-11-19T17:00:00.000Z'`.
  - `moves a pressed day into min and max`: `min="2026-11-20T02:00:30Z"`, giá trị 17/11 08:00 (`'2026-11-17T01:00:00.000Z'`), bấm 20 → `'2026-11-20T02:01:00.000Z'`.
  - `chooses a time on a press, on the chosen day, and closes with the focus in the input`: bấm 16:00 → `'2026-11-17T09:00:00.000Z'`, đóng, focus ô gõ; không giá trị → ngày của `today`.
  - `drops the times outside min and max, and every time of a day isDateUnavailable locks`: `min="2026-11-17T03:00:00Z"` → dòng đầu `'10:00'`; không giá trị, `isDateUnavailable` khoá `today` → 0 dòng.
- **Phím ở cột giờ:**
  - `puts the keyboard row on the value's time when the column takes the focus, the nearest off the step, the first without a value, and none once it leaves`: `14:30`; `'2026-11-17T07:40:00.000Z'` → 14:30; không giá trị → 00:00; blur → không `data-highlighted`, không `aria-activedescendant`.
  - `moves the keyboard row with the arrows, Home and End, and stops at both ends`: `aria-activedescendant` theo nó.
  - `chooses the keyboard row with Enter, Ctrl+Enter or Space, and closes`.
- **Gõ:**
  - `reads a date and a time typed in the locale and writes them back`: `'14/11/2026 1430'` → `'2026-11-14T07:30:00.000Z'`, chữ `'14/11/2026 14:30'`; `'14/11/2026'` → `'2026-11-13T17:00:00.000Z'`, chữ `'14/11/2026 00:00'`; `en-US` `'11/14/2026 2:30 pm'` → `n(chữ) === '11/14/2026 2:30 PM'`.
  - `writes seconds with precision second`: `'14/11/2026 14:30:15'` → `'2026-11-14T07:30:15.000Z'`.
  - `says "Invalid date" and "This date is not available", keeping text and value`: `'31/11/2026 14:30'`, `'14/11/2026 25:00'` → Invalid; trước `min`, sau `max`, ngày bị `isDateUnavailable` khoá → not available.
  - `writes the text in a new timeZone without reporting it`: rerender `timeZone="UTC"` → `'14/11/2026 07:30'`, không `onValueChange`.
  - `commits on Ctrl+Enter in a form and submits the new instant`: `<form onSubmit>`; `'14/11/2026 9'`, `key('Enter', { ctrlKey: true })` → input ẩn `'2026-11-14T02:00:00.000Z'` ngay sau keydown.
- **Form, Field:**
  - `submits the instant in UTC, and '' without a value; form goes on both inputs`.
  - `resets to defaultValue, drops the message and closes`.
  - `disables the input, the button and the hidden input together`.
  - `takes label, description, required and disabled from a Field, and gives it its message`.
  - `opens nothing while read-only or disabled; a day or a time pressed in a popup open while read-only changes nothing`: nút `aria-disabled="true"` khi chỉ đọc.
  - `asks a controlling parent instead of opening`: `open={false}`, bấm nút → `onOpenChange(true)`, không `.flg-calendar`.
- **Cảnh báo dev:**
  - `ignores a value, defaultValue, min or max that is no instant`: lời của `checkedInstant` cho bốn tên, với `'2026-11-14T14:30'`.
  - `ignores min after max`: lời của Task 2.
  - `uses 30, the locale's hour cycle and minute for a bad step, hourCycle or precision`: ba lời của Task 1 với `<DateTimePicker>`.
  - `uses the zone of the device for a timeZone Intl does not know`: `timeZone="Asia/Hanoi"` (lỗi gõ hay gặp: múi của Việt Nam là `Asia/Ho_Chi_Minh`) → lời của §5, chữ theo `machineTimeZone()`, không throw.

Review Focus:
- RF1 `shows its text after hydration in the zone of the machine, with no warning`: `renderToString` không `timeZone` vào một container, `hydrateRoot` trong `act`, spy `console.error`. Ngay sau `act`: ô gõ là `instantText(…, machineTimeZone(), 'vi-VN', …)`; `console.error` không được gọi.
- RF2 `keeps a value with an offset and seconds under minute precision`: `value="2026-11-14T14:30:15+07:00"`, `onValueChange` spy. Chữ `'14/11/2026 14:30'`, input ẩn `'2026-11-14T07:30:15.000Z'`. `leave()`, Enter → không gọi. Mở → không dòng `aria-selected="true"`. Focus danh sách → `active()` 14:30. Bấm 18 → `'2026-11-18T07:30:00.000Z'`.
- RF3 `puts the text back a task after a controlled parent refuses a typed, a pressed day or a pressed time, and keeps no keyboard row from a refused opening`: `value="2026-11-17T07:30:00.000Z" onValueChange={() => {}}`.
  - Gõ `'18/11/2026 09:00'`, `leave()`, một task → `'17/11/2026 14:30'`.
  - Mở, bấm 20, một task → chữ và input ẩn về giá trị cũ; popup mở; `td[aria-selected="true"]` vẫn ở 17.
  - Bấm 16:00, một task → chữ cũ.
  - `open={false}` + bấm nút; rerender `open` → không `data-highlighted` khi danh sách chưa có focus.
- RF4 `follows daylight saving time in the column and on a pressed day`: `timeZone="America/New_York"`.
  - Giá trị `'2026-03-07T07:30:00.000Z'` (02:30), bấm 2026-03-08 → `'2026-03-08T07:30:00.000Z'`, chữ `'08/03/2026 03:30'`, không `row('02:00')`, `row('02:30')`, `active()` 03:30.
  - Gõ `'08/03/2026 02:30'` → cùng giá trị.
  - Giá trị `'2026-11-01T12:00:00.000Z'` → một `row('01:30')`; bấm nó → `'2026-11-01T05:30:00.000Z'`.
- RF5 `takes today in its zone, not on the machine's calendar`: `vi.useFakeTimers({ toFake: ['Date'] })`, `vi.setSystemTime(Date.parse('2026-11-14T20:00:00Z'))`, không `today`, không giá trị. Mở → `day('2026-11-15')` có `aria-current="date"` và focus. Bấm 08:00 → `'2026-11-15T01:00:00.000Z'`.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/date-time-picker src/index.test.ts`. Expected: FAIL: thiếu `./DateTimePicker`, thiếu export `'DateTimePicker'`.

- [ ] **Step 3: `variant` của `TimeList`, `DateTimePicker.tsx` (`'use client'`), `index.ts` của thư mục, export gốc.** Thêm `'src/components/date-time-picker/DateTimePicker.tsx'` vào `CLIENT_MODULES` (`scripts/check-use-client.ts`), sau TimePicker.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2, rồi `--project unit-react18` với `src/components/date-time-picker src/components/time-picker`; rồi `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client`. Expected: PASS; `check:use-client` đếm thêm một module client.

- [ ] **Step 5: Commit**

```bash
git add src/components/time-picker/time-list.tsx src/components/date-time-picker/DateTimePicker.tsx src/components/date-time-picker/index.ts src/components/date-time-picker/DateTimePicker.test.tsx src/index.ts src/index.test.ts scripts/check-use-client.ts
git commit -m "feat(date-time-picker): a date and a time in a time zone, typed or picked

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: CSS, forced colors, lớp của gói, nhãn tương phản

**Files:**
- Create: `src/styles/components/date-time-picker.css`
- Modify: `src/styles/index.css`, `src/styles/preferences.css`, `scripts/check-dist-css.ts`, `scripts/contrast-exceptions.ts`, `scripts/lib/contrast.test.ts`, `docs/superpowers/specs/2026-10-01-fl-glass-ui-phase-0-1-design.md` (§4.9)

**Interfaces:**
- Consumes: lớp DOM của Task 4.
- Produces: `flg-date-time-picker`, `flg-date-time-picker-popup`, `flg-time-column`, `flg-time-column-title` trong `styles.css` và `core.css`.

- [ ] **Step 1: Test trước**

Thêm bốn lớp vào `SHIPPED_CLASSES`, sau `'flg-time-option-period'`. Trong `contrast.test.ts`, test `names the DateTimePicker in the rows it shares (spec phase 7 §4.4)`, với `d(row)` như test của TimePicker (test đó không đổi, nên các chữ của Plan A phải còn nguyên):

```ts
expect(d(1)).toContain('the frame of a DateTimePicker');
expect(d(2)).toContain('the highlighted time of the time column of a DateTimePicker');
expect(d(6)).toContain('the AM/PM of a time in the time column of a DateTimePicker');
expect(d(8)).toContain('a time in the time column of a DateTimePicker');
expect(d(9)).toContain('the AM/PM of the highlighted time in the time column of a DateTimePicker');
expect(d(12)).toContain('the AM/PM of a time in the time column of a DateTimePicker under the pointer');
```

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm build && pnpm check:dist-css`; `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/contrast.test.ts`. Expected: `check:dist-css` nêu bốn lớp thiếu ở `styles.css` và `core.css`; test nhãn FAIL.

- [ ] **Step 3: `date-time-picker.css`** (`@layer flg.components`; `@import` ngay sau `time-picker.css` trong `src/styles/index.css`)

Giá trị của §4.3 D1. Khung, nút, viền khi mở, lỗi, popup (đệm 12px, bo, cách 6px) và dòng T1 đã có ở `date-picker.css`, `menu.css`, `time-picker.css`. Selector:
- `.flg-date-time-picker > .flg-input > input`: chữ số đều (D1 `.mk-tn`).
- `.flg-date-time-picker-popup`: `display: flex; gap: 12px; width: auto; max-width: none` (D1 `.mk-p1`).
- `.flg-time-column`: `display: flex; flex: none; flex-direction: column; min-width: 84px; width: max-content`.
- `.flg-time-column-title`: `display: flex; align-items: center; height: 34px; margin-bottom: 4px; padding-left: 12px; font: var(--flg-weight-semibold) var(--flg-text-sm) var(--flg-font-sans)` (D1 `.mk-tlh`).
- `.flg-time-column > .flg-time-list`: `box-sizing: border-box; height: 242px; max-height: none; padding: 4px; overflow-y: auto; overscroll-behavior: contain; font-size: var(--flg-text-sm); outline: none`. Thanh cuộn mảnh và `scroll-padding-block` đến từ `.flg-time-list` của T1.
- `.flg-time-column > .flg-time-list:focus-visible .flg-time-option[data-highlighted]`: `position: relative; z-index: 1; outline: 2px solid var(--flg-focus-outline-color); outline-offset: 2px; box-shadow: var(--flg-focus-ring)` (D1 `.mk-fv`).
- `@media (max-width: 639.98px)` (cùng ngưỡng với `dialog.css`), §4.3 "Màn hẹp":
  - popup `flex-direction: column; width: 278px; max-width: calc(100vw - 32px)`;
  - `> .flg-divider` `width: 100%; height: 1px; min-height: 0; align-self: auto`;
  - `.flg-time-column` `width: 100%; min-width: 0`; danh sách `height: 158px`.

`preferences.css`, trong khối `forced-colors` có sẵn, sau luật `.flg-time-option`: `.flg-time-column > .flg-time-list:focus-visible .flg-time-option[data-highlighted] { outline-color: CanvasText; }` (dòng có `forced-color-adjust: none`, nên vòng mất màu nếu không đặt; như ngày đã chọn có focus của Calendar). Không khối `prefers-contrast` mới (§4.4).

- [ ] **Step 4: Nhãn §4.9** (cùng cặp màu, không check mới)

`contrast-exceptions.ts`:
- Dòng 1: `the frame of a TimePicker, ` → `the frame of a TimePicker, the frame of a DateTimePicker, `.
- Dòng 2: sau `the button of a UserMenu` thêm `, on the highlighted time of the time column of a DateTimePicker while it has the keyboard focus`.
- Dòng 6: sau `the AM/PM of a time in the list of a TimePicker, ` thêm `the AM/PM of a time in the time column of a DateTimePicker, `.
- Dòng 8: `or a time in the list of a TimePicker, a ` → `or a time in the list of a TimePicker, a time in the time column of a DateTimePicker, a `.
- Dòng 9: sau `the AM/PM of the highlighted time in the list of a TimePicker` thêm `, the AM/PM of the highlighted time in the time column of a DateTimePicker`.
- Dòng 12: sau `the AM/PM of a time in the list of a TimePicker under the pointer` thêm `, the AM/PM of a time in the time column of a DateTimePicker under the pointer`.

Spec 0+1 §4.9, cùng sáu dòng, tiếng Việt, mỗi chỗ ghi "(giai đoạn 7, Plan B)": khung của DateTimePicker; vòng focus trên dòng bàn phím của cột giờ; chữ AM/PM của giờ trong cột giờ; dòng bàn phím của cột giờ; chữ AM/PM trên dòng bàn phím của cột giờ; chữ AM/PM trên dòng đang rê chuột của cột giờ.

- [ ] **Step 5: Chạy, thấy qua.** Run: `pnpm build && pnpm check:dist-css && pnpm check:contrast`; `contrast.test.ts` (scripts); `src/docs/ExceptionTable.test.tsx` (unit); `pnpm lint && pnpm format:check`. Expected: PASS; không cặp, không ngoại lệ mới; bảng vẫn 43 dòng.

- [ ] **Step 6: Commit**

```bash
git add src/styles/components/date-time-picker.css src/styles/index.css src/styles/preferences.css scripts/check-dist-css.ts scripts/contrast-exceptions.ts scripts/lib/contrast.test.ts docs/superpowers/specs/2026-10-01-fl-glass-ui-phase-0-1-design.md
git commit -m "feat(date-time-picker): the popup of D1, its forced colours and its contrast rows

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Story, docs, test kiểu, `check:rsc`, size-limit

**Files:**
- Create: `src/components/date-time-picker/DateTimePicker.stories.tsx`, `src/components/date-time-picker/DateTimePicker.mdx`, `src/components/date-time-picker/DateTimePicker.test-d.ts`
- Modify: `scripts/rsc-probe.mjs`, `src/docs/Accessibility.mdx`, `.size-limit.json`

**Interfaces:**
- Consumes: Task 4–5; `Field`, `Input`, `Dialog`; `realUserEvent`, `settled`; `instantText`, `machineTimeZone` (story không có `timeZone`).
- Produces: story giao diện `components-datetimepicker--date-time-fields`, `--date-time-open`, `--date-time-open-en-us`, `--date-time-open-phone`; bảy story `no-visual`.

`meta`: `title: 'Components/DateTimePicker'`, `args: { onValueChange: fn(), onOpenChange: fn() }`, `parameters: { stage: 'viewport' }`. Nội dung của D1: `Field` "Thời gian hẹn" rộng 250px, `locale="vi-VN"`, `timeZone="Asia/Ho_Chi_Minh"`, `today="2026-11-14"`, `labels={VI}`. `VI`: "Chọn ngày giờ" cho `openPicker` và `dialog`, "Giờ", "Ngày không hợp lệ", "Ngày này không chọn được", "Tháng trước", "Tháng sau".
- Popup ở top layer không làm stage cao thêm: story mở popup đặt wrapper `minHeight` (420, điện thoại 640) và kiểm đáy popup trong stage (`endsInsideTheStage` của `TimePicker.stories.tsx`).
- Mọi story giao diện tới hình của nó trong play function, nên gắn `visual-after-play`: harness chỉ chờ play xong khi có tag đó, hover hay tag viewport (`tests/visual/stories.visual.ts`).
- Không kiểm bề rộng phụ thuộc font: cột giờ nở theo "00:00" của font đang dùng, nên kiểm `≥ 84` và tổng của popup, không kiểm 387.

Story giao diện:
1. `DateTimeFields` (D1 (a), (c)): lưới `repeat(2, 250px)`, cách 20px. Ô (a) có `defaultValue="2026-11-14T07:30:00.000Z"`; ở ô (c) play gõ `'31/11/2026 14:30'` rồi Tab. Kiểm:
   - khung 250; chữ `'14/11/2026 14:30'`; placeholder `'dd/mm/yyyy hh:mm'`;
   - ô thứ hai `aria-invalid="true"`, lỗi Field `'Ngày không hợp lệ'`;
   - `fontVariantNumeric` `'tabular-nums'`; nút 24 × 24, `svg` 16 × 16 có `rect`;
   - cuối play không phần tử nào có focus.
2. `DateTimeOpen` (D1 (b)): `defaultValue="2026-11-17T07:30:00.000Z"`. Play bấm nút (thật), `{Tab}`, `{ArrowDown}`, `settled`. Kiểm:
   - popup cách khung 6px, mép trái bằng khung, `display` `'flex'`, `gap` `'12px'`;
   - lịch 252; vạch rộng 1, cao bằng lịch; cột ≥ 84; popup rộng `12 + 252 + 12 + 1 + 12 + cột + 12 + 2` (±0.5);
   - tiêu đề cột cao 34, chữ `'Giờ'`, `marginBottom` `'4px'`; danh sách cao 242, `paddingTop` `'4px'`, dòng cao 30;
   - dòng đầu thấy được là 13:00, mép trên của nó cách mép trên danh sách 4 (±0.5), như D1 (b);
   - ✓ chỉ ở 14:30; 15:00 là dòng bàn phím và đích `aria-activedescendant`;
   - danh sách là `document.activeElement` và khớp `':focus-visible'`; dòng 15:00 `outlineStyle` `'solid'`, danh sách `outlineStyle` `'none'`;
   - ô 17 `aria-selected`, ô 14 `data-today`.
   Focus giữ nguyên: vòng ở 15:00 là một phần của D1 (b).
3. `DateTimeOpenEnUS` (ngoài mockup): như trên, `locale="en-US"`, play chỉ bấm nút rồi blur ngày có focus. Kiểm:
   - chữ `'11/17/2026 2:30 PM'` (`n`); không dòng nào được tô;
   - cột > 84 và danh sách `scrollWidth <= clientWidth`;
   - mép phải clock của 2:30 PM và 10:00 AM bằng nhau; `period.left − clock.right` là 13 (±0.5).
4. `DateTimeOpenPhone` (ngoài mockup; `tags: ['viewport-390x844']`): play bấm nút rồi blur. Kiểm popup rộng 278, `flexDirection` `'column'`; vạch 252 × 1; cột rộng 252; danh sách cao 158.

Story `no-visual`:
5. `DaylightSaving` (`timeZone="America/New_York"`): `'08/03/2026 02:30'` Tab → chữ `'08/03/2026 03:30'`, input ẩn `'2026-03-08T07:30:00.000Z'`; `'01/11/2026 01:30'` → `'2026-11-01T05:30:00.000Z'`; mở ở 08/03 → không dòng 02:00, 02:30.
6. `NoTimeZone`: `defaultValue="2026-11-14T07:30:00.000Z"`, không `timeZone`. Chữ là `instantText(…, machineTimeZone(), 'vi-VN', …)` của chính trình duyệt. Config Storybook không cố định `timezoneId`, nên story so với múi của trình duyệt; fixture Plan D chạy với `timezoneId` cố định.
7. `TabInPopup`: sau field có `Input` "Ghi chú". Bấm nút → focus ở ngày 17. `{Tab}` → danh sách, dòng bàn phím 14:30. `{Shift>}{Tab}{/Shift}` → ngày 17. `{Tab}{Tab}` → focus ở "Ghi chú", popup đóng.
8. `Keys`: Alt+↓ mở; Tab vào cột; ↓ ↑ Home End (End → đáy dòng 23:30 không quá đáy danh sách; Home → `scrollTop` 0). Enter chọn, đóng, focus ô gõ. Mở lại, Space chọn. Esc thật đóng, giữ chữ, focus ô gõ.
9. `Pointer`:
   - bấm thật một ngày → popup mở, focus ở cột, giờ giữ;
   - rê chuột thật lên một dòng → `data-highlighted` không đổi, nền dòng đó không trong suốt;
   - bấm thật một giờ → đóng, focus ô gõ.
10. `InAForm`:
    - `'14/11/2026 9'` Enter → `FormData.get('at') === '2026-11-14T02:00:00.000Z'`;
    - một ô khác `'15/11/2026 10:00'` với Ctrl+Enter gửi `'2026-11-15T03:00:00.000Z'`;
    - reset về mặc định, không lời báo.
11. `InADialog`: trong `Dialog` modal, Alt+↓ mở; Esc thật → popup đóng, `dialog.open` vẫn `true`, focus ô gõ; Esc lần hai → `dialog.open` `false`.

- [ ] **Step 1: Viết story theo danh sách trên.**

- [ ] **Step 2: Chạy.** Run: sáu lần chạy story của `src/components/date-time-picker`. Expected: PASS, cả axe sau play function. Code đã có từ Task 4–5 nên không có bước đỏ. Kiểm tra fail thì sửa component hay CSS; chỉ sửa kiểm tra khi nó nói khác spec, và ghi lý do vào ledger.

- [ ] **Step 3: Test kiểu và `check:rsc`**

`DateTimePicker.test-d.ts` theo `TimePicker.test-d.ts`:
- `value` là `string | null | undefined` (`@ts-expect-error` `new Date()`); `defaultValue`, `min`, `max`, `timeZone`, `today` là `string | undefined`;
- `onValueChange` là `((value: string | null) => void) | undefined`;
- `step` là `number | undefined`; `hourCycle` là `'h12' | 'h23' | undefined`; `precision` là `'minute' | 'second' | undefined`; `weekStartsOn` là `0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined`;
- `size` chỉ ba cỡ (`@ts-expect-error` `'xl'`); `DateTimePickerLabels` có năm khoá cộng `previousMonth`, `nextMonth`;
- nhận `required`, `name`, `placeholder`, `'aria-label'`, `onBlur`; `DateTimePickerProps` là object thường.

`rsc-probe.mjs`, sau ca TimePicker, cùng mẫu, hai ca, `file: '../dist/index.js'`, `exportName: 'DateTimePicker'`, `clients: [{ file: '../dist/components/date-time-picker/DateTimePicker.js', exportName: 'DateTimePicker' }]`, `expect: { type: { client: 'DateTimePicker' } }`:
- `label: 'DateTimePicker is a client component: a Server Component that renders it with a timeZone hands it to the client'`, `element: (C) => createElement(C, { name: 'at', defaultValue: '2026-11-14T07:30:00.000Z', timeZone: 'Asia/Ho_Chi_Minh', locale: 'vi-VN' })`; `check` ném lỗi khi bốn prop không tới nơi.
- `label: 'DateTimePicker without a timeZone is a client component too'`, cùng phần tử không có `timeZone`; `check` ném lỗi khi `name` hay `defaultValue` không tới, hay khi có `timeZone`.

HTML từ server (§3.8) đã có ở test markup và RF1 của Task 4.

Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/date-time-picker/DateTimePicker.test-d.ts`; `pnpm build && pnpm check:rsc`. Expected: PASS, có hai ca mới.

- [ ] **Step 4: Docs**

- `DateTimePicker.mdx`: các mục của `TimePicker.mdx` (mỗi mục có `Canvas` của story ở trên), với nội dung §8 nêu:
  - giá trị ISO UTC và dạng nhận vào;
  - `timeZone`, và lời khuyên truyền nó khi render ở server (không có thì ô gõ rỗng tới khi hydrate);
  - giờ mùa hè (ví dụ New York, `Canvas` `DaylightSaving`); `min`/`max` là thời điểm; hiện múi bằng `startContent` hay mô tả của Field.
  - Plan thêm bốn điều:
    - thiếu giờ là 00:00;
    - bấm ngày giữ giờ và để popup mở, bấm giờ thì đóng;
    - `isDateUnavailable` hỏi theo ngày trong `timeZone`;
    - form nhận dạng UTC dù `value` viết `+07:00`.
  - "Do and don't": truyền `timeZone` khi render ở server; `step` ≥ 5; TimePicker cho giờ không có ngày, DatePicker cho ngày không có giờ; không giấu múi khi người dùng ở nhiều múi.
- `Accessibility.mdx`, "Advanced inputs":
  - Gạch **DateTimePicker**: ô gõ đọc như một chuỗi; popup là dialog có lưới của Calendar và listbox giờ mang tên tiêu đề ("Time"); listbox là một điểm Tab sau lưới và trỏ dòng bàn phím bằng `aria-activedescendant`.
  - "Live regions" thêm DateTimePicker.
  - Câu chỉ tới bảng thêm "DateTimePicker (its part in rows 1, 2, 6, 8, 9 and 12)".

Run: `pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS.

- [ ] **Step 5: size-limit**

Run `pnpm build && pnpm exec size-limit --json`. Đặt `limit` = `Math.ceil(size × 1.1)` B cho đúng "JS (all exports)", "CSS (styles.css)", "CSS (core.css)" (§8). Không dùng `pnpm size:record`: nó tính lại cả sáu mục. "JS (DataGrid)" đổi nhẹ (grid dùng DatePicker, giờ qua `usePickerField`) và phải còn dưới giới hạn cũ; không thì dừng, báo lại. Ghi mức tăng vào ledger cho mô tả PR.

Run: `pnpm check:package`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/date-time-picker/DateTimePicker.stories.tsx src/components/date-time-picker/DateTimePicker.mdx src/components/date-time-picker/DateTimePicker.test-d.ts scripts/rsc-probe.mjs src/docs/Accessibility.mdx .size-limit.json
git commit -m "test(date-time-picker): the looks of D1, the behaviour in real browsers, docs and package checks

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/internal src/components/date-time-picker src/components/time-picker src/components/date-picker src/components/data-grid src/index.test.ts src/docs`; `unit-react18` với `src/internal src/components/date-time-picker src/components/time-picker src/components/date-picker src/components/data-grid`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast`
5. Sáu lần chạy story của `src/components/date-time-picker`, của `src/components/time-picker` và của `src/components/date-picker`.
6. `git diff --exit-code befce07 --` sáu file test và story của DatePicker, TimePicker (Task 1 Step 7).

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver: ô gõ đọc như một chuỗi, cột giờ là listbox tên "Time") ghi "chưa kiểm tra" cho mô tả PR, trừ khi chủ dự án làm. Rồi hỏi chủ dự án có push không.

Khi chủ dự án nói push (không phải bước của plan), `gh workflow run visual-update.yml` phải:
- ghi đúng 32 ảnh mới: bốn story giao diện × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors`;
- không ghi lại ảnh nào của DatePicker hay TimePicker. Một ảnh của hai component đó bị ghi lại nghĩa là Task 1 đã đổi pixel: dừng, tìm nguyên nhân.

Mỗi ảnh được so với D1 (`.superpowers/mockups/shots/d1.png`) trước khi mở PR: `DateTimeFields` với (a), (c); `DateTimeOpen` với (b), kể cả cột giờ mở ra với 13:00 trọn ở đầu (luật làm tròn tới dòng của Task 4).
