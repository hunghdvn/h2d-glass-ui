# h2d-glass-ui giai đoạn 10, Plan C: danh sách, bảng, Kanban, số chạy, docs, 0.9.0: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Dòng của List, Timeline, DataGrid và thẻ Kanban trượt khi thêm, xoá, đổi chỗ; số của Stat chạy tới giá trị mới; ứng dụng có lớp `flg-motion-enter` cho nội dung của mình; có trang docs Motion và changeset `0.9.0`.

**Architecture:** Một class component nội bộ (`ListMotion`) ghi chỗ của các dòng ngay trước khi React đổi DOM, rồi so lại sau commit và chạy Web Animations trên chính các dòng (`translate`, `opacity`, `clip-path`). Dòng bị xoá là chính phần tử React vừa gỡ, đặt vào một vỏ rỗng cạnh danh sách. List và Stat vẫn là Server Component: chỉ thẻ `<ul>` và con số do component client nội bộ vẽ. JavaScript đọc thời lượng từ token; 0ms là không làm gì.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, CSS trong cascade layer, Vitest 5 (jsdom; Storybook 10.6.1 browser mode với Playwright 1.63), size-limit 14.1, Next 16.3 (fixture).

**Spec:** `docs/superpowers/specs/2026-12-26-h2d-glass-ui-phase-10-design.md` (chủ dự án duyệt 2026-12-26). Plan C làm §3.6, hai mục cuối của §3.7, §3.8, và phần còn lại của §5, §6, §8. Mockup: `docs/superpowers/specs/mockups/phase-10-motion.html` (`enter`, `grow`, `shrink`, `settle`).

## Claude chốt khi viết plan

Đã thử trên Chromium 153, Firefox 155, WebKit 26.6 với List, DataGrid, Kanban thật của thư viện (`.superpowers/phase-10/spike/planc/`; `draft.tsx`, `boards.jsx`, `stat-number.tsx` là bản nháp tham khảo, không phải mã để chép). Chỗ nào khác chữ của spec thì spec đã được sửa cùng commit với kế hoạch này.

1. **Dòng vào và ra được cắt dần theo mép dưới** (`clip-path`), đúng như mockup gập chiều cao. Chỉ mờ và trượt thì chữ của hai dòng chồng lên nhau khoảng 150 ms. Lề âm 24px giữ bóng của thẻ.
2. **Dòng bị xoá là chính phần tử React đã gỡ**, không phải bản chép: giữ nguyên giá trị ô nhập, vị trí cuộn và hình vẽ `canvas`, và không phải chép trước mỗi commit.
3. **Vỏ của dòng bị xoá không được làm bố cục nhích.** `space-y` của Tailwind 4 thêm lề cho phần tử không còn đứng cuối. Đặt vỏ sau danh sách rồi đo; nhích thì thử đặt trước; vẫn nhích thì bỏ vỏ, các dòng khác vẫn dồn lại.
4. **Chỉ chạy khi có dòng thay đổi trong phần đang thấy**, và chỉ dòng đang thấy mới chạy, tối đa 60. Thêm một dòng phía trên chỗ đang đọc thì không có gì rung.
5. **Cuộn:** các dòng xuất phát từ chỗ cũ trong khung bao gần nhất đã cuộn trong commit đó (trình duyệt giữ chỗ đang đọc khi thứ phía trên đổi chiều cao, hay lùi lại ở cuối trang); các dòng đi ngay cùng khung đó, theo mép trên hay mép dưới của nó, mép nào xê dịch ít hơn trong cửa sổ: thông báo hiện ra phía trên đẩy cả khung đi thì hai mép đi như nhau; khung lấp phần còn lại của một cột thì chỉ mép trên đi, và các dòng ở cuối khung đứng yên. Khung đó là trang thì tính theo cửa sổ; không khung nào cuộn thì các dòng đi cùng danh sách, xuất phát từ chỗ cũ trong danh sách. Danh sách tự cuộn cũng là một khung như vậy, và là khung gần nhất; những gì bao ngoài một khung `sticky` hay `fixed` thì không tính. Trong lúc trượt, mọi khung cuộn bao quanh danh sách và cả trang tắt neo cuộn, chỉ trên Firefox (nó bù hai lần, lệch 52px; Chromium và WebKit không bù cho chuyển động, tắt ở đó chỉ làm mất chỗ đang đọc). Riêng khung cuộn gần nhất ẩn thanh cuộn dọc nếu nội dung vừa khít (Chromium lóe thanh 15px).
6. **Các dòng về chỗ nghỉ trước khi component tự cuộn.** Giữ Ctrl+Shift+↓ trên DataGrid mà không làm vậy thì hàng nằm lệch khỏi khung 13–26px.
7. **Danh sách bị thay hết** (không dòng nào ở lại, có cả dòng vào và dòng ra) là danh sách khác, như sang trang: không chạy gì.
8. **Số chạy** làm tròn theo số chữ số thập phân nhiều hơn của giá trị đầu và cuối; kiểu phần trăm ít nhất hai. Theo chữ cũ của spec, 2,8% → 50% tụt về 0% ở khung hình đầu.
9. **Toast giữ `glide`** của Plan B: các toast phải chờ toast kia ra hẳn, khác nhịp của danh sách.
10. **Phần client của List khoảng 2,8 kB**, không phải dưới 2 kB như §8 của spec: các điểm 1, 3, 4, 5 cần chừng đó. Claude đề nghị nâng mức của List lên 3 kB thay vì bắt bật bằng prop, vì mặc định của giai đoạn này là có chuyển động. DataGrid, Kanban, Timeline dùng chung phần đó. Stat 1,1 kB, giữ mức 2 kB. Chủ dự án đồng ý mức 3 kB ngày 2027-01-01.

Giới hạn đã biết, ghi vào PR: List tự đổi nhờ component con (`children` của List không đổi) thì không trượt; khung kính của List `inset` đổi cỡ ngay, chỉ dòng trượt; trang vừa khít cửa sổ có thể lóe thanh cuộn của chính trang; trên Firefox, thứ phía trên đổi chiều cao đúng lúc các dòng đang trượt (0,3 giây) thì chỗ đang đọc bị xê dịch. Danh sách nằm trong một khung cắt phần tràn (hay ngay dưới một tiêu đề), ở cuối một trang lùi lại vì có dòng bị xoá: các dòng ở lại xuất phát từ chỗ cũ trong cửa sổ, nên trong chốc lát các dòng trên cùng bị cắt ở mép khung (hay nằm đè lên tiêu đề), một khoảng bằng chiều cao của các dòng đã xoá.

## Global Constraints

- Worktree `D:/Repositories/h2d-phase-10-spec`, nhánh `feat/phase-10-plan-c` từ `main` `a2f6b6e1`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-10/p10c/progress.md`.
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`; không thêm dependency, kể cả dev; không cài gì.
- **Không ảnh chuẩn nào được đổi.** Story mới viết thẳng `tags: ['no-visual']`, kể cả story viết bằng `...Other`. Không ghi ảnh chuẩn ở máy, không chạy vitest với `-u`.
- **Không đổi hành vi:** focus, bàn phím, sự kiện, thứ tự DOM, tên đọc, HTML lúc đứng yên và HTML từ server. Không prop mới, không export mới từ `src/index.ts`. Thứ công khai mới duy nhất là lớp CSS `flg-motion-enter` và biến `--flg-motion-index`.
- Chế độ giảm chuyển động giống hệt `0.8.0`, trừ khi `<html>` có `data-flg-motion-always`: không vỏ, không thuộc tính tạm.
- Chỉ chạy `translate`, `transform`, `opacity`, `clip-path`. Không bao giờ chạy `backdrop-filter`. JavaScript không bao giờ gọi `matchMedia` cho việc này.
- Mốc trình duyệt Safari 17.4. Không hỗ trợ viết từ phải sang trái.
- Chữ trong repo tiếng Anh, chú thích và MDX gói ở 100 cột; ledger tiếng Việt.
- Test có sẵn không bị nới. Story đỏ: tìm nguyên nhân gốc trong lib trước. Story chỉ vướng vỏ của dòng bị xoá thì thêm `:not([data-flg-leaving])`; không đổi điều nó kiểm.
- Story mới không so mốc giờ: đặt token thời lượng là `10s` trên khung bao, `pause()`, đặt `currentTime`, đọc `getComputedStyle`. Mỗi story mới chạy riêng một mình (`-t`) và trong cả file, ở ba engine.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi `--project unit-react18`. Script: `pnpm vitest run --project scripts --maxWorkers=3`. Không chạy unit cùng lúc với ba trình duyệt.
- Story: một thư mục hay file, một project, một trình duyệt mỗi lần: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw pnpm vitest run --project storybook-light --browser=chromium <đường dẫn>`, rồi `firefox`, `webkit`. "Ba engine" = ba lần đó, chạy song song được. Không chạy cả bộ trong một lệnh.
- Không dùng hay kill cổng 5173, 4173, 5174, 4174. Không chạy `pnpm test:fixtures`; dùng bản chép với cổng 5179, 4179 rồi xoá nó.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Không push, không PR. Không chạy `changeset version` hay `changeset publish`.

## Review Focus

Năm tình huống dễ làm người dùng gặp lỗi nhất; mỗi dòng có test ở task sở hữu nó:

1. Bấm vào một dòng ngay khi danh sách vừa đổi: dòng đang thấy dưới con trỏ nhận click, dòng đang mờ đi không chặn (Task 2).
2. Xoá liền ba dòng trong lúc dòng đầu còn đang trượt: mọi thứ đi tiếp từ chỗ đang vẽ, xong thì DOM sạch (Task 1).
3. Danh sách nằm trong khung cuộn vừa khít, hay đang cuộn tới đáy: không lóe thanh cuộn, không giật (Task 2).
4. Giữ phím dời hàng hay thẻ: hàng còn focus luôn nằm trọn trong khung (Task 4, Task 5).
5. Số của Stat đổi tiếp giữa lúc đang chạy, hay thành `null`: chạy tiếp từ số đang thấy, và trình đọc màn hình chỉ thấy số cuối (Task 6).

---

### Chuẩn bị

- [ ] `pnpm build && pnpm build-storybook`; chép `storybook-static` sang `D:/Repositories/glassmorphism-ui/.superpowers/phase-10/p10c/storybook-before/`; `pnpm exec size-limit --json > D:/Repositories/glassmorphism-ui/.superpowers/phase-10/p10c/size-before.json`.
- [ ] Chạy `KanbanPerf500` và `grid-bench.mjs` (`D:/Repositories/glassmorphism-ui/.superpowers/after-phase-6/grid-perf/`, cổng 6108) trên bản chưa sửa; ghi số và `git rev-parse HEAD` vào ledger. Task 9 so với số này, cùng máy.

### Task 1: Công cụ danh sách

**Files:**
- Modify: `src/internal/list-motion.tsx`, `src/internal/leaving.ts` (xuất phần dọn thuộc tính), `src/styles/components/leaving.css`
- Test: `src/internal/list-motion.test.tsx`, `src/internal/leaving.test.ts`

**Interfaces:**
- Consumes: `msOf` (`motion.ts`), `zoomOf` (`layout-scale.ts`); `STRIPPED`, `CONTROL`, `SHELL`, `UNFIT`, `MOST` của `leaving.ts`.
- Produces (giữ nguyên `placesOf`, `glide` cho Toaster):

```ts
// leaving.ts
/** Makes `el`, which React has taken out of the page for good, a picture of itself: no ids, names or
 *  references, shells emptied. False when it is in the page again, too large, or must not come back. */
export function pictureOf(el: HTMLElement): boolean;

// list-motion.tsx
export interface NotedRows { list: HTMLElement /* and what the module keeps to itself */ }
export interface SlideOptions {
  leaves?: (row: HTMLElement) => boolean;  // a removed row leaves a picture; default: all
  enters?: (row: HTMLElement) => boolean;  // a new row is uncovered; default: all
  fades?: (row: HTMLElement) => boolean;   // a new row fades too; default: all
  order?: 'any' | 'one';                   // 'one': nothing slides when more than one row moved
}
/** Null when nothing will move: 0ms, no Web Animations, over 200 rows, a hidden document. */
export function noteRows(list: HTMLElement, rows: readonly HTMLElement[]): NotedRows | null;
/** Whether other rows, or the same in another order, are there now. Reads no layout. */
export function rowsChanged(noted: NotedRows, rows: readonly HTMLElement[]): boolean;
/** Ends the slides of these rows: what is measured or scrolled next finds them in their places. */
export function restRows(rows: readonly HTMLElement[]): void;
export function slideRows(noted: NotedRows, rows: readonly HTMLElement[], options?: SlideOptions): void;
/** Rows that take the place of a skeleton: fade in and rise, one after another. */
export function enterRows(list: HTMLElement, rows: readonly HTMLElement[]): void;
/** Notes the rows before each commit in which `when` is another value, and slides them after it. */
export class ListMotion extends Component<{
  when: unknown; list: () => HTMLElement | null; rowsOf: (list: HTMLElement) => HTMLElement[];
  options?: SlideOptions; children: ReactNode;
}> {}
```

- [ ] **Step 1: Unit test đỏ** (`fakeAnimations`, `put` của `tests/fake-animations.ts`), với danh sách 5 dòng cao 52px, thời lượng 300 / 180 / 26 ms:
  - Xoá dòng 3: dòng 4, 5 chạy từ `translate: 0px 52px`; vỏ `[data-flg-leaving]` có `aria-hidden="true"`, `inert`, chứa đúng một `<li>` là phần tử React đã gỡ, không còn `id`, `name`; `<li>` đó có hai animation: `clipPath` tới `inset(-24px -24px 100%)` trong 300, và `opacity: 0; translate: calc(2 * var(--flg-motion-shift)) 0` trong 234; cả hai xong thì vỏ mất.
  - Thêm hai dòng: `clipPath` từ `inset(-24px -24px 100%)` và `opacity: 0`, trễ 0 và 26 ms. Đổi chỗ hai dòng: hai dòng trượt, không vỏ.
  - Không gọi `animate` lần nào: lần hiện đầu; 9 dòng ra; 9 dòng vào; 201 dòng; `0ms`; cả danh sách bị thay; dòng đổi nằm ngoài phần đang thấy; `order: 'one'` khi đảo ngược cả danh sách. `order: 'one'` khi một dòng đi từ đầu xuống cuối thì chạy.
  - Xoá tiếp giữa chừng (Review Focus 2): điểm đầu của lần hai là chỗ đang vẽ, không phải chỗ nghỉ; ba lần xoá liền rồi xong hết: không còn `[data-flg-leaving]`, `[data-flg-sliding]`, không animation nào.
  - `scrollTop` của khung bao giảm 52 trong commit: dòng đứng yên trong cửa sổ không trượt.
  - Hai commit trong cùng một lượt chạy (một `setState` trong layout effect): một lần trượt, từ chỗ của lần ghi đầu.
  - `pictureOf`: `false` với `iframe`, custom element, hơn 1500 phần tử, hay phần tử đã vào lại trang; giá trị ô nhập còn nguyên; `<button>` có `form=""`.

- [ ] **Step 2: Viết `ListMotion`.** `getSnapshotBeforeUpdate`: `when` khác và chưa có bản ghi thì `noteRows`. `componentDidUpdate`: không đổi dòng nào thì bỏ bản ghi; có đổi thì `restRows` **ngay**, còn `slideRows` chạy trong `queueMicrotask`. Component con chạy trước layout effect của component bao nó, nên component bao cuộn và lấy focus khi dòng đã ở chỗ nghỉ; microtask vẫn trước lần vẽ kế.

- [ ] **Step 3: Viết `slideRows`.** Đọc hết rồi mới ghi. Thứ tự: đếm và so ngưỡng; đo dòng (so với khung danh sách), vùng thấy (giao của cửa sổ và mọi khung bao có `overflow` khác `visible`), `scrollTop` và hai mép trên, dưới trong cửa sổ của danh sách và từng khung bao; rồi `animate`. Khoảng trượt của một dòng: `chỗ cũ − chỗ mới`, tính trong khung gần nhất có `scrollTop` đổi, kể cả chính danh sách, từ mép xê dịch ít hơn của nó (là trang thì tính trong cửa sổ), tính trong danh sách nếu không khung nào đổi; chia cho `zoomOf`; dưới 0,5px thì bỏ. Dòng mới và đổi chỗ dùng `--flg-duration-normal`, `--flg-ease-spring`, `fill: 'backwards'`.

- [ ] **Step 4: Vỏ của dòng bị xoá.** Bản chép rỗng của danh sách và của mọi phần tử giữa danh sách và dòng (dòng chung cha thì chung vỏ), `position: absolute`, cao 0, không nền, viền, bóng, `backdrop-filter`. Dòng bên trong đặt tuyệt đối ở chỗ cũ, cỡ cũ, và đi theo tới mép trên của dòng còn lại kế sau nó. Vỏ có `clip-path` bằng vùng thấy, vì khung cuộn `position: static` không cắt nó. Animation CSS có hạn trong dòng được kết thúc ngay khi nó vào lại trang. Chọn chỗ đặt theo điểm 3 của "Claude chốt": so cỡ của phần tử cha và ô của danh sách trước và sau.

- [ ] **Step 5: CSS** trong `leaving.css`, thuộc tính gỡ khi mọi animation xong hay bị huỷ, và chỉ bởi lần trượt sau cùng:

```css
@supports (-moz-appearance: none) {
  [data-flg-sliding] { overflow-anchor: none !important; }
}
[data-flg-sliding='fits'] { overflow-y: hidden !important; }
```

  Đặt trên mọi khung cuộn dọc bao quanh danh sách và cả trang (`<html>`), tới hết khung `position: fixed` nếu có; neo cuộn chỉ tắt trên Firefox. `fits` chỉ đặt trên khung gần nhất, không bao giờ trên trang, khi `overflow-y` là `auto` và nội dung vừa khít.

- [ ] **Step 6: Chạy** unit `list-motion`, `leaving`, `toast` (18, 19). Expected: PASS. **Commit** `feat(motion): slide the rows of a list as they come, go and move`

### Task 2: List

**Files:**
- Create: `src/internal/moving-list.tsx` (`'use client'`)
- Modify: `src/components/list/List.tsx`, `scripts/check-use-client.ts` (`CLIENT_MODULES`), `scripts/rsc-probe.mjs`
- Test: `src/components/list/List.test.tsx`, `src/docs/MotionLists.stories.tsx` (mới, `title: 'Foundation/Motion lists'`)

**Interfaces:**
- Consumes: `ListMotion`.
- Produces: `MovingList`, nhận mọi prop của `<ul>`, vẽ đúng một `<ul>`; `ref` là ref của `<ul>`. `when` là `children`; dòng là `[...ul.children]`.

- [ ] **Step 1: Test đỏ:** `List` render trong `react-server`: `check:rsc` thấy tham chiếu client `MovingList` với `className` như cũ và các `ListItem` còn là phần tử `li` từ server; `renderToString` của List giống từng ký tự với bản trước.
- [ ] **Step 2: Viết `MovingList`**, đổi `<ul>` trong `List.tsx` thành nó.
- [ ] **Step 3: Story** (`--flg-duration-normal` và `-exit` là `10s`; hai mức khi có số đo theo token):
  - `RowsMakeRoom`, `RowsCloseUp`, `RowsChangePlaces`: `inset`, `cards`, `plain`; lúc `currentTime = 0` mọi dòng còn lại đứng đúng chỗ cũ (≤ 0,5px, `expectSamePlace`); dòng ra cuối cùng ở `translate` `28px` / `60px`; ở giữa chừng ô thấy được của dòng ra và của dòng kế sau không chồng quá 1px.
  - `RowUnderThePointer` (Review Focus 1): xoá dòng 2 rồi bấm ngay bằng chuột thật vào giữa dòng 3 đang vẽ: `onSelect` của dòng 3 chạy đúng một lần; bấm vào chỗ dòng đang mờ không gọi gì của nó.
  - `InAScroller` (Review Focus 3): khung cao vừa khít: `clientWidth` không đổi ở khung hình nào, cả mức Sống động; khung cuộn tới đáy rồi xoá một dòng: dòng còn lại lúc đầu đứng yên trong cửa sổ, cuối cùng `scrollTop` bằng bản `0ms`; thêm dòng ở trên phần đang thấy: không animation nào.
  - `NothingAroundItMoves`: khung bao có `> :not(:last-child) { margin-block-end: 16px }`, List là con cuối, rồi là con duy nhất: chiều cao khung bao không đổi vì vỏ.
  - `UnderADialog`: xoá dòng khi một Dialog mở: vỏ nằm dưới Dialog (`elementFromPoint`).
  - `ManyAtOnce`: lọc 20 dòng còn 5: không animation, không vỏ.
- [ ] **Step 4: Chạy** unit `list` (18, 19); `pnpm build && pnpm check:use-client && pnpm check:rsc`; story `list`, `MotionLists.stories.tsx`, `src/docs/RecordPageExample.stories.tsx` ở ba engine. Expected: PASS. **Commit** `feat(list): slide rows as they come, go and move`

### Task 3: Timeline

**Files:**
- Modify: `src/components/timeline/Timeline.tsx`
- Test: `src/components/timeline/Timeline.test.tsx`, `src/docs/MotionLists.stories.tsx`

**Interfaces:**
- Consumes: `ListMotion`. `when` là `children` cùng `groupBy` và `variant`; dòng theo thứ tự trong trang: mọi `.flg-timeline-item`, và phần đầu của mỗi nhóm (con của `.flg-timeline-group` không phải `.flg-timeline-items`).

- [ ] **Step 1: Test đỏ:** HTML không đổi; xoá mục cuối của một nhóm: vỏ là `ol.flg-timeline > li.flg-timeline-group > ol.flg-timeline-items > li`, còn các thuộc tính `data-variant`, `data-size` của danh sách.
- [ ] **Step 2: Bọc `<ol>` ngoài bằng `ListMotion`.** Một mục chuyển nhóm là một dòng ra và một dòng vào, vì React dựng lại nó.
- [ ] **Step 3: Story** `TimelineRows`: `rail`, `gutter`, `cards`, có và không có `groupBy="day"`: thêm một mục đầu ngày, xoá mục duy nhất của một ngày (tiêu đề ngày ra cùng), đổi giờ để mục sang ngày khác. Lúc bắt đầu mọi thứ còn lại đứng đúng chỗ cũ. Mọi phần vẽ của một mục nằm trong ô của nó cộng 24px, nên không gì bị cắt giữa chừng; phần nào vượt thì nới lề cắt cho Timeline, không cho List.
- [ ] **Step 4: Chạy** unit `timeline` (18, 19), story `timeline`, `MotionLists.stories.tsx` ở ba engine. Expected: PASS. **Commit** `feat(timeline): slide items as they come, go and move`

### Task 4: DataGrid

**Files:**
- Modify: `src/components/data-grid/parts/Body.tsx`
- Test: `src/components/data-grid/DataGrid.test.tsx`, `src/docs/MotionLists.stories.tsx`

**Interfaces:**
- Consumes: `ListMotion`, `enterRows`. `when` là `rows` của `RowsContext`; `list` là `<tbody>`; dòng là `[...tbody.children]`; `options`: `leaves: () => false`, `order: 'one'`, `fades`: không với hàng chi tiết (`useDetailMotion` đã làm mờ nội dung của nó).

- [ ] **Step 1: Test đỏ:** không animation khi sắp xếp, lọc hơn 8 hàng, sang trang, bảng ảo hoá (`parts !== null`), hay `placeholder` đang hiện; một hàng đổi chỗ thì có; không bao giờ có `[data-flg-leaving]`.
- [ ] **Step 2: Bọc `<tbody>`** ở nhánh không ảo hoá. `ListMotion` nằm trong cây ở cả ba nhánh, để bật tắt `loading` không dựng lại nó. `placeholder` đổi từ `'skeleton'` sang `null`: `enterRows` cho các hàng đang thấy, từ `opacity: 0` và `translate: 0 var(--flg-motion-shift)`, trễ `min(i, 8) × --flg-stagger`.
- [ ] **Step 3: Story:**
  - `GridRows`: thêm, xoá (hàng dưới dồn lên, không có gì mờ đi), `rowReorder` một hàng bằng phím; ô ghim (`pinned`) trượt cùng hàng và không lệch ngang; hàng đi dưới đầu bảng dính.
  - `HeldKeysKeepTheRowInSight` (Review Focus 4): bảng `height={190}`, thời lượng thật, `Control+Shift+ArrowDown` ba lần cách nhau 40 ms: hàng có focus nằm trọn trong khung, `scrollTop` cuối bằng bản `0ms`.
  - `RowsAfterTheSkeleton`: `loading` tắt: hàng vào lần lượt, `clientWidth` của khung không đổi; `loading` bật tắt khi đã có dữ liệu thì không chạy.
- [ ] **Step 4: Chạy** unit `data-grid` (18, 19); story `data-grid` từng file, `MotionLists.stories.tsx` ở ba engine. Expected: PASS. **Commit** `feat(data-grid): slide rows as they come, go and move`

### Task 5: Kanban

**Files:**
- Create: `src/components/kanban/board-motion.tsx`
- Modify: `src/components/kanban/Kanban.tsx`, `use-kanban-drag.ts`, `src/styles/components/kanban.css`
- Test: `src/components/kanban/board-motion.test.tsx`, `src/docs/MotionLists.stories.tsx`

**Interfaces:**
- Consumes: `noteRows`, `rowsChanged`, `restRows`, `slideRows`, `enterRows`; `isCoveredByModal` (`modal-stack.ts`); `copyOf`, `show`, `drawnItem`, `layoutSignature` của Kanban.
- Produces: `KanbanDrag` thêm `busy: () => boolean`, đúng từ lúc kéo bắt đầu tới khi thẻ thả đáp xong. `BoardMotion`, class component bọc `.flg-kanban-scroller`, cùng nhịp với `ListMotion` (ghi trước commit, nghỉ ngay, chạy trong microtask), `when` là `layoutSignature(board)`; `end(): void` dừng mọi chuyến bay.

- [ ] **Step 1: Unit test đỏ:** thẻ đổi cột có đúng một bản bay, thẻ thật `data-landing` tới khi xong; `end()` gỡ cả hai. Không bay khi: `busy()`, `0ms`, hơn 8 thẻ đổi cột hay vào ra cùng lúc, bảng nằm dưới Dialog, thẻ đích không được vẽ (cột gập, đang tải); chỗ cũ và chỗ mới đều ngoài phần đang thấy.
- [ ] **Step 2: Viết `BoardMotion`.** Trong mỗi cột: `slideRows`, với `leaves` và `enters` trả `false` cho thẻ còn ở cột khác (tìm theo khoá của `board`). Sang cột khác: `copyOf(item, width)` trong một `<div class="flg-kanban-drag" popover="manual" data-flg-leaving aria-hidden="true">` riêng, `inert`, thêm vào gốc của bảng lúc cần, không nghiêng (`rotate: none`), bay thẳng từ ô cũ tới ô mới trong `--flg-duration-normal` với `--flg-ease` như `launch()`. Bảng chỉ đọc cũng bay. Tổng thẻ trượt và bay tối đa 60.
- [ ] **Step 3: `Kanban.tsx`:** bọc khung; `pointerdown` trên bảng gọi `end()` trước mọi việc khác, để kéo được ngay thẻ đang bay tới. Cột hết `loading`: `enterRows` cho thẻ đang thấy của cột đó.
- [ ] **Step 4: Story:**
  - `CardFlies`: `Control+Shift+ArrowRight`, menu, và ứng dụng tự đổi dữ liệu: lúc `currentTime = 0` bản bay đứng đúng ô cũ, cuối cùng đúng ô mới (≤ 0,5px); focus ở trên thẻ thật suốt lúc bay.
  - `HeldKeysKeepTheCardInSight` (Review Focus 4): cột cao 300px, `Control+Shift+ArrowDown` giữ liền 4 lần, thời lượng thật: thẻ còn focus và nằm trọn trong thân cột.
  - `DragRightAfterAMove`: bấm giữ và kéo thẻ khi nó đang bay: bản bay mất, bản kéo hiện dưới con trỏ, thả vào đâu thì `onCardMove` đúng chỗ đó.
  - `DropIsAsBefore`: thả bằng chuột: đúng một bản sao như giai đoạn 9, không thẻ nào khác có animation `translate` của công cụ này.
  - `UnderADialog`: "Chốt thua" hỏi trong Dialog rồi mới dời thẻ: không bản bay nào hiện trên Dialog.
- [ ] **Step 5: Chạy** unit `kanban` (18, 19); story `kanban` từng file, `src/docs/PipelineExample.stories.tsx`, `MotionLists.stories.tsx` ở ba engine; `KanbanPerf500` ở Chromium. Expected: PASS, `KanbanPerf500` trong ngân sách. **Commit** `feat(kanban): fly a card to its new place`

### Task 6: Số chạy của Stat

**Files:**
- Create: `src/components/stat/StatNumber.tsx` (`'use client'`, nội bộ)
- Modify: `src/components/stat/Stat.tsx`, `scripts/check-use-client.ts`, `scripts/rsc-probe.mjs`
- Test: `src/components/stat/Stat.test.tsx`, `src/docs/MotionLists.stories.tsx`

**Interfaces:**
- Produces: `StatNumber({ value: ReactNode, format, locale, noValue, suffix })` vẽ `<span class="flg-stat-value">` y như hôm nay, kể cả hậu tố.

- [ ] **Step 1: Unit test đỏ:**
  - Đứng yên, lần hiện đầu, `renderToString`: HTML không đổi. `check:rsc`: tham chiếu client `StatNumber` với prop thuần.
  - 0.028 → 0.5, `vi-VN`, `{ style: 'percent', maximumFractionDigits: 1 }`: chữ đầu `2,8%`, ở nửa thời lượng `47,1%`, chữ ẩn luôn `50%`; xong thì HTML như lúc đứng yên.
  - 1200 → 1350: mọi khung là số nguyên. 0 → 1e-7: không lỗi.
  - Đổi tiếp giữa chừng (Review Focus 5): bắt đầu từ số đang thấy. Thành `null` hay chữ giữa chừng: hiện ngay, không còn phần `aria-hidden`.
  - Không chạy: `null` → số; sau `loading`; chỉ `format` hay `locale` đổi (đối tượng mới, `value` cũ); `document.hidden`; `0ms`.
- [ ] **Step 2: Viết `StatNumber`.** Tiến độ lấy từ một animation rỗng, `el.animate([], { duration, fill: 'both' })`, đọc `effect.getComputedTiming().progress` mỗi `requestAnimationFrame`: `settled()` chờ được nó, story dừng được nó. Số hiện là `đầu + (cuối − đầu) × (1 − (1 − p)⁴)`, làm tròn theo điểm 8 của "Claude chốt". Đang chạy: `<span aria-hidden="true">` cho số chạy và `<span class="flg-visually-hidden">` cho số cuối.
- [ ] **Step 3: Story** `NumbersCount` (`--flg-duration-count: 10s`): bề ngang của thẻ không đổi giữa chừng với số cùng số chữ số; ba engine cho cùng chữ ở nửa thời lượng.
- [ ] **Step 4: Chạy** unit `stat` (18, 19); `pnpm build && pnpm check:use-client && pnpm check:rsc`; story `stat`, `MotionLists.stories.tsx` ở ba engine. Expected: PASS. **Commit** `feat(stat): count to a new number`

### Task 7: `flg-motion-enter`

**Files:**
- Create: `src/styles/components/motion-enter.css` (nhập trong `src/styles/index.css` ngay sau `leaving.css`, thuộc `core.css`)
- Test: `src/docs/MotionLists.stories.tsx`

- [ ] **Step 1: Story đỏ** `ContentEnters`: ba khối có lớp, khối thứ ba `--flg-motion-index: 2`: `getAnimations()` có `delay` `0`, `0`, `52` ms (Mềm) và `130` ms (Sống động); lúc `currentTime = 0` `opacity: 0` và `translate: 0px 14px`; cỡ trang cuộn được không đổi khi xong; `0ms`: hiện ngay, không animation nào còn chạy.
- [ ] **Step 2: CSS:**

```css
.flg-motion-enter {
  animation: flg-motion-enter var(--flg-duration-normal) var(--flg-ease-spring)
    calc(var(--flg-motion-index, 0) * var(--flg-stagger)) backwards;
}
@keyframes flg-motion-enter {
  from { opacity: 0; translate: 0 var(--flg-motion-shift); }
}
```

- [ ] **Step 3: Chạy** scripts, story ở ba engine, `pnpm build && pnpm check:dist-css`. Expected: PASS. **Commit** `feat(css): let an app's own content come in`

### Task 8: Trang docs Motion và các docs khác

**Files:**
- Create: `src/docs/Motion.mdx` (`<Meta title="Docs/Motion" />`), `src/docs/MotionDemo.tsx`, `src/docs/MotionDemo.stories.tsx`
- Modify: `.storybook/preview.tsx` (`storySort`: `'Motion'` sau `'Theming'`), `src/docs/Theming.mdx`, `src/docs/Accessibility.mdx`, `src/docs/GettingStarted.mdx`, MDX của List, Timeline, DataGrid, Kanban, Stat, Skeleton

- [ ] **Step 1: `MotionDemo`:** hai khung cạnh nhau, `data-flg-motion="soft"` và `"lively"`, một bộ nút điều khiển cả hai: thêm, xoá, xáo một List; đổi số của hai Stat; đổi mục của SegmentedControl; mở một DropdownMenu. Máy tắt hiệu ứng thì hiện câu giải thích và Switch "Run the motion on this page": bật là đặt `data-flg-motion-always` lên `<html>`, tắt hay rời trang là trả đúng giá trị trước đó (thanh công cụ có thể đã đặt nó). Story kiểm đúng điều này, với `reducedMotion: 'reduce'`.
- [ ] **Step 2: `Motion.mdx`**, theo thứ tự: bản chạy được; hai mức và hai thuộc tính; bảng token (chuyển từ Theming, Theming còn một đoạn và link); cách để từng người dùng tự chọn, kèm mã React lưu lựa chọn; `flg-motion-enter` với ví dụ thay Skeleton và ví dụ các khối của một trang; danh sách chạy khi nào và không chạy khi nào (8 dòng, 200 dòng, chỉ phần đang thấy, `key` phải ổn định); số của Stat; vỏ và bản sao (chuyển từ Theming "What closes leaves a copy", thêm dòng bị xoá và `data-flg-sliding`); mẹo cho test trong trình duyệt; giữ thời lượng của `0.8.0`.
- [ ] **Step 3: Các docs khác:** Accessibility: dòng bị xoá không có trong cây trợ năng, focus như trước, số chạy được đọc một lần. Getting started: ba dòng và link. Mỗi MDX của component: một hay hai câu và link. DataGrid: sắp xếp và bảng ảo hoá không trượt. Token viết bằng `px` và `ms`.
- [ ] **Step 4: Chạy** `pnpm build-storybook && pnpm check:docs-tables`; story `src/docs` ở ba engine; mở trang Docs/Motion ở 1280px và 390px, light và dark, không cuộn ngang. Expected: PASS. **Commit** `docs: a page about motion`

### Task 9: Fixture, quét, số đo, 0.9.0

**Files:**
- Create: `fixtures/next-app/app/motion/page.tsx`, `fixtures/next-app/app/motion/actions.ts`, `.changeset/phase-10-motion.md`
- Modify: `scripts/test-fixtures.mjs`, `.size-limit.json`, `README.md`

- [ ] **Step 1: Fixture Next.** `page.tsx` là Server Component: List có `key` theo mã việc và Stat đếm số việc, dữ liệu trong cookie `tasks`; hai `<form action>` gọi Server Action thêm, xoá rồi `revalidatePath('/motion')`. `checkMotion` với `reducedMotion: 'no-preference'` và `addInitScript` đếm lời gọi `Element.prototype.animate`: xoá một việc thì các `<li>` còn lại là **cùng phần tử DOM**, có lời gọi `translate`, vỏ hiện rồi mất, Stat tới số mới; không lỗi hydrate. `checkMotionHtml` với JavaScript tắt: `<ul class="flg-list flg-surface">` và số cuối có trong HTML. Chạy bằng bản chép với cổng 5179, 4179.
- [ ] **Step 2: Quét.** Tìm mọi chỗ trong `src` đọc DOM cạnh một danh sách (`children`, `querySelectorAll`, `lastElementChild`, `nextElementSibling`, `cloneNode`, `Range`, `scrollHeight`) và xem vỏ hay dòng đang trượt có làm nó sai không; ghi từng chỗ vào ledger. Mọi thư mục story chưa chạy ở Task 2–8: Chromium; thư mục dùng List, Timeline, DataGrid, Kanban, Stat: cả ba engine; các thư mục đó một lần `storybook-dark` Chromium.
- [ ] **Step 3: Số đo.** Thêm hai mục `JS (List)` (`{ List, ListItem }`) và `JS (Stat)` (`{ Stat }`) vào `.size-limit.json`; `pnpm build && pnpm size:record`. So với 1 111 B và 4 132 B: List tăng quá 3 000 B hay Stat tăng quá 2 000 B thì dừng và tìm lý do. "JS (Button)" không được tăng. Chạy lại `KanbanPerf500` và `grid-bench.mjs`: trong ngân sách, và không chậm hơn số ở "Chuẩn bị" quá 10%.
- [ ] **Step 4: Changeset** `minor`, tiếng Anh, nêu: mặc định đã có chuyển động và cách bật mức Sống động; `--flg-duration-fast` 120 → 160 ms, `--flg-duration-normal` 200 → 300 ms và đoạn CSS giữ số cũ; token thứ ba `--flg-duration-exit` (ứng dụng tắt chuyển động bằng `0ms` phải đặt cả nó) và `--flg-press-scale`; bản sao `[data-flg-leaving]` với CSS đếm con và test; `flg-motion-enter`; Button dùng `::before`; ứng dụng đo khung của mình lúc Popover đang mở; bản sửa Esc của Tooltip trong Dialog (#77). README: một dòng về chuyển động.
- [ ] **Step 5: Commit** `test(fixtures): a server list that slides`, `chore: record size limits`, `chore(release): the 0.9.0 changeset`

### Kiểm tra cuối

1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. `pnpm vitest run --project unit --maxWorkers=3`, rồi `unit-react18`, rồi `scripts`.
3. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm build-storybook && pnpm check:docs-tables`; css-split bằng `split.config.mjs` (397 check, đọc mã thoát của Playwright).
4. `git diff --stat "$(git merge-base HEAD main)" -- tests/visual/__screenshots__ src/index.ts` rỗng; `check-baselines.cjs` không báo story nào thiếu ảnh.
5. `grep -rn "matchMedia" src --include=*.ts --include=*.tsx | grep -v "stories\|test"` không có dòng nào nói về `reduced-motion`.

### Bước của controller

1. **Hình lúc đứng yên:** chụp mọi story có ảnh chuẩn từ `storybook-before` và bản mới, cùng máy, Chromium, light và dark, so từng byte. Mỗi ảnh khác là một lỗi phải giải thích trước khi hỏi push.
2. **Xem chuyển động thật:** quay khung hình thêm, xoá, đổi chỗ trong List, Timeline, DataGrid, thẻ Kanban bay, số chạy, ở hai mức, đặt cạnh mockup.
3. Hỏi chủ dự án có push và mở PR không. Mô tả PR nêu: các điểm "Claude chốt", giới hạn đã biết, số đo và số size-limit, những gì chưa kiểm (Safari 17.4 thật, iPhone, NVDA và VoiceOver đọc số chạy), và cách tự xem bằng trang Docs/Motion.
