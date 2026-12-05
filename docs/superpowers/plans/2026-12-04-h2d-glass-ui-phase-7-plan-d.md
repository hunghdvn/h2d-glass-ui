# h2d-glass-ui giai đoạn 7, Plan D: DataGrid có cột `time`, cột `datetime` sửa được và lọc khoảng ngày G1; docs, fixtures và 0.6.0: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đưa ngày và giờ của giai đoạn 7 vào `DataGrid` (kiểu cột `time` qua engine, hàng lọc và trình sửa; cột `datetime` sửa được bằng DateTimePicker trong múi cột hiện; lọc `between` mới: widget G1 cho ngày và ngày giờ, hai TimePicker cho giờ; `filterRow.datePresets`), sửa lỗi đổi locale của DateRangePicker mà G1 dựng trên, rồi viết docs, fixtures và changeset `minor` cho `0.6.0`.

**Architecture:** Engine nhận `time` như một kiểu nữa (đọc thành số giây, khoá lọc `canonicalTime`), các phần UI dùng lại component của Plan A–C: TimePicker cho ô lọc, trình sửa và popover From/To; DateTimePicker cho trình sửa `datetime` với `timeZone` = `dayZone` mới của cột đã resolve. Widget G1 (`parts/DateRangeFilter.tsx`) là ô chỉ đọc mở một popup của chính nó, ghép `usePickerDialog`, hai `useTypedEntry`, `RangeFrame`, `CalendarView` hai tháng và phần popup của DateRangePicker được tách thành `useRangePopup`/`RangePopupBody` trong `range-parts.tsx`; nó không dùng lại bộ máy draft của DateRangePicker (lưới không có luật, một đầu trống được, không có form), chỉ giữ cùng bất biến "cái được áp dụng là cặp đọc từ hai chữ trên màn hình". Lỗi đổi locale được sửa trong `useTypedEntry` bằng một tuỳ chọn `retext` mà DateRangePicker và G1 cùng dùng.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6 browser mode, Playwright 1.63), `@floating-ui/dom` 1.8, size-limit 14.1, changesets. Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-01-h2d-glass-ui-phase-7-design.md` (cùng `.superpowers/spec/decisions.md` §5 và điểm 8, 9, 10):
- Task 1: §3.5; ledger Plan C (`.superpowers/phase-7/p7c/progress.md`, "L1, L1b, L2"; bất biến của `settle()`); brief Plan D (phần "Carried in from Plan C").
- Task 2: §1 dòng "Cột `time`"; §2 "Ngoài phạm vi"; §5 (`time.ts`, cảnh báo DataGrid); §6.3 DataGrid bảng "Cột `time`" (trừ hàng lọc, `between`, trình sửa); §7 lớp 1 (Grid engine), test kiểu `DataGridDataType`.
- Task 3: §4.3 G1 "Ô lọc giờ", "Cột `time`", "Trình sửa" (TimePicker); §6.3 bảng "Cột `time`" hàng "Hàng lọc", "`between`", "Trình sửa"; §6.3 "Nhãn" (`time`); §7 lớp 1, 2.
- Task 4: §1 dòng "Cột `datetime` sửa được"; §6.3 "Cột `datetime` sửa được mặc định"; §6.3 "Nhãn" (`dateTime`); §7 lớp 1 (`editorKind`, `fromEditorValue` ba loại).
- Task 5: §1 dòng "`filtering.datePresets`", "lọc `between` ở header", "Widget khoảng ngày của grid (G1)"; §3.8 dòng G1; §5 (cảnh báo `datePresets`); §6.3 "Lọc `between` của ngày và ngày giờ (G1)", "`filterRow.datePresets`", "Nhãn" (`dateRange`, `filterRangeName`); §7 lớp 1 (`shortRangeText`), lớp 3; decisions.md điểm 8, 9.
- Task 6: §3.9; §4.1, §4.3 "DataGrid (G1)", §4.4, §4.5, §4.6; §7 lớp 2, 3, 5 (Plan D), "Đồng hồ cố định"; §7 `check:dist-css` (lớp `flg-data-grid-*`).
- Task 7: §8 (`DataGrid.mdx`, Getting started, Accessibility).
- Task 8: §7 "Fixtures" và kịch bản; §9 mục 4.
- Task 9: §3.1 (`check:rsc`); §7 test kiểu, `index.test.ts`; §8 size-limit, "Phát hành"; §9.

**Chia task:** chín task theo khuôn brief, ba chỗ chỉnh từ code:
- Task 1 gộp sửa lỗi locale với việc tách phần popup của DateRangePicker (`useRangePopup`, `RangePopupBody`): cả hai chỉ đụng DateRangePicker, cùng một bộ chốt chặn (test và story của nó), và G1 (Task 5) cần cả hai. Hai commit.
- Phần thuần của trình sửa giờ (`editorKind` `'time'`, giá trị vào/ra) đi với engine ở Task 2; Task 3 chỉ vẽ.
- Mọi CSS của lưới và mọi story (cả story hành vi của Task 3–5) ở Task 6, như Plan C (Task 4 code, Task 5 hình); test kiểu đi với code của nó (Task 2, 3, 4, 5), Task 9 chỉ chạy lại.

**Claude chốt khi viết plan (ngoài spec hay lệch spec; chủ dự án duyệt khi xem plan):**
1. **`weekStartsOn` của grid** (mới, `0 | 1 | … | 6`, mặc định `0`): G1 vẽ tuần bắt đầu **Thứ Hai** ở cả popup khoảng (A) lẫn popup DateTimePicker (B), mà grid không có cách nào truyền nó cho lịch của mình. Prop đi tới mọi lịch trong grid (DatePicker của ô lọc và trình sửa, DateTimePicker, G1) và tới khoảng có sẵn ("This week"). Mặc định 0 giữ mọi ảnh chuẩn cũ.
2. **Chữ ngắn của G1 lấy từ dạng gõ của ngày**, không từ `{ day: '2-digit', month: '2-digit' }`: đo ở Chromium, Firefox, WebKit và Node 24, `vi-VN` viết dạng đó thành `"14-11"`, còn G1 vẽ `"01/11 – 14/11"`. Bỏ phần năm của dạng gõ (`formatDate`) như `formatMonth` bỏ phần ngày (spec §3.3) cho ra đúng `"01/11"`; có năm thì năm 2 chữ số (`"01/12/25"`, cũng là chữ `Intl` viết cho `year: '2-digit'`).
3. **Tên popup G1** là `labels.filterCell(caption)` (gạch "Popup" của §6.3), không phải `controls.chooseDates` mà gạch "Nhãn" và mockup ("Chọn khoảng ngày") gợi ý: tên theo cột phân biệt được hai cột ngày, như popover From/To của grid. `controls.chooseDates` là `aria-label` của nút lịch (nút `aria-hidden`).
4. **Chữ gõ trong popup G1:** rời một ô sang chỗ khác **trong** popup thì áp dụng (popup vẫn mở); popup đóng (Esc, bấm ngoài, Tab qua mép) thì chữ chưa áp dụng bị bỏ, giữ những gì đã áp dụng (spec: "giữ những gì đã áp dụng"). Esc khi có ngày đầu vừa bấm thì bỏ ngày đó trước, popup vẫn mở (quy tắc của DateRangePicker); Esc tiếp theo đóng. G1 không có vạch nhấn (`nextEnd` luôn `null`: G1 không vẽ).
5. **Sửa lỗi locale (L1, L1b, L2):** chữ trên màn hình được **dịch** sang locale mới và **giữ lời phán** (chữ không đọc được giữ nguyên với lời báo; ngày đọc được viết lại theo locale mới với lỗi nó có; ô trống của khoảng dở vẫn "Enter both dates"), thay vì bỏ draft. Không gì được gửi đi khi chưa đi qua `settle()`, và người dùng không mất chữ. Một test có sẵn ghim đúng hành vi L1 (`'pairs the date that waited, in order, once a new locale has written the text beside it away'`) được viết lại; đó là test duy nhất của DateRangePicker đổi.
6. `FilterPopover` giữ quy tắc của giai đoạn 6: Enter có Ctrl/Alt/Meta không phải OK (dùng chung với khoảng số); Ctrl+Enter trong TimePicker vẫn chốt chữ của nó.

**Đọc mockup (đã kiểm):**
- G1 vẽ tuần bắt đầu **Thứ Hai** ("Thứ 2" … "CN") ở popup khoảng (A) và popup DateTimePicker (B). Bốn story giao diện truyền `weekStartsOn={1}` cho grid.
- G1 A vẽ cột khoảng có sẵn 112px, dòng 28px, hai tháng cách 18px, popup cách phần tử 10px: §4.3 cho R1 thắng (128px, 29px, 20px, 12px). Cột giờ của B 68px dòng 29px: D1/T1 thắng (84px tối thiểu, 30px). Icon đồng hồ của mockup (`r=9`) là `ClockIcon` của lib (`r=10`).
- G1 A vẽ popup mở mà ô "Từ" không có vòng focus; spec cho popup mở với focus ở "Từ", nên ảnh `GridDateTimeFilters` có vòng focus của khung Từ/Đến. Đây là chỗ khác duy nhất đã biết, ghi vào ledger để so ảnh.
- Chữ `datetime` của G1 ("14/11/2026 08:31") là dạng của ứng dụng: `vi-VN` của `Intl` viết giờ trước ("08:31 14/11/2026"), nên story dùng hàm `format` của cột (nội dung, không phải luật của lib).
- Dữ liệu mẫu: bảng chấm công Lumen, cột Nhân viên 180, Ngày 150 (`date`), Giờ vào 110, Giờ ra 110 (`time`), Cập nhật lúc 180 (`datetime`), Trạng thái 120 (lookup "Đúng giờ", "Đi muộn"), cột thao tác 72; năm dòng: Nguyễn Minh Anh 14/11 08:30 17:35 (cập nhật 08:31 14/11), Trần Quốc Bảo 14/11 08:47 18:02 (08:48 14/11, Đi muộn), Lê Thu Hà 13/11 08:15 17:30 (17:31 13/11), Phạm Gia Huy 13/11 09:05 18:15 (18:16 13/11, Đi muộn), Võ Ngọc Lan 12/11 08:22 17:41 (17:42 12/11); mọi giờ ở `Asia/Ho_Chi_Minh`.

**Deferred minors của Plan C** (`.superpowers/phase-7/p7c/progress.md`, các dòng "deferred"):
- Lấy: T4 "popup block could be a local hook before Plan D" → Task 1 (`useRangePopup`). T1 "flag effect reads `focusSelector`/`onShown` from the closure" → Task 5 (comment; G1 truyền một `focusSelector` hằng). T3 "no two-month tests for the value-follow effect and the tab stop on the start in the right month" → Task 5, qua G1 (hai test dưới), không trong file của Calendar (giữ từng byte làm chốt chặn). T8 "old sizes derived from the limits" → Chuẩn bị và Task 9 (đo trước và sau). T8 "`toBeObject()` trivially true" → test kiểu của Plan D so đúng hợp kiểu bằng `toEqualTypeOf`.
- Để lại: T3 `.flg-calendar[data-months='2'] { width: auto }` trong cha block (cột lịch của G1 rộng bằng hai tháng, 524 > 236, nên không gì giãn trong grid; sửa là đổi CSS Calendar ngoài grid, có thể dời ảnh của Plan C). T3 tháng trượt sang trái được viết lại khi bấm Next (dưới ngưỡng đã đếm; cache qua cửa sổ là việc của Calendar). T3 dạng `single` hai tháng (gói không dùng). T4 `limits` không gồm đầu kia (`settle()` đọc lại cả hai ô ở mọi đường gửi, nên lời cũ không gửi được gì; G1 không có luật). T4 test "one message at a time" và biểu thức `?? … ||` (chất lượng test/viết, không hành vi). T5 vạch `data-next` dời chữ 1px ở forced colors, chip chọn mà khoá giữ `Highlight` (G1 không vạch, không khoá khoảng có sẵn; sửa là ghi lại ảnh forced colors của DateRangePicker). T6, T7 (MonthPicker, story của DateRangePicker; grid không đụng). FM4 thứ tự docgen của Calendar (vẫn đúng hôm nay).

## Global Constraints

- Nhánh `feat/phase-7-plan-d` ở worktree `D:/Repositories/h2d-phase-7-spec`, tạo từ `origin/main` `078c5e7`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-7/p7d/`.
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`. Không thư viện ngày giờ, không dev dependency mới, không cài gì.
- Giá trị là chuỗi, không `Date` do lib tạo. Cột `time`: `'HH:mm'` hay `'HH:mm:ss'`, giờ 00–23 hai chữ số (`isIsoTime`); `'8:30'` không phải giờ. Lọc `between` của ngày: `[from, to]` ngày ISO, đầu trống `null`.
- `DataGridDataType = 'string' | 'number' | 'date' | 'datetime' | 'time' | 'boolean'`; `filterRow?: boolean | { datePresets?: false | readonly DateRangePreset[] }`; `weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6` (mặc định 0).
- Nhãn mới, chữ mặc định: `controls.chooseTime` "Choose time", `invalidTime` "Invalid time", `unavailableTime` "This time is not available", `chooseDateTime` "Choose date and time", `time` "Time", `chooseDates` "Choose dates", `presets` "Presets"; `filterRangeName(caption, from, to)`: `Filter ${caption}, ${from} to ${to}`, `Filter ${caption}, from ${from}`, `Filter ${caption}, until ${to}` (cả hai `null`: `Filter ${caption}`).
- Cảnh báo dev mới, đúng chữ: `'<DataGrid> a time column has a value that is not a time written HH:mm or HH:mm:ss; it is shown blank.'`, `'<DataGrid> filterRow.datePresets is false or an array of presets; the default presets are used.'`, `'<DataGrid> weekStartsOn is a whole number from 0 to 6; 0 is used.'`. Lời cũ không đổi một chữ.
- Thay đổi hành vi duy nhất: cột `datetime` sửa được mặc định khi bật `editing`; `allowEditing: false` giữ như cũ; `editor` của ứng dụng vẫn thắng. Changeset và `DataGrid.mdx` nói rõ.
- Ngoài phạm vi: lọc khoảng ở header, `sum`/`avg` cho `time`, khoảng giờ qua nửa đêm, RTL (chủ dự án: không hỗ trợ).
- Theme mặc định đúng G1 (`.superpowers/mockups/pages/phase-7-grid.src.html` phương án `g1`, `.superpowers/mockups/shots/g1.png`), với chỗ G1 nhường R1, D1, T1 ở trên. Không token mới, không dòng §4.9 mới; §4.4 không gọi tên vị trí nào của G1, nên `scripts/contrast-exceptions.ts` không đổi.
- Không export mới ở gói gốc (DataGrid tham chiếu `DateRangePreset`, đã export từ Plan C). Không component công khai mới.
- File giống `078c5e7` từng byte: test, story, `.test-d.ts` của DatePicker, TimePicker, DateTimePicker, MonthPicker, Calendar; `DateRangePicker.stories.tsx`, `DateRangePicker.test-d.ts`. `DateRangePicker.test.tsx` chỉ có test mới cộng một test viết lại (Task 1).
- Test DataGrid có sẵn chỉ đổi ở chỗ plan nêu tên: ba test của quy tắc "datetime cần `editor`" (Task 4), các test lọc `between` của cột ngày trong `DataGrid.filter-ranges.test.tsx` chuyển sang G1 (Task 5), hai test kiểu (`columns.test-d.ts` hợp kiểu, `DataGrid.test-d.ts` `filterRow` và danh sách khoá `controls`).
- Không ảnh chuẩn cũ nào được đổi (cả các story DataGrid). Không chạy vitest với `-u`, không ghi ảnh chuẩn ở máy.
- Chữ trong repo bằng tiếng Anh; ledger tiếng Việt.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi cùng lệnh với `--project unit-react18` (chỉ nhận `*.test.tsx`); script: `--project scripts`.
- Story: một thư mục, một project, một trình duyệt mỗi lần: `pnpm vitest run --project storybook-light --browser=chromium <thư mục>`, rồi `firefox`, `webkit`, rồi ba lần với `storybook-dark` ("sáu lần chạy story"). Không chạy cả bộ.
- Lệnh có trình duyệt chạy với `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw`; không cài trình duyệt.
- Không `pnpm test:fixtures`; không dùng hay kill cổng 5173, 4173, 5174, 4174 (Task 8 có cách chạy).
- Được chạy: `typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:package`, `check:contrast`, `check:docs-tables`, `check:dist-css`, `check:use-client`, `check:rsc`, `size`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR. Không bao giờ chạy `changeset version` hay `changeset publish`.

## Review Focus

1. **Giờ từ backend viết `'08:30:00'` cạnh `'08:30'`, và `'8:30'`**: hai cái đầu là một giờ ở lọc `=` (theo cả hai phía), danh sách lọc header (một mục), nhóm (một nhóm), sắp (bằng nhau, giữ thứ tự gốc), `rowDiff` (không phải thay đổi); `'8:30'` là ô trống với đúng một cảnh báo, không bị đọc thành 08:30 (Task 2, RF1).
2. **Sửa `datetime` qua lần đổi giờ mùa hè của múi cột**: cột `format: { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/New_York' }`, grid `timeZone="UTC"`, `locale="en-US"`, gõ `"03/08/2026 02:30"` ghi `'2026-03-08T07:30:00.000Z'`, ô hiện `"3/8/26, 3:30 AM"`; chữ trình sửa và chữ ô cùng một múi (Task 4, RF2).
3. **Giá trị `datetime` có giây và độ lệch `+07:00` trong chế độ `batch`**: mở trình sửa rồi rời mà không đổi chữ thì không có dấu "changed", `onSaving` không có thay đổi; đổi giờ thì ghi `toISOString` với giây 0 (Task 4, RF3).
4. **Khoảng có sẵn "Today" của cột `datetime` lúc gần nửa đêm ở múi cột**: đồng hồ `2026-11-14T17:30:00Z`, cột ở `Asia/Ho_Chi_Minh` (00:30 ngày 15/11), grid `UTC`: "Today" là `['2026-11-15', '2026-11-15']`, giữ dòng `2026-11-14T17:15:00Z` (00:15 ngày 15/11), bỏ dòng `2026-11-14T16:30:00Z` (23:30 ngày 14/11) (Task 5, RF4).
5. **`filter` controlled mà cha không nhận khoảng G1** (server mode, cha giữ bộ lọc riêng): gõ hay chọn khoảng thì ô chỉ đọc và hai ô Từ/Đến về điều kiện của cha một task sau, không còn chữ cũ, popup không giữ ngày đầu đang chờ (Task 5, RF5).

---

### Chuẩn bị (trước Task 1)

- [ ] Tạo ledger `D:/Repositories/glassmorphism-ui/.superpowers/phase-7/p7d/progress.md`. Ghi kích thước gốc (deferred minor T8 của Plan C: số cũ trước đây suy từ giới hạn): `pnpm build && pnpm exec size-limit --json` ở `078c5e7`, lưu thành `p7d/size-before.json`. Task 9 so với file này.

### Task 1: DateRangePicker giữ màn hình khi đổi locale; phần popup thành hook dùng chung

**Files:**
- Modify: `src/internal/use-typed-entry.ts`, `src/internal/use-typed-entry.test.tsx`, `src/internal/use-picker-field.test.tsx`, `src/components/date-range-picker/DateRangePicker.tsx`, `src/components/date-range-picker/DateRangePicker.test.tsx`, `src/components/date-range-picker/range-parts.tsx`

**Interfaces:**
- Consumes: `useTypedEntry`, `parseDate`, `formatDate`, `useMediaQuery`, `resolvePresets`, `sameRange`, `rangeAllowed`, `PresetList`, `PresetChips`, kiểu `PendingStart`, `CalendarRange`, `DateRangePreset`, `RangeRules`.
- Produces (`use-typed-entry.ts`): option `retext?: { key: string; text: (text: string, previousKey: string) => string } | undefined`. Khi `retext.key` đổi mà `syncKey` không đổi: chữ thành `retext.text(chữ hiện tại, key cũ)`, lỗi giữ nguyên; chữ đã có lời báo thì `lastFaulty` theo chữ mới (rời ô không đọc lại lời đó). `syncKey` đổi thì thắng (chữ của giá trị, lỗi bị bỏ như nay). Người gọi không truyền: không đổi gì.
- Produces (`range-parts.tsx`, không `'use client'`):

```ts
export interface RangeFrameProps { /* …as today */ className?: string } // added to the frame after 'flg-input'
export interface RangePopupOptions {
  open: boolean;
  contentRef: RefObject<HTMLDivElement | null>;
  today: string | null;                              // the dialog's today; presets wait for it
  presets: readonly DateRangePreset[] | undefined;   // read once per opening, from the render that opened
  weekStartsOn: number;
  value: CalendarRange | null;                       // a preset equal to it is selected
  rules: RangeRules;                                 // a preset they refuse is locked
  pending: PendingStart | null;
  onDropPending: () => void;                         // Esc anywhere in the popup while a pressed start waits
  homeSelector: string;                              // where the focus goes when a layout change removed its part
}
export interface RangePopup {
  layout: 'wide' | 'medium' | 'phone';
  months: 1 | 2;
  items: readonly PresetItem[];
  active: number | null;
  setActive: (index: number | null) => void;
  popupProps: (onBlur?: (event: FocusEvent<HTMLDivElement>) => void) => {
    'data-layout': 'wide' | 'medium' | 'phone';
    onFocus: () => void;
    onBlur: (event: FocusEvent<HTMLDivElement>) => void;
    onKeyDown: (event: KeyboardEvent<HTMLDivElement>) => void;
  };
}
export function useRangePopup(options: RangePopupOptions): RangePopup;
export function RangePopupBody(props: {
  popup: RangePopup; presetsId: string; presetsLabel: string;
  chipsRef: RefObject<HTMLDivElement | null>; onChoosePreset: (index: number) => void; children: ReactNode;
}): ReactElement; // [PresetList (wide) | PresetChips (else)] [vertical divider (wide, with presets)] {children}
```

**Quyết định:**
- **Sửa lỗi locale** (Claude chốt 5): `syncKey` của hai entry thành `` `${ends[i] ?? ''}` `` (bỏ `locale`), và `retext: { key: locale, text: (text, was) => { const day = text.trim() === '' ? null : parseDate(text, was); return day === null ? text : formatDate(day, locale); } }`. Khi locale đổi, không gì được chốt, `onValueChange` không được gọi, draft giữ nguyên (ngày là ISO); `emptyFault` không còn bị hỏi trong lúc chữ của ô kia còn ở locale cũ, vì locale không còn làm chữ đồng bộ. Bất biến viết trên `settle()` giữ nguyên chữ; thêm một câu: "A new locale writes the texts on screen again in its words and keeps every verdict (`retext`), so nothing that `settle` has not read is submitted."
- **Tách popup:** `useRangePopup` là đúng code DRP đang có (dòng 633–697 và 733–741 của `DateRangePicker.tsx` ở `078c5e7`: hai `useMediaQuery`, `resolved` và effect đọc khoảng có sẵn, `items`, `active`, effect dọn khi đóng cho `active`/`resolved`, cờ `focusInPopup` và effect giữ focus khi bố cục đổi, Esc bỏ ngày đầu vừa bấm). DRP giữ phần dọn `pending`/`opening` của nó và truyền `homeSelector: 'button[data-date][tabindex="0"]'`, `onDropPending: () => setPending(null)`. Hook không gọi `useId`; `presetsId` vẫn là `useId` của DRP ở chỗ cũ. Hook được gọi đúng chỗ đoạn code cũ (sau `usePickerDialog`), nên thứ tự id không đổi; test ghim nó trước khi tách.
- Không có thay đổi nào khác của DateRangePicker: DOM, lớp CSS, chữ, phím giữ nguyên.

- [ ] **Step 1: Viết test**

`use-picker-field.test.tsx`, trong `describe` của các test thứ tự id (`hydrated`, `withH`, `errorIn`, `leaveWith` có sẵn); `matchMedia` cài theo bề rộng 1280 như `stubWidth` của `DateRangePicker.test.tsx`:

```tsx
it('keeps the order of the ids of a DateRangePicker (error, popup, start, end, control name, presets)', async () => {
  const host = await hydrated(
    <DateRangePicker aria-label="Leave" locale="vi-VN" today="2026-11-14" presets={dateRangePresets()} />,
  );
  const start = host.querySelector<HTMLInputElement>('input[data-end="start"]')!;
  leaveWith(start, 'x');
  const error = errorIn(host).id;
  const button = within(host).getByRole('button', { name: 'Choose dates' });
  expect(button.getAttribute('aria-controls')).toBe(withH(error, 1));
  expect(start.getAttribute('aria-labelledby')).toBe(`${withH(error, 4)} ${withH(error, 2)}`);
  expect(host.querySelector('input[data-end="end"]')!.getAttribute('aria-labelledby'))
    .toBe(`${withH(error, 4)} ${withH(error, 3)}`);
  act(() => button.click());
  expect(host.querySelector('.flg-date-range-presets')!.id).toBe(withH(error, 5));
});
```

`use-typed-entry.test.tsx` (harness có sẵn của file, thêm prop `retext`):
- `rewrites the text through retext when its key changes, and keeps the fault and its message`: chữ `'x'` rời → lỗi `'invalid'`; đổi `retext.key` `'a'` → `'b'` với `text: (t, was) => \`${was}:${t}\`` → ô `'a:x'`, `aria-invalid="true"`, `validationMessage` vẫn lời invalid; rời ô lần nữa → `announce` không được gọi thêm.
- `lets syncKey win when it changes with the retext key`: đổi cả hai trong một render → chữ là `textOf(value)`, không lỗi.

`DateRangePicker.test.tsx` (khung có sẵn; `form` của `describe('Enter after a date waited beside text that stays')`):
- **Viết lại** `'pairs the date that waited, in order, once a new locale has written the text beside it away'` thành `'keeps the text that does not read and its message when a new locale comes, and writes the date beside it in the new locale'` (L1):

```tsx
type(start(), '31/11/2026'); leave(start());
type(end(), '21/11/2026'); leave(end());
rerender(picker({ onValueChange, locale: 'en-US' }));
expect(start()).toHaveValue('31/11/2026');
expect(start().validationMessage).toBe('Invalid date');
expect(end()).toHaveValue('11/21/2026');
expect(document.querySelector('form')!.checkValidity()).toBe(false);
act(() => end().focus());
expect(fireEvent.keyDown(end(), { key: 'Enter' })).toBe(false);
type(start(), '11/25/2026');
act(() => start().focus());
expect(fireEvent.keyDown(start(), { key: 'Enter' })).toBe(true);
expect(submitted.pop()).toEqual(['2026-11-21', '2026-11-25']);
expect(onValueChange.mock.calls).toEqual([[['2026-11-21', '2026-11-25']]]);
```

- L1b `keeps a range the rules refused refused when the locale changes`: `maxDays={7}`, `defaultValue={['2026-11-17', '2026-11-21']}`; ô đầu `'10/11/2026'`, ô cuối `'30/11/2026'`, rời ô cuối → lời `'This date is not available'`; rerender `locale="en-GB"` → hai ô `'10/11/2026'`, `'30/11/2026'`, ô cuối `validationMessage` `'This date is not available'`, form không hợp lệ, `hidden('from').value` `'2026-11-17'`, `hidden('to').value` `'2026-11-21'`, `onValueChange` không được gọi.
- L2 `keeps an incomplete range said so when the locale changes`: `defaultValue={['2026-11-25', '2026-11-30']}`; xoá ô cuối, rời → `'Enter both dates'`; rerender `locale="en-US"` → ô đầu `'11/25/2026'`, ô cuối `''` với `validationMessage` `'Enter both dates'`, `message()` `'Enter both dates'`, form không hợp lệ.
- `follows a value and a locale that change in one render`: controlled `value={['2026-11-25', '2026-11-30']}` với ô đầu đang gõ dở `'31/11/2026'` có lỗi; rerender `value={['2026-12-01', '2026-12-05']}` và `locale="en-US"` → `'12/01/2026'`, `'12/05/2026'`, không lời.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/use-picker-field.test.tsx src/internal/use-typed-entry.test.tsx src/components/date-range-picker`. Expected: test thứ tự id PASS (code chưa đổi; nếu fail thì thứ tự viết ở trên sai chứ không phải code: ghim đúng thứ tự `078c5e7` render và ghi vào ledger); test `retext` đầu tiên FAIL; ba test DRP FAIL (L1 viết lại: ô đầu `'25/11/2026'` thay vì `'31/11/2026'`; L1b, L2: lời bị mất); `'follows a value and a locale that change in one render'` và `'lets syncKey win…'` có thể đã qua ở gốc: chúng là chốt chặn cho sau khi sửa.

- [ ] **Step 3: Sửa** `use-typed-entry.ts` (option `retext`, trong layout effect riêng sau effect của `syncKey`, nhớ key đã thấy bằng ref như `syncedKey`) và `DateRangePicker.tsx` (Quyết định "Sửa lỗi locale", câu thêm vào comment bất biến).

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2, rồi `--project unit-react18` với ba đường dẫn đó. Expected: PASS. Run: `git diff --numstat 078c5e7 -- src/components/date-range-picker/DateRangePicker.test.tsx`: số dòng xoá chỉ thuộc test được viết lại (đếm và ghi ledger).

- [ ] **Step 5: Commit**

```bash
git add src/internal/use-typed-entry.ts src/internal/use-typed-entry.test.tsx src/internal/use-picker-field.test.tsx src/components/date-range-picker/DateRangePicker.tsx src/components/date-range-picker/DateRangePicker.test.tsx
git commit -m "fix(date-range-picker): keep what the inputs say, and why, when the locale changes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: Tách `useRangePopup`, `RangePopupBody`; `RangeFrame` nhận `className`.** DRP gọi chúng theo Quyết định "Tách popup"; JSX của popup thành `<div {...dialog.popup} aria-label className {...popup.popupProps(popupBlur)}>{open ? <RangePopupBody …><CalendarView …/></RangePopupBody> : null}</div>`, với `popupBlur` của DRP chỉ còn phần `partBlur`.

- [ ] **Step 7: Chốt chặn**

Run:
1. `git diff --exit-code HEAD -- src/components/date-range-picker/DateRangePicker.test.tsx src/components/date-range-picker/DateRangePicker.stories.tsx src/internal/use-picker-field.test.tsx` (HEAD là commit của Step 5)
2. Unit (hai project): `src/internal src/components/date-range-picker src/components/calendar`.
3. Sáu lần chạy story của `src/components/date-range-picker`.
4. `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client`

Expected: không diff, mọi test PASS (cả `Layouts` và `PresetKeys` của story). Test cũ fail thì sửa hook, không sửa test.

- [ ] **Step 8: Commit**

```bash
git add src/components/date-range-picker/range-parts.tsx src/components/date-range-picker/DateRangePicker.tsx
git commit -m "refactor(date-range-picker): share its popup's layout, presets and keys as useRangePopup

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Cột `time` qua engine

**Files:**
- Create: `src/components/data-grid/engine/time-column.test.ts`
- Modify: `src/components/data-grid/types.ts`, `src/components/data-grid/engine/values.ts`, `columns.ts`, `operators.ts`, `filter.ts`, `listing.ts`, `summary.ts`, `validate.ts`, `edit.ts`, `editor-values.ts`, `src/components/data-grid/columns.test-d.ts`

**Interfaces:**
- Consumes: `isIsoTime`, `timeToSeconds`, `canonicalTime`, `hourCycleOf`, `formatTime`, `parseTime`, kiểu `HourCycle` (`src/internal/time.ts`).
- Produces:
  - `types.ts`: `DataGridDataType` có `'time'`; comment của quy tắc `range`: "…, a day (`'YYYY-MM-DD'`) or a time (`'HH:mm'`, `'HH:mm:ss'`)".
  - `values.ts`: `FormatOptions.hourCycle?: HourCycle` (cột resolve điền một lần; thiếu thì `hourCycleOf(locale)`). `read` của `time`: `isIsoTime(value)` → `timeToSeconds(value)`, khác thì `null` cùng `REFUSED.time` (§Global). `toComparable` → số giây. `toFilterKey` → `canonicalTime(value)`. `formatValue`: không có `options` → `formatTime(value, locale, { hourCycle, precision: value.length === 8 ? 'second' : 'minute' })`; có `options` → `dateTimeFormat(locale, { ...options, timeZone: 'UTC' })` trên ngày cố định của `time.ts` (`timeZone` của cột bị bỏ qua). `rawText` → chuỗi như được viết.
  - `columns.ts`: `'time'` trong `DATA_TYPES`; `SAMPLES.time = '00:00'`; `align` mặc định `'end'`; `keyText(key)` của `isIsoTime(key)` là `formatValue(key, 'time', …)` với `options` của cột.
  - `operators.ts`: `time` → `ORDERED`. `filter.ts`: `isUsable` (`between`: `hasEnd(value, isIsoTime)`, còn lại `isIsoTime`), `rangeEnds` (đầu `isIsoTime`), `rowTest` (so số giây của khoá và của giá trị, `between` gồm hai đầu, ô trống chỉ qua `<>`).
  - `listing.ts`: `keySortKey` của cột `time` với khoá `isIsoTime` → `timeToSeconds(key)` (khoá không dòng nào có xếp giữa các giờ, không sau chúng).
  - `summary.ts`: `comparableOf` nhận `time`; `remoteSummaryText` đọc `time` qua `valueText` như ngày. `sum`/`avg`: như cột ngày (không đọc chuỗi).
  - `validate.ts`: `outsideRange` của `time`: giá trị và đầu `isIsoTime`, so theo giây; đầu khác kiểu không so.
  - `edit.ts`: `sameValue` của `time` theo giây.
  - `editor-values.ts`: `EditorKind` thêm `'time'`; `editorKind` → `'time'`; `toEditorValue` → chuỗi như được viết hay `null`; `fromEditorValue` → chuỗi hay `null`; `blankEditorValue` → `null`; mới `editorPrecision<TRow>(column: ResolvedColumn<TRow>, row: TRow): 'minute' | 'second'` (`'second'` khi giá trị **đã lưu** của dòng là giờ viết có giây; không theo draft, để độ chính xác không đổi giữa lúc sửa).

- [ ] **Step 1: Viết test**

`time-column.test.ts`, khung `resolveColumns([{ field: 'in', caption: 'In', dataType: 'time' }], { locale, timeZone: 'UTC', … })`, dữ liệu `ROWS = [{ id: 1, in: '17:35' }, { id: 2, in: '08:30:00' }, { id: 3, in: '08:15' }, { id: 4, in: null }, { id: 5, in: '08:30' }]`; so chữ sau khi đổi U+00A0, U+202F thành khoảng trắng (helper `spaced` như `TimePicker.test.tsx`). Mọi lời cảnh báo có `WARN_PREFIX`.
- `reads HH:mm and HH:mm:ss as seconds, and warns once for anything else`: `toComparable('08:30', 'time')` `30600`, bằng của `'08:30:00'`; `'8:30'`, `'24:00'`, `new Date()`, `510` → `null`, đúng một lời `REFUSED.time` cho cả bốn.
- RF1 `treats 08:30 and 08:30:00 as one time everywhere`: lọc `=` `'08:30'` giữ dòng 2, 5; `=` `'08:30:00'` giữ dòng 2, 5; `distinctValues` cho một mục khoá `'08:30'`; nhóm theo `in` có ba nhóm giờ cộng ô trống, nhóm `'08:30'` hai dòng, chữ của dòng 2; sắp tăng `[3, 2, 5, 1, 4]`; `rowDiff({ in: '08:30:00' }, { in: '08:30' }, cols)` là `{}`; dòng `{ in: '8:30' }` có chữ `''`, khoá `null`.
- `writes a time by the locale and hour cycle, with seconds when written with them`: `vi-VN` `'14:30'`, `'08:30:15'`, `'08:30:00'`; `en-US` `'2:30 PM'`; `options: { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: 'America/New_York' }` ở `en-US` → `'08:30'` cho `'08:30'` (múi bị bỏ qua); cột `align` `'end'`; `searchRows` với `'2:30'` ở `en-US` tìm thấy dòng `'14:30'` (tìm trên chữ đã viết).
- `reads back in every locale what a time cell writes`: `BROAD` = `Intl.DateTimeFormat.supportedLocalesOf` của danh sách 40 locale của Plan C Task 2 (`.length > 30`); mỗi locale, mỗi `t` của `['00:00', '08:30', '12:00', '12:30', '23:59', '08:30:15']`: `parseTime(column.keyText(t), locale, { precision: t.length === 8 ? 'second' : 'minute' })` bằng `t`.
- `filters by every ordered operator and between, ends included, and lets a blank pass only <>`: `>` `'08:15'` → `[1, 2, 5]`; `<=` `'08:30'` → `[2, 3, 5]`; `between` `['08:15', '08:30']` → `[2, 3, 5]`; `['08:30', null]` → `[1, 2, 5]`; `<>` `'08:30'` → `[1, 3, 4]`; `rangeText` `'08:15 – 08:30'`, `'≥ 08:30'` ở `vi-VN`.
- `totals min and max as the cells write them, and a server's as a cell would`: `min` chữ `'08:15'`, `max` `'17:35'`; `remoteSummaryText` của `'07:45'` → `'07:45'`; `sum` là `0` như cột ngày.
- `checks a range rule by the second and says its ends as the cells write them`: `{ type: 'range', min: '08:00', max: '17:00' }`, `en-US`, giá trị `'07:45'` → `'In must be between 8:00 AM and 5:00 PM'`; `'08:00:00'` qua; đầu `min: 8` (số) không được so.
- `exports a time as its text, or raw as it was written`: `'formatted'` `'2:30 PM'`, `'raw'` của `'14:30:00'` là `'14:30:00'`.
- `edits a time with a TimePicker kind, as written, at the precision the saved value has`: `editorKind` `'time'`; `toEditorValue` `'08:30:00'`; `fromEditorValue('09:00', …)` `'09:00'`, `null` → `null`; `blankEditorValue` `null`; `editorPrecision` `'second'` cho `'08:30:15'`, `'minute'` cho `'08:30'` và cho ô trống.
- `lists a time a header condition names but no row holds among the others by its time`: `values: ['07:00']` → `'07:00'` đứng trước `'08:15'`.
- `formats each cell once, and reads the hour cycle once a column`: spy `Intl.DateTimeFormat.prototype.resolvedOptions`, getter `format`; 1000 dòng giờ, đọc chữ mọi dòng qua `createTextCache` → `resolvedOptions` ≤ 1 lần; sắp lại hai chiều → `format` 0 lần thêm.

`columns.test-d.ts`: test `'dataType accepts the five types…'` thành `'…six types…'` với hợp kiểu có `'time'`.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/data-grid/engine src/components/data-grid/columns.test-d.ts`. Expected: FAIL ở `time-column.test.ts` và test kiểu; test engine có sẵn PASS.

- [ ] **Step 3: Sửa engine** theo Interfaces.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; `pnpm vitest run --project unit --maxWorkers=3 src/components/data-grid` và `--project unit-react18` với `src/components/data-grid`; `pnpm typecheck && pnpm lint`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/data-grid/types.ts src/components/data-grid/engine src/components/data-grid/columns.test-d.ts
git commit -m "feat(data-grid): a time column, read, compared, filtered, grouped and totalled by the second

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: `time` ở hàng lọc, trong popover From/To và trong trình sửa

**Files:**
- Create: `src/components/data-grid/DataGrid.time.test.tsx`
- Modify: `src/components/data-grid/parts/FilterCell.tsx`, `parts/BetweenFilter.tsx`, `parts/BetweenEditor.tsx`, `parts/editors/CellEditor.tsx`, `hooks/use-editing.ts`, `labels.ts`, `types.ts`, `DataGrid.controls-words.test.tsx`, `DataGrid.test-d.ts`

**Interfaces:**
- Consumes: Task 2 (`editorKind` `'time'`, `editorPrecision`, `rangeEnds` của giờ), `TimePicker`, `TimePickerLabels`, `compareTime`, `isIsoTime`.
- Produces:
  - `types.ts`, `DataGridLabels['controls']`: `chooseTime`, `invalidTime`, `unavailableTime` (`string`).
  - `labels.ts`: ba chữ mặc định (§Global); `ControlLabels.time: TimePickerLabels` = `{ openList: chooseTime, list: chooseTime, invalidTime, unavailableTime }`.
  - `FilterCell.tsx`: hook nội bộ `usePickedCondition<TRow>(column: ResolvedColumn<TRow>, accepts: (value: unknown) => value is string)` → `{ key: number; ref: RefObject<HTMLInputElement | null>; value: string | null; onValueChange: (next: string | null) => void; onKeyDown: (event: KeyboardEvent<HTMLInputElement>) => void }`: chính phần của `DateFilter` hôm nay (`dropped`, `generation`, `MutationObserver` trên `aria-invalid`, `onClear`, `refocus`), cộng một điều kiện: Esc chỉ xoá khi ô gõ **không** `aria-expanded="true"` (danh sách giờ đang mở giữ Esc). `DateFilter` gọi nó với `isIsoDate`, `TimeFilter` (mới) với `isIsoTime`. `ControlOf`: `time` không phải `between` → `TimeFilter`.
  - `TimeFilter`: `TimePicker` `size="sm"`, `className="flg-data-grid-time"`, `locale`, `labels={controlLabels.time}`, `aria-label={labels.filterCell(caption)}`, `startContent={<OperatorButton column={column} />}`.
  - `BetweenFilter`: cột `time` cũng có lớp `flg-data-grid-filter-number` (chữ từ phải).
  - `BetweenEditor`: cột `time` vẽ `TimePicker` `sm` (`className="flg-data-grid-time"`, `labels={controlLabels.time}`) trong mỗi `Field`; OK đổi chỗ hai đầu khi `compareTime(from, to) > 0`. Cột số giữ nguyên (khoảng ngược áp dụng như gõ).
  - `CellEditor` (`DefaultEditor`): `case 'time'`: `TimePicker {...common} className="flg-data-grid-time" locale labels={controlLabels.time} precision={editorPrecision(column, row)} value readOnly={saving} onValueChange={set}`.
  - `use-editing.ts` `canType`: thêm `'time'`.

- [ ] **Step 1: Viết test**

`DataGrid.time.test.tsx`, dựng như `DataGrid.filter-ranges.test.tsx` (stub popover, `hasFocus`, `resetDevWarnings`, helper `type`, `press`, `leave`, `lastFilter`, `ids`, `aTaskLater`); khung `Shifts`: `rowKey="id"`, `locale="vi-VN"`, `filterRow`, cột `{ field: 'name', caption: 'Name' }`, `{ field: 'in', caption: 'In', dataType: 'time', width: 110 }`, dữ liệu `[{ id: 'S-1', in: '08:30' }, { id: 'S-2', in: '08:47' }, { id: 'S-3', in: '08:15:00' }, { id: 'S-4', in: '09:05' }]`.
- **Ô lọc:**
  - `is a TimePicker named after its column, the operator button first, the clock button out of the Tab order, written from the end`: combobox `'Filter In'` trong gốc `.flg-time-picker.flg-data-grid-time`; con đầu của khung là `.flg-data-grid-operator`; nút đồng hồ `tabindex="-1"`.
  - `applies a time typed on Enter or when left, and one chosen in the list at once, with the operator chosen`: chọn `>`; gõ `'8'`, Enter → `{ in: { operator: '>', value: '08:00' } }`, ids `['S-1', 'S-2', 'S-3', 'S-4']`; gõ `'0845'` rời → `'08:45'`; mở danh sách, bấm `'09:00'` → `'09:00'`, ids `['S-4']`.
  - `takes the condition away once for text that is no time, and keeps the text and its fault`: điều kiện `'08:30'`; gõ `'25:70'` rời → `aria-invalid="true"`, ô `'25:70'`, `onFilterChange` một lần với điều kiện mất giá trị; gõ lại `'08:30'` rời → áp dụng lại.
  - `closes the list on Esc and keeps the text; the next Esc clears and applies; the one after is the grid's`.
  - `writes a held time in the grid's locale and hour cycle`: `locale="en-US"` → `'8:00 AM'`; rerender `vi-VN` → `'08:00'`.
- **`between`:**
  - `says the range in its cell`: `['08:00', '17:00']` → `'08:00 – 17:00'`; `['08:00', null]` → `'≥ 08:00'`; ô có lớp `flg-data-grid-filter-number`.
  - `edits the ends with two TimePickers named From and To, and swaps them on OK`: gõ From `'17:00'`, To `'08:00'`, OK → `['08:00', '17:00']`; ô `'08:00 – 17:00'`.
  - `refuses an end that is no time on OK, with the focus on it`: To `'abc'` → popover vẫn mở, focus ở To, `onFilterChange` không được gọi.
- **Trình sửa** (`editing={{ mode: 'row' }}`, rồi `'cell'`, `'batch'`):
  - `edits a time with a TimePicker written from the end, in row and cell modes`: combobox `'In'` trong dòng đang sửa, gốc có `flg-data-grid-time`; gõ `'0905'`, lưu → `onSaving` với `{ in: '09:05' }`.
  - `keeps the seconds of a value written with them, and writes HH:mm into a blank cell`: dòng `'08:30:15'` → ô `'08:30:15'`, gõ `'09:00:30'` → `'09:00:30'`; dòng `in: null` → gõ `'9'` → `'09:00'`.
  - RF1 `records no change for 08:15 typed over 08:15:00` (batch): gõ `'08:15'` vào dòng S-3 (`'08:15:00'`), rời → ô không có `data-changed`, `onSaving` không có thay đổi khi lưu.
  - `starts a cell edit with the key typed`: cell mode, ô In của S-1 có focus, phím `'9'` → combobox có chữ `'9'`.
  - `closes the list on Esc before the edit is cancelled`: cell mode, Alt+↓ mở danh sách; Esc → `aria-expanded="false"`, vẫn đang sửa; Esc → hết sửa.

`DataGrid.controls-words.test.tsx`: `TimePicker` không `labels` có `openList`, `list`, `invalidTime`, `unavailableTime` bằng `DEFAULT_LABELS.controls.chooseTime`, `chooseTime`, `invalidTime`, `unavailableTime`; grid với `labels={{ controls: { chooseTime: 'Chọn giờ', invalidTime: 'Giờ không hợp lệ' } }}` → nút đồng hồ của ô lọc tên `'Chọn giờ'`, lời của `'25:70'` là `'Giờ không hợp lệ'`.

`DataGrid.test-d.ts`: danh sách `keyof DataGridLabels['controls']` của test 0.5.0 thêm `'chooseTime' | 'invalidTime' | 'unavailableTime'` (đổi tên test: `'the names frozen since 0.5.0…'`).

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/data-grid/DataGrid.time.test.tsx src/components/data-grid/DataGrid.controls-words.test.tsx src/components/data-grid/DataGrid.test-d.ts`. Expected: FAIL (ô lọc của cột giờ là DatePicker, không có khoá `chooseTime`).

- [ ] **Step 3: Sửa** theo Interfaces. Comment của `.flg-data-grid-filter-number` trong CSS đổi ở Task 6.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; unit (hai project) `src/components/data-grid`; `pnpm typecheck && pnpm lint`. Expected: PASS; mọi test cũ của ô lọc ngày (`DataGrid.filter-ranges.test.tsx`, `a date cell`, `Esc in a date cell`, `a clear while a date cell holds…`) không sửa mà xanh.

- [ ] **Step 5: Commit**

```bash
git add src/components/data-grid/DataGrid.time.test.tsx src/components/data-grid/parts src/components/data-grid/hooks/use-editing.ts src/components/data-grid/labels.ts src/components/data-grid/types.ts src/components/data-grid/DataGrid.controls-words.test.tsx src/components/data-grid/DataGrid.test-d.ts
git commit -m "feat(data-grid): filter and edit a time column with TimePickers

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Cột `datetime` sửa được bằng DateTimePicker trong múi cột hiện; `weekStartsOn` của grid

**Files:**
- Create: `src/components/data-grid/DataGrid.datetime-edit.test.tsx`
- Modify: `src/components/data-grid/engine/columns.ts`, `engine/columns.test.ts`, `engine/edit.ts`, `engine/edit.test.ts`, `engine/editor-values.ts`, `engine/editor-values.test.ts`, `parts/editors/CellEditor.tsx`, `parts/FilterCell.tsx`, `hooks/use-editing.ts`, `labels.ts`, `types.ts`, `grid-context.ts`, `DataGrid.tsx`, `DataGrid.editing.test.tsx`, `DataGrid.controls-words.test.tsx`, `DataGrid.test-d.ts`

**Interfaces:**
- Consumes: `DateTimePicker`, `DateTimePickerLabels`, `toIsoInstant`, `parseInstant`, Task 2.
- Produces:
  - `ResolvedColumn.dayZone: string`: biến `dayZone` có sẵn của `resolveColumns` (`format.timeZone` đã kiểm của cột `datetime`, không thì `timeZone` của grid; cột khác: zone của grid).
  - `edit.ts` `canEdit`: bỏ dòng `column.dataType === 'datetime' && typeof given.editor !== 'function'`.
  - `editor-values.ts`: `EditorKind` thêm `'datetime'`; `editorKind` → `'datetime'`; `toEditorValue` → `toIsoInstant(toComparable(value, 'datetime'))` hay `null`; `blankEditorValue` → `null`; `fromEditorValue(column, editorValue, row)`: không phải chuỗi → `null`; giá trị cũ `instanceof Date` → `new Date(parseInstant(editorValue)!)`; `isNumber` → `parseInstant(editorValue)`; còn lại (chuỗi, trống) → `editorValue`.
  - `CellEditor`: `case 'datetime'`: `DateTimePicker {...common} locale labels={controlLabels.dateTime} timeZone={column.dayZone} weekStartsOn={weekStartsOn} value readOnly={saving} onValueChange={set}`; `DatePicker` của `case 'date'` nhận `weekStartsOn`.
  - `types.ts`: `DataGridProps.weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6` ("The day the weeks of the grid's calendars start on, 0 (Sunday) to 6; 0 when left out."); `controls.chooseDateTime`, `controls.time`.
  - `labels.ts`: hai chữ mặc định; `ControlLabels.dateTime: DateTimePickerLabels` = `{ openPicker: chooseDateTime, dialog: chooseDateTime, time, invalidDate, unavailableDate, previousMonth, nextMonth }`.
  - `grid-context.ts`/`DataGrid.tsx`: `weekStartsOn: 0 | 1 | 2 | 3 | 4 | 5 | 6` đã kiểm (không phải số nguyên 0–6 → lời của §Global, dùng 0). `DateFilter` truyền nó cho `DatePicker`.
  - `use-editing.ts` `canType`: thêm `'datetime'`.

- [ ] **Step 1: Viết test**

Đổi ba test có sẵn (thay đổi hành vi, chủ dự án duyệt ở spec §1):
- `edit.test.ts` `'is no for a datetime unless the column has an editor'` → `'is yes for a datetime, and no with allowEditing false'`: `canEdit(column('at'), ROW, editing())` `true`; `allowEditing: false` → `false`.
- `editor-values.test.ts` `'is none for a datetime, …'` → `'is a DateTimePicker for a datetime'`: `editorKind` `'datetime'`.
- `DataGrid.editing.test.tsx` `'lets a column with no editor type of its own, a datetime, show its text'` → `'shows a datetime column with allowEditing false as its text'`: cột có `allowEditing: false` → một `[data-editor]` như cũ.

`columns.test.ts`: `'gives each column the zone its day is read in'`: cột `datetime` có `format: { timeZone: 'Asia/Ho_Chi_Minh' }` → `dayZone` `'Asia/Ho_Chi_Minh'`; không có → zone của grid; `format.timeZone` lạ (đã bị bỏ với cảnh báo) → zone của grid; cột `date` → zone của grid.

`editor-values.test.ts`: `'writes a datetime back as the type it was'`: với giá trị trình sửa `'2026-11-14T07:30:00.000Z'`, giá trị cũ `new Date(0)` → một `Date` có `getTime()` `1794641400000`; cũ `0` → `1794641400000`; cũ `'2026-11-14T08:00:00+07:00'` → `'2026-11-14T07:30:00.000Z'`; cũ trống → `'2026-11-14T07:30:00.000Z'`; giá trị trình sửa `null` → `null`. `toEditorValue` của `'2026-11-14T14:30:00+07:00'` → `'2026-11-14T07:30:00.000Z'`, của `new Date(1794641400000)` cũng vậy.

`DataGrid.datetime-edit.test.tsx`, khung `Log`: `locale="vi-VN"`, `timeZone="UTC"`, `editing={{ mode: 'row' }}`, cột `{ field: 'at', caption: 'At', dataType: 'datetime', format: { dateStyle: 'short', timeStyle: 'short', timeZone: 'Asia/Ho_Chi_Minh' } }` (chỉ `timeZone` thì `Intl` viết ngày không giờ), dòng `{ id: 'L-1', at: '2026-11-14T07:30:00Z' }`:
- `edits a datetime with a DateTimePicker in the zone the column shows`: ô gõ `'At'` chữ `'14/11/2026 14:30'`; gõ `'14/11/2026 15:00'`, lưu → `onSaving` `{ at: '2026-11-14T08:00:00.000Z' }`.
- RF2 `edits across a change of daylight saving time in the column's zone`: `locale="en-US"`, `format: { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/New_York' }`, giá trị `'2026-03-08T06:30:00Z'`; gõ `'03/08/2026 02:30'`, lưu → `'2026-03-08T07:30:00.000Z'`; ô hiện `'3/8/26, 3:30 AM'` (khoảng trắng chuẩn hoá).
- RF3 `keeps a value with seconds and an offset when it is left unchanged, and writes it with zero seconds once changed` (`mode: 'batch'`): giá trị `'2026-11-14T08:30:15.250+07:00'`; vào trình sửa rồi rời → không `data-changed`; lưu → `onSaving` không có thay đổi; đổi thành `'14/11/2026 09:00'` → `'2026-11-14T02:00:00.000Z'`.
- `keeps the app's editor, and a datetime with allowEditing false as text`.
- `starts a cell edit with the key typed, and closes the popup on Esc before the edit is cancelled` (`mode: 'cell'`): phím `'1'` → ô gõ `'1'`; mở popup, Esc → popup đóng, vẫn sửa; Esc → hết sửa.
- `starts every calendar of the grid on weekStartsOn`: `weekStartsOn={1}` → tiêu đề thứ đầu tiên của lịch DateTimePicker, của DatePicker trình sửa ngày và của ô lọc ngày là `'Thứ Hai'` (chữ ẩn); `weekStartsOn={7}` → một lời `'<DataGrid> weekStartsOn is a whole number from 0 to 6; 0 is used.'`, thứ đầu `'Chủ Nhật'`.

`DataGrid.controls-words.test.tsx`: `DateTimePicker` không `labels` có `openPicker`, `dialog`, `time` bằng `chooseDateTime`, `chooseDateTime`, `time` của grid; chữ tiếng Việt của grid tới trình sửa (`'Chọn ngày giờ'`, tiêu đề cột `'Giờ'`).

`DataGrid.test-d.ts`: `DataGridProps<Order>['weekStartsOn']` là `0 | 1 | 2 | 3 | 4 | 5 | 6 | undefined`; danh sách khoá `controls` thêm `'chooseDateTime' | 'time'`.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/data-grid/engine src/components/data-grid/DataGrid.datetime-edit.test.tsx src/components/data-grid/DataGrid.editing.test.tsx src/components/data-grid/DataGrid.controls-words.test.tsx src/components/data-grid/DataGrid.test-d.ts`. Expected: FAIL ở test mới và ba test đã đổi.

- [ ] **Step 3: Sửa** theo Interfaces.

- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/components/data-grid`; `pnpm typecheck && pnpm lint`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/data-grid
git commit -m "feat(data-grid): edit a datetime column with a DateTimePicker in the zone it shows, and weekStartsOn

A datetime column now has an editor of its own when editing is on; allowEditing: false keeps it read-only.

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Lọc khoảng ngày G1 (`DateRangeFilter`), `filterRow.datePresets`, nhãn

**Files:**
- Create: `src/components/data-grid/parts/DateRangeFilter.tsx`, `src/components/data-grid/DataGrid.range-filter.test.tsx`
- Modify: `src/internal/date.ts`, `src/internal/date.test.ts`, `src/internal/use-picker-dialog.ts` (comment), `src/components/data-grid/engine/filter.ts`, `engine/filter.test.ts`, `parts/FilterCell.tsx`, `parts/BetweenEditor.tsx`, `labels.ts`, `types.ts`, `grid-context.ts`, `DataGrid.tsx`, `DataGrid.filter-ranges.test.tsx`, `DataGrid.controls-words.test.tsx`, `DataGrid.test-d.ts`

**Interfaces:**
- Consumes: Task 1 (`useRangePopup`, `RangePopupBody`, `RangeFrame` `className`, `retext`), Task 4 (`dayZone`, `weekStartsOn`), `usePickerDialog`, `usePopoverState`, `useTypedEntry`, `useAnnounce`, `CalendarView`, `dateRangePresets`, `sameRange`, `parseDate`, `formatDate`, `todayIso`, `todayIn`, `OperatorButton`, `CalendarIcon`, `useFilterView` (`filter`, `apply`, `onClear`, `popupHome`).
- Produces:
  - `date.ts`: `formatShortDate(iso: string, locale: string, withYear: boolean): string`, dạng nhớ theo locale (một `Map`, như `monthForm`), thuật toán dưới.
  - `engine/filter.ts`: `shortRangeText(from: string | null, to: string | null, locale: string, todayYear: number | null, range: (from: string, to: string) => string): string` (`''` khi không đầu nào; năm 2 chữ số ở cả hai đầu khi `todayYear === null` hay một đầu khác năm đó; một đầu trống: `range(a ?? '', b ?? '').trim()`, ra `'01/11 –'`, `'– 14/11'`); `rangeName(caption: string, from: string | null, to: string | null, locale: string, labels: Pick<DataGridLabels, 'filterRangeName' | 'filterCell'>): string` (mỗi đầu `formatDate(d, locale, { day: 'numeric', month: 'long', year: 'numeric' })`; không đầu nào → `labels.filterCell(caption)`).
  - `types.ts`: `filterRow?: boolean | { datePresets?: false | readonly DateRangePreset[] }` (doc: object cũng bật hàng lọc); `DataGridLabels.filterRangeName: (caption: string, from: string | null, to: string | null) => string`; `controls.chooseDates`, `controls.presets`.
  - `labels.ts`: chữ mặc định (§Global); `ControlLabels.dateRange: Pick<DateRangePickerLabels, 'openCalendar' | 'dialog' | 'presets' | 'invalidDate' | 'unavailableDate' | 'previousMonth' | 'nextMonth'>` = `{ openCalendar: chooseDates, dialog: chooseDates, presets, invalidDate, unavailableDate, previousMonth, nextMonth }`.
  - `DataGrid.tsx`: `filterRow` bật khi `true` hay object thường; `datePresets: readonly DateRangePreset[]` trong context: không có hay `undefined` → `DEFAULT_DATE_PRESETS` (`dateRangePresets()` một lần ở module), `false` → `[]`, mảng → nó, khác → lời của §Global và mặc định.
  - `FilterCell.tsx` `ControlOf`: `between` của `date`/`datetime` → `DateRangeFilter`; của `number`/`time` → `BetweenFilter`. `BetweenEditor`: bỏ nhánh `DatePicker` (chỉ còn số và giờ).
  - `DateRangeFilter<TRow>({ column }: { column: ResolvedColumn<TRow> }): ReactElement`, không `'use client'` (một phần của cây `DataGrid.tsx`, như mọi file của `parts/`; `check:use-client` không đổi).

**Thuật toán spec để ngỏ** (`formatShortDate`, Claude chốt 2):

```text
parts = formatToParts of formatDate's typed form (DEFAULT_DATE_OPTIONS, UTC, gregory, latn) of 2026-11-01,
        kept per locale; the numbers are written in
withYear: every part, the year written as its last two digits       ("01/11/26", "26-11-01", "01.11.26 г.")
without:  the year is the last of day, month, year → drop the literal before it, the year and every part
          after it ("01/11/2026" → "01/11", "01.11.2026 г." → "01.11");
          else drop the year and the literal right after it ("2026-11-01" → "11-01", "2026. 11. 01." → "11. 01.")
```

**DOM và hành vi** (spec §4.3, §6.3, Claude chốt 3, 4):
- **Ô:** `div.flg-date-picker.flg-data-grid-range-filter[data-size="sm"]` > `div.flg-input[data-size="sm"]` (`frameRef`) > `span.flg-input-adornment` (`OperatorButton`), `input.flg-data-grid-range-text` (`readOnly`, `role="combobox"`, `aria-label={rangeName(…)}`, `placeholder={labels.between}`, `value={shortRangeText(…)}`, `...dialog.button` cho `aria-haspopup`, `aria-expanded`, `aria-controls` và bấm), `button.flg-date-picker-button` (`tabIndex={-1}`, `aria-hidden="true"`, `aria-label={controlLabels.dateRange.openCalendar}`, `onMouseDown` huỷ mặc định, cùng ba handler bấm, `CalendarIcon`). Enter (cả với Ctrl, Alt, Meta; không khi đang gõ IME) và Alt+↓ trên ô mở popup.
- **Năm của hôm nay** cho chữ ngắn: `useState<number | null>(null)`, đặt trong layout effect `[column.dataType, column.dayZone]` từ `todayIso()` (`date`) hay `todayIn(column.dayZone)` (`datetime`). Server và lần hydrate: `null` (luôn có năm). Chữ ngắn và tên: `useMemo` theo hai đầu, locale, năm, nhãn.
- **Popup:** `usePopoverState` + `usePickerDialog({ frameRef, restoreFocusTo: () => popupHome('range', column.id, fieldRef.current!), canOpen: true, beforeOpen, today: { given: undefined, read: dataType === 'datetime' ? () => todayIn(column.dayZone) : todayIso, key: column.dayZone }, focusSelector: 'input[data-end="start"]' })`. `<div {...dialog.popup} aria-label={labels.filterCell(caption)} className="flg-surface flg-date-picker-popup flg-date-range-popup flg-data-grid-range-popup" {...popup.popupProps(blur)}>`; nội dung chỉ render khi mở: `RangePopupBody` (`presetsLabel` `controlLabels.dateRange.presets`) bọc `div.flg-data-grid-range-main` > `RangeFrame` (`className="flg-data-grid-range-ends"`, `size="sm"`, không nút, `nextEnd={null}`, hai ô tên `labels.from`, `labels.to`, placeholder `datePattern(locale)`), `p.flg-field-error` (lời của ô đầu, không thì ô cuối; hai ô `aria-describedby` nó), `CalendarView` (`mode="range"`, `value` = hai đầu khi đủ, không thì `null`; `pending`, `onPendingChange`, `onComplete={applyRange}`, `defaultMonth` = tháng của đầu Từ, `defaultFocus` = đầu Từ hay đầu Đến, `numberOfMonths={popup.months}`, `weekStartsOn`, `locale`, `today={dialog.today}`, `labels={controlLabels.dateRange}`); vùng live của `useAnnounce`.
- `useRangePopup({ …, presets: datePresets, weekStartsOn, value: hai đầu khi đủ không thì null, rules: { allowsUnavailableInRange: true }, pending, onDropPending, homeSelector: 'input[data-end="start"]' })`.
- **Hai ô** (`useTypedEntry<string>` mỗi ô): `value` = đầu đã áp dụng; `syncKey` `` `${end ?? ''}` ``; `retext` như Task 1; `read`: `parseDate` → `invalid`; `messages` từ `controlLabels.dateRange`; `writeHidden`, `onReset` rỗng; `controlled: true`; `limits: []`. Ô Từ hiện ngày đầu vừa bấm (`pending` không `restart`), ô Đến khi đó trống; focus vào một ô bỏ ngày đó (như DateRangePicker).
- **Một hàm áp dụng** `applyRange(ends: [string | null, string | null])` cho mọi đường (gõ, lịch, khoảng có sẵn): đủ hai đầu thì xếp thứ tự; bằng điều kiện đang có → không gọi `apply`; cả hai `null` → `withRowCondition(filter, id, 'between', undefined)`; còn lại `withRowCondition(filter, id, 'between', [a, b])`.
- **Đọc lúc áp dụng** `settleFilter(acted: 0 | 1, enter: boolean): boolean`: đọc **cả hai chữ đang hiện**; chữ không đọc được → `entries[j].refuse('invalid', enter)`, không áp dụng gì, trả `false`; còn lại `applyRange`, hai ô viết lại theo thứ tự, trả `true`. Enter trong một ô: `settleFilter(i, true)`; `true` → đóng (focus về ô chỉ đọc), `false` → `preventDefault`, popup mở. Blur của một ô sang phần tử trong popup (hay `null` khi document còn focus): `settleFilter(i, false)`. Blur ra ngoài popup: không áp dụng gì. Lịch (lần bấm thứ hai) và khoảng có sẵn: `applyRange` rồi đóng.
- **Phím ở popup:** Esc là của trình duyệt (đóng, focus về ô chỉ đọc), trừ khi có ngày đầu vừa bấm (hook bỏ nó). Tab qua phần tử cuối và Shift+Tab trước phần tử đầu (`getFocusables` của popup): `preventDefault`, đóng (như `FilterPopover`).
- **Điều kiện đổi từ ngoài** (`onClear`, cha controlled): hai ô theo `syncKey`. Toán tử rời `between` khi popup đang có focus: component bị gỡ; trước khi gỡ, nếu focus ở trong popup, focus tới `popupHome('range', column.id, field)` (nút toán tử mới của ô) sau commit.
- `use-picker-dialog.ts` (deferred minor T1 của Plan C): comment trên effect cờ nói `focusSelector` và `onShown` được đọc từ render mở popup, và người gọi truyền hằng (DatePicker, MonthPicker, G1).

- [ ] **Step 1: Viết test**

`date.test.ts`, `describe('formatShortDate')` (`spaced` đổi U+00A0, U+202F thành khoảng trắng, như các test tháng của Plan C: `bg-BG` có U+202F trước "г."):

```ts
const L = ['vi-VN', 'en-US', 'de-DE', 'sv-SE', 'ko-KR', 'bg-BG'];
expect(L.map((l) => formatShortDate('2026-11-01', l, false)))
  .toEqual(['01/11', '11/01', '01.11', '11-01', '11. 01.', '01.11']);
expect(L.map((l) => formatShortDate('2026-11-01', l, true)).map(spaced))
  .toEqual(['01/11/26', '11/01/26', '01.11.26', '26-11-01', '26. 11. 01.', '01.11.26 г.']);
for (const locale of BROAD) { // Plan C's broad list, supportedLocalesOf, more than 30
  const short = formatShortDate('2026-11-01', locale, false);
  expect(short, locale).not.toMatch(/2026/);
  expect(short, locale).toMatch(/11/);
  expect(formatShortDate('2025-12-01', locale, true), locale).toMatch(/25/);
}
```

`filter.test.ts`, `describe('the text of a range field')`: `shortRangeText('2026-11-01', '2026-11-14', 'vi-VN', 2026, range)` `'01/11 – 14/11'`; `('2025-12-01', '2026-01-14', …, 2026)` `'01/12/25 – 14/01/26'`; `todayYear` `null` → `'01/11/26 – 14/11/26'`; một đầu `'01/11 –'`, `'– 14/11'`; không đầu `''`. `rangeName('Ngày', '2026-11-01', '2026-11-14', 'vi-VN', DEFAULT_LABELS)` `'Filter Ngày, 1 tháng 11, 2026 to 14 tháng 11, 2026'`; `'Filter Ngày, from 1 tháng 11, 2026'`; `'Filter Ngày, until 14 tháng 11, 2026'`; không đầu `'Filter Ngày'`.

`DataGrid.range-filter.test.tsx`, dựng như `DataGrid.filter-ranges.test.tsx` cộng `stubWidth(px)` của `DateRangePicker.test.tsx`; đồng hồ `vi.useFakeTimers({ toFake: ['Date'] })`, `vi.setSystemTime(new Date('2026-11-14T12:00:00Z'))`; khung `Sheet`: `rowKey="id"`, `locale="vi-VN"`, `weekStartsOn={1}`, `filterRow`, cột `{ field: 'day', caption: 'Ngày', dataType: 'date', width: 150 }`, dữ liệu ngày `'2026-11-14'`, `'2026-11-13'`, `'2026-11-12'`, `'2026-10-30'`, `defaultFilter={{ columns: { day: { operator: 'between' } } }}`. Helper `field()` (combobox `'Filter Ngày'` hay tên đủ), `popup()`, `from()`, `to()` (`input[data-end]` của popup), `day(iso)`. Mỗi ý một test.
- **Ô:**
  - `is a field with the operator button, a read-only combobox and a calendar button out of the Tab order`: gốc `.flg-date-picker.flg-data-grid-range-filter[data-size="sm"]`; ô `readonly`, `aria-haspopup="dialog"`, `aria-expanded="false"`, placeholder `'From – to'`; nút `tabindex="-1"`, `aria-hidden="true"`, `aria-label` `'Choose dates'`, `fireEvent.mouseDown(nút)` trả `false`.
  - `writes the short range and names the whole one`: điều kiện `['2026-11-01', '2026-11-14']` → ô `'01/11 – 14/11'`, tên `'Filter Ngày, 1 tháng 11, 2026 to 14 tháng 11, 2026'`; `['2025-12-01', '2026-01-14']` → `'01/12/25 – 14/01/26'`; `['2026-11-01', null]` → `'01/11 –'`, tên `'Filter Ngày, from 1 tháng 11, 2026'`; `labels.filterRangeName` của ứng dụng được dùng.
  - `writes the year on the server and drops it once mounted`: `renderToString` → `value="01/11/26 – 14/11/26"`; `hydrateRoot` trong `act` (unmount bằng `onTestFinished`) → `console.error` không được gọi; sau đó `'01/11 – 14/11'`.
  - `is one Tab stop beside the operator button in widget mode`: Enter trên ô của hàng lọc → focus nút toán tử; Tab → ô chỉ đọc; Tab → lại nút toán tử (chế độ widget xoay vòng trong ô; nút lịch không bao giờ là điểm dừng).
- **Mở:**
  - `opens on a press of the field or the button, on Enter with or without Ctrl, Alt or Meta, and on Alt+ArrowDown, with the focus on From; a second press closes it`: mỗi đường → `aria-expanded="true"`, `document.activeElement === from()`.
  - `lays out as the DateRangePicker does: presets column from 768px, chips at 700px, one month below 640px`: 1280 → `data-layout="wide"`, `[role="listbox"]` 9 mục, `.flg-calendar[data-months="2"]`; 700 → `'medium'`, chip; 390 → `'phone'`, một tháng; `filterRow={{ datePresets: false }}` ở 1280 → không listbox, không vạch dọc.
  - `opens the calendar on the month of From, else of today, and a range in another year where it is`: `['2025-12-01', '2026-01-14']` → hai tiêu đề `'tháng 12 năm 2025'`, `'tháng 1 năm 2026'`, tab stop `button[data-date="2025-12-01"][tabindex="0"]` ở lưới trái; không điều kiện → `'tháng 11 năm 2026'`, tab stop 14/11.
  - `moves the two months to a range applied while the popup stays open`: không điều kiện; From `'15/01/2027'`, To `'20/01/2027'`, focus sang nút tháng trước → điều kiện `['2027-01-15', '2027-01-20']`, popup mở, tiêu đề `'tháng 1 năm 2027'`, `'tháng 2 năm 2027'`, tab stop 15/01/2027 (hiệu ứng theo giá trị của Calendar hai tháng, deferred T3).
- **Gõ:**
  - `applies an end typed when its input is left inside the popup, and keeps the popup open`: From `'01/11/2026'`, focus sang To → điều kiện `['2026-11-01', null]`, popup mở; To `'14/11/2026'`, Enter → `['2026-11-01', '2026-11-14']`, popup đóng, focus ở ô chỉ đọc, ids ba dòng tháng 11.
  - `swaps ends typed in the wrong order, once, also on Ctrl+Enter`: From `'14/11/2026'`, To `'01/11/2026'`, Ctrl+Enter ở To → `onFilterChange` đúng một lần với `['2026-11-01', '2026-11-14']`.
  - `keeps an open end open, and both empty takes the value away with the operator kept`.
  - `keeps text that is no date with its message, applies nothing, and stays open on Enter`: To `'abc'`, Enter → `fireEvent.keyDown` trả `false`, popup mở, To `aria-invalid="true"`, lời `'Invalid date'`, `onFilterChange` không được gọi; From vẫn chữ của nó; sửa To, Enter → áp dụng.
  - `drops what was typed and not applied when Esc or a press outside closes the popup`.
  - `writes the inputs in a new grid locale and keeps their verdicts`: From `'abc'` (lời), To `'14/11/2026'` chưa rời; rerender `locale="en-US"` → From `'abc'` với lời, To `'11/14/2026'`.
- **Lịch, khoảng có sẵn:**
  - `writes the first press into From without applying it, and applies the second press and closes`: bấm 03/11 → From `'03/11/2026'`, To `''`, `onFilterChange` chưa được gọi; bấm 09/11 → `['2026-11-03', '2026-11-09']`, đóng.
  - `applies a preset and closes, marks the one equal to the condition, and calls nothing for the same range`: "Last 7 days" → `['2026-11-08', '2026-11-14']`; mở lại → mục đó `aria-selected="true"`; bấm lại → `onFilterChange` không thêm lần nào, đóng.
  - `applies the same range from typing, the calendar and a preset, one call each`: ba lần render, mỗi lần `['2026-11-08', '2026-11-14']` qua một đường, `onFilterChange` một lần với cùng giá trị.
  - `takes the app's presets, none with false, and warns for a value that is neither`: `filterRow={{ datePresets: 'x' as never }}` → lời của §Global, chín mục mặc định.
  - RF4 `gives the presets of a datetime column today in the zone the column shows`: đồng hồ `2026-11-14T17:30:00Z`, `timeZone="UTC"`, cột `{ field: 'at', dataType: 'datetime', format: { timeZone: 'Asia/Ho_Chi_Minh' } }`, dòng `'2026-11-14T17:15:00Z'`, `'2026-11-14T16:30:00Z'`; "Today" → `['2026-11-15', '2026-11-15']`, chỉ dòng đầu còn.
  - `reads each preset function once per opening`: `datePresets: [{ label: 'X', value: vi.fn(() => ['2026-11-01', '2026-11-02']) }]`; mở → 1 lần; bấm một ngày, mười `mouseEnter`, ba phím mũi tên → vẫn 1; đóng, mở → 2.
- **Phím và focus:**
  - `drops a pressed start on Esc from every part of the popup, and closes on the next Esc with the focus on the field`: lần lượt với focus ở cột khoảng có sẵn, From, To, nút tháng trước, ngày có tab stop, nút tháng sau: bấm 03/11, đặt focus, Esc → From `''`/chữ của điều kiện, popup mở; Esc → đóng, focus ở ô chỉ đọc.
  - `closes on Tab past the last stop and on Shift+Tab before the first, the focus on the field`.
  - `keeps the focus in From when a resize changes the layout, and sends it to From when the part that had it goes`: `stubWidth` đổi 1280 → 700 → 390 khi focus ở From → vẫn From; focus ở cột khoảng có sẵn, 1280 → 700 → focus ở From.
  - `sends the focus to the operator button when the operator leaves between from outside while the popup has it`: controlled `filter`, rerender toán tử `'='` → `document.activeElement` là `.flg-data-grid-operator` của ô.
  - RF5 `shows the parent's condition when a controlled filter refuses a range`: `filter={{ columns: { day: { operator: 'between', value: ['2026-11-12', '2026-11-13'] } } }}` với `onFilterChange={() => {}}`; gõ From `'01/11/2026'`, To `'14/11/2026'`, Enter → một task sau ô `'12/11 – 13/11'`; mở lại → From `'12/11/2026'`, To `'13/11/2026'`, không ngày nào `data-preview`; áp dụng "This month" → như trên.
- `formats nothing in the field when the grid draws again with the same filter`: spy getter `format`, `formatToParts` của `Intl.DateTimeFormat.prototype`; rerender cùng props → 0 lần.

Chuyển sang G1 (test cũ dùng popover From/To cho cột ngày; viết lại cùng ý cho G1, mỗi cái trong ledger): `'applies the days of a range of dates'`, `describe('a date whose text is no date')` › `'is refused by OK in a range…'`, `'is refused by Enter in that end…'`. Các test khoảng số, `'works for a date too'`, `'stays on the operator button of a date cell that a choice of between remounts'` giữ nguyên.

`DataGrid.controls-words.test.tsx`: chữ mặc định của `chooseDates`, `presets` bằng `openCalendar`, `presets` mặc định của `DateRangePicker`; chữ tiếng Việt tới G1 (tên cột khoảng có sẵn `'Khoảng có sẵn'`, lời `'Ngày không hợp lệ'`).

`DataGrid.test-d.ts`: `DataGridProps<Order>['filterRow']` là `boolean | { datePresets?: false | readonly DateRangePreset[] } | undefined`; `filterRow: { datePresets: dateRangePresets() }` nhận; `@ts-expect-error` `{ datePresets: true }`; `DataGridLabels['filterRangeName']` là `(caption: string, from: string | null, to: string | null) => string`; danh sách khoá `controls` thêm `'chooseDates' | 'presets'`.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/date.test.ts src/components/data-grid/engine/filter.test.ts src/components/data-grid/DataGrid.range-filter.test.tsx src/components/data-grid/DataGrid.filter-ranges.test.tsx src/components/data-grid/DataGrid.controls-words.test.tsx src/components/data-grid/DataGrid.test-d.ts`. Expected: FAIL (thiếu `formatShortDate`, `shortRangeText`, `DateRangeFilter`).

- [ ] **Step 3: Viết** `date.ts`, `filter.ts`, `DateRangeFilter.tsx`, nhãn, kiểu, context, `ControlOf`, `BetweenEditor`, comment của `use-picker-dialog.ts`.

- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/internal src/components/data-grid src/components/date-range-picker src/components/calendar`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/internal/date.ts src/internal/date.test.ts src/internal/use-picker-dialog.ts src/components/data-grid
git commit -m "feat(data-grid): filter a date or datetime between two days with a short field and a range popup

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Hình G1, đồng hồ cố định, story giao diện và hành vi

**Files:**
- Create: `.storybook/clock.ts`, `src/components/data-grid/DataGridDates.stories.tsx`
- Modify: `src/styles/components/data-grid.css`, `scripts/check-dist-css.ts`

**Interfaces:**
- Consumes: DOM của Task 3–5.
- Produces: `.storybook/clock.ts`: `export const STORY_NOW = Date.UTC(2026, 10, 14, 12)` (12:00 UTC: ngày 14/11 ở mọi múi từ UTC−11 tới UTC+11) và `export function onClock(at?: number): () => () => void` (một `beforeEach`, theo `onPlatform`); story `components-datagrid-dates--grid-date-time-filters`, `--grid-range-cell-states`, `--grid-date-time-edit`, `--grid-time-between`.

**Quyết định:**
- `onClock` thay `globalThis.Date` bằng một `Proxy` của `Date` thật: `construct` không đối số → `new Date(at)`, có đối số → như thường; `apply` (gọi `Date()`) → chữ của `at`; `get` `now` → `() => at`; mọi thứ khác (`prototype`, `UTC`, `parse`) là của `Date` thật, nên `x instanceof Date` đúng với mọi ngày, kể cả ngày tạo trước khi đặt đồng hồ. Cleanup đặt lại đúng `Date` thật. Không dùng lớp con (`instanceof` sẽ sai với dữ liệu tạo trước).
- **Không có quy tắc mới trong `preferences.css`**: §4.5 cho phần G1 nhận quy tắc của Input, DatePicker, nút toán tử và DateRangePicker; các quy tắc đó gắn với lớp (`.flg-date-range-preset…`, `.flg-date-range-chip…`, `.flg-date-picker-button`), không với gốc `.flg-date-range-picker`, mà popup G1 mang đúng các lớp đó. Bốn lớp riêng của G1 chỉ là bố cục, không màu. Story `ForcedColors` (dưới) kiểm; nếu một quy tắc hoá ra gắn với gốc, thêm lớp G1 vào bộ chọn đó.

- [ ] **Step 1: Test trước.** `SHIPPED_CLASSES` thêm `'flg-data-grid-range-text'`, `'flg-data-grid-range-main'`, `'flg-data-grid-range-ends'`, `'flg-data-grid-time'` sau các lớp ô lọc. (`flg-data-grid-range-filter`, `flg-data-grid-range-popup` không có quy tắc: là móc cho ứng dụng, ghi ledger cho mô tả PR.) Run: `pnpm build && pnpm check:dist-css`. Expected: FAIL, bốn lớp thiếu.

- [ ] **Step 2: `data-grid.css`** (giá trị từ G1):
- `.flg-data-grid-range-text { cursor: pointer; font-variant-numeric: tabular-nums; text-overflow: ellipsis; }` (`.mk-ro`)
- `.flg-data-grid-range-main { display: flex; flex-direction: column; gap: 10px; }` (`.mk-rp-main`)
- `.flg-input.flg-data-grid-range-ends { width: 236px; gap: 6px; }` (`.mk-rp-field`); `.flg-data-grid-range-ends > .flg-date-range-input[data-end='start'] { width: 72px; }`; `.flg-data-grid-range-ends > .flg-date-range-input[data-end='end'] { flex: 1 1 auto; width: auto; min-width: 0; }` (ô đầu 72px, ô cuối lấy phần còn lại như `.mk-rp-field > input`)
- `.flg-data-grid-time > .flg-input > input { text-align: end; }` (`.mk-tnum`; chữ số đều có sẵn của TimePicker; đệm phải 9px của khung `sm` có sẵn)
- Comment của `.flg-data-grid-filter-number` thành "A number or a time is written from the end…".
- Form và popup sửa (EF1), sau quy tắc 240px của DatePicker: `.flg-data-grid-form-fields .flg-time-picker { max-width: 200px; }`, `.flg-data-grid-form-fields .flg-date-time-picker { max-width: 250px; }`.

Run: `pnpm build && pnpm check:dist-css`. Expected: PASS.

- [ ] **Step 3: `.storybook/clock.ts`** theo Quyết định.

- [ ] **Step 4: Story** (`title: 'Components/DataGrid/Dates'`, `beforeEach: onClock()` ở `meta`). Nội dung Lumen (đầu task), `locale="vi-VN"`, `timeZone="Asia/Ho_Chi_Minh"`, `weekStartsOn={1}`, nhãn tiếng Việt (`between` "Từ – đến", `from` "Từ", `to` "Đến", `filterCell` `Lọc ${caption}`, `all` "(Tất cả)", `actions` "Thao tác", `cancel` "Huỷ", `controls` "Chọn ngày", "Chọn giờ", "Giờ", "Chọn ngày giờ", "Chọn khoảng ngày", "Khoảng có sẵn", "Tháng trước", "Tháng sau", lời ngày/giờ), `filterRow={{ datePresets: dateRangePresets({ today: 'Hôm nay', yesterday: 'Hôm qua', last7Days: '7 ngày qua', last30Days: '30 ngày qua', thisWeek: 'Tuần này', thisMonth: 'Tháng này', lastMonth: 'Tháng trước', thisQuarter: 'Quý này', thisYear: 'Năm nay' }) }}` (hằng của module), cột Cập nhật lúc có hàm `format` viết `dd/mm/yyyy hh:mm` ở `Asia/Ho_Chi_Minh` từ `formatToParts`. Thẻ `viewport-1440x720` (harness chờ play xong); khung card 956px, padding 12. Mỗi story mở popup: wrapper `minHeight` (A 431, B 400, D 360) và kiểm đáy popup ≤ đáy `.flg-stage` (`endsInsideTheStage` như `DataGridFiltering.stories.tsx`). Không ghim bề rộng phụ thuộc font.
1. `GridDateTimeFilters` (G1 A): `defaultFilter` Ngày `between` `['2026-11-01', '2026-11-14']`, Giờ vào `>` `'08:00'`; play bấm ô Ngày. Kiểm: năm dòng; ô `'01/11 – 14/11'`, `textOverflow` `'ellipsis'`, `cursor` `'pointer'`; ô Giờ vào chữ `'08:00'`, `textAlign` `'end'`, khung `paddingRight` `'9px'`; popup `data-layout="wide"`, rộng 703, cách đáy khung ô 6px, mép trái bằng mép khung; cột khoảng có sẵn 128; khung Từ/Đến rộng 236, `columnGap` `'6px'`, ô đầu 72, cách lịch 10; hai tháng cách 20; thứ đầu `'Thứ 2'`; focus ở Từ (`boxShadow` của khung khác `'none'`).
2. `GridRangeCellStates` (G1 (d)): bốn grid một cột Ngày 150px, hai dòng, xếp cách 12px: chưa lọc (placeholder `'Từ – đến'`), `['2026-11-01', '2026-11-14']`, cùng điều kiện có focus bàn phím (play: focus ô hàng lọc, `{Enter}`, `{Tab}` bằng `userEvent.keyboard` → ô chỉ đọc khớp `:focus-visible`, khung `boxShadow` khác `'none'`, `borderColor` bằng màu `--flg-accent-solid`), `['2025-12-01', '2026-01-14']` → `'01/12/25 – 14/01/26'`.
3. `GridDateTimeEdit` (G1 B): `editing={{ mode: 'row' }}`; play: bắt đầu sửa dòng Nguyễn Minh Anh, bấm nút "Chọn ngày giờ" của Cập nhật lúc (`2026-11-14T01:31:00Z`), `{Tab}` từ lưới ngày sang cột giờ. Kiểm: dòng đang sửa cao 45; Giờ vào `'08:30'`, Giờ ra `'17:35'` viết từ phải; ô gõ `'14/11/2026 08:31'`; 14/11 `data-chosen`; tiêu đề cột `'Giờ'`; không dòng nào `aria-selected="true"`, dòng `'08:30'` `data-highlighted` với `boxShadow` khác `'none'`.
4. `GridTimeBetween` (ngoài mockup): Giờ vào `between` `['08:00', '09:00']`; play bấm ô → popover của grid với hai `Field` "Từ", "Đến", mỗi cái một TimePicker `sm` viết từ phải, `'08:00'`, `'09:00'`; focus ở From.

`no-visual`: `RangeFilterKeys` (phím thật: Enter, Ctrl+Enter, Alt+↓ mở; một điểm Tab trong chế độ widget; gõ Từ/Đến; Esc từ mỗi phần; Tab qua mép), `RangeFilterLayouts` (`withViewport` 1280 → 700 → 390 với focus ở Từ: focus giữ; khoảng có sẵn thành chip), `TimeFilterKeys` (↓/↑ mở, Enter chọn, Esc đóng danh sách rồi xoá chữ rồi là của grid), `TimeAndDateTimeEditKeys` (`row` và `cell`: Esc đóng popup trước rồi mới huỷ sửa; Tab lưới ngày → cột giờ), `FocusRings` (`boxShadow` khác `'none'` khi có focus bàn phím: khung ô G1, khung Từ/Đến, khung TimePicker ô lọc, khung DateTimePicker trình sửa; popup G1 đã đóng có `display` `'none'`), `ForcedColors` (với `forced-colors` mô phỏng: ✓ của khoảng có sẵn đang chọn còn, chip đang chọn nền `Highlight`), `ClockHelper` (`onClock()()` → `Date.now()` là `STORY_NOW`, `new Date(0) instanceof Date`, một `Date` tạo trước vẫn `instanceof Date`; cleanup → `globalThis.Date` là `Date` thật, `Date.now()` khác `STORY_NOW`).

Axe chạy sau play (trạng thái mở): `aria-hidden-focus` (nút lịch), `aria-dialog-name`, `aria-input-field-name` (Từ/Đến), `nested-interactive`.

- [ ] **Step 5: Chạy, thấy qua.** Run: `pnpm build && pnpm check:dist-css`; sáu lần chạy story của `src/components/data-grid`; `pnpm lint && pnpm format:check && pnpm build-storybook`. Expected: PASS, cả axe; mọi story DataGrid cũ PASS.

- [ ] **Step 6: Commit**

```bash
git add .storybook/clock.ts src/components/data-grid/DataGridDates.stories.tsx src/styles/components/data-grid.css scripts/check-dist-css.ts
git commit -m "feat(data-grid): the look of G1, a fixed clock for the stories, and the date and time stories

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: `DataGrid.mdx`, Getting started "Dates and times", Accessibility

**Files:**
- Modify: `src/components/data-grid/DataGrid.mdx`, `src/docs/GettingStarted.mdx`, `src/docs/Accessibility.mdx`

**Interfaces:**
- Consumes: story của Task 6 (`Canvas`), API của Task 2–5.
- Produces: các mục docs dưới.

- [ ] **Step 1: `DataGrid.mdx`**
- "Columns": hàng `dataType` thêm `'time'`; bảng "The type of a column" thêm `'time'` (căn cuối; chữ theo `locale` và chu kỳ giờ của nó; giây khi giá trị viết có giây). Mục mới "### Times" sau "Dates and `timeZone`": giá trị `'HH:mm'`/`'HH:mm:ss'`, không `Date`, không số; `'08:30'` bằng `'08:30:00'` khi so, lọc, nhóm; `'8:30'` là ô trống kèm cảnh báo; `format` là Intl options viết trên UTC, `timeZone` trong đó bị bỏ qua; toán tử; tổng `min`/`max` (không `sum`/`avg`); quy tắc `range` nhận giờ; CSV `raw` là chuỗi như được viết.
- "The filter row": ô giờ (TimePicker); `between` của giờ (popover From/To, hai đầu ngược đổi chỗ khi OK); `between` của ngày và ngày giờ (ô chữ ngắn, năm 2 chữ số khi khác năm hay trước khi mount, tên đọc đủ; một điểm Tab, Enter hay Alt+↓ mở; popup: Từ/Đến, hai tháng, khoảng có sẵn; áp dụng ngay, không OK; một đầu trống được); `filterRow={{ datePresets }}` với ví dụ chữ tiếng Việt trong một client component (`dateRangePresets` trả hàm); `datePresets: false`; "Today" của cột `datetime` theo múi cột hiện; `Canvas` của `GridDateTimeFilters`, `GridRangeCellStates`, `GridTimeBetween`.
- "What is edited": bảng trình sửa: `time` → TimePicker (`precision` theo giá trị đã lưu, ô trống ghi `'HH:mm'`); `datetime` → DateTimePicker trong múi cột hiện, giá trị ghi lại cùng loại với giá trị cũ (`Date`, số, chuỗi ISO `toISOString`; ô trống: chuỗi ISO). Đoạn **"Changed in 0.6.0"**: cột `datetime` có trình sửa khi bật `editing`; `allowEditing: false` để giữ như cũ; `editor` của ứng dụng vẫn thắng. Câu ở dòng 1970 về "a `datetime` with no `editor`" bỏ. `Canvas` của `GridDateTimeEdit`.
- "A stable `columns`, …": thêm `filterRow.datePresets`.
- "Keyboard": phím của ô khoảng và popup; ô giờ.
- "Props": `filterRow` kiểu mới; dòng `weekStartsOn`. Nhãn: `filterRangeName` và bảy khoá `controls` mới.
- "Do and don't": "Do pass `weekStartsOn` when your weeks start on Monday"; "Don't write a time without its leading zero (`'8:30'`)".

- [ ] **Step 2: `GettingStarted.mdx`**, mục mới "## Dates and times" sau "Build a form": giá trị là chuỗi (bảng: `DatePicker` ngày `YYYY-MM-DD`, `TimePicker` giờ treo tường `HH:mm`, `DateTimePicker` thời điểm ISO UTC, `DateRangePicker` hai ngày, `MonthPicker` `YYYY-MM`, cột `date`/`time`/`datetime` của DataGrid); múi giờ và render ở server (truyền `timeZone`; không có thì ô rỗng tới khi hydrate, input ẩn vẫn có giá trị); dạng gõ theo locale (`dd/mm/yyyy` ở `vi-VN`, `mm/dd/yyyy` ở `en-US`), chữ số Latin, lịch Gregory; `today` trong test và demo; `weekStartsOn`.

- [ ] **Step 3: `Accessibility.mdx`**, "The data grid": ô lọc giờ là combobox của TimePicker; ô lọc khoảng là combobox chỉ đọc mở dialog, tên là khoảng đủ ("Filter Placed, 1 November 2026 to 14 November 2026"), nút lịch ngoài thứ tự Tab và ẩn với trình đọc màn hình, popup có tên theo cột, hai ô Từ/Đến có tên `labels.from`/`labels.to`, lời báo trong popup được đọc; trình sửa giờ và ngày giờ. Không đổi bảng §4.9 (§4.4 không gọi tên vị trí G1).

- [ ] **Step 4: Chạy, thấy qua.** Run: `pnpm build-storybook && pnpm check:docs-tables && pnpm format:check`; `src/docs/ExceptionTable.test.tsx` (unit). Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/data-grid/DataGrid.mdx src/docs/GettingStarted.mdx src/docs/Accessibility.mdx
git commit -m "docs(data-grid, dates): times, the range filter, editable datetimes, and dates and times in Getting started

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Fixtures `/dates`, cột ngày giờ trên `/grid`, kịch bản

**Files:**
- Create: `fixtures/next-app/app/dates/page.tsx`, `fixtures/next-app/app/dates/form-echo.tsx`, `fixtures/next-app/app/dates/range-field.tsx`, `fixtures/vite-app/dates.html`, `fixtures/vite-app/src/dates-main.tsx`, `fixtures/vite-app/src/DatesPage.tsx`
- Modify: `fixtures/vite-app/vite.config.ts`, `fixtures/next-app/app/grid/orders.ts`, `fixtures/next-app/app/grid/orders-grid.tsx`, `fixtures/vite-app/src/GridPage.tsx`, `scripts/test-fixtures.mjs`

**Interfaces:**
- Consumes: gói đóng gói từ `dist`.
- Produces: `APPS.*.datesPath` (`'/dates.html'`, `'/dates'`); `checkDatesHtml(origin, path)` (Next); `checkDates(browser, url)`; `checkGridDates(browser, url)`.

- [ ] **Step 1: Trang `/dates`.**
- `next-app/app/dates/page.tsx` (Server Component, `locale="vi-VN"`): `<FormEcho>` (client, `form-echo.tsx`: `<form>` có `onSubmit` `preventDefault` và in `[...new FormData(form)]` vào `<output data-form>`; `data-hydrated` như `OrdersGrid`) bọc `TimePicker name="start" defaultValue="08:30"`, `DateTimePicker name="meeting" timeZone="Asia/Ho_Chi_Minh" defaultValue="2026-11-14T07:30:00.000Z"`, `DateTimePicker name="local" defaultValue="2026-11-14T07:30:00.000Z"` (không `timeZone`), `MonthPicker name="period" defaultValue="2026-10"`, `<RangeField />` (`range-field.tsx`, client: `DateRangePicker startName="from" endName="to" defaultValue={['2026-11-01', '2026-11-14']} presets={dateRangePresets()}`), nút "Send". Mỗi control có `aria-label`.
- `vite-app`: `DatesPage.tsx` cùng bộ (client), `dates-main.tsx`, `dates.html`, `vite.config.ts` thêm entry `dates`.

- [ ] **Step 2: `/grid`.** `Order` thêm `pickup: string` (`'HH:mm'`, `` `${String(8 + (index % 9)).padStart(2, '0')}:${index % 2 ? '30' : '00'}` ``) và `updated: string` (`` `${date}T08:00:00+07:00` ``); cột `{ field: 'pickup', caption: 'Pickup', dataType: 'time', width: 90 }`, `{ field: 'updated', caption: 'Updated', dataType: 'datetime', width: 160 }` sau Order date; grid `timeZone="Asia/Ho_Chi_Minh"`; `onSaving` cũng ghi `JSON.stringify(changes[0].data)` vào `<output data-last-saved>`. Hai fixture giống nhau.

- [ ] **Step 3: `scripts/test-fixtures.mjs`.**
- `heading` của CSV thành `'\uFEFFOrder,Customer,Order date,Pickup,Updated,Status,Channel,Qty,Total\r\n'`.
- `checkDatesHtml` (Next): HTML có `value="08:30"`, `value="14/11/2026 14:30"`; ô của `local` có `value=""` và input ẩn `name="local"` có `value="2026-11-14T07:30:00.000Z"`.
- `checkDates`: context `{ timezoneId: 'Asia/Ho_Chi_Minh' }`; sau `[data-hydrated]`, ô `local` có `'14/11/2026 14:30'`; bấm "Send" → `[data-form]` có `start=08:30`, `meeting=2026-11-14T07:30:00.000Z`, `local=2026-11-14T07:30:00.000Z`, `from=2026-11-01`, `to=2026-11-14`, `period=2026-10`; console sạch (`listenForProblems`, cả cảnh báo hydrate).
- `checkGridDates`: context `{ timezoneId: 'Asia/Ho_Chi_Minh' }`, `page.clock.setFixedTime(new Date('2026-11-14T05:00:00Z'))` trước `goto`; chọn toán tử "Between" của Order date, bấm ô khoảng, bấm "Last 7 days" → chữ của pager đổi, các dòng có DH-1028, không có DH-1001; sửa dòng đầu ở chế độ row: ô gõ "Updated" thành `'14/11/2026 09:00'`, lưu → `[data-last-saved]` có `"updated":"2026-11-14T02:00:00.000Z"`.
- `testApp` gọi ba hàm cho mỗi server (HTML chỉ ở Next).

- [ ] **Step 4: Chạy fixtures trên cổng đã đổi** (không bao giờ `pnpm test:fixtures`). PowerShell: `Get-NetTCPConnection -LocalPort 5179,4179,3100,3101 -ErrorAction SilentlyContinue` không ra gì (có thì chọn cặp khác, không dừng tiến trình nào). Rồi một script trong scratchpad (`…/scratchpad/p7d-fixtures.sh`):

```bash
cd D:/Repositories/h2d-phase-7-spec
trap 'rm -f scripts/test-fixtures-5179.mjs' EXIT
sed -e 's/5173/5179/g' -e 's/4173/4179/g' scripts/test-fixtures.mjs > scripts/test-fixtures-5179.mjs
pnpm build && PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw node scripts/test-fixtures-5179.mjs
```

Expected: `Fixtures OK: vite, next.`; `scripts/test-fixtures-5179.mjs` không còn; `git status` không có file lạ.

- [ ] **Step 5: Commit**

```bash
git add fixtures scripts/test-fixtures.mjs
git commit -m "test(fixtures): a page of date and time pickers, and time and datetime columns in the grid

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: `check:rsc`, `index.test.ts`, size-limit, README, changeset `0.6.0`

**Files:**
- Create: `.changeset/phase-7-date-time.md`
- Modify: `scripts/rsc-probe.mjs`, `.size-limit.json`, `README.md`, `package.json` (chỉ `description`)

**Interfaces:**
- Consumes: Task 1–8.
- Produces: một ca `check:rsc` mới; năm mục size-limit ghi lại; changeset.

- [ ] **Step 1: `check:rsc`** (`rsc-probe.mjs`, sau ca DataGrid, cùng mẫu): `label: 'DataGrid takes a time column, weekStartsOn and filterRow presets written as plain ranges from a Server Component'`, `element: (C) => createElement(C, { data: [{ id: 'a', in: '08:30' }], rowKey: 'id', columns: [{ field: 'in', caption: 'In', dataType: 'time' }], weekStartsOn: 1, filterRow: { datePresets: [{ label: 'Q4', value: ['2026-10-01', '2026-12-31'] }] } })`; `check` ném lỗi khi `columns[0].dataType !== 'time'`, `weekStartsOn !== 1`, hay `filterRow.datePresets[0].value[1] !== '2026-12-31'`. Run: `pnpm build && pnpm check:rsc`. Expected: PASS.

- [ ] **Step 2: Chốt chặn export.** Plan D không export gì mới. Run: `pnpm vitest run --project unit --maxWorkers=3 src/index.test.ts src/components/data-grid/index.exports.test.ts`. Expected: PASS, không sửa file nào.

- [ ] **Step 3: size-limit.** Run: `pnpm build && pnpm exec size-limit --json`. Đặt `limit` = `Math.ceil(size × 1.1)` B cho "JS (all exports)", "JS (DataGrid)", "CSS (styles.css)", "CSS (core.css)", "CSS (data-grid.css)" (§8); "JS (Button)" giữ. Không dùng `pnpm size:record`. "JS (DataGrid)" sẽ vượt giới hạn cũ 107996 B: grid giờ nhập TimePicker, DateTimePicker, phần popup của DateRangePicker và G1 (đo ở `dist` của `078c5e7`: DataGrid một mình 103.8 kB, cộng TimePicker, DateTimePicker và DateRangePicker 113.0 kB, nên Plan D thêm cỡ 8–10 kB). Ghi số trước (`p7d/size-before.json`) và sau của năm mục vào ledger cho mô tả PR. Run: `pnpm check:package`. Expected: PASS.

- [ ] **Step 4: README và `package.json`** (tiền lệ `037cef8` của 0.5.0): "48 accessible components" thành "52" ở README dòng 7 và `description`; dòng **Forms** thêm `[TimePicker]`, `[DateTimePicker]`, `[DateRangePicker]`, `[MonthPicker]` sau `[DatePicker]`, với bốn link `components-timepicker--docs`, `components-datetimepicker--docs`, `components-daterangepicker--docs`, `components-monthpicker--docs`; câu kích thước (README dòng 45–48) theo số của Step 3, làm tròn như câu cũ.

- [ ] **Step 5: Changeset** `.changeset/phase-7-date-time.md`:

```md
---
'h2d-glass-ui': minor
---

Phase 7 of the roadmap: dates and times.

- TimePicker: a time of day written and typed in the locale ('HH:mm', or 'HH:mm:ss' with `precision="second"`), with a list of times by `step`, `min`, `max` and `isTimeUnavailable`.
- DateTimePicker: an instant (an ISO 8601 string in UTC) typed and shown in a `timeZone`, with a calendar and a column of times; daylight saving time is handled as Temporal's `'compatible'` does.
- DateRangePicker: two dates typed in one frame, a calendar of two months, presets, `minDays`, `maxDays` and `allowsUnavailableInRange`; `dateRangePresets()` gives nine common ranges.
- MonthPicker: a month ('YYYY-MM') typed in the locale or picked from a year of twelve.
- Calendar takes `numberOfMonths` (1 or 2).
- DataGrid: a `time` column type (compared by the second, filtered, grouped, totalled with `min` and `max`, edited with a TimePicker); a `between` filter of dates and datetimes in the filter row, with a short field, a range popup and presets (`filterRow={{ datePresets }}`); a time `between` with two TimePickers; `weekStartsOn`; new labels (`filterRangeName` and seven `controls` words).

One change of behaviour: with `editing` on, a `datetime` column now has an editor of its own, a DateTimePicker in the zone the column shows, and writes back the type the row held (a `Date`, a number of milliseconds or an ISO string). Give the column `allowEditing: false` to keep it read-only as before; a column's own `editor` still wins.
```

- [ ] **Step 6: Chạy, thấy qua.** Run: `pnpm format:check && pnpm check:docs-tables`; unit `src/components/data-grid/DataGrid.test-d.ts src/components/data-grid/columns.test-d.ts`. Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add scripts/rsc-probe.mjs .size-limit.json README.md package.json .changeset/phase-7-date-time.md
git commit -m "chore(release): the 0.6.0 changeset, size limits and README for phase 7

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/internal src/components/calendar src/components/date-picker src/components/time-picker src/components/date-time-picker src/components/date-range-picker src/components/month-picker src/components/data-grid src/index.test.ts src/docs`; `unit-react18` với cùng các thư mục trừ `src/index.test.ts src/docs`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm check:rsc && pnpm check:docs-tables`
5. Sáu lần chạy story của `src/components/data-grid`, `date-range-picker`, `date-picker`, `time-picker`, `date-time-picker`, `calendar`.
6. `git diff --exit-code 078c5e7 --` các file test, story, `.test-d.ts` của DatePicker, TimePicker, DateTimePicker, MonthPicker, Calendar, và `src/components/date-range-picker/DateRangePicker.stories.tsx`, `DateRangePicker.test-d.ts`.
7. Fixtures qua script của Task 8 Step 4 (cổng đã kiểm, bản sao bị xoá).

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver: ô lọc khoảng đọc khoảng đủ; ô lọc giờ đọc "combo box"; DateTimePicker trong ô sửa) ghi "chưa kiểm tra" cho mô tả PR, trừ khi chủ dự án làm. Mô tả PR nêu: hành vi mới của cột `datetime`; ba quyết định ngoài spec (`weekStartsOn`, chữ ngắn từ dạng gõ, tên popup); số tăng của năm mục size-limit; DateRangePicker có một test được viết lại (L1). Rồi hỏi chủ dự án có push không.

Khi chủ dự án nói push (không phải bước của plan), `gh workflow run visual-update.yml` phải:
- ghi đúng 32 ảnh mới: bốn story × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors`: `components-datagrid-dates--grid-date-time-filters`, `--grid-range-cell-states`, `--grid-date-time-edit`, `--grid-time-between`;
- không ghi lại ảnh nào có sẵn, cả các story DataGrid, DateRangePicker, DatePicker và Calendar. Một ảnh cũ bị ghi lại nghĩa là `weekStartsOn` mặc định, `useRangePopup` hay CSS mới đã đổi pixel: dừng, tìm nguyên nhân.

Mỗi ảnh mới được so với G1 trước khi mở PR: `GridDateTimeFilters` với G1 A (tuần bắt đầu Thứ Hai, cột khoảng có sẵn 128px của R1, khung Từ/Đến có vòng focus, chỗ khác duy nhất đã biết), `GridRangeCellStates` với G1 (d), `GridDateTimeEdit` với G1 B (cột giờ D1/T1, dòng 08:30 là dòng bàn phím, không ✓), `GridTimeBetween` theo popover From/To của giai đoạn 6 với TimePicker.
