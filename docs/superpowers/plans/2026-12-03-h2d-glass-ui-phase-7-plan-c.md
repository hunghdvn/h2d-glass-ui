# h2d-glass-ui giai đoạn 7, Plan C: popup dùng chung, Calendar hai tháng, `DateRangePicker` và `MonthPicker`: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `DateRangePicker` (hình R1), `MonthPicker` (hình M1), hàm `dateRangePresets` và prop `numberOfMonths` của `Calendar`, dựng trên phần popup dùng chung mới (`usePickerDialog`) mà DatePicker và DateTimePicker chuyển sang trước, không đổi gì nhìn thấy được.

**Architecture:** Phần popup dialog mà DatePicker và DateTimePicker chép của nhau (mở bằng nút hay Alt+↓, focus vào lưới khi popup hiện, "hôm nay" đọc lúc mở, định vị) dời vào `usePickerDialog`; phần quanh ô gõ vẫn là `usePickerField`/`PickerFrame` của Plan B. `Calendar.tsx` thành `CalendarView` (nội bộ: ngày đầu đang chờ, khoá theo ngày đầu, báo lần bấm thứ hai, ngày có tab stop lúc mount) và `Calendar` (cùng component, kiểu không có prop nội bộ), cộng hai tháng. `date.ts` có tháng và kỳ; `range-rules.ts` là luật khoảng thuần (khoảng được phép, khoá lười theo ngày đầu, khoảng có sẵn). `DateRangePicker` ghép hai `useTypedEntry`, `usePickerDialog` và `CalendarView`; `MonthPicker` là khung DatePicker (`usePickerField`, `PickerFrame`, `usePickerDialog`) với lưới 12 tháng (`month-grid.tsx`).

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6 browser mode, Playwright 1.63), `@floating-ui/dom` 1.8, size-limit 14.1. Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-01-h2d-glass-ui-phase-7-design.md`:
- Task 1: §2 (Plan C, "Thay đổi ở code cũ"); §3.5 (phần popup), §3.8; §9 mục 2; brief Plan C (phần popup dùng chung).
- Task 2: §3.3 "Tháng"; §5 dòng `date.ts`, `date-props.ts`; §6.3 "`dateRangePresets`", phần "Khoá theo ngày đầu đang chờ" và "Khoảng có sẵn" của DateRangePicker; §7 lớp 1 (`date.ts`, `dateRangePresets`); decisions.md điểm 5, 6.
- Task 3: §1 dòng "Calendar hai tháng"; §3.6; §4.3 "Calendar hai tháng (R1)"; §5 (cảnh báo Calendar); §6.3 "`Calendar`"; §7 lớp 1, 2, 5 (Calendar), test kiểu; §8 `Calendar.mdx`; decisions.md điểm 7, 8.
- Task 4: §1 dòng "Khoảng dở"; §3.1, §3.2, §3.5, §3.7, §3.8; §5 (cảnh báo DateRangePicker); §6.1; §6.3 "`DateRangePicker`"; §7 lớp 1, `index.test.ts`, `check:use-client`.
- Task 5: §1 dòng "Màn hẹp"; §3.9; §4.3 "DateRangePicker (R1)"; §4.4; §4.5; §7 lớp 2, 3, 4, 5 (R1), `check:dist-css`; §8 `DateRangePicker.mdx`.
- Task 6: §1 dòng "MonthPicker"; §3.2, §3.7, §3.8; §5 (MonthPicker); §6.3 "`MonthPicker`"; §7 lớp 1; decisions.md điểm 11, 12, ghi chú "Tháng 9".
- Task 7: §4.3 "MonthPicker (M1)", §4.4, §4.5; §7 lớp 2, 3, 5 (M1), `check:dist-css`; §8 `MonthPicker.mdx`.
- Task 8: §3.1 (`check:rsc`); §7 test kiểu, `check:rsc`; §8 Accessibility, size-limit; §9.

**Chia task:** tám task đúng khuôn brief, ba chỗ chỉnh từ code:
- Luật khoảng thuần (`range-rules.ts`: khoảng được phép, khoá lười theo ngày đầu, đọc khoảng có sẵn) đi với Task 2, không với `range-parts.tsx` như spec §5 ghi: chúng không có React, test riêng được, và Task 4 đã là task lớn nhất.
- Test kiểu của `numberOfMonths` ở Task 3 cùng prop; Task 8 giữ test kiểu của DateRangePicker, MonthPicker, `dateRangePresets`.
- Dòng 6 của §4.9 (hàng thứ của tháng thứ hai) sửa ở Task 5 cùng các dòng của DateRangePicker: chỉ DateRangePicker mở hai tháng trong gói.

**Đọc mockup (đã kiểm):**
- R1 vẽ tuần bắt đầu **Thứ Hai** ("Thứ 2" … "CN", ảnh `r1.png` mọi ô). Mọi story R1 và `CalendarTwoMonths` truyền `weekStartsOn={1}`. M1 không có hàng thứ.
- R1 (d): ngày đầu vừa bấm hiện trong ô đầu ("17/11/2026"), ô cuối trống với placeholder, vạch nhấn dưới ô cuối. Plan làm đúng thế (Task 4, "Ô hiện gì").
- Harness nhận mọi thẻ `viewport-<w>x<h>` (`scripts/lib/viewport-tag.ts`, `tests/visual/stories.visual.ts`): `RangePhone` dùng `viewport-360x800`, `RangeMedium` dùng `viewport-700x720`. **Không cần sửa harness.** Khung Vitest chạy story rộng 414px, nên play của story rộng/vừa/điện thoại đặt cỡ cửa sổ bằng `withViewport` (`.storybook/viewport.ts`), như `atSize` của `DateTimePicker.stories.tsx`.

## Global Constraints

- Nhánh `feat/phase-7-plan-c` ở worktree `D:/Repositories/h2d-phase-7-spec`, tạo từ `origin/main` `16d87d0`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-7/p7c/`.
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`. Không thư viện ngày giờ, không dev dependency mới.
- Giá trị là chuỗi, không `Date`. DateRangePicker: `CalendarRange | null`, đầu ≤ cuối; `onValueChange` chỉ khi đủ hai đầu, và `onValueChange(null)` khi người dùng xoá cả hai ô. MonthPicker: `'YYYY-MM'`.
- Mặc định: `locale` `'en-US'`, `size` `'md'`, `weekStartsOn` 0, `allowsUnavailableInRange` false, không có khoảng có sẵn; placeholder `datePattern(locale)` cho cả hai ô, `monthPattern(locale)` cho MonthPicker.
- Chữ DateRangePicker: `openCalendar` và `dialog` "Choose dates", `start` "Start date", `end` "End date", `presets` "Presets", `invalidDate` "Invalid date", `unavailableDate` "This date is not available", `incompleteRange` "Enter both dates".
- Chữ `dateRangePresets`: "Today", "Yesterday", "Last 7 days", "Last 30 days", "This week", "This month", "Last month", "This quarter", "This year".
- Chữ MonthPicker: `openPicker` và `dialog` "Choose month", `previousYear` "Previous year", `nextYear` "Next year", `invalidMonth` "Invalid month", `unavailableMonth` "This month is not available".
- `devWarn`, không throw. Lời mới (`<Calendar> …`, `<DateRangePicker> …`) không chứa giá trị. Lời cũ (`checkedIso`, lời ngày của `checkedLimits`, lời của Calendar, TimePicker, DateTimePicker) không đổi một chữ; MonthPicker và phần ngày của DateRangePicker dùng lời kiểu DatePicker ("như DatePicker", §5).
- Theme mặc định đúng R1, M1 (`.superpowers/mockups/pages/phase-7-range.src.html` phương án `r1`, `m1`; `.superpowers/mockups/shots/r1.png`, `m1.png`). Chữ ô tháng là của `Intl` ("Tháng 9"), không phải "Thg 9" của M1 (chủ dự án duyệt). Không token mới, không dòng §4.9 mới; check mới duy nhất là `date-preset-chip`.
- DatePicker, DateTimePicker, TimePicker không đổi API, DOM (cả thứ tự `useId`), CSS, hành vi, pixel. Chín file `DatePicker.test.tsx`, `.stories.tsx`, `.test-d.ts`, `DateTimePicker.test.tsx`, `.stories.tsx`, `.test-d.ts`, `TimePicker.test.tsx`, `.stories.tsx`, `.test-d.ts` và `Calendar.test.tsx` giống `16d87d0` từng byte. Calendar một tháng giữ DOM và mọi ảnh chuẩn.
- Không RTL (chủ dự án): hai tháng, mũi tên giữa hai ô, cột khoảng có sẵn theo hướng vật lý, trái sang phải.
- CSS: hai tháng trong `calendar.css`; `date-range-picker.css`, `month-picker.css` nạp ngay sau `date-time-picker.css` trong `src/styles/index.css`; lớp mới vào `core.css`.
- Ngoài phạm vi: DataGrid (Plan D), changeset (0.6.0 đi với Plan D), Calendar hơn hai tháng, khoảng ngày kèm giờ.
- Chữ trong repo bằng tiếng Anh.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi cùng lệnh với `--project unit-react18`. `unit-react18` chỉ nhận `*.test.tsx`: test `.ts` chỉ chạy ở `unit`. Script: `--project scripts`.
- Story: một thư mục, một project, một trình duyệt mỗi lần: `pnpm vitest run --project storybook-light --browser=chromium <thư mục>`, rồi `firefox`, `webkit`, rồi ba lần với `storybook-dark` ("sáu lần chạy story"). Không chạy cả bộ.
- Lệnh có trình duyệt chạy với `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw`; không cài trình duyệt.
- Không `pnpm test:fixtures`; không dùng hay kill cổng 5173, 4173, 5174, 4174. Không ghi ảnh chuẩn ở máy; không chạy vitest với `-u`.
- Được chạy: `typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:package`, `check:contrast`, `check:docs-tables`, `check:dist-css`, `check:use-client`, `check:rsc`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR.

## Review Focus

1. **Enter trong ô cuối của một form, hai đầu gõ ngược** (gõ 21/11 rồi 17/11): form gửi `from=2026-11-17`, `to=2026-11-21` ngay ở keydown đó, cả hai input ẩn, trước khi React render (Task 4, RF1).
2. **Component cha controlled từ chối khoảng** (đơn nghỉ trùng lịch): sau lần bấm lịch thứ hai, một khoảng có sẵn hay chữ gõ, hai ô, hai input ẩn và dải trong lịch giữ khoảng của cha; không còn ngày đầu đang chờ; lần mở sau bắt đầu từ khoảng của cha (Task 4, RF2).
3. **Tháng từ backend nằm ngoài `min`/`max`** (`value="2026-12"`, `max="2026-11"`): chữ hiện, focus rồi rời, Enter, mở rồi đóng đều không gọi `onValueChange` và không báo lỗi; ô tháng 12 vẫn đánh dấu chọn và `aria-disabled`; bấm nó không làm gì (Task 6, RF3).
4. **`maxDays` cùng ngày lễ (`isDateUnavailable`) trong cửa sổ, mở từ ô cuối**: chỉ phía sau ngày đầu bị khoá theo độ dài; ngày lễ đầu tiên sau ngày đầu cắt cửa sổ; ngày trước ngày đầu vẫn bấm được và bắt đầu khoảng mới (Task 2 `rangeLock`, Task 4, RF4).
5. **Hai tháng qua ranh giới năm**: → từ 31/12 ở tháng phải dời cửa sổ thành tháng 12 | tháng 1 năm sau, cả hai tiêu đề đổi, focus ở 01/01; `max` trong tháng 1 khoá nút tháng sau và kẹp End (Task 3, RF5).

---

### Task 1: `usePickerDialog`; DatePicker và DateTimePicker chuyển sang

**Files:**
- Create: `src/internal/use-picker-dialog.ts`, `src/internal/use-picker-dialog.test.tsx`
- Modify: `src/internal/use-picker-field.test.tsx`, `src/components/date-picker/DatePicker.tsx`, `src/components/date-time-picker/DateTimePicker.tsx`

**Ranh giới (Claude chốt từ code).** `DatePicker.tsx` 236–289 và `DateTimePicker.tsx` 313, 323–441 là cùng một popup dialog: đồng hồ "hôm nay" đọc lúc mở, `focusGrid`/`focusWanted`, mở (`openCalendar`/`openPicker`), `useTriggerPress`, `usePopover`, `useFloating`, Alt+↓, các thuộc tính ARIA của nút, vỏ popup. Chúng vào một hook mới cạnh `usePickerField`, không vào `usePickerField`: TimePicker dùng `usePickerField` mà không có popup dialog nào, và DateRangePicker (hai ô) dùng popup này mà không dùng được `usePickerField` (một ô).
- **Ở lại từng component:** `useId` khác của nó (tiêu đề và cột giờ của DateTimePicker), nội dung popup, `onClick` của popup (DatePicker chọn ngày rồi đóng; DateTimePicker giữ giờ, để mở, focus sang cột), phím của cột giờ, chữ của nút (`aria-label`, icon), `aria-disabled` của nút (theo `readOnly`), `onMouseDown={markButtonPress}` và `onBlur` của nút, props của ô gõ (placeholder mỗi cái một khác).
- **TimePicker không vào:** popup của nó là listbox ô gõ điều khiển (focus ở lại ô gõ, nút ngoài thứ tự Tab, phím combobox), không có lưới để focus, không có "hôm nay", và `useFloating` của nó có `maxHeight`, `matchWidth`, `onPlaced`. Phần chung chỉ là ba lời gọi hook với tham số khác nhau.
- **Thứ tự `useId`:** `popupId` là `useId` duy nhất của hook, và hai component gọi hook ngay sau `usePickerField`, đúng chỗ `popupId` ở hôm nay. DateTimePicker gọi `titleId`, `listId` sau hook. Thứ tự layout effect trong DateTimePicker đổi (effect của hook chạy trước hai effect của dòng bàn phím); không effect nào đọc kết quả của effect kia, và test cũ là chốt chặn.

**Interfaces:**
- Consumes: `PopoverState` (`usePickerField` trả nó), `useTriggerPress`, `usePopover`, `useFloating`, `useIsoLayoutEffect`.
- Produces (`use-picker-dialog.ts`, không `'use client'`):

```ts
export interface UsePickerDialogOptions {
  popover: PopoverState<HTMLDivElement>; // open, request, report, contentRef, pendingToggle
  frameRef: RefObject<HTMLElement | null>; // the popup opens under it: bottom, start, 6px
  restoreFocusTo: () => HTMLElement | null;
  canOpen: boolean; // false: disabled, read-only, or (DateTimePicker) the zone not known yet
  beforeOpen: () => void; // reads the text that waits (entry.readPending)
  today: { given: string | undefined; read: (() => string) | undefined; key?: string | undefined };
  focusSelector?: string; // default 'button[data-date][tabindex="0"]'
  onShown?: () => boolean; // more to place when it shows; false: tried again when the content comes
}
export interface PickerDialog {
  popupId: string;
  today: string | null; // today.given, else the clock read as it opened
  openPopup: () => void; // canOpen, then beforeOpen, then request(true)
  openKey: (event: KeyboardEvent<HTMLInputElement>) => boolean; // Alt+ArrowDown handled: true
  button: Pick<ButtonHTMLAttributes<HTMLButtonElement>,
    'aria-haspopup' | 'aria-expanded' | 'aria-controls' | 'onPointerDown' | 'onPointerCancel' | 'onClick'>;
  popup: { ref: MutableRefObject<HTMLDivElement | null>; popover: 'auto'; role: 'dialog'; id: string };
}
export function usePickerDialog(options: UsePickerDialogOptions): PickerDialog;
export function isOpenKey(event: { key: string; altKey: boolean; ctrlKey: boolean; metaKey: boolean }): boolean;
export function pressedCell(target: EventTarget, attribute: 'date' | 'month'): string | null;
```

- Hành vi: đồng hồ là layout effect `[open, today.given, today.key]` (`open && given === undefined && read` thì `setClock(read())`). Hai cờ "chờ" (ô focus, `onShown`) đặt trong `onShown` của `usePopover`, thử lại trong layout effect `[open, today, today.key]`, xoá khi đóng. `openKey`: `isOpenKey` (ArrowDown với Alt, không Ctrl, không Meta) thì `preventDefault`, mở khi đang đóng, trả `true`. `pressedCell`: `closest('button[data-<attribute>]')`, `null` khi không có hay `aria-disabled="true"`. Người gọi kiểm `isComposing` trước `openKey`.

- [ ] **Step 1: Viết test**

`use-picker-field.test.tsx`, trong `describe` của test thứ tự id có sẵn, một test chốt chặn mới (qua cả trước khi DateTimePicker đổi):

```tsx
const withH = (id: string, n: number) => `${id.slice(0, -1)}H${n.toString(32)}${id.slice(-1)}`;
it('keeps the order of the ids of a DateTimePicker (error, popup, title, list)', async () => {
  const host = await hydrated(<DateTimePicker aria-label="At" timeZone="UTC" today="2026-11-14" />);
  leaveWith(within(host).getByRole('textbox'), 'x');
  const error = errorIn(host).id;
  const button = within(host).getByRole('button');
  expect(button.getAttribute('aria-controls')).toBe(withH(error, 1));
  act(() => button.click());
  expect(host.querySelector('.flg-time-column-title')!.id).toBe(withH(error, 2));
  expect(host.querySelector('.flg-time-list')!.id).toBe(withH(error, 3));
});
```

`use-picker-dialog.test.tsx`. Harness `Probe`: `usePickerField<string>` (đọc `/^\d$/`), `usePickerDialog`, popup có ba `<button data-date>` (`'2026-11-13'`, `'2026-11-14'` có `tabIndex={0}`, `'2026-11-15'` có `aria-disabled="true"`); prop `today`, `focusSelector`, `onShown`, `canOpen`. Stub popover và `document.hasFocus` như `DatePicker.test.tsx`.
- `opens on Alt+ArrowDown only, reading the waiting text first`: gõ `'7'`; Ctrl+Alt+↓, Meta+Alt+↓ → đóng; Alt+↓ → `aria-expanded="true"`, giá trị `'7'` đã chốt trước khi mở (`onValueChange` gọi trước `onOpenChange`). `isOpenKey` của `{ key: 'ArrowUp', altKey: true }` là `false`.
- `opens nothing while canOpen is false`.
- `focuses the cell with the tab stop when it shows, and when that cell comes later`: Probe chỉ vẽ ô khi có `today`; mở không `today` → không focus; ngay sau đồng hồ → `document.activeElement` là ô `'2026-11-14'`.
- `reads today from the clock as it opens when none is given, and not before`: `vi.useFakeTimers({ toFake: ['Date'] })`, `vi.setSystemTime(new Date(2026, 10, 14, 9))`; trước khi mở `today` là `null`; mở → `'2026-11-14'`; `today.given` thắng.
- `focuses a month cell through focusSelector, and runs onShown again until it can`: `focusSelector='button[data-month][tabindex="0"]'`; `onShown` trả `false` lần đầu, `true` lần sau → gọi đúng hai lần.
- `pressedCell reads a day or a month, and nothing from a locked one`: `'2026-11-13'`, `null` cho ô `aria-disabled`, `null` cho phần tử ngoài ô, `'2026-09'` cho `button[data-month="2026-09"]`.

- [ ] **Step 2: Chạy.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/use-picker-field.test.tsx src/internal/use-picker-dialog.test.tsx`. Expected: test thứ tự id của DateTimePicker PASS (code chưa đổi); `use-picker-dialog.test.tsx` FAIL: thiếu `./use-picker-dialog`.

- [ ] **Step 3: Viết `use-picker-dialog.ts`.** Thân là code của `DatePicker.tsx` dời sang, giữ comment; cờ `onShown` là `columnWanted` của DateTimePicker. Thứ tự gọi trong hook: `useId`, `useState` đồng hồ, layout effect đồng hồ, hai ref cờ, layout effect cờ, `useTriggerPress`, `usePopover`, `useFloating`.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2, rồi `--project unit-react18` với hai file đó. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/internal/use-picker-dialog.ts src/internal/use-picker-dialog.test.tsx src/internal/use-picker-field.test.tsx
git commit -m "feat(internal): usePickerDialog, the dialog popup of a picker

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: DatePicker và DateTimePicker gọi hook**
- DatePicker: `const dialog = usePickerDialog({ popover: { open, request, report, contentRef, pendingToggle }, frameRef, restoreFocusTo: () => inputRef.current, canOpen: !disabled && !readOnly, beforeOpen: entry.readPending, today: { given: todayGiven, read: todayIso } })` thay `useId` của popup. `handleKeyDown`: `isComposing` → return; `dialog.openKey(event)` → return; còn lại `entry.inputProps.onKeyDown`. Nút: `{ ref, 'aria-label', 'aria-disabled', onBlur, onMouseDown: markButtonPress, ...dialog.button, children }` với cùng giá trị như nay. Popup: `<div {...dialog.popup} aria-label className onClick onBlur>`. `handlePopupClick` dùng `pressedCell(event.target, 'date')`. Calendar nhận `today={dialog.today ?? undefined}`.
- DateTimePicker: như trên với `canOpen: !disabled && !readOnly && zone !== undefined`, `today: { given: todayGiven, read: zone === undefined ? undefined : () => todayIn(zone), key: zone }`, `onShown: () => placeColumn()`. `day` dùng `dialog.today`. Bỏ `focusGrid`, `focusWanted`, `columnWanted` và effect của chúng.

- [ ] **Step 7: Chốt chặn**

Run:
1. `git diff --exit-code 16d87d0 -- src/components/date-picker/DatePicker.test.tsx src/components/date-picker/DatePicker.stories.tsx src/components/date-picker/DatePicker.test-d.ts src/components/date-time-picker/DateTimePicker.test.tsx src/components/date-time-picker/DateTimePicker.stories.tsx src/components/date-time-picker/DateTimePicker.test-d.ts`
2. Unit (hai project): `src/internal src/components/date-picker src/components/date-time-picker src/components/time-picker src/components/data-grid/DataGrid.filter-ranges.test.tsx src/components/data-grid/DataGrid.controls-words.test.tsx`.
3. Sáu lần chạy story của `src/components/date-picker`, rồi sáu lần của `src/components/date-time-picker`.
4. `pnpm typecheck && pnpm lint`

Expected: không diff, mọi test PASS. Test cũ fail thì sửa hook hay component, không sửa test. Ảnh chuẩn của hai component được kiểm ở CI.

- [ ] **Step 8: Commit**

```bash
git add src/components/date-picker/DatePicker.tsx src/components/date-time-picker/DateTimePicker.tsx
git commit -m "refactor(date-picker, date-time-picker): open their popup through usePickerDialog

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Tháng, kỳ và khoảng: `date.ts`, `checkedRange`, `range-rules.ts`, `dateRangePresets` cùng export

**Files:**
- Create: `src/components/date-range-picker/presets.ts`, `src/components/date-range-picker/presets.test.ts`, `src/components/date-range-picker/range-rules.ts`, `src/components/date-range-picker/range-rules.test.ts`, `src/components/date-range-picker/index.ts`
- Modify: `src/internal/date.ts`, `src/internal/date.test.ts`, `src/internal/date-props.ts`, `src/internal/date-props.test.ts`, `src/index.ts`, `src/index.test.ts`

**Interfaces:**
- Consumes: `dateTimeFormat`, `formatDate`, `parseIso`, `toIso`, `addDays`, `addMonths`, `isIsoMonth`, `isUnavailable`, `startOfWeek`, `endOfWeek`, `compareIso`, `devWarn`; kiểu `CalendarRange` (`import type`).
- Produces (`date.ts`):
  - `formatMonth(month: string, locale: string): string`; `monthPattern(locale: string): string`; `parseMonth(text: string, locale: string): string | null`
  - `monthShortName(month: string, locale: string): string` (`{ month: 'short' }`, `calendar: 'gregory'`, `timeZone: 'UTC'`)
  - `addMonthsToMonth(month: string, months: number): string` (có thể ra ngoài 0001–9999: người gọi kiểm `isIsoMonth`); `compareMonth(a: string, b: string): -1 | 0 | 1`
  - `startOfMonth`, `endOfMonth`, `startOfQuarter`, `endOfQuarter`, `startOfYear`, `endOfYear`: `(date: string) => string`
  - `daysBetween(a: string, b: string): number` (đếm cả hai đầu, thứ tự nào cũng được)
- Produces (`date-props.ts`): `checkedRange(component: string, name: string, value: unknown): CalendarRange | undefined`; `checkedLimits(…, kind: 'date' | 'month' | 'time' | 'instant')` (`'month'` đọc bằng `checkedIso(…, 'month')`, lời "min after max" của nhánh ngày).
- Produces (`presets.ts`, không `'use client'`, server-safe): `DateRangePreset { label: string; value: CalendarRange | ((today: string, options: { weekStartsOn: number }) => CalendarRange) }`, `DateRangePresetLabels` (chín khoá §6.3), `dateRangePresets(labels?: DateRangePresetLabels): DateRangePreset[]` (mỗi lần gọi một mảng mới, `value` là hàm).
- Produces (`range-rules.ts`, không `'use client'`, không export ra gói):

```ts
export interface RangeRules {
  min?: string | undefined; max?: string | undefined;
  isDateUnavailable?: ((date: string) => boolean) | undefined;
  allowsUnavailableInRange: boolean;
  minDays?: number | undefined; maxDays?: number | undefined;
}
export function sameRange(a: CalendarRange | null, b: CalendarRange | null): boolean;
export function rangeAllowed(range: CalendarRange, rules: RangeRules): boolean; // ends, length, days inside
export function rangeLock(rules: RangeRules, start: string, restart: boolean): (date: string) => boolean;
export interface ResolvedPreset { label: string; range: CalendarRange }
export function resolvePresets(presets: readonly DateRangePreset[], today: string, weekStartsOn: number): ResolvedPreset[];
export function checkedDays(minDays: unknown, maxDays: unknown): { minDays: number | undefined; maxDays: number | undefined };
```

- `src/components/date-range-picker/index.ts`: `export { dateRangePresets } from './presets'; export type { DateRangePreset, DateRangePresetLabels } from './presets';`. `src/index.ts`, sau khối DateTimePicker: hai dòng tương ứng từ `'./components/date-range-picker'`.

**Thuật toán spec để ngỏ:**
- `formatMonth`, `monthPattern` (§3.3): các phần `formatToParts` của dạng gõ ngày (`formatDate` không options) của ngày 1 tháng đó; bỏ phần `day` và một `literal` kề nó (phần sau nó; phần trước nó khi `day` là phần số cuối trong ba); năm đệm 4 chữ số như `formatDate`. `monthPattern` thay số bằng `mm`, `yyyy` như `datePattern`. Thứ tự các phần nhớ theo locale (một `Map` trong `date.ts`).
- `parseMonth`: đúng hai dãy chữ số (`/\d+/g`); thứ tự tháng–năm là thứ tự của `month` và `year` trong các phần trên; tháng 1–2 chữ số, 1–12; năm 4 chữ số, hay 2 chữ số thành `2000 + n`; kết quả qua `isIsoMonth`.
- `rangeAllowed(range)`: hai đầu không `isUnavailable`; `daysBetween` trong `[minDays, maxDays]`; không `allowsUnavailableInRange` thì không ngày nào **giữa** hai đầu bị `isUnavailable`.
- `rangeLock(rules, S, restart)` trả `lock(d)`, lười và nhớ:

```text
restart and d < S           → false (a press there starts a new range)
n = daysBetween(S, d); n < minDays or n > maxDays → true
allowsUnavailableInRange     → false
d > S: true iff the first unavailable day after S (strictly) is before d
d < S: true iff the last unavailable day before S (strictly) is after d
The first/last unavailable day on each side is found by scanning from S one day at a time, only as far
as the farthest d asked so far on that side (and never past maxDays from S); the scan stops at the
first one found and is kept, so each day is asked about at most once per lock.
```

- `resolvePresets`: `value` là hàm thì gọi `value(today, { weekStartsOn })` trong `try`; kết quả (hay `value` thẳng) qua `isRange` (hai ngày `isIsoDate`, đầu ≤ cuối). Ném: `devWarn("<DateRangePicker> a preset's value function threw; it is left out.")`. Sai dạng: `devWarn("<DateRangePicker> a preset's value is not two dates written YYYY-MM-DD, the first not after the second; it is left out.")`. Mục đó bị bỏ.
- `checkedDays`: số nguyên ≥ 1, không thì `devWarn('<DateRangePicker> minDays is a whole number from 1; it is ignored.')` (cùng câu cho `maxDays`); `minDays > maxDays`: `devWarn('<DateRangePicker> minDays is more than maxDays; both are ignored.')`, cả hai `undefined`.

- [ ] **Step 1: Viết test**

`date.test.ts`, `describe` mới:

```ts
const L = ['vi-VN', 'en-US', 'sv-SE', 'de-DE', 'ja-JP', 'ko-KR', 'bg-BG'];
expect(L.map((l) => formatMonth('2026-11', l)))
  .toEqual(['11/2026', '11/2026', '2026-11', '11.2026', '2026/11', '2026. 11.', '11.2026 г.']);
expect(L.slice(0, 5).map(monthPattern)).toEqual(['mm/yyyy', 'mm/yyyy', 'yyyy-mm', 'mm.yyyy', 'yyyy/mm']);
expect(['11/2026', '11-2026', '11 2026', '1/2026', '11/26', 'tháng 11, 2026'].map((t) => parseMonth(t, 'vi-VN')))
  .toEqual(['2026-11', '2026-11', '2026-11', '2026-01', '2026-11', '2026-11']);
expect([parseMonth('2026-11', 'sv-SE'), parseMonth('26-11', 'sv-SE'), parseMonth('11.2026', 'de-DE')])
  .toEqual(['2026-11', '2026-11', '2026-11']);
for (const t of ['13/2026', '0/2026', '11/226', '11/2026/1', '2026', '', 'abc', '11/0000', '2026-11'])
  expect(parseMonth(t, 'vi-VN'), t).toBeNull();
// What it writes, it reads back, in every locale Intl has of a broad list; the day text too (the two
// inputs of a DateRangePicker are read with parseDate).
const BROAD = Intl.DateTimeFormat.supportedLocalesOf(['vi-VN', 'en-US', 'en-GB', 'de-DE', 'fr-FR', 'fr-CA',
  'sv-SE', 'ja-JP', 'ko-KR', 'zh-CN', 'zh-TW', 'hu-HU', 'bg-BG', 'hr-HR', 'lv-LV', 'pl-PL', 'ru-RU', 'uk-UA',
  'cs-CZ', 'fi-FI', 'nl-NL', 'pt-BR', 'es-MX', 'it-IT', 'tr-TR', 'id-ID', 'th-TH', 'ar-EG', 'fa-IR', 'hi-IN',
  'he-IL', 'ka-GE', 'kk-KZ', 'mn-MN', 'sk-SK', 'sl-SI', 'sr-RS', 'lt-LT', 'et-EE', 'ee']);
expect(BROAD.length).toBeGreaterThan(30);
for (const locale of BROAD) {
  for (const m of ['2026-11', '2026-01', '0050-12', '9999-12', '2000-02'])
    expect(parseMonth(formatMonth(m, locale), locale), `${locale} ${m}`).toBe(m);
  for (const d of ['2026-11-01', '2026-11-30', '2024-02-29', '0050-12-31'])
    expect(parseDate(formatDate(d, locale), locale), `${locale} ${d}`).toBe(d);
}
expect([monthShortName('2026-09', 'vi-VN'), monthShortName('2026-09', 'en-US'), monthShortName('2026-09', 'ja-JP')])
  .toEqual(['Tháng 9', 'Sep', '9月']);
expect([addMonthsToMonth('2026-11', 2), addMonthsToMonth('2026-11', -11), compareMonth('2026-09', '2026-10')])
  .toEqual(['2027-01', '2025-12', -1]);
expect([startOfMonth('2024-02-29'), endOfMonth('2024-02-10'), startOfQuarter('2026-11-14'), endOfQuarter('2026-11-14'),
  startOfQuarter('2026-03-31'), endOfQuarter('2026-01-01'), startOfYear('2026-11-14'), endOfYear('2026-11-14')])
  .toEqual(['2024-02-01', '2024-02-29', '2026-10-01', '2026-12-31', '2026-01-01', '2026-03-31', '2026-01-01', '2026-12-31']);
expect([daysBetween('2026-11-17', '2026-11-30'), daysBetween('2026-11-30', '2026-11-17'),
  daysBetween('2026-11-17', '2026-11-17'), daysBetween('2024-02-28', '2024-03-01')]).toEqual([14, 14, 1, 3]);
```

`date-props.test.ts`: `checkedRange('DateRangePicker', 'value', v)` trả nguyên `['2026-11-01', '2026-11-30']` và `['2026-11-14', '2026-11-14']`; `undefined` không lời cho `null`, `undefined`; `undefined` với lời `` `${WARN_PREFIX} <DateRangePicker> value is not two dates written YYYY-MM-DD, the first not after the second; it is ignored.` `` cho `['2026-11-30', '2026-11-01']`, `['2026-11-01', '2026-11-31']`, `['2026-11-01']`, `'2026-11-01'`, ba phần tử. `checkedLimits('MonthPicker', '2026-12', '2026-01', 'month')` → hai `undefined`, lời `` `${WARN_PREFIX} MonthPicker: min (2026-12) is after max (2026-01); both are ignored.` ``; `('2026-13', '2026-11', 'month')` → `min` `undefined`, lời `` `${WARN_PREFIX} MonthPicker: min "2026-13" is not a month written YYYY-MM; it is ignored.` ``.

`presets.test.ts`:

```ts
const P = dateRangePresets();
const at = (today: string, weekStartsOn: 0 | 1) =>
  P.map((p) => (typeof p.value === 'function' ? p.value(today, { weekStartsOn }) : p.value));
expect(P.map((p) => p.label)).toEqual(['Today', 'Yesterday', 'Last 7 days', 'Last 30 days', 'This week',
  'This month', 'Last month', 'This quarter', 'This year']);
const R = (a: string, b: string) => [a, b];
expect(at('2026-11-14', 1)).toEqual([R('2026-11-14', '2026-11-14'), R('2026-11-13', '2026-11-13'),
  R('2026-11-08', '2026-11-14'), R('2026-10-16', '2026-11-14'), R('2026-11-09', '2026-11-15'),
  R('2026-11-01', '2026-11-30'), R('2026-10-01', '2026-10-31'), R('2026-10-01', '2026-12-31'), R('2026-01-01', '2026-12-31')]);
expect(at('2026-01-01', 1)).toEqual([R('2026-01-01', '2026-01-01'), R('2025-12-31', '2025-12-31'),
  R('2025-12-26', '2026-01-01'), R('2025-12-03', '2026-01-01'), R('2025-12-29', '2026-01-04'),
  R('2026-01-01', '2026-01-31'), R('2025-12-01', '2025-12-31'), R('2026-01-01', '2026-03-31'), R('2026-01-01', '2026-12-31')]);
expect(at('2026-03-31', 1)).toEqual([R('2026-03-31', '2026-03-31'), R('2026-03-30', '2026-03-30'),
  R('2026-03-25', '2026-03-31'), R('2026-03-02', '2026-03-31'), R('2026-03-30', '2026-04-05'),
  R('2026-03-01', '2026-03-31'), R('2026-02-01', '2026-02-28'), R('2026-01-01', '2026-03-31'), R('2026-01-01', '2026-12-31')]);
expect(at('2024-02-29', 1)).toEqual([R('2024-02-29', '2024-02-29'), R('2024-02-28', '2024-02-28'),
  R('2024-02-23', '2024-02-29'), R('2024-01-31', '2024-02-29'), R('2024-02-26', '2024-03-03'),
  R('2024-02-01', '2024-02-29'), R('2024-01-01', '2024-01-31'), R('2024-01-01', '2024-03-31'), R('2024-01-01', '2024-12-31')]);
expect(at('2026-12-31', 1)).toEqual([R('2026-12-31', '2026-12-31'), R('2026-12-30', '2026-12-30'),
  R('2026-12-25', '2026-12-31'), R('2026-12-02', '2026-12-31'), R('2026-12-28', '2027-01-03'),
  R('2026-12-01', '2026-12-31'), R('2026-11-01', '2026-11-30'), R('2026-10-01', '2026-12-31'), R('2026-01-01', '2026-12-31')]);
// weekStartsOn 0 changes "This week" only.
const week0 = ['2026-11-14', '2026-01-01', '2026-03-31', '2024-02-29', '2026-12-31'].map((t) => at(t, 0)[4]);
expect(week0).toEqual([R('2026-11-08', '2026-11-14'), R('2025-12-28', '2026-01-03'), R('2026-03-29', '2026-04-04'),
  R('2024-02-25', '2024-03-02'), R('2026-12-27', '2027-01-02')]);
for (const t of ['2026-11-14', '2026-01-01', '2026-03-31', '2024-02-29', '2026-12-31'])
  expect(at(t, 0).filter((_, i) => i !== 4)).toEqual(at(t, 1).filter((_, i) => i !== 4));
expect(dateRangePresets({ thisMonth: 'Tháng này' })[5]!.label).toBe('Tháng này');
expect(dateRangePresets()).not.toBe(dateRangePresets());
```

`range-rules.test.ts` (`calls` ghi mọi lần `isDateUnavailable` được hỏi):
- `rangeAllowed`: `[17/11, 21/11]` với 19/11 khoá → `false`, cùng thế với `allowsUnavailableInRange` → `true`; đầu bị khoá → `false` cả khi `allowsUnavailableInRange`; `max: '2026-11-20'` → `false`; `maxDays: 4` → `false`, `5` → `true`; `minDays: 6` → `false`.
- `rangeLock` theo `maxDays: 14`, `S = '2026-11-17'` (R1 (d)): `['2026-11-03', '2026-11-04', '2026-11-30', '2026-12-01'].map(lock)` → `[true, false, false, true]`; với `restart` → `[false, false, false, true]`.
- `rangeLock` theo ngày lễ 10/11 và 20/11, `S = 17/11`: `['2026-11-19', '2026-11-20', '2026-11-21', '2026-11-11', '2026-11-10', '2026-11-09'].map(lock)` → `[false, false, true, false, false, true]`; `restart` → `2026-11-09` là `false`.
- `rangeLock` theo `minDays: 3`: `17/11` → `true` (khoảng một ngày), `18/11` → `true`, `19/11` → `false`, `16/11` → `true`, `15/11` → `false`.
- `asks isDateUnavailable about each day once, and no further than asked`: hỏi 21/11 → `calls` là `['2026-11-18', '2026-11-19', '2026-11-20']`; hỏi 30/11, 25/11 → không thêm; hỏi 09/11 → thêm đúng bảy ngày 16/11 … 10/11. Không ngày lễ, không `maxDays`: hỏi `'2027-11-17'` → 364 lần; hỏi `'2027-06-01'` → không thêm.
- RF4 (Task 2 phần thuần) `locks by length after a start from the value only, and cuts at the first holiday after it`: `maxDays: 14`, ngày lễ 24/11, `restart`, `S = 17/11` → `lock('2026-11-25')` `true`, `lock('2026-11-23')` `false`, `lock('2026-11-02')` `false`.
- `resolvePresets`: khoảng thẳng và hàm đều ra `{ label, range }`; hàm nhận đúng `('2026-11-14', { weekStartsOn: 1 })`; ba mục hỏng (hàm ném, `['2026-11-30', '2026-11-01']`, `'x'`) bị bỏ với hai lời ở trên, mỗi lời một lần.
- `checkedDays(0, 2.5)` → hai `undefined`, hai lời; `(5, 3)` → hai `undefined`, lời thứ ba; `(2, 14)` → nguyên.

`index.test.ts`: thêm `'dateRangePresets'` giữa `'dataGridColumn'` và `'toast'`.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/date.test.ts src/internal/date-props.test.ts src/components/date-range-picker src/index.test.ts`. Expected: FAIL: thiếu `formatMonth`, `checkedRange`, `./presets`, `./range-rules`, export `'dateRangePresets'`.

- [ ] **Step 3: Viết code** theo Interfaces và thuật toán trên. `checkedRange` dùng `isIsoDate`, `compareIso`. `presets.ts` dùng hàm kỳ của `date.ts` và `startOfWeek`/`endOfWeek`. Calendar giữ `checkedRange` riêng của nó (đổi chỗ hai đầu, lời cũ): không đổi hành vi.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; rồi `pnpm typecheck && pnpm lint && pnpm build`. Expected: PASS. Một locale không khứ hồi thì sửa `formatMonth`/`parseMonth` (hay `parseDate`, kèm test riêng và một dòng ledger: DatePicker đọc locale đó tốt hơn), không bỏ locale khỏi danh sách.

- [ ] **Step 5: Commit**

```bash
git add src/internal/date.ts src/internal/date.test.ts src/internal/date-props.ts src/internal/date-props.test.ts src/components/date-range-picker/presets.ts src/components/date-range-picker/presets.test.ts src/components/date-range-picker/range-rules.ts src/components/date-range-picker/range-rules.test.ts src/components/date-range-picker/index.ts src/index.ts src/index.test.ts
git commit -m "feat(dates): months, periods, the rules of a range and dateRangePresets

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: `CalendarView`, hai tháng, ngày đầu đang chờ, khoá theo ngày đầu

**Files:**
- Create: `src/components/calendar/calendar-dom.test.ts`, `src/components/calendar/__snapshots__/calendar-one-month.html`, `src/components/calendar/Calendar.two-months.test.tsx`
- Modify: `src/components/calendar/Calendar.tsx`, `src/styles/components/calendar.css`, `src/components/calendar/Calendar.stories.tsx`, `src/components/calendar/Calendar.mdx`, `src/components/calendar/Calendar.test-d.ts`, `scripts/check-dist-css.ts`

**Interfaces:**
- Consumes: `monthGrid`, `addMonthsToMonth`, `compareMonth`, `isoMonthOf`, `clampIso` (Task 2), `devWarn`.
- Produces (`Calendar.tsx`):

```ts
// added to CalendarBaseProps, so to both the single and the range shape
numberOfMonths?: 1 | 2; // default 1
export interface PendingStart { date: string; restart: boolean }
export type CalendarViewProps = CalendarProps & {
  pending?: PendingStart | null; // controlled when not undefined
  onPendingChange?: (pending: PendingStart | null) => void;
  isLocked?: (date: string, pendingStart: string | null) => boolean;
  onComplete?: (range: CalendarRange) => void; // every second pick, the range it holds too
  defaultFocus?: string; // the day with the tab stop when it mounts
};
export const CalendarView: ForwardRefExoticComponent<CalendarViewProps & RefAttributes<HTMLDivElement>>;
export const Calendar = CalendarView as ForwardRefExoticComponent<CalendarProps & RefAttributes<HTMLDivElement>>;
```

`Calendar` là chính `CalendarView` (cùng object, hàm `forwardRef` vẫn tên `Calendar`): không thêm tầng component nào, nên `useId` và DOM của một tháng không đổi. `calendar/index.ts` không export `CalendarView`, `PendingStart`.

**Quyết định spec để ngỏ:**
- **DOM hai tháng** (theo mockup R1: nút tháng trước đứng trước tiêu đề thứ nhất, nút tháng sau sau tiêu đề thứ hai). Một tháng: cây hôm nay, không `data-months`.

```html
<div class="flg-calendar" data-mode data-months="2">
  <div class="flg-calendar-months">
    <div class="flg-calendar-month">
      <div class="flg-calendar-header"><IconButton "Previous month"/><div class="flg-calendar-title" id=A aria-live="polite"/></div>
      <table role="grid" aria-labelledby=A class="flg-calendar-grid">…</table>
    </div>
    <div class="flg-calendar-month">
      <div class="flg-calendar-header"><div class="flg-calendar-title" id=B aria-live="polite"/><IconButton "Next month"/></div>
      <table role="grid" aria-labelledby=B class="flg-calendar-grid">…</table>
    </div>
  </div>
</div>
```

  Thứ tự Tab là thứ tự DOM: nút trước → (ngày có tab stop nếu ở tháng trái) → nút sau → (ngày có tab stop nếu ở tháng phải). Spec §6.3 ghi "nút tháng trước → lưới → nút tháng sau": đúng khi tab stop ở tháng trái; khi nó ở tháng phải thì là trước → sau → ngày. Plan giữ DOM của mockup (thứ tự Tab theo thứ tự nhìn) và ghi điều này vào ledger cho mô tả PR.
- `useId` thứ hai (tiêu đề tháng phải) gọi ngay sau `titleId`, cả khi một tháng.
- **Cửa sổ:** `n = numberOfMonths`; tháng trái theo quy tắc cũ (`month` → tháng ngày đầu → tháng hôm nay kẹp). Với hai tháng và `month` không controlled, tháng trái kẹp vào `[tháng(min), tháng(max) − 1]`, `min` thắng khi hai đầu chọi nhau; `month` controlled hiện đúng như truyền. Hiệu ứng "tháng theo giá trị" dùng "ngày đầu trong cửa sổ" thay cho "cùng tháng".
- **Nút:** dời cả cửa sổ một tháng. Nút trước tắt khi tháng trái là tháng của `min`, nút sau khi tháng phải (`trái + n − 1`) là tháng của `max` hay sau đó.
- **Tab stop:** `focusIso` trong cửa sổ → ngày đầu trong cửa sổ → hôm nay trong cửa sổ → ngày chọn được đầu tiên của tháng trái. `defaultFocus` là giá trị đầu của `focusIso`.
- **Phím ra ngoài cửa sổ:** ngày đích trước tháng trái thì tháng của nó thành tháng trái; sau tháng phải thì tháng của nó thành tháng phải (tháng trái = tháng đó − (n − 1)). Trong cửa sổ: không dời.
- **Ngày đầu đang chờ:** `useControllableState<PendingStart | null>` (`name: 'Calendar pending'`). Bấm `d` không khoá: không chờ → chờ `{ date: d, restart: false }`; chờ `S` với `restart` và `d < S` → chờ `{ date: d, restart: false }`; còn lại → khoảng `[min(S, d), max(S, d)]`: chờ `null`, `onComplete(khoảng)`, và `setValue` (rồi `onValueChange`) chỉ khi khác giá trị. Esc chỉ được Calendar nhận (và `preventDefault`) khi có chờ mà `restart` là `false`.
- **Khoá:** `locked(d) = isLocked?.(d, pending?.date ?? null) === true`. Ô vẽ và đọc như ngày không chọn được (`aria-disabled`) khi `unavailable(d) || (d !== pending?.date && locked(d))`; ngày đang chờ không bao giờ vẽ khoá. Bấm `d` không làm gì khi `unavailable(d) || locked(d)` (bấm lại ngày đang chờ khi khoảng một ngày bị khoá: không làm gì).
- **Dải xem trước:** như cũ, ngày được trỏ phải không `unavailable` và không `locked`; với `restart` và ngày được trỏ trước `S`: dải `[d, d]` (lần bấm đó bắt đầu khoảng mới).
- **`numberOfMonths` khác 1 và 2:** `devWarn('<Calendar> numberOfMonths is 1 or 2; 1 is used.')`, dùng 1.
- **`Intl`:** chữ của mỗi tháng (`useMemo` theo tháng, locale, `weekStartsOn`), tên thứ một lần cho cả hai lưới; con trỏ và phím trong cửa sổ không gọi `Intl`.

- [ ] **Step 1: Chốt chặn DOM một tháng, viết trước khi sửa `Calendar.tsx`**

`calendar-dom.test.ts` (`.ts`: chỉ project `unit`, id dạng React 19), `createElement`:

```ts
it('keeps the HTML of one month', async () => {
  const html = [
    { today: '2026-11-14', defaultValue: '2026-11-17', locale: 'vi-VN', weekStartsOn: 1 },
    { mode: 'range', today: '2026-11-14', defaultValue: ['2026-11-12', '2026-11-16'] },
    { today: '2026-11-14', min: '2026-11-05', max: '2026-11-25', isDateUnavailable: (d: string) => d.endsWith('-20') },
    { defaultMonth: '2026-02', today: '2026-11-14', labels: { previousMonth: 'Tháng trước', nextMonth: 'Tháng sau' } },
  ].map((props) => renderToString(createElement(Calendar, props as CalendarProps)));
  await expect(html.join('\n\n')).toMatchFileSnapshot('./__snapshots__/calendar-one-month.html');
});
```

Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/calendar/calendar-dom.test.ts`. Expected: PASS, snapshot được ghi lần đầu (code chưa đổi). Commit:

```bash
git add src/components/calendar/calendar-dom.test.ts src/components/calendar/__snapshots__/calendar-one-month.html
git commit -m "test(calendar): pin the HTML of one month before two months come

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 2: Viết test hai tháng**

`Calendar.two-months.test.tsx`; khung `C2 = { numberOfMonths: 2, mode: 'range', today: '2026-11-14', locale: 'vi-VN', weekStartsOn: 1 }`; helper `day(iso)`, `titles()` (chữ hai `.flg-calendar-title`), `press(iso)`, `key(k, opts)` trên `document.activeElement`. Mọi lời cảnh báo có `WARN_PREFIX`.
- `draws two months side by side, the previous button before the first title and the next after the second`: `defaultMonth="2026-11"` → gốc `data-months="2"`; hai `.flg-calendar-months > .flg-calendar-month`; con của header thứ nhất `[button 'Previous month', title]`, thứ hai `[title, button 'Next month']`; `titles()` `['tháng 11 năm 2026', 'tháng 12 năm 2026']`, cả hai `aria-live="polite"`, mỗi lưới `aria-labelledby` tiêu đề của nó; đúng một `button[data-date][tabindex="0"]` (14/11); ô của tháng bên cạnh là `span[data-outside]`.
- `keeps one month as it was with numberOfMonths 1`: `renderToString` với `numberOfMonths={1}` bằng không có prop; không `data-months`.
- `warns for numberOfMonths 3 and shows one month`: lời `` `${WARN_PREFIX} <Calendar> numberOfMonths is 1 or 2; 1 is used.` ``, một `.flg-calendar-grid`.
- `opens on the month of the start, moved so the right month is not after max nor the left before min; a controlled month is shown as given`: giá trị `['2026-12-20', '2026-12-22']`, `max="2026-12-31"` → `['tháng 11 năm 2026', 'tháng 12 năm 2026']`; `min="2026-11-10" max="2026-11-20"` → tháng 11 | tháng 12, mọi ngày tháng 12 `aria-disabled`; `month="2027-01" max="2026-12-31"` → tháng 1 | tháng 2 năm 2027.
- `moves both months with each button and stops at the months of min and max`: `min="2026-10-05" max="2027-01-20" defaultMonth="2026-11"`; sau → 12 | 1, nút sau `aria-disabled`; trước hai lần → 10 | 11, nút trước `aria-disabled`; `onMonthChange` `['2026-12', '2026-11', '2026-10']`.
- `keeps the window while the focus stays in it and moves it the least when it leaves`: `defaultMonth="2026-11"`, focus 30/11, → → focus 01/12, tiêu đề không đổi; PageUp từ 01/12 → 01/11, không đổi; Shift+PageDown → 01/11/2027 → 10/2027 | 11/2027; Shift+PageUp → 01/11/2026 → 11 | 12 (đi lùi: tháng của nó là tháng trái).
- RF5 `moves across the end of the year, and stops at a max in January`: `defaultMonth="2026-11"`, focus 31/12, → → `titles()` `['tháng 12 năm 2026', 'tháng 1 năm 2027']`, focus 01/01/2027, `onMonthChange('2026-12')`; ← → 31/12, không đổi. Lại với `max="2027-01-10"`, `defaultMonth="2026-12"`: nút sau `aria-disabled`; focus 08/01/2027, End → focus 10/01/2027.
- `draws a range across both months, with no band on the hidden days`: giá trị `['2026-11-20', '2026-12-05']` → 20/11 `start`, 21–30/11 và 01–04/12 `middle`, 05/12 `end`; không `[data-outside]` nào nằm trong ô có `data-range`.
- `previews from a pressed start across both months`: bấm 28/11, `mouseEnter` 03/12 → `data-preview` trên 28–30/11 và 01–03/12.
- `takes a pending start from its parent and finishes the range on the next press, swapping the ends`: `pending={{ date: '2026-11-17', restart: false }}`, spy `onPendingChange`, `onComplete`, `onValueChange`. Bấm 21 → `onPendingChange(null)`, `onComplete(['2026-11-17', '2026-11-21'])`, `onValueChange` như thế; rerender chờ 17, bấm 10 → `onComplete(['2026-11-10', '2026-11-17'])`.
- `starts a new range on a press before a start that waits with restart, and ends it on a press after`: chờ `{ 17, restart: true }`; bấm 10 → `onPendingChange({ date: '2026-11-10', restart: false })`, không `onComplete`; chờ `{ 17, restart: true }`, bấm 21 → `onComplete(['2026-11-17', '2026-11-21'])`. Trỏ 12 → `data-range="single"` ở 12, không ô nào khác có `data-preview`.
- `leaves Esc to the popup when the start waits with restart, and drops a pressed one`: với `restart` → `fireEvent.keyDown(day, { key: 'Escape' })` trả `true` (không bị huỷ), không `onPendingChange`; với `restart: false` → trả `false`, `onPendingChange(null)`.
- `calls onComplete for the range it already holds, and not onValueChange`: `value={['2026-11-17', '2026-11-21']}`, bấm 17 rồi 21.
- `draws and reads a locked day as unavailable, never the start, and a press on it does nothing`: `isLocked = (d, s) => s !== null && (d > '2026-11-20' || d === s)`, chờ 17 → 21 `aria-disabled`; 17 không `aria-disabled`; bấm 21 → không gì; bấm 17 → không gì.
- `puts the tab stop on defaultFocus when it mounts`: `defaultFocus="2026-12-05"` → ô đó `tabindex="0"`.
- `formats each day once, and nothing while the pointer moves`: đếm `Intl`:

```ts
const formats = vi.spyOn(Intl.DateTimeFormat.prototype, 'format', 'get');
const parts = vi.spyOn(Intl.DateTimeFormat.prototype, 'formatToParts');
const count = () => formats.mock.calls.length + parts.mock.calls.length;
// render of November | December: 2 titles + 14 weekday names + 30 + 31 day names
expect(count()).toBeLessThanOrEqual(77);
// a press on Next month
expect(countAfter).toBeLessThanOrEqual(77);
// a start pressed, then 10 mouseEnter on days of both months, then 5 arrows inside the window
expect(countAfterMoves).toBe(0);
```

`Calendar.test-d.ts`: `Calendar({ numberOfMonths: 2 })`, `Calendar({ mode: 'range', numberOfMonths: 1 })`; `@ts-expect-error` `numberOfMonths: 3`; `@ts-expect-error` `pending` trên `Calendar` (prop nội bộ không công khai).

- [ ] **Step 3: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/calendar src/components/calendar/Calendar.test-d.ts`. Expected: FAIL ở `Calendar.two-months.test.tsx` và test kiểu; `Calendar.test.tsx`, `calendar-dom.test.ts` PASS.

- [ ] **Step 4: Sửa `Calendar.tsx`** theo Interfaces và quyết định trên.

- [ ] **Step 5: CSS hai tháng** (`calendar.css`, R1 `.mk-months`)
- `.flg-calendar[data-months='2'] { width: auto }`; `.flg-calendar-months { display: flex; gap: 20px }`; `.flg-calendar-month { flex: none; width: 252px }`.
- `.flg-calendar[data-months='2'] .flg-calendar-title { text-align: center }`; `.flg-calendar-month:first-child .flg-calendar-title { padding-right: 28px }`; `.flg-calendar-month:last-child .flg-calendar-title { padding-left: 28px }`.
- `.flg-calendar[data-months='2'] .flg-calendar-day[data-outside] { visibility: hidden }`.
- Dải chạm mép tháng giữa hàng (§3.6, Claude chốt), chỉ với hai tháng, không thêm DOM:

```css
.flg-calendar[data-months='2'] .flg-calendar-cell:is([data-range='middle'], [data-range='start'])
  :has(+ .flg-calendar-cell > [data-outside])::before { /* round on the right */ }
.flg-calendar[data-months='2'] .flg-calendar-cell:has(> [data-outside])
  + .flg-calendar-cell:is([data-range='middle'], [data-range='end'])::before { /* round on the left */ }
```

(bán kính `var(--flg-radius-full)` ở hai góc phía đó, như luật mép hàng). Thêm `'flg-calendar-months'`, `'flg-calendar-month'` vào `SHIPPED_CLASSES` sau `'flg-calendar-day'`.

- [ ] **Step 6: Story và docs**

`Calendar.stories.tsx` (chỉ thêm, không sửa story cũ):
1. `CalendarTwoMonths` (giao diện, ngoài mockup): `numberOfMonths={2} mode="range" defaultValue={['2026-11-20', '2026-12-05']} today="2026-11-14" locale="vi-VN" weekStartsOn={1}`, nhãn nút tiếng Việt. Không play (ảnh tĩnh). Kiểm trong play: rộng 524; hai tháng 252, cách 20; `visibility` của ô `[data-outside]` là `'hidden'`; `::before` của ô 30/11 có `borderTopRightRadius` khác `'0px'`, ô 01/12 có `borderTopLeftRadius` khác `'0px'`; tiêu đề `textAlign` `'center'`.
2. `TwoMonthsKeys` (`no-visual`): RF5 trong trình duyệt thật (phím thật qua `userEvent.keyboard`): 31/12 → → cửa sổ 12/2026 | 1/2027; ngày có focus `boxShadow` khác `'none'` (vòng focus thấy được ở theme mặc định); Tab từ nút trước đi tới ngày có tab stop rồi nút sau khi ngày ở tháng trái.

`Calendar.mdx`, mục "Two months" sau "Choosing a range": khi nào dùng (chọn khoảng dài; DateRangePicker dùng nó từ 640px), `month` là tháng bên trái, phím qua ranh giới tháng và cửa sổ dời ít nhất, ngày của tháng bên cạnh bị ẩn, `numberOfMonths` chỉ 1 hay 2; `Canvas` của hai story.

- [ ] **Step 7: Chạy, thấy qua; chốt chặn**

Run:
1. Unit (hai project): `src/components/calendar src/components/date-picker src/components/date-time-picker`; `unit`: `src/components/calendar/calendar-dom.test.ts src/components/calendar/Calendar.test-d.ts`.
2. `git diff --exit-code 16d87d0 -- src/components/calendar/Calendar.test.tsx` và `git diff --exit-code HEAD -- src/components/calendar/__snapshots__/calendar-one-month.html` (HEAD lúc này là commit chốt chặn của Step 1).
3. `git diff --numstat 16d87d0 -- src/components/calendar/Calendar.stories.tsx`: cột xoá là 0.
4. Sáu lần chạy story của `src/components/calendar`, rồi của `src/components/date-picker`.
5. `pnpm typecheck && pnpm lint && pnpm build && pnpm check:dist-css && pnpm build-storybook && pnpm check:docs-tables`

Expected: PASS; không diff; snapshot không đổi.

- [ ] **Step 8: Commit**

```bash
git add src/components/calendar/Calendar.tsx src/components/calendar/Calendar.two-months.test.tsx src/components/calendar/Calendar.test-d.ts src/components/calendar/Calendar.stories.tsx src/components/calendar/Calendar.mdx src/styles/components/calendar.css scripts/check-dist-css.ts
git commit -m "feat(calendar): two months side by side, and an internal view a range picker drives

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: `DateRangePicker`, cùng export

**Files:**
- Create: `src/components/date-range-picker/DateRangePicker.tsx`, `src/components/date-range-picker/range-parts.tsx`, `src/components/date-range-picker/DateRangePicker.test.tsx`
- Modify: `src/internal/use-typed-entry.ts`, `src/internal/use-typed-entry.test.tsx`, `src/components/date-range-picker/index.ts`, `src/index.ts`, `src/index.test.ts`, `scripts/check-use-client.ts`

**Interfaces:**
- Consumes: Task 1 (`usePickerDialog`, `isOpenKey`), Task 2 (`range-rules.ts`, `checkedRange`, `daysBetween`, `isoMonthOf`, `addMonthsToMonth`, presets), Task 3 (`CalendarView`, `PendingStart`); `useTypedEntry`, `useControllableState`, `usePopoverState`, `useControlError`, `useFieldProps`, `markAsFieldControl`, `useAnnounce`, `useMediaQuery`, `useIsoLayoutEffect`, `useWriteOnCommit`, `checkedIso`, `checkedLimits`, `formatDate`, `parseDate`, `datePattern`, `todayIso`, `isUnavailable`, `joinIds`, `mergeRefs`, `focusInput`, `ArrowIcon`, `CalendarIcon`, `CheckIcon`.
- Produces (`use-typed-entry.ts`): option `emptyFault?: (() => EntryFault | null) | undefined`: `read()` của chữ rỗng trả `{ fault }` khi hàm trả một lỗi, không thì `{ value: null }` như nay. Người gọi cũ không truyền: không đổi gì.
- Produces (`range-parts.tsx`, không `'use client'`, dùng lại ở Plan D):
  - `RangeFrame(props: { size; invalid; disabled; frameRef; start: InputProps & { ref }; end: InputProps & { ref }; nextEnd: 'start' | 'end' | null; button?: ButtonProps & { ref } }): ReactElement`: `.flg-input` với ô đầu, `span.flg-input-adornment.flg-date-range-arrow[aria-hidden]` (`ArrowIcon` `right`), ô cuối, nút; ô gõ có `type="text"`, `autoComplete="off"`, lớp `flg-date-range-input`, `data-end`, `data-next` ở ô `nextEnd`.
  - `PresetList(props: { id: string; label: string; items: PresetItem[]; active: number | null; onActive: (index: number | null) => void; onChoose: (index: number) => void }): ReactElement` (listbox một điểm Tab, `aria-activedescendant` `${id}-${index}`); `PresetChips(props: { label: string; items: PresetItem[]; onChoose: (index: number) => void; rowRef }): ReactElement`; `PresetItem = { label: string; range: CalendarRange; selected: boolean; locked: boolean }`.
- Produces: `DateRangePicker`, `DateRangePickerProps` (`interface … extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'size' | 'min' | 'max' | 'name'>`, các prop của §6.3, `className`, `style`), `DateRangePickerLabels extends CalendarLabels` (tám khoá §6.3). `src/index.ts`: `export { DateRangePicker, dateRangePresets } from './components/date-range-picker'` và kiểu `DateRangePickerLabels, DateRangePickerProps, DateRangePreset, DateRangePresetLabels`.

**Quyết định spec để ngỏ:**
- **Không dùng `usePickerField`/`PickerFrame`** (một ô, một input ẩn): DateRangePicker ghép `useAnnounce`, `useControllableState<CalendarRange | null>` (`name: 'DateRangePicker value'`), `usePopoverState`, hai `useTypedEntry<string>`, một `useControlError`, `useFieldProps`, `usePickerDialog`. Phần rời control là của control (luật khoảng dở), không của một ô, nên không vào được `usePickerField`; lặp lại duy nhất là hai timer 8 dòng (`closeLater`, cú nhấn nút trên Safari).
- **Trạng thái:**
  - `value` (đã kiểm bằng `checkedRange`); trước mọi `setValue` so bằng `sameRange`.
  - `draft: [string | null, string | null] | null`: hai đầu gõ chưa thành giá trị (khoảng dở, hay khoảng đủ chờ cha). Bỏ khi `value` đổi (layout effect theo khoá chuỗi của `value`), và một task sau một lần chốt khoảng đủ mà cha không nhận.
  - `pending: PendingStart | null` (controlled cho `CalendarView`), bỏ khi đóng và khi reset.
  - **Ô hiện gì** (R1 (d)): `ends = pending && !pending.restart ? [pending.date, null] : draft ?? value ?? [null, null]`. `endsRef` ghi đồng bộ trong `commitEnd` và ở mỗi commit.
- **Hai ô** (entry `i`): `value: ends[i]`; `textOf` = `formatDate`; `read`: `parseDate` → `invalid`; `isUnavailable` → `unavailable`; đầu kia có ngày và `!rangeAllowed(khoảng xếp thứ tự, rules)` → `unavailable`; còn lại `{ value }`. `syncKey` `` `${ends[i] ?? ''}|${locale}` ``; `limits` `[min, max, isDateUnavailable, allowsUnavailableInRange, minDays, maxDays]`; `messages` gồm `incomplete`; `writeHidden` là hàm rỗng (Enter do picker ghi, dưới đây); `isInside(to)`: ô `i`, nút, popup, hay cú nhấn nút trên Safari (ô kia **không**: rời ô đầu sang ô cuối là rời ô đầu, nên chữ được đọc và hai đầu đổi chỗ khi cần); `onLeave(to)`: `to` ngoài control thì `leaveControl(to)`; `emptyFault: () => (flagged.current === i && endsRef.current[1 - i] !== null ? 'incomplete' : null)`; `onReset`: `resetValue(defaultValue)`, `draft`, `pending`, `flagged` về `null`, đóng.
- **`commitEnd(i, date)`** (`onCommit` của entry `i`): `next` = `endsRef` với đầu `i` là `date`. Cả hai `null`: `draft = null`, `setValue(null)` khi `value` khác `null`. Một `null`: `draft = next`. Đủ: xếp thứ tự (đổi chỗ khi ngược), `flagged = null`; bằng `value` thì `draft = null`; khác thì `draft = khoảng`, `setValue(khoảng)`, và một task sau `draft = null` nếu `value` mới nhất (ref ghi khi commit) vẫn khác.
- **Rời control** `leaveControl(to)`: `judge` cả hai entry (chữ còn chờ từ lúc mở); nếu đúng một đầu có ngày, `flagged = đầu trống` rồi `judge` entry đó (lời `incompleteRange`, `aria-invalid`, `setCustomValidity`, đọc qua vùng live); đang mở và `to` có thật thì đóng một task sau. Nút và popup gọi nó qua `onBlur` khi `relatedTarget` ngoài control (`!to && !document.hasFocus()`: không tính).
- **Enter** trong ô `i` (cả khi giữ Ctrl, Alt, Meta; không khi `readOnly` hay đang gõ IME): entry `i` xử lý trước. Không bị `preventDefault` thì: `endsRef` đủ → ghi hai input ẩn ngay theo thứ tự, một task sau ghi lại theo `value` mới nhất; khoảng dở → `preventDefault`, `flagged = đầu trống`, `judge` nó (Claude chốt: Enter là việc chủ ý của người dùng nên lời báo hiện ngay; spec chỉ nói không gửi form).
- **Lời báo:** `useControlError(start.message ?? end.message)`; mỗi ô `aria-invalid` theo lỗi của chính nó (hay của Field). `data-invalid` của gốc: Field, `invalid`, hay một trong hai lỗi.
- **Mở:** nút (`dialog.button`, mở từ `'button'`) hay Alt+↓ trong ô `i` (`isOpenKey` → `preventDefault`, mở từ `i` khi đang đóng). `beforeOpen`: `readPending` hai entry; rồi theo `ends` mới: mở từ ô cuối khi có ngày đầu → `pending = { date: ends[0], restart: true }`, ngày focus `ends[1] ?? ends[0]`; còn lại `pending = null`, ngày focus `ends[0]`. `restoreFocusTo`: ô đã mở popup (nút → ô đầu). `canOpen: !disabled && !readOnly`.
- **Bố cục:** `wide = useMediaQuery('(min-width: 768px)', open)`, `medium = !wide && useMediaQuery('(min-width: 640px)', open)`; `data-layout` của popup `'wide' | 'medium' | 'phone'`; `numberOfMonths` 2 trừ `'phone'`.
- **Lịch:** `CalendarView` `mode="range"`, `value` = giá trị, `pending`, `onPendingChange: setPending`, `isLocked` = `pending ? rangeLock(rules, pending.date, pending.restart) : () => false` (`useMemo` theo `pending`, `rules`), `onComplete: chooseRange`, `defaultFocus` = ngày focus ở trên, `defaultMonth`: tháng của `ends[0]` (không có thì để lịch dùng tháng hôm nay), dời ít nhất để ngày focus nằm trong cửa sổ `n` tháng; `today: dialog.today`; `min`, `max`, `isDateUnavailable`, `weekStartsOn`, `locale`, `labels`.
- **`chooseRange(range)`** (lần bấm thứ hai, khoảng có sẵn; không làm gì khi `readOnly`): `pending = null`, `flagged = null`; bằng `value` → hai entry `commit(ends[i])` (chữ về dạng chuẩn, lỗi mất, không `onValueChange`); khác → `draft = null`, `setValue(range)`, hai entry `clearFault`. Rồi focus ô đã mở popup, đóng.
- **Khoảng có sẵn:** đọc một lần mỗi lần mở, trong layout effect khi `open` và `dialog.today` đã có, từ `presets` của lần render đó (ref): `resolvePresets(presets, today, weekStartsOn ?? 0)`. Mỗi mục: `selected` = `sameRange(range, value)`, `locked` = `!rangeAllowed(range, rules)`. Cột (`wide`) có dòng bàn phím (`active`) chỉ khi cột có focus: `onFocus` đặt nó ở mục chọn (không có thì mục đầu), `onBlur` bỏ; ↑/↓ dừng ở hai đầu, Home/End, qua cả mục khoá; Enter (cả với phím bổ trợ), Space áp dụng mục không khoá; các phím này `preventDefault`. Bấm mục khoá, chip khoá: không gì. Hàng chip: khi hiện, `scrollLeft = chip.offsetLeft + chip.offsetWidth / 2 − row.clientWidth / 2` cho chip đang chọn (hàng `position: relative` nên là `offsetParent` của chip; Task 5), không có thì 0; `data-at-start`, `data-at-end` theo `scrollLeft` (≤ 1 px từ mép), cập nhật khi cuộn.
- **Vạch nhấn** `nextEnd`: mở → `pending ? 'end' : 'start'`; đóng → ô đang có focus (`focused` theo `onFocus`/`onBlur` của hai ô): ô đầu → `'start'`, ô cuối → `ends[0] !== null ? 'end' : 'start'`, không ô nào → `null`.
- **Tên hai ô:** ba span `flg-visually-hidden` sau khung: `labels.start`, `labels.end`, và `aria-label` của ứng dụng khi có. `aria-labelledby` của ô `i` = `joinIds(field?.labelId ?? props['aria-labelledby'] ?? (aria-label ? id span thứ ba : undefined), id span của ô i)`; `aria-label` không đặt lên ô.
- **Props tới đâu:** `ref`, `id` (Field), `required`, `readOnly`, `autoFocus`, phần còn lại và `onChange`/`onKeyDown`/`onBlur` của ứng dụng: ô đầu; `required`, `readOnly`, `disabled`, `form`, `placeholder` (mặc định `useMemo(() => datePattern(locale))`), `aria-describedby` (Field, lỗi, ứng dụng): cả hai ô; `form`, `disabled` cả hai input ẩn; `className`, `style`: gốc.
- **Prop sai**, theo thứ tự: `checkedLimits('DateRangePicker', min, max)`, `checkedIso('DateRangePicker', 'today', today)`, `checkedDays(minDays, maxDays)`, `checkedRange` cho `defaultValue`, `value`.
- **DOM:** khối "Cấu trúc (R1)" của §6.3, gốc `div.flg-date-picker.flg-date-range-picker` với `data-size`, `data-invalid`, `data-disabled`; popup `className="flg-surface flg-date-picker-popup flg-date-range-popup"`, `data-layout`; vạch dọc chỉ ở `'wide'` và khi có khoảng có sẵn; không có khoảng có sẵn thì không cột, không hàng chip.

- [ ] **Step 1: Viết test**

`use-typed-entry.test.tsx`: `reads empty text as the fault emptyFault gives, and keeps it when a limit changes`: harness có `emptyFault: () => 'incomplete'`, `messages.incomplete` `'Both'`; xoá chữ, rời → lời `'Both'`, `aria-invalid`; đổi `limits` → vẫn `'Both'`; không có `emptyFault` → rời với chữ rỗng là `null`, không lời.

`index.test.ts`: thêm `'DateRangePicker'` giữa `'DatePicker'` và `'DateTimePicker'`.

`DateRangePicker.test.tsx`, dựng như `DatePicker.test.tsx` (stub popover, `hasFocus`, `resetDevWarnings`); `stubWidth(px)` cài `matchMedia` trả `matches` theo `(min-width: Npx)` (mẫu `stubMatchMedia` của `use-media-query.test.tsx`). Khung `DRP` có `aria-label="Nghỉ phép"`, `locale="vi-VN"`, `today="2026-11-14"`, `weekStartsOn={1}`. Helper `start()`, `end()`, `button()` (tên "Choose dates"), `popup()`, `day(iso)`, `hidden(name)`, `type(input, text)`, `leave()`, `aTaskLater()`. Mỗi ý là một test; giá trị là của assertion.
- **Markup:**
  - `renders both texts on the server, both hidden inputs and no calendar`: `renderToString`, `defaultValue={['2026-11-17', '2026-11-21']} startName="from" endName="to"` → hai ô `'17/11/2026'`, `'21/11/2026'`, input ẩn `from`/`to` đúng hai ngày, placeholder `'dd/mm/yyyy'`, không `.flg-calendar`.
  - `hydrates with no warning`: `renderToString` vào container, `hydrateRoot` trong `act`, `onTestFinished` unmount; `console.error` không được gọi.
  - `is a frame with two inputs, an arrow and a button, in that Tab order`: gốc `.flg-date-picker.flg-date-range-picker[data-size="md"]`; `[data-end="start"]`, `.flg-date-range-arrow[aria-hidden="true"]` có `svg`, `[data-end="end"]`, nút `aria-haspopup="dialog"`, `aria-controls` = id popup; không `tabindex` nào.
  - `names each input after the control and its end`: trong Field "Nghỉ phép" → `getByRole('textbox', { name: 'Nghỉ phép Start date' })`, `'Nghỉ phép End date'`; `aria-label="Nghỉ phép"` ngoài Field → cùng tên, ô không có `aria-label`; `aria-labelledby` trỏ "Kỳ nghỉ" → `'Kỳ nghỉ Start date'`; không tên nào → `'Start date'`, `'End date'`.
  - `takes every word from labels`; `sends ref, id, autoFocus and HTML props to the start input, aria-describedby to both, className and style to the root`.
- **Gõ:**
  - `calls onValueChange once both dates are typed`: `'17/11/2026'` Tab → không gọi; `'21/11/2026'` Tab → `[['2026-11-17', '2026-11-21']]`.
  - `swaps the dates typed in the wrong order when the second is left`: `'21/11/2026'`, `'17/11/2026'`, rời → `['2026-11-17', '2026-11-21']`, ô đầu `'17/11/2026'`, ô cuối `'21/11/2026'`.
  - `says one message at a time, the start's first, each input invalid on its own`: ô đầu `'31/11/2026'` rời → `'Invalid date'`, ô đầu `aria-invalid="true"`; ô cuối `'40/11/2026'` → lời vẫn của ô đầu; sửa ô đầu → lời của ô cuối.
  - `refuses a typed range with an unavailable day inside, or too short or too long, on the input left`: ngày lễ 19/11 → `'This date is not available'` trên ô cuối, không `onValueChange`; `allowsUnavailableInRange` → nhận; `maxDays={3}`, `minDays={10}` → từ chối.
  - `keeps an incomplete range out of the value and says so on the empty input once the focus leaves the control`: ô đầu `'17/11/2026'`, Tab tới ô cuối → không lời; Tab ra nút `Out` ngoài → ô cuối `aria-invalid="true"`, lời `'Enter both dates'`, `end().validationMessage` `'Enter both dates'`; không `onValueChange`; gõ ô cuối → lời mất.
  - `empties the value when both inputs are emptied`: `defaultValue` đủ; xoá ô đầu, Tab → không gọi (khoảng dở); xoá ô cuối, rời control → `onValueChange(null)` đúng một lần, không lời.
  - RF1 `submits both dates in order on Enter in the end input, before a render`: `<form>` với `startName="from" endName="to"`; ô đầu `'21/11/2026'` Tab; ô cuối `'17/11/2026'`, `keyDown Enter` → ngay sau keydown `hidden('from').value === '2026-11-17'`, `hidden('to').value === '2026-11-21'`; cùng thế với `{ ctrlKey: true }`.
  - `does not submit an incomplete range on Enter, and says so on the empty input`: `fireEvent.keyDown` trả `false`; ô cuối `'Enter both dates'`.
- **Popup:**
  - `opens two months from 640px and one below, wide with the presets column from 768px`: `stubWidth(1280)` + `presets={dateRangePresets()}` → `data-layout="wide"`, `.flg-calendar[data-months="2"]`, `[role="listbox"]`, vạch dọc; `700` → `'medium'`, hai tháng, `[role="group"]` chip, không vạch; `390` → `'phone'`, một tháng; không `presets` ở 1280 → không listbox, không vạch.
  - `opens on the month of the start with the focus on it, else on today`: giá trị `['2026-11-17', '2026-11-21']`, bấm nút → focus 17/11; không giá trị → 14/11.
  - `opens from the end input with the start waiting, the focus on the end, and a press after the start ends the range`: Alt+↓ trong ô cuối → focus 21/11, `data-next` trên ô cuối; bấm 25/11 → `['2026-11-17', '2026-11-25']`, đóng, focus ô cuối. Mở lại từ ô cuối, bấm 10/11 → popup mở, ô đầu `'10/11/2026'`, ô cuối `''`, `data-next` ô cuối.
  - `shows a pressed start in the start input and empties the end until the second press` (R1 (d)): bấm nút, bấm 17/11 → ô đầu `'17/11/2026'`, ô cuối `''` với placeholder, `data-next` ô cuối, không `onValueChange`; `keyDown Escape` trên ngày có focus → ô đầu về chữ của giá trị, `data-next` ô đầu.
  - `takes two presses from the button, swapping them when the second is earlier, and closes with the focus on the start input`.
  - `locks the days maxDays puts out of reach on both sides of a pressed start`: `maxDays={14}`, bấm 17/11 → 03/11 và 01/12 `aria-disabled`, 04/11 và 30/11 không.
  - `keeps the range when the same range is pressed again, and closes`: giá trị `['2026-11-17', '2026-11-21']`, bấm 17 rồi 21 → `onValueChange` không được gọi, đóng.
  - RF4 `locks by length after a start from the value only, cut at the first holiday`: `maxDays={14}`, ngày lễ 24/11, giá trị `['2026-11-17', '2026-11-21']`, mở từ ô cuối → 25/11 `aria-disabled`, 23/11 và 02/11 không; bấm 02/11 → ngày đầu mới đang chờ (ô đầu `'02/11/2026'`).
- **Khoảng có sẵn** (`stubWidth(1280)`, `presets={dateRangePresets()}`):
  - `computes the presets on opening, marks the one equal to the value and locks the ones the rules refuse`: giá trị `['2026-11-01', '2026-11-30']` → chỉ "This month" `aria-selected="true"` (có `svg` ✓); `max="2026-11-20"` → "This month", "This quarter", "This year" `aria-disabled="true"`, "This week" (09–15/11) không; `maxDays={7}` → "Last 30 days" khoá.
  - `chooses a preset with a press, Enter or Space, and closes with the focus back`; `does nothing on a locked preset or chip`.
  - `does not call onValueChange for a preset equal to the value, and closes`.
  - `moves the keyboard row with the arrows, Home and End, through locked presets, only while the list has the focus`: focus listbox → `aria-activedescendant` mục chọn; ↓↓, End, Home; blur → không `data-highlighted`, không `aria-activedescendant`.
  - `shows the presets as chips at 700px, the chosen one pressed, and a press applies it`.
  - `leaves out a preset that is no range, with a warning`.
  - `reads the presets once per opening, and calls Intl for nothing while the pointer moves`: một preset là `vi.fn(() => ['2026-11-01', '2026-11-02'])`; mở, bấm 17/11, mười `mouseEnter` → hàm gọi đúng một lần; đếm `Intl` như Task 3 trong lúc trỏ → 0.
- **Form, Field:**
  - `submits both dates under startName and endName, and form goes on all four inputs`.
  - `resets to defaultValue, drops messages and a pressed start, and closes`.
  - `disables both inputs, the button and both hidden inputs`.
  - `takes label, description, required and disabled from a Field, and gives it one message`.
  - `opens nothing while read-only; a press in a popup open while read-only changes nothing`: nút `aria-disabled="true"`.
  - `asks a controlling parent instead of opening, and keeps no start or bar from the refused opening`: `open={false}`, Alt+↓ ở ô cuối → `onOpenChange(true)`, không `.flg-calendar`; rerender `open` → không `pending` (bấm 10/11 bắt đầu khoảng mới như mở từ nút).
- **Cảnh báo dev:** `ignores a value or defaultValue that is no range, or one whose start is after its end` (lời của `checkedRange`); `ignores min after max, and a bad today`; `ignores bad minDays and maxDays` (ba lời của `checkedDays`).
- RF2 `keeps the parent's range when it refuses a second press, a preset or a typed range`: `value={['2026-11-17', '2026-11-21']} onValueChange={() => {}}`, `stubWidth(1280)`, presets.
  - Mở, bấm 10/11 rồi 12/11 → đóng; một task sau ô `'17/11/2026'`, `'21/11/2026'`, input ẩn hai ngày đó; mở lại → không ngày nào `data-preview`, 17–21 có `data-range`.
  - Áp dụng "This month" → như trên.
  - Gõ ô cuối `'25/11/2026'`, rời → một task sau ô cuối `'21/11/2026'`, không lời.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/use-typed-entry.test.tsx src/components/date-range-picker src/index.test.ts`. Expected: FAIL: thiếu `emptyFault`, thiếu `./DateRangePicker`, thiếu export.

- [ ] **Step 3: Viết code.** `emptyFault` trong `use-typed-entry.ts`; `range-parts.tsx`; `DateRangePicker.tsx` (`'use client'`); `index.ts` của thư mục; export gốc. Thêm `'src/components/date-range-picker/DateRangePicker.tsx'` vào `CLIENT_MODULES` sau DateTimePicker.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; `--project unit-react18` với `src/internal/use-typed-entry.test.tsx src/components/date-range-picker src/components/date-picker src/components/time-picker src/components/date-time-picker`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client`. Expected: PASS; `check:use-client` đếm thêm một module client.

- [ ] **Step 5: Commit**

```bash
git add src/internal/use-typed-entry.ts src/internal/use-typed-entry.test.tsx src/components/date-range-picker/DateRangePicker.tsx src/components/date-range-picker/range-parts.tsx src/components/date-range-picker/DateRangePicker.test.tsx src/components/date-range-picker/index.ts src/index.ts src/index.test.ts scripts/check-use-client.ts
git commit -m "feat(date-range-picker): two typed dates and a calendar of two months, with presets

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: CSS của R1, forced colors, `date-preset-chip`, story, docs

**Files:**
- Create: `src/styles/components/date-range-picker.css`, `src/components/date-range-picker/DateRangePicker.stories.tsx`, `src/components/date-range-picker/DateRangePicker.mdx`
- Modify: `src/styles/index.css`, `src/styles/preferences.css`, `scripts/check-dist-css.ts`, `scripts/lib/contrast.ts`, `scripts/lib/contrast.test.ts`, `scripts/contrast-exceptions.ts`, `docs/superpowers/specs/2026-10-01-fl-glass-ui-phase-0-1-design.md` (§4.9)

**Interfaces:**
- Consumes: DOM của Task 4; `realUserEvent`, `settled` (`.storybook/real-input.ts`), `withViewport` (`.storybook/viewport.ts`); `Field`, `Dialog`.
- Produces: lớp `flg-date-range-picker`, `flg-date-range-input`, `flg-date-range-arrow`, `flg-date-range-popup`, `flg-date-range-presets`, `flg-date-range-preset`, `flg-date-range-chips`, `flg-date-range-chip` trong `styles.css` và `core.css`; check `date-preset-chip`; story `components-daterangepicker--range-fields`, `--range-open-presets`, `--range-max-days`, `--range-end-focus`, `--range-medium`, `--range-phone`.

- [ ] **Step 1: Test trước**
- `SHIPPED_CLASSES`: tám lớp trên, sau `'flg-time-column-title'`.
- `contrast.test.ts`, `describe('the preset chip of a DateRangePicker (spec phase 7 §4.4)')`, theo mẫu của `kbd-text`:

```ts
expect(CHECKS['date-preset-chip']).toBe(4.5);
it.each([['light', 'default', 13.63], ['dark', 'default', 5.81], ['light', 'contrast-more', 15.3],
  ['dark', 'contrast-more', 12.09]] as const)('measures %s, %s mode: %s', (theme, mode, expected) =>
  expect(measure(values, theme, mode)['date-preset-chip']).toBe(expected));
// no exception: every row of the check passes
```

  và `names the DateRangePicker and a Calendar of two months in the rows they share (spec phase 7 §4.4)` (test của TimePicker, DateTimePicker không đổi):

```ts
expect(d(1)).toContain('the frame of a DateRangePicker');
expect(d(1)).toContain('the border of a preset chip of a DateRangePicker');
expect(d(2)).toContain('the highlighted preset of the presets column of a DateRangePicker while it has the keyboard focus');
expect(d(2)).toContain('a preset chip of a DateRangePicker');
expect(d(3)).toContain('the 2px accent bar under the input of a DateRangePicker that the next press on its calendar sets');
expect(d(6)).toContain('the weekday rows of both months of a Calendar with two months');
expect(d(7)).toContain('the text and the check of the chosen preset of a DateRangePicker, in its column and on its chip');
expect(d(8)).toContain('the highlighted preset of the presets column of a DateRangePicker');
expect(d(8)).toContain('the background of the chosen preset and of the chosen chip of a DateRangePicker');
expect(d(14)).toContain('the border of the chosen preset chip of a DateRangePicker');
```

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm build && pnpm check:dist-css`; `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/contrast.test.ts`. Expected: tám lớp thiếu; `date-preset-chip` không có; test nhãn FAIL.

- [ ] **Step 3: `date-range-picker.css`** (`@layer flg.components`; `@import` ngay sau `date-time-picker.css`), giá trị §4.3 R1:
- `.flg-input > .flg-date-range-input`: `flex: none; width: 80px; font-variant-numeric: tabular-nums` (chọn hai lớp để thắng `.flg-input > input`); `[data-size='sm']` 72px, `[data-size='lg']` 96px (trên gốc).
- `.flg-date-range-input[data-next]`: `box-shadow: inset 0 -2px 0 var(--flg-accent-solid)` (R1 `.mk-on`).
- `.flg-input-adornment.flg-date-range-arrow > svg`: 14 × 14. `.flg-date-range-picker .flg-date-picker-button`: `margin-left: auto`.
- `.flg-date-range-popup:not([data-layout='phone'])`: `width: max-content; max-width: none` (R1 `.mk-wide`).
- `.flg-date-range-popup:popover-open`: `display: flex; gap: 12px; align-items: stretch`. Chỉ khi mở: popover đóng là `display: none` của trình duyệt, một `display` trên chính popup sẽ vẽ hộp rỗng (bài học Plan B). `.flg-date-range-popup:not([data-layout='wide'])`: `flex-direction: column` (R1 `.mk-pcol`).
- `.flg-date-range-presets`: `display: flex; flex: none; flex-direction: column; gap: 2px; width: 128px; outline: none` (R1 `.mk-pl`).
- `.flg-date-range-preset`: `height: 29px; font-size: var(--flg-text-sm); color: var(--flg-text); cursor: pointer` (R1 `.mk-po`). `[aria-selected='true']:not([data-highlighted])`: nền `--flg-selected-bg`, chữ `--flg-selected-text`; `[aria-selected='true']`: `font-weight: var(--flg-weight-semibold)`, `.flg-menu-item-icon { color: inherit }`. Dòng bàn phím trên mục đang chọn lấy màu dòng bàn phím, giữ ✓ và chữ đậm (Claude chốt; R1 không vẽ).
- Rê chuột (ngoài mockup, Claude chốt, như dòng giờ T1): `@media (hover: hover)` `.flg-date-range-preset:not([data-highlighted], [aria-disabled='true'], [aria-selected='true']):hover` nền `--flg-control-track`.
- `.flg-date-range-presets:focus-visible .flg-date-range-preset[data-highlighted]`: `position: relative; z-index: 1; outline: 2px solid var(--flg-focus-outline-color); outline-offset: 2px; box-shadow: var(--flg-focus-ring)`.
- `.flg-date-range-chips` (R1 `.mk-scroll`): `position: relative; display: flex; gap: 6px; margin: 0 -12px; padding: 0 12px; overflow-x: auto; overscroll-behavior-x: contain; scrollbar-width: none; mask-image: linear-gradient(90deg, transparent 0, #000 26px, #000 calc(100% - 30px), transparent 100%)`; `[data-at-start]` bỏ mờ bên trái, `[data-at-end]` bên phải, cả hai: `none` (như `.flg-tabs-list`).
- `.flg-date-range-chip` (R1 `.mk-chip`): đúng các giá trị §4.3; `[aria-pressed='true']`: `padding-left: 8px`, viền `--flg-accent-solid`, nền `--flg-selected-bg`, chữ `--flg-selected-text` semibold; `> svg` 13 × 13 `flex: none`; `[aria-disabled='true']`: `opacity: .5; cursor: not-allowed`; `:focus-visible`: vòng focus chung (`outline` + `box-shadow: var(--flg-focus-ring)`).

`preferences.css`, khối `forced-colors` có sẵn, sau luật của cột giờ (§4.5):
- `.flg-date-range-input[data-next] { border-bottom: 2px solid Highlight }`.
- `.flg-date-range-presets:focus-visible .flg-date-range-preset[data-highlighted] { outline-color: CanvasText }`; `.flg-date-range-preset:not([data-highlighted]):hover { background: none }`.
- `.flg-date-range-chip { border-color: ButtonText; color: ButtonText }`; `[aria-pressed='true'] { forced-color-adjust: none; background: Highlight; color: HighlightText; border-color: Highlight }`; `[aria-pressed='true']:focus-visible { outline-color: CanvasText }`; `[aria-disabled='true'] { border-color: GrayText; color: GrayText }`.
Không khối `prefers-contrast` mới (§4.4).

- [ ] **Step 4: Check và nhãn §4.9**
- `scripts/lib/contrast.ts`: `'date-preset-chip': 4.5` trong `CHECKS`; số đo `contrastRatio(composite(color('text'), chip), chip)` với `chip = composite(color('control-bg-secondary'), surface)`, trên mọi nền như `dropzone-link`. Số đo khác §4.4 thì kiểm lại cặp (chữ `--flg-text` trên `--flg-control-bg-secondary` trên bề mặt popup) trước khi sửa số; ghi vào ledger.
- `contrast-exceptions.ts`, cùng cặp màu, không check mới; chèn đúng các cụm của Step 1: dòng 1 sau `the frame of a DateTimePicker, `; dòng 2 sau `…while it has the keyboard focus, ` của DateTimePicker; dòng 3 trước `on the colour of a control`; dòng 6 sau `the weekday row of a Calendar`; dòng 7 cuối danh sách; dòng 8 sau mục DateTimePicker; dòng 14 trước `against the surface`.
- Spec 0+1 §4.9, cùng bảy dòng, tiếng Việt, mỗi chỗ "(giai đoạn 7, Plan C)".

- [ ] **Step 5: Story** (`title: 'Components/DateRangePicker'`, `args: { onValueChange: fn(), onOpenChange: fn() }`, `parameters: { stage: 'viewport' }`)

Nội dung R1: `locale="vi-VN"`, `today="2026-11-14"`, `weekStartsOn={1}`, `labels={VI}`, field 264px (R1 `.mk-r1f`; điện thoại 100%). `VI`: "Chọn khoảng ngày" (`openCalendar`, `dialog`), "Ngày bắt đầu", "Ngày kết thúc", "Khoảng có sẵn", "Ngày không hợp lệ", "Ngày này không chọn được", "Nhập đủ hai ngày", "Tháng trước", "Tháng sau". `PRESETS = dateRangePresets({ today: 'Hôm nay', yesterday: 'Hôm qua', last7Days: '7 ngày qua', last30Days: '30 ngày qua', thisWeek: 'Tuần này', thisMonth: 'Tháng này', lastMonth: 'Tháng trước', thisQuarter: 'Quý này', thisYear: 'Năm nay' })`.
- Story mở popup đặt wrapper `minHeight` (rộng 420, vừa 460, điện thoại 560) và kiểm đáy popup trong stage (`endsInsideTheStage`, chép từ `DateTimePicker.stories.tsx`).
- Story có play tạo trạng thái ảnh gắn `visual-after-play`. Không kiểm bề rộng phụ thuộc font (chữ ô, chip).
- Play ở rộng/vừa/điện thoại chạy trong `atSize(w, h, play)` (chép từ `DateTimePicker.stories.tsx`).

Story giao diện:
1. `RangeFields` (R1 (a), (b)): lưới `repeat(2, 264px)`, cách 20; Field "Nghỉ phép" trống và Field "Nghỉ phép" `defaultValue={['2026-11-17', '2026-11-21']}`. Kiểm: khung 264; hai ô 80 rộng, `fontVariantNumeric` `'tabular-nums'`; mũi tên `svg` 14 × 14; nút 24 × 24 có `rect`; placeholder `'dd/mm/yyyy'`; không ô nào `data-next`.
2. `RangeOpenPresets` (R1 (c), 1280 × 720): Field "Khoảng ngày", `defaultValue={['2026-11-01', '2026-11-30']}`, `presets={PRESETS}`. Play bấm nút (thật), chờ focus ở 01/11, blur nó. Kiểm: `data-layout` `'wide'`; popup rộng 703 (±0.5), `display` `'flex'`, `gap` `'12px'`, cách khung 6; cột 128, mục cao 29, "Tháng này" `aria-selected` có ✓; vạch dọc rộng 1; hai tháng 252, cách 20; 01/11 `start`, 30/11 `end`, tháng 12 không dải; ô đầu `data-next`; `endsInsideTheStage`.
3. `RangeMaxDays` (R1 (d)): Field "Nghỉ phép" trống, `maxDays={14}`, không khoảng có sẵn. Play bấm nút, bấm 17/11, đặt `data-visual-hover` lên 21/11 và `userEvent.hover` nó. Kiểm: popup rộng 550; ô đầu `'17/11/2026'`, ô cuối trống, ô cuối `data-next`, `boxShadow` của nó chứa `inset`; 18–20 `data-preview`; 01–03/11 và mọi ngày tháng 12 `aria-disabled`, 04/11 và 30/11 không.
4. `RangeEndFocus` (R1 (f)): Field "Nghỉ phép" `defaultValue={['2026-11-17', '2026-11-21']}`. Play focus ô cuối. Kiểm: ô cuối `data-next`; khung `boxShadow` khác `'none'`, `borderColor` là màu nhấn.
5. `RangeMedium` (ngoài mockup; `tags: ['visual-after-play', 'viewport-700x720']`): như (2) ở 700px. Kiểm `data-layout` `'medium'`, popup rộng 550, `flexDirection` `'column'`; hàng chip trên lịch; chip cao 26; chip "Tháng này" `aria-pressed="true"`, `paddingLeft` `'8px'`, `svg` 13 × 13; không vạch dọc.
6. `RangePhone` (R1 (e); `tags: ['visual-after-play', 'viewport-360x800']`): Field "Khoảng ngày" rộng 100%, như (2). Kiểm `data-layout` `'phone'`, popup 278, một tháng, có ô `[data-outside]` thấy được (`visibility` `'visible'`); chip "Tháng này" nằm trọn trong hàng; hàng không `data-at-start`.

Story `no-visual`:
7. `TypedRange`: gõ ngược rồi rời → đổi chỗ; khoảng dở rồi Tab ra ngoài → "Nhập đủ hai ngày", form không gửi; RF1 trong form thật: `FormData` `from`/`to` theo thứ tự sau Enter ở ô cuối.
8. `Layouts`: `withViewport` ở 390, 700, 1280 → `'phone'` một tháng, `'medium'` hai tháng và chip, `'wide'` hai tháng và cột.
9. `OpenFromEnd`: Alt+↓ ở ô cuối → focus ngày cuối; bấm sau ngày đầu → đóng, focus ô cuối; bấm trước ngày đầu → ngày đầu mới.
10. `KeysAndLocks`: `maxDays={14}`, phím mũi tên tới ngày khoá được, Enter trên nó không làm gì; Esc thật khi có ngày đầu vừa bấm → bỏ nó, popup vẫn mở; Esc lần hai → đóng, focus ô đầu.
11. `PresetKeys` (1280): Tab tới cột; ↓, End, Home, Enter áp dụng, đóng, focus về ô; Space như Enter; mục khoá (`max`) qua được, Enter không làm gì.
12. `FocusRings`: ô đầu, ô cuối (khung `boxShadow` khác `'none'` khi focus bàn phím), dòng bàn phím của cột (khi cột `:focus-visible`), chip (700px), ngày trong lưới; sau khi đóng, popup `display` `'none'`.
13. `Pointer`: rê chuột thật lên một mục không làm nó thành dòng bàn phím, nền không trong suốt; bấm mục áp dụng.
14. `InADialog`: trong `Dialog` modal, Alt+↓ mở; Esc thật → popup đóng, `dialog.open` vẫn `true`.

- [ ] **Step 6: `DateRangePicker.mdx`**, theo các mục của `DateTimePicker.mdx`, mỗi mục một `Canvas`: giá trị là hai ngày chuỗi; hai ô, nhãn ẩn và tên ghép với Field; đổi chỗ; khoảng dở và `incompleteRange`; lịch hai tháng, ba bố cục theo bề rộng; bấm lịch đặt đầu nào (vạch nhấn, mở từ ô cuối); `presets` và `dateRangePresets` (ví dụ chữ tiếng Việt; có hàm nên đặt trong một client component; khoảng thẳng thì Server Component truyền được); `minDays`/`maxDays` (đơn nghỉ phép), `allowsUnavailableInRange` (ngày lễ); `startName`/`endName`, form; phím; Accessibility; "Do and don't" (truyền `today` trong test và demo; không dùng hai DatePicker cho một khoảng).

- [ ] **Step 7: Chạy, thấy qua.** Run: `pnpm build && pnpm check:dist-css && pnpm check:contrast`; `contrast.test.ts` (scripts); `src/docs/ExceptionTable.test.tsx` (unit); sáu lần chạy story của `src/components/date-range-picker`; `pnpm lint && pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS, cả axe sau play function; bảng vẫn 43 dòng; không ngoại lệ mới. Kiểm tra fail thì sửa component hay CSS; chỉ sửa kiểm tra khi nó nói khác spec, ghi lý do vào ledger.

- [ ] **Step 8: Commit**

```bash
git add src/styles/components/date-range-picker.css src/styles/index.css src/styles/preferences.css scripts/check-dist-css.ts scripts/lib/contrast.ts scripts/lib/contrast.test.ts scripts/contrast-exceptions.ts docs/superpowers/specs/2026-10-01-fl-glass-ui-phase-0-1-design.md src/components/date-range-picker/DateRangePicker.stories.tsx src/components/date-range-picker/DateRangePicker.mdx
git commit -m "feat(date-range-picker): the look of R1 at three widths, its forced colours, stories and docs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: `MonthPicker`, cùng export

**Files:**
- Create: `src/components/month-picker/MonthPicker.tsx`, `src/components/month-picker/month-grid.tsx`, `src/components/month-picker/index.ts`, `src/components/month-picker/MonthPicker.test.tsx`
- Modify: `src/index.ts`, `src/index.test.ts`, `scripts/check-use-client.ts`

**Interfaces:**
- Consumes: Task 1 (`usePickerDialog`, `pressedCell`), Task 2 (`formatMonth`, `monthPattern`, `parseMonth`, `monthShortName`, `addMonthsToMonth`, `compareMonth`, `checkedLimits(…, 'month')`); `usePickerField`, `PickerFrame`, `checkedIso`, `formatMonthYear`, `isoMonthOf`, `todayIso`, `IconButton`, `ChevronIcon`, `CalendarIcon`, `hasModifier`, `isComposing`.
- Produces (`month-grid.tsx`, không `'use client'`): `MonthGrid(props: { value: string | null; todayMonth: string | null; min?: string; max?: string; isMonthUnavailable?: (month: string) => boolean; locale: string; labels: { previousYear: string; nextYear: string } }): ReactElement`.
- Produces: `MonthPicker`, `MonthPickerProps` (`interface … extends Omit<InputHTMLAttributes<HTMLInputElement>, 'value' | 'defaultValue' | 'size' | 'min' | 'max'>`, các prop §6.3, `className`, `style`), `MonthPickerLabels` (sáu khoá). `src/index.ts`, sau khối DateRangePicker: `export { MonthPicker } from './components/month-picker'`, `export type { MonthPickerLabels, MonthPickerProps } from './components/month-picker'`.

**Quyết định spec để ngỏ:**
- **Hook:** `usePickerField<string>({ name: 'MonthPicker', …, entry: { textOf: formatMonth, read (parseMonth → invalid; ngoài [min, max] hay isMonthUnavailable → unavailable), syncKey: locale, limits: [min, max, isMonthUnavailable], messages }, hiddenText: (v) => v ?? '', closesOnReset: true })` (§3.7: reset đóng popup), rồi `usePickerDialog({ …, today: { given: todayGiven, read: todayIso }, focusSelector: 'button[data-month][tabindex="0"]' })`. Placeholder `useMemo(() => monthPattern(locale), [locale])`.
- **Popup:** `<div {...dialog.popup} aria-label className="flg-surface flg-date-picker-popup" onClick onBlur={popupBlur}>`, `MonthGrid` chỉ khi mở, `todayMonth = dialog.today && isoMonthOf(dialog.today)`. `onClick`: `pressedCell(event.target, 'month')`, `readOnly` thì thôi, rồi `entry.commit(month)`, focus ô gõ, đóng. Tháng đang chọn bấm lại: `commit` thấy bằng, không `onValueChange`, vẫn đóng.
- **`MonthGrid`:** trạng thái `shownYear` và `focused` nằm trong nó, nên phím trong lưới không render lại MonthPicker.
  - Lần đầu: ô focus = `value` → `todayMonth` → `` `${năm nay}-01` `` (khi chưa biết hôm nay: tháng 1 của năm giá trị), kẹp vào `[min, max]`; năm hiện ra là năm của ô đó.
  - Tab stop trong năm đang hiện: `focused` nếu trong năm → `value` nếu trong năm → `todayMonth` nếu trong năm → tháng 1 của năm, kẹp vào `[min, max]`.
  - Phím (§6.3): ← → ±1, ↑ ↓ ±3, Home/End đầu/cuối hàng ba ô, PageUp/PageDown ±12; kết quả kẹp vào `[min, max]` và `0001-01`…`9999-12`; sang năm khác thì `shownYear` theo, focus sau render. Có phím bổ trợ: không làm gì. Enter/Space là `click` của nút.
  - Nút năm: dời `shownYear` một năm, tab stop theo quy tắc trên; trước `aria-disabled` khi `` `${y - 1}-12` `` trước `min` hay `y = 1`, sau khi `` `${y + 1}-01` `` sau `max` hay `y = 9999`; vẫn trong thứ tự Tab như nút tháng của Calendar.
  - Tiêu đề `String(y)` (`aria-live="polite"`, id là `aria-labelledby` của lưới).
  - Chữ: `useMemo` theo `[shownYear, locale]`: 12 `monthShortName`, 12 `formatMonthYear`.
- **Prop sai**, theo thứ tự: `checkedLimits('MonthPicker', min, max, 'month')`, `checkedIso('MonthPicker', 'today', today)`, `checkedIso('MonthPicker', 'defaultValue' | 'value', …, 'month')` (lời kiểu DatePicker).
- **DOM:** khối "Cấu trúc (M1)" của §6.3; gốc `PickerFrame` với `className={clsx('flg-month-picker', className)}`; ô `td.flg-calendar-cell` có `aria-selected`, `data-chosen` khi là giá trị; nút `data-today`, `aria-current="date"` khi là tháng hiện tại; `aria-disabled` khi ngoài `[min, max]` hay bị khoá.

- [ ] **Step 1: Viết test**

`index.test.ts`: thêm `'MonthPicker'` giữa `'MenuSubTrigger'` và `'Nav'`.

`MonthPicker.test.tsx`, dựng như `DatePicker.test.tsx`; khung `MP` có `aria-label="Kỳ lương"`, `locale="vi-VN"`, `today="2026-11-14"`. Helper `input()`, `button()` ("Choose month"), `cell(month)` (`button[data-month]`), `title()`.
- **Markup:**
  - `renders the text on the server and the hidden month, with no grid`: `defaultValue="2026-10"`, `name="period"` → ô `'10/2026'`, input ẩn `'2026-10'`, placeholder `'mm/yyyy'`, không `.flg-month-grid`.
  - `hydrates with no warning` (`onTestFinished` unmount).
  - `is the frame of a DatePicker with a month popup`: gốc `.flg-date-picker.flg-month-picker[data-size="md"]`; nút `aria-haspopup="dialog"`, có `rect`; mở → `.flg-calendar.flg-month-calendar` > header (tiêu đề, "Previous year", "Next year") và `table[role="grid"].flg-calendar-grid.flg-month-grid` không `thead`, 4 hàng × 3 ô.
- **Popup:**
  - `opens on the year of the value with the focus on its month` (M1 (b)): `defaultValue="2026-10" max="2026-11"` → `title()` `'2026'`; chữ ô `['Tháng 1', …, 'Tháng 12']`; `aria-label` của 09 `'tháng 9 năm 2026'`; focus `cell('2026-10')`; chỉ ô 10 `aria-selected="true"`, `data-chosen`; ô 11 `data-today`, `aria-current="date"`; ô 12 `aria-disabled="true"`; "Next year" `aria-disabled="true"`, "Previous year" không.
  - `opens on this year without a value, the focus on the current month, clamped into min and max`: không giá trị → focus 11; `max="2026-06"` → focus 06; `min="2027-03"` → năm 2027, focus 03.
  - `moves the focus with every key of the table, across years, and stops at min and max`: từ 10/2026: ← 09; → → 11; ↑ (từ 11) 08; ↓ 11; Home 10; End 12; PageUp 12/2025 (`title()` `'2025'`); PageDown 12/2026; → từ 12/2026 với `max` không có → 01/2027; với `min="2026-03"`, ← từ 03 → ở lại 03.
  - `changes the year with its buttons, the tab stop on January when nothing is marked there`: "Previous year" → `'2025'`, ô 01 `tabindex="0"`.
  - `chooses a month with a press, Enter or Space, closes and puts the focus in the input`.
  - `keeps the value when its month is pressed again, and closes`: không `onValueChange`.
- **Gõ:**
  - `reads a month typed in the locale and writes it back`: `'11/2026'` → `'2026-11'`; `'1/26'` → `'2026-01'`, chữ `'01/2026'`; `locale="sv-SE"` `'2026-11'`; `locale="de-DE"` `'11.2026'`.
  - `says Invalid month and This month is not available, keeping text and value`: `'13/2026'` → invalid; `max="2026-11"` `'12/2026'` → not available; `isMonthUnavailable` khoá 09 → not available.
  - `commits on Ctrl+Enter in a form and submits the month`.
  - RF3 `keeps a month outside min and max as it is, and changes it only for a month that can be chosen`: `value="2026-12" max="2026-11" onValueChange={spy}` → chữ `'12/2026'`; focus, `leave()`, Enter, mở rồi Esc → `spy` không gọi, không `p.flg-field-error`; mở → `cell('2026-12')` `aria-disabled="true"` và ô của nó `aria-selected="true"`; bấm nó → không gọi, popup vẫn mở; bấm 10 → `spy('2026-10')`.
- **Form, Field:** `submits YYYY-MM, and '' without a value; form goes on both inputs`; `resets to defaultValue, drops the message and closes`; `disables the input, the button and the hidden input together`; `takes label, description, required and disabled from a Field, and gives it its message`; `opens nothing while read-only or disabled`; `asks a controlling parent instead of opening`.
- **Cảnh báo dev:** `ignores a value, defaultValue, min, max or today that cannot be read` (lời `checkedIso`); `ignores min after max` (lời Task 2).
- `formats twelve months for a year, and nothing for a move inside it`: đếm `Intl` như Task 3; mở → ≤ 26 (12 tên ngắn, 12 tên đọc, chữ đọc lúc mở); "Next year" → ≤ 24; năm mũi tên trong năm → 0.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/month-picker src/index.test.ts`. Expected: FAIL: thiếu `./MonthPicker`, thiếu export.

- [ ] **Step 3: Viết `month-grid.tsx`, `MonthPicker.tsx` (`'use client'`), `index.ts`, export gốc.** Thêm `'src/components/month-picker/MonthPicker.tsx'` vào `CLIENT_MODULES` sau DateRangePicker.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; `--project unit-react18` với `src/components/month-picker`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/month-picker/MonthPicker.tsx src/components/month-picker/month-grid.tsx src/components/month-picker/index.ts src/components/month-picker/MonthPicker.test.tsx src/index.ts src/index.test.ts scripts/check-use-client.ts
git commit -m "feat(month-picker): a month typed in the locale or picked from a year of twelve

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: CSS của M1, nhãn tương phản, story, docs

**Files:**
- Create: `src/styles/components/month-picker.css`, `src/components/month-picker/MonthPicker.stories.tsx`, `src/components/month-picker/MonthPicker.mdx`
- Modify: `src/styles/index.css`, `scripts/check-dist-css.ts`, `scripts/contrast-exceptions.ts`, `scripts/lib/contrast.test.ts`, `docs/superpowers/specs/2026-10-01-fl-glass-ui-phase-0-1-design.md` (§4.9)

**Interfaces:**
- Consumes: DOM của Task 6.
- Produces: `flg-month-calendar`, `flg-month-grid` trong `styles.css` và `core.css`; story `components-monthpicker--month-fields`, `--month-open`, `--month-prev-year`.

`flg-month-picker` (spec §7 ghi trong danh sách `check:dist-css`) không có luật CSS nào: khung là của DatePicker và ô gõ của M1 không dùng chữ số đều (M1 không có `.mk-tn`). Lớp ở lại trong DOM làm móc cho ứng dụng, không vào `SHIPPED_CLASSES`; ghi vào ledger cho mô tả PR.

- [ ] **Step 1: Test trước.** `SHIPPED_CLASSES`: `'flg-month-calendar'`, `'flg-month-grid'` sau tám lớp của Task 5. `contrast.test.ts`, test `names the MonthPicker in the rows it shares (spec phase 7 §4.4)`:

```ts
expect(d(1)).toContain('the frame of a MonthPicker');
expect(d(2)).toContain('a month of a MonthPicker');
expect(d(4)).toContain('the chosen month of a MonthPicker');
expect(d(5)).toContain('the chosen month of a MonthPicker, against the surface');
expect(d(14)).toContain('the 1px inner edge of the current month of a MonthPicker');
```

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm build && pnpm check:dist-css`; `contrast.test.ts` (scripts). Expected: hai lớp thiếu; test nhãn FAIL.

- [ ] **Step 3: `month-picker.css`** (`@layer flg.components`; `@import` ngay sau `date-range-picker.css`), M1 `.mk-m1c .mk-mg`: `.flg-month-calendar .flg-month-grid .flg-calendar-cell { width: auto; height: 42px }`; `.flg-month-calendar .flg-month-grid .flg-calendar-day { width: 72px; height: 34px; margin: 0 auto }`. Mọi trạng thái của ô là của ô ngày Calendar (rê chuột, hôm nay, đã chọn, bị khoá, vòng focus); forced colors và `prefers-contrast` không thêm gì (§4.5).

`contrast-exceptions.ts`: dòng 1 thêm `the frame of a MonthPicker, `; dòng 2 thêm `, on a month of a MonthPicker`; dòng 4, 5 thêm `the chosen month of a MonthPicker` (dòng 5: `…, against the surface`); dòng 14 thêm `the 1px inner edge of the current month of a MonthPicker`. Spec 0+1 §4.9, năm dòng, tiếng Việt, "(giai đoạn 7, Plan C)".

- [ ] **Step 4: Story** (`title: 'Components/MonthPicker'`). Nội dung M1: Field "Kỳ lương" rộng 196 (M1 `.mk-mf`), `locale="vi-VN"`, `today="2026-11-14"`, `max="2026-11"`, `defaultValue="2026-10"`, `labels` tiếng Việt ("Chọn tháng", "Năm trước", "Năm sau", "Tháng không hợp lệ", "Tháng này không chọn được"). Story mở popup: wrapper `minHeight` 300, `endsInsideTheStage`.
1. `MonthFields` (M1 (a)): kiểm khung 196, chữ `'10/2026'`, placeholder ô trống `'mm/yyyy'`.
2. `MonthOpen` (M1 (b); `visual-after-play`): play bấm nút, chờ focus ở 10, `{ArrowLeft}` → focus 09. Kiểm popup 278, cách khung 6; lưới 252; ô cao 42, nút tháng 72 × 34; 09 `boxShadow` khác `'none'` và khớp `:focus-visible`; 10 `data-chosen`; 11 `data-today`; 12 `aria-disabled`, `textDecorationLine` `'line-through'`; "Next year" `aria-disabled`.
3. `MonthPrevYear` (M1 (c); `visual-after-play`): play bấm nút, bấm "Năm trước" (thật), blur nút. Kiểm `'2025'`; không ô nào `data-chosen`, `data-today`, `aria-disabled`.

`no-visual`: `Keys` (mọi phím của bảng §6.3 bằng phím thật, kẹp ở `max`, Esc thật đóng và focus ô gõ); `YearButtons`; `InAForm` (Enter, Ctrl+Enter gửi `YYYY-MM`, reset); `Locales` (`sv-SE` `'2026-11'`, `de-DE` `'11.2026'`, `en-US` `'11/2026'` gõ rồi Tab); `FocusRings` (ô gõ, ô tháng; sau khi đóng popup `display` `'none'`); `InADialog`.

- [ ] **Step 5: `MonthPicker.mdx`**: kỳ lương làm ví dụ; giá trị `'YYYY-MM'`; dạng gõ theo locale (`11/2026`, `2026-11`, `11.2026`, lấy từ dạng gõ ngày); chữ ô tháng là tên ngắn của `Intl` ("Tháng 9") và tên đọc đầy đủ; `min`/`max` là tháng, `isMonthUnavailable`; phím; năm hiện ra khi mở; Accessibility; "Do and don't" (DateRangePicker cho khoảng ngày; `today` trong test và demo).

- [ ] **Step 6: Chạy, thấy qua.** Run: `pnpm build && pnpm check:dist-css && pnpm check:contrast`; `contrast.test.ts` (scripts); `src/docs/ExceptionTable.test.tsx` (unit); sáu lần chạy story của `src/components/month-picker`; `pnpm lint && pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS, cả axe.

- [ ] **Step 7: Commit**

```bash
git add src/styles/components/month-picker.css src/styles/index.css scripts/check-dist-css.ts scripts/contrast-exceptions.ts scripts/lib/contrast.test.ts docs/superpowers/specs/2026-10-01-fl-glass-ui-phase-0-1-design.md src/components/month-picker/MonthPicker.stories.tsx src/components/month-picker/MonthPicker.mdx
git commit -m "feat(month-picker): the look of M1, its contrast rows, stories and docs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Test kiểu, `check:rsc`, Accessibility, size-limit

**Files:**
- Create: `src/components/date-range-picker/DateRangePicker.test-d.ts`, `src/components/month-picker/MonthPicker.test-d.ts`
- Modify: `scripts/rsc-probe.mjs`, `src/docs/Accessibility.mdx`, `.size-limit.json`

**Interfaces:**
- Consumes: Task 2–7.
- Produces: ba ca mới của `check:rsc`; ba mục size-limit ghi lại.

- [ ] **Step 1: Test kiểu**

`DateRangePicker.test-d.ts`, theo `DateTimePicker.test-d.ts`:
- `value` là `CalendarRange | null | undefined` (`@ts-expect-error` `'2026-11-01'`, `[new Date(), new Date()]`, ba phần tử); `defaultValue` là `CalendarRange | undefined` (`@ts-expect-error` `null`); `onValueChange` là `((value: CalendarRange | null) => void) | undefined`.
- `presets` nhận `[{ label: 'Q4', value: ['2026-10-01', '2026-12-31'] }]` và `dateRangePresets()`, và một hàm `(today, { weekStartsOn }) => [today, today]` (`expectTypeOf(today).toBeString()`, `weekStartsOn` là `number`); `@ts-expect-error` `value: '2026-10-01'`.
- `minDays`, `maxDays` là `number | undefined`; `allowsUnavailableInRange` `boolean | undefined`; `startName`, `endName` `string | undefined`; `@ts-expect-error` `name`.
- `DateRangePickerLabels` có tám khoá cộng `previousMonth`, `nextMonth`; `DateRangePresetLabels` chín khoá; `dateRangePresets` trả `DateRangePreset[]`; `DateRangePickerProps` là object thường.

`MonthPicker.test-d.ts`: `value` `string | null | undefined` (`@ts-expect-error` `new Date()`); `isMonthUnavailable` là `((month: string) => boolean) | undefined`; `size` ba cỡ; `MonthPickerLabels` sáu khoá; nhận `name`, `required`, `placeholder`, `'aria-label'`; `MonthPickerProps` là object thường.

Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/date-range-picker/DateRangePicker.test-d.ts src/components/month-picker/MonthPicker.test-d.ts`. Expected: PASS.

- [ ] **Step 2: `check:rsc`** (`rsc-probe.mjs`, sau hai ca DateTimePicker, cùng mẫu, `file: '../dist/index.js'`):
- `label: 'DateRangePicker is a client component; dateRangePresets runs in a server module, and its ranges cross as plain values'`, `exportName: 'DateRangePicker'`, `clients: [{ file: '../dist/components/date-range-picker/DateRangePicker.js', exportName: 'DateRangePicker' }]`. `element: async (C) => { const { dateRangePresets } = await import(new URL('../dist/index.js', import.meta.url)); const presets = dateRangePresets().slice(0, 2).map((p) => ({ label: p.label, value: p.value('2026-11-14', { weekStartsOn: 1 }) })); return createElement(C, { startName: 'from', endName: 'to', defaultValue: ['2026-11-01', '2026-11-30'], locale: 'vi-VN', presets }); }`; `check` ném lỗi khi `startName`, `endName`, `defaultValue` không tới, hay khi `presets` không đúng `[{ label: 'Today', value: ['2026-11-14', '2026-11-14'] }, { label: 'Yesterday', value: ['2026-11-13', '2026-11-13'] }]`.
- `label: 'MonthPicker is a client component: a Server Component that renders it hands it to the client'`, `element: (C) => createElement(C, { name: 'period', defaultValue: '2026-10', locale: 'vi-VN' })`, `clients` của `month-picker/MonthPicker.js`; `check` ba prop.
- `label: 'dateRangePresets is server-safe: a server module calls it from the package root'`: `file: '../dist/components/surface/Surface.js'`, `exportName: 'Surface'` (component server-safe có sẵn), `element: async (C) => { const { dateRangePresets } = await import(…index.js); const labels = dateRangePresets({ thisMonth: 'Tháng này' }).map((p) => p.label).join('|'); return createElement(C, null, labels); }`, `expect: { type: 'div', className: 'flg-surface' }`; `check` ném lỗi khi con không chứa `'Tháng này'`.

Run: `pnpm build && pnpm check:rsc`. Expected: PASS, ba ca mới.

- [ ] **Step 3: Accessibility.mdx**, "Advanced inputs":
- Gạch **DateRangePicker**: hai ô, mỗi ô tên ghép từ tên của control và nhãn ẩn của đầu đó ("Nghỉ phép Start date"); popup là dialog có cột khoảng có sẵn (listbox một điểm Tab, `aria-activedescendant`) hay hàng nút `aria-pressed`, và lịch hai tháng (mỗi lưới mang tên tháng của nó, hai tiêu đề là vùng live); khoảng dở được nói trên ô trống.
- Gạch **MonthPicker**: lưới 12 tháng, ô đọc tên đầy đủ ("tháng 9 năm 2026"), nút năm giữ chỗ trong thứ tự Tab khi tắt.
- **Calendar** hai tháng: phím chạy qua ranh giới tháng; thứ tự Tab theo thứ tự nhìn (Task 3).
- "Live regions" thêm DateRangePicker, MonthPicker. Câu chỉ tới bảng thêm "DateRangePicker (its part in rows 1, 2, 3, 6, 7, 8 and 14)", "MonthPicker (its part in rows 1, 2, 4, 5 and 14)".

Run: `pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS.

- [ ] **Step 4: size-limit.** Run `pnpm build && pnpm exec size-limit --json`. Đặt `limit` = `Math.ceil(size × 1.1)` B cho đúng "JS (all exports)", "CSS (styles.css)", "CSS (core.css)" (§8). Không dùng `pnpm size:record` (nó tính lại cả sáu mục). "JS (DataGrid)" tăng vì ô lọc ngày của grid kéo DatePicker → Calendar hai tháng; nó phải còn dưới giới hạn cũ, không thì dừng và báo lại (Plan D ghi lại mục đó). Ghi mức tăng của bốn mục vào ledger cho mô tả PR. Run: `pnpm check:package`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/date-range-picker/DateRangePicker.test-d.ts src/components/month-picker/MonthPicker.test-d.ts scripts/rsc-probe.mjs src/docs/Accessibility.mdx .size-limit.json
git commit -m "test(dates): types, server components, accessibility notes and size limits of plan C

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/internal src/components/calendar src/components/date-picker src/components/time-picker src/components/date-time-picker src/components/date-range-picker src/components/month-picker src/components/data-grid src/index.test.ts src/docs`; `unit-react18` với `src/internal src/components/calendar src/components/date-picker src/components/time-picker src/components/date-time-picker src/components/date-range-picker src/components/month-picker src/components/data-grid`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm check:rsc`
5. Sáu lần chạy story của `src/components/calendar`, `date-picker`, `time-picker`, `date-time-picker`, `date-range-picker`, `month-picker`.
6. `git diff --exit-code 16d87d0 --` chín file test, story, kiểu của DatePicker, DateTimePicker, TimePicker và `src/components/calendar/Calendar.test.tsx`; snapshot `calendar-one-month.html` giống commit chốt chặn của Task 3.

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver: DateRangePicker đọc "Start date", "End date" cùng nhãn Field; MonthPicker đọc "tháng 9 năm 2026"; hai tiêu đề tháng được đọc khi đổi tháng) ghi "chưa kiểm tra" cho mô tả PR, trừ khi chủ dự án làm. Rồi hỏi chủ dự án có push không.

Khi chủ dự án nói push (không phải bước của plan), `gh workflow run visual-update.yml` phải:
- ghi đúng 80 ảnh mới: mười story giao diện × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors`: `components-calendar--calendar-two-months`, `components-daterangepicker--range-fields`, `--range-open-presets`, `--range-max-days`, `--range-end-focus`, `--range-medium`, `--range-phone`, `components-monthpicker--month-fields`, `--month-open`, `--month-prev-year`;
- không ghi lại ảnh nào của DatePicker, DateTimePicker, TimePicker hay Calendar một tháng. Một ảnh của chúng bị ghi lại nghĩa là Task 1 hay Task 3 đã đổi pixel: dừng, tìm nguyên nhân.

Mỗi ảnh được so với mockup trước khi mở PR: `CalendarTwoMonths` với dải của R1 (mép tháng bo tròn); `RangeFields` với R1 (a), (b); `RangeOpenPresets` với (c); `RangeMaxDays` với (d) (17/11 trong ô đầu, ô cuối trống có vạch, 01–03/11 và tháng 12 gạch); `RangeEndFocus` với (f); `RangePhone` với (e); `RangeMedium` theo §4.3 "Popup vừa"; `MonthFields`, `MonthOpen`, `MonthPrevYear` với M1 (a), (b), (c), chữ ô là "Tháng 9" của `Intl`. Tuần bắt đầu Thứ Hai ở mọi ảnh R1.
