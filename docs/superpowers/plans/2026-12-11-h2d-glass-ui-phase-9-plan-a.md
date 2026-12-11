# h2d-glass-ui giai đoạn 9, Plan A: Task 0, icon của cột, Kanban, KanbanColumn, KanbanCard chỉ đọc (KB1, KM1, KC1): kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Làm xong năm món giai đoạn 8 để lại (Task 0), rồi giao bảng Kanban ở dạng chỉ đọc: `Kanban`, `KanbanColumn`, `KanbanCard` (client; cột và thẻ là phần đánh dấu bảng đọc từ `children`), icon `PanelCollapseIcon`, `PanelExpandIcon`, bố cục KB1 (cuộn ngang, cuộn trong cột, mép cuộn mờ, đầu cột, `footer`, `empty`, `loading`, thu gọn), thẻ KC1, mũi tên giữa các thẻ, focus không rơi khi thẻ rời DOM, màn hẹp KM1, CSS, quy tắc chế độ ưu tiên, mười check tương phản cùng dòng 47, story, `Kanban.mdx`, export và ngưỡng size-limit.

**Architecture:** `Kanban` (file `'use client'`) đọc cột và thẻ bằng hàm thuần `readBoard` của `kanban-structure.ts` (qua `collectChildren`, kể cả tham chiếu lazy của RSC) thành một mô hình `Board` biết thứ tự, chỉ số, tên đọc, cờ thu gọn và đang tải của mọi cột ngay ở lần render đầu trên server; rồi render mỗi cột bằng `ColumnView` hay `StripView` và mỗi thẻ bằng `CardView` (`memo`). Mũi tên là một handler ở gốc gọi các hàm thuần của `kanban-nav.ts` (điểm giữa đo bằng `centreOf` truyền vào) và tìm phần tử theo vị trí qua `kanban-dom.ts`; `use-card-focus.ts` giữ focus khi thẻ rời DOM và khi mở, đóng cột; `use-scroll-edges.ts` ghi thẳng thuộc tính mép cuộn và vùng cuộn nhận focus lên DOM, không render. Hình là `kanban.css` trong `core.css` (container query có tên cho màn hẹp), cùng quy tắc của `preferences.css`.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6 browser mode, Playwright 1.63), Lightning CSS, size-limit 14.1, Node 24. Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-11-h2d-glass-ui-phase-9-design.md` (đã duyệt 2026-12-11, commit `51be918`; cùng `.superpowers/spec/decisions.md`, "Claude chốt sau mockup" Bảng 1–6, Thẻ 1–5, "Spec và builder check"):
- Task 0: §2 "Task 0 của Plan A"; mô tả PR #65 ("Known limitations and follow-ups"); `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8c/sdd/final-review.md` dòng 141–160 ("Can wait").
- Task 1: §4.6 (Plan A).
- Task 2: §3.2; §5 `kanban-structure.ts`, `labels.ts` (A), cảnh báo dev của A; §6.1; §6.3 bảng `KanbanLabels` (khoá của A) và đoạn `numberFormat`; §7 lớp 1 `kanban-structure.ts`, `labels.ts`.
- Task 3: §1 dòng "Mũi tên ở cột trống, đang tải, thu gọn"; §3.5 bảng phím (↑/↓, Home/End, ←/→), "bảng chỉ đọc"; §5 `kanban-nav.ts`; §7 lớp 1 `kanban-nav.ts`.
- Task 4: §1 các dòng "Đọc phần con", "Cột đang tải", "Cột trống", "Thu gọn"; §3.1; §3.8 (cột, dải, cột đang tải, cột trống); §3.9; §5 cảnh báo; §6.1–§6.3 `Kanban`, `KanbanColumn`; §7 lớp 1 (Component), test kiểu, `check:use-client`, `check:rsc`, `src/index.test.ts`.
- Task 5: §1 các dòng "Thẻ: chỗ `badge`", "Thẻ: điểm focus", "Thẻ: `aria-current`", "`renderLink` trên bảng"; §3.8 (thẻ, thẻ khoá); §3.12 "Render"; §6.3 `KanbanCard`.
- Task 6: §1 các dòng "Vùng cuộn không có gì nhận focus", "Màn hẹp"; §3.5 (điểm focus, phím bắt ở gốc, màn hẹp, vùng cuộn nhận focus); §3.7 ("Focus bị mất", "Bấm nút thu gọn"); §3.12 "Theo dõi mép cuộn"; §5 `use-card-focus.ts` (A), `use-scroll-edges.ts`.
- Task 7: §4.4 (mười check A, dòng 47, dòng 2, 6, 12, 14 (thẻ `current`), 19 mở rộng); §8 Accessibility (bảng tự dựng).
- Task 8: §3.10 (hàng trỏ, Skeleton); §3.11; §3.12 (không `backdrop-filter` trên thẻ); §4.1–§4.3 (KB1, KM1, KC1; không phần kéo); §4.4 "`prefers-contrast: more`" (bốn quy tắc của A); §4.5 (cột, dải, thẻ); §7 lớp 2, 3, 5 (chín story giao diện, bốn story hành vi), `check:dist-css`.
- Task 9: §8 `Kanban.mdx` (phần A), Accessibility (ghi chú phần A), `size-limit`; §9; §10 các dòng của A.

**Chia task:** khuôn brief (0)–(9), bốn chỗ chỉnh từ code:
- Task 0 tách bốn (0a–0d): sửa Record page, test các nhánh, fixture, hai story bỏ qua lặng lẽ là bốn thứ reviewer nhận hay trả riêng được (code docs, test, script, harness story).
- **Export từ gốc gói, `src/index.test.ts`, test kiểu, `check:use-client`, `check:rsc` đi với Task 4** (không đợi Task 9): `check:use-client` quét mọi file của `src/` và đòi file build cho từng file, mà tsdown chỉ dựng `dist/components/kanban/` khi Kanban được export từ gốc (bài học P11 của giai đoạn 8). Task 2, 3 thêm module thuần chưa export: hai task đó không chạy `check:use-client`/`check:package`.
- **Focus giữa nút thu gọn và dải** ở Task 6 (không Task 4): nó nằm trong `use-card-focus.ts` cùng quy tắc "focus bị mất" (§5). Task 4 chỉ làm trạng thái thu gọn.
- **Tương phản là Task 7 riêng** (chỉ `scripts/`, số ghim, reviewer trả riêng được); **CSS, `check:dist-css` và chín story giao diện chung Task 8**: play của story ghim các số của §4.3, nên story viết trước, đỏ khi chưa có CSS. **Bốn story hành vi là Task 8b** (controller tách khi xem plan: Task 8 đủ nặng với CSS và chín story; bốn story hành vi kiểm phím, màn hẹp, mép cuộn, thu gọn của Task 4–8 trong trình duyệt thật, reviewer nhận hay trả riêng được). `Kanban.mdx` sang Task 9 cùng ghi chú Accessibility và size-limit.

**Claude chốt khi viết plan (ngoài spec hay chi tiết hoá spec; chủ dự án duyệt khi xem plan):**
1. **Trạng thái thu gọn uncontrolled nằm ở bảng**, một `ReadonlyMap<KanbanKey, boolean>` theo khoá cột (spec §6.3 viết `useControllableState` mỗi cột). Lý do: `readBoard` cần cờ thu gọn **có hiệu lực** của mọi cột cho phím (A), dấu bố cục, đích thả và menu (B), mà một hook mỗi cột không gọi được trong vòng lặp của bảng. Hành vi đúng như §6.3: `collapsed` có thì thắng; không thì giá trị người dùng đã bấm; không thì `defaultCollapsed`; mỗi lần bấm gọi `onCollapsedChange(next)`.
2. **Hai lần `collectChildren`** thay một lần với `groups` (§3.2): gốc với `parts: ['kanban-column']`, mỗi cột với `parts: ['kanban-card']`. Một lần với cả hai `parts` ở mọi cấp sẽ nhận `KanbanCard` đặt thẳng trong bảng và cột lồng trong cột làm phần hợp lệ; hai lần cho `onUnknown` đúng cấp, đúng lời cảnh báo.
3. **Thêm ba file ngoài §3.13:** `kanban/types.ts` (kiểu props, không JavaScript; Plan B thêm `KanbanCardMove`, `KanbanCanMove`, `KanbanOrder` vào đây), `kanban/kanban-dom.ts` (tìm cột, thẻ, điểm focus, dải theo vị trí trong DOM; phím, focus và `measureBoard` của B dùng chung), và chỉ những file đó.
4. **Vùng cuộn nhận focus mang `role="group"`** cùng `tabindex="0"` và tên (§3.5 chỉ ghi `tabindex` và `aria-labelledby`): một `div` không vai trò mà có tên bị axe `aria-prohibited-attr` bắt, còn `role="region"` (như khung cuộn của Table) thì trùng landmark của `<section>` cột cùng tên (`landmark-unique`). Như Table, vùng đang có focus giữ ba thuộc tính tới khi focus rời đi.
5. **Màn hẹp không có `margin-inline` âm** (spec §4.3 "Màn hẹp" ghi "và `margin-inline` âm cùng cỡ, như ở bảng rộng"): với lề âm 7.5cqi, vùng cuộn rộng 115cqi và đệm chỉ bù lề, nên cột đầu không hít giữa được (cần `scrollLeft` âm) và vùng cuộn tràn 27px ra hai bên trang. Không lề âm: vùng cuộn đúng 100cqi, đệm 7.5cqi đặt cột đầu và cột cuối ở giữa, đúng KM1 (a) (cột ở 27px, cột bên ló 19px). Lề dọc (`-6px` trên, `-16px` dưới) giữ như bảng rộng.
6. **Story `KanbanBoard` vẽ bảng 1292 × 440px** (spec §7 ghi 1280 × 520): bốn cột 300px, dải 44px và bốn khe 12px là 1292px (ở 1280px dải bị cắt 12px và hiện thanh cuộn, KB1 (a) không vẽ); thẻ thật là KC1 cao khoảng 88px, thấp hơn thẻ thay thế khoảng 110px của KB1, nên ở 520px bốn thẻ vừa khít và không cột nào cuộn. Ở 440px, Tiềm năng và Đàm phán tràn khoảng 60px, đúng hai trạng thái mép của KB1 (a). Ghi vào mô tả PR.
7. **Hàng meta của thẻ xuống dòng khi không đủ chỗ** (`flex-wrap: wrap`; ngoài mockup, Review Focus 2): mọi hàng meta của KC1, KM1 vừa một dòng nên ảnh không đổi; số tiền dài ở cột 260px hay 306px không tràn ra ngoài thẻ.
8. **Thẻ Skeleton của cột đang tải** (§4.3 "Cột đang tải", ba hàng của KC1): khung như thẻ; vạch 72% cao 9px với `margin-top: 4.5px` (giữa dòng tiêu đề 18px), vạch 48% cao 9px cách 6px, rồi hàng `display: flex; align-items: center; justify-content: space-between; min-height: 24px; margin-top: 12px` với vạch 40% cao 9px và `circle` 24px. Ba thẻ. Lớp duy nhất là `flg-kanban-skeleton` (các hàng chọn theo cấu trúc).
9. **Focus bị mất** (§3.7), thứ tự: (a) thẻ còn trên bảng (theo khoá) và cột của nó thu gọn → dải; (b) thẻ còn và có điểm focus → điểm focus đó; (c) cột cũ (theo khoá) thu gọn → dải; (d) cột cũ còn thẻ có điểm focus → thẻ cùng chỉ số (kẹp vào thẻ cuối), không có điểm focus thì thẻ có điểm focus gần nhất (xuống trước, rồi lên); (e) cột cũ hết thẻ và `collapsible` → nút thu gọn; (f) cột cũ còn → `<section>` với `tabindex="-1"` (gỡ khi nó mất focus); (g) cột cũ không còn → không làm gì. Chỉ chạy khi phần tử từng có focus đã rời DOM và `document.activeElement` là `<body>` (hay `null`).
10. **Yêu cầu focus sau khi bấm thu gọn/mở** sống một commit: commit kế mà cột ở đúng trạng thái được yêu cầu thì focus, không thì bỏ (ứng dụng controlled từ chối thì focus ở nguyên).
11. **Phím có phím bổ trợ** (Alt, Ctrl, Meta, Shift) **không xử lý** ở Plan A; Plan B thêm phím dời trước đúng dòng kiểm đó.
12. **Icon trong nội dung thẻ của story** lấy `CalendarIcon`, `ClockIcon`, `AlertCircleIcon`, `CheckIcon`, `PlusIcon` của `src/internal/icons.tsx` (cùng đường vẽ với mockup, tiền lệ Timeline) và `MoreIcon` của `.storybook/icons` (§4.6 ghi `.storybook/icons`, nhưng nơi đó không có lịch, đồng hồ, cảnh báo, dấu ✓).
13. **Axe của story Kanban bật `region`** (preview tắt chung; §7 lớp 3 nêu riêng `region`, `landmark-unique`): mọi chữ của story ngoài bảng nằm trong một landmark (`<header>` của khung điện thoại, `<nav aria-label="Story">` cho nút của story hành vi). `KanbanStrip` tắt `landmark-unique` (hai bản của cùng một dải đặt cạnh nhau, đúng KB1 (c)).
14. **`visual-after-play`** gắn cả `KanbanColumnStates` và `KanbanStrip` (play đặt focus và `data-visual-hover`), không chỉ `KanbanBoard`; `KanbanPhone` không cần (viewport riêng đã khiến harness chờ play).
15. **Story `KanbanColumnStates`:** hai bảng xếp dọc cách 10px: bảng 1 `columnWidth={246}` không chiều cao (Nhận việc trống, Ứng tuyển đang tải, Chốt thua thu gọn dưới con trỏ); bảng 2 `columnWidth={246}` cao 168px (Phỏng vấn, focus phím trên nút thu gọn) thay khung cắt `mk-crop` của mockup (thân cột tràn nên có mép mờ dưới). Ba thẻ Phỏng vấn theo nội dung và thứ tự của KC1 (f) (KB1 (b) vẽ thẻ thay thế).
16. **Tín hiệu "CI phải có con trỏ thật"** (Task 0d): `vitest.config.ts` đặt `define: { __FLG_REAL_INPUT__: JSON.stringify(process.env.CI ? 'required' : 'optional') }` cho hai project story; `.storybook/real-input.ts` đọc nó qua `typeof` (Storybook UI và build tĩnh không có định nghĩa đó, nên không bao giờ thất bại ở trang docs). GitHub Actions đặt `CI=true`.
17. **Record page** (Task 0a): "mục cùng chỉ số" là nút "…" ở cùng vị trí trong thứ tự DOM của các nút "…" (cuộc hẹn sắp tới không có "…"), kẹp vào nút cuối; không còn nút nào thì ô "Ghi chú mới". Bộ lọc thôi là chỗ nhận focus (story `RecordPageCrmFlows` đổi đúng một assert).
18. **Fixture** (Task 0c): `checkRecordHtml` đọc HTML của server qua một context Playwright `javaScriptEnabled: false` (`page.goto`): DOM là HTML server đã phân tích, chưa chạy script; mọi kiểm tra đọc thuộc tính từ phần tử (`getAttribute`, bộ chọn thuộc tính). Chỉ `checkRecordHtml` đổi; mẫu regex phụ thuộc thứ tự còn lại (`checkShellHtml` dòng 568, `class` trước `aria-controls`) ghi vào mô tả PR, không sửa.
19. **Lời cảnh báo dev** (không chứa giá trị):
    - W1 `'<Kanban> has a child that is not a <KanbanColumn>; it is left out. Map your data to KanbanColumn elements: a component of your own that renders one is not read.'`
    - W2 `'<Kanban> has two columns with the same value; the later one is drawn, but no card moves to it or out of it. Give each column a value of its own.'`
    - W3 `'<Kanban> has two cards with the same value; the later one is drawn, but it never moves. Give each card a value of its own.'`
    - W4 `'<Kanban> headingLevel is 2, 3, 4, 5 or 6; 3 is used.'`
    - W5 `'<Kanban> columnWidth is a number of pixels above 0 or a CSS length; 300px is used.'`
    - W6 `'<KanbanColumn> rendered outside <Kanban>. Write the columns as children of the Kanban: a component of your own that renders a KanbanColumn is not read.'`
    - W7 `'<KanbanColumn> has a child that is not a <KanbanCard>; it is left out. Map your data to KanbanCard elements: a component of your own that renders one is not read.'`
    - W8 `'<KanbanColumn> title is not text; pass textValue. Until then the column is named by its value.'`
    - W9 `"<KanbanColumn> tone is 'neutral', 'accent', 'success', 'warning' or 'danger'; 'neutral' is used."`
    - W10 `'<KanbanColumn> count is not a whole number of 0 or more; the number of cards given is shown.'`
    - W11 `'<KanbanColumn> limit is not a whole number of 0 or more; the column has no limit.'`
    - W12 `'<KanbanColumn> collapsed or defaultCollapsed is set without collapsible; the column is collapsed all the same, but once open it has no button to collapse it.'` (khi `collapsed === true` hay `defaultCollapsed === true` mà `collapsible !== true`)
    - W13 `'<KanbanColumn> collapsed is set without onCollapsedChange, so the column stays as it is. Use defaultCollapsed for a column the user opens and closes.'`
    - W14 `'<KanbanCard> rendered outside <Kanban>. Write the cards as children of a KanbanColumn: a component of your own that renders a KanbanCard is not read.'`
    - W15 `'<KanbanCard> title is not text; pass textValue. Until then the card is named by its value.'`
    - W16 `'<KanbanCard> has both href and onSelect; the href wins and onSelect is ignored.'`
    - W17 `'<KanbanCard> renderLink has no effect without href.'`
20. **Tên đọc** (`nameOf`): `textValue` khi là chuỗi không rỗng (sau `trim`); không thì `title` khi là chuỗi không rỗng hay số; không thì `null` (bảng dùng `String(value)` và cảnh báo W8/W15). **Khoá trùng** dò bằng `Set` (SameValueZero: `1` và `'1'` là hai khoá, như `Object.is`; chỉ khác ở `±0`). **Khoá React** của cột và thẻ là `childKeys(values)` (`src/internal/child-keys.ts`): khoá trùng lấy khoá theo vị trí.
21. **`count`** mặc định là số `KanbanCard` bảng đọc được (sau khi bỏ con lạ). Cột trống là cột **không có `KanbanCard` nào** và không `loading` (kể cả khi `count` > 0).

**Chỗ nối cho Plan B** (A không viết dòng nào của B):
- Handler phím ở gốc (`handleKeyDown` của `Kanban.tsx`): phím dời `mod+Shift+mũi tên`, Shift+F10, ContextMenu vào **trước** dòng `if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;`; điều kiện "đang kéo" vào cùng chỗ với `defaultPrevented`.
- `use-card-focus.ts`: B thêm yêu cầu "theo sau một lần dời" và khoá "vừa dời" vào **cùng** layout effect sau commit (A đã có `latest`, `pending`, và bước "focus bị mất").
- Điểm focus của thẻ: `focusPointOf` (`kanban-dom.ts`) và `CardView`; B thêm `<li tabindex="0">` cho thẻ trơn trên bảng dời được, `aria-describedby` của mô tả cách dời (`joinIds` với id ổ khoá), `draggable={false}`, tay cầm. `isStop` (`kanban-nav.ts`) đổi thành `board.movable || card.pressable`.
- `labels.ts`: B thêm khoá vào `KanbanLabels` và `defaultKanbanLabels`; `types.ts`: B thêm kiểu và prop dời.
- `kanban.css`: B nối thêm phần kéo, khe, tay cầm, menu, dải "vừa dời" và thêm `:not([data-dragging])` vào bộ chọn trỏ của thẻ; `ColumnView` thêm khe và lớp không nhận; `StripView` thêm `span.flg-kanban-strip-slot`.
- `layoutSignature` có từ A (A chỉ test, chưa dùng): focus theo sau và đo lại khi kéo của B đọc nó.

**Đọc mockup** (đã kiểm: `.superpowers/mockups/pages/phase-9-board.src.html` `kb1`, `km1`; `phase-9-cards.src.html` `kc1`; ảnh `.superpowers/mockups/shots/{kb1,km1,kc1}.png`). Người phụ trách: TB "Trần Quốc Bảo", LH "Lê Thu Hà", PH "Phạm Gia Huy", VL "Võ Ngọc Lan" (Avatar `sm`, `alt` là tên, `fallback` là chữ tắt). Ngày có `CalendarIcon` (`span` không lớp trong `meta`), số tiền là `<strong>`, dấu "·" là `<span>·</span>`.
- **Cột của KB1 (a)** (`aria-label="Pipeline bán hàng"`; mỗi cột mở có `actions` = IconButton `ghost` `sm` "Thêm deal" (`PlusIcon`) và "Thao tác cột {tên}" (`MoreIcon`), `collapsible`, `footer` = Button `ghost` `sm` (`PlusIcon`) "Thêm deal"; thẻ có `href="#deal-<value>"`):
  - `prospect` "Tiềm năng" `neutral`, `summary` "785 tr ₫": `p1` "Phần mềm kế toán" / "Công ty CP Minh Long" / 85.000.000 ₫ · 30/11 / PH; `p2` "Thiết bị văn phòng" / "Hoà Bình Group" / 240.000.000 ₫ · 15/12 / VL; `p3` "Đào tạo nhân sự" / "Sao Việt Academy" / 60.000.000 ₫ (không ngày) / PH; `p4` "Camera an ninh" / "Khách sạn Biển Xanh" / 400.000.000 ₫ · 05/12 / TB.
  - `contact` "Tiếp cận" `neutral`, "630 tr ₫": `c1` "Gói CRM 50 người dùng" / "Đại Dương Logistics" / 450.000.000 ₫ · 28/11 / VL; `c2` "Bảo trì hệ thống 2027" / "Cảng Tân Thuận" / 180.000.000 ₫ · `<span style={{ color: 'var(--flg-danger)', fontWeight: 500 }}><AlertCircleIcon />10/11 · Quá hạn 4 ngày</span>` / TB (chữ của KC1 (e)).
  - `negotiation` "Đàm phán" `accent`, `limit={3}`, "4,58 tỷ ₫": `n1` "Gia hạn hợp đồng 2027" / "Công ty TNHH An Phát" / `badge` Badge `warning` "Ưu tiên cao" / 1.200.000.000 ₫ · 20/11 / TB; `n2` "Nâng cấp máy chủ" / "Ngân hàng Phương Nam" / 2.300.000.000 ₫ · 30/11 / LH; `n3` "Bản quyền Office 365" / "Trường Quốc tế Á Châu" / 320.000.000 ₫ · 25/11 / PH; `n4` "Tủ điện công nghiệp" / "Nhà máy Đức Thành" / 760.000.000 ₫ · 02/12 / VL.
  - `won` "Chốt thắng" `success`, "245 tr ₫": `w1` "Hệ thống chấm công" `locked` / "Siêu thị Mai Linh" / 150.000.000 ₫ · `<span><CheckIcon />Đã ký 12/11</span>` / LH; `w2` "Website thương mại" / "Thời trang Cỏ May" / 95.000.000 ₫ · Đã ký 09/11 / PH (chữ thường như KC1 (e), không màu `success` của thẻ thay thế KB1).
  - `lost` "Chốt thua" `danger`, `collapsible`, `defaultCollapsed`, năm thẻ `l1`–`l5` ("Phần mềm bán hàng", "Máy in văn phòng", "Gói bảo hành 2026", "Màn hình LED", "Tổng đài IP"; không hiện, chỉ được đếm).
- **HRM, cột "Phỏng vấn"** `accent`, không `summary` (KC1 (f)): `h1` "Đặng Minh Khoa" / "TopCV · 2 năm kinh nghiệm" / `<Rating size="sm" readOnly value={4} labels={{ readOnly: (v, max) => \`Đánh giá ${v} trên ${max}\` }} />` + `<span><ClockIcon />3 ngày ở bước này</span>` / ĐK; `h2` "Bùi Thanh Tâm" / "LinkedIn" / `<Badge variant="accent"><ClockIcon />Phỏng vấn 16/11 09:00</Badge>` / BT; `h3` "Hoàng Yến Nhi" / "Giới thiệu nội bộ" / `<span style={{ color: 'var(--flg-warning)', fontWeight: 500 }}><AlertCircleIcon />8 ngày ở bước này</span>` / HN. KB1 (b) cột "Nhận việc" `success` trống (`empty` "Chưa có ứng viên"), "Ứng tuyển" `neutral` đang tải; `actions` "Thêm ứng viên", "Thao tác cột {tên}"; `footer` "Thêm ứng viên".
- **KB1 (c):** dải "Chốt thua" (5 thẻ) cao 300px, nghỉ và focus phím, cạnh nhau cách 28px; mockup phóng 1,4×, story ở cỡ thật (§7).
- **KM1 (a):** khung 360 × 640, thanh 48px chữ "Pipeline bán hàng" (`.mk-app-title`: `--flg-weight-semibold` `--flg-text-md`/1.3, đệm ngang 16px), bảng cao 572px với cột của KB1 (a), Đàm phán hít giữa. KM1 vẽ cột không có nút thu gọn; cột thật có (§1).
- **KC1:** (a) cột Đàm phán (300px, `accent`, "4,58 tỷ ₫", không `limit`, không nút) với `n1`–`n4`; (d) cùng cột, `n3` `current`; (e) "Chốt thắng" (`w1`, `w2`) và "Tiếp cận" (`c1`, `c2`); (f) "Phỏng vấn". CSS của trang mockup cho nội dung ứng dụng (`.mk-board .flg-badge>svg` 11px, `.flg-rating-stars{margin:0 -3px}`, `.mk-c1-meta>.flg-rating{margin-right:2px}`) là CSS của story.
- **Lệch đã biết khi so ảnh:** thẻ là KC1 (KB1, KM1 vẽ thẻ thay thế phẳng, cao hơn); bảng KB1 (a) 1292 × 440 (Claude chốt 6); KB1 (b) bảng 2 cao 168px thay khung cắt; KB1 (c) không phóng to; chữ ẩn và tên nút theo `labels` tiếng Việt của story; con trỏ vẽ tay không có trong ảnh.

## Global Constraints

- Worktree `D:/Repositories/h2d-phase-9-spec`, nhánh `feat/phase-9-plan-a` (từ `feat/phase-9-spec`, spec `51be918`), `git merge-base HEAD main` = `34c1ab7`. Mọi so sánh "trước Plan A" dùng `"$(git merge-base HEAD main)"`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9a/progress.md` (checkout chính).
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`; không thư viện kéo thả; không dependency mới dưới bất kỳ dạng nào; không cài gì ngoài `pnpm install`.
- Theme mặc định đúng tuyệt đối KB1, KM1, KC1 (CSS `mk-` ở light và dark). Plan A thêm đúng **một** dòng §4.9: **47** (`kanban-card-current-badge`, light 4.09); dòng 48–49 là của Plan B. Chấm `accent` (2.29 ở dark, trang trí) giữ như mockup (chủ dự án duyệt 2026-12-11).
- Không token mới. Thuộc tính tuỳ biến nội bộ `--flg-kanban-column-width`, `--flg-kanban-tone` (không phải token).
- Không hỗ trợ viết từ phải sang trái.
- CSS mới vào `core.css`: `kanban.css` ngay sau `timeline.css` trong `src/styles/index.css`, lớp `flg.components`; mọi lớp mới bắt đầu bằng `flg-kanban`; quy tắc ưu tiên trong `preferences.css` (lớp `flg.preferences`, thắng bất kể độ cụ thể). **Không `backdrop-filter` trên thẻ**: kính chỉ ở `.flg-surface` của cột và dải.
- `Kanban.tsx` có `'use client'`; `types.ts`, `labels.ts`, `kanban-structure.ts`, `kanban-nav.ts`, `kanban-dom.ts`, `use-card-focus.ts`, `use-scroll-edges.ts`, `parts/*.tsx` không có. `labels.ts`, `kanban-structure.ts`, `kanban-nav.ts` không React state, không biến toàn cục của trình duyệt.
- Dùng sai thì `devWarn`, không bao giờ throw; lời đúng Claude chốt 19, không chứa giá trị; lời cũ không đổi. Mọi file test có assert cảnh báo gọi `resetDevWarnings()` trong `beforeEach`.
- **Không gì của Plan B:** `onCardMove`, `canMove`, `order`, tay cầm, kéo, `kanban-move.ts`, `kanban-drop.ts`, `use-kanban-drag.ts`, `MoveMenu`, `RadioMarkContext`, `BanIcon`, `withoutHover`, dải "vừa dời", vùng live, mô tả ẩn cách dời, `<li tabindex="0">`, dòng 48–49, quy tắc giảm chuyển động. Không trang Pipeline, fixture Kanban, story đo hiệu năng, changeset (Plan C).
- Không đổi (§2): `List`, `Card`, `Badge`, `Avatar`, `Skeleton`, `Button`, `IconButton`, `Kbd`, `Menu`, `DataGrid`, `use-pointer-drag.ts`, `auto-scroll.ts`, `use-announce.ts`, `collect-children.ts`. Chỉ đổi code có sẵn ở: `src/internal/icons.tsx` (Task 1), `src/styles/index.css`, `src/styles/preferences.css` (Task 8), và Task 0 (`CustomerRecord.tsx`, `scripts/test-fixtures.mjs`, `.storybook/real-input.ts`, `vitest.config.ts`).
- Test có sẵn chỉ được thêm, không sửa dòng nào, trừ: danh sách của `src/index.test.ts`; `src/docs/ExceptionTable.test.tsx` (46 → 47 dòng); test `ar-EG` của `timeline-time.test.ts` (dòng 123–125, thay theo Task 0b); `RecordPageExample.stories.tsx` (chú thích dòng 193 và assert dòng 211 của `RecordPageCrmFlows`, dòng 285–287 của `RecordPageHrmFlows`); `Timeline.stories.tsx` (hai dòng `realUserEvent` của `TimelineGutterHover`). Kiểm bằng `git diff --numstat "$(git merge-base HEAD main)" --` (cột xoá bằng 0 ở mọi file test khác).
- Chữ trong repo bằng tiếng Anh, chú thích gói ở 100 cột; MDX gói tay ở 100 cột; ledger tiếng Việt; chữ mặc định tiếng Anh, ghi đè qua `labels`.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi cùng lệnh với `--project unit-react18` (chỉ nhận `*.test.tsx` của `src/internal`, `src/components`); script: `--project scripts`.
- Story: một thư mục (hay file), một project, một trình duyệt mỗi lần: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw pnpm vitest run --project storybook-light --browser=chromium <đường dẫn>`, rồi `firefox`, `webkit`, rồi ba lần với `storybook-dark` ("sáu lần chạy story"). Không chạy cả bộ; không cài trình duyệt.
- Mọi assert trong play của story giao diện đúng ở cả bốn chế độ harness chụp (`normal`, `solid`, `contrast-more`, `forced-colors`): nền, `outline`, `box-shadow`, `mask-image` và pseudo-element chỉ assert trong story `no-visual`. Không ghim bề rộng phụ thuộc font. Play không điều hướng: thẻ có `href="#deal-…"`, story bấm liên kết thì chặn bằng click guard.
- Fixtures: không bao giờ chạy `pnpm test:fixtures`; chạy bản sao đổi cổng (Vite 5173 → 5179, 4173 → 4179; Next.js giữ 3100/3101), kiểm bốn cổng rảnh trước, xoá bản sao sau. Không dùng hay kill cổng 5173, 4173, 5174, 4174.
- Không ghi ảnh chuẩn ở máy, không chạy vitest với `-u`. Ảnh chuẩn do `gh workflow run visual-update.yml` tạo sau khi chủ dự án nói push.
- Được chạy: `typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:dist-css`, `check:use-client`, `check:rsc`, `check:contrast`, `check:docs-tables`, `check:package`, `size`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR.

## Review Focus

1. **Một component của ứng dụng bọc `KanbanCard`** (`deals.map((d) => <DealCard deal={d} />)` giữa các `KanbanCard` viết thẳng): một cảnh báo W7, thẻ bọc bị bỏ, các thẻ còn lại vẽ đủ với chỉ số liền 0…n−1, số thẻ chỉ đếm thẻ đọc được, không throw (Task 2, Task 4).
2. **Hàng meta, dòng phụ dài trong cột hẹp** (số tiền 12 tỷ, chữ quá hạn, Badge ở cột 260px hay 306px): không gì tràn ra ngoài thẻ, thân cột không cuộn ngang, dòng phụ cắt "…", Badge không co, hàng meta xuống dòng (Task 8, `KanbanOptions`).
3. **`count`, `limit` ở giá trị biên** (`count` nhỏ hơn số thẻ vẽ ở cột phân trang, `limit={0}`): bảng hiện đúng `count` của ứng dụng; vượt giới hạn khi và chỉ khi `count > limit`; "0 / 0" không vượt, "1 / 0" vượt (Task 2, Task 4).
4. **`columnWidth` là chuỗi CSS hay số hỏng** (`'20rem'`, `'calc(100% / 3)'`, `NaN`, `0`, `-1`, `Infinity`, `''`, `'  '`): chuỗi đi nguyên vào CSS (`'20rem'` thành 320px), số hỏng một cảnh báo W5 và 300px; dưới 600px bỏ qua (Task 4, Task 8b `KanbanNarrowKeys`).
5. **Bảng không cột nào, hay mọi cột thu gọn**: `<Kanban aria-label="Trống" />` vẽ gốc và vùng cuộn rỗng, không cảnh báo, không throw; mọi cột thu gọn chỉ có dải, ←/→ đi từ dải sang dải, ↑/↓ trên dải không làm gì và không bị huỷ (Task 4, Task 6).

---

### Chuẩn bị (trước Task 0a)

- [ ] Kiểm: `git merge-base HEAD main` là `34c1ab7`; `package.json` `"version": "0.7.0"`; `.changeset/` chỉ có `config.json`; `npm view h2d-glass-ui version` là `0.7.0` (bản nào cắt sau 0.7.0 thì dừng, báo controller). Tạo ledger `D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9a/progress.md`. `pnpm install`; `pnpm build`; `pnpm exec size-limit --json > D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9a/size-before.json` (đo lúc viết plan: all exports 143590, DataGrid 110038, styles.css 26208, core.css 22058, data-grid.css 5483, Button 1359); `sha256sum dist/styles.css dist/core.css dist/data-grid.css > D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9a/css-before.sha256`.

### Task 0a: Trang Record page: xoá hết hoạt động đã qua, focus không rơi về trang

**Files:**
- Modify: `src/docs/record-page-example/CustomerRecord.tsx` (`Activities`, dòng 212–288)
- Test: `src/docs/RecordPageExample.stories.tsx` (story mới sau `RecordPageCrmFlows`; dòng 193 và 211)

**Interfaces:**
- Consumes: `CustomerRecord({ defaultTab })` (không đổi).
- Produces: story `examples-record-page--record-page-delete-all` (`no-visual`).

- [ ] **Step 1: Viết story** `RecordPageDeleteAll` (`tags: ['no-visual']`, `parameters: A_PAGE`, `beforeEach: [onClock(), onPlatform('other')]`, `render: () => <main><CustomerRecord defaultTab="activity" /></main>`), doc comment: "Every activity that is over is deleted from the keyboard until only the meeting to come is left: the focus goes to the "…" at the same place each time, then to the box of a new note, never to the page."

```tsx
play: async ({ canvasElement }) => {
  const page = within(canvasElement);
  const menus = () => Array.from(canvasElement.querySelectorAll<HTMLElement>('[data-activity]'));
  const deleteAt = async (at: number) => {
    menus()[at]!.focus();
    await userEvent.keyboard('{Enter}');
    const remove = await page.findByRole('menuitem', { name: 'Xoá' }, WAIT);
    remove.focus();
    await userEvent.keyboard('{Enter}');
  };
  await waitFor(() => expect(menus()).toHaveLength(5), WAIT);
  for (const [at, left] of [[2, 4], [3, 3], [0, 2], [0, 1]] as const) {
    await deleteAt(at);
    await waitFor(() => expect(menus()).toHaveLength(left), WAIT);
    await waitFor(() => expect(document.activeElement).toBe(menus()[Math.min(at, left - 1)]), WAIT);
  }
  await deleteAt(0);
  await waitFor(() => expect(menus()).toHaveLength(0), WAIT);
  await waitFor(
    () => expect(document.activeElement).toBe(page.getByRole('textbox', { name: 'Ghi chú mới' })),
    WAIT,
  );
  await expect(canvasElement.querySelectorAll('.flg-timeline-item')).toHaveLength(1);
},
```

  Trong `RecordPageCrmFlows`: chú thích dòng 193 thành `// "Xoá" from the keyboard: the focus goes to the next "…", then to the box of a new note when none is left,`; dòng 211 thành `await waitFor(() => expect(document.activeElement).toBe(page.getByRole('textbox', { name: 'Ghi chú mới' })), WAIT);`.

- [ ] **Step 2: Chạy, thấy fail.** Run: `storybook-light` `chromium` của `src/docs/RecordPageExample.stories.tsx`. Expected: `RecordPageDeleteAll` FAIL ở `deleteAt(0)` cuối (`activeElement` là `<body>`: hàng xóm còn lại là cuộc hẹn, không có "…"); `RecordPageCrmFlows` FAIL ở dòng 211 (focus ở bộ lọc).

- [ ] **Step 3: Sửa `Activities`** (Claude chốt 17): bỏ `filterRef` và `ref={filterRef}` của SegmentedControl; thêm `const noteRef = useRef<HTMLTextAreaElement>(null)` và `ref={noteRef}` trên `Textarea`; `focusAfter` thành `useRef<number | undefined>(undefined)` (chỗ của nút "…" bị xoá trong thứ tự DOM); `remove(id)` đọc `listRef.current?.querySelectorAll<HTMLElement>('[data-activity]')`, ghi `Math.max(0, chỉ số của nút có data-activity === id)`; effect `[items]` lấy lại danh sách nút, focus `menus[Math.min(at, menus.length - 1)]`, không còn nút thì `noteRef.current`. Chú thích (trang MDX hiện code này): "The "…" that was pressed leaves with its activity, and the focus with it: it goes to the "…" now at the same place, else to the last one, else to the box of a new note. The meeting to come has no "…"."

- [ ] **Step 4: Chạy, thấy qua.** Run: sáu lần chạy story của `src/docs/RecordPageExample.stories.tsx`; `pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/docs/record-page-example/CustomerRecord.tsx src/docs/RecordPageExample.stories.tsx
git commit -m "fix(docs): the record page gives the focus to the note box when no activity with a menu is left

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 0b: Các nhánh chưa có test, và `ar-EG` so với `Intl` của chính lúc chạy

**Files:**
- Test: `src/internal/use-now.test.tsx`, `src/internal/zone.test.ts`, `src/internal/relative-time.test.ts`, `src/components/timeline/timeline-time.test.ts` (thay dòng 123–125), `src/components/timeline/timeline-groups.test.ts`, `src/components/timeline/Timeline.test.tsx`

**Interfaces:**
- Consumes: `useNow`, `NOW_TICK_MS`, `wallClockAtOffset`, `relativeTime`, `timeWords`/`timeTitle`/`dayOf`/`readTime`, `groupItems`, `Timeline` (không đổi).
- Produces: không gì mới. Chỉ test; test nào đỏ là lỗi thật: sửa tối thiểu, ghi ledger và mô tả PR.

- [ ] **Step 1: Viết test.**
  - `use-now.test.tsx`, `describe('useNow while its options change')` (dùng `Probe`, `T` có sẵn):
    - `'reads the clock once given becomes undefined, and stops once given is back'`: `render(<Probe given={5} tick />)` → chữ `'5'`, `vi.getTimerCount()` 0; `rerender(<Probe given={undefined} tick />)` → `String(T)`, đếm 1; `rerender(<Probe given={7} tick />)` → `'7'`, đếm 0.
    - `'starts and stops the beat as tick turns on and off'`: `tick={false}` → đếm 0; `tick` → 1; `advanceTimersByTime(NOW_TICK_MS)` → `String(T + NOW_TICK_MS)`; `tick={false}` → đếm 0, chữ giữ `String(T + NOW_TICK_MS)`.
  - `zone.test.ts`: `wallClockAtOffset(at('2026-11-14T03:42:00Z'), Number.NaN)` → `null`; `wallClockAtOffset(at('9999-12-31T23:30:00Z'), 60)` → `null`; `(…, 29)` → `{ date: '9999-12-31', time: '23:59:00' }`.
  - `relative-time.test.ts`: trong `'writes Latin digits whatever the locale'` thêm `expect(relativeTime(now - 5 * M, now, 'ar-EG')).not.toMatch(/[٠-٩۰-۹]/);`.
  - `timeline-time.test.ts`: thay test `'writes Latin digits for the weekday line'` bằng:

```ts
it('writes Latin digits for the weekday line, around whatever words the runtime ICU writes', () => {
  const day = words(U, 'time', 'ar-EG', { upcoming: true }).day!;
  const at = Date.UTC(2026, 10, 16);
  const intl = (options: Intl.DateTimeFormatOptions) =>
    new Intl.DateTimeFormat('ar-EG', { ...options, calendar: 'gregory', timeZone: 'UTC' }).format(at);
  expect(day).toBe(intl({ weekday: 'long', day: '2-digit', month: '2-digit', numberingSystem: 'latn' }));
  expect(day).toContain('16');
  expect(day).toContain('11');
  expect(day).not.toMatch(/[٠-٩۰-۹]/);
  expect(day).toContain(intl({ weekday: 'long' }));
});
```

    Và: `const last = readTime('9999-12-31T23:30:00Z')!` → `words(last, 'datetime', 'vi-VN', { zone: 'Pacific/Kiritimati' })` là `{ text: '', clock: null, day: null }`, `timeTitle(last, 'Pacific/Kiritimati', 'vi-VN')` là `''`, `dayOf(last, 'Pacific/Kiritimati')` là `null` (nhánh `!wall`); `timeTitle(readTime('2026-11-13T22:30:00-05:00')!, undefined, 'vi-VN')` là `'Thứ Sáu, 13/11/2026 22:30'`.
  - `timeline-groups.test.ts`: `group([t('u', '2026-11-16', true), t('a', '2026-11-14'), t('b', '2026-10-31')], 'month').groups` là `[['upcoming', ['u']], ['2026-11', ['a']], ['2026-10', ['b']]]`.
  - `Timeline.test.tsx` (mỗi test gọi `vi.useFakeTimers()` như `'holds no timer with a given now'`; `labels()`, `ZONE`, `VI` có sẵn):
    - `'ticks under relative with a past moment and no now, with no day groups'`: `<Timeline timeFormat="relative" timeZone={ZONE}>` mục `'2026-11-14T10:42:00+07:00'` → `vi.getTimerCount()` 1.
    - `'holds no timer under relative when only upcoming and date-only items are there'`: mục `upcoming` `'2026-11-16T14:30:00+07:00'` và mục `'2021-03-03'` → 0.
    - `'holds no timer without day groups or relative time'`: `timeFormat="datetime"`, không `now` → 0.
    - `'reads the clock when now is not an instant'`: `vi.setSystemTime(Date.parse('2026-11-14T05:00:00Z'))`, `<Timeline groupBy="day" now="2026-11-14T12:00" timeZone={ZONE} labels={VI} locale="vi-VN">` mục 10:42 → `labels()` là `['Hôm nay']`, `vi.getTimerCount()` 1 (bỏ qua cảnh báo bằng spy).

- [ ] **Step 2: Chạy.** Run: unit (hai project) `src/internal/use-now.test.tsx src/internal/zone.test.ts src/internal/relative-time.test.ts src/components/timeline`. Expected: PASS (code đúng; đây là test của nhánh đã có). Test nào FAIL: dừng, ghi ledger lý do, sửa code tối thiểu trong cùng task, ghi vào mục "Task 0" của mô tả PR.

- [ ] **Step 3: Commit**

```bash
git add src/internal/use-now.test.tsx src/internal/zone.test.ts src/internal/relative-time.test.ts src/components/timeline/timeline-time.test.ts src/components/timeline/timeline-groups.test.ts src/components/timeline/Timeline.test.tsx
git commit -m "test(timeline): the branches left untested in phase 8, and the ar-EG weekday checked against Intl

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 0c: Fixture đọc thuộc tính từ phần tử, không theo thứ tự

**Files:**
- Modify: `scripts/test-fixtures.mjs` (`checkRecordHtml`, dòng 820–864; lời gọi ở dòng 1276)

**Interfaces:**
- Consumes: `browser` (Chromium của script).
- Produces: `checkRecordHtml(browser, origin, path): Promise<string[]>` (cùng lời báo lỗi như cũ).

- [ ] **Step 1: Viết lại `checkRecordHtml`** (Claude chốt 18): `const context = await browser.newContext({ javaScriptEnabled: false })`, `page.goto(origin + path)`, `try … finally context.close()`. Mỗi kiểm tra cũ thành một đọc trên DOM, cùng lời báo:
  - Stat: `page.locator('.flg-stat').count() > 0`; chữ `'1,28 tỷ ₫'`, `'0,4 điểm'` trong `page.locator('body').textContent()`.
  - `page.locator('a[href="/record/revenue"]').count() > 0`; `page.locator('dl.flg-description-list').count() > 0`.
  - `page.locator('dt.flg-description-label', { hasText: 'Email' }).first().getAttribute('id')` khác rỗng.
  - `ol[aria-label="Hoạt động"]` có chữ `'Hôm nay'` và `'Cuộc gọi với Nguyễn Minh Anh'`; `ol[aria-label="Nhật ký"]` có `'14/11/2026'`, không có `'Hôm nay'`.
  - Rating: `page.locator('.flg-rating[role="img"]').count() > 0` (lớp và vai trò trên **cùng** phần tử; Avatar cũng có `role="img"`).
  Doc comment thêm: "The HTML is read as the DOM it parses to, with scripts off, so a check reads an attribute of the element it names, whatever the order the server wrote them in." `testApp` gọi `checkRecordHtml(browser, origin, app.recordPath)`. Xoá `startTag` khỏi hàm này (hàm `startTag` giữ cho các hàm khác).

- [ ] **Step 2: Chạy, thấy qua** (chỉ app `next`, app duy nhất `serverRendered`):

```bash
for p in 5179 4179 3100 3101; do netstat -ano | grep -E "[:.]$p\s.*LISTENING" && echo "port $p is taken"; done
pnpm build
sed -e 's/4173/4179/g' -e 's/5173/5179/g' scripts/test-fixtures.mjs > scripts/test-fixtures.p9a.mjs
PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw node scripts/test-fixtures.p9a.mjs next
rm scripts/test-fixtures.p9a.mjs
```

  Expected: vòng `for` không in gì (cổng bận: dừng, báo controller, không kill); `Fixtures OK: next.`; `git status --short` không có `scripts/test-fixtures.p9a.mjs`. Job `fixtures` của CI sau khi push là lần kiểm có thẩm quyền (cả Vite).

- [ ] **Step 3: Commit**

```bash
git add scripts/test-fixtures.mjs
git commit -m "test(fixtures): read the record page's server HTML as a DOM, not by attribute order

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 0d: Hai story bỏ qua lặng lẽ: thất bại ở CI, nói ra ở máy

**Files:**
- Modify: `.storybook/real-input.ts`, `vitest.config.ts` (`storybookProject`)
- Test: `src/components/timeline/Timeline.stories.tsx` (`TimelineGutterHover`, khoảng dòng 1018), `src/docs/RecordPageExample.stories.tsx` (`RecordPageHrmFlows`, dòng 285–287)

**Interfaces:**
- Consumes: `realUserEvent()` (không đổi).
- Produces: `realUserEventFor(part: string): Promise<RealUserEvent | null>` trong `.storybook/real-input.ts`.

- [ ] **Step 1: Viết** (Claude chốt 16). `vitest.config.ts`, trong `storybookProject`: `define: { __FLG_REAL_INPUT__: JSON.stringify(process.env.CI ? 'required' : 'optional') }`, chú thích: "CI must have the real input of Playwright: a story that needs it fails there without it instead of skipping. Read by .storybook/real-input.ts." `real-input.ts`: `declare const __FLG_REAL_INPUT__: string | undefined;` và

```ts
/**
 * Real input for the part of a play function named by `part`. Without it the part is skipped, and
 * the console says which; in a run that CI marks as needing real input (vitest.config.ts) the play
 * function fails instead, so that a broken bridge to Playwright cannot pass such a story silently.
 */
export async function realUserEventFor(part: string): Promise<RealUserEvent | null> {
  const real = await realUserEvent();
  if (real) return real;
  if (typeof __FLG_REAL_INPUT__ !== 'undefined' && __FLG_REAL_INPUT__ === 'required') {
    throw new Error(`${part} needs real input, and this run has none: CI runs the stories in Vitest browser mode, whose userEvent drives Playwright.`);
  }
  console.info(`Skipped without real input: ${part}.`);
  return null;
}
```

  `TimelineGutterHover`: `const real = await realUserEventFor('TimelineGutterHover: the band under a real pointer');`. `RecordPageHrmFlows`: `const real = await realUserEventFor('RecordPageHrmFlows: the department chosen in a Select');`. Chỉ hai story này đổi.

- [ ] **Step 2: Chạy, thấy qua.** Run: `storybook-light` `chromium` của `src/components/timeline/Timeline.stories.tsx` và của `src/docs/RecordPageExample.stories.tsx`. Expected: PASS (có con trỏ thật).

- [ ] **Step 3: Chứng minh đường thất bại** (sửa tạm, không commit): đổi dòng đầu của `realUserEvent()` thành `return null;`, rồi chạy `CI=true PLAYWRIGHT_BROWSERS_PATH=… pnpm vitest run --project storybook-light --browser=chromium src/components/timeline/Timeline.stories.tsx`. Expected: `TimelineGutterHover` FAIL với `TimelineGutterHover: the band under a real pointer needs real input, …`. Chạy lại không `CI`: PASS và đầu ra có `Skipped without real input: TimelineGutterHover: the band under a real pointer.`. Rồi `git checkout -- .storybook/real-input.ts` và áp lại Step 1 (hay `git stash` trước khi sửa tạm); `git diff` chỉ còn thay đổi của Step 1. Nếu lần chạy có `CI=true` không FAIL: `define` không tới trình duyệt; dừng, báo controller (không đổi kênh tín hiệu khi chưa được duyệt).

- [ ] **Step 4: Danh sách cho PR.** `grep -rln "if (!real) return" src` và `grep -rn "if (!real) return" src | wc -l` (lúc viết plan: 254 chỗ) ghi vào ledger: các chỗ khác không đổi, mô tả PR liệt kê theo file.

- [ ] **Step 5: Commit**

```bash
git add .storybook/real-input.ts vitest.config.ts src/components/timeline/Timeline.stories.tsx src/docs/RecordPageExample.stories.tsx
git commit -m "test(stories): a story that needs real input fails in CI without it, and says what it skipped elsewhere

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 1: `PanelCollapseIcon`, `PanelExpandIcon`

**Files:**
- Modify: `src/internal/icons.tsx` (sau `PanelIcon`, dòng 335–342)
- Test: `src/internal/icons.test.tsx`

**Interfaces:**
- Produces: `PanelCollapseIcon(props: SVGProps<SVGSVGElement>)`, `PanelExpandIcon(props: SVGProps<SVGSVGElement>)` (`strokeIcon`).

- [ ] **Step 1: Viết test**

```tsx
it.each([
  [PanelCollapseIcon, 'm16 15-3-3 3-3'],
  [PanelExpandIcon, 'm14 9 3 3-3 3'],
] as const)('%o pins the frame, the bar and the arrow of KB1', (Icon, arrow) => {
  const { container } = render(<Icon />);
  const svg = container.querySelector('svg')!;
  expect(svg.getAttribute('viewBox')).toBe('0 0 24 24');
  expect(svg.getAttribute('aria-hidden')).toBe('true');
  expect(svg.getAttribute('stroke-width')).toBe('2');
  const rect = container.querySelector('rect')!;
  expect(['x', 'y', 'width', 'height', 'rx'].map((name) => rect.getAttribute(name))).toEqual(['3', '3', '18', '18', '2']);
  expect([...container.querySelectorAll('path')].map((path) => path.getAttribute('d'))).toEqual(['M9 3v18', arrow]);
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/internal/icons.test.tsx`. Expected: FAIL (không có export).
- [ ] **Step 3: Viết hai icon** với doc comment: "A panel with its bar on the left and an arrow pointing into the bar: the button that collapses a column of a Kanban." / "…an arrow pointing out of the bar: the strip of a collapsed Kanban column, which opens it."
- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/internal/icons.test.tsx`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/internal/icons.tsx src/internal/icons.test.tsx
git commit -m "feat(icons): PanelCollapseIcon and PanelExpandIcon for the columns of a Kanban

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Kiểu, `labels.ts`, `kanban-structure.ts`

**Files:**
- Create: `src/components/kanban/types.ts`, `src/components/kanban/labels.ts`, `src/components/kanban/labels.test.ts`, `src/components/kanban/kanban-structure.ts`, `src/components/kanban/kanban-structure.test.tsx`

**Interfaces:**
- Consumes: `collectChildren` (`src/internal/collect-children.ts`), `childKeys`, `numberFormat` (`intl.ts`).
- Produces:
  - `types.ts` (chỉ kiểu): `KanbanKey = string | number`; `KanbanTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger'`; `KanbanCardLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & { href: string; className: string; children: ReactNode }`; `KanbanProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'>` với `children?`, `columnWidth?: number | string`, `headingLevel?: 2 | 3 | 4 | 5 | 6`, `renderLink?: (props: KanbanCardLinkProps) => ReactElement`, `locale?: string`, `labels?: Partial<KanbanLabels>`; `KanbanColumnProps`, `KanbanCardProps` đúng §6.3 trừ mọi prop của Plan B (doc comment của từng prop dịch sang tiếng Anh từ §6.3).
  - `labels.ts`: `interface KanbanLabels { cardCount(count: number, text: string): string; limit(text: string): string; overLimit(text: string): string; loading: string; emptyColumn: string; collapseColumn(column: string): string; collapsedColumn(column: string, count: string): string; locked: string }` (khai báo là thuộc tính kiểu hàm, như `TimelineLabels`); `defaultKanbanLabels: KanbanLabels`; `countWords(labels: KanbanLabels, locale: string, count: number, limit: number | undefined): { visible: string; hidden: string; over: boolean }` (`visible` = số, hay `${số} / ${giới hạn}`; `hidden` = `cardCount`, thêm `, ` và `overLimit`/`limit` khi có giới hạn; số qua `numberFormat(locale).format`).
  - `kanban-structure.ts`: `type Warn = (message: string) => void`; `BoardCard { key: KanbanKey; props: KanbanCardProps; name: string; index: number; pressable: boolean; duplicate: boolean; reactKey: string }`; `BoardColumn { key: KanbanKey; props: KanbanColumnProps; name: string; tone: KanbanTone; count: number; limit: number | undefined; collapsed: boolean; loading: boolean; duplicate: boolean; cards: BoardCard[]; reactKey: string }`; `Board { columns: BoardColumn[] }`; `nameOf(props: { title?: ReactNode; textValue?: string }): string | null`; `readBoard(children: ReactNode, warn: Warn, toggled?: ReadonlyMap<KanbanKey, boolean>): Board`; `layoutSignature(board: Board): string`. `pressable` = `typeof href === 'string' || typeof onSelect === 'function'`.

- [ ] **Step 1: Viết test.** `labels.test.ts`:

```ts
it('says every default in English, word for word (spec §6.3)', () => {
  const l = defaultKanbanLabels;
  expect([l.cardCount(4, '4'), l.cardCount(1, '1'), l.cardCount(0, '0')]).toEqual(['4 cards', '1 card', '0 cards']);
  expect([l.limit('3'), l.overLimit('3'), l.loading, l.emptyColumn]).toEqual(['limit 3', 'over the limit of 3', 'Loading', 'No cards']);
  expect(l.collapseColumn('Đàm phán')).toBe('Collapse Đàm phán');
  expect(l.collapsedColumn('Chốt thua', '5 cards')).toBe('Chốt thua, 5 cards');
  expect(l.locked).toBe('Locked');
  expect(Object.keys(l).sort()).toEqual(['cardCount', 'collapseColumn', 'collapsedColumn', 'emptyColumn', 'limit', 'loading', 'locked', 'overLimit']);
});
it('writes a count and its limit through the number format of the locale', () => {
  const d = defaultKanbanLabels;
  expect(countWords(d, 'en-US', 1200, undefined)).toEqual({ visible: '1,200', hidden: '1,200 cards', over: false });
  expect(countWords(d, 'vi-VN', 1200, 1000)).toEqual({ visible: '1.200 / 1.000', hidden: '1.200 cards, over the limit of 1.000', over: true });
  expect(countWords(d, 'en-US', 2, 3)).toEqual({ visible: '2 / 3', hidden: '2 cards, limit 3', over: false });
  expect(countWords(d, 'en-US', 3, 3).over).toBe(false);
  // Review Focus 3.
  expect(countWords(d, 'en-US', 0, 0)).toEqual({ visible: '0 / 0', hidden: '0 cards, limit 0', over: false });
  expect(countWords(d, 'en-US', 1, 0)).toEqual({ visible: '1 / 0', hidden: '1 card, over the limit of 0', over: true });
});
```

  `kanban-structure.test.tsx` (phần đánh dấu của test: `const Column = markPart((_: KanbanColumnProps) => null, 'kanban-column')`, `const Card = markPart((_: KanbanCardProps) => null, 'kanban-card')`; `warn = vi.fn()`; `shape(board)` = `board.columns.map((c) => [c.key, c.cards.map((k) => [k.key, k.index])])`):
  - `'reads columns and cards through Fragments, arrays and nested arrays'`: shape đúng thứ tự; `name`, `pressable` (`href` → true, `onSelect` → true, không có → false); `warn` không được gọi.
  - `it.runIf(IS_REACT_19)` `'reads a column and a card handed over as lazy references'` (khuôn `collect-children.test.tsx` dòng 64–76): đủ cột, đủ thẻ, không cảnh báo.
  - `'leaves out what is not a column, each time with the same warning'`: con của bảng `<div />`, `'chữ'`, `<Card value="x" title="x" />`, `<Wrapper />` (component trả `Column`), khoảng trắng → shape chỉ còn cột thật; `warn` gọi 4 lần, mọi lần W1.
  - **Review Focus 1** `'leaves out what is not a card, and numbers the rest from 0'`: cột `[<Card a/>, <DealCard deal={b} />, <p />, <Card c/>]` → thẻ `[['a', 0], ['c', 1]]`, `count` 2, W7 hai lần.
  - `'names a column and a card'`: `textValue` thắng; `title` chuỗi; `title={42}` → `'42'`; `title={<b>x</b>}` → `String(value)` và W8 (cột), W15 (thẻ); `nameOf({ title: '  ' })` → `null`.
  - `'marks a later column or card with a value already used, and keeps both'`: hai cột `'a'` → cột 2 `duplicate`, W2; thẻ `7` ở cột 1 và cột 2 → thẻ sau `duplicate`, W3; thẻ `1` và `'1'` không trùng; `reactKey` của mọi cột khác nhau, của thẻ trong một cột khác nhau.
  - `'checks tone, count and limit'`: `tone="info"` → `'neutral'`, W9; `count={2}` với 5 thẻ → `count` 2 (Review Focus 3); `count={-1}`, `1.5`, `NaN` → số thẻ, W10; `limit={0}` → 0; `limit={-2}` → `undefined`, W11.
  - `'takes collapsed, then what the user toggled, then defaultCollapsed'`: `defaultCollapsed collapsible` → `true`; `toggled = new Map([['k', false]])` → `false`; `collapsed={false}` với `toggled` `true` → `false`; `defaultCollapsed` không `collapsible` → `true` và W12; `collapsed` không `onCollapsedChange` → W13; `loading` → `loading: true`.
  - `'warns about a card with href and onSelect, or renderLink without href'`: W16, W17.
  - `'changes the layout signature when a card moves, the order changes, or a column collapses or loads, and not for content'`: so `layoutSignature` của các cặp bảng; đổi `title`, `description` của một thẻ → bằng nhau.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban`. Expected: FAIL (module chưa có).

- [ ] **Step 3: Viết.** `types.ts`, `labels.ts` theo Interfaces và §6.3. `readBoard`: `collectChildren(children, { parts: ['kanban-column'], onUnknown: () => warn(W1) })`, mỗi cột `collectChildren(props.children, { parts: ['kanban-card'], onUnknown: () => warn(W7) })` (Claude chốt 2); kiểm tra và tên theo Claude chốt 19–21. `layoutSignature`:

```ts
export function layoutSignature(board: Board): string {
  // Keys keep their type (1 is not "1"), and JSON quotes and escapes every string.
  return JSON.stringify(
    board.columns.map((column) => [column.key, column.collapsed, column.loading, column.cards.map((card) => card.key)]),
  );
}
```

- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/components/kanban`; `pnpm typecheck && pnpm lint`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/types.ts src/components/kanban/labels.ts src/components/kanban/labels.test.ts src/components/kanban/kanban-structure.ts src/components/kanban/kanban-structure.test.tsx
git commit -m "feat(kanban): the props, the words, and reading a board from its children

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: `kanban-nav.ts`

**Files:**
- Create: `src/components/kanban/kanban-nav.ts`, `src/components/kanban/kanban-nav.test.tsx`

**Interfaces:**
- Consumes: `Board`, `BoardCard`, `readBoard` (Task 2).
- Produces: `interface NavPoint { column: number; card: number | null }` (`card: null` là dải của cột thu gọn); `isStop(card: BoardCard): boolean` (A: `card.pressable`); `cardAbove(board, at: { column: number; card: number }): number | null`; `cardBelow(board, at): number | null`; `edgeCard(board, column: number, edge: 'first' | 'last'): number | null`; `sideTarget(board, from: NavPoint, direction: -1 | 1, centreOf: (point: NavPoint) => number): NavPoint | null`.

- [ ] **Step 1: Viết test** (bảng dựng bằng `readBoard` và phần đánh dấu của test như Task 2; `centreOf` từ bảng số: thẻ `k` ở `40 + 100 × k`, dải ở `200`, trừ chỗ test đặt riêng):
  - `'moves up and down among the cards that take the focus, without wrapping'`: cột `[link, plain, link, link]` → `cardBelow(…{card: 0})` 2, `cardAbove(…{card: 2})` 0, `cardAbove(…{card: 0})` `null`, `cardBelow(…{card: 3})` `null`.
  - `'finds the first and the last stop'`: `[plain, link, link, plain]` → `edgeCard(…, 'first')` 1, `'last'` 2; cột toàn thẻ trơn → `null`.
  - `'picks the card of the next column whose middle is nearest, the upper one on a tie'`: từ thẻ có điểm giữa 140 sang cột có điểm giữa `[40, 240]` → card 0 (bằng nhau, lấy trên); `[60, 150]` → 1.
  - `'skips empty, loading and plain columns, and stops at a strip'`: cột `[A(link), trống, đang tải, toàn thẻ trơn, thu gọn, B(link)]`: `sideTarget(A0, 1)` → `{ column: 4, card: null }`; từ dải `{4, null}` → `{ column: 5, card: 0 }`; từ `B0` hướng −1 → dải; cột vừa thu gọn vừa đang tải → dải.
  - `'does nothing at either end'`: cột đầu hướng −1 và cột cuối hướng 1 → `null`; **Review Focus 5:** bảng mọi cột thu gọn → dải sang dải, hai đầu `null`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban/kanban-nav.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Viết.** `cardAbove`/`cardBelow`/`edgeCard` duyệt chỉ số theo `isStop`. `sideTarget`:

```ts
for (let c = from.column + direction; c >= 0 && c < board.columns.length; c += direction) {
  const column = board.columns[c]!;
  if (column.collapsed) return { column: c, card: null };
  if (column.loading) continue;
  const stops = column.cards.filter(isStop);
  if (stops.length === 0) continue;
  const y = centreOf(from);
  let best = stops[0]!;
  let gap = Math.abs(centreOf({ column: c, card: best.index }) - y);
  for (const card of stops.slice(1)) {
    const next = Math.abs(centreOf({ column: c, card: card.index }) - y);
    if (next < gap) [best, gap] = [card, next]; // strictly nearer: a tie keeps the upper card
  }
  return { column: c, card: best.index };
}
return null;
```

- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/kanban-nav.ts src/components/kanban/kanban-nav.test.tsx
git commit -m "feat(kanban): where the arrow keys go on a board, as pure functions

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Bảng và cột: `Kanban`, `KanbanColumn`, `KanbanCard`, cột mở, dải thu gọn, export

**Files:**
- Create: `src/components/kanban/Kanban.tsx`, `src/components/kanban/parts/Column.tsx`, `src/components/kanban/parts/Strip.tsx`, `src/components/kanban/parts/Card.tsx` (tối thiểu, Task 5 viết đủ), `src/components/kanban/index.ts`, `src/components/kanban/Kanban.test.tsx`, `src/components/kanban/Kanban.test-d.ts`
- Modify: `src/index.ts` (sau khối Timeline, dòng 260–267), `src/index.test.ts`, `scripts/check-use-client.ts` (sau `Timeline.tsx`), `scripts/rsc-probe.mjs` (sau ca Timeline)

**Interfaces:**
- Consumes: Task 1, 2; `withDefaults`, `hasContent`, `dataAttr`, `mergeRefs`, `composeEventHandlers`, `devWarn`, `markPart`; `IconButton`, `Badge`, `Skeleton`, `StatusIcon`, `InboxIcon`, `PanelCollapseIcon`, `PanelExpandIcon`.
- Produces:
  - `Kanban = forwardRef<HTMLDivElement, KanbanProps>`; `KanbanColumn = markPart(function KanbanColumn(props: KanbanColumnProps): null, 'kanban-column')` (W6); `KanbanCard = markPart(function KanbanCard(props: KanbanCardProps): null, 'kanban-card')` (W14); `Kanban.tsx` re-export mọi kiểu của `types.ts` và `KanbanLabels`.
  - `ColumnView(props: { column: BoardColumn; headingLevel: 2 | 3 | 4 | 5 | 6; labels: KanbanLabels; locale: string; renderLink: KanbanProps['renderLink']; onToggle: (column: BoardColumn, next: boolean, pressed: HTMLElement) => void }): ReactElement`; `StripView(props: { column; headingLevel; labels; locale; onToggle })`; `CardView` (Task 5).
  - DOM (§6.3, bỏ phần của B): gốc `div.flg-kanban` (`role="group"` khi có `aria-label`/`aria-labelledby`, đặt trước `{...props}`; `style` có `--flg-kanban-column-width` khi `columnWidth` hợp lệ: số → `${n}px`, chuỗi → nguyên chuỗi; không hợp lệ hay không có → không đặt, CSS mặc định 300px) > `div.flg-kanban-scroller` > mỗi cột theo `column.collapsed`. Cột mở: `section.flg-kanban-column.flg-surface[data-tone][data-over-limit?][aria-labelledby=${id}-title]` > `header.flg-kanban-column-head` > `div.flg-kanban-column-row` (`span.flg-kanban-dot[aria-hidden="true"]`, `h{level}.flg-kanban-column-title#${id}-title`, `span.flg-kanban-count` > `span[aria-hidden="true"]` (số; vượt: `Badge` `warning` với `StatusIcon status="warning"` và số; đang tải: `Skeleton shape="rect" width={18} height={12}`) + `span.flg-visually-hidden` (`hidden` của `countWords`, đang tải `labels.loading`), `div.flg-kanban-column-actions` khi có `actions` hay `collapsible` (`actions` trước, rồi `IconButton` `ghost` `sm` `data-collapse=""` `aria-label={collapseColumn(name)}` với `PanelCollapseIcon`, không `aria-expanded`)), `div.flg-kanban-column-summary` khi `hasContent(summary)`; rồi `div.flg-kanban-column-body` > (cột trống: `div.flg-kanban-empty` > `InboxIcon` + `span` `hasContent(empty) ? empty : labels.emptyColumn`) + `ol.flg-kanban-cards[role="list"][aria-labelledby]` (`aria-busy="true"` khi đang tải, ba `li.flg-kanban-skeleton[aria-hidden="true"]` (Claude chốt 8); `aria-hidden="true"` khi trống); rồi `div.flg-kanban-column-footer` khi `hasContent(footer)`. Dải: `section.flg-kanban-column.flg-kanban-strip.flg-surface[data-collapsed][data-tone][data-over-limit?][aria-labelledby=${id}-strip]` > `h{level}.flg-kanban-strip-heading` > `button.flg-kanban-strip-button#${id}-strip[type=button][aria-expanded="false"][aria-label]` = `labels.collapsedColumn(name, loading ? labels.loading : labels.cardCount(count, fmt(count)))` (`fmt` = `numberFormat(locale).format`; không kèm giới hạn, §6.3) > `PanelExpandIcon`, `span.flg-kanban-dot`, `span.flg-kanban-strip-count` (số, đang tải `Skeleton` 12 × 18), `span.flg-kanban-strip-name` (`title`), mọi phần `aria-hidden="true"`. `className`, `style` của cột vào `<section>` (cả dải). `<ol>` có `role="list"` với `eslint-disable-next-line jsx-a11y/no-redundant-roles` và lý do như Timeline.
  - Thu gọn (Claude chốt 1): `const [toggled, setToggled] = useState<ReadonlyMap<KanbanKey, boolean>>(() => new Map())`; `toggle(column: BoardColumn, next: boolean, pressed: HTMLElement)` (là `onToggle` của `ColumnView`, `StripView`): `collapsed` không có thì ghi `toggled`; gọi `column.props.onCollapsedChange?.(next)`; `pressed` dùng từ Task 6.
  - `CardView` tối thiểu (Task 4): `li.flg-kanban-card` (`className`, `style`) > `div.flg-kanban-card-head` > `span.flg-kanban-card-title` (`title`). Khoá React là `reactKey`.

- [ ] **Step 1: Viết test** (`beforeEach(resetDevWarnings)`; `said(m)` = `` `${WARN_PREFIX} ${m}` ``; `VI` = `{ cardCount: (_n, t) => \`${t} thẻ\`, limit: (t) => \`giới hạn ${t}\`, overLimit: (t) => \`vượt giới hạn ${t}\`, loading: 'đang tải', collapseColumn: (c) => \`Thu gọn cột ${c}\`, collapsedColumn: (c, n) => \`${c}, ${n}\` }`; `Deals` = bảng `aria-label="Pipeline bán hàng"` `locale="vi-VN"` `labels={VI}` với Tiềm năng (`p1`–`p4`, `summary` "785 tr ₫", `collapsible`), Đàm phán (`n1`–`n4`, `limit={3}`, `collapsible`), Chốt thua (`collapsible` `defaultCollapsed`, `l1`–`l5`); `onServer`, `hydrate` chép khuôn `Timeline.test.tsx` dòng 106–124):

```tsx
it('renders regions, headings, lists and counts as spec §3.8 reads them', () => {
  render(<Deals />);
  const root = screen.getByRole('group', { name: 'Pipeline bán hàng' });
  expect(root).toHaveClass('flg-kanban');
  expect(screen.getAllByRole('region')).toEqual(
    ['Tiềm năng', 'Đàm phán', 'Chốt thua, 5 thẻ'].map((name) => screen.getByRole('region', { name })),
  );
  expect(screen.getByRole('heading', { level: 3, name: 'Tiềm năng' })).toHaveClass('flg-kanban-column-title');
  const deal = screen.getByRole('region', { name: 'Đàm phán' });
  expect(deal).toHaveAttribute('data-tone', 'accent');
  expect(deal).toHaveAttribute('data-over-limit', '');
  expect(within(screen.getByRole('list', { name: 'Đàm phán' })).getAllByRole('listitem')).toHaveLength(4);
  const count = deal.querySelector('.flg-kanban-count')!;
  expect(count.querySelector('[aria-hidden="true"] .flg-badge[data-variant="warning"]')).toHaveTextContent('4 / 3');
  expect(count.querySelector('.flg-badge svg')).not.toBeNull();
  expect(count.querySelector('.flg-visually-hidden')).toHaveTextContent('4 thẻ, vượt giới hạn 3');
  const collapse = within(deal).getByRole('button', { name: 'Thu gọn cột Đàm phán' });
  expect(collapse).not.toHaveAttribute('aria-expanded');
  expect(collapse).toBe(deal.querySelector('.flg-kanban-column-actions')!.lastElementChild);
  const strip = screen.getByRole('button', { name: 'Chốt thua, 5 thẻ' });
  expect(strip).toHaveAttribute('aria-expanded', 'false');
  expect(strip.closest('section')).toHaveClass('flg-kanban-column', 'flg-kanban-strip', 'flg-surface');
  expect(strip.closest('section')).toHaveAttribute('aria-labelledby', strip.id);
  expect(strip.parentElement!.tagName).toBe('H3');
  expect(strip.querySelector('.flg-kanban-strip-count')).toHaveTextContent('5');
  expect(screen.queryByText('Phần mềm bán hàng')).toBeNull();
});
```

Các test còn lại (mỗi dòng một `it`, giá trị đúng như ghi):
- Số theo `locale`: cột `count={1200}` `limit={1000}` ở `vi-VN` → hiện `'1.200 / 1.000'`, ẩn `'1.200 thẻ, vượt giới hạn 1.000'`; `locale` mặc định, `labels` mặc định → `'1,200 / 1,000'`, `'1,200 cards, over the limit of 1,000'`; cột 1 thẻ → ẩn `'1 card'`.
- **Review Focus 3:** `limit={3}` 2 thẻ → `'2 / 3'`, không `.flg-badge`, không `data-over-limit`, ẩn `'2 cards, limit 3'`; `count={2}` với 5 thẻ → hiện `'2'`, 5 `listitem`; `limit={0}` không thẻ → `'0 / 0'`, không vượt; `limit={0}` 1 thẻ → vượt `'1 / 0'`.
- Trống: không thẻ → `.flg-kanban-empty` có `svg[aria-hidden="true"]` và `'No cards'`, đứng ngay trước `<ol>`; `<ol>` `aria-hidden="true"` không con; số `'0'`, ẩn `'0 cards'`; `empty="Chưa có ứng viên"` → chữ đó.
- Đang tải: `loading` với 2 thẻ → `<ol aria-busy="true">` có đúng 3 `li.flg-kanban-skeleton[aria-hidden="true"]`, không tiêu đề thẻ nào; số là `.flg-skeleton` (không chữ số), ẩn `'Loading'`; dải đang tải → tên `'Ứng tuyển, Loading'`, `.flg-kanban-strip-count .flg-skeleton`.
- Không `actions`, không `collapsible`, không `summary`, không `footer` → không `.flg-kanban-column-actions`, `-summary`, `-footer`; có `footer` → `div.flg-kanban-column-footer` là con cuối của `<section>`.
- Uncontrolled: bấm "Collapse Đàm phán" → dải `'Đàm phán, 4 cards'`, `onCollapsedChange` một lần với `true`; bấm dải → cột mở, `onCollapsedChange(false)`.
- Controlled: story-state `collapsed` + `onCollapsedChange` cập nhật → như trên; `collapsed` cố định với `onCollapsedChange` không đổi state → bấm dải gọi `(false)`, dải còn; `collapsed` không handler → W13, bấm dải không đổi.
- `headingLevel={2}` → `h2` ở cột và dải; `headingLevel={7 as 2}` → W4, `h3`.
- **Review Focus 4:** `columnWidth={260}` → `root.style.getPropertyValue('--flg-kanban-column-width')` `'260px'`; `'20rem'` → `'20rem'`; `'calc(100% / 3)'` → nguyên chuỗi; `NaN`, `0`, `-1`, `Infinity`, `''`, `'  '` → `''` và W5 (một lần mỗi render).
- `ref` là `div` gốc; `aria-label` → `role="group"`; không tên → không `role`; `className`, `style` của cột vào `<section>` (cả dải), của thẻ vào `<li>`.
- Cảnh báo: W1 (div trong bảng), W6 (`<KanbanColumn value="x" title="x" />` render ngoài bảng → `container` rỗng), W14 (tương tự thẻ); các lời của Task 2 tới qua `devWarn` (một lần mỗi lời).
- **Review Focus 1:** cột với `KanbanCard` `a`, `<DealCard />` (component trả `KanbanCard` `b`), `KanbanCard` `c` → W7 một lần, `listitem` `['a', 'c']`, số `'2'`.
- **Review Focus 5:** `<Kanban aria-label="Trống" />`, `{[]}`, `{null}` → `div.flg-kanban > div.flg-kanban-scroller` không con, `console.warn` không gọi; ba cột `defaultCollapsed collapsible` → ba `.flg-kanban-strip`, không `.flg-kanban-column-body`.
- HTML từ server: `onServer(<Deals />)` với thêm cột `count={1200}` và cột `loading` → có `'1.200'`, `aria-busy="true"`, `aria-expanded="false"`; `hydrate` → `console.error` không gọi, số `section.flg-kanban-column` bằng trước khi hydrate.
- `src/index.test.ts`: thêm `'Kanban'`, `'KanbanCard'`, `'KanbanColumn'` ngay sau `'InlineEdit'`, `'Input'` (trước `'Kbd'`).
- `Kanban.test-d.ts`: `KanbanKey` là `string | number` (`// @ts-expect-error` cho `true`); `KanbanTone` năm giá trị (`'info'` lỗi); `headingLevel` chỉ `2 | 3 | 4 | 5 | 6 | undefined` (`1` lỗi); `columnWidth` `number | string | undefined`; `renderLink` của bảng và thẻ là `((props: KanbanCardLinkProps) => ReactElement) | undefined`; `KanbanCardLinkProps` mở rộng `AnchorHTMLAttributes<HTMLAnchorElement>` với `href: string`, `className: string`, `children: ReactNode`; `onSelect` là `((event: MouseEvent<HTMLButtonElement>) => void) | undefined`; `onCollapsedChange` là `((collapsed: boolean) => void) | undefined`; `labels` là `Partial<KanbanLabels> | undefined`; `value` của cột và thẻ là `KanbanKey` bắt buộc; `title` là `ReactNode`; `KanbanProps` mở rộng `Omit<HTMLAttributes<HTMLDivElement>, 'children'>`; ba kiểu props là object thường (`toBeObject`); `test('the package root exports the components and their types', …)` so `Kanban`, `KanbanColumn`, `KanbanCard` và bảy kiểu với bản của `'../../index'`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban src/index.test.ts`. Expected: FAIL (component chưa có).

- [ ] **Step 3: Viết** `Kanban.tsx` (`'use client'`; `words = withDefaults(defaultKanbanLabels, labels)`; `board = readBoard(children, devWarn, toggled)`; kiểm `headingLevel`, `columnWidth`), `parts/Column.tsx`, `parts/Strip.tsx`, `parts/Card.tsx` tối thiểu theo Interfaces; `useId()` mỗi `ColumnView`/`StripView`. `index.ts` export ba component, `KanbanLabels` và sáu kiểu của `types.ts`. `src/index.ts`: `export { Kanban, KanbanCard, KanbanColumn } from './components/kanban'; export type { KanbanCardLinkProps, KanbanCardProps, KanbanColumnProps, KanbanKey, KanbanLabels, KanbanProps, KanbanTone } from './components/kanban';`. `check-use-client.ts`: `CLIENT_MODULES` thêm `'src/components/kanban/Kanban.tsx'` sau `Timeline.tsx`.

- [ ] **Step 4: Ca `check:rsc`** (sau ca Timeline): `label: 'Kanban, KanbanColumn and KanbanCard are client components a Server Component writes straight, read-only'`, `file: '../dist/index.js'`, `exportName: 'Kanban'`, `clients` là `Kanban`, `KanbanColumn`, `KanbanCard` của `'../dist/components/kanban/Kanban.js'`; `element` (`async`, nhập `KanbanColumn`, `KanbanCard` từ `../dist/index.js`) = `createElement(C, { 'aria-label': 'Pipeline', locale: 'vi-VN', headingLevel: 2 }, createElement(KanbanColumn, { value: 'won', title: 'Chốt thắng', tone: 'success', summary: '245 tr ₫', collapsible: true }, createElement(KanbanCard, { value: 7, title: 'Hệ thống chấm công', href: '/deals/7', current: true, locked: true, description: 'Siêu thị Mai Linh', meta: createElement('strong', null, '150.000.000 ₫') })), createElement(KanbanColumn, { value: 'lost', title: 'Chốt thua', collapsible: true, defaultCollapsed: true }))`; `expect: { type: { client: 'Kanban' } }`; `check` ném lỗi khi `findNode` không thấy nút `KanbanCard` có `href === '/deals/7'`, `current === true`, `locked === true`, hay nút `KanbanColumn` có `value === 'lost'` và `defaultCollapsed === true`, hay `tree.props.locale !== 'vi-VN'`.

- [ ] **Step 5: Chạy, thấy qua.** Run: unit (hai project) `src/components/kanban src/internal src/index.test.ts`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client && pnpm check:rsc`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/kanban/Kanban.tsx src/components/kanban/parts src/components/kanban/index.ts src/components/kanban/Kanban.test.tsx src/components/kanban/Kanban.test-d.ts src/index.ts src/index.test.ts scripts/check-use-client.ts scripts/rsc-probe.mjs
git commit -m "feat(kanban): Kanban, KanbanColumn and KanbanCard: columns, counts, limits, empty, loading and collapsing

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Thẻ: `CardView`

**Files:**
- Modify: `src/components/kanban/parts/Card.tsx`, `src/components/kanban/parts/Column.tsx` (truyền prop cho `CardView`), `src/components/kanban/Kanban.tsx` (truyền `renderLink`, `labels.locked`)
- Test: `src/components/kanban/Kanban.test.tsx`

**Interfaces:**
- Consumes: Task 4; `hasContent`, `dataAttr`, `LockIcon`.
- Produces: `CardView = memo(function CardView(props: { card: KanbanCardProps; boardRenderLink: KanbanProps['renderLink']; lockedLabel: string }): ReactElement)`. DOM (§6.3, bỏ phần của B): `li.flg-kanban-card[data-interactive?][data-current?][data-locked?][aria-current="true"?]` (`aria-current` trên `<li>` chỉ khi thẻ không có điểm focus) > `div.flg-kanban-card-head` > tiêu đề (`href` → `renderLink`/`boardRenderLink`/`<a>` với `KanbanCardLinkProps` `{ href, className: 'flg-kanban-card-title', id: ${id}-title, children: title, 'aria-current'?: 'true', 'aria-describedby'?: ${id}-locked }`; `onSelect` → `button[type=button].flg-kanban-card-title#${id}-title` `onClick={onSelect}` cùng `aria-current`, `aria-describedby`; không cả hai → `span.flg-kanban-card-title#${id}-title`) rồi, khi `locked`, `span.flg-kanban-card-lock` > `LockIcon` + `span.flg-visually-hidden#${id}-locked` (`lockedLabel`); `div.flg-kanban-card-sub` khi `hasContent(description) || hasContent(badge)` > `span.flg-kanban-card-description`, `span.flg-kanban-card-badge` (mỗi cái khi có nội dung); `div.flg-kanban-card-meta` khi `hasContent(meta) || hasContent(end)` > `{meta}` (con trực tiếp) + `span.flg-kanban-card-end`; `div.flg-kanban-card-content` khi `hasContent(children)`. `data-interactive` khi tiêu đề là liên kết hay nút.

- [ ] **Step 1: Viết test** (`describe('cards')`; `Board(card)` = một cột chứa thẻ đó):
  - `'draws a link card as KC1, its parts in order'`: thẻ `href="/deals/42"`, `description`, `badge={<Badge variant="warning">Ưu tiên cao</Badge>}`, `meta={<strong>1.200.000.000 ₫</strong>}`, `end={<Avatar … />}`, `children={<p>x</p>}` → `li` `data-interactive`; `[...li.children].map((c) => c.className)` là `['flg-kanban-card-head', 'flg-kanban-card-sub', 'flg-kanban-card-meta', 'flg-kanban-card-content']`; `screen.getByRole('link', { name: 'Gia hạn hợp đồng 2027' })` có `href` `/deals/42`, lớp `flg-kanban-card-title`, `id` kết thúc `-title`; `.flg-kanban-card-meta > strong` có; `.flg-kanban-card-end` là con cuối của meta.
  - `'leaves out the parts with nothing in them'`: không `description` và `badge` → không `.flg-kanban-card-sub`; chỉ `badge` → sub chỉ có `.flg-kanban-card-badge`; chỉ `end` → meta chỉ có `.flg-kanban-card-end`; `children={false}`, `''`, `null` → không `.flg-kanban-card-content`.
  - `'makes the title a button with onSelect'`: `getByRole('button', { name })` `type="button"`; bấm → `onSelect` một lần với một `MouseEvent` có `currentTarget` là nút; với cả `href` → liên kết, W16, bấm không gọi `onSelect`.
  - `'draws a card with neither as plain text, which the keyboard skips on a read-only board'`: `span.flg-kanban-card-title`; `li` không `tabindex`, không `data-interactive`; không phần tử nào của thẻ có `tabindex`.
  - `'hands renderLink the props of the link, the card's own before the board's'`: `renderLink` của bảng nhận `{ href: '/deals/42', className: 'flg-kanban-card-title', id: expect.stringMatching(/-title$/), children: 'Gia hạn hợp đồng 2027' }` (đúng các khoá này khi không `current`, không `locked`); thẻ có `renderLink` riêng → hàm của thẻ được gọi, của bảng không; `renderLink` không `href` → W17, `span`.
  - `'marks the current card on its focus point, else on the item'`: liên kết `current` → `aria-current="true"` trên `<a>`, `li` có `data-current` và không `aria-current`; thẻ trơn `current` → `aria-current="true"` trên `<li>`.
  - `'locks a card with a hidden word that describes its focus point'`: `locked` liên kết → `.flg-kanban-card-head > .flg-kanban-card-lock` sau tiêu đề, `svg[aria-hidden="true"]`, `.flg-visually-hidden` chữ `'Locked'`; liên kết `aria-describedby` là id đó; `li` `data-locked`; `labels={{ locked: 'Đã khoá' }}` → chữ đó; thẻ trơn khoá → không `aria-describedby` nào.
  - `'renders a card again only when its own props change'` (§3.12): thẻ `href` với `renderLink={spy}` cố định, phần tử thẻ giữ trong `useMemo` của test → thu gọn **cột khác** → `spy` không gọi thêm; render lại bảng với cùng phần tử → không thêm; phần tử mới của thẻ → thêm đúng một lần; `renderLink` của **bảng** là một hàm mới (cùng phần tử thẻ) → thêm đúng một lần (điều docs "Performance" nói ở Task 9).

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban/Kanban.test.tsx`. Expected: FAIL (thẻ tối thiểu).
- [ ] **Step 3: Viết `CardView`** theo Interfaces; `useId()` mỗi thẻ; `ColumnView` render `<CardView key={card.reactKey} card={card.props} boardRenderLink={renderLink} lockedLabel={labels.locked} />`. Chú thích trên `memo`: "The props of a card's element: an app that keeps the element of an unchanged card keeps this from rendering again (spec §3.12)."
- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/components/kanban`; `pnpm typecheck && pnpm lint`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/parts/Card.tsx src/components/kanban/parts/Column.tsx src/components/kanban/Kanban.tsx src/components/kanban/Kanban.test.tsx
git commit -m "feat(kanban): the card of KC1: slots, link or button, renderLink, current and locked

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Bàn phím và focus: phím ở gốc, `kanban-dom.ts`, `use-card-focus.ts`, `use-scroll-edges.ts`

**Files:**
- Create: `src/components/kanban/kanban-dom.ts`, `src/components/kanban/use-card-focus.ts`, `src/components/kanban/use-scroll-edges.ts`, `src/components/kanban/use-scroll-edges.test.tsx`
- Modify: `src/components/kanban/Kanban.tsx`, `src/components/kanban/parts/Column.tsx`, `src/components/kanban/parts/Strip.tsx`
- Test: `src/components/kanban/Kanban.test.tsx`

**Interfaces:**
- Consumes: Task 2–5; `getTabbableKinds` (`focus.ts`), `useIsoLayoutEffect`.
- Produces:
  - `kanban-dom.ts`: `columnSections(root: HTMLElement): HTMLElement[]` (`:scope > .flg-kanban-scroller > .flg-kanban-column`); `cardItems(section: HTMLElement): HTMLElement[]` (`li.flg-kanban-card` của `ol.flg-kanban-cards`); `focusPointOf(item: HTMLElement): HTMLElement | null` (`.flg-kanban-card-title` con của head khi là `A` hay `BUTTON`); `stripButtonOf(section)`, `collapseButtonOf(section)` (`[data-collapse]`); `pointOf(root: HTMLElement, target: EventTarget | null): NavPoint | null` (điểm focus của một thẻ hay nút của một dải **của chính bảng này**); `elementAt(root: HTMLElement, point: NavPoint): HTMLElement | null`.
  - `use-card-focus.ts`: `useCardFocus(rootRef: RefObject<HTMLDivElement | null>, board: Board): { focusAfterToggle(column: KanbanKey, collapsed: boolean): void }`.
  - `use-scroll-edges.ts`: `interface ScrollEdgesOptions { axis: 'x' | 'y'; name: { 'aria-labelledby'?: string; 'aria-label'?: string } }`; `useScrollEdges(boxRef: RefObject<HTMLElement | null>, contentRef: RefObject<HTMLElement | null>, options: ScrollEdgesOptions): void`. Ghi lên hộp: `data-overflow` (kích thước cuộn − kích thước nhìn thấy > 1), `data-at-start` (độ cuộn ≤ 1), `data-at-end` (độ cuộn + nhìn thấy ≥ kích thước cuộn − 1), hai cờ sau chỉ khi tràn; khi tràn mà `getTabbableKinds(box)` rỗng: `tabindex="0"`, `role="group"`, tên (Claude chốt 4); thôi thì gỡ, trừ khi hộp là `document.activeElement` (gỡ ở lần cập nhật đầu sau khi nó mất focus). Đo lần đầu đồng bộ trong layout effect lúc mount; sau đó mỗi `scroll` (thụ động), mỗi `ResizeObserver` (hộp và nội dung; không có `ResizeObserver` thì bỏ), mỗi commit của chủ, và `focusout` của hộp, gộp vào một `requestAnimationFrame`. Dọn: listener, observer, khung hình đang chờ, và chỉ những thuộc tính hook đã ghi.
  - `ColumnView`: `useScrollEdges(bodyRef, listRef, { axis: 'y', name: { 'aria-labelledby': titleId } })`; `Kanban`: `useScrollEdges(scrollerRef, scrollerRef, { axis: 'x', name: { 'aria-labelledby': props['aria-labelledby'], 'aria-label': props['aria-label'] } })`. `onToggle` truyền `event.currentTarget`.

**Quyết định** (handler phím ở gốc, `composeEventHandlers(onKeyDown, handleKeyDown)`):

```text
skip when event.defaultPrevented or event.nativeEvent.isComposing
skip when altKey, ctrlKey, metaKey or shiftKey      // Plan B: move keys before this line
at = pointOf(root, event.target); skip when null
on a card (at.card !== null):
  ArrowUp / ArrowDown -> cardAbove / cardBelow;  Home / End -> edgeCard(first / last)
  ArrowLeft / ArrowRight -> sideTarget(-1 / 1, centreOf)
on a strip: ArrowLeft / ArrowRight -> sideTarget; every other key: not handled (no preventDefault)
handled: preventDefault(), even when the target is null (an edge), then elementAt(target)?.focus()
centreOf(point) = middle of getBoundingClientRect() of the card's <li>, or of the strip's button
```

`useCardFocus`: `latest` (bảng của commit cuối, ghi trong layout effect), `held` (`{ element, card, column, index }` của điểm focus thẻ đang có focus, ghi ở `focusin` của gốc; `focusin` vào chỗ khác của gốc xoá; `focusout` với `relatedTarget` ngoài gốc xoá; `relatedTarget` `null` giữ), `pending` (yêu cầu sau khi bấm thu gọn/mở). Một layout effect không deps, mỗi commit: (1) `pending` theo Claude chốt 10 (`collapsed` → dải, mở → nút thu gọn); (2) "focus bị mất" theo Claude chốt 9 khi `!held.element.isConnected` và `activeElement` là `<body>`/`null`. `toggle` của bảng gọi `focusAfterToggle(column.key, next)` chỉ khi `document.activeElement === pressed`.

- [ ] **Step 1: Viết test.** `use-scroll-edges.test.tsx` (`Probe`: `div[data-testid="box"]` > `ol` với n `li`, gọi hook; giả bố cục bằng spy `scrollHeight`, `clientHeight`, `scrollTop` (và `scrollWidth`, `clientWidth`, `scrollLeft` cho `'x'`) theo khuôn `mockLayout` của `Tabs.test.tsx` dòng 400–446; `fakeResizeObservers` chép dòng 448–470; `nextFrame` trong `act`):
  - `'marks the edges a box has been scrolled to, a frame after the scroll'`: hộp 100, nội dung 300 → `data-overflow`, `data-at-start`, không `data-at-end`; `scrollTop = 200`, `fireEvent.scroll`, chờ khung hình → `data-at-end`, không `data-at-start`; ở 199.5 → vẫn `data-at-end` (ngưỡng 1px).
  - `'makes a box that overflows with nothing to focus a named group that Tab reaches'`: `tabIndex` 0, `role="group"`, `aria-labelledby="title"`; render lại có `<a href="#x">` → ba thuộc tính mất; `box.focus()` rồi render lại có liên kết → vẫn còn; `box.blur()`, khung hình → mất.
  - `'measures again when the content resizes'`: nội dung từ 80 lên 300, `resize()` → `data-overflow`.
  - `'marks nothing while the box fits, nor in the HTML from the server'`: không thuộc tính nào; `renderToString` không có `data-overflow`, `data-at-`, `tabindex`.
  - `'reads the x axis and takes a plain name'`: `axis: 'x'`, `name: { 'aria-label': 'Bảng' }` → `aria-label="Bảng"`.
  - `'stops on unmount'`: `disconnect` của observer được gọi; một `scroll` sau unmount không ném lỗi.

  `Kanban.test.tsx`, `describe('arrow keys')` (spy `getBoundingClientRect`: `li.flg-kanban-card` thứ k của cột ở `top = 100 × k`, cao 80; nút dải `top = 0`, cao 400; `press(key, init?)` = `fireEvent.keyDown(document.activeElement!, { key, ...init })`, trả `false` khi bị huỷ):
  - `'moves among the links of a column, and holds at its ends'`: cột `[a1, a2, a3]` liên kết: focus `a2`; ArrowDown → `a3`; ArrowDown → `false` (huỷ), vẫn `a3`; Home → `a1`; End → `a3`; ArrowUp → `a2`.
  - `'skips the plain cards of a read-only board'`: `[link, plain, link]` → ArrowDown từ thẻ 0 tới thẻ 2.
  - `'crosses to the nearest card, past empty, loading and plain columns, and stops at a strip'`: theo bảng của Task 3 → `activeElement` là liên kết của thẻ có điểm giữa gần nhất; rồi nút dải; từ dải ArrowRight → thẻ của cột sau; cột cuối ArrowRight → `false`, focus ở nguyên.
  - **Review Focus 5:** mọi cột thu gọn → ArrowRight dải sang dải; ArrowDown trên dải → `true` (không huỷ), focus ở nguyên.
  - `'leaves keys with a modifier, from elsewhere, default-prevented or composing alone'`: Shift+ArrowDown, Ctrl+ArrowDown → `true`, focus ở nguyên; ArrowDown trên nút thu gọn → `true`; `onKeyDown` của ứng dụng `preventDefault()` → focus ở nguyên; `isComposing: true` → focus ở nguyên.

  `describe('focus')`:
  - `'moves the focus from the collapse button to the strip, and back'`: focus "Collapse Đàm phán", bấm → nút dải có focus; bấm dải → nút thu gọn của Đàm phán có focus; bấm khi focus ở chỗ khác (`document.body`) → focus không đổi.
  - `'keeps the focus where it was when a controlled column is not collapsed'`: `collapsed={false}` với handler không đổi state, focus nút, bấm → nút vẫn có focus; render lại sau đó với `collapsed` → không tự chuyển focus (yêu cầu đã bỏ).
  - `'follows a card that the app moves, and a column the app collapses'`: focus liên kết `n2`; render lại với `n2` ở cột Tiếp cận → liên kết `n2` (phần tử mới) có focus; render lại với Tiếp cận `collapsed` → nút dải của Tiếp cận.
  - `'gives the focus to the card now at its place when the focused card goes'`: focus `n2` (chỉ số 1), xoá `n2` → `n3`; focus `n4` (cuối), xoá → `n3` (kẹp); thẻ ở chỗ đó là thẻ trơn → thẻ có điểm focus gần nhất, xuống trước.
  - `'gives the focus to the collapse button, else to the column, when no card is left'`: cột `collapsible` hết thẻ → nút thu gọn; không `collapsible` → `<section>` có focus và `tabindex="-1"`; focus rời đi → `tabindex` gỡ; cột bị xoá → focus không bị đưa đi đâu (`activeElement` là `<body>`).
  - `'writes no edge or focus attribute in the server HTML'`: `onServer(<Deals />)` không có `data-overflow`, `data-at-`, `tabindex="0"`, `role="group"` ngoài gốc.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban`. Expected: FAIL (module chưa có; phím không làm gì).
- [ ] **Step 3: Viết** `kanban-dom.ts`, `use-scroll-edges.ts`, `use-card-focus.ts`, handler phím, nối vào `Kanban.tsx`, `Column.tsx`, `Strip.tsx` theo Interfaces và Quyết định. `focus()` không `preventScroll` (§3.5: trình duyệt cuộn thẻ, cột vào tầm nhìn; màn hẹp hít lại theo focus).
- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/components/kanban`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client && pnpm check:rsc`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/kanban-dom.ts src/components/kanban/use-card-focus.ts src/components/kanban/use-scroll-edges.ts src/components/kanban/use-scroll-edges.test.tsx src/components/kanban/Kanban.tsx src/components/kanban/parts/Column.tsx src/components/kanban/parts/Strip.tsx src/components/kanban/Kanban.test.tsx
git commit -m "feat(kanban): arrow keys between cards, focus that never drops to the page, and scroll edges

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: Tương phản: mười check của thẻ, dòng 47, nhãn của các dòng mở rộng

**Files:**
- Modify: `scripts/lib/contrast.ts`, `scripts/contrast-exceptions.ts`
- Test: `scripts/lib/contrast.test.ts`, `src/docs/ExceptionTable.test.tsx` (46 → 47)

**Interfaces:**
- Consumes: `measure`, `evaluate`, `CHECKS`, `badgesOnRows`, `textOnRows`, `withOpacity`, `paintStops` (có sẵn).
- Produces: mười `CheckId` mới; dòng 47 trong `KNOWN_EXCEPTIONS`.

- [ ] **Step 1: Viết test** (`contrast.test.ts`):

```ts
describe('the cards of a Kanban (spec phase 9 §4.4)', () => {
  it.each([
    ['kanban-card-text-muted', 4.5, [7.48, 7.02, 7.65, 10.43]],
    ['kanban-card-status-text', 4.5, [7.91, 12.97, 8.09, 13.4]],
    ['kanban-card-badge', 4.5, [4.84, 7.05, 4.94, 7.31]],
    ['kanban-card-hover-text-muted', 4.5, [7.85, 5.67, 7.65, 10.43]],
    ['kanban-card-hover-badge', 4.5, [5.06, 5.31, 4.94, 7.31]],
    ['kanban-card-current-title', 4.5, [4.84, 7.05, 14.94, 14.23]],
    ['kanban-card-current-text-muted', 4.5, [6.22, 5.88, 7.65, 10.43]],
    ['kanban-card-current-badge', 4.5, [4.09, 5.55, 4.94, 7.31]],
    ['kanban-card-current-outline', 3, [3.73, 3.29, 6.07, 7.42]],
    ['kanban-card-rating', 3, [3.57, 3.9, 6.07, 7.42]],
  ] as const)('measures %s', (check, threshold, expected) => {
    expect(CHECKS[check]).toBe(threshold);
    expect([
      measure(values, 'light', 'default')[check],
      measure(values, 'dark', 'default')[check],
      measure(values, 'light', 'contrast-more')[check],
      measure(values, 'dark', 'contrast-more')[check],
    ]).toEqual(expected);
  });
  it('records row 47 in light only and passes everything else', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
    expect(KNOWN_EXCEPTIONS.filter((e) => e.row === 47).map((e) => [e.check, e.theme, e.recorded])).toEqual([
      ['kanban-card-current-badge', 'light', 4.09],
    ]);
    expect(KNOWN_EXCEPTIONS.filter((e) => e.row > 47)).toEqual([]);
  });
});

describe('the Kanban in the shared rows (spec phase 9 §4.4)', () => {
  const d = (row: number) => KNOWN_EXCEPTIONS.find((e) => e.row === row)!.description;
  it('names the Kanban in the rows it shares', () => {
    expect(d(2)).toContain('on a card of a Kanban, the collapse button of a column and the strip of a collapsed column');
    expect(d(6)).toContain('in a Kanban the count and the summary of a column, the words and the icon of an empty column, the count and the icon of a collapsed column, and the `ghost` buttons of the head and the foot of a column at rest');
    expect(d(12)).toContain('the count on the strip of a collapsed Kanban column under the pointer (dark)');
    expect(d(14)).toContain('the 1.5px outline of the current card of a Kanban');
    expect(d(19)).toBe('Dashed edge of a FileUpload zone, and of the box of an empty column of a Kanban, against the surface');
    expect(d(47)).toBe('The text of a Badge on the current card of a Kanban (`--flg-selected-bg` over the solid tint of the card)');
  });
});
```

  `ExceptionTable.test.tsx`: tên test `'lists the forty-seven rows of spec §4.9 (1 to 47) …'`, `toHaveLength(47)`, thêm `'47'` cuối danh sách.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/contrast.test.ts`; unit `src/docs/ExceptionTable.test.tsx`. Expected: FAIL.
- [ ] **Step 3: Viết.** `CHECKS` thêm mười check sau `'timeline-group-pill'`. Trong vòng `for (const surface of surfaces)`, sau `badgesOnRows`: `cardBg = composite(color('glass-tint-solid'), surface)`; `cardHover` = contrast-more ? `[cardBg]` : `[composite(color('list-card-hover-bg'), cardBg)]`; `cardCurrent` = contrast-more ? `[cardBg]` : `paintStops(resolveToken(t, 'selected-bg')).map((s) => composite(s, cardBg))`. Đo: `text-muted` → `textOnRows('text-muted', [cardBg])`; `status-text` → min của `danger`, `warning`, `success` trên `[cardBg]`; `badge` → `badgesOnRows([cardBg])`; `hover-*` trên `cardHover`; `current-title` → contrast-more ? `textOnRows('text', [cardBg])` : `textOnRows('selected-text', cardCurrent)`; `current-text-muted`, `current-badge` trên `cardCurrent`; `current-outline` → `accent-solid` so với mỗi nền của `cardCurrent` (như `current-edge` so với bề mặt); `rating` → min của: mỗi điểm màu của `rating-empty` so với `cardBg`, so với `control-bg` phủ trên `cardBg` (kính trong sao), và mỗi điểm màu của `accent-gradient` so với `cardBg` (sao đã tô). Chú thích mỗi khối nêu §4.4. Số phải ra đúng bảng ở Step 1 (số của spec, đo bằng chính các hàm này); lệch thì dừng, báo controller, không chỉnh số.
  `contrast-exceptions.ts`: `D[47] = { description: 'The text of a Badge on the current card of a Kanban (`--flg-selected-bg` over the solid tint of the card)', criterion: '1.4.3' }`, dòng `{ row: 47, theme: 'light', check: 'kanban-card-current-badge', recorded: 4.09, ...D[47] }` cuối mảng; `D[2]` chèn `'on a card of a Kanban, the collapse button of a column and the strip of a collapsed column, '` ngay sau `'on the edit button of an InlineEdit, '`; `D[6]` chèn `'in a Kanban the count and the summary of a column, the words and the icon of an empty column, the count and the icon of a collapsed column, and the `ghost` buttons of the head and the foot of a column at rest, '` ngay sau `'the title of an upcoming item, '`; `D[12]` chèn `'the count on the strip of a collapsed Kanban column under the pointer (dark), '` ngay trước `'and the count of a Nav '`; `D[14]` chèn `', and the 1.5px outline of the current card of a Kanban'` ngay trước `', against the surface'`; `D[19]` thành chuỗi của test.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; `pnpm check:contrast`. Expected: PASS (mười check `pass` ở cả bốn chế độ, dòng 47 `recorded` ở light; bảng §4.9 có 47 dòng).
- [ ] **Step 5: Commit**

```bash
git add scripts/lib/contrast.ts scripts/lib/contrast.test.ts scripts/contrast-exceptions.ts src/docs/ExceptionTable.test.tsx
git commit -m "feat(contrast): the checks of a Kanban card, row 47, and the Kanban in the shared rows

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Hình KB1, KC1, KM1: `kanban.css`, quy tắc chế độ ưu tiên, story giao diện

**Files:**
- Create: `src/styles/components/kanban.css`, `src/components/kanban/Kanban.stories.tsx`
- Modify: `src/styles/index.css` (sau `timeline.css`, dòng 54), `src/styles/preferences.css`, `scripts/check-dist-css.ts` (sau `'flg-timeline-body'`)
- Test: `src/styles/forced-colors.test.ts` (chạy, không sửa)

**Interfaces:**
- Consumes: DOM của Task 4–6; `afterLayout` (`.storybook/viewport.ts`).
- Produces: story `components-kanban--kanban-board`, `--kanban-column-states`, `--kanban-strip`, `--kanban-phone`, `--kanban-cards`, `--kanban-card-current`, `--kanban-card-kinds`, `--kanban-cards-hrm`, `--kanban-options` (giao diện); `meta`, dữ liệu, `VI`, `STORY_CSS` của file story (Task 8b dùng lại).

- [ ] **Step 1: Viết story** (`title: 'Components/Kanban'`; dữ liệu ở "Đọc mockup"; mọi bảng `locale="vi-VN"`, `labels={VI}` với `VI` = bảng của Task 4 cộng `emptyColumn: 'Chưa có thẻ'`, `locked: 'Đã khoá'`; `STORY_CSS` trong một `<style>` của decorator, chép từ mockup: `.flg-kanban-card .flg-badge > svg { flex: none; width: 11px; height: 11px }`, `.flg-kanban-card .flg-rating { margin-right: 2px }`, `.flg-kanban-card .flg-rating-stars { margin: 0 -3px }`, thanh của khung điện thoại `.story-kanban-bar` và `.story-kanban-title` theo `.mk-ph-bar`, `.mk-app-title`; `meta.parameters.a11y.config.rules = [{ id: 'region', enabled: true }]` (Claude chốt 13)). Play của story giao diện kiểm (không phụ thuộc chế độ):
  1. `KanbanBoard` (KB1 (a)), `tags: ['viewport-1440x720', 'visual-after-play']`, khung `1292 × 440` (Claude chốt 6). Play: thân Tiềm năng `scrollTop = scrollHeight`, `waitFor` `data-at-end`; rồi: mỗi cột mở rộng 300 (±0.5), dải 44; vùng cuộn `columnGap` `'12px'`; đầu cột `padding` `'10px 8px 6px 14px'`; chấm 8 × 8; tên `fontSize` `'15.5px'` `fontWeight` `'600'`; số `fontSize` `'12.5px'`; tổng `fontSize` `'11.5px'` `paddingLeft` `'14px'`; thân `padding` `'4px 10px 8px'`; danh sách `rowGap` `'8px'`; chân `padding` `'2px 8px 8px'`; Tiềm năng và Đàm phán `data-overflow` (Đàm phán `data-at-start`), Tiếp cận và Chốt thắng không; Đàm phán `data-over-limit` và Badge `warning` `'4 / 3'`.
  2. `KanbanColumnStates` (KB1 (b), Claude chốt 15), `tags: ['visual-after-play']`. Play: nút "Thu gọn cột Phỏng vấn" `.focus({ focusVisible: true })`; `setAttribute('data-visual-hover', '')` trên `<section>` của dải Chốt thua; kiểm ô trống cao ≥ 88, icon 18 × 18; ba `li.flg-kanban-skeleton`; Skeleton của số 18 × 12; dải 44 rộng; thân Phỏng vấn `data-overflow`.
  3. `KanbanStrip` (KB1 (c)), `tags: ['visual-after-play']`, `parameters.a11y.config.rules` thêm `{ id: 'landmark-unique', enabled: false }` (Claude chốt 13): hai khung `44 × 300` cách 28px, mỗi khung một bảng có một cột Chốt thua thu gọn. Play: nút của dải thứ hai `.focus({ focusVisible: true })`; kiểm dải 44 × 300, icon 16 × 16, chấm 8 × 8, `.flg-kanban-strip-name` `writingMode` `'vertical-rl'`, nút `aria-expanded` `'false'`, tên `'Chốt thua, 5 thẻ'`.
  4. `KanbanPhone` (KM1 (a)), `tags: ['viewport-360x640']`, `parameters: { stage: 'page' }`: `<header className="story-kanban-bar"><p className="story-kanban-title">Pipeline bán hàng</p></header>` và khung cao 572 chứa bảng của KB1 (a). Play: `section` Đàm phán `.scrollIntoView({ inline: 'center', block: 'nearest' })`, `waitFor` điểm giữa cột cách điểm giữa vùng cuộn < 1px; kiểm cột rộng 306 (±0.5), `columnGap` `'8px'`, `scrollSnapType` chứa `'mandatory'`, `paddingLeft` của vùng cuộn `'27px'`, mép trái Đàm phán cách mép trái gốc 27 (±0.5).
  5. `KanbanCards` (KC1 (a)), khung 300 rộng. Play: thẻ `padding` `'9px 12px 10px'`; tiêu đề `fontSize` `'12.5px'` `lineHeight` `'18px'` `fontWeight` `'600'`; dòng phụ `marginTop` `'1px'` `lineHeight` `'18px'`; hàng meta `minHeight` `'24px'` `marginTop` `'6px'` `columnGap` `'6px'`; `strong` `fontWeight` `'500'`; `svg` của `span` trong meta 12 × 12; Avatar 24 × 24; Badge của dòng phụ `flexShrink` `'0'`; không gì của thẻ có `backdrop-filter` khác `'none'`.
  6. `KanbanCardCurrent` (KC1 (d)): như 5, `n3` `current`. Play: liên kết `n3` `aria-current` `'true'`, `li` `data-current`.
  7. `KanbanCardKinds` (KC1 (e)), khung 612 rộng. Play: ổ khoá 14 × 14, `top` `'8px'`, `right` `'9px'` (computed), `.flg-visually-hidden` `'Đã khoá'`, liên kết `w1` `aria-describedby` trỏ vào nó.
  8. `KanbanCardsHrm` (KC1 (f)), khung 300. Play: Rating `data-size` `'sm'` trong hàng meta; Badge `accent` có `svg`; ba Avatar ở `.flg-kanban-card-end`.
  9. `KanbanOptions` (ngoài mockup), `tags: ['viewport-1440x720']`, `columnWidth={260}`, không chiều cao, `aria-label="Việc nội bộ"`: `todo` "Cần làm" `neutral` `limit={3}` hai thẻ (`t1` "Chuẩn bị báo giá quý 1" / "Phòng Kinh doanh" / lịch 18/11 / TB; `t2` "Gửi hợp đồng mẫu cho An Phát" với `children` `<p style={{ margin: 0 }}>Kèm phụ lục bảo hành và lịch thanh toán.</p>`); `doing` "Đang làm" `accent`, thẻ `d1` "Rà soát hồ sơ ứng viên" / "Tuyển dụng" với `onSelect`; `waiting` "Chờ khách hàng phản hồi về điều khoản thanh toán" `success`, thẻ `x1` "Gia hạn hợp đồng bảo trì hệ thống máy chủ toàn quốc 2027" / "Tổng Công ty Cổ phần Vận tải Đa phương thức Miền Nam" / `badge` Badge `danger` "Rủi ro cao" / `<strong>12.400.000.000 ₫</strong>`, `·`, quá hạn "10/11 · Quá hạn 4 ngày" / LH; `review` "Chờ duyệt" `warning`, `empty="Không có đơn nào chờ duyệt"`; `rejected` "Từ chối" `danger`, thẻ trơn `r1` "Đề xuất mua máy chiếu". Play: mỗi cột 260 rộng; số của Cần làm `'2 / 3'`, không `.flg-badge`, không `data-over-limit`; `data-tone` đủ năm giá trị; tên cột dài `scrollWidth > clientWidth`; tiêu đề `d1` là `BUTTON`; `r1` không `data-interactive`; ô trống có chữ riêng; **Review Focus 2:** thẻ `x1` `scrollWidth ≤ clientWidth + 1`, thân cột của nó `scrollWidth ≤ clientWidth`, dòng mô tả `scrollWidth > clientWidth` (cắt "…"), Badge `scrollWidth ≤ clientWidth`, hàng meta cao > 24 (đã xuống dòng).

- [ ] **Step 2: Chạy, thấy fail.** Run: `storybook-light` `chromium` của `src/components/kanban`. Expected: story giao diện FAIL ở kiểm cỡ đầu tiên (chưa có CSS: cột không rộng 300).

- [ ] **Step 3: CSS.** `SHIPPED_CLASSES` thêm ba mươi lớp A của §7 (từ `'flg-kanban'` tới `'flg-kanban-card-content'`, đúng thứ tự §7); `pnpm build && pnpm check:dist-css` FAIL. Rồi `kanban.css` (`@layer flg.components`), giá trị của §4.3 và CSS `mk-` của mockup, đổi lớp theo bảng:

| Mockup | Lib |
|---|---|
| `.mk-k1-board` | `.flg-kanban-scroller` (gốc `.flg-kanban` theo §4.3 "Gốc") |
| `.mk-k1-col`, `[data-tone]`, `.mk-dot` | `.flg-kanban-column` (`--flg-kanban-tone` theo `data-tone`), `.flg-kanban-dot` |
| `.mk-k1-head`, `.mk-k1-row`, `.mk-k1-title` | `.flg-kanban-column-head`, `-row`, `-title` |
| `.mk-k1-count`, `.mk-k1-over` | `.flg-kanban-count` (`.flg-badge` chữ số đều, `svg` 11 × 11) |
| `.mk-acts` (+ `.flg-button`) | `.flg-kanban-column-actions` (`:where(.flg-kanban-column-actions) .flg-button`) |
| `.mk-k1-sum` | `.flg-kanban-column-summary` |
| `.mk-k1-body`, `.mk-scroll`, `.mk-thumb` | `.flg-kanban-column-body` (mặt nạ theo `data-overflow`/`data-at-*`, `scrollbar-color`) |
| `.mk-cards` | `.flg-kanban-cards` |
| `.mk-k1-foot` (+ `.flg-button`) | `.flg-kanban-column-footer` |
| `.mk-k1-empty` | `.flg-kanban-empty` (`min-height: 88px`, viền `--flg-dropzone-border`) |
| `.mk-skcard`, `.mk-sk2`, `.mk-sk3` | `.flg-kanban-skeleton` (Claude chốt 8) |
| `.mk-k1-strip`, `-sh`, `-sbtn`, `-scount`, `.mk-vert` | `.flg-kanban-strip`, `-strip-heading`, `-strip-button`, `-strip-count`, `-strip-name` |
| `.mk-hover`, `.mk-focus` (dải) | `@media (hover: hover)` `:hover`; `.flg-kanban-strip:has(.flg-kanban-strip-button:focus-visible)` |
| `.mk-snap`, `.mk-ph-col`, `.mk-ph-strip` | `@container flg-kanban (width < 600px)` |
| `.mk-kc`, `.mk-c1`, `.mk-t` | `.flg-kanban-card`, `.flg-kanban-card-title` |
| `.mk-c1-sub`, `.mk-ell` | `.flg-kanban-card-sub`, `-description`, `-badge` |
| `.mk-c1-meta`, `.mk-amt`, `.mk-ico` | `.flg-kanban-card-meta` (+ `flex-wrap: wrap`, Claude chốt 7), `-end`; `:where(.flg-kanban-card-meta) > strong`, `:where(.flg-kanban-card-meta) > span:not([class]):has(> svg)` |
| `.mk-c1-lock` | `.flg-kanban-card-lock` (`pointer-events: none`) |
| `.is-hover`, `.is-focus`, `.is-current` | `[data-interactive]:hover`, `:has(> .flg-kanban-card-head > .flg-kanban-card-title:focus-visible)`, `[data-current]` |

  Những gì bảng không nói:
  - Gốc: `container: flg-kanban / inline-size`; chuỗi kéo giãn của Stepper (`width: 100%; width: -webkit-fill-available; width: -moz-available; width: stretch`); `height: 100%`; `--flg-kanban-column-width: 300px` (style của `columnWidth` ghi đè).
  - Vùng cuộn hẹp: `gap: 8px; scroll-snap-type: x mandatory; padding-inline: 7.5cqi; margin-inline: 0; scroll-padding-inline: 7.5cqi` (Claude chốt 5); cột mở (không dải) `width: 85cqi`; cột và dải `scroll-snap-align: center`.
  - Thẻ: lớp bấm `::after` của tiêu đề liên kết hay nút (`position: absolute; inset: 0; border-radius: var(--flg-radius-md)`); dòng phụ, hàng meta, nội dung `position: relative; pointer-events: none` và control bên trong `pointer-events: auto` (bộ chọn của ListItem); `::before` `z-index: -1`; trỏ chỉ `[data-interactive]`, nền trỏ chỉ khi không `[data-current]` (như List `cards`); vòng focus sau `outline` của `current` (cùng thuộc tính, quy tắc sau thắng); nội dung `children` `margin-top: 8px`.
  - Không `backdrop-filter` ở bất kỳ quy tắc nào của thẻ.

  `preferences.css` (mỗi quy tắc một chú thích nêu §4.4 hay §4.5):
  - contrast-more (bốn quy tắc, cạnh quy tắc của List `cards`): trong `@media (hover: hover)` nền trỏ của thẻ (`.flg-kanban-card[data-interactive]:not([data-current]):hover::before`) và của nút dải dưới con trỏ `background: none`; `.flg-kanban-card[data-current]::before { background: none }`; `.flg-kanban-card[data-current] .flg-kanban-card-title { color: var(--flg-text) }`.
  - forced colors: `.flg-kanban-card` như `.flg-surface` (`background-image: none; background-color: Canvas; border-color: CanvasText; color: CanvasText; box-shadow: none`); `.flg-kanban-card::before`, nút dải dưới con trỏ: `background: none`; `.flg-kanban-card[data-current] { outline: 2px solid Highlight; outline-offset: -2px }`, rồi (sau, cùng độ cụ thể) vòng focus `outline: 2px solid CanvasText; outline-offset: 2px`; `.flg-kanban-dot { forced-color-adjust: none; background: CanvasText; color: CanvasText }` (`color` để kiểm tra của `forced-colors.test.ts` nhận); `.flg-kanban-column-body { mask-image: none; -webkit-mask-image: none; scrollbar-color: auto }`, `.flg-kanban-scroller { scrollbar-color: auto }`; `.flg-kanban-empty { border-color: CanvasText; color: CanvasText }`; `.flg-kanban-card-lock { color: CanvasText }`. Cột và dải theo `.flg-surface`; vòng focus của dải theo quy tắc chung.
  - Không quy tắc giảm chuyển động (của Plan B).

  `index.css`: `@import './components/kanban.css';` ngay sau `timeline.css`.

- [ ] **Step 4: Chạy, thấy qua.** Run: `pnpm build && pnpm check:dist-css`; unit `src/styles`; sáu lần chạy story của `src/components/kanban`; `pnpm lint && pnpm format:check && pnpm build-storybook`. Expected: PASS, cả axe (`region`, `landmark-unique`, `heading-order`, `list`, `listitem`, `aria-hidden-focus`, `scrollable-region-focusable`, `aria-allowed-attr`, `button-name`, `aria-prohibited-attr`).

- [ ] **Step 5: Commit**

```bash
git add src/styles/components/kanban.css src/styles/index.css src/styles/preferences.css scripts/check-dist-css.ts src/components/kanban/Kanban.stories.tsx
git commit -m "feat(kanban): the looks of KB1, KC1 and KM1, the preference modes, and the look stories

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8b: Bốn story hành vi

**Files:**
- Modify: `src/components/kanban/Kanban.stories.tsx` (sau chín story giao diện)

**Interfaces:**
- Consumes: `meta`, dữ liệu, `VI` của Task 8; DOM và hành vi của Task 4–6; CSS của Task 8; `realUserEventFor` (Task 0d).
- Produces: story `components-kanban--kanban-arrow-keys`, `--kanban-narrow-keys`, `--kanban-scroll-edges`, `--kanban-collapse` (`no-visual`).

- [ ] **Step 1: Viết story.**
  Các story (`no-visual`; con trỏ hay bàn phím thật qua `realUserEventFor('<Story>: …')`; nút của story trong `<nav aria-label="Story">`):
  - `KanbanArrowKeys` (lớp 2): bảng cao 360, `columnWidth={220}`, các cột như test "crosses…" của Task 6 với liên kết thật. Bàn phím thật: ArrowDown/ArrowUp trong cột, ở thẻ cuối ArrowDown thì `scrollTop` của thân không đổi; Home/End; ArrowRight bỏ qua trống, đang tải, toàn thẻ trơn, tới thẻ có điểm giữa gần nhất (tính trong play từ `getBoundingClientRect` theo cùng luật); ArrowRight tới nút dải; ArrowDown trên dải: focus ở nguyên; ArrowRight tiếp; Shift+ArrowDown: focus ở nguyên.
  - `KanbanNarrowKeys` (lớp 2, §3.11): khung đổi bề rộng trong play: 599px → cột rộng 509.15 (±0.5), `scrollSnapType` chứa `'mandatory'`; 600px → 300, `'none'`; **Review Focus 4:** bảng thứ hai `columnWidth="20rem"` → 320 ở 600px, 509.15 ở 599px; 360px: focus liên kết của cột 1, ArrowRight thật → focus ở thẻ cột 2 và `waitFor` cột 2 ở giữa vùng cuộn (< 1px); ArrowRight → cột 3; ArrowLeft → cột 2. Engine nào không hít theo focus: dừng, ghi ledger, báo controller (không thêm cách cuộn riêng khi chưa được duyệt).
  - `KanbanScrollEdges` (lớp 2, §3.5, §3.12): bảng cao 320 (`aria-label="Mép cuộn"`) với Tiềm năng (6 thẻ trơn), Đàm phán (6 liên kết), Ít (1 thẻ) và nút "Thêm thẻ" của story; bảng thứ hai không chiều cao. Kiểm: thân Tiềm năng `data-overflow` `data-at-start`, `maskImage` (hay `webkitMaskImage`) khác `'none'`, `role="group"` tên "Tiềm năng", `tabIndex` 0 (`getByRole('group', { name: 'Tiềm năng' })` là nó); thân Đàm phán tràn mà không `tabindex`; cuộn Tiềm năng xuống cuối → `data-at-end`, không `data-at-start`; năm lần "Thêm thẻ" → thân Ít `data-overflow`; vòng focus của thẻ đầu Đàm phán (`focus({ focusVisible: true })`): hộp thẻ nở 4px nằm trong hộp thân (±0.5); bảng có cột đầu thu gọn: hộp dải nở 4px nằm trong hộp vùng cuộn; bảng thứ hai: các cột cao bằng nhau, không thân nào `data-overflow`; bảng 1: `<section>` cao 320.
  - `KanbanCollapse` (lớp 2, §3.7): bảng uncontrolled (`defaultCollapsed={false}`), bảng controlled (state của story, `fn()` bọc `onCollapsedChange`), bảng cố định (`collapsed` với `fn()` không đổi state). Kiểm: bấm thật nút thu gọn → nút dải có focus, `aria-expanded` `'false'`; Enter trên dải → nút thu gọn có focus; controlled: `fn` với `true` rồi `false`; cố định: bấm dải → `fn(false)`, dải còn, focus ở dải.

- [ ] **Step 2: Chạy, thấy qua.** Run: sáu lần chạy story của `src/components/kanban`. Expected: PASS, cả axe. Story nào FAIL là lỗi của Task 4–8 (không phải của story): sửa tối thiểu trong cùng task, ghi ledger lý do và ghi vào mô tả PR; trừ ca "engine không hít theo focus" của `KanbanNarrowKeys` (dừng, báo controller).
- [ ] **Step 3: Commit**

```bash
git add src/components/kanban/Kanban.stories.tsx  # cùng file đã sửa ở Step 2, nếu có
git commit -m "test(kanban): arrow keys, narrow widths, scroll edges and collapsing in a real browser

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: `Kanban.mdx`, ghi chú Accessibility, size-limit

**Files:**
- Create: `src/components/kanban/Kanban.mdx`
- Modify: `src/docs/Accessibility.mdx` (mục mới `## A Kanban board` trước `## Keys`, dòng 254), `.size-limit.json`

**Interfaces:**
- Consumes: Task 0–8.
- Produces: không gì mới.

- [ ] **Step 1: `Kanban.mdx`** (khuôn `Timeline.mdx`; `<Meta of={Stories} />`; gói tay ở 100 cột): mở đầu và `import { Kanban, KanbanCard, KanbanColumn } from 'h2d-glass-ui'` với một ví dụ ngắn (`deals.map((deal) => <KanbanCard key={deal.id} value={deal.id} … />)`), `Canvas` `KanbanBoard`; "Props" (ba bảng: mọi prop của A ở §6.3, không prop của B; bảng `labels` với tám khoá và mặc định); "Your data, read from the children" (viết `KanbanCard` thẳng hay gọi một hàm trả nó; component riêng bọc thẻ không được đọc, cảnh báo); "The head of a column" (`tone` là dấu, tên nói giai đoạn; `count` cho cột phân trang; `summary`; `limit` cảnh báo mà không chặn; `actions`); "The foot, an empty column, loading" (`footer` "Show more"; `empty`; `loading` ba thẻ Skeleton và "Loading"; `Canvas` `KanbanColumnStates`); "Collapsing a column" (`collapsible`, `defaultCollapsed`, `collapsed` + `onCollapsedChange`; dải là một nút; `Canvas` `KanbanStrip`); "The card" (`title`, `textValue`, `description`, `badge`, `meta`, `end`, `children`; `strong` và `span` có icon trong `meta` có sẵn kiểu, màu quá hạn là của ứng dụng: `style={{ color: 'var(--flg-danger)', fontWeight: 500 }}`; `Canvas` `KanbanCards`, `KanbanCardKinds`, `KanbanCardsHrm`); "Opening a card" (`href` + `renderLink` của thẻ và của bảng, ví dụ `next/link`; `onSelect`; `current` cho thẻ đang mở ở Drawer, `aria-current="true"`; thẻ trơn không nhận focus trên bảng chỉ đọc; `Canvas` `KanbanCardCurrent`); "On the server" (bảng chỉ đọc viết thẳng trong Server Component; prop hàm chỉ ở client; `renderLink` của bảng trong một client component bọc bảng); "Height" (cha có chiều cao thì cột cuộn, mép mờ; không thì cột cao theo thẻ); "Narrow widths" (dưới 600px của chính bảng, cột 85%, hít; `columnWidth` chỉ từ 600px; `Canvas` `KanbanPhone`); "Keyboard" (Tab tới mỗi thẻ mở được; ↑/↓, Home/End, ←/→ và dải thu gọn); "Performance" (giữ phần tử `KanbanCard` của thẻ không đổi; `renderLink` của bảng là một hàm ổn định (ở cấp module, hay `useCallback`): mọi thẻ nhận nó, nên một hàm viết thẳng trong JSX làm mọi thẻ render lại mỗi lần ứng dụng render; mỗi cột một lớp kính, thẻ không có); "Accessibility" (vùng, heading, danh sách; số đọc bằng chữ; dải "Chốt thua, 5 cards"; ổ khoá; vùng cuộn không có gì nhận focus tự nhận focus; dòng 47); "Do and don't".

- [ ] **Step 2: `Accessibility.mdx`**, mục `## A Kanban board`, năm gạch đầu dòng: "**Each column is a region with a heading and a list.** …"; "**The count is said in words.** The digits and the warning Badge are hidden; a screen reader hears "4 cards, over the limit of 3", or "Loading"."; "**A collapsed column is one button.** Its name says the column and its count ("Done, 5 cards"), and it is collapsed (`aria-expanded="false"`); pressing it, or the collapse button, moves the focus to the other."; "**One Tab stop for each card that opens something.** The link or the button of the title is stretched over the card; the arrow keys move between cards and onto collapsed columns; a plain card of a read-only board is not a stop, and a column that overflows with nothing to focus takes the focus itself so that it scrolls."; "**A locked card and the current one say so.** The padlock has the hidden word "Locked", which also describes the card's link; the current card has `aria-current="true"`. The text of a Badge on the current card is row 47 of the contrast table above."

- [ ] **Step 3: size-limit.** Run: `pnpm build && pnpm exec size-limit --json`. Đặt `limit` = `Math.ceil(size × 1.1)` B cho "JS (all exports)", "CSS (styles.css)", "CSS (core.css)" (§8: mỗi plan ghi lại ba mục này); "JS (DataGrid)", "CSS (data-grid.css)", "JS (Button)" giữ nguyên (không dùng `pnpm size:record`, nó ghi lại cả sáu). Dự kiến: JS khoảng 147–149 kB (dưới 157672 cũ), `core.css` khoảng 24,0–24,5 kB (có thể vượt 24229 cũ), `styles.css` khoảng 28,2–28,6 kB (sát 28814 cũ). Ghi số trước (`size-before.json`) và sau của sáu mục vào ledger. `sha256sum dist/data-grid.css` bằng `css-before.sha256` (Plan A không chạm CSS của grid).

- [ ] **Step 4: Chạy, thấy qua.** Run: `pnpm format:check && pnpm build-storybook && pnpm check:docs-tables && pnpm size && pnpm check:package`; unit `src/docs src/index.test.ts`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/Kanban.mdx src/docs/Accessibility.mdx .size-limit.json
git commit -m "docs(kanban): the Kanban page, its accessibility notes, and the size limits of plan A

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/components/kanban src/components/timeline src/internal src/styles src/docs src/index.test.ts`; `unit-react18` với cùng các thư mục trừ `src/index.test.ts src/docs src/styles`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm check:docs-tables && pnpm size`
5. Sáu lần chạy story của `src/components/kanban`, `src/components/timeline/Timeline.stories.tsx`, `src/docs/RecordPageExample.stories.tsx`.
6. Fixtures: Task 0c Step 2 (kiểm cổng, bản sao, xoá).
7. `git diff --numstat "$(git merge-base HEAD main)" --` mọi file test có sẵn: cột xoá 0, trừ các file Global Constraints liệt kê.
8. `git diff "$(git merge-base HEAD main)" -- src/components/menu src/components/data-grid src/components/list src/internal/use-pointer-drag.ts src/internal/auto-scroll.ts src/internal/collect-children.ts` rỗng.

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver: tên vùng và danh sách của cột, "4 cards, over the limit of 3", "Loading", "Chốt thua, 5 cards, collapsed", thẻ có liên kết, ổ khoá) ghi "chưa kiểm tra" trong mô tả PR, trừ khi chủ dự án làm. Mô tả PR nêu: Task 0 (bốn nhóm; test nào của 0b đỏ và sửa gì; danh sách các `if (!real) return` khác theo file; mẫu regex dòng 568 của fixture); R34 (thứ trong tuần tràn ở TL2 hẹp) để chủ dự án chọn; Claude chốt 1, 4, 5, 6, 7, 8, 13 của plan; chỗ nối cho Plan B; lệch mockup ở "Đọc mockup"; số tăng của sáu mục size-limit; bảng §4.9 thành 1–47. Rồi hỏi chủ dự án có push không.

Khi chủ dự án nói push (không phải bước của plan), chạy:

```bash
gh workflow run visual-update.yml --ref feat/phase-9-plan-a -f stories="components-kanban--kanban-board|components-kanban--kanban-column-states|components-kanban--kanban-strip|components-kanban--kanban-phone|components-kanban--kanban-cards|components-kanban--kanban-card-current|components-kanban--kanban-card-kinds|components-kanban--kanban-cards-hrm|components-kanban--kanban-options"
```

Lần chạy đó phải ghi đúng 72 ảnh mới (chín story × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors`). Mỗi ảnh `normal` được so với mockup trước khi mở PR: `KanbanBoard` với KB1 (a), `KanbanColumnStates` với KB1 (b), `KanbanStrip` với KB1 (c), `KanbanPhone` với KM1 (a), `KanbanCards`, `KanbanCardCurrent`, `KanbanCardKinds`, `KanbanCardsHrm` với KC1 (a), (d), (e), (f); `KanbanOptions` theo §4.3 ngoài mockup. Lệch đã biết ở "Đọc mockup". Job visual của CI trên PR phải xanh cho mọi ảnh có sẵn (Plan A không đổi CSS có sẵn; `preferences.css` chỉ thêm quy tắc Kanban): một ảnh cũ đổi nghĩa là CSS mới đổi pixel ngoài phần của mình: dừng, tìm nguyên nhân.
