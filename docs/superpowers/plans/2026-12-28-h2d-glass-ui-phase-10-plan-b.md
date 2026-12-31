# h2d-glass-ui giai đoạn 10, Plan B: đóng overlay, dấu chọn trượt, mở gập: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mọi overlay và thông báo đóng lại có chuyển động, dấu chọn của Tabs và SegmentedControl trượt sang mục mới, NavGroup và Accordion mở gập theo chiều cao ở cả ba engine; hành vi không đổi.

**Architecture:** Phần tử thật đóng ngay như hôm nay; `src/internal/leaving.ts` chụp một bản sao DOM ngay trước đó, đưa lên lớp trên cùng và để CSS cho nó mờ đi. Thời điểm chụp do class component `Leaving` (trước khi React đổi DOM) và sự kiện `beforetoggle` (khi trình duyệt tự đóng) cung cấp. Dấu chọn, mở gập và Toast dồn chỗ chạy bằng Web Animations hay transition trên phần tử thật, đo sau commit. JavaScript đọc thời lượng từ token; 0ms là không làm gì.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, CSS trong cascade layer, Vitest 5 (jsdom; Storybook 10.6.1 browser mode với Playwright 1.63), size-limit 14.1.

**Spec:** `docs/superpowers/specs/2026-12-26-h2d-glass-ui-phase-10-design.md` (chủ dự án duyệt 2026-12-26). Plan B làm cột "Đóng" của bảng §3.3, §3.4, §3.5, và phần test, docs tương ứng của §5, §6. Mockup: `docs/superpowers/specs/mockups/phase-10-motion.html`.

## Claude chốt khi viết plan

Đã thử trên Chromium 153, Firefox 155, WebKit 26.6 (`.superpowers/phase-10/spike/planb/`). Hình và hành vi chủ dự án đã duyệt không đổi. Chỗ nào khác chữ của spec thì spec đã được sửa cùng commit với kế hoạch này.

1. **Bề rộng của bản sao** ghim theo `getComputedStyle(real).width/height`, không theo `offsetWidth`: `offsetWidth` làm tròn (232,77 → 233), có thể làm chữ xuống dòng khác đi. Giá trị này cũng không bị thu nhỏ khi đóng giữa lúc mở.
2. **Menu, tooltip đang đóng nằm trong bản sao** được thay bằng vỏ rỗng cùng thẻ, không xoá hẳn: `:last-child` trong khung không đổi, và một Select nghìn mục không làm Dialog vượt ngưỡng 1500 phần tử.
3. **Chuyển động đóng viết bằng CSS**, keyframe chỉ có `to`, nên đóng giữa lúc mở thì đi tiếp từ chỗ đang vẽ. Tên keyframe bắt đầu bằng `flg-leave-`.
4. **Toast** của vùng `*-left` trượt sang trái, các vùng khác sang phải: ra phía mép gần nó.
5. **Dấu chọn của `segmented`, `pill`** nằm trong một hộp cắt theo khung. Mức Sống động nảy quá tới 18% quãng đường; không cắt thì một SegmentedControl sát mép phải làm trang tràn 57px. Mức Mềm nhìn y như mockup.
6. **Tabs dọc:** nội dung trượt theo chiều dọc, từ phía của tab mới.
7. **NavGroup** lúc đang gập: `inert` thay chỗ `hidden` cho tới khi gập xong. Tailwind v4 đặt `[hidden] { display: none !important }`, để `hidden` thì ứng dụng Tailwind không thấy phần gập.
8. **Sidebar trượt của AppShell** dùng transition chứ không dùng keyframe, nên mở lại giữa chừng thì quay đầu từ chỗ đang đứng.
9. **Toast dồn chỗ** cần công cụ danh sách của §3.6. Plan B viết phần nhỏ nhất của nó (`glide`), Plan C mở rộng.

## Global Constraints

- Worktree `D:/Repositories/h2d-phase-10-spec`, nhánh `feat/phase-10-plan-b` từ `main` `e87ad127`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-10/p10b/progress.md`.
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`; không thêm dependency, kể cả dev; không cài gì.
- **Không ảnh chuẩn nào được đổi.** Story mới đều có tag `no-visual`. Không ghi ảnh chuẩn ở máy, không chạy vitest với `-u`.
- **Không đổi hành vi:** focus, bàn phím, `onOpenChange`, thứ tự DOM, tên đọc, lúc `open` có hiệu lực. Không component mới, không prop mới, không export mới từ `src/index.ts`.
- Chế độ giảm chuyển động giống hệt `0.8.0`, trừ khi `<html>` có `data-flg-motion-always`: không bản sao, không phần tử tạm, không thuộc tính tạm.
- Không bao giờ chạy `backdrop-filter`. JavaScript không bao giờ gọi `matchMedia` cho việc này.
- Không nảy: chiều cao mở gập, Drawer, sidebar của AppShell, và mọi thứ đang đóng.
- Mốc trình duyệt Safari 17.4. Không hỗ trợ viết từ phải sang trái.
- Chữ trong repo tiếng Anh, chú thích và MDX gói ở 100 cột; ledger tiếng Việt.
- Test có sẵn không bị nới. Story đỏ vì gặp bản sao: tìm bằng vai trò, hay thêm `:not([data-flg-leaving])`; không đổi điều nó kiểm.
- Story mới không so mốc giờ: đặt `--flg-duration-exit` (hay `-normal`) là `10s` trên khung bao, `pause()`, đặt `currentTime`, đọc `getComputedStyle`.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi `--project unit-react18`. Script: `pnpm vitest run --project scripts --maxWorkers=3`. Không chạy unit cùng lúc với ba trình duyệt.
- Story: một thư mục hay file, một project, một trình duyệt mỗi lần: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw pnpm vitest run --project storybook-light --browser=chromium <đường dẫn>`, rồi `firefox`, `webkit`. "Ba engine" = ba lần đó, chạy song song được. Không chạy cả bộ trong một lệnh.
- Không dùng hay kill cổng 5173, 4173, 5174, 4174. Không chạy `pnpm test:fixtures`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Không push, không PR, không changeset (Plan C viết).

## Review Focus

Năm tình huống dễ làm người dùng gặp lỗi nhất; mỗi dòng có test ở task sở hữu nó:

1. Bấm vào nút nằm dưới một menu ngay khi menu vừa đóng: nút phải nhận click, bản sao không được chặn (Task 2).
2. Đóng Dialog rồi mở lại ngay: form mới, không còn bản sao cũ, và radio của trang không mất dấu chọn (Task 3).
3. Dialog bị gỡ cả cụm lúc đang mở, kể cả khi phần tử bao cũng bị gỡ (chuyển trang): vẫn mờ đi, không lỗi, không sót lại (Task 3).
4. Giữ phím mũi tên trên Tabs: vạch chạy tiếp từ chỗ đang vẽ, không giật về tab trước (Task 6).
5. Gập nhóm Nav hay mục Accordion rồi mở lại giữa chừng: đi tiếp từ chiều cao đang thấy, và xong thì tự cao theo nội dung (Task 7).

---

### Chuẩn bị

- [ ] `pnpm build && pnpm build-storybook`; chép `storybook-static` sang `D:/Repositories/glassmorphism-ui/.superpowers/phase-10/p10b/storybook-before/`; `pnpm exec size-limit --json > D:/Repositories/glassmorphism-ui/.superpowers/phase-10/p10b/size-before.json`.
- [ ] Ghi `git rev-parse HEAD` vào ledger.

### Task 1: Bản sao của một khung đang đóng

**Files:**
- Create: `src/internal/leaving.ts`, `src/internal/leaving-frame.tsx`, `src/styles/components/leaving.css` (nhập trong `src/styles/index.css` ngay sau `floating.css`)
- Modify: `.storybook/preview.tsx`
- Test: `src/internal/leaving.test.ts`, `src/internal/leaving-frame.test.tsx`

**Interfaces:**
- Consumes: `msOf` của `src/internal/motion.ts`.
- Produces:

```ts
// leaving.ts
/** Copies `real` as it is drawn now. False when nothing will fade. With `frame`, an ancestor of
 *  `real`, the copy is that frame with nothing in it but `real`, at its place. */
export function takeCopy(real: HTMLElement, frame?: HTMLElement): boolean;
/** Puts the copy on the page, once, and takes it off when its `flg-leave-` animations have ended. */
export function showCopy(real: HTMLElement): void;
/** Takes the copy off at once: `real` is open again. */
export function dropCopy(real: HTMLElement): void;
// leaving-frame.tsx
export class Leaving extends Component<{
  of: RefObject<HTMLElement | null>;
  open: boolean;
  children: ReactNode;
}> {}
```

- [ ] **Step 1: Unit test đỏ** cho `takeCopy`/`showCopy`. jsdom không có popover, bố cục hay Web Animations: test gán `showPopover`, `getAnimations`, `matches(':popover-open')` cho phần tử và đặt `--flg-duration-exit: 180ms` bằng style nội tuyến. Các ca, mỗi dòng một `it`:
  - bản sao có `popover="manual"`, `data-flg-leaving`, `inert`, `aria-hidden="true"`; `<dialog>` thành `<div>` không có `open`; giữ lớp, `data-*`, style nội tuyến; `style.width`/`height` bằng computed của phần tử thật;
  - gỡ `id`, `name`, `form`, `for`, `list`, `autofocus`, `tabindex`, `aria-live`, và `aria-labelledby|describedby|controls|owns|activedescendant|details|errormessage|flowto` ở mọi phần tử; **giữ `id` bên trong `<svg>`** (gradient, clip-path của biểu đồ trỏ tới nó);
  - radio thật cùng `name` vẫn `checked` sau `showCopy`;
  - giữ chữ đang gõ của `<input>`, `<textarea>`, mục đang chọn của `<select>`, `indeterminate` của checkbox, `scrollTop`/`scrollLeft` của phần tử con;
  - `[popover]` đang đóng, `.flg-toast-host` bên trong thành vỏ rỗng cùng thẻ; `[data-flg-leaving]` bên trong bị bỏ hẳn;
  - `.flg-menu-item` đang có focus có `data-highlighted` trong bản sao;
  - trả `false`: thời lượng 0ms; thiếu `showPopover` hay `getAnimations`; `real` không nối vào trang; không có `frame` mà `real` không `:popover-open`, không phải `<dialog>` đang mở; `document.visibilityState` là `hidden`; 1501 phần tử (không đếm phần trong `[popover]` đang đóng; 1500 thì chụp); có `iframe`, `video`, `audio`, `object`, `embed` hay thẻ có dấu `-` ngoài `<svg>`; đã có bản sao của `real`;
  - `real` chứa một phần tử khác đã được chụp mà chưa hiện: bản sao của phần tử trong bị bỏ;
  - `showCopy` gọi hai lần chỉ hiện một; `showPopover` ném lỗi thì không sót gì trong DOM; không có animation `flg-leave-` nào thì gỡ ngay; có thì gỡ khi mọi `finished` đã xong **hay bị huỷ**;
  - `dropCopy` gỡ cả bản sao chưa hiện.

- [ ] **Step 2: Viết `leaving.ts`.** Những điều chữ ký và test chưa nói:
  - **Sao:** phần tử không nằm trên đường từ `real` tới một vỏ rỗng thì `cloneNode(true)` cả cụm; phần tử trên đường đó thì sao nông rồi đi vào con. Bản tương ứng của một phần tử tìm bằng đường đi chỉ số con (`childNodes`), nên chỉ những phần tử cần (đang cuộn, `select`, `canvas`, đang có animation) mới phải tìm.
  - **`<canvas>`:** vẽ lại bằng `getContext('2d')?.drawImage` khi rộng và cao khác 0.
  - **Đóng giữa lúc mở:** với mỗi animation trong `real.getAnimations({ subtree: true })` mà `effect.pseudoElement` không có, ghi computed `opacity`, `translate`, `scale`, `transform` của `effect.target` vào style nội tuyến của bản tương ứng. Với `<dialog>` đang có animation, ghi `--flg-leaving-backdrop` bằng `opacity` của `::backdrop`.
  - **Có `frame`:** sao nông từng tổ tiên từ `frame` xuống cha của `real`; `frame` ghim rộng cao như trên; bản của `real` là `position: absolute`, `margin: 0`, `left`/`top` theo `offsetLeft`/`offsetTop` tính tới `frame`, rộng cao theo computed. `frame` không cần đang hiện.
  - **Chỗ đặt** (tính lúc hiện) theo phần tử gốc của bản sao, là `frame` nếu có, không thì `real`: nhớ dãy tổ tiên của nó lúc chụp, tới `Document` hay `ShadowRoot`. Đi từ ngoài vào, dừng trước tổ tiên đầu tiên đã rời trang hay có `display: none`. Đi được hết và phần tử gốc còn trong trang thì đặt ngay sau nó; không thì đặt cuối tổ tiên sau cùng còn vẽ.
  - Giữ `role`: `menuItems()` nhận ra mục của menu con nhờ `closest('[role="menu"]')`, nên bản sao của menu con nằm trong menu cha không lẫn vào phím mũi tên.
  - Vị trí cuộn chỉ ghi được sau `showPopover()`.

- [ ] **Step 3: `leaving.css`** (`flg.components`): `[data-flg-leaving] { pointer-events: none; }` và `[data-flg-leaving], [data-flg-leaving] * { user-select: none; }`.

- [ ] **Step 4: Test đỏ rồi viết `Leaving`** (chạy ở React 18 và 19, `takeCopy`/`showCopy`/`dropCopy` được `vi.mock`):

```tsx
it('copies before React changes the panel, and shows the copy in the same commit'); // open true → false
it('copies a panel that is unmounted while open, and shows it after the commit'); // a microtask
it('shows nothing when StrictMode mounts, unmounts and mounts again');
it('does nothing for an update that keeps it open, or opens it');
it('leaves a copy that the browser\'s own close took to that close'); // takeCopy says false: no showCopy
```

  `getSnapshotBeforeUpdate`: `prev.open && !this.props.open` → trả kết quả của `takeCopy`; `componentDidUpdate`: `showCopy` chỉ khi kết quả đó là `true` (khi trình duyệt tự đóng, commit này có thể tới trước khung hình kế tiếp, và hiện sớm thì bị từ chối); `componentWillUnmount`: chụp, và chỉ khi được `true` mới `queueMicrotask(showCopy)`; `componentDidMount`: `dropCopy`. Test đầu đọc `textContent` của khung ngay trong mock của `takeCopy`: nội dung cũ còn đủ. `Leaving` **bọc ngoài** khung: đặt làm anh em thì lúc gỡ, khung đã rời trang trước.

- [ ] **Step 5: `preview.tsx`:** `configure({ defaultIgnore: 'script, style, [data-flg-leaving], [data-flg-leaving] *' })` từ `storybook/test`; `parameters.a11y.context = { exclude: ['[data-flg-leaving]'] }` (chữ đang mờ đi không đo tương phản, spec §4).

- [ ] **Step 6: Chạy** hai file test ở 18 và 19, `pnpm typecheck`. Expected: PASS. **Commit** `feat: fade out a copy of what closes`

### Task 2: Đóng các ô nổi

**Files:**
- Modify: `src/internal/use-popover.ts`, `src/styles/components/floating.css`; bọc khung bằng `<Leaving>` trong `popover/Popover.tsx`, `menu/MenuPanel.tsx`, `select/Select.tsx`, `combobox/Combobox.tsx`, `time-picker/TimePicker.tsx`, `date-picker/DatePicker.tsx`, `date-time-picker/DateTimePicker.tsx`, `date-range-picker/DateRangePicker.tsx`, `month-picker/MonthPicker.tsx`, `data-grid/parts/DateRangeFilter.tsx`, `data-grid/parts/FilterPopover.tsx`, `nav/Nav.tsx` (flyout), `tooltip/Tooltip.tsx`
- Test: `src/internal/use-popover.test.tsx`, `src/docs/MotionLeaving.stories.tsx` (mới, `Foundation/Motion leaving`, tag `no-visual`)

**Interfaces:**
- Consumes: Task 1. `<Leaving of={contentRef} open={open}>` với đúng `open` đã đưa cho `usePopover`; ở `Nav.tsx` là `flyout.open`.
- Produces: helper trong file story mới: `leavingOf(kind: string): HTMLElement | null` (bản sao đang hiện theo lớp) và `holdLeaving(copy, time): Promise<Animation[]>`; Task 3–5 dùng lại.

- [ ] **Step 1: Unit test đỏ** (`use-popover.test.tsx`): `beforetoggle` về `closed` khi `open` còn `true` gọi `takeCopy` **trước** `restoreFocusTo`, và `showCopy` trong `requestAnimationFrame` kế tiếp; khi `open` đã `false` thì không gọi; `dropCopy` chạy trước mỗi `showPopover()`.

- [ ] **Step 2: `use-popover.ts`** theo test. Cha có kiểm soát mà giữ `open` thì khung mở lại và bản sao bị bỏ, nhờ `dropCopy`.

- [ ] **Step 3: CSS** trong `floating.css`, sau rule mở:

```css
:is(.flg-popover, .flg-tooltip, .flg-menu, .flg-date-picker-popup)[data-flg-leaving]:popover-open {
  animation: flg-leave-float var(--flg-float-leave) var(--flg-ease-exit) forwards;
}
@keyframes flg-leave-float {
  to {
    opacity: 0;
    translate: calc(var(--flg-float-x) * var(--flg-float-shift))
      calc(var(--flg-float-y) * var(--flg-float-shift));
    scale: var(--flg-float-scale);
  }
}
```

  `--flg-float-leave: var(--flg-duration-exit)` khai cạnh các biến khác. Tooltip: `--flg-float-leave: var(--flg-duration-fast)`, và `.flg-tooltip[data-flg-leaving] { --flg-float-shift: 0px; }` (chỉ mờ).

- [ ] **Step 4: Story** (`--flg-duration-exit: 10s`, tooltip thêm `--flg-duration-fast: 10s`, hai mức):
  - `PanelsLeaveTowardsTheirTrigger`: DropdownMenu mở xuống, một menu bị lật lên, ContextMenu, Popover, Select, Combobox, DatePicker, TimePicker, flyout của Nav ở dạng rail, popup lọc của DataGrid: sau khi đóng, phần tử thật hết `:popover-open` và focus đã về nút **trong khi** bản sao còn chạy; tại `currentTime = 10000` bản sao có `opacity` `0`, `scale` `0.92` / `0.8`, và `translate` `0px -7px` / `0px -15px` khi mở xuống (lật lên: dương; flyout: `-7px` / `-15px`); `getBoundingClientRect` của bản sao lúc `currentTime = 0` bằng của phần tử thật trước khi đóng (sai ≤ 0,1px); `finish()` thì bản sao rời DOM.
  - `TooltipOnlyFadesOut`: `translate` và `scale` là `none` ở cuối.
  - `OnlyTheOutermostLeaves`: menu có menu con đang mở, bấm ra ngoài: đúng một `[data-flg-leaving]`, là menu ngoài.
  - `NoEmptyFrame` (thời lượng thật, bấm chuột thật ra ngoài và phím Esc thật): ghi trong callback của một `ResizeObserver` trên một phần tử đổi cỡ mỗi khung hình (nó chạy sau mọi `requestAnimationFrame` và trước khi vẽ); không khung hình nào từ lúc đóng tới lúc bản sao bị gỡ mà cả thật lẫn bản sao đều không hiện.
  - `PressThroughTheCopy` (Review Focus 1): menu phủ lên một nút; đóng bằng Esc, giữ bản sao ở `currentTime = 0`, bấm chuột thật vào nút dưới nó: `onClick` chạy đúng một lần.
  - `ClosedWhileItOpens`: dừng phần mở ở `currentTime = 60`, đóng: `opacity` và `scale` của bản sao ở `currentTime = 0` bằng giá trị đang vẽ.
  - `ReopenedTakesTheCopyOff`: đóng, mở lại: không còn `[data-flg-leaving]`.
  - `ReducedMotionLeavesNothing` (tag `reduced-motion`, theo mẫu `emulated-media` của `AlwaysOn`): đóng menu và Tooltip, không có `[data-flg-leaving]` ở lần đọc nào.

- [ ] **Step 5: Chạy** unit của các thư mục đã sửa (18 và 19); story file mới, `Motion.stories.tsx` và thư mục của mười ba component trên ở ba engine. Expected: PASS. **Commit** `feat: fade menus, popovers and pickers out as they close`

### Task 3: Đóng Dialog và Drawer

**Files:**
- Modify: `src/components/dialog/modal.tsx`, `src/styles/components/dialog.css`
- Test: `src/components/dialog/Dialog.test.tsx`, `src/docs/MotionLeaving.stories.tsx`

**Interfaces:**
- Consumes: Task 1, helper của Task 2.

- [ ] **Step 1: `modal.tsx`.** Bọc `<dialog>` bằng `<Leaving of={dialogRef} open={ctx.open}>`. `dropCopy(dialog)` ngay trước `showModal()`. Nghe `beforetoggle` về `closed` khi `latest.current.open` còn `true` (`<form method="dialog">`, Esc lặp của Chromium): chụp, hiện ở `requestAnimationFrame`. Ba engine đều bắn sự kiện này cho `close()`. Unit test: `form method="dialog"` gọi `takeCopy` khi nội dung còn đủ; đóng bằng state thì `takeCopy` chỉ được gọi từ `Leaving`.

- [ ] **Step 2: CSS.** Các rule bố cục `.flg-dialog[open]` và `.flg-dialog[data-kind='drawer'][open]` nhận `:is([open], [data-flg-leaving])`; `@starting-style` giữ `[open]`. Trong bản sao: `transition: none` cho khung con và `::backdrop`; `::backdrop` có `opacity: var(--flg-leaving-backdrop, 1)` và `flg-leave-fade`; `.flg-dialog-panel` có `flg-leave-dialog` tới `opacity: 0; transform: translateY(calc(1.5 * var(--flg-motion-shift))) scale(var(--flg-motion-scale))`; `.flg-drawer-panel` có một keyframe cho mỗi `data-side`, tới đúng `transform` trong `@starting-style` của mép đó, không mờ. Tất cả `var(--flg-duration-exit) var(--flg-ease-exit) forwards`. `translate` và `scale` của Dialog kéo được không bị đụng. Sửa câu "there is no exit animation yet".

- [ ] **Step 3: Story** (`--flg-duration-exit: 10s`, hai mức):
  - `DialogLeaves`: Dialog thường, và Dialog `movable` đã kéo 40px: cuối cùng `transform` là `matrix(0.92, 0, 0, 0.92, 0, 21)` / `matrix(0.8, 0, 0, 0.8, 0, 45)`, `opacity` `0`, `::backdrop` `0`; chỗ kéo giữ nguyên; `<dialog>` đã đóng, khoá cuộn đã nhả và focus đã về nút khi bản sao còn chạy.
  - `DrawerLeavesByItsEdge`: bốn mép; `opacity` của khung là `1` suốt.
  - `CopyKeepsWhatWasTyped`: chữ đang gõ, radio đang chọn, vùng đã cuộn, checkbox lưng chừng thấy trong bản sao; radio cùng `name` ở **ngoài** Dialog giữ dấu chọn.
  - `ClosedMenusStayClosed`: Dialog có DropdownMenu, Tooltip và một Select 1500 mục đang đóng: vẫn có bản sao, và không `.flg-menu-item` nào của bản sao có `getClientRects()`.
  - `ReopenedAtOnce` (Review Focus 2): gõ chữ, đóng, mở lại trong cùng khung hình: không còn `[data-flg-leaving]`, ô nhập trống.
  - `UnmountedWhileOpen` (Review Focus 3): `{editing && <div><Dialog open>…</Dialog></div>}`, bỏ cả cụm: bản sao hiện dưới tổ tiên còn lại, hết giờ thì không còn; `console.error` không được gọi.
  - `NestedDialogsLeaveAsOne`: đóng Dialog ngoài khi Dialog trong đang mở: một bản sao.

- [ ] **Step 4: Chạy** unit `dialog`, `drawer` (18 và 19); story `dialog`, `drawer`, `toast`, `MotionLeaving.stories.tsx`, `Motion.stories.tsx`, `kanban/KanbanMoving.stories.tsx`, `data-grid/DataGridEditing.stories.tsx` ở ba engine. Expected: PASS. **Commit** `feat: fade dialogs and drawers out as they close`

### Task 4: Sidebar trượt của AppShell trượt ra

**Files:**
- Modify: `src/components/app-shell/use-sheet.ts`, `AppShell.tsx`, `app-shell-context.ts`, `scripts/lib/app-shell-css.ts` (rồi `pnpm gen:theme`)
- Test: `src/components/app-shell/AppShellDrawer.test.tsx`, `scripts/lib/app-shell-css.test.ts`, `src/components/app-shell/AppShell.stories.tsx`

**Interfaces:**
- Produces: `Sheet.closing: boolean` và `AppShellContextValue.closing: boolean`: sheet đã đóng nhưng còn đang trượt ra. Gốc có `data-closing`.

- [ ] **Step 1: Unit test đỏ:** với `getAnimations` giả trả một animation chưa xong, đóng sheet: `data-open` mất và `data-closing` có, sidebar `inert`, không còn `role="dialog"`, nút đóng và lớp phủ còn trong DOM, focus đã về nút mở; animation xong thì cả ba hết và `inert` được trả. Không có `getAnimations` (jsdom hôm nay): mọi thứ hết ngay trong lần đóng, test cũ không đổi. Cửa sổ rộng ra lúc đang đóng: `closing` tắt ngay, sidebar không `inert`.

- [ ] **Step 2: `use-sheet.ts`:** `closing` là state, đặt ngay trong render khi `modal` đổi từ `true` sang `false` mà cửa sổ còn hẹp, để cùng commit với việc mất `data-open`. Một layout effect theo `closing`: đặt `inert` cho sidebar, đọc `sidebar.getAnimations()` (nó làm transition bắt đầu); rỗng thì tắt `closing` ngay (đây cũng là đường của 0ms), không thì tắt khi mọi `finished` xong hay bị huỷ. Effect trả focus chạy trước nó, không sửa.

- [ ] **Step 3: `AppShell.tsx`:** `data-closing={dataAttr(closing)}`; lớp phủ và nút đóng vẽ khi `modal || closing`; `role` và `aria-label` chỉ khi `modal`.

- [ ] **Step 4: CSS sinh ra:** `sheetRules` dùng `:is([data-open], [data-closing])` thay `[data-open]`; thêm cho `[data-closing]`: sidebar `translate: -100% 0`, lớp phủ `opacity: 0; pointer-events: none`, cả hai `transition-duration: var(--flg-duration-exit)`, `transition-timing-function: var(--flg-ease-exit)`. `@starting-style` giữ `[data-open]`. Sửa câu "neither is animated out".

- [ ] **Step 5: Story** `SheetSlidesOut` (390×800, `--flg-duration-exit: 10s`, `no-visual`): giữa chừng sidebar có `translate` giữa `-100%` và 0 và lớp phủ mờ một phần; mở lại: vị trí không nhảy quá 1px, và sheet mở hẳn. **Chạy** unit `app-shell` (18, 19), scripts, story `app-shell`, `nav`, `src/docs/AppShellExample.stories.tsx` ở ba engine. Expected: PASS. **Commit** `feat(app-shell): slide the sheet out as it closes`

### Task 5: Toast trượt ra, các toast khác dồn chỗ

**Files:**
- Create: `src/internal/list-motion.tsx`
- Modify: `src/internal/motion.ts`, `src/components/toast/Toaster.tsx`, `src/styles/components/toast.css`
- Test: `src/internal/list-motion.test.tsx`, `src/components/toast/Toaster.test.tsx`, `src/docs/MotionLeaving.stories.tsx`

**Interfaces:**
- Consumes: `takeCopy(row, frame)`, `showCopy` (Task 1); `play` (Plan A).
- Produces (Plan C mở rộng cho List, Timeline, DataGrid, Kanban):

```ts
// list-motion.tsx
export type Places = Map<HTMLElement, { x: number; y: number }>;
/** The middle of each row as it is drawn now, in the window. */
export function placesOf(rows: Iterable<HTMLElement>): Places;
/** Slides a row that is elsewhere now from where it was drawn; under half a pixel it stays. */
export function glide(row: HTMLElement, places: Places): void;
```

- [ ] **Step 1: Unit test đỏ** cho `glide`: từ giữa ô (100, 40) sang (100, 91), `translate` hiện tại `none`: gọi `play` với `[{ translate: '0px -51px' }, { translate: '0 0' }]`, nhịp `spring`; đang có `translate: 0px 14px` thì điểm đầu là `0px -37px` (cộng phần đang dịch, vì animation này thay chỗ transition của toast đang trượt vào); lệch 0,4px thì không gọi.

- [ ] **Step 2: `Toaster.tsx`.** Một class component trong file, bọc `<ol>`: `getSnapshotBeforeUpdate` ghi `placesOf` các toast đang vẽ và `takeCopy(toast, region)` cho toast **đã rời store** (`state.toasts` không còn id đó); `componentDidUpdate` gọi `showCopy` và `glide` cho toast còn lại. Vùng toast là phần tử khác so với commit trước (dời vào hay ra khỏi Dialog) thì không làm gì cả hai. Toaster bị gỡ: không bản sao.

- [ ] **Step 3: CSS:** `.flg-toaster[data-flg-leaving] .flg-toast { transition: none; animation: flg-leave-toast var(--flg-duration-exit) var(--flg-ease-exit) forwards; }`, keyframe tới `opacity: 0; translate: calc(3 * var(--flg-motion-shift) * var(--flg-toast-leave, 1)) 0`; vùng `[data-position$='left']` đặt `--flg-toast-leave: -1`.

- [ ] **Step 4: Story** (`--flg-duration-exit: 10s; --flg-duration-normal: 10s`, hai mức):
  - `ToastLeavesSideways`: ba toast, đóng toast giữa: bản sao đúng chỗ cũ (≤ 0,5px) ở `currentTime = 0`, cuối cùng `translate` `42px` / `90px`, vùng `bottom-left` là số âm; toast còn lại lúc bắt đầu đứng đúng chỗ cũ rồi trượt về chỗ mới; focus sang toast kế như trước.
  - `ToastsStayWhenTheRegionMoves`: có hai toast, mở rồi đóng một Dialog: không `[data-flg-leaving]` nào chứa `.flg-toast`, không toast nào có animation `translate`.

- [ ] **Step 5: Chạy** unit `toast`, `list-motion` (18, 19), story `toast`, `MotionLeaving.stories.tsx`, `Motion.stories.tsx` ở ba engine. Expected: PASS. **Commit** `feat(toast): slide out, and close the gap`

### Task 6: Dấu chọn trượt

**Files:**
- Create: `src/internal/sliding-mark.ts`
- Modify: `src/components/tabs/Tabs.tsx`, `src/styles/components/tabs.css`, `src/components/segmented-control/SegmentedControl.tsx`, `src/styles/components/segmented-control.css`
- Test: `src/internal/sliding-mark.test.ts`, `src/docs/MotionSelection.stories.tsx` (mới, tag `no-visual`)

**Interfaces:**
- Consumes: `play` của `motion.ts`.
- Produces:

```ts
export interface SlidingMark {
  /** Slides the mark from the item that had it to the one that has it now. `bar`: the `::after` of
   *  the item; `fill`: its background, on an element put first in the track meanwhile. */
  slide(from: HTMLElement, to: HTMLElement, look: 'bar' | 'fill'): void;
  /** Ends it at once and takes off what it added. */
  end(): void;
}
export function createSlidingMark(track: HTMLElement): SlidingMark;
```

- [ ] **Step 1: Unit test đỏ:** ô của mục tính bằng `offsetLeft/Top/Width/Height`; `bar` ngang gọi `to.animate` với `pseudoElement: '::after'`, khung đầu `{ translate: '-144px 0px', width: '32px' }`; đang trượt mà gọi tiếp thì điểm đầu là ô nội suy theo `effect.getComputedTiming().progress` của lần trước (Review Focus 4); `fill` thêm đúng một phần tử `aria-hidden`, là con đầu của khung, và đặt `data-sliding`; xong hay `end()` thì cả hai hết; không làm gì khi `from`/`to` khác khung, một trong hai rộng 0, hay `play` trả `null`.

- [ ] **Step 2: Viết `sliding-mark.ts`.**
  - `bar`: ô của vạch là `left`, `top`, `width`, `height` đã tính của `::after` trên `to`; vạch cũ lấy cùng khoảng lùi trên `from`. Ngang chạy `translate` và `width`, dọc (`aria-orientation="vertical"`) chạy `translate` và `height`. Nhịp `spring`.
  - `fill`: phần tử ngoài `.flg-sliding-mark` (`position: absolute; inset: 0; overflow: clip; border-radius: inherit; pointer-events: none`), phần tử trong ở ô của `to`, chép `background-color`, `background-image`, `border-radius` đã tính của `to`, và `box-shadow` khi `to` không `:focus-visible` (vòng focus cũng là shadow, không được trượt theo). Khung cuộn được (`data-overflow`): phần tử ngoài rộng bằng `scrollWidth`.

- [ ] **Step 3: CSS.** `[data-sliding]` trên khung: `position: relative`; mục đang chọn `background: none`, và `box-shadow: none` khi không `:focus-visible`, đặt trong `@media (forced-colors: none)`; `@media (forced-colors: active) { .flg-sliding-mark { display: none; } }`. Chữ của `.flg-tabs-trigger` và `.flg-segmented-item` có `transition: color var(--flg-duration-fast) var(--flg-ease)` như mockup. `.flg-tabs[data-sliding] { overflow-x: clip; }`, dọc thì `overflow-y: clip`.

- [ ] **Step 4: Tabs.** Trong layout effect theo `ctx.value` của `TabsList`, sau `look(…)`: tab cũ theo giá trị trước, tab mới theo giá trị nay. `underline` dùng `bar`, hai kiểu kia `fill`. Rồi khung nội dung (theo `aria-controls` của tab mới, tìm trong `getRootNode()`) chạy `play(panel, [{ opacity: 0, translate: … }, { translate: '0 0' }], { easing: 'spring' })` từ `±1.6 × --flg-motion-shift`, dương khi tab mới đứng sau tab cũ; `closest('.flg-tabs')` có `data-sliding` cho tới khi lần trượt sau cùng xong (lần trước bị ngắt không được gỡ nó). Không có tab cũ: không chạy gì. `overflows()` và phần theo dõi cỡ bỏ qua `.flg-sliding-mark`.

- [ ] **Step 5: SegmentedControl.** Nhớ mục đang chọn (cha của `input.flg-segmented-input:checked`). So lại: layout effect theo `value`; sự kiện `change` khi không có `value`; sau form reset. Khác và mục cũ còn trong khung thì `slide(…, 'fill')`. Có `value` mà cha không đổi thì không trượt.

- [ ] **Step 6: Story** (`--flg-duration-normal: 10s`, hai mức):
  - `TabBarSlides`: ngang và dọc: lúc `currentTime = 0` vạch nằm đúng dưới tab cũ (translate, width), cuối cùng đúng dưới tab mới; `ArrowRight` hai lần liền: điểm đầu của lần hai bằng chỗ đang vẽ (≤ 0,5px).
  - `FillSlidesUnderTheLabels`: `segmented`, `pill`, SegmentedControl có và không có `value`: phần tử tạm là con đầu; `elementFromPoint` giữa mục cũ không phải phần tử tạm; mục mới giữ vòng focus khi chọn bằng phím; xong thì HTML của khung giống hệt trước khi trượt, trừ mục đang chọn.
  - `ContentComesFromTheSideOfItsTab`: sang phải `translate` đầu là `22.4px` / `48px`, sang trái là số âm; `overflow-x` của `.flg-tabs` là `clip` trong lúc chạy và `visible` sau đó; một Dialog bọc ngoài không có thanh cuộn ngang ở khung hình nào; lần hiện đầu không có animation.
  - `NoScrollbarFromTheOvershoot`: SegmentedControl sát mép phải, mức Sống động, đọc ở đỉnh nảy: `scrollWidth` của trang không đổi.

- [ ] **Step 7: Chạy** unit `tabs`, `segmented-control`, `sliding-mark` (18, 19); story `tabs`, `segmented-control`, `MotionSelection.stories.tsx` ở ba engine. Expected: PASS. **Commit** `feat: slide the mark of the selected tab and segment`

### Task 7: Mở gập

**Files:**
- Create: `src/internal/use-fold.ts`
- Modify: `src/internal/motion.ts`, `src/components/nav/Nav.tsx`, `src/styles/components/nav.css`, `src/components/accordion/Accordion.tsx`, `src/styles/components/accordion.css`, `src/components/data-grid/parts/Body.tsx`
- Test: `src/internal/use-fold.test.tsx`, `src/components/accordion/Accordion.test.tsx`, `src/docs/MotionSelection.stories.tsx`

**Interfaces:**
- Produces: `play(…, { easing })` nhận thêm `'ease'` (đọc `--flg-ease`). `useFold(ref: RefObject<HTMLElement | null>, open: boolean, enabled: boolean): void`: chạy chiều cao của một khối mà React ẩn bằng `hidden`.

- [ ] **Step 1: Unit test đỏ** cho `useFold`: lần hiện đầu không chạy; mở chạy từ `0px` tới chiều cao đo; gập thì khối hết `hidden`, có `data-folding` và `inert`, animation xong thì `hidden` trở lại và hai cái kia hết; đảo chiều giữa chừng bắt đầu từ `offsetHeight` đang có (Review Focus 5); `play` trả `null`: `hidden` như React đặt, không thuộc tính nào; `enabled` tắt giữa chừng hay bị gỡ: kết thúc ngay với `hidden` theo React.

- [ ] **Step 2: Viết `useFold`** và gọi trong `NavGroup` với `enabled = !rail`. Keyframe chạy `height` cùng `marginTop`, `paddingTop` từ `0px`. CSS: `.flg-nav-sub[data-folding] { box-sizing: border-box; overflow-y: clip; margin-top: -6px; padding-top: 8px; }`: đầu đoạn kẻ nối với nút nằm trên khối 5px, không được cắt mất. Chevron của nhóm đổi sang `--flg-duration-normal`.

- [ ] **Step 3: Accordion ở engine không có `interpolate-size`** (hôm nay Firefox và Safari). `AccordionItem` được bọc bằng một class component nội bộ đọc trước commit; không làm gì khi `CSS.supports('interpolate-size', 'allow-keywords')`, khi không có `selector(::details-content)`, hay khi thời lượng 0ms. CSS: `.flg-accordion-item[open]::details-content { block-size: var(--flg-accordion-height, auto); }` và `.flg-accordion-item[data-measuring]::details-content { transition: none; }`. Trình tự đã thử:
  1. Trước commit: `now` = cao của `<details>` trừ cao của `<summary>`; ghi `--flg-accordion-height: {now}px` và đọc bố cục.
  2. Sau commit, đang mở: đặt `data-measuring`, gỡ biến, đọc chiều cao đầy đủ `full` (transition của `content-visibility` còn chạy thì đo ra 0), ghi lại `now`, đọc bố cục, gỡ `data-measuring`, đọc bố cục, ghi `full`.
  3. Gỡ biến sau thời lượng + 100ms bằng `setTimeout` (trình duyệt không báo `transitionend` cho `::details-content`); đổi chiều hay bị gỡ thì huỷ hẹn giờ. Sau commit đang đóng: không ghi gì thêm.

- [ ] **Step 4: Hàng chi tiết của DataGrid.** Khoá vừa được thêm vào `expandedRows` ở chính commit đó, tối đa 8: `play(content, [{ opacity: 0, translate: '0 calc(-1 * var(--flg-motion-shift))' }, { translate: '0 0' }], { easing: 'spring' })` trên `.flg-data-grid-detail-content`. Lần hiện đầu, sang trang, cuộn bảng ảo hoá: không chạy. Đóng: biến mất ngay.

- [ ] **Step 5: Story** (`--flg-duration-normal: 10s`):
  - `NavGroupFolds`: mở và gập, đảo chiều giữa chừng không nhảy quá 1px; đang gập thì Tab bỏ qua các link; xong thì `hidden`; mức Sống động không khung nào cao hơn nội dung.
  - `AccordionFolds` (thời lượng thật, ghi chiều cao mỗi khung hình): ở cả ba engine có nhiều hơn 3 chiều cao khác nhau giữa 0 và đầy đủ, đi một chiều; xong thì thêm nội dung làm mục cao lên; Accordion `single`: mục cũ gập trong lúc mục mới mở.
  - `DetailRowSlidesIn`: mở một chi tiết có animation, sang trang và về lại thì không.

- [ ] **Step 6: Chạy** unit `nav`, `accordion`, `data-grid`, `use-fold` (18, 19); story `nav`, `accordion`, `app-shell`, `data-grid/DataGridGrouping.stories.tsx`, `MotionSelection.stories.tsx` ở ba engine. Expected: PASS. **Commit** `feat: fold navigation groups and accordions by their height`

### Task 8: Docs, quét lại mọi story, số đo

**Files:**
- Modify: `src/docs/Theming.mdx`, `src/docs/Accessibility.mdx`, `src/components/accordion/Accordion.mdx`, `.size-limit.json`, story còn vướng bản sao

- [ ] **Step 1: Theming.mdx**, mục Motion: đoạn "If your app turned motion off by setting both durations to `0ms`" đổi thành ba thời lượng, thêm `--flg-duration-exit: 0ms`. Thêm mục con **"What closes leaves a copy"**: phần tử thật đóng ngay, bản sao `[data-flg-leaving]` ở lại 0,2 giây, `inert` và ẩn với trình đọc màn hình; CSS đếm con (`:last-child`) trên chỗ chứa overlay thì loại nó ra; khung quá 1500 phần tử hay có `iframe`, video, custom element thì biến mất ngay; và mẹo cho test chạy trong trình duyệt:

```js
configure({ defaultIgnore: 'script, style, [data-flg-leaving], [data-flg-leaving] *' });
```

- [ ] **Step 2:** Accordion.mdx: chiều cao chạy ở mọi trình duyệt có `::details-content`. Accessibility.mdx: một câu: bản sao không có trong cây trợ năng, focus về ngay khi đóng.

- [ ] **Step 3: Quét.** Mọi thư mục story chưa chạy ở Task 2–7 ở Chromium; `data-grid`, `kanban`, `inline-edit`, `user-menu`, `form` examples, `src/docs` thêm Firefox và WebKit; mọi thư mục có overlay một lần `storybook-dark` Chromium. Story đỏ: tìm nguyên nhân gốc trong lib trước khi sửa story.

- [ ] **Step 4: Số đo:** `pnpm build && pnpm size:record`; ghi số tăng vào ledger. "JS (Button)" không được tăng. Tăng quá 4 500 B ở "JS (all exports)", 3 000 B ở "JS (DataGrid)" hay 900 B ở `styles.css` thì dừng và tìm lý do.

- [ ] **Step 5: Commit** `docs: describe what closing overlays leave`, `test: look past the copy of a closed overlay`, `chore: record size limits`

### Kiểm tra cuối

1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. `pnpm vitest run --project unit --maxWorkers=3`, rồi `unit-react18`, rồi `scripts`.
3. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm build-storybook && pnpm check:docs-tables`
4. `git diff --stat "$(git merge-base HEAD main)" -- tests/visual/__screenshots__ src/index.ts package.json` rỗng.
5. `grep -rn "matchMedia" src --include=*.ts --include=*.tsx | grep -v "stories\|test"` không có dòng nào nói về `reduced-motion`.

### Bước của controller

1. **Hình lúc đứng yên:** dùng lại kịch bản của `p10a` chụp mọi story có ảnh chuẩn từ `storybook-before` và bản mới, cùng máy, Chromium, light và dark, rồi so từng byte. Mỗi ảnh khác là một lỗi phải giải thích trước khi hỏi push.
2. **Thời gian chụp** (spec §3.8): Dialog 300 phần tử trong bản dựng Storybook, trung vị 9 lần, Chromium: ≤ 4 ms cho `takeCopy` cộng `showCopy`. Bản thử đo được 2,2 ms. Ghi vào PR cùng số của Firefox, WebKit.
3. **Xem chuyển động thật:** quay khung hình đóng menu, Dialog, Drawer, Toast, đổi tab, gập nhóm Nav ở hai mức, đặt cạnh mockup. Xem riêng một thẻ kính nằm trong khung tab: lúc nội dung đang mờ dần, trình duyệt có thể tạm bỏ hiệu ứng làm mờ nền của thẻ; nếu mắt thường thấy nháy thì khung nội dung chỉ trượt, không mờ, và hỏi chủ dự án vì khác mockup. Xem cả bóng của thẻ ở hai mép khung tab, vì `overflow-x: clip` cắt nó trong lúc trượt.
4. Hỏi chủ dự án có push và mở PR không. Mô tả PR nêu: các điểm "Claude chốt", số đo, số size-limit, những gì chưa kiểm (Safari 17.4 thật, Remote Desktop), và cách tự xem bằng mục Motion trên thanh công cụ.
