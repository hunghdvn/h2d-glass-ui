# h2d-glass-ui giai đoạn 8, Plan A: Task 0, token và icon, Progress `valueText`, Stat (K1), EmptyState (N1, N2) cùng `empty` của DataGrid, Rating (S2): kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Làm xong ba món còn lại của giai đoạn 7, rồi giao ba khối đầu của trang hồ sơ: `Stat` (thẻ KPI K1, server-safe), `EmptyState` (`disc` N1, `row` N2, server-safe) cùng prop `empty` của `DataGrid`, và `Rating` (S2, client), kèm ba token mới, hai icon, prop `valueText` của `Progress`, CSS, quy tắc chế độ ưu tiên, dòng tương phản 46, story, trang MDX, export và ngưỡng size-limit.

**Architecture:** Stat và EmptyState là markup không hook: Stat viết số qua `numberFormat` của `intl.ts` trong `stat/stat-format.ts` (hàm thuần, tự `devWarn`), vẽ sparkline là một `<polyline>`, và render `Progress` (client) chỉ với props tuần tự hoá được, nhờ prop chuỗi `valueText` mới của Progress. DataGrid tính nội dung của `empty` một lần trong `DataGrid.tsx` (`emptyContentOf`), đưa xuống `EmptyRow` qua `RowsContext`, và khi nội dung là của ứng dụng thì ô trống là một chỗ của bàn phím theo mẫu ô chi tiết (thả control khỏi thứ tự Tab bằng `useReleaseControls`). Rating là nhóm radio gốc như SegmentedControl, giữ giá trị bằng `useControllableState`, bước và phần tô từ `rating/rating-steps.ts` (hàm thuần); chỉ đọc là `role="img"`.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6 browser mode, Playwright 1.63), Lightning CSS, size-limit 14.1. Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-05-h2d-glass-ui-phase-8-design.md` (cùng `.superpowers/spec/decisions.md`, "Món còn lại của giai đoạn 7" và "Claude chốt sau mockup"):
- Task 0: §2 "Task 0 của Plan A"; ledger `D:/Repositories/glassmorphism-ui/.superpowers/phase-7/p7d/progress.md` (dòng "Parked … rowOf returns the insert's accumulating change.data", "preferences.css:1129-1131 comment "as specific" stale", "Note for the PR: on Linux Firefox's fonts …").
- Task 1: §4.2; §4.6 (Plan A); §5 `icons.tsx`; §7 "Test của theme CSS".
- Task 2: §1 dòng "Stat: thanh tiến độ"; §5 cảnh báo Progress; §6.3 `Progress`; §7 lớp 1 "Progress `valueText`", test kiểu; §8 `Progress.mdx`.
- Task 3: §3.5; §7 lớp 1 `stat-format.ts`.
- Task 4: §3.1, §3.8 (Stat); §5 cảnh báo Stat và chung; §6.1, §6.3 `Stat`; §7 lớp 1 (component), test kiểu, `check:rsc`.
- Task 5: §3.9 (Stat); §4.3 "Stat (K1)"; §4.4 (dòng 2, 6, 12, 32: phần Stat; contrast-more của Stat); §4.5 Stat; §7 lớp 2, 3, 5 (`StatRow`, `StatStates`, `StatCompact`, `StatOptions`), `check:dist-css`; §8 `Stat.mdx`.
- Task 6: §3.1, §3.10 (EmptyState `row`); §4.3 "EmptyState"; §4.4 dòng 6 (mô tả); §4.5 EmptyState; §5 cảnh báo EmptyState; §6.3 `EmptyState`; §7 (`EmptyStateDisc`, `EmptyStateRow`), `check:rsc`, `check:dist-css`; §8 `EmptyState.mdx`.
- Task 7: §1 dòng "DataGrid `empty`"; §3.8; §4.3 "DataGrid `empty`"; §4.5; §5 (DataGrid, công thức `emptyCell`, cảnh báo); §6.3 "`DataGrid`: prop `empty`"; §7 lớp 1, 2, test kiểu, `DataGridEmpty`; §8 `DataGrid.mdx`; §9 mục 2.
- Task 8: §5 `rating-steps.ts`; §7 lớp 1 `rating-steps.ts`.
- Task 9: §3.1, §3.6, §3.8 (Rating); §5 cảnh báo Rating; §6.3 `Rating`; §7 lớp 1 (Rating), test kiểu.
- Task 10: §3.9 (Rating); §4.2 (`--flg-rating-empty`); §4.3 "Rating (S2)"; §4.4 (`rating-empty-star`, dòng 46, dòng 2, 5, 29: phần Rating); §4.5 Rating; §7 lớp 2–5 (`RatingStates`, `RatingSizes`); §8 `Rating.mdx`.
- Task 11: §3.1 (`check:use-client`, `check:rsc`); §6.1 (kiểu export); §7 "Gói phát hành", `src/index.test.ts`; §8 Accessibility, Theming, `size-limit`; §9, §10.

**Chia task:** đúng khuôn brief (0–11). Hai chỗ chỉnh từ code:
- Ca `check:rsc` đi với component của nó (Task 2, 4, 6), vì chúng chỉ đọc `dist/` của chính component; ca Rating ở Task 11 vì nó là tham chiếu client từ gốc gói, cần export.
- `DataGridEmptyReason` vào `src/index.ts` ngay ở Task 7: `src/index.test.ts` ("exports every name the DataGrid folder exports") đỏ nếu thư mục grid export một tên mà gốc gói không có.

**Claude chốt khi viết plan (ngoài spec hay chi tiết hoá spec; chủ dự án duyệt khi xem plan):**
1. **Task 0, mục Firefox: bỏ, ghi vào mô tả PR.** Ảnh chuẩn chỉ có của Chromium (`playwright.visual.config.ts`: một project `chromium`; không có ảnh WebKit). Mọi cách cho Firefox 1px mà Chromium cũng đọc (ô rộng hơn, đệm cuối nhỏ hơn, `letter-spacing`, bỏ `tabular-nums`) dời chữ hay dấu "…" của `GridRangeCellStates` (chữ hai năm bị cắt ở mép nội dung) và `GridDateTimeFilters`; cách duy nhất Chromium không đọc là một mẹo theo engine (`@supports (-moz-appearance: none)`), lib chưa từng dùng, đổi cả Firefox Windows/macOS (nơi chữ đã vừa), và không check CI nào chứng minh được (assert bề rộng chữ trong story đã bị bỏ ở `bc2de5f` vì phụ thuộc font). Theo spec §2 ("nếu không có cách như vậy thì để nguyên và ghi vào mô tả PR"), plan không sửa.
2. **`empty` "không có nội dung" là `hasContent` sai**, không chỉ `null`/`undefined` (spec §6.3): `false`, `''`, mảng rỗng cũng là "dùng ô mặc định của lý do đó", cả khi `empty` là ReactNode lẫn khi là hàm. Lý do: `empty={(r) => r === 'noData' && <EmptyState …/>}` là cách viết React quen thuộc và trả `false` cho `noMatches` (RF1).
3. **Ô trống có nội dung của `empty` có khung focus của ô grid** (2px `--flg-accent-solid` vẽ trong, như ô chi tiết; dòng 38 đã nói "the cell of a DataGrid that has the keyboard focus"; forced colors: `outline` `CanvasText`). Spec không vẽ trạng thái này; một chỗ của bàn phím phải có dấu focus (2.4.7). Ô mặc định không đổi.
4. **Stat không bao giờ throw vì `Intl`** (RF3): `format` hay `deltaFormat` mà `Intl.NumberFormat` từ chối (`{ style: 'currency' }` thiếu `currency`), hay hàm `deltaFormat` throw → `devWarn`, viết số bằng `numberFormat(locale)` không tuỳ chọn.
5. **`data-trend` của gốc Stat chỉ có khi có chip** (`good` | `bad` | `neutral`); không có thì sparkline màu nhấn (spec: "không có `delta` → `--flg-accent-solid`").
6. **Rating chỉ đọc** kẹp giá trị vào `[0, max]`, không làm tròn (hiện được 4,3), và không vẽ chữ mức (S2 (f) không có; ứng dụng viết "4,3" cạnh bên). **`0` là chưa chấm** ở cả hai chế độ (Claude xem plan sửa, và sửa spec §5, §6.3 cùng commit plan): khi nhập, giá trị làm tròn tới bước gần nhất trong `{0, precision, …, max}` và `0` đọc như `null` (không radio nào được chọn, form không gửi gì); đúng `0` không cảnh báo; chỉ đọc `0` có tên `labels.noValue` và input ẩn rỗng. Lý do: ứng dụng hay lưu `0` cho "chưa chấm", kẹp thành một sao là hiện một mức không ai chọn.
7. **Thuộc tính cho CSS của Rating:** `data-filled` trên sao có phần tô > 0 (mockup viết `:not([style="--p:0"])`), `data-hovered` trên sao dưới con trỏ, `data-half="start" | "end"` trên hai radio của một sao khi `precision={0.5}`, `data-icon` trên sao khi có `icon` riêng.
8. **Radio của Rating do React điều khiển ở cả hai chế độ** (`checked` từ giá trị Rating đang giữ); sau reset form, Rating viết lại `checked` của mọi radio từ giá trị nó giữ (như SegmentedControl làm cho nhóm controlled), vì React không render lại khi giá trị không đổi.
9. **Progress chỉ cảnh báo khi `valueText` là chuỗi khác rỗng** cùng `getValueText` (chuỗi rỗng không thắng gì, spec §6.3 "chuỗi khác rỗng").
10. **Story `DataGridEmpty` nằm trong `DataGridFiltering.stories.tsx`** (id `components-datagrid-filtering--data-grid-empty`): phép kiểm tương đương CSS tách (`tests/visual/css-split.visual.ts`) chỉ lấy story có id bắt đầu bằng `components-datagrid`.
11. **Dòng 46 trước dòng 44–45:** sau Plan A bảng §4.9 trên trang Accessibility có các dòng 1–43 và 46; Plan B thêm 44, 45.
12. **Lời cảnh báo dev** viết theo mẫu `<Component> … ; … is used.` của giai đoạn 7 (`'<Calendar> numberOfMonths is 1 or 2; 1 is used.'`); Progress giữ kiểu "Progress: …" của chính nó. Đúng chữ ở từng task.

**Đọc mockup (đã kiểm, `.superpowers/mockups/pages/phase-8-stats.src.html`, ảnh chụp ở 1440px nên vùng nội dung rộng 1332px):**
- K1: sparkline của thẻ 1 và 3 là tỉ lệ của `[0,6,3,12,18,15,26,36]` và `[0,1,0,2,3,2,4,6]` (dựng lại từ các điểm của mockup, 1 chữ số lẻ). Story dùng `[920, 980, 950, 1040, 1100, 1070, 1180, 1280]` và `[2.6, 2.7, 2.6, 2.8, 2.9, 2.8, 3, 3.2]`, `trendPoints` ra đúng các điểm đó với 2 chữ số lẻ (Task 3). Icon của bốn thẻ: tiền giấy (`rect 2,6,20,12 rx2`, `circle 12,12 r2`, `M6 12h.01M18 12h.01`), cặp (`M16 20V4a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16`, `rect 2,6,20,14 rx2`), người trừ (`M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2`, `circle 9,7 r4`, `M22 11h-6`), lịch (`CalendarIcon` của lib); mũi tên chip là `ArrowIcon` của lib.
- N1/N2: (a) Card 520px, (b) grid 792px, (c) trang 892px, (d) Card 420px, khoảng 20px. Icon: (a) `InboxIcon`, (b) `FunnelXIcon`, (c) hai người (`M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2`, `circle 9,7 r4`, `M22 21v-2a4 4 0 0 0-3-3.87`, `M16 3.13a4 4 0 0 1 0 7.75`), (d) mây gạch (`m2 2 20 20`, `M5.782 5.782A7 7 0 0 0 9 19h8.5a4.5 4.5 0 0 0 1.307-.193`, `M21.532 16.5A4.5 4.5 0 0 0 17.5 10h-1.79A7.008 7.008 0 0 0 10 5.07`). Nút: `PlusIcon` "Thêm ghi chú", "Thêm khách hàng" (`primary`), `CalendarIcon` "Lên lịch hẹn", `UploadIcon` "Nhập từ CSV", xoay (`M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8`, `M21 3v5h-5`) "Thử lại" (`secondary`), "Xoá bộ lọc" (`secondary` `sm`). Grid (b): `variant="lined"`, cột Deal 220, Khách hàng 180, Giai đoạn 120, Giá trị 150 (số), hàng lọc "Bình Minh" ở Khách hàng, tiêu đề "Deal đang mở".
- Ở mockup, Card (a) cao bằng grid (b) bên cạnh (`align-items: stretch`); story `EmptyStateDisc`/`Row` không có grid (nó ở `DataGridEmpty`), nên Card (a) chỉ cao theo nội dung. EmptyState trong đó đúng từng điểm ảnh; ghi vào ledger để so ảnh.
- S2: Card "Đánh giá" rộng 644px (mỗi cột của `.mk-pair`), mô tả "Đánh giá năm 2026 của Lê Thu Hà · điểm lead Công ty TNHH An Phát", lưới hai cột khoảng `14px 24px`. Các ô: (a) Field "Chấm điểm lead", chưa chấm; (b) "Chuyên môn" 4 với `valueLabels` `['Tệ', 'Tạm', 'Ổn', 'Tốt', 'Rất tốt']` ("Tốt"); (c) như (b), con trỏ trên sao 2 ("Tạm"); (d) "Làm việc nhóm" 4, focus bàn phím trên sao 4 ("Tốt"); (e) "Mức độ hài lòng" `precision={0.5}` 3,5; (f) "Khách hàng đánh giá" chỉ đọc 4,3, rồi "4,3" (`--flg-text-sm`, semibold, `tabular-nums`) và "(128 đánh giá)" (`--flg-text-xs`, muted, `margin-left: -6px`) do story viết; (g) Field tắt "Đánh giá của quản lý" 3 ("Ổn"); (h) Field `required` lỗi "Vui lòng chấm điểm", chưa chấm.
- Không story mới nào gắn `reduced-motion` (Skeleton đang tải của `StatStates` được chụp ở đầu nhịp, như mọi story không gắn), nên 9 story × 8 = 72 ảnh như §7.

## Global Constraints

- Nhánh `feat/phase-8-plan-a` ở worktree `D:/Repositories/h2d-phase-8-spec`, có spec đã duyệt `63f9bf8` trên main `a378608` (`0.6.0`; nhánh `feat/phase-8-spec` cũ không dùng nữa). Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8a/progress.md` (checkout chính, không chỉ trong worktree).
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`. Không thư viện biểu đồ hay ngày giờ, không dev dependency mới, không cài gì.
- Theme mặc định đúng tuyệt đối K1, N1, N2, S2 (CSS `mk-` của `[data-choice=k1|n1|n2|s2]` và lớp chung `mk-st`, `mk-dl`, `mk-spark`, `mk-es*`, `mk-rt*`, `mk-star`, `mk-grid-empty`, ở cả light và dark; ảnh `k1.png`, `n1.png`, `n2.png`, `s2.png`). Chỗ lệch đã duyệt liên quan Plan A: chip trung tính của Stat như Badge `neutral`; chữ rút gọn của `Intl` ("1,28 T ₫"), nên story K1 truyền `"1,28 tỷ ₫"` là chuỗi.
- Token mới đúng ba: `--flg-text-lg: 1.25rem`, `--flg-text-2xl: 1.75rem` (base; không có `xl`); `--flg-rating-empty: color-mix(in srgb, var(--flg-text-muted) 70%, transparent)` (dẫn xuất), `var(--flg-text-muted)` ở `prefers-contrast: more`. Không đổi token đã duyệt.
- Tương phản: dòng §4.9 mới duy nhất của Plan A là **46** (`rating-empty-star`, 2.88 light / 2.62 dark, 1.4.11, đã duyệt 2026-12-05); nhãn mở rộng của dòng 2, 5, 6, 12, 29, 32 (phần Stat, EmptyState, Rating). Dòng 44–45 là của Plan B.
- Không hỗ trợ viết từ phải sang trái.
- CSS mới vào `core.css` (`stat.css`, `empty-state.css`, `rating.css`, quy tắc trong `preferences.css`); quy tắc có lớp `flg-data-grid*` vào `data-grid.css` (bộ tách tự chia, cả quy tắc của `preferences.css`).
- `Stat.tsx`, `EmptyState.tsx`, `stat-format.ts`, `rating-steps.ts`, `data-grid/empty-content.ts` không có `'use client'`; `Rating.tsx` có.
- Dùng sai thì `devWarn`, không bao giờ throw; lời không chứa giá trị; chữ đúng như từng task. Lời cũ không đổi một chữ.
- Không đổi: `Card`, `List`, `Stepper`, `Badge`, `Avatar`, `Skeleton`, `Field`, `Input`, `Textarea`, `Select`, `Kbd`, `RadioGroup`, `SegmentedControl`, `Button`, `IconButton`. Progress chỉ thêm `valueText`; không có nó thì DOM, chữ, `aria-valuetext` và ảnh chuẩn như cũ. DataGrid không có `empty`: DOM, phím, CSS của ô trống mặc định và ảnh chuẩn như cũ.
- Test có sẵn chỉ được thêm, không sửa dòng nào, trừ `src/docs/ExceptionTable.test.tsx` (số dòng và dòng 46, Task 10) và danh sách của `src/index.test.ts` (Task 11). Kiểm bằng `git diff --numstat 63f9bf8 --` (cột xoá bằng 0).
- Chữ trong repo bằng tiếng Anh; ledger tiếng Việt; chữ mặc định tiếng Anh, ghi đè qua `labels`.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi cùng lệnh với `--project unit-react18` (chỉ nhận `*.test.tsx`); script: `--project scripts`.
- Story: một thư mục, một project, một trình duyệt mỗi lần: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw pnpm vitest run --project storybook-light --browser=chromium <thư mục>`, rồi `firefox`, `webkit`, rồi ba lần với `storybook-dark` ("sáu lần chạy story"). Không chạy cả bộ; không cài trình duyệt. Sau khi đổi `values.ts`, chạy `pnpm gen:theme` trước story (CSS theme sinh ra không được commit).
- Mọi assert trong play của story giao diện phải đúng ở cả bốn chế độ harness chụp (`normal`, `solid`, `contrast-more`, `forced-colors`): `box-shadow` chỉ assert ngoài contrast-more và forced colors (bài học `drawsRing` của giai đoạn 7 Plan D). Không ghim bề rộng phụ thuộc font.
- Không fixtures (Plan C). Không `pnpm test:fixtures`; không dùng hay kill cổng 5173, 4173, 5174, 4174.
- Không ghi ảnh chuẩn ở máy, không chạy vitest với `-u`. Ảnh chuẩn do `gh workflow run visual-update.yml` tạo sau khi chủ dự án nói push.
- Được chạy: `typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:dist-css`, `check:use-client`, `check:rsc`, `check:contrast`, `check:docs-tables`. `pnpm size` và `pnpm check:package` chỉ ở Task 11: CSS của Plan A đẩy `core.css` qua giới hạn cũ (19521 B; đo thô CSS của K1, N1, N2, S2 thêm khoảng 2,2 kB brotli) trước khi ghi lại.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR, không changeset (changeset `0.7.0` là của Plan C).

## Review Focus

1. **`empty` là hàm trả `false` hay `''` cho một lý do** (`empty={(r) => r === 'noData' && <EmptyState …/>}`), và `empty={false}`: lý do đó vẽ đúng ô mặc định (ô `noMatches` với nút "Clear filter" có `data-home`, chữ `noData`), không phải một ô trống rỗng giữ bàn phím (Task 7, RF1).
2. **Stat với `value={0}`, số âm có `format` tiền, chuỗi kèm `format`, và `delta={-0}`**: "0" (không phải "—"), dấu trừ của chính `Intl` ("-$1,200.00"), chuỗi giữ nguyên, `-0` là "không đổi" với "0%" không dấu (không phải "-0%" của `Intl`) (Task 3, Task 4, RF2).
3. **`format`/`deltaFormat` mà `Intl` từ chối, hay hàm `deltaFormat` throw**: Stat vẫn render (cả `renderToString`), số viết bằng `numberFormat(locale)` không tuỳ chọn, một cảnh báo (Task 3, Task 4, RF3).
4. **Rating `defaultValue={3.7}` với `precision={1}`**: sao 4 được chọn, form gửi `"4"`, không gọi `onValueChange` lúc mount, một cảnh báo; Space bỏ chấm (form không gửi gì); reset form trả về sao 4 (`checked` và `FormData`); `value={3.7}` controlled hiện 4 và reset viết lại 4. Cùng nhóm: `defaultValue={0}` (ứng dụng lưu `0` cho "chưa chấm") là chưa chấm, form không gửi gì, không cảnh báo (Task 8, Task 9, RF4).
5. **EmptyState chỉ có `title`** (không `description`, không `actions`, `icon={false}`), ở cả hai variant: không có `<p>`, `div` nút hay ô icon rỗng trong DOM, nên không có khoảng thừa (Task 6, RF5).

---

### Chuẩn bị (trước Task 0)

- [ ] Tạo ledger `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8a/progress.md`. Chạy `pnpm build` ở `63f9bf8`, rồi: `pnpm exec size-limit --json > D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8a/size-before.json` (đo lúc viết plan: all exports 135273, DataGrid 109815, styles.css 21898, core.css 17746, data-grid.css 5446, Button 1359), và `sha256sum dist/styles.css dist/core.css dist/data-grid.css > D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8a/css-before.sha256` (Task 0 mục 3 so với file này).

### Task 0: Ba món còn lại của giai đoạn 7

**Files:**
- Modify: `src/components/data-grid/hooks/use-editing.ts`, `src/styles/preferences.css` (chỉ chú thích, dòng 1129–1131)
- Test: `src/components/data-grid/DataGrid.datetime-edit.test.tsx`

**Interfaces:**
- Consumes: `nextDraft`, `write`, `add`, `inserts`, `isBlank` (có sẵn trong `use-editing.ts`).
- Produces: `nextDraft(column, value, raw, row, typed, saved = row, first?: Partial<TRow>)`: kiểu của giá trị một trình sửa mặc định ghi lại lấy từ cái đầu tiên trong `saved`, `first`, `whole` (`{ ...row, ...typed }`) mà giá trị của cột ở đó không trống. `first` là dòng `initNewRow()` đã cho, chỉ có với dòng mới.

**Quyết định:**
- `use-editing.ts` giữ `firstRows = useRef(new Map<DataGridKey, Partial<TRow>>())`: `add` ghi `firstRows.current.set(key, init)` ngay cạnh `inserts.current.set(key, { type: 'insert', key, data: init })` (`init` không bị sửa về sau: mỗi lần điền tạo `data` mới); mỗi chỗ `inserts.current.delete(key)` xoá cùng khoá, mỗi chỗ `inserts.current = new Map()` gọi `firstRows.current.clear()`. `write` truyền `inserts.current.has(edited.key) ? firstRows.current.get(edited.key) : undefined` làm `first`. Comment của `nextDraft` thêm: "A new row's type is the one `initNewRow()` gave, since its saved row is the insert's data, which a clear has blanked."
- Mục Firefox: bỏ (Claude chốt 1). Ghi vào ledger, cho mô tả PR, đúng câu: "Not fixed: on Linux Firefox's fonts "01/11 – 14/11" is 83px in the 82px field of a 150px range filter cell and shows an ellipsis; Chromium (the baselines) and Windows fit. Every change that gives Firefox the pixel moves a Chromium baseline or is an engine hack no CI check can prove; widening the field is a design decision."
- Chú thích "as specific": khối forced colors nằm ở lớp `flg.preferences`, đứng sau `flg.components` (`src/styles/index.css` dòng 2), nên nó thắng giao diện mặc định bất kể độ cụ thể; quy tắc focus của ô sửa nay là (0,4,1) (`:not(.flg-data-grid-form-cell)` cộng một lớp), quy tắc ô bị từ chối là (0,3,1).

- [ ] **Step 1: Viết test** trong `describe('the type the row held, through a clear (spec §6.3: the data does not change type)')` (helper có sẵn của file: `Log`, `click`, `type`, `leave`, `editor`, `rowOf`, `sent`):

```tsx
it('writes a datetime that initNewRow gave as a Date back as a Date, on a new row of batch mode cleared in one edit and set in the next', () => {
  const onSaving = vi.fn();
  render(
    <Log
      editing={{ mode: 'batch', allowAdding: true }}
      initNewRow={() => ({ id: 'L-2', at: new Date('2026-11-14T07:30:00Z') })}
      onSaving={onSaving}
    />,
  );
  click(screen.getByRole('button', { name: 'Add row' }));
  type(editor(), '');
  leave(editor());
  click(rowOf('L-2').children[1] as HTMLElement);
  type(editor(), '14/11/2026 15:00');
  leave(editor());
  click(screen.getByRole('button', { name: 'Save changes' }));
  const inserted = sent(onSaving).find((change) => change.type === 'insert')!;
  expect(inserted.data.at).toBeInstanceOf(Date);
  expect((inserted.data.at as Date).getTime()).toBe(Date.parse('2026-11-14T08:00:00Z'));
});

it('writes an ISO string for a new row whose initNewRow gave the cell nothing, as before', () => {
  // Same steps with initNewRow={() => ({ id: 'L-2', at: null })}.
  expect(inserted.data.at).toBe('2026-11-14T08:00:00.000Z');
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/data-grid/DataGrid.datetime-edit.test.tsx`. Expected: test đầu FAIL (`at` là chuỗi `'2026-11-14T08:00:00.000Z'`); test thứ hai PASS (chốt chặn).

- [ ] **Step 3: Sửa** `use-editing.ts` theo Quyết định.

- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/components/data-grid`. Expected: PASS, mọi test cũ không đổi.

- [ ] **Step 5: Commit**

```bash
git add src/components/data-grid/hooks/use-editing.ts src/components/data-grid/DataGrid.datetime-edit.test.tsx
git commit -m "fix(data-grid): write a cleared and set-again value of a new row back as the type initNewRow gave

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 6: Viết lại chú thích** (`preferences.css` dòng 1129–1131, không đổi gì khác), đúng chữ:

```css
    /* A field that is refused: the frame in danger is a shadow, so the outline in the text colour is the sign,
       with the icon (not by colour alone). It comes before the focus rule, which is also more specific (0,4,1
       against 0,3,1: its `:not()` counts), so a refused field that has the focus shows the focus colour and keeps
       the icon. This layer comes after the components' layer, so both win over the default look whatever its
       specificity. */
```

Câu cuối của chú thích ngay trên (dòng 1127–1128, "The selectors are as specific as the rules of the default look that they win over.") bị bỏ: câu mới nói đúng lý do.

- [ ] **Step 7: Chứng minh không đổi CSS.** Run: `pnpm build && sha256sum -c D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8a/css-before.sha256`. Expected: ba file `OK` (CSS trong `dist/` không có chú thích). Run: `pnpm format:check`. Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/styles/preferences.css
git commit -m "docs(styles): say why the refused frame of a grid editor gives way to the focus in forced colours

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 1: Ba token, `InboxIcon`, `StarIcon`

**Files:**
- Modify: `src/styles/theme/values.ts`, `src/internal/icons.tsx`
- Test: `scripts/lib/theme-css.test.ts`, `src/internal/icons.test.tsx`

**Interfaces:**
- Produces: `--flg-text-lg`, `--flg-text-2xl`, `--flg-rating-empty`; `InboxIcon(props: SVGProps<SVGSVGElement>)` (dùng `strokeIcon`), `StarIcon(props: SVGProps<SVGSVGElement>)` (`viewBox="0 0 24 24"`, `aria-hidden`, `focusable={false}`, không `fill`, `stroke`; Rating tô và vẽ nét bằng CSS), một `path` với đường của §4.6.

- [ ] **Step 1: Viết test**

`scripts/lib/theme-css.test.ts`, trong `describe('theme values')`:

```ts
it('keeps the type scale with lg and 2xl, and leaves xl free (spec phase 8 §4.2)', () => {
  expect(values.baseTokens['text-lg']).toBe('1.25rem');
  expect(values.baseTokens['text-2xl']).toBe('1.75rem');
  expect(values.baseTokens['text-xl']).toBeUndefined();
});

it('keeps the outline of an empty star of a Rating as approved (mockup S2), solid with more contrast', () => {
  expect(values.derivedTokens['rating-empty']).toBe(
    'color-mix(in srgb, var(--flg-text-muted) 70%, transparent)',
  );
  expect(values.contrastMore.shared['rating-empty']).toBe('var(--flg-text-muted)');
  expect(css).toContain('--flg-rating-empty: var(--flg-text-muted);');
});
```

`src/internal/icons.test.tsx`:
- `InboxIcon pins its paths and is a hidden stroked icon`: `paths` là `['M22 12h-6l-2 3h-4l-2-3H2', 'M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z']`; `viewBox` `'0 0 24 24'`, `aria-hidden` `'true'`, `stroke-width` `'2'`.
- `StarIcon pins the path of S2 and leaves its fill and stroke to CSS`: một `path` có `d` `'M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z'`; `svg` có `viewBox` `'0 0 24 24'`, `aria-hidden` `'true'`; `svg.hasAttribute('fill')`, `svg.hasAttribute('stroke')` đều `false`.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/theme-css.test.ts` và unit `src/internal/icons.test.tsx`. Expected: FAIL (token và icon chưa có).

- [ ] **Step 3: Viết.** `values.ts`: `'text-lg': '1.25rem'`, `'text-2xl': '1.75rem'` sau `'text-md'`; `derivedTokens['rating-empty']` sau `'column-resize-line'`, comment "The outline of an empty star of a Rating (mockup S2): the muted text colour at 70%."; `contrastMore.shared['rating-empty']: 'var(--flg-text-muted)'`, comment "Solid, so the outline keeps 3:1 against the surface (spec phase 8 §4.2)." `icons.tsx`: `InboxIcon` ("A tray: an empty list or block, the default icon of an EmptyState.") và `StarIcon` ("A star of a Rating: its fill and outline are the stylesheet's.").

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2, rồi `pnpm gen:theme && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/styles/theme/values.ts scripts/lib/theme-css.test.ts src/internal/icons.tsx src/internal/icons.test.tsx
git commit -m "feat(theme): the text-lg and text-2xl sizes, the empty-star token, and the inbox and star icons

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Progress `valueText`

**Files:**
- Modify: `src/components/progress/Progress.tsx`, `src/components/progress/Progress.mdx`, `scripts/rsc-probe.mjs`
- Test: `src/components/progress/Progress.test.tsx`, `src/components/progress/Progress.test-d.ts`

**Interfaces:**
- Produces: `ProgressProps['valueText']: string | undefined`. Thứ tự của chữ giá trị: `valueText` (chuỗi khác rỗng) → `getValueText(value, max)` → phần trăm làm tròn xuống theo `locale`. Biến nội bộ `valueText` hiện có đổi tên thành `text`; `locale` vẫn chỉ được đọc khi chữ là phần trăm.

- [ ] **Step 1: Viết test** (`describe('valueText')` mới; `WARN_PREFIX` từ `../../internal/warn`; `renderToString` từ `react-dom/server`):

```tsx
it('is the text shown and the aria-valuetext', () => {
  render(<Progress label="Leave" value={9} max={12} showValue valueText="còn 75%" />);
  expect(bar()).toHaveAttribute('aria-valuetext', 'còn 75%');
  expect(bar().querySelector('.flg-progress-value')).toHaveTextContent('còn 75%');
});
it('wins over getValueText, which is not called, and warns once', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const getValueText = vi.fn(() => '3 of 8 files');
  const { rerender } = render(
    <Progress aria-label="Upload" value={3} max={8} valueText="three" getValueText={getValueText} />,
  );
  rerender(<Progress aria-label="Upload" value={4} max={8} valueText="four" getValueText={getValueText} />);
  expect(bar()).toHaveAttribute('aria-valuetext', 'four');
  expect(getValueText).not.toHaveBeenCalled();
  expect(warn).toHaveBeenCalledExactlyOnceWith(
    `${WARN_PREFIX} Progress: valueText and getValueText are both given; valueText is used.`,
  );
});
it('is followed by the status, as the text of getValueText is', () => {
  render(<Progress aria-label="x" value={75} status="error" valueText="còn 75%" labels={{ error: 'Lỗi' }} />);
  expect(bar()).toHaveAttribute('aria-valuetext', 'còn 75%, Lỗi');
});
it('is not read while the amount is unknown', () => {
  render(<Progress aria-label="x" value={null} showValue valueText="còn 75%" />);
  expect(bar()).not.toHaveAttribute('aria-valuetext');
  expect(bar().querySelector('.flg-progress-value')).toBeNull();
});
it('leaves an empty string to getValueText, then to the percent, with no warning', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const { rerender } = render(<Progress aria-label="x" value={45} valueText="" getValueText={() => 'g'} />);
  expect(bar()).toHaveAttribute('aria-valuetext', 'g');
  rerender(<Progress aria-label="x" value={45} valueText="" />);
  expect(bar()).toHaveAttribute('aria-valuetext', '45%');
  expect(warn).not.toHaveBeenCalled();
});
it('is in the HTML of a server render', () => {
  const html = renderToString(<Progress aria-label="x" value={9} max={12} showValue valueText="còn 75%" />);
  expect(html).toContain('aria-valuetext="còn 75%"');
  expect(html).toContain('>còn 75%</span>');
});
```

`Progress.test-d.ts`, test mới `valueText is a string, never a node`: `expectTypeOf<ProgressProps['valueText']>().toEqualTypeOf<string | undefined>()`; `// @ts-expect-error` `{ valueText: 75 }`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/progress`. Expected: các test `valueText` và test kiểu FAIL; mọi test cũ PASS.

- [ ] **Step 3: Viết** `valueText?: string` trong `ProgressProps` (JSDoc của §6.3: "The text of the value, shown with `showValue` and read by screen readers, such as "75% left". A string, so a Server Component can pass it; it wins over `getValueText`."), thứ tự ở Interfaces, cảnh báo trong effect có sẵn khi `valueText` khác rỗng và có `getValueText`.

- [ ] **Step 4: `check:rsc`** (`rsc-probe.mjs`, sau ca DataGrid): `label: 'Progress takes valueText as a string from a Server Component'`, `file: '../dist/index.js'`, `exportName: 'Progress'`, `clients: [{ file: '../dist/components/progress/Progress.js', exportName: 'Progress' }]`, `element: (C) => createElement(C, { value: 9, max: 12, showValue: true, valueText: 'còn 75%', 'aria-label': 'Leave' })`, `expect: { type: { client: 'Progress' } }`, `check` ném lỗi khi `tree.props.valueText !== 'còn 75%'`. (Ca này qua cả trước khi sửa: nó là chốt chặn của đường server.)

- [ ] **Step 5: `Progress.mdx`.** Bảng props: dòng `valueText` | `string` | none | "The text of the value, shown and read ("75% left"); a string, so a Server Component can pass it. Wins over `getValueText`" sau `getValueText`. "Name and value": một câu "Pass `valueText` when the words are fixed, on a server page too; `getValueText` when they are worked out from the value." "Do and don't": "Do pass `valueText` from a Server Component: a function cannot cross to the client."

- [ ] **Step 6: Chạy, thấy qua.** Run: unit (hai project) `src/components/progress`; `pnpm build && pnpm check:rsc`. Expected: PASS. Run: `git diff --numstat 63f9bf8 -- src/components/progress/Progress.test.tsx src/components/progress/Progress.test-d.ts`. Expected: cột xoá 0.

- [ ] **Step 7: Commit**

```bash
git add src/components/progress scripts/rsc-probe.mjs
git commit -m "feat(progress): valueText, a value text a Server Component can pass

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: `stat-format.ts`

**Files:**
- Create: `src/components/stat/stat-format.ts`
- Test: `src/components/stat/stat-format.test.ts`

**Interfaces:**
- Consumes: `numberFormat` (`intl.ts`), `devWarn`.
- Produces:

```ts
export type StatTrend = 'good' | 'bad' | 'neutral';
export type StatDeltaFormat = Intl.NumberFormatOptions | ((delta: number, locale: string) => string);
export interface StatDelta {
  sign: '+' | '\u2212' | '';   // written by the library, never by Intl
  amount: string;              // the magnitude, as the visible chip and labels.increase/decrease write it
  trend: StatTrend;
  arrow: 'up' | 'down' | null;
}
export function formatStatValue(value: ReactNode, locale: string, format: Intl.NumberFormatOptions | undefined, noValue: string): ReactNode;
export function formatDelta(delta: number, locale: string, deltaFormat: StatDeltaFormat | undefined, goodDirection: 'up' | 'down' | 'none'): StatDelta;
export function trendPoints(trend: readonly number[]): string | null;
```

**Quyết định:**
- `formatDelta` viết `Math.abs(delta)` (nên `-0` thành "0%", không phải "-0%" của `Intl`); `sign`, `arrow` theo `delta > 0` / `delta < 0`; `trend`: `delta === 0` hay `goodDirection === 'none'` → `neutral`, không thì `up`: tăng tốt, `down`: tăng xấu. Không có `deltaFormat` → `{ style: 'percent', maximumFractionDigits: 1 }`.
- `trendPoints`: số hữu hạn của `trend`, `n` của chúng; ít hơn 2 → `null`. Điểm `i`: `x = i × 100 / (n − 1)`, `y = 29 − (v − min) / (max − min) × 26`, `max = min` → `y = 16`; mỗi số qua `Math.round(n * 100) / 100` rồi `String`, nối `${x},${y}` bằng dấu cách.
- Ba hàm tự `devWarn` (Claude chốt 4 cho `Intl` từ chối):
  - `'<Stat> value is not a finite number; labels.noValue is shown.'`
  - `'<Stat> format is not a set of options Intl.NumberFormat takes; the number is written with none.'`
  - `'<Stat> deltaFormat is not a set of options Intl.NumberFormat takes; the change is written with none.'`
  - `'<Stat> deltaFormat threw; the change is written with no options.'`
  - `'<Stat> trend holds a value that is not a finite number; it is left out.'`
  - `'<Stat> trend needs at least two numbers; no line is drawn.'`

- [ ] **Step 1: Viết test** (`beforeEach(resetDevWarnings)`, `warn` là spy `console.warn`):

```ts
const VND = { style: 'currency', currency: 'VND', notation: 'compact', maximumFractionDigits: 2 } as const;

it('writes a finite number with Intl in the locale and the options', () => {
  expect(formatStatValue(1_280_000_000, 'vi-VN', VND, '—')).toBe('1,28\u00a0T\u00a0₫');
  expect(formatStatValue(1_280_000_000, 'en-US', VND, '—')).toBe('₫1.28B');
  expect(formatStatValue(1_280_000_000, 'vi-VN', { notation: 'compact', compactDisplay: 'long', maximumFractionDigits: 2 }, '—')).toBe('1,28 tỷ');
  expect(formatStatValue(0.032, 'vi-VN', { style: 'percent', maximumFractionDigits: 1 }, '—')).toBe('3,2%');
});
// RF2
it('writes 0 as a number, a negative number with the minus of Intl, and leaves a string beside format as it is', () => {
  expect(formatStatValue(0, 'en-US', undefined, '—')).toBe('0');
  expect(formatStatValue(-1200, 'en-US', { style: 'currency', currency: 'USD' }, '—')).toBe('-$1,200.00');
  expect(formatStatValue('1,28 tỷ ₫', 'vi-VN', { style: 'percent' }, '—')).toBe('1,28 tỷ ₫');
});
it('shows noValue for null, undefined and a number that is not finite, warning for the last', () => {
  expect([null, undefined, Number.NaN, Infinity].map((v) => formatStatValue(v, 'en-US', undefined, '—'))).toEqual(['—', '—', '—', '—']);
  expect(warn).toHaveBeenCalledExactlyOnceWith(`${WARN_PREFIX} <Stat> value is not a finite number; labels.noValue is shown.`);
});
it('passes a node through', () => {
  const node = createElement('b', null, 'x');
  expect(formatStatValue(node, 'en-US', undefined, '—')).toBe(node);
});
// RF3
it('writes the number with no options when Intl refuses the format, and warns once', () => {
  expect(formatStatValue(1200, 'en-US', { style: 'currency' }, '—')).toBe('1,200');
  expect(formatStatValue(1300, 'en-US', { style: 'currency' }, '—')).toBe('1,300');
  expect(warn).toHaveBeenCalledExactlyOnceWith(`${WARN_PREFIX} <Stat> format is not a set of options Intl.NumberFormat takes; the number is written with none.`);
});

it('writes a ratio as a percent, with the plus of the library', () => {
  expect(formatDelta(0.125, 'vi-VN', undefined, 'up')).toEqual({ sign: '+', amount: '12,5%', trend: 'good', arrow: 'up' });
  expect(formatDelta(0.125, 'en-US', undefined, 'up')).toEqual({ sign: '+', amount: '12.5%', trend: 'good', arrow: 'up' });
});
it('writes the minus as U+2212 and the magnitude with the options', () => {
  expect(formatDelta(-3, 'vi-VN', {}, 'up')).toEqual({ sign: '\u2212', amount: '3', trend: 'bad', arrow: 'down' });
});
it('hands a function the magnitude and the locale', () => {
  const write = vi.fn((d: number, l: string) => `${new Intl.NumberFormat(l).format(d)} điểm`);
  expect(formatDelta(0.4, 'vi-VN', write, 'down')).toEqual({ sign: '+', amount: '0,4 điểm', trend: 'bad', arrow: 'up' });
  formatDelta(-0.4, 'vi-VN', write, 'down');
  expect(write.mock.calls).toEqual([[0.4, 'vi-VN'], [0.4, 'vi-VN']]);
});
// RF2
it('is neutral with no sign and no arrow for 0 and for -0', () => {
  for (const delta of [0, -0]) {
    expect(formatDelta(delta, 'en-US', undefined, 'up')).toEqual({ sign: '', amount: '0%', trend: 'neutral', arrow: null });
  }
});
it.each([
  [0.1, 'up', 'good'], [-0.1, 'up', 'bad'], [0.1, 'down', 'bad'],
  [-0.1, 'down', 'good'], [0.1, 'none', 'neutral'], [-0.1, 'none', 'neutral'],
] as const)('reads %s with goodDirection %s as %s', (delta, direction, trend) => {
  expect(formatDelta(delta, 'en-US', undefined, direction).trend).toBe(trend);
});
it('keeps the arrow of the sign when goodDirection is none', () => {
  expect(formatDelta(-0.1, 'en-US', undefined, 'none').arrow).toBe('down');
});
// RF3
it('writes the magnitude with no options when Intl refuses deltaFormat or the function throws', () => {
  expect(formatDelta(1200, 'en-US', { style: 'currency' }, 'up').amount).toBe('1,200');
  expect(formatDelta(2, 'en-US', () => { throw new Error('x'); }, 'up').amount).toBe('2');
  expect(warn.mock.calls.map(([message]) => message)).toEqual([
    `${WARN_PREFIX} <Stat> deltaFormat is not a set of options Intl.NumberFormat takes; the change is written with none.`,
    `${WARN_PREFIX} <Stat> deltaFormat threw; the change is written with no options.`,
  ]);
});

it('draws the points of K1 for the first card and the third', () => {
  expect(trendPoints([920, 980, 950, 1040, 1100, 1070, 1180, 1280])).toBe(
    '0,29 14.29,24.67 28.57,26.83 42.86,20.33 57.14,16 71.43,18.17 85.71,10.22 100,3',
  );
  expect(trendPoints([2.6, 2.7, 2.6, 2.8, 2.9, 2.8, 3, 3.2])).toBe(
    '0,29 14.29,24.67 28.57,29 42.86,20.33 57.14,16 71.43,20.33 85.71,11.67 100,3',
  );
});
it('draws a flat line at 16 when every number is the same', () => {
  expect(trendPoints([5, 5, 5])).toBe('0,16 50,16 100,16');
});
it('leaves out what is not a finite number, with a warning', () => {
  expect(trendPoints([1, Number.NaN, 3, Infinity])).toBe('0,29 100,3');
  expect(warn).toHaveBeenCalledExactlyOnceWith(`${WARN_PREFIX} <Stat> trend holds a value that is not a finite number; it is left out.`);
});
it('draws nothing for fewer than two numbers, with a warning', () => {
  expect(trendPoints([7])).toBeNull();
  expect(trendPoints([])).toBeNull();
  expect(warn).toHaveBeenCalledExactlyOnceWith(`${WARN_PREFIX} <Stat> trend needs at least two numbers; no line is drawn.`);
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/stat/stat-format.test.ts`. Expected: FAIL (module chưa có).

- [ ] **Step 3: Viết** `stat-format.ts` theo Interfaces và Quyết định (không `'use client'`).

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2. Expected: PASS (chữ `Intl` đã đo ở Node 24 khi viết plan).

- [ ] **Step 5: Commit**

```bash
git add src/components/stat/stat-format.ts src/components/stat/stat-format.test.ts
git commit -m "feat(stat): the number, the change and the trend line, written with Intl

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: `Stat`: hành vi

**Files:**
- Create: `src/components/stat/Stat.tsx`, `src/components/stat/index.ts`
- Modify: `scripts/rsc-probe.mjs`
- Test: `src/components/stat/Stat.test.tsx`, `src/components/stat/Stat.test-d.ts`

**Interfaces:**
- Consumes: Task 3; `Progress` (Task 2: `valueText`, `locale`); `Skeleton`; `ArrowIcon`; `hasContent`, `dataAttr`, `withDefaults`, `devWarn`.
- Produces (`Stat.tsx`, `index.ts` export `Stat` và các kiểu): `StatLabels`, `StatProgress`, `StatLinkProps`, `StatProps` đúng §6.3, `deltaFormat?: StatDeltaFormat`; `export const Stat = forwardRef<HTMLDivElement, StatProps>(…)`, không hook. Mặc định `locale="en-US"`, `goodDirection="up"`, `loading={false}`, `surface={true}`, `size="md"`, `labels = { increase: (a) => \`Up ${a}\`, decrease: (a) => \`Down ${a}\`, unchanged: 'No change', noValue: '—' }`.

**Quyết định:**
- DOM đúng §6.3 "Cấu trúc (K1)", phần nào không có thì không render: `.flg-stat-icon` (`aria-hidden`) chỉ khi `hasContent(icon)`; `.flg-stat-suffix` là `<span>{' '}{suffix}</span>` trong `.flg-stat-value`; `svg.flg-stat-trend` (`viewBox="0 0 100 32"`, `preserveAspectRatio="none"`, `aria-hidden`, `focusable="false"`, một `<polyline points>`) khi `trendPoints` khác `null`; chip `.flg-stat-delta[data-trend]` = `ArrowIcon` (khi `arrow`), `<span aria-hidden="true">{sign}{amount}</span>`, `<span className="flg-visually-hidden">` với `labels.increase(amount)` / `decrease(amount)` / `unchanged`; `.flg-stat-foot` chỉ khi có chip, so sánh hay thanh nằm trong nó.
- Gốc: `clsx('flg-stat', surface && 'flg-surface', className)`, `data-size`, `data-trend` (Claude chốt 5), `data-interactive` (bấm được), `data-surface="false"`, `aria-busy="true"` khi `loading`; `...props` và `ref` vào gốc.
- Thanh: `<Progress variant="thin" size="md" showValue value max label locale valueText aria-label />`, `aria-label` = `label` khi `typeof label === 'string'` và không có `progress.label`; không bao giờ `getValueText`. Không có chip: trong `.flg-stat-foot` (sau so sánh); có chip: con của gốc ngay sau `.flg-stat-foot`.
- Bấm được như `ListItem`: `interactive = (href !== undefined || onSelect !== undefined) && hasContent(label)`; `href` → `renderLink?.(linkProps) ?? <a {...linkProps} />` với `linkProps = { href, className: 'flg-stat-label', children: label }`; `onSelect` → `<button type="button" className="flg-stat-label" onClick={onSelect}>`; không bấm được → `<span className="flg-stat-label">`.
- Đang tải: hàng số là `<Skeleton shape="rect" width="58%" height={32} />`, chân là `<Skeleton shape="text" width="72%" />`; `delta`, `trend`, `progress` bỏ qua (không gọi `trendPoints`, không cảnh báo của chúng).
- Cảnh báo (trong lúc render, `devWarn` gộp lần lặp):
  - `"<Stat> size is 'sm' or 'md'; 'md' is used."`
  - `"<Stat> goodDirection is 'up', 'down' or 'none'; 'up' is used."`
  - `'<Stat> delta is not a finite number; no change is shown.'`
  - `'<Stat> progress.value is not a finite number; no bar is drawn.'`
  - `'<Stat> has both href and onSelect; the href wins and onSelect is ignored.'`
  - `'<Stat> href and onSelect need a label: the link or button is the label, stretched over the card. Without one the card is not pressable.'`
  - `'<Stat> renderLink has no effect without href.'`

- [ ] **Step 1: Viết test** (`Stat.test.tsx`; `warn` spy; `WARN_PREFIX`):

```tsx
const K1 = {
  label: 'Doanh thu tháng 11', value: '1,28 tỷ ₫', delta: 0.125, comparison: 'so với tháng 10',
  icon: <svg data-icon="" />, trend: [920, 980, 950, 1040, 1100, 1070, 1180, 1280], locale: 'vi-VN',
  labels: { increase: (a: string) => `Tăng ${a}` },
};

it('draws K1: the head, the number with its line, and the foot with the chip and the comparison', () => {
  const ref = createRef<HTMLDivElement>();
  const { container } = render(<Stat ref={ref} {...K1} className="mine" data-testid="s" />);
  const root = container.firstElementChild as HTMLElement;
  expect(ref.current).toBe(root);
  expect(root).toHaveClass('flg-stat', 'flg-surface', 'mine');
  expect(root).toHaveAttribute('data-size', 'md');
  expect(root).toHaveAttribute('data-trend', 'good');
  expect([...root.children].map((c) => c.className)).toEqual(['flg-stat-head', 'flg-stat-mid', 'flg-stat-foot']);
  expect(root.querySelector('.flg-stat-icon')).toHaveAttribute('aria-hidden', 'true');
  expect(root.querySelector('.flg-stat-label')!.tagName).toBe('SPAN');
  const line = root.querySelector('svg.flg-stat-trend')!;
  expect(line).toHaveAttribute('viewBox', '0 0 100 32');
  expect(line).toHaveAttribute('preserveAspectRatio', 'none');
  expect(line).toHaveAttribute('aria-hidden', 'true');
  expect(line.querySelector('polyline')).toHaveAttribute('points', '0,29 14.29,24.67 28.57,26.83 42.86,20.33 57.14,16 71.43,18.17 85.71,10.22 100,3');
  const chip = root.querySelector('.flg-stat-delta')!;
  expect(chip).toHaveAttribute('data-trend', 'good');
  expect(chip.textContent).toBe('+12,5%Tăng 12,5%');
  expect(chip.querySelector('.flg-visually-hidden')).toHaveTextContent('Tăng 12,5%');
  expect(root.querySelector('.flg-stat-comparison')).toHaveTextContent('so với tháng 10');
});
it('leaves out what it is not given', () => {
  const { container } = render(<Stat label="Deals" value={24} />);
  const root = container.firstElementChild as HTMLElement;
  expect([...root.children].map((c) => c.className)).toEqual(['flg-stat-head', 'flg-stat-mid']);
  expect(root.querySelector('svg')).toBeNull();
  expect(root).not.toHaveAttribute('data-trend');
});
it('writes the suffix after a space, inside the element of the number', () => {
  render(<Stat label="Leave" value={9} suffix="/ 12 ngày" />);
  expect(document.querySelector('.flg-stat-value')!.textContent).toBe('9 / 12 ngày');
});
// RF2
it('shows 0 as a number, and noValue for null', () => {
  const { rerender } = render(<Stat label="x" value={0} />);
  expect(document.querySelector('.flg-stat-value')).toHaveTextContent(/^0$/);
  rerender(<Stat label="x" value={null} labels={{ noValue: 'Chưa có' }} />);
  expect(document.querySelector('.flg-stat-value')).toHaveTextContent('Chưa có');
});
it('says Down and No change in words, and draws no arrow for no change', () => {
  const { rerender } = render(<Stat label="x" value={24} delta={-3} deltaFormat={{}} />);
  expect(document.querySelector('.flg-stat-delta')!.textContent).toBe('\u22123Down 3');
  rerender(<Stat label="x" value={24} delta={0} />);
  const chip = document.querySelector('.flg-stat-delta')!;
  expect(chip.textContent).toBe('0%No change');
  expect(chip.querySelector('svg')).toBeNull();
  expect(chip).toHaveAttribute('data-trend', 'neutral');
});
it('reads goodDirection="down": a rise is bad, on the card and on the chip, with the arrow up', () => {
  render(<Stat label="Tỷ lệ nghỉ việc" value="3,2%" delta={0.4} deltaFormat={(d, l) => `${new Intl.NumberFormat(l).format(d)} điểm`} goodDirection="down" locale="vi-VN" />);
  expect(document.querySelector('.flg-stat')).toHaveAttribute('data-trend', 'bad');
  expect(document.querySelector('.flg-stat-delta')).toHaveAttribute('data-trend', 'bad');
  expect(document.querySelector('.flg-stat-delta path')).toHaveAttribute('d', 'M12 19V5');
});
it('draws the bar in the foot without a delta, named by the label, in the percent of the locale', () => {
  render(<Stat label="Ngày phép còn lại" value={9} locale="vi-VN" progress={{ value: 9, max: 12 }} />);
  const bar = screen.getByRole('progressbar', { name: 'Ngày phép còn lại' });
  expect(bar.parentElement).toHaveClass('flg-stat-foot');
  expect(bar).toHaveAttribute('data-variant', 'thin');
  expect(bar).toHaveAttribute('aria-valuetext', '75%');
  expect(bar.querySelector('.flg-progress-value')).toHaveTextContent('75%');
});
it('hands valueText and the label of the progress to the bar', () => {
  render(<Stat label="Leave" value={9} progress={{ value: 9, max: 12, label: 'Đã dùng 3 ngày', valueText: 'còn 75%' }} />);
  const bar = screen.getByRole('progressbar', { name: 'Đã dùng 3 ngày' });
  expect(bar).toHaveAttribute('aria-valuetext', 'còn 75%');
  expect(bar).not.toHaveAttribute('aria-label');
});
it('puts the bar on a row of its own after the foot when there is a delta too', () => {
  render(<Stat label="Leave" value={9} delta={-0.1} progress={{ value: 9, max: 12 }} />);
  const bar = screen.getByRole('progressbar');
  expect(bar.parentElement).toHaveClass('flg-stat');
  expect(bar.previousElementSibling).toHaveClass('flg-stat-foot');
});
it('draws no bar for a value that is not finite, and warns', () => {
  render(<Stat label="Leave" value={9} progress={{ value: Number.NaN }} />);
  expect(screen.queryByRole('progressbar')).toBeNull();
  expect(warn).toHaveBeenCalledWith(`${WARN_PREFIX} <Stat> progress.value is not a finite number; no bar is drawn.`);
});
it('makes the label a link stretched over the card, and hands its props to renderLink', () => {
  const renderLink = vi.fn((props: StatLinkProps) => <a {...props} data-router="" />);
  render(<Stat label="Revenue" value={1} href="/revenue" renderLink={renderLink} />);
  expect(renderLink).toHaveBeenCalledExactlyOnceWith({ href: '/revenue', className: 'flg-stat-label', children: 'Revenue' });
  expect(screen.getByRole('link', { name: 'Revenue' })).toHaveAttribute('data-router', '');
  expect(document.querySelector('.flg-stat')).toHaveAttribute('data-interactive', '');
});
it('makes the label a button with onSelect', () => {
  const onSelect = vi.fn();
  render(<Stat label="Deals" value={24} onSelect={onSelect} />);
  const button = screen.getByRole('button', { name: 'Deals' });
  expect(button).toHaveAttribute('type', 'button');
  fireEvent.click(button);
  expect(onSelect).toHaveBeenCalledOnce();
});
```

Cùng file, mỗi cái một `it` với đúng lời ở Quyết định: `href` và `onSelect` → `<a>`, cảnh báo; `label=""` với `href` → không `<a>`, không `data-interactive`, cảnh báo; `renderLink` không `href` → cảnh báo; `size={'xl' as never}` → `data-size="md"`, cảnh báo; `goodDirection={'sideways' as never}` → như `up`, cảnh báo; `delta={Number.NaN}` → không chip, cảnh báo.

```tsx
it('shows skeletons while loading, keeps the label and its link, and draws no line, chip or bar', () => {
  render(<Stat {...K1} href="/revenue" progress={{ value: 1 }} loading />);
  const root = document.querySelector('.flg-stat')!;
  expect(root).toHaveAttribute('aria-busy', 'true');
  const rect = root.querySelector<HTMLElement>('.flg-stat-mid > .flg-skeleton[data-shape="rect"]')!;
  expect([rect.style.width, rect.style.height]).toEqual(['58%', '32px']);
  expect(root.querySelector<HTMLElement>('.flg-stat-foot > .flg-skeleton[data-shape="text"]')!.style.width).toBe('72%');
  expect(root.querySelector('.flg-stat-trend, .flg-stat-delta, [role="progressbar"]')).toBeNull();
  expect(screen.getByRole('link', { name: 'Doanh thu tháng 11' })).toHaveAttribute('href', '/revenue');
});
it('has no glass with surface={false}', () => {
  render(<Stat label="x" value={1} surface={false} />);
  expect(document.querySelector('.flg-stat')).not.toHaveClass('flg-surface');
  expect(document.querySelector('.flg-stat')).toHaveAttribute('data-surface', 'false');
});
// RF3
it('renders on a server, every part, and a format Intl refuses does not throw', () => {
  const html = renderToString(<Stat {...K1} href="/revenue" progress={{ value: 9, max: 12, valueText: 'còn 75%' }} />);
  expect(html).toContain('class="flg-stat flg-surface"');
  expect(html).toContain('points="0,29 14.29,24.67');
  expect(html).toContain('aria-valuetext="còn 75%"');
  expect(() => renderToString(<Stat label="x" value={5} format={{ style: 'currency' }} delta={1} deltaFormat={{ style: 'currency' }} />)).not.toThrow();
});
it('hydrates the HTML of the server with no mismatch', async () => {
  // host.innerHTML = renderToString(el); hydrateRoot(host, el) inside act, as `hydrated()` of src/internal/use-picker-field.test.tsx
  expect(consoleError).not.toHaveBeenCalled();
});
```

`Stat.test-d.ts`: `StatProps['value']` là `ReactNode`; `StatProps['deltaFormat']` là `Intl.NumberFormatOptions | ((delta: number, locale: string) => string) | undefined`; `StatProgress['valueText']` là `string | undefined` và `// @ts-expect-error` `{ value: 1, valueText: <b /> }`; `StatProps['size']` là `'sm' | 'md' | undefined`; `StatProps['goodDirection']` là `'up' | 'down' | 'none' | undefined`; `StatLinkProps['href']`, `['className']` là `string`; `NonNullable<StatProps['onSelect']>` là `(event: MouseEvent<HTMLButtonElement>) => void`; `expectTypeOf<StatProps>().toBeObject()`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/stat`. Expected: FAIL (`Stat` chưa có).

- [ ] **Step 3: Viết** `Stat.tsx` (không `'use client'`), `index.ts` (`export { Stat } from './Stat'; export type { StatLabels, StatLinkProps, StatProgress, StatProps } from './Stat';`).

- [ ] **Step 4: `check:rsc`** (`rsc-probe.mjs`). Thêm sau `renderTree`:

```js
/** The first node of `tree`, depth first, that `test` accepts; `null` for none. */
function findNode(node, test) {
  if (node === null || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findNode(child, test);
      if (found) return found;
    }
    return null;
  }
  if (test(node)) return node;
  return findNode(node.props?.children, test);
}
```

Hai ca, `file: '../dist/components/stat/Stat.js'`, `exportName: 'Stat'`, `clients: [{ file: '../dist/components/progress/Progress.js', exportName: 'Progress' }]`, `expect: { type: 'div', className: 'flg-stat flg-surface' }`:
- `'Stat with format, delta, trend, href with renderLink and a progress with valueText hands Progress plain props'`: props `{ label: 'Revenue', value: 1280000000, locale: 'vi-VN', format: { style: 'currency', currency: 'VND', notation: 'compact' }, delta: 0.125, trend: [1, 3, 2], href: '/revenue', renderLink: (p) => createElement('a', { ...p, 'data-router': '' }), progress: { value: 9, max: 12, valueText: 'còn 75%' } }`. `check`: nút có `typeof type !== 'string'` (tham chiếu client duy nhất) có `valueText === 'còn 75%'`, `locale === 'vi-VN'`, `'aria-label' === 'Revenue'`, `variant === 'thin'`, không có khoá `getValueText`; có nút `props['data-router'] === ''`; có nút `type === 'polyline'`.
- `'Stat loading keeps the link and shows skeletons'`: `{ label: 'Revenue', value: 1, href: '/revenue', loading: true }`; `check` (Skeleton là server-safe nên được render thành `span`): có hai nút `props.className === 'flg-skeleton'` (`data-shape` `'rect'` rồi `'text'`), có nút `type === 'a'` với `href === '/revenue'`, không có nút `polyline` hay tham chiếu client.

- [ ] **Step 5: Chạy, thấy qua.** Run: unit (hai project) `src/components/stat`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:rsc && pnpm check:use-client`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/stat scripts/rsc-probe.mjs
git commit -m "feat(stat): Stat, a KPI card with a change, a trend line and a bar, that renders on the server

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Stat: hình K1, quy tắc chế độ ưu tiên, nhãn tương phản, story, `Stat.mdx`

**Files:**
- Create: `src/styles/components/stat.css`, `src/components/stat/Stat.stories.tsx`, `src/components/stat/Stat.mdx`
- Modify: `src/styles/index.css`, `src/styles/preferences.css`, `scripts/contrast-exceptions.ts`, `scripts/check-dist-css.ts`

**Interfaces:**
- Consumes: DOM của Task 4; token Task 1.
- Produces: story `components-stat--stat-row`, `--stat-states`, `--stat-compact`, `--stat-options` (giao diện), `--stat-press-anywhere`, `--stat-keyboard-ring` (`no-visual`).

- [ ] **Step 1: Test trước.** `SHIPPED_CLASSES` thêm sau `'flg-list-item-end'`: `'flg-stat'`, `'flg-stat-head'`, `'flg-stat-icon'`, `'flg-stat-label'`, `'flg-stat-mid'`, `'flg-stat-value'`, `'flg-stat-suffix'`, `'flg-stat-trend'`, `'flg-stat-foot'`, `'flg-stat-delta'`, `'flg-stat-comparison'`. Run: `pnpm build && pnpm check:dist-css`. Expected: FAIL, mười một lớp thiếu.

- [ ] **Step 2: `stat.css`** (`@layer flg.components`; giá trị của §4.3 "Stat (K1)"; import sau `./components/list.css` trong `index.css`):
- `.flg-stat`: `isolation: isolate; display: flex; flex-direction: column; gap: 8px; box-sizing: border-box; min-width: 0; padding: 16px; color: var(--flg-text); font-family: var(--flg-font-sans); transition: box-shadow var(--flg-duration-fast) var(--flg-ease), translate var(--flg-duration-fast) var(--flg-ease)` (vị trí, bo, bóng, kính từ `.flg-surface`); `position: relative` cũng ghi ở đây cho `surface={false}`.
- `.flg-stat::before`: `content: ''; position: absolute; inset: 0; z-index: -1; border-radius: inherit; pointer-events: none`.
- `.flg-stat-head`: hàng, `align-items: center; gap: 6px; min-width: 0; color: var(--flg-text-muted)`; `.flg-stat-icon`: `display: inline-flex; flex: none`, `> svg` 16px.
- `.flg-stat-label`: `min-width: 0; overflow: hidden; color: var(--flg-text-muted); font-size: var(--flg-text-sm); font-weight: var(--flg-weight-medium); line-height: 1.3; text-overflow: ellipsis; white-space: nowrap`; `a.flg-stat-label` `text-decoration: none; outline: none`; `button.flg-stat-label` bỏ kiểu nút (`appearance: none; margin: 0; padding: 0; border: 0; background: none; font: inherit; color: inherit; text-align: start; cursor: pointer; outline: none`).
- Liên kết kéo giãn: `:is(a, button).flg-stat-label::after { content: ''; position: absolute; inset: 0; border-radius: var(--flg-radius-lg); }` (định vị theo `.flg-stat`, nên `overflow: hidden` của nhãn không cắt nó); `.flg-stat[data-interactive] { cursor: pointer; }`.
- `.flg-stat-mid`: hàng, `align-items: flex-end; justify-content: space-between; gap: 12px; min-height: 32px`. `.flg-stat-value`: `color: var(--flg-text); font-size: var(--flg-text-2xl); font-weight: var(--flg-weight-semibold); line-height: 1.15; letter-spacing: -0.01em; font-variant-numeric: tabular-nums; white-space: nowrap`. `.flg-stat-suffix`: `color: var(--flg-text-muted); font-size: var(--flg-text-md); font-weight: var(--flg-weight-medium); letter-spacing: 0`.
- `.flg-stat-trend`: `display: block; flex: none; width: 84px; height: 30px; margin-bottom: 3px; overflow: visible`; `> polyline`: `fill: none; stroke: var(--flg-accent-solid); stroke-width: 2; stroke-linecap: round; stroke-linejoin: round; vector-effect: non-scaling-stroke`; `.flg-stat[data-trend='good'] > .flg-stat-mid > .flg-stat-trend > polyline { stroke: var(--flg-success); }`, `bad` → `--flg-danger`.
- `.flg-stat-foot`: hàng xuống dòng, `align-items: center; gap: 4px 8px; min-height: 22px`; `> .flg-progress { flex: 1; }`.
- `.flg-stat-delta`: `--flg-stat-tone: var(--flg-text-muted); display: inline-flex; flex: none; align-items: center; gap: 3px; padding: 3px 8px 3px 6px; border-radius: var(--flg-radius-full); background: color-mix(in srgb, var(--flg-stat-tone) var(--flg-status-bg-alpha), transparent); color: var(--flg-stat-tone); font-size: var(--flg-text-xs); font-weight: var(--flg-weight-semibold); line-height: 1.3; font-variant-numeric: tabular-nums; white-space: nowrap`; `> svg` `width: 12px; height: 12px; stroke-width: 2.6`; `[data-trend='good']` `--flg-stat-tone: var(--flg-success)`, `bad` → `--flg-danger`; `[data-trend='neutral']` `background: var(--flg-control-track); color: var(--flg-text)` (Badge `neutral`).
- `.flg-stat-comparison`: `min-width: 0; color: var(--flg-text-muted); font-size: var(--flg-text-xs); line-height: 1.4`.
- Progress trong Stat: `.flg-stat .flg-progress-label { color: var(--flg-text-muted); font-size: var(--flg-text-xs); }`, `.flg-stat .flg-progress-value { font-size: var(--flg-text-xs); }`, `.flg-stat .flg-progress-head { min-height: 16px; }`.
- Trỏ (`@media (hover: hover)`): `.flg-stat.flg-surface[data-interactive]:hover { translate: 0 -1px; box-shadow: var(--flg-glass-shadow), var(--flg-list-card-shadow-hover); }`, `…:hover::before { background: var(--flg-list-card-hover-bg); }`; `.flg-stat[data-surface='false'][data-interactive]:hover .flg-stat-label { text-decoration: underline; }`.
- Focus (sau quy tắc trỏ, cùng độ cụ thể nên thắng khi vừa trỏ vừa focus): `.flg-stat:has(.flg-stat-label:focus-visible) { z-index: 1; outline: 2px solid var(--flg-focus-outline-color); outline-offset: 2px; box-shadow: var(--flg-focus-ring); }`.
- `sm`: `.flg-stat[data-size='sm']` `padding: 12px; gap: 6px`; `.flg-stat-value` `font-size: var(--flg-text-lg); line-height: 1.2`; `.flg-stat-mid` `min-height: 26px`; `.flg-stat-trend` 64 × 24px, `margin-bottom: 2px`; `.flg-stat-icon > svg` 14px.
- `surface={false}` (sau `sm`): `.flg-stat[data-surface='false'] { padding: 0; border-radius: var(--flg-radius-md); }`, `::after` của nhãn bo `--flg-radius-md`.

Run: `pnpm build && pnpm check:dist-css`. Expected: PASS.

- [ ] **Step 3: `preferences.css`.**
- Khối `@media (prefers-contrast: more)`, cạnh quy tắc nền trỏ của List `cards`: `@media (hover: hover) { .flg-stat.flg-surface[data-interactive]:hover::before { background: none; } }`, comment "A Stat that can be pressed keeps its lift and its shadow under the pointer but not the hover background, as a `cards` List: its chip would fall below 4.5:1 on it (spec phase 8 §4.4)."
- Khối `@media (forced-colors: active)`: `.flg-stat::before { background: none; }`; `.flg-stat-delta { background: none; border: 1px solid CanvasText; color: CanvasText; }`; `.flg-stat-trend > polyline { stroke: CanvasText; }`. Thẻ theo `.flg-surface`; vòng focus là `outline` của quy tắc chung.

- [ ] **Step 4: Nhãn tương phản** (`contrast-exceptions.ts`, không đổi số, không thêm check):
- `D[2]`: chèn `'on a Stat that can be pressed, '` ngay sau `'on a row of a List, '`.
- `D[6]`: chèn `'in a Stat the label, the suffix, the comparison and the label of its bar, '` ngay sau `'the "(Blanks)" line of the list of a header filter, '`.
- `D[12]`: chèn `'the label, the suffix and the comparison of a Stat that can be pressed, under the pointer (dark), '` ngay trước `'and the count of a Nav '`.
- `D[32]`: thêm vào cuối, trước dấu nháy đóng: `', and of the chip of the change of a Stat that can be pressed, under the pointer (dark)'`.

Run: `pnpm check:contrast` và unit `src/docs/ExceptionTable.test.tsx`. Expected: PASS, số đo không đổi.

- [ ] **Step 5: Story** (`title: 'Components/Stat'`, `locale="vi-VN"`, `labels={{ increase: (a) => \`Tăng ${a}\`, decrease: (a) => \`Giảm ${a}\`, unchanged: 'Không đổi' }}`; bốn thẻ K1 là hằng của module: (1) "Doanh thu tháng 11", tiền giấy, `value="1,28 tỷ ₫"`, `delta={0.125}`, `comparison="so với tháng 10"`, trend thẻ 1; (2) "Deal đang mở", cặp, `value={24}`, `delta={-3}`, `deltaFormat={{}}`, "so với tuần trước"; (3) "Tỷ lệ nghỉ việc", người trừ, `value={0.032}` với `format={{ style: 'percent', maximumFractionDigits: 1 }}`, `delta={0.4}`, `deltaFormat={(d, l) => \`${new Intl.NumberFormat(l).format(d)} điểm\`}`, `goodDirection="down"`, "so với quý 3", trend thẻ 3; (4) "Ngày phép còn lại", lịch, `value={9}`, `suffix="/ 12 ngày"`, `progress={{ value: 9, max: 12, label: 'Đã dùng 3 ngày', valueText: 'còn 75%' }}`. Mọi thẻ `href="#stat-…"`. Icon của story ở đầu file (đường ở "Đọc mockup"). Không ghim bề rộng chữ.
1. `StatRow` (K1 (a)), `tags: ['viewport-1440x720']`: khung 1280px, lưới `repeat(4, minmax(0, 1fr))` khoảng 16px. Play kiểm: số `fontSize` `'28px'`, `fontWeight` `'600'`; nhãn `'12.5px'`; thẻ `padding` `'16px'`, `rowGap` `'8px'`; sparkline 84 × 30; chip `padding` `'3px 8px 3px 6px'`; `.flg-stat-mid` `minHeight` `'32px'`; chip thẻ 3 `data-trend="bad"` và chữ `'+0,4 điểm'`; thẻ 2 `'−3'`; thanh thẻ 4 `aria-valuetext` `'còn 75%'`.
2. `StatStates` (K1 (b), (c)), `tags: ['viewport-1440x720']`: cùng hàng; thẻ 1 có `data-visual-hover=""`; thẻ 3 `loading`; play: `link('Deal đang mở').focus({ focusVisible: true })`, kiểm thẻ 2 `outlineStyle` `'solid'` (mọi chế độ); `aria-busy` của thẻ 3.
3. `StatCompact` (K1 (d), (e)), `tags: ['viewport-1440x720']`: hàng `display: flex; align-items: flex-start; gap: 28px`: (d) lưới 2 × 2 rộng 650px khoảng 12px với bốn thẻ; (e) lưới hai cột rộng 650px khoảng 12px: thẻ 2 có icon và không icon.
4. `StatOptions` (ngoài mockup), `tags: ['viewport-1440x720']`: khung 1280px, bốn cột khoảng 16px: thẻ 1 `size="sm"`; `Card` (`CardHeader` `CardTitle` "Tổng quan", `CardContent`) với thẻ 2 `surface={false}`; "Khách hàng mới" `value={18}` `delta={0.05}` `goodDirection="none"` (chip trung tính có mũi tên); "Ngày phép còn lại" `delta={0}` cùng `progress` (chip "0%" không mũi tên, thanh ở hàng riêng). Play kiểm: thẻ `sm` số `'20px'`, `padding` `'12px'`; thẻ trong Card không lớp `flg-surface`, `padding` `'0px'`; chip trung tính `data-trend="neutral"`; thanh của thẻ cuối là con trực tiếp của `.flg-stat`.

`no-visual`:
- `StatPressAnywhere` (phím và chuột thật; không có thì bỏ qua như `PressAnywhere` của List): thẻ `onSelect` (spy): bấm chuột vào số và vào sparkline → spy hai lần; thẻ `href="#stat-revenue"`: bấm vào so sánh → `location.hash` là `'#stat-revenue'`; thẻ `renderLink` (`data-router`): phần tử có `data-router` nhận click.
- `StatKeyboardRing`: `Tab` vào nhãn → `:focus-visible`, thẻ `outlineStyle` `'solid'`, `zIndex` `'1'`; `Enter` trên nhãn nút → spy.

Axe chạy sau play (`nested-interactive`: thẻ không chứa control nào khác).

- [ ] **Step 6: `Stat.mdx`** (khuôn của `Progress.mdx`; `<Meta of={Stories} />`): mở đầu, `import { Stat } from 'h2d-glass-ui'` với thẻ "Doanh thu tháng 11", `Canvas` `StatRow`; bảng props đủ §6.3 (`label`, `value`, `format`, `locale`, `suffix`, `delta`, `deltaFormat`, `goodDirection`, `comparison`, `icon`, `trend`, `progress`, `loading`, `href`, `renderLink`, `onSelect`, `surface`, `size`, `labels`); các mục: "Numbers and `format`" (số viết bằng `Intl`; `"1,28 tỷ ₫"` truyền là chuỗi; `{ style: 'currency', currency: 'VND', notation: 'compact' }` cho `"1,28 T ₫"` ở `vi-VN`; `compactDisplay: 'long'` cùng `suffix` cho "1,28 tỷ"); "The change" (`delta` là tỉ lệ mặc định; tuỳ chọn cho số tuyệt đối; hàm cho "+0,4 điểm"; lib viết "+" và "−"; `goodDirection="down"` cho tỷ lệ nghỉ việc; chữ ẩn `labels.increase`, `decrease`, `unchanged`); "Trend" (sparkline trang trí, `aria-hidden`); "Progress" (`progress.valueText` là chuỗi, dùng được ở trang server; tên của thanh); "Loading"; "A card that leads somewhere" (`href`, `renderLink` với `Link` của router, `onSelect`; tên là nhãn); "In a Card" (`surface={false}`); "A row of cards" (CSS của ứng dụng: `container-type: inline-size` trên khung, lưới bốn cột, `@container (width < 960px)` hai cột khoảng 12px, `@container (width < 520px)` một cột); "Server Components" (không hook; `renderLink`, hàm `deltaFormat` chạy trên server); `Canvas` `StatStates`, `StatCompact`, `StatOptions`; "Accessibility" (đọc nhãn, số, chữ của thay đổi, so sánh, thanh; màu không phải dấu duy nhất); "Do and don't".

- [ ] **Step 7: Chạy, thấy qua.** Run: `pnpm build && pnpm check:dist-css && pnpm check:contrast`; sáu lần chạy story của `src/components/stat`; `pnpm lint && pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS, cả axe.

- [ ] **Step 8: Commit**

```bash
git add src/styles/components/stat.css src/styles/index.css src/styles/preferences.css scripts/contrast-exceptions.ts scripts/check-dist-css.ts src/components/stat/Stat.stories.tsx src/components/stat/Stat.mdx
git commit -m "feat(stat): the look of K1, its preference rules and contrast labels, stories and docs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: `EmptyState` (N1 `disc`, N2 `row`)

**Files:**
- Create: `src/components/empty-state/EmptyState.tsx`, `src/components/empty-state/index.ts`, `src/styles/components/empty-state.css`, `src/components/empty-state/EmptyState.stories.tsx`, `src/components/empty-state/EmptyState.mdx`
- Modify: `src/styles/index.css`, `src/styles/preferences.css`, `scripts/contrast-exceptions.ts`, `scripts/check-dist-css.ts`, `scripts/rsc-probe.mjs`
- Test: `src/components/empty-state/EmptyState.test.tsx`, `src/components/empty-state/EmptyState.test-d.ts`

**Interfaces:**
- Consumes: `InboxIcon` (Task 1), `hasContent`, `devWarn`; `findNode` (Task 4).
- Produces: `EmptyStateVariant`, `EmptyStateProps` đúng §6.3; `export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(…)`, không hook. Mặc định `size="md"`, `tone="neutral"`, `variant="disc"`, `headingLevel={3}`, `icon={<InboxIcon />}`.

**Quyết định:**
- DOM đúng §6.3; `.flg-empty-state-icon` (`aria-hidden`) chỉ khi `hasContent(icon)` (nên `false`, `null` bỏ icon); `p.flg-empty-state-description` chỉ khi `hasContent(description)`; `.flg-empty-state-actions` chỉ khi `hasContent(actions)`. Không `role`, không vùng live.
- Cảnh báo: `"<EmptyState> variant is 'disc' or 'row'; 'disc' is used."`, `"<EmptyState> size is 'sm', 'md' or 'lg'; 'md' is used."`, `"<EmptyState> tone is 'neutral' or 'danger'; 'neutral' is used."`, `'<EmptyState> headingLevel is a whole number from 2 to 6; 3 is used.'`

- [ ] **Step 1: Viết test**

```tsx
it('draws N1 by default: the icon, an h3, the description and the actions, with no role', () => {
  const ref = createRef<HTMLDivElement>();
  const { container } = render(
    <EmptyState ref={ref} title="Chưa có hoạt động nào" description="Ghi chú, cuộc gọi và email…" actions={<button type="button">Thêm ghi chú</button>} className="mine" />,
  );
  const root = container.firstElementChild as HTMLElement;
  expect(ref.current).toBe(root);
  expect(root).toHaveClass('flg-empty-state', 'mine');
  expect([root.dataset.variant, root.dataset.size, root.dataset.tone]).toEqual(['disc', 'md', 'neutral']);
  expect(root).not.toHaveAttribute('role');
  const inner = root.firstElementChild as HTMLElement;
  expect(inner).toHaveClass('flg-empty-state-inner');
  expect([...inner.children].map((c) => c.className)).toEqual(['flg-empty-state-icon', 'flg-empty-state-text', 'flg-empty-state-actions']);
  expect(inner.children[0]).toHaveAttribute('aria-hidden', 'true');
  expect(inner.children[0]!.querySelectorAll('path')[0]).toHaveAttribute('d', 'M22 12h-6l-2 3h-4l-2-3H2');
  const heading = screen.getByRole('heading', { level: 3, name: 'Chưa có hoạt động nào' });
  expect(heading).toHaveClass('flg-empty-state-title');
  expect(heading.nextElementSibling!.tagName).toBe('P');
  expect(heading.nextElementSibling).toHaveClass('flg-empty-state-description');
});
it('takes its heading level from headingLevel, and 3 with a warning outside 2 to 6', () => {
  const { rerender } = render(<EmptyState title="x" headingLevel={4} />);
  expect(screen.getByRole('heading', { level: 4 })).toBeInTheDocument();
  rerender(<EmptyState title="x" headingLevel={1 as never} />);
  expect(screen.getByRole('heading', { level: 3 })).toBeInTheDocument();
  expect(warn).toHaveBeenCalledExactlyOnceWith(`${WARN_PREFIX} <EmptyState> headingLevel is a whole number from 2 to 6; 3 is used.`);
});
// RF5
it('draws only the title when it has nothing else, in both variants', () => {
  for (const variant of ['disc', 'row'] as const) {
    const { container, unmount } = render(<EmptyState variant={variant} title="Không có kết quả" icon={false} description="" actions={null} />);
    const inner = container.querySelector('.flg-empty-state-inner')!;
    expect([...inner.children].map((c) => c.className)).toEqual(['flg-empty-state-text']);
    expect([...inner.children[0]!.children].map((c) => c.className)).toEqual(['flg-empty-state-title']);
    unmount();
  }
});
```

Thêm: `icon` riêng (`<svg data-mine="" />` trong ô icon) và `icon={null}` (không ô); `variant="row" size="lg" tone="danger"` thành ba `data-*`; giá trị lạ của `variant`, `size`, `tone` → mặc định, đúng lời; `renderToString(<EmptyState title="x" headingLevel={2} />)` chứa `'<h2 class="flg-empty-state-title">x</h2>'`.

`EmptyState.test-d.ts`: `headingLevel` là `2 | 3 | 4 | 5 | 6 | undefined`, `// @ts-expect-error` `headingLevel: 1`; `variant` là `EmptyStateVariant | undefined` và `EmptyStateVariant` là `'disc' | 'row'`; `tone` là `'neutral' | 'danger' | undefined`, `// @ts-expect-error` `tone: 'accent'`; `icon` nhận `false`; `title` là `ReactNode` (không phải `string` của HTML); `expectTypeOf<EmptyStateProps>().toBeObject()`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/empty-state`. Expected: FAIL.

- [ ] **Step 3: Viết** `EmptyState.tsx` (không `'use client'`), `index.ts` (`EmptyState`, kiểu `EmptyStateProps`, `EmptyStateVariant`). Run Step 2. Expected: PASS.

- [ ] **Step 4: CSS.** `SHIPPED_CLASSES` thêm `'flg-empty-state'`, `'flg-empty-state-inner'`, `'flg-empty-state-icon'`, `'flg-empty-state-text'`, `'flg-empty-state-title'`, `'flg-empty-state-description'`, `'flg-empty-state-actions'` sau các lớp Stat; `pnpm build && pnpm check:dist-css` FAIL. Rồi `empty-state.css` (import sau `stat.css`), giá trị §4.3 "EmptyState":
- Chung: gốc `box-sizing: border-box; min-width: 0; color: var(--flg-text); font-family: var(--flg-font-sans); font-weight: var(--flg-weight-regular)`; `-inner` `box-sizing: border-box`; `-icon` `display: grid; flex: none; place-items: center; box-sizing: border-box`; `-text` cột `gap: 4px; min-width: 0`; `-title` `margin: 0; color: var(--flg-text); font-size: var(--flg-text-md); font-weight: var(--flg-weight-semibold); line-height: 1.3`; `-description` `margin: 0; color: var(--flg-text-muted); font-size: var(--flg-text-sm); line-height: 1.45`; `-actions` `display: flex; flex-wrap: wrap; gap: 8px`.
- `disc` (`.flg-empty-state[data-variant='disc']`): `-inner` cột căn giữa, `text-align: center`, đệm/khoảng theo bảng `sm` `20px 16px`/4px, `md` `28px 24px`/6px, `lg` `40px 24px`/6px; `-icon` `--flg-empty-state-ring: var(--flg-control-track)`, tròn, viền 1px trong suốt, nền `linear-gradient(var(--flg-glass-tint), var(--flg-glass-tint))` padding-box trên `var(--flg-glass-border)` border-box, `backdrop-filter`/`-webkit-backdrop-filter: var(--flg-glass-filter)`, `box-shadow: 0 0 0 <vòng> var(--flg-empty-state-ring), var(--flg-glass-shadow)`, `color: var(--flg-text-muted)`; đĩa/vòng/cách dưới và icon: `sm` 40/5/8, 18; `md` 56/7/10, 24; `lg` 76/10/14, 32; mô tả `max-width` 340/340/440; `-actions` `justify-content: center`, `margin-top` 8/12/16; `[data-tone='danger']` vòng `color-mix(in srgb, var(--flg-danger) 14%, transparent)`, icon `--flg-danger`.
- `row` (`[data-variant='row']`): gốc `container: flg-empty-state / inline-size; width: 100%; width: -webkit-fill-available; width: -moz-available; width: stretch` (chuỗi của Stepper); `-inner` lưới `auto minmax(0, 1fr) auto`, `align-items: center`; khoảng/đệm `sm` `4px 12px`/`14px 16px`, `md` `6px 14px`/`8px 0`, `lg` `8px 18px`/`28px 4px`; `-icon` nền `--flg-control-track`, màu chữ mờ, cỡ/bo/icon `sm` 32/`--flg-radius-md`/16, `md` 40/`--flg-radius-md`/20 với `margin-top: 1px`, `lg` 56/`--flg-radius-lg`/28; `-text` `gap: 2px`; mô tả `max-width: 520px`; `danger`: nền `color-mix(in srgb, var(--flg-danger) var(--flg-status-bg-alpha), transparent)`, icon `--flg-danger`; `@container flg-empty-state (width < 560px)`: `-inner` `grid-template-columns: auto minmax(0, 1fr); align-items: start`, `-actions` `grid-column: 2; margin-top: 8px`.
- Cỡ chữ (đứng **sau** các quy tắc variant, cùng độ cụ thể, để `row` `lg` giữ khoảng chữ 6px như mockup): `sm` tiêu đề `--flg-text-sm`, mô tả `--flg-text-xs`; `lg` tiêu đề `--flg-text-lg`, mô tả `--flg-text-md`, `-text` `gap: 6px`.

`preferences.css`, khối forced colors: `.flg-empty-state-icon { background: none; box-shadow: none; border: 1px solid CanvasText; color: CanvasText; }` (đĩa và ô; tông lỗi nằm ở chữ). Không quy tắc contrast-more (icon trang trí, §4.4 "Không đo").

`contrast-exceptions.ts`, `D[6]`: chèn `'the description of an EmptyState, '` ngay sau phần Stat của Task 5.

Run: `pnpm build && pnpm check:dist-css && pnpm check:contrast`. Expected: PASS.

- [ ] **Step 5: `check:rsc`**: `...['disc', 'row'].map((variant) => ({ label: \`EmptyState ${variant} with headingLevel 4\`, file: '../dist/components/empty-state/EmptyState.js', exportName: 'EmptyState', element: (C) => createElement(C, { variant, title: 'Nothing yet', description: 'd', actions: createElement('a', { href: '/new' }, 'New'), headingLevel: 4 }), expect: { type: 'div', className: 'flg-empty-state' }, check: (tree) => { if (!findNode(tree, (node) => node.type === 'h4')) throw new Error('the title is not an h4'); } }))`. Run: `pnpm build && pnpm check:rsc`. Expected: PASS.

- [ ] **Step 6: Story** (`title: 'Components/EmptyState'`, chữ của brief mockup ở "Đọc mockup"; icon và nút ở đó; khung trang `(c)` là CSS của story theo `.mk-page`, `.mk-page-title`, `.mk-page-sub`: cột `gap: 8px`, đệm `16px 20px 20px`, viền 1px `--flg-control-border`, bo `--flg-radius-lg`; EmptyState trong trang `flex: 1`, `disc` căn giữa dọc):
1. `EmptyStateDisc` (N1 (a), (c), (d)), `tags: ['viewport-1440x900']`: hàng 1: Card 520px "Hoạt động" (`CardHeader`, `CardTitle`) với EmptyState `md` `headingLevel={4}` "Chưa có hoạt động nào", mô tả "Ghi chú, cuộc gọi và email với khách hàng sẽ hiện ở đây.", nút "Thêm ghi chú" (`primary`), "Lên lịch hẹn" (`secondary`); hàng 2 (`align-items: stretch`, khoảng 20px): trang 892px "Khách hàng" / "CRM · 0 khách hàng" với EmptyState `lg` icon hai người "Bạn chưa có khách hàng nào", "Thêm khách hàng đầu tiên hoặc nhập từ tệp CSV.", "Thêm khách hàng", "Nhập từ CSV"; Card 420px "Hoạt động" với EmptyState `md` `tone="danger"` `headingLevel={4}` icon mây gạch "Không tải được dữ liệu", "Kiểm tra kết nối rồi thử lại.", "Thử lại". Play kiểm: đĩa `md` 56 × 56, `lg` 76 × 76; tiêu đề `md` `'15.5px'`, `lg` `'20px'`; nút cách chữ `md` 12px (hiệu toạ độ); mô tả `maxWidth` `'340px'` / `'440px'`.
2. `EmptyStateRow` (N2 (a), (c), (d)), cùng nội dung với `variant="row"`. Play kiểm: Card (a) 520px nên EmptyState hẹp hơn 560px: nút nằm dưới chữ (`actions.top ≥ text.bottom`), cột 2 (`gridColumnStart` `'2'`); trang (c): nút cùng hàng với chữ; ô icon `md` 40, `lg` 56.

`no-visual`:
- `EmptyStateRowWidths`: `row` `md` có nút trong hộp 559px và 560px: 559 → nút dưới chữ; 560 → nút cùng hàng (`actions.top < text.bottom`).
- `EmptyStateInFlexRow`: `row` trong cha `display: flex` rộng 600px → `offsetWidth` của gốc là 600 (không co về 0, §10).

- [ ] **Step 7: `EmptyState.mdx`**: mở đầu, import, `Canvas` `EmptyStateDisc`; bảng props (§6.3); "Two variants" (`disc` mặc định, `row` gọn, nút xuống dưới chữ khi khối hẹp hơn 560px, `Canvas` `EmptyStateRow`); "Sizes" (`sm` trong ô hay thẻ thấp, `md` trong khối, `lg` cả trang); "A load that failed" (`tone="danger"`, nút thử lại; không `role="alert"`); "The heading" (`headingLevel={4}` trong Card có `CardTitle`; không `asChild`); "Icon" (`InboxIcon` mặc định, icon riêng, `icon={false}`); "In a DataGrid" (link tới mục "Empty state" của DataGrid); "Accessibility" (không phải vùng live: ứng dụng tự báo khi nó hiện sau một thao tác; icon `aria-hidden`); "Do and don't".

- [ ] **Step 8: Chạy, thấy qua.** Run: unit (hai project) `src/components/empty-state`; sáu lần chạy story của `src/components/empty-state`; `pnpm typecheck && pnpm lint && pnpm format:check && pnpm check:use-client && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS, cả axe (`heading-order`).

- [ ] **Step 9: Commit**

```bash
git add src/components/empty-state src/styles/components/empty-state.css src/styles/index.css src/styles/preferences.css scripts/contrast-exceptions.ts scripts/check-dist-css.ts scripts/rsc-probe.mjs
git commit -m "feat(empty-state): EmptyState, a glass disc (N1) or a compact row (N2), server-safe

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: DataGrid `empty`

**Files:**
- Create: `src/components/data-grid/empty-content.ts`
- Modify: `src/components/data-grid/types.ts`, `src/components/data-grid/DataGrid.tsx`, `src/components/data-grid/grid-context.ts`, `src/components/data-grid/parts/Body.tsx`, `src/components/data-grid/parts/EmptyRow.tsx`, `src/components/data-grid/grid-dom.ts`, `src/components/data-grid/hooks/use-grid-keyboard.ts`, `src/components/data-grid/index.ts`, `src/index.ts`, `src/styles/components/data-grid.css`, `src/styles/preferences.css`, `scripts/check-dist-css.ts`, `src/components/data-grid/DataGridFiltering.stories.tsx`, `src/components/data-grid/DataGrid.mdx`
- Test: `src/components/data-grid/DataGrid.empty.test.tsx` (mới), `src/components/data-grid/DataGrid.test-d.ts`

**Interfaces:**
- Consumes: `EmptyState` (Task 6, story và docs), `hasContent`, `devWarn`, `clearFilter` (của `useGridFilter`), `useReleaseControls`.
- Produces:

```ts
// types.ts
export type DataGridEmptyReason = 'noData' | 'noMatches';
// DataGridProps, after `loading`:
empty?: ReactNode | ((reason: DataGridEmptyReason, clear: () => void) => ReactNode);

// empty-content.ts
export function emptyContentOf(
  empty: DataGridProps<unknown>['empty'],
  reason: DataGridEmptyReason,
  clear: () => void,
): ReactNode | undefined; // undefined: the grid's own cell for that reason

// grid-context.ts: RowsContextValue gains `emptyContent: ReactNode | undefined` (default undefined)
// use-grid-keyboard.ts: GridKeyboardOptions gains `emptyControls: boolean`
// grid-dom.ts: EMPTY_PLACE_SELECTOR = '.flg-data-grid-empty-cell[tabindex]'
```

**Quyết định:**
- `emptyContentOf`: không có `empty` → `undefined`; là hàm → gọi trong `try` (throw: `devWarn('<DataGrid> empty threw; the default empty cell is shown.')`, `undefined`); kết quả (hay chính `empty`) mà `hasContent` sai → `undefined` (Claude chốt 2).
- `DataGrid.tsx`: `const emptyContent = placeholder === 'empty' ? emptyContentOf(empty, filtering ? 'noMatches' : 'noData', clearFilter) : undefined;` (không gọi khi đang tải); `emptyCell: placeholder === 'empty' && (filtering || emptyContent !== undefined)`; `useGridKeyboard({ …, emptyControls: emptyContent !== undefined })`; `rowsShown` mang `emptyContent` (thêm vào deps của `useMemo`).
- `use-grid-keyboard.ts`: `useReleaseControls(tableRef, hasCustomCells || details || emptyControls)`.
- `Body.tsx` đọc `emptyContent` cùng `placeholder` từ `RowsContext` và render `<EmptyRow content={emptyContent} />`; `EmptyRow({ content }: { content?: ReactNode })`: có `content` → `<td className="flg-data-grid-empty-cell" colSpan={span} tabIndex={active?.row === 0 ? 0 : -1}><div className="flg-data-grid-empty-content" data-custom="">{content}</div></td>` (không `data-home`: ô là chỗ, như ô chi tiết); không có → hai nhánh cũ, từng byte.
- `EMPTY_PLACE_SELECTOR` khớp ô `noMatches` mặc định (có `tabIndex={-1}`) và ô của `empty`; ô `noData` mặc định không có `tabindex` nên không phải chỗ.
- `data-grid.css`, sau `.flg-data-grid-empty-title`: `.flg-data-grid-empty-content[data-custom] { padding: 0; font-weight: var(--flg-weight-regular); text-align: start; }` (§4.3), và (Claude chốt 3) `.flg-data-grid-table .flg-data-grid-empty-cell:focus-visible { outline: 2px solid var(--flg-focus-outline-color); outline-offset: -2px; box-shadow: inset 0 0 0 2px var(--flg-accent-solid); }`. `preferences.css`, forced colors, cạnh quy tắc ô có focus: `.flg-data-grid-table .flg-data-grid-empty-cell:focus-visible { outline: 2px solid CanvasText; outline-offset: -2px; box-shadow: none; }`.

- [ ] **Step 1: Viết test** `DataGrid.empty.test.tsx` (khung của `DataGrid.filter.test.tsx`: `Order`, `ORDERS`, `COLUMNS`, `NONE`, `Orders`, `grid`, `stops`, `head`, `press`, `clearButton`; Tab trong ô như `'cycles with Tab and Shift+Tab inside the cell, and does not leave it'` của `DataGrid.keyboard.test.tsx`):

```tsx
const cell = () => grid().querySelector<HTMLElement>('.flg-data-grid-empty-cell')!;

it('draws a node of empty in place of the words of both reasons, in a box marked data-custom', () => {
  const { rerender } = render(<Orders data={[]} empty={<p>Nothing yet</p>} />);
  expect(cell().innerHTML).toBe('<div class="flg-data-grid-empty-content" data-custom=""><p>Nothing yet</p></div>');
  expect(cell()).not.toHaveAttribute('data-home');
  expect(stops()).toEqual([cell()]);
  rerender(<Orders defaultFilter={NONE} empty={<p>Nothing yet</p>} />);
  expect(cell()).toHaveTextContent(/^Nothing yet$/);
  expect(screen.queryByRole('button', { name: 'Clear filter' })).toBeNull();
});
it('calls a function of empty with the reason and clear, and draws what it returns', () => {
  const onFilterChange = vi.fn();
  const empty = vi.fn((reason: DataGridEmptyReason, clear: () => void) => (
    <button type="button" onClick={clear}>{reason}</button>
  ));
  const { rerender } = render(<Orders data={[]} empty={empty} />);
  expect(cell()).toHaveTextContent('noData');
  rerender(<Orders defaultFilter={NONE} empty={empty} onFilterChange={onFilterChange} />);
  fireEvent.click(screen.getByRole('button', { name: 'noMatches' }));
  expect(onFilterChange).toHaveBeenCalledExactlyOnceWith({});
  expect(grid().querySelectorAll('tbody > tr.flg-data-grid-row')).toHaveLength(12);
});
// RF1
it.each([null, undefined, false, ''])('keeps the default cell of a reason the function gives %s for', (nothing) => {
  render(<Orders defaultFilter={NONE} empty={(reason) => (reason === 'noData' ? <p>Empty</p> : nothing)} />);
  expect(clearButton().closest('td')).toHaveAttribute('data-home', 'control');
  expect(stops()).toEqual([clearButton()]);
});
// RF1
it('keeps the default words with empty={false}', () => {
  render(<Orders data={[]} empty={false} />);
  expect(cell().innerHTML).toBe('<div class="flg-data-grid-empty-content">No data</div>');
  expect(cell()).not.toHaveAttribute('tabindex');
});
it('warns once and draws the default cell when the function throws', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const empty = () => { throw new Error('x'); };
  const { rerender } = render(<Orders data={[]} empty={empty} />);
  rerender(<Orders data={[]} empty={empty} caption="Orders again" />);
  expect(cell().textContent).toBe('No data');
  expect(warn).toHaveBeenCalledExactlyOnceWith(`${WARN_PREFIX} <DataGrid> empty threw; the default empty cell is shown.`);
});
it('does not call empty while the grid loads', () => {
  const empty = vi.fn(() => <p>x</p>);
  render(<Orders data={[]} loading empty={empty} />);
  expect(empty).not.toHaveBeenCalled();
});
```

Bàn phím (mỗi cái một `it`, cho cả `data={[]}` lẫn `defaultFilter={NONE}`, `empty={<div><button type="button">Add</button><button type="button">Import</button></div>}`):
- `'takes the buttons of the content out of the Tab order: the cell is the one stop'`: `stops()` là `[cell()]`; hai nút `tabindex="-1"`.
- `'is reached by ↓ from a title and left by ↑'`: focus `head('Customer')`, `press(…, 'ArrowDown')` → `document.activeElement` là `cell()`; `press(cell(), 'ArrowUp')` → tiêu đề đó.
- `'goes into its first control with Enter or F2, cycles with Tab, and comes back with Esc or F2'`: Enter → nút Add; Tab → Import; Tab → Add; Esc → `cell()`; F2 → Add; F2 → `cell()`; `stops()` là `[cell()]` sau cùng.
- `'moves nowhere by ← → Home End and ↓, and cancels them'` (như test của ô trống do lọc).
- `'makes the cell the place when a button in it is pressed, and the button keeps the focus'`: focus một tiêu đề; `fireEvent.mouseDown(Import)`, `Import.focus()` → `document.activeElement` là Import, `cell()` `tabindex="0"`.
- `'renders the content of empty on a server'`: `renderToString(<Orders data={[]} empty={<p>Nothing yet</p>} />)` chứa `'data-custom=""'` và `'Nothing yet'`.

`DataGrid.test-d.ts`: `DataGridProps<Order>['empty']` là `ReactNode | ((reason: DataGridEmptyReason, clear: () => void) => ReactNode) | undefined`; `DataGridEmptyReason` là `'noData' | 'noMatches'`; `empty: (reason) => (reason === 'noData' ? 'x' : null)` nhận; `// @ts-expect-error` `empty: (reason: 'other') => null`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/data-grid/DataGrid.empty.test.tsx src/components/data-grid/DataGrid.test-d.ts`. Expected: FAIL (prop chưa có).

- [ ] **Step 3: Viết** theo Interfaces và Quyết định; `DataGridEmptyReason` vào `export type { … } from './types'` của `data-grid/index.ts` và vào khối DataGrid của `src/index.ts`; JSDoc của `empty` (§6.3: "What an empty grid shows instead of its words: a node for both reasons, or a function of the reason and of `clear`, which clears the search and every condition. A function that returns nothing (null, undefined, false, '') leaves that reason to the grid. With content of yours the empty cell is a place of the keyboard: Enter or F2 goes into its controls, Esc or F2 comes back.").

- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/components/data-grid src/index.test.ts`. Expected: PASS, mọi test cũ của grid (cả `index.exports.test.ts`). Run: `git diff --numstat 63f9bf8 -- 'src/components/data-grid/*.test.tsx' 'src/components/data-grid/*.test.ts' 'src/components/data-grid/hooks/*.test.*'`. Expected: chỉ dòng thêm (cột xoá 0), ngoài `DataGrid.datetime-edit.test.tsx` của Task 0 cũng chỉ thêm.

- [ ] **Step 5: CSS và `check:dist-css`.** `check-dist-css.ts`, mảng `requirements`, thêm: `['data-grid.css', 'ships the box of the content of empty', /\.flg-data-grid-empty-content\[data-custom\]/.test(read('data-grid.css'))]`. Run: `pnpm build && pnpm check:dist-css` → FAIL; viết CSS của Quyết định → PASS.

- [ ] **Step 6: Story** (`DataGridFiltering.stories.tsx`, Claude chốt 10):
1. `DataGridEmpty` (N1 (b), N2 (b)): hai Card 792px xếp cách 20px, mỗi Card một DataGrid `caption="Deal đang mở"`, `variant="lined"`, `locale="vi-VN"`, `paging={false}`, `filterRow`, cột của "Đọc mockup", năm deal không có khách "Bình Minh", `defaultFilter={{ columns: { customer: { operator: 'contains', value: 'Bình Minh' } } }}`, `empty={(reason, clear) => reason === 'noMatches' ? <EmptyState variant=… size="sm" headingLevel={4} icon={<FunnelXIcon />} title="Không có kết quả phù hợp" description="Thử bỏ bớt điều kiện lọc." actions={<Button variant="secondary" size="sm" onClick={clear}>Xoá bộ lọc</Button>} /> : <EmptyState variant=… size="sm" headingLevel={4} title="Chưa có deal nào" />}`; Card trên `disc`, dưới `row`. Play kiểm: không dòng dữ liệu; `.flg-data-grid-empty-content[data-custom]` `paddingTop` `'0px'`, `fontWeight` `'400'`, `textAlign` `'start'`; không `.flg-data-grid-empty-title`; tiêu đề `h4` "Không có kết quả phù hợp"; ô lọc Khách hàng `'Bình Minh'`; hộp nội dung rộng bằng `--flg-data-grid-frame-width` của grid (±1). Story đi qua phép kiểm tương đương CSS tách (id `components-datagrid-filtering--data-grid-empty`).
2. `EmptyCellKeys` (`no-visual`, phím thật; không có thì bỏ qua): ↓ từ tiêu đề Khách hàng → ô `:focus-visible`, `outlineStyle` `'solid'`; Enter → "Xoá bộ lọc"; Tab giữ trong ô (một nút: vẫn nút đó); Esc → ô; Tab → focus ra khỏi grid; Shift+Tab → ô; Enter, Space trên nút → bộ lọc xoá, dòng trở lại.

- [ ] **Step 7: `DataGrid.mdx`.** Import `* as FilteringStories from './DataGridFiltering.stories'`. Mục `### Empty state` ở cuối "## Loading and empty": `empty` là node hay hàm `(reason, clear)`; `'noMatches'` khi grid trống vì bộ lọc (cả chế độ server), không thì `'noData'`; hàm trả không có gì thì lý do đó giữ ô của grid (ví dụ `empty={(reason, clear) => reason === 'noData' ? <EmptyState … /> : null}`); hàm throw thì ô của grid và một cảnh báo; nội dung của bạn mang đệm của nó (EmptyState `sm`), grid bỏ đệm 26px và chữ đậm; `headingLevel` theo trang (`4` dưới `caption`); nút gọi `clear`; bàn phím (một chỗ, Enter/F2 vào, Tab vòng, Esc/F2 ra); `Canvas of={FilteringStories.DataGridEmpty}`. Bảng props: dòng `empty` sau `loading`. "Cells that hold controls": một câu "The empty cell holds controls of yours when `empty` draws it, and is that kind of place."

- [ ] **Step 8: Chạy, thấy qua.** Run: sáu lần chạy story của `src/components/data-grid`; `pnpm typecheck && pnpm lint && pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS; mọi story DataGrid cũ PASS.

- [ ] **Step 9: Commit**

```bash
git add src/components/data-grid src/index.ts src/styles/components/data-grid.css src/styles/preferences.css scripts/check-dist-css.ts
git commit -m "feat(data-grid): empty, the app's own content for an empty grid, and a place of the keyboard

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: `rating-steps.ts`

**Files:**
- Create: `src/components/rating/rating-steps.ts`
- Test: `src/components/rating/rating-steps.test.ts`

**Interfaces:**
- Produces:

```ts
export type RatingPrecision = 1 | 0.5;
export function ratingSteps(max: number, precision: RatingPrecision): number[];             // precision, 2·precision, …, max
export function snapToStep(value: number, max: number, precision: RatingPrecision): number;  // nearest of 0, precision, …, max (half up), never −0; 0 is not rated
export function fillOf(value: number | null, index: number): number;                          // clamp(value − index, 0, 1) to 4 decimals; 0 for null
export function valueAtPointer(offsetX: number, width: number, index: number, precision: RatingPrecision): number;
```

`valueAtPointer`: `precision` 1 → `index + 1`; 0.5 → `offsetX < width / 2 ? index + 0.5 : index + 1`.

- [ ] **Step 1: Viết test**

```ts
it('lists the steps of 5 and 10 stars, whole and half', () => {
  expect(ratingSteps(5, 1)).toEqual([1, 2, 3, 4, 5]);
  expect(ratingSteps(5, 0.5)).toEqual([0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5]);
  expect(ratingSteps(10, 1)).toHaveLength(10);
  expect(ratingSteps(10, 0.5)).toHaveLength(20);
  expect(ratingSteps(10, 0.5).at(-1)).toBe(10);
});
it('rounds to the nearest step, a half up, and clamps into 0 to max, 0 being not rated', () => {
  expect([3.7, 3.2, 3.5].map((v) => snapToStep(v, 5, 1))).toEqual([4, 3, 4]);
  expect([3.74, 3.75, 5.2].map((v) => snapToStep(v, 5, 0.5))).toEqual([3.5, 4, 5]);
  expect([0.2, 0.5, 0, -2, 7].map((v) => snapToStep(v, 5, 1))).toEqual([0, 1, 0, 0, 5]);
  expect([0.2, 0.25, 0].map((v) => snapToStep(v, 5, 0.5))).toEqual([0, 0.5, 0]);
  expect(Object.is(snapToStep(-0.2, 5, 1), 0)).toBe(true);
});
it('fills each star by its part of the value', () => {
  expect([0, 1, 2, 3, 4].map((index) => fillOf(4.3, index))).toEqual([1, 1, 1, 1, 0.3]);
  expect(fillOf(3.5, 3)).toBe(0.5);
  expect(fillOf(0.25, 0)).toBe(0.25);
  expect(fillOf(null, 0)).toBe(0);
});
it('reads the star, and its half with precision 0.5, under the pointer', () => {
  expect([valueAtPointer(5, 28, 3, 1), valueAtPointer(27, 28, 3, 1)]).toEqual([4, 4]);
  expect([valueAtPointer(13.99, 28, 3, 0.5), valueAtPointer(14, 28, 3, 0.5)]).toEqual([3.5, 4]);
  expect([valueAtPointer(-3, 28, 0, 0.5), valueAtPointer(40, 28, 0, 0.5)]).toEqual([0.5, 1]);
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/rating/rating-steps.test.ts`. Expected: FAIL.

- [ ] **Step 3: Viết** `rating-steps.ts` (không `'use client'`).

- [ ] **Step 4: Chạy, thấy qua.** Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/rating/rating-steps.ts src/components/rating/rating-steps.test.ts
git commit -m "feat(rating): the steps, the fill of a star and the value under the pointer

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: `Rating`: hành vi

**Files:**
- Create: `src/components/rating/Rating.tsx`, `src/components/rating/index.ts`
- Modify: `scripts/check-use-client.ts`
- Test: `src/components/rating/Rating.test.tsx`, `src/components/rating/Rating.test-d.ts`

**Interfaces:**
- Consumes: Task 8; `StarIcon` (Task 1); `useControllableState`, `useFormReset`, `useFieldContext`, `useFieldProps`, `markAsFieldGroup`, `FieldContext`, `useRequireName`, `mergeRefs`, `withDefaults`, `dataAttr`, `devWarn`.
- Produces: `RatingLabels`, `RatingProps` đúng §6.3 (`precision?: RatingPrecision`); `export const Rating = markAsFieldGroup(forwardRef<HTMLDivElement, RatingProps>(…))`, `'use client'`. Mặc định `max={5}`, `precision={1}`, `allowClear={true}`, `size="md"`, `labels = { value: (n, max, word) => (word ? \`${n} out of ${max} stars, ${word}\` : \`${n} out of ${max} stars\`), readOnly: (v, max) => \`Rated ${v} out of ${max}\`, noValue: 'Not rated' }`.

**Quyết định:**
- DOM nhập đúng §6.3; mỗi sao `span.flg-rating-star` với `style={{ '--flg-rating-fill': fillOf(shown, index) }}`, `data-filled` (phần tô > 0), `data-hovered` (sao `ceil(preview) − 1`), `svg.flg-rating-shape` (`<StarIcon className="flg-rating-shape" />`), rồi một radio (`precision` 1) hay hai radio `data-half="start"` (giá trị `index + 0.5`) và `"end"` (`index + 1`). Radio: `name` (`useId` khi không có), `value` là `String(step)`, `form`, `required`, `disabled`, `checked={current === step}` (Claude chốt 8), `aria-label={labels.value(step, max, valueLabels?.[Math.ceil(step) - 1])}`. `span.flg-rating-label` (`aria-hidden`) khi chữ của `preview ?? current` có. Gốc: `role="radiogroup"`, `data-size`, `data-invalid`, `data-disabled`, `aria-labelledby` (Field), `aria-describedby`, `aria-required`, như SegmentedControl (Field con trực tiếp, `FieldContext.Provider value={null}` cho con).
- `icon` riêng: sao có `data-icon`, thay `svg` bằng hai `span.flg-rating-shape` (`aria-hidden`) cùng `icon`, cái thứ hai `data-fill`.
- Giá trị: `useControllableState<number | null>` (`value === undefined` là uncontrolled; `null` là controlled chưa chấm); giá trị nhập vào (prop) qua `snapToStep` sau kiểm hữu hạn, và kết quả `0` là `null` (Claude chốt 6); `onValueChange` chỉ từ người dùng.
- Xem trước: `onPointerMove` trên `.flg-rating-stars`: bỏ qua `pointerType === 'touch'`, `disabled`, `readOnly`; sao dưới con trỏ là `event.target.closest('.flg-rating-star')`, `valueAtPointer(clientX − rect.left, rect.width, index, precision)`; `onPointerLeave` → bỏ xem trước.
- Bỏ chấm: `click` trên radio đã chọn, hay `keydown` `' '` trên radio đã chọn, khi `allowClear` và không `disabled` → `preventDefault` (phím), `setValue(null)`; focus ở lại radio.
- Reset (`useFormReset(rootRef, …, form)`): bỏ xem trước; uncontrolled về `defaultValue` đã làm tròn (hay `null`); rồi `checked` của mọi radio = (giá trị của nó === giá trị Rating giữ sau reset).
- Chỉ đọc: `<div className="flg-rating" role="img" aria-label={value === null ? labels.noValue : labels.readOnly(value, max)} data-readonly="" data-size>`, các sao không radio, không chữ mức, giá trị kẹp `[0, max]` không làm tròn, và `0` sau kẹp là `null` (tên `labels.noValue`, input ẩn rỗng; Claude chốt 6); có `name` thì `<input type="hidden" name value={value ?? ''} form />`. Không phải control của Field (không `aria-labelledby`, `aria-describedby`), không `useRequireName`.
- Cảnh báo (`prop` là `'value'` hay `'defaultValue'`):
  - `'<Rating> max is a whole number of 1 or more; 5 is used.'`
  - `'<Rating> precision is 1 or 0.5; 1 is used.'`
  - `` `<Rating> ${prop} is not a finite number; it is read as not rated.` ``
  - `` `<Rating> ${prop} is outside the range of the stars; it is clamped into it.` `` (dưới `0` hay trên `max`; đúng `0` là chưa chấm, không cảnh báo)
  - `` `<Rating> ${prop} is not a multiple of precision; it is rounded to the nearest step.` `` (không cho chỉ đọc)
  - `'<Rating> valueLabels does not have max words; a star past its end has no word.'`
  - `'<Rating> onValueChange is never called while readOnly.'`
  - `"<Rating> size is 'sm', 'md' or 'lg'; 'md' is used."`
  - thiếu tên: `useRequireName(…, 'Rating')` (`'<Rating> needs a name: pass aria-label or aria-labelledby.'`).

- [ ] **Step 1: Viết test** (`radio(name)` = `screen.getByRole('radio', { name })`; `star(i)` = sao thứ `i` (từ 0) trong `.flg-rating-stars`; `fills()` = mảng `--flg-rating-fill` của các sao, dạng số; `stubStars(width)` gán `getBoundingClientRect` của sao thứ `i` là `{ left: i * width, width }`; `press` như các test grid):

```tsx
const WORDS = ['Tệ', 'Tạm', 'Ổn', 'Tốt', 'Rất tốt'];

it('is a radiogroup of five stars, one native radio each, named for its level', () => {
  render(<Rating aria-label="Score" />);
  const group = screen.getByRole('radiogroup', { name: 'Score' });
  expect(group).toHaveClass('flg-rating');
  expect(group.querySelectorAll('.flg-rating-star')).toHaveLength(5);
  expect(screen.getAllByRole('radio').map((r) => r.getAttribute('aria-label'))).toEqual(
    ['1 out of 5 stars', '2 out of 5 stars', '3 out of 5 stars', '4 out of 5 stars', '5 out of 5 stars'],
  );
  expect(new Set(screen.getAllByRole('radio').map((r) => r.getAttribute('name'))).size).toBe(1);
  expect(screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(false);
  expect(group.querySelector('.flg-rating-label')).toBeNull();
});
it('names each radio with the word of its star, and shows the word of the value', () => {
  render(<Rating aria-label="Skill" defaultValue={4} valueLabels={WORDS} />);
  expect(radio('4 out of 5 stars, Tốt')).toBeChecked();
  expect(document.querySelector('.flg-rating-label')).toHaveTextContent('Tốt');
  expect(document.querySelector('.flg-rating-label')).toHaveAttribute('aria-hidden', 'true');
  expect(fills()).toEqual([1, 1, 1, 1, 0]);
  expect([...document.querySelectorAll('.flg-rating-star')].map((s) => s.hasAttribute('data-filled'))).toEqual([true, true, true, true, false]);
});
it('has two radios a star with precision 0.5, and fills half a star for 3.5', () => {
  render(<Rating aria-label="x" precision={0.5} defaultValue={3.5} />);
  expect(screen.getAllByRole('radio').map((r) => (r as HTMLInputElement).value)).toEqual(['0.5', '1', '1.5', '2', '2.5', '3', '3.5', '4', '4.5', '5']);
  expect((screen.getAllByRole('radio')[6] as HTMLInputElement).checked).toBe(true);
  expect(screen.getAllByRole('radio')[6]).toHaveAttribute('data-half', 'start');
  expect(fills()).toEqual([1, 1, 1, 0.5, 0]);
});
it('previews the level under the pointer and its word, and goes back when the pointer leaves', () => {
  render(<Rating aria-label="x" defaultValue={4} valueLabels={WORDS} />);
  stubStars(28);
  fireEvent.pointerMove(star(1), { pointerType: 'mouse', clientX: 40 });
  expect(fills()).toEqual([1, 1, 0, 0, 0]);
  expect(document.querySelector('.flg-rating-label')).toHaveTextContent('Tạm');
  expect(star(1)).toHaveAttribute('data-hovered');
  fireEvent.pointerLeave(document.querySelector('.flg-rating-stars')!);
  expect(fills()).toEqual([1, 1, 1, 1, 0]);
  expect(document.querySelector('[data-hovered]')).toBeNull();
});
it('previews half a star with precision 0.5 by where the pointer is in it', () => {
  render(<Rating aria-label="x" precision={0.5} />);
  stubStars(28);
  fireEvent.pointerMove(star(3), { pointerType: 'mouse', clientX: 84 + 10 });
  expect(fills()).toEqual([1, 1, 1, 0.5, 0]);
  fireEvent.pointerMove(star(3), { pointerType: 'mouse', clientX: 84 + 20 });
  expect(fills()).toEqual([1, 1, 1, 1, 0]);
});
it('previews nothing for touch, and nothing while disabled', () => {
  // pointerType 'touch' → fills unchanged; disabled → fills unchanged
});
it('chooses a level with a press, and clears with a press on the chosen one', () => {
  const onValueChange = vi.fn();
  render(<Rating aria-label="x" defaultValue={4} onValueChange={onValueChange} />);
  fireEvent.click(radio('2 out of 5 stars'));
  fireEvent.click(radio('2 out of 5 stars'));
  expect(onValueChange.mock.calls).toEqual([[2], [null]]);
  expect(screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(false);
});
it('keeps the chosen level on a second press with allowClear={false}', () => { /* click 4 twice → no call, 4 checked */ });
it('clears with Space on the chosen level, and leaves Space on another to the browser', () => {
  const onValueChange = vi.fn();
  render(<Rating aria-label="x" defaultValue={4} onValueChange={onValueChange} />);
  act(() => radio('4 out of 5 stars').focus());
  expect(press(radio('4 out of 5 stars'), ' ')).toBe(true);
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
  expect(document.activeElement).toBe(radio('4 out of 5 stars'));
  expect(press(radio('2 out of 5 stars'), ' ')).toBe(false);
});
it('asks a controlled parent and shows what it holds', () => {
  const onValueChange = vi.fn();
  const { rerender } = render(<Rating aria-label="x" value={2} onValueChange={onValueChange} />);
  fireEvent.click(radio('4 out of 5 stars'));
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(4);
  expect(radio('2 out of 5 stars')).toBeChecked();
  rerender(<Rating aria-label="x" value={null} onValueChange={onValueChange} />);
  expect(screen.getAllByRole('radio').some((r) => (r as HTMLInputElement).checked)).toBe(false);
});
it('submits the level, "3.5" for a half, and nothing while not rated; form reaches every radio', () => {
  // <form id="f" /> + <Rating name="score" form="f" defaultValue={4} /> → FormData 'score' '4'; every radio .form is the form
  // precision 0.5 defaultValue 3.5 → '3.5'; no value → FormData has no 'score'
});
it('goes back to its default after a form reset, uncontrolled and controlled', async () => {
  // uncontrolled defaultValue 4: click 2, form.reset() → waitFor 4 checked, FormData '4'
  // uncontrolled with no default: click 3, reset → none checked
  // controlled value 2 held by a parent's state: click 5 (parent takes it), reset → waitFor 5 checked (the parent's value written back)
});
// RF4
it('takes a defaultValue off the steps as the nearest step: checked, sent and reset to it, with one warning', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const onValueChange = vi.fn();
  const { container } = render(
    <form><Rating aria-label="Score" name="score" defaultValue={3.7} onValueChange={onValueChange} /></form>,
  );
  const form = container.querySelector('form')!;
  expect(radio('4 out of 5 stars')).toBeChecked();
  expect(new FormData(form).get('score')).toBe('4');
  expect(onValueChange).not.toHaveBeenCalled();
  expect(warn).toHaveBeenCalledExactlyOnceWith(`${WARN_PREFIX} <Rating> defaultValue is not a multiple of precision; it is rounded to the nearest step.`);
  expect(press(radio('4 out of 5 stars'), ' ')).toBe(true);
  expect(new FormData(form).has('score')).toBe(false);
  act(() => form.reset());
  await waitFor(() => expect(radio('4 out of 5 stars')).toBeChecked());
  expect(new FormData(form).get('score')).toBe('4');
});
// RF4
it('shows a controlled value off the steps at the nearest step, and writes it back after a reset', async () => {
  // <form><Rating aria-label="x" value={3.7} onValueChange={() => {}} /></form> → 4 checked; click 2 (refused); reset → waitFor 4 checked
});
it('is named, described, required and made invalid by its Field', () => {
  render(<Field label="Chấm điểm lead" description="Một đến năm sao" error="Vui lòng chấm điểm" required><Rating /></Field>);
  const group = screen.getByRole('radiogroup', { name: 'Chấm điểm lead' });
  expect(group).toHaveAttribute('aria-required', 'true');
  expect(group).toHaveAttribute('data-invalid');
  expect(group).toHaveAccessibleDescription('Một đến năm sao Vui lòng chấm điểm');
  screen.getAllByRole('radio').forEach((r) => expect(r).toBeRequired());
});
it('disables every radio in a disabled Field, and a press changes nothing', () => { /* data-disabled; radios disabled; click → no call */ });
it('is an image named for its value while read-only, with a hidden input for a name', () => {
  const { container, rerender } = render(<Rating readOnly value={4.3} name="avg" />);
  expect(screen.getByRole('img', { name: 'Rated 4.3 out of 5' })).toHaveAttribute('data-readonly');
  expect(screen.queryAllByRole('radio')).toHaveLength(0);
  expect(fills()).toEqual([1, 1, 1, 1, 0.3]);
  expect(container.querySelector('input[type="hidden"]')).toHaveProperty('value', '4.3');
  rerender(<Rating readOnly value={null} name="avg" labels={{ noValue: 'Chưa có đánh giá' }} />);
  expect(screen.getByRole('img', { name: 'Chưa có đánh giá' })).toBeInTheDocument();
  expect(container.querySelector('input[type="hidden"]')).toHaveProperty('value', '');
  rerender(<Rating readOnly value={4.3} labels={{ readOnly: (v, m) => `Được đánh giá ${String(v).replace('.', ',')} trên ${m}` }} />);
  expect(screen.getByRole('img', { name: 'Được đánh giá 4,3 trên 5' })).toBeInTheDocument();
});
```

Thêm, mỗi cái một `it` với đúng lời: `max={10}` → 10 sao; `max={2.5}` → 5 sao, cảnh báo; `precision={0.3 as never}` → 5 radio, cảnh báo; `value={7}` → 5 được chọn, cảnh báo kẹp; `defaultValue={Number.NaN}` → chưa chấm, cảnh báo; (RF4) `<form>` + `name="score"` `defaultValue={0}` → không radio nào được chọn, `FormData` không có `score`, không cảnh báo, bấm sao 3 rồi `form.reset()` → lại chưa chấm; `defaultValue={0.2}` → chưa chấm, cảnh báo lệch bước; `value={-1}` → chưa chấm, cảnh báo kẹp; chỉ đọc `value={0}` `name="avg"` → tên `'Not rated'`, input ẩn rỗng, mọi sao phần tô 0; `valueLabels={['a', 'b', 'c']}` → radio 4 tên `'4 out of 5 stars'`, cảnh báo; `readOnly` với `onValueChange` → cảnh báo; chỉ đọc `value={7}` → 5 sao đầy, cảnh báo kẹp; `size={'xl' as never}` → `data-size="md"`, cảnh báo; không tên → cảnh báo của `useRequireName`; `icon={<svg data-mine="" />}` → mỗi sao `data-icon`, hai `.flg-rating-shape` có `[data-mine]`, cái thứ hai `data-fill`, không `svg.flg-rating-shape`; `labels.value` tiếng Việt tới tên radio; `renderToString(<Rating aria-label="x" defaultValue={4} />)` chứa `role="radiogroup"` và đúng một `checked=""`; hydrate không lệch (cách của Task 4).

`Rating.test-d.ts`: `value` là `number | null | undefined`; `defaultValue` là `number | undefined`; `precision` là `1 | 0.5 | undefined`, `// @ts-expect-error` `precision: 0.25`; `NonNullable<RatingProps['onValueChange']>` là `(value: number | null) => void`; `keyof RatingLabels` là `'value' | 'readOnly' | 'noValue'`; `RatingLabels['value']` là `(n: number, max: number, valueLabel?: string) => string`; `labels` là `Partial<RatingLabels> | undefined`; `expectTypeOf<RatingProps>().toBeObject()`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/rating`. Expected: FAIL.

- [ ] **Step 3: Viết** `Rating.tsx`, `index.ts` (`Rating`, kiểu `RatingLabels`, `RatingProps`); `check-use-client.ts` thêm `'src/components/rating/Rating.tsx'` sau `'src/components/progress/Progress.tsx'`.

- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/components/rating`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/rating scripts/check-use-client.ts
git commit -m "feat(rating): Rating, native radios with a preview under the pointer, Space to clear, and a read-only image

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 10: Rating: hình S2, check `rating-empty-star`, dòng 46, nhãn, story, `Rating.mdx`

**Files:**
- Create: `src/styles/components/rating.css`, `src/components/rating/Rating.stories.tsx`, `src/components/rating/Rating.mdx`
- Modify: `src/styles/index.css`, `src/styles/preferences.css`, `scripts/lib/contrast.ts`, `scripts/contrast-exceptions.ts`, `scripts/check-dist-css.ts`
- Test: `scripts/lib/contrast.test.ts`, `src/docs/ExceptionTable.test.tsx`

**Interfaces:**
- Consumes: DOM của Task 9; `--flg-rating-empty` (Task 1).
- Produces: check `'rating-empty-star'` (ngưỡng 3); dòng 46; story `components-rating--rating-states`, `--rating-sizes` (giao diện), `--rating-pointer-preview`, `--rating-keys`, `--rating-form` (`no-visual`).

- [ ] **Step 1: Viết test**

`scripts/lib/contrast.test.ts`:

```ts
describe('the empty star of a Rating (spec phase 8 §4.4)', () => {
  it('is a 3:1 check', () => {
    expect(CHECKS['rating-empty-star']).toBe(3);
  });
  it('measures 2.88, 2.62, then 7.65, 9.13 under contrast-more', () => {
    expect([
      measure(values, 'light', 'default')['rating-empty-star'],
      measure(values, 'dark', 'default')['rating-empty-star'],
      measure(values, 'light', 'contrast-more')['rating-empty-star'],
      measure(values, 'dark', 'contrast-more')['rating-empty-star'],
    ]).toEqual([2.88, 2.62, 7.65, 9.13]);
  });
  it('measures the outline on the glass inside the star too', () => {
    const patched = { ...values, themes: { ...values.themes, light: { ...values.themes.light, 'control-bg': values.themes.light['text-muted']! } } };
    expect(measure(patched, 'light', 'default')['rating-empty-star']).toBeLessThan(1.5);
  });
  it('records row 46 in both themes and passes everything else', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
    expect(KNOWN_EXCEPTIONS.filter((e) => e.check === 'rating-empty-star').map((e) => [e.row, e.theme, e.recorded]))
      .toEqual([[46, 'light', 2.88], [46, 'dark', 2.62]]);
  });
});
```

`src/docs/ExceptionTable.test.tsx`: test đầu đổi tên thành `'lists the forty-four rows of spec §4.9 (1 to 43, and 46) with light and dark measurements'`, `toHaveLength(44)`, mảng số dòng thêm `'46'` cuối; thêm `expect(cells(rows[43]!).slice(1, 3)).toEqual(['2.88:1', '2.62:1']);` với comment "The outline of an empty star of a Rating (spec phase 8 §4.4)."

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/contrast.test.ts`; unit `src/docs/ExceptionTable.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Viết.** `contrast.ts`: `'rating-empty-star': 3` sau `'stepper-done-mark'`; trong `measure`, sau `'stepper-ring'`:

```ts
// The outline of an empty star of a Rating, against the surface and against the glass inside the star.
'rating-empty-star': Math.min(
  paintOnSurface('rating-empty'),
  ...paintStops(resolveToken(t, 'rating-empty')).map((stop) =>
    contrastRatio(composite(stop, control), control),
  ),
),
```

`contrast-exceptions.ts`: `D[46] = { description: 'The outline of an empty star of a Rating (the muted text at 70%) against the surface and against the glass inside the star', criterion: '1.4.11' }`; `KNOWN_EXCEPTIONS` thêm `{ row: 46, theme: 'light', check: 'rating-empty-star', recorded: 2.88, ...D[46] }`, `{ row: 46, theme: 'dark', check: 'rating-empty-star', recorded: 2.62, ...D[46] }`. Nhãn: `D[2]` chèn `'on the star of a Rating that has the keyboard focus, '` ngay sau phần Stat của Task 5; `D[5]` chèn `', and the filled stars of a Rating'` ngay trước `', against the surface'`; `D[29]` thêm cuối `', and the word of the level of a Rating'`.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; `pnpm check:contrast`. Expected: PASS (`known-exception` cho `rating-empty-star` ở light và dark mặc định; `pass` ở contrast-more).

- [ ] **Step 5: CSS.** `SHIPPED_CLASSES` thêm `'flg-rating'`, `'flg-rating-stars'`, `'flg-rating-star'`, `'flg-rating-shape'`, `'flg-rating-input'`, `'flg-rating-label'` sau các lớp EmptyState; `pnpm build && pnpm check:dist-css` FAIL. Rồi `rating.css` (import sau `empty-state.css`), giá trị §4.3 "Rating (S2)":
- `.flg-rating`: `--flg-rating-size: 22px; display: flex; align-items: center; gap: 10px; width: fit-content; min-height: 28px; font-family: var(--flg-font-sans)`; `[data-size='sm']` 16px / 22px; `[data-size='lg']` 30px / 36px.
- `.flg-rating-stars`: `display: flex; align-items: center`.
- `.flg-rating-star`: `position: relative; display: grid; flex: none; place-items: center; box-sizing: border-box; width: calc(var(--flg-rating-size) + 6px); height: calc(var(--flg-rating-size) + 6px); border-radius: var(--flg-radius-md); cursor: pointer; transition: transform var(--flg-duration-fast) var(--flg-ease)`; `[data-hovered] { transform: scale(1.15); }`; `[data-filled] { filter: drop-shadow(0 2px 4px color-mix(in srgb, var(--flg-accent-solid) 45%, transparent)); }`.
- `svg.flg-rating-shape`: `width: var(--flg-rating-size); height: var(--flg-rating-size); overflow: visible`; `> path`: `fill: var(--flg-control-bg); stroke: var(--flg-rating-empty); stroke-width: 1.6; stroke-linejoin: round`.
- Phần tô, `.flg-rating-star::after` (sao không `data-icon`): `content: ''; position: absolute; inset: 3px; background: var(--flg-accent-gradient); -webkit-mask: <mặt nạ> center / contain no-repeat; mask: <mặt nạ> center / contain no-repeat; clip-path: inset(0 calc((1 - var(--flg-rating-fill, 0)) * 100%) 0 0); pointer-events: none`, mặt nạ đúng chữ của S2: `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24'%3E%3Cpath d='M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z' fill='%23000' stroke='%23000' stroke-width='1.6' stroke-linejoin='round'/%3E%3C/svg%3E")`.
- `icon` riêng: `.flg-rating-star[data-icon] > .flg-rating-shape` `grid-area: 1 / 1; display: grid; place-items: center; color: var(--flg-rating-empty)`, `> svg` cỡ `--flg-rating-size`; `[data-fill]` `color: var(--flg-accent-solid); clip-path` như trên.
- Radio: `.flg-rating-input { position: absolute; inset: 0; margin: 0; opacity: 0; cursor: inherit; }`; `[data-half='start'] { right: 50%; }`, `[data-half='end'] { left: 50%; }`.
- Focus: `.flg-rating-star:has(> .flg-rating-input:focus-visible) { z-index: 1; outline: 2px solid var(--flg-focus-outline-color); outline-offset: 1px; box-shadow: var(--flg-focus-ring), inset 0 0 0 1.5px var(--flg-accent-solid); }`.
- Chữ mức: `.flg-rating-label { color: var(--flg-accent-text); font-size: var(--flg-text-sm); font-weight: var(--flg-weight-semibold); }`.
- Lỗi: `.flg-rating[data-invalid] .flg-rating-shape > path { stroke: var(--flg-danger); }`, `.flg-rating[data-invalid] .flg-rating-star[data-icon] > .flg-rating-shape:not([data-fill]) { color: var(--flg-danger); }`.
- Tắt: `.flg-rating[data-disabled] { opacity: 0.5; }`, `[data-disabled] :is(.flg-rating-star, .flg-rating-input) { cursor: not-allowed; }`; chỉ đọc: `[data-readonly] .flg-rating-star { cursor: default; }`.

`preferences.css`, forced colors: `.flg-rating-shape > path { fill: Canvas; stroke: CanvasText; }`; `.flg-rating-star { filter: none; }`; `.flg-rating-star::after { forced-color-adjust: none; background: Highlight; }`; `.flg-rating-star[data-icon] > .flg-rating-shape { color: CanvasText; }`, `…[data-fill] { color: Highlight; }`; tắt: viền, `::after` và hai lớp icon `GrayText`; `.flg-rating-label { color: CanvasText; }`. Không quy tắc contrast-more (token `--flg-rating-empty` đã đặc). `src/styles/forced-colors.test.ts` phải vẫn xanh (`::after` là phần tử giả, không có con).

Run: `pnpm build && pnpm check:dist-css` và unit `src/styles`. Expected: PASS.

- [ ] **Step 6: Story** (`title: 'Components/Rating'`; nhãn tiếng Việt `labels={{ value: (n, max, word) => (word ? \`${n} trên ${max} sao, ${word}\` : \`${n} trên ${max} sao\`), readOnly: (v, m) => \`Được đánh giá ${String(v).replace('.', ',')} trên ${m}\`, noValue: 'Chưa có đánh giá' }}`; nội dung ở "Đọc mockup"):
1. `RatingStates` (S2 (a)–(h)), `tags: ['visual-after-play']`: Card 644px "Đánh giá" với mô tả, lưới hai cột khoảng `14px 24px`, tám ô (a)–(h) mỗi ô một `Field`. Play: `data-visual-hover=""` trên sao 2 của (c) (harness rê chuột thật vào giữa nó → xem trước "Tạm"); `radio('4 trên 5 sao, Tốt')` của (d) `.focus({ focusVisible: true })`. Kiểm: ô sao 28 × 28, `svg` 22 × 22; gốc `columnGap` `'10px'`; chữ mức (b) `'Tốt'`, `fontWeight` `'600'`; radio `opacity` `'0'`; (e) sao 4 `--flg-rating-fill` `0.5`; (f) `role="img"` tên `'Được đánh giá 4,3 trên 5'`; (g) gốc `opacity` `'0.5'`; (h) gốc `data-invalid`, lời "Vui lòng chấm điểm"; (d) sao 4 `outlineStyle` `'solid'`.
2. `RatingSizes` (S2 (i) và `icon` riêng, ngoài mockup): hàng `gap: 32px`: `sm`, `md`, `lg` giá trị 4 (`aria-label` "Nhỏ", "Vừa", "Lớn"), rồi một Rating `md` giá trị 3 với tim (`<svg viewBox="0 0 24 24" fill="currentColor"><path d="M19 14c1.49-1.46 3-3.21 3-5.5A5.5 5.5 0 0 0 16.5 3c-1.76 0-3 .5-4.5 2-1.5-1.5-2.74-2-4.5-2A5.5 5.5 0 0 0 2 8.5c0 2.3 1.5 4.05 3 5.5l7 7Z" /></svg>`). Kiểm: ô sao 22, 28, 36; gốc `minHeight` 22, 28, 36.

`no-visual` (chuột, phím thật; không có thì bỏ qua):
- `RatingPointerPreview`: `precision={0.5}`: chuột ở 1/4 sao 4 → sao 4 `--flg-rating-fill` `0.5`, chữ mức của 3,5; ở 3/4 → `1`; rời → về giá trị; bấm → chọn; bấm lại → bỏ chấm.
- `RatingKeys`: Tab vào radio đã chọn (chưa chấm: radio đầu); →/↑ chọn mức kế, ở 5 thì vòng về 1 (radio gốc); ← về; Space trên mức đang chọn → không radio nào `checked`, focus vẫn ở đó; Space lần nữa → chọn lại.
- `RatingForm`: form với `name="score"`, nút gửi in `FormData`: chọn 4 → `score=4`; `precision={0.5}` 3,5 → `score=3.5`; reset → về `defaultValue`; chỉ đọc có `name="avg"` gửi `avg=4.3`.

Axe sau play: `aria-allowed-attr`, `aria-required-children` (radiogroup, `role="img"`).

- [ ] **Step 7: `Rating.mdx`**: mở đầu, import, `Canvas` `RatingStates`; bảng props (§6.3); "Input and read-only"; "Half stars" (`precision={0.5}`; số lẻ khác làm tròn tới bước gần nhất, kèm cảnh báo); "Words for each star" (`valueLabels`, chữ của 3,5 là của sao 4); "Clearing" (bấm lại hay Space trên sao đang chọn; `allowClear={false}`; trình đọc màn hình đọc "not checked"); "Field and forms" (tên, mô tả, lỗi của Field; `FormData` `"4"`, `"3.5"`, không có gì khi chưa chấm; `required`; reset; chỉ đọc có `name` gửi giá trị qua input ẩn); "An average" (chỉ đọc 4,3 với "4,3 (128 đánh giá)" do ứng dụng viết cạnh bên, ví dụ mã); "Translating" (`labels` tiếng Việt, số trong nhãn là số JavaScript); "Sizes and an icon of your own" (`Canvas` `RatingSizes`; icon vẽ bằng `currentColor`); "Accessibility" (nhóm radio gốc; chỉ đọc là hình có tên; viền sao trống là dòng 46); "Do and don't".

- [ ] **Step 8: Chạy, thấy qua.** Run: sáu lần chạy story của `src/components/rating`; `pnpm lint && pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS, cả axe.

- [ ] **Step 9: Commit**

```bash
git add src/styles/components/rating.css src/styles/index.css src/styles/preferences.css scripts/lib/contrast.ts scripts/lib/contrast.test.ts scripts/contrast-exceptions.ts scripts/check-dist-css.ts src/docs/ExceptionTable.test.tsx src/components/rating/Rating.stories.tsx src/components/rating/Rating.mdx
git commit -m "feat(rating): the look of S2, the empty-star contrast row 46, stories and docs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 11: Export, kiểm tra gói, Accessibility, Theming, size-limit

**Files:**
- Modify: `src/index.ts`, `src/index.test.ts`, `src/components/stat/Stat.test-d.ts`, `src/components/empty-state/EmptyState.test-d.ts`, `src/components/rating/Rating.test-d.ts`, `scripts/rsc-probe.mjs`, `src/docs/Accessibility.mdx`, `src/docs/Theming.mdx`, `.size-limit.json`

**Interfaces:**
- Consumes: Task 0–10.
- Produces: từ gốc gói `Stat`, `EmptyState`, `Rating` và kiểu `StatLabels`, `StatLinkProps`, `StatProgress`, `StatProps`, `EmptyStateProps`, `EmptyStateVariant`, `RatingLabels`, `RatingProps` (`DataGridEmptyReason` đã có từ Task 7).

- [ ] **Step 1: Test trước.** `src/index.test.ts`: mảng thêm `'EmptyState'`, `'Rating'`, `'Stat'` (đúng chỗ của thứ tự `.sort()`). Mỗi `*.test-d.ts` của ba component thêm `test('the package root exports the component and its types', …)` nhập từ `'../../index'` (kiểu props, nhãn, `StatProgress`, `StatLinkProps`, `EmptyStateVariant`) và `expectTypeOf(Stat).toEqualTypeOf(StatFromRoot)`. Run: unit `src/index.test.ts src/components/stat/Stat.test-d.ts src/components/empty-state/EmptyState.test-d.ts src/components/rating/Rating.test-d.ts`. Expected: FAIL (chưa export).

- [ ] **Step 2: Export** trong `src/index.ts`, sau khối `List`: `export { Stat } from './components/stat'; export type { StatLabels, StatLinkProps, StatProgress, StatProps } from './components/stat'; export { EmptyState } from './components/empty-state'; export type { EmptyStateProps, EmptyStateVariant } from './components/empty-state'; export { Rating } from './components/rating'; export type { RatingLabels, RatingProps } from './components/rating';`. Run Step 1. Expected: PASS.

- [ ] **Step 3: `check:rsc`**: `label: 'Rating is a client component: a Server Component hands it its props'`, `file: '../dist/index.js'`, `exportName: 'Rating'`, `clients: [{ file: '../dist/components/rating/Rating.js', exportName: 'Rating' }]`, `element: (C) => createElement(C, { readOnly: true, value: 4.3, name: 'avg' })`, `expect: { type: { client: 'Rating' } }`, `check` ném lỗi khi `tree.props.value !== 4.3`. Run: `pnpm build && pnpm check:rsc && pnpm check:use-client && pnpm check:dist-css`. Expected: PASS.

- [ ] **Step 4: `Accessibility.mdx`.** Mục mới `## The blocks of a record page` trước `## Keys`: Stat đọc nhãn, số, rồi mức thay đổi bằng chữ ("Up 12.5%"), sparkline ẩn, thẻ bấm được là một liên kết tên là nhãn; EmptyState có tiêu đề thật (`headingLevel`), không phải vùng live; Rating là nhóm radio gốc (mũi tên, Space bỏ chấm), chỉ đọc là hình có tên; viền sao trống là dòng 46. Mục `## The data grid` thêm một đoạn: ô trống có nội dung của `empty` là một chỗ của bàn phím, như ô chi tiết. Bảng §4.9 tự có dòng 46 và nhãn mới (từ `contrast-exceptions.ts`).

- [ ] **Step 5: `Theming.mdx`.** "Base tokens": "The type scale ends with `--flg-text-lg` (1.25rem: the title of a large EmptyState, the number of a small Stat) and `--flg-text-2xl` (1.75rem: the number of a Stat). `xl` is left free for a size between them." "Derived tokens": "`--flg-rating-empty` is the outline of an empty star of a Rating: the muted text colour at 70%, and the solid muted text colour with more contrast." Bảng token tự có ba token.

- [ ] **Step 6: size-limit.** Run: `pnpm build && pnpm exec size-limit --json`. Đặt `limit` = `Math.ceil(size × 1.1)` B cho "JS (all exports)", "JS (DataGrid)", "CSS (styles.css)", "CSS (core.css)", "CSS (data-grid.css)" (§8); "JS (Button)" giữ `1495 B`. Không dùng `pnpm size:record` (nó ghi cả Button). Dự kiến: JS cả gói thêm khoảng 4–5 kB (Stat, `stat-format`, EmptyState, Rating, `rating-steps`, hai icon; còn trong giới hạn cũ 148372), DataGrid thêm dưới 1 kB (`empty-content.ts`, nhánh `EmptyRow`; còn trong 120468), `core.css` vượt 19521 nên giới hạn CSS phải ghi lại. Ghi số trước (`size-before.json`) và sau của sáu mục vào ledger cho mô tả PR. Run: `pnpm check:package`. Expected: PASS.

- [ ] **Step 7: Chạy, thấy qua.** Run: `pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`; unit `src/docs`. Expected: PASS.

- [ ] **Step 8: Commit**

```bash
git add src/index.ts src/index.test.ts src/components/stat/Stat.test-d.ts src/components/empty-state/EmptyState.test-d.ts src/components/rating/Rating.test-d.ts scripts/rsc-probe.mjs src/docs/Accessibility.mdx src/docs/Theming.mdx .size-limit.json
git commit -m "chore(release): export Stat, EmptyState and Rating; docs notes and size limits of phase 8 plan A

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/components/stat src/components/empty-state src/components/rating src/components/progress src/components/data-grid src/internal src/styles src/docs src/index.test.ts`; `unit-react18` với cùng các thư mục trừ `src/index.test.ts src/docs src/styles`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm check:docs-tables`
5. Sáu lần chạy story của `src/components/stat`, `empty-state`, `rating`, `progress`, `data-grid`.
6. `git diff --numstat 63f9bf8 --` mọi file test có sẵn: cột xoá 0, trừ `src/docs/ExceptionTable.test.tsx` và `src/index.test.ts`.

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver: chữ ẩn của mức thay đổi; Rating đọc tên mức, "not checked" sau Space; tiêu đề EmptyState; ô trống của grid) ghi "chưa kiểm tra" cho mô tả PR, trừ khi chủ dự án làm. Mô tả PR nêu: Task 0 mục Firefox (câu ở Task 0), Claude chốt 2–6 của plan, dòng 46 (đã duyệt), số tăng của sáu mục size-limit, bảng §4.9 có 1–43 và 46 tới Plan B. Rồi hỏi chủ dự án có push không.

Khi chủ dự án nói push (không phải bước của plan), `gh workflow run visual-update.yml` phải:
- ghi đúng 72 ảnh mới: chín story × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors`: `components-stat--stat-row`, `--stat-states`, `--stat-compact`, `--stat-options`, `components-emptystate--empty-state-disc`, `--empty-state-row`, `components-datagrid-filtering--data-grid-empty`, `components-rating--rating-states`, `--rating-sizes`;
- không ghi lại ảnh nào có sẵn, cả ô trống mặc định của DataGrid (`EmptyByFilter`, `GridFilterEmpty`, `EmptyScrolled`, `LoadingStates`) và mọi story Progress. Một ảnh cũ bị ghi lại nghĩa là CSS của `empty`, nhánh cũ của `EmptyRow` hay Progress đã đổi pixel: dừng, tìm nguyên nhân.

Mỗi ảnh mới được so với mockup trước khi mở PR: bốn story Stat với K1 ((a) hàng, (b) thẻ 1 dưới con trỏ và thẻ 2 có vòng focus, (c) thẻ 3 đang tải, (d) 2 × 2, (e) có và không icon; `StatOptions` theo §4.3 ngoài mockup), `EmptyStateDisc` với N1 (a), (c), (d) (Card (a) thấp hơn mockup vì không có grid bên cạnh), `EmptyStateRow` với N2, `DataGridEmpty` với N1 (b) và N2 (b), `RatingStates` với S2 (a)–(h) ((c) xem trước "Tạm", (d) vòng focus trên sao 4), `RatingSizes` với S2 (i).
