# h2d-glass-ui giai đoạn 9, Plan B: dời thẻ (KD1, phần dời của KC1 và KM1): kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Cho bảng Kanban dời thẻ: `onCardMove`, `canMove`, `order`; phím `mod+Shift+mũi tên`; menu dời (Shift+F10, phím ContextMenu, tay cầm) với dấu ✓ nội bộ của `MenuRadioItem`; kéo cả thẻ bằng chuột và bút, kéo tay cầm bằng ngón tay, thẻ nổi, khe, cột không nhận, dải thu gọn và cột tự sắp làm đích, tự cuộn hai trục; focus theo thẻ và dải "vừa dời"; câu đọc và mô tả ẩn cách dời; `BanIcon`; hình KD1, KC1 (b) (c) (g), KM1 (c); quy tắc chế độ ưu tiên; check tương phản và dòng 48–49; chín story giao diện, chín story hành vi; docs; size-limit; cùng các món Plan A để lại.

**Architecture:** `readBoard` biết thêm thẻ nào là điểm dừng và thẻ nào dời được (`stop`, `movable`). Lần dời bằng phím và menu là hàm thuần của `kanban-move.ts` (kết quả là một `KanbanCardMove`, hay một lý do từ chối); lần kéo là `use-kanban-drag.ts`: một `usePointerDrag` cho cả bảng, đo một lần lúc vượt ngưỡng, đích tính bằng hàm thuần của `kanban-drop.ts`, vẽ bằng cách ghi thẳng DOM (biến CSS, thuộc tính, bản sao của thẻ trong một popover ngoài vùng cuộn), React chỉ render lúc bắt đầu và lúc kết thúc. Mọi đường dời gọi `onCardMove` một lần, đọc câu qua `useAnnounce`, và để `use-card-focus.ts` theo thẻ ở commit đầu có dấu bố cục khác.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6 browser mode, Playwright 1.63), Lightning CSS, size-limit 14.1, Node 24. Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-11-h2d-glass-ui-phase-9-design.md` (đã duyệt 2026-12-11, trên `main`; cùng `.superpowers/spec/decisions.md`: KD1, các điểm "Kéo 1–9", "Spec và builder check"). Các phần của Plan B:
- Task 0: mô tả PR #67 ("Known limits and follow-ups"); `D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9a/sdd/progress.md` dòng 14–116 và `final-fix-findings.md` dòng 66–68 (CAN-WAIT).
- Task 1: §4.6 `BanIcon`; §5 `RadioMarkContext`, `withoutHover`; §9 mục 2.
- Task 2: §1 "Tên prop", "Hình dạng `onCardMove`"; §3.3 (`canMove`, bảng không dời được); §5 cảnh báo dev của B; §6.3 kiểu, props, bảng `KanbanLabels` (khoá của B); §7 test kiểu.
- Task 3: §3.3 bảng "Lần dời", `canMove`, bảng tự sắp; §3.5 phím dời; §3.6 nội dung menu; §3.8 câu đọc; §5 `kanban-move.ts`; §7 lớp 1 `kanban-move.ts`.
- Task 4: §1 "Thẻ: điểm focus khi không có `href` hay `onSelect`"; §3.4 "Lần nhấn" (`mousedown`, `draggable={false}`); §3.8 mô tả ẩn, vùng live, bảng đọc (thẻ, tay cầm); §3.9; §6.3 `Kanban` (thuộc tính gốc), cấu trúc HTML của thẻ.
- Task 5: §3.5 (phím dời, lặp phím, thẻ khoá, bảng tự sắp); §3.7 (theo một lần dời, dải "vừa dời", chung với bước "focus bị mất"); §3.8 câu đọc; §3.12 cờ `data-moved`; mục VT1 của brief.
- Task 6: §3.5 (Shift+F10, ContextMenu, `contextmenu`); §3.6 trọn; §3.8 dòng "Menu"; §3.12 cờ "menu của nó đang mở".
- Task 7: §4.4 (chín check của B, dòng 48–49, dòng 2 và 14 mở rộng, "Không đo"); §8 Accessibility (bảng tự dựng).
- Task 8: §4.3 tay cầm, cảm ứng, dải "vừa dời", menu dời (KC1 (b) (c) (g), KD1 (e) (f), KM1 (c)); §3.10 quy tắc giảm chuyển động thứ hai; §4.4 `prefers-contrast: more` (dải "vừa dời"); §4.5 (tay cầm, menu, dải); §7 lớp 5 (năm story B1).
- Task 9: §7 lớp 2 (phần phím, menu, ứng dụng từ chối, trả lời sau `await`).
- Task 10: §3.4 "Đích", "Chống giật", "Thả không dời gì"; §5 `kanban-drop.ts`; §7 lớp 1 `kanban-drop.ts`.
- Task 11: §1 "Kéo", "Chuột trên thân thẻ", "Thả không dời gì"; §3.4 trọn (trừ tự cuộn và bay về chỗ); §3.12 quy tắc mỗi lần di; mục popover của brief.
- Task 12: §3.4 "Tự cuộn", trạng thái `landing`; §3.10 thời lượng 0 ms; §3.11 (tắt hít khi kéo, phần JS: không có).
- Task 13: §4.3 KD1 (a)–(d), con trỏ trang, `:not([data-dragging])`; §3.10 quy tắc không nghiêng; §3.11; §4.4 contrast-more (nền cột đích); §4.5 (thẻ nổi, đích, khe, không nhận); §7 lớp 5 (bốn story kéo), `check:dist-css`.
- Task 14: §7 lớp 2 (phần kéo, cảm ứng, tự cuộn, màn hẹp, giảm chuyển động), lớp 3.
- Task 15: §8 (`Kanban.mdx` "Moving cards", Accessibility, Theming, `size-limit`); mục DOC1 của brief.

**Chia task** (khuôn (0)–(12) của brief, sửa theo code):
- **B1 là phần đầu của plan (Task 0–9), B2 là phần sau (Task 10–15).** Thứ tự chạy được dù có tách hay không: cấu trúc, phím, menu, focus và dải "vừa dời" không cần bộ kéo; bộ kéo dùng mọi thứ của B1. Vì thế CSS, story giao diện và story hành vi tách đôi (Task 8, 9 của B1; Task 13, 14 của B2), và phần tử chỉ phục vụ lần kéo (khe, khe của dải, lớp không nhận, popover) sang Task 11.
- **CSS đi chung story giao diện** (như Task 8 của Plan A): play của story ghim số đo của §4.3, nên story viết trước và đỏ khi chưa có CSS. `check:dist-css` đi với task CSS của lớp đó (Task 8: `flg-kanban-handle`, `flg-kanban-menu`; Task 13: năm lớp còn lại và quy tắc con trỏ), không đợi Task 15.
- **Tương phản là Task 7 riêng** (chỉ `scripts/` và một test của docs; số ghim; không phụ thuộc CSS vì đo trên mô hình token).
- **Test kiểu và export gốc của ba kiểu mới đi với Task 2** (chúng là test của chính các kiểu đó). `src/index.test.ts` **không đổi**: danh sách tên chạy được của nó đã ghim "không export mới" và "không có `RadioMarkContext`"; Task 1 và kiểm tra cuối chạy lại nó.
- **Task 11, 12 tách bộ kéo:** Task 11 là phiên kéo (bắt đầu, đo, đích, vẽ, mọi đường kết thúc, popover), Task 12 là tự cuộn hai trục và chuyến bay về chỗ. Reviewer nhận hay trả riêng được.
- `kanban-move.ts` (Task 3) chưa có ai nhập tới Task 5, `kanban-drop.ts` (Task 10) tới Task 11: hai task đó không chạy `check:use-client` (như R4b của Plan A).

**Claude chốt khi viết plan** (ngoài spec hay chi tiết hoá spec; chủ dự án duyệt khi xem plan):
1. **Cờ của bảng và thẻ:** `Board` thêm `movable` (`typeof onCardMove === 'function'`) và `sorted` (`movable && order === 'sorted'`); `BoardCard` thêm `stop` (`board.movable || pressable`) và `movable` (`board.movable`, không `locked`, thẻ không trùng khoá, cột không trùng khoá). `isStop(card)` đọc `card.stop`, nên chữ ký của A và test của A không đổi.
2. **Hàm dời nhận vị trí, không nhận khoá** (`at: { column, card }` là chỉ số): khoá có thể trùng (W2, W3), còn `pointOf` của A đã cho vị trí. §5 viết `moveWithin(board, card, …)`.
3. **`canMove` ném lỗi** (spec không nói): bảng bắt lỗi, cột đó **không nhận** với lý do chung (`labels.cannotDrop`), một cảnh báo W21. Lý do: một quy tắc của ứng dụng không chạy được thì không để thẻ lọt qua, và một hàm của ứng dụng không được làm hỏng lần kéo trong handler con trỏ.
4. **Cột trùng khoá** (W2): không bao giờ được hỏi; khi kéo là cột không nhận (nhãn `cannotDrop`); trong menu là mục tắt với chữ `refused`; phím ←/→ đi qua nó lặng lẽ. **Thẻ trùng khoá** (W3): không tay cầm, không kéo; phím dời và Shift+F10 không làm gì và không đọc gì (W3 đã nói).
5. **Lời cảnh báo dev của B** (không chứa giá trị):
   - W18 `'<Kanban> canMove or order is set without onCardMove; it has no effect, and the board stays read-only.'` (khi `canMove !== undefined || order !== undefined` mà `onCardMove` không phải hàm; §5 viết "`canMove` hay `order`").
   - W19 `'<Kanban> canMove returned something that is neither a boolean nor a string; the column takes the card.'`
   - W20 `"<Kanban> order is 'manual' or 'sorted'; 'manual' is used."`
   - W21 `'<Kanban> canMove threw; the column is taken as one that refuses the card.'`
6. **Lần nhấn bắt ở gốc** (§3.4 viết mỗi `<li>` có `onPointerDown`): gốc có một `onPointerDown`, một `onMouseDown`, một `onClick` (tay cầm) và một `onContextMenu`, lọc bằng `cardOf`/`handleOf` của chính bảng. Cùng hành vi, và props của `CardView` chỉ thêm dữ liệu và ba cờ của §3.12, không thêm handler.
7. **Tay cầm mở menu theo khoá:** như `useTriggerPress` nhưng nhớ **khoá** của thẻ có menu đang mở lúc nhấn: click trên tay cầm của chính thẻ đó thì đóng, không thì mở cho thẻ của tay cầm; click từ bàn phím hay code (`detail` 0) theo trạng thái lúc click.
8. **Một render lúc bắt đầu kéo** (state `dragging` của hook): gốc mang `data-dragging`, menu đóng, phím bị bỏ qua. Mọi thứ khác của lúc kéo ghi thẳng DOM; một render lúc kết thúc.
9. **Chữ của nhãn không nhận** là thuộc tính `data-reason` trên `span.flg-kanban-refusal-label`, vẽ bằng `::after { content: attr(data-reason) }`: không render, không thêm nút con nào trong vùng cuộn (nên `MutationObserver` của `use-scroll-edges.ts` không thấy gì; mục popover).
10. **Popover thẻ nổi:** React vẽ `div.flg-kanban-drag` rỗng (`popover="manual"`, `aria-hidden="true"`) làm **con trực tiếp của gốc**, sau vùng cuộn; `inert` gán qua thuộc tính DOM lúc mount (React 18.3 cảnh báo `inert={true}`; tiền lệ `use-sheet.ts`). Bản sao là `cloneNode(true)` của `<li>` nguồn, gỡ mọi `id`, `tabindex`, `aria-labelledby`, `aria-describedby`, `aria-controls`, `aria-expanded` trong cả cây con và `--flg-kanban-shift` của chính nó, thêm `data-floating`, bề rộng bằng `offsetWidth` của nguồn. Gỡ `tabindex` dù popover đã `inert`: một bản sao của `<li tabindex="0">` không được là điểm dừng ở bất kỳ đâu, kể cả trình duyệt không áp `inert` cho top layer như mong đợi.
11. **Toạ độ:** đo một lần bằng toạ độ client; `scroll` ở `document` (pha capture, thụ động) đọc lại `scrollLeft` của vùng cuộn, `scrollTop` của thân mỗi cột mở và hộp của gốc (trang hay khung tổ tiên cuộn thì gốc dịch). Chỉ khi có `scroll`, không bao giờ khi con trỏ di.
12. **`slotAt` dùng điểm giữa theo chiều dọc của thẻ nổi** (y con trỏ − chỗ nắm + nửa chiều cao); **`columnAt` dùng x và y của con trỏ** (y chỉ để kiểm hộp nhìn thấy của hàng cột). §5 viết `columnAt(layout, x, current)`.
13. **Bay về chỗ** bằng Web Animations API trên bản sao, thời lượng đọc từ `--flg-duration-normal` của gốc (`ms` hay `s`), easing `--flg-ease`; đích là `<li>` thật của khoá thẻ sau commit kết thúc. Không có `<li>` nào để tới (cột đích thu gọn, thẻ không còn): không bay.
14. **Dải "vừa dời":** state `{ key }` ở `Kanban`, một `setTimeout(…, MOVED_MS)` với `MOVED_MS = 1000` (đúng độ trễ `holdTimeouts(1000)` giữ); dải vẽ ở `::before` với `transition: none` khi có `data-moved`, mờ dần bằng chuyển tiếp `background` sẵn có của `::before` khi cờ được gỡ.
15. **VT1:** cờ `inCommit` ghi bằng `useWriteOnCommit` (một `useInsertionEffect`), gỡ ở cuối layout effect mỗi commit của `use-card-focus.ts`; observer và microtask của `onFocusOut` không buông phần tử đang giữ khi cờ còn bật. Chi tiết ở "Món mang theo" và Task 5.
16. **`contextmenu` sau phím menu:** `keydown` của Shift+F10 hay ContextMenu trên điểm focus của một thẻ đặt cờ; `contextmenu` kế tiếp tới điểm focus đó bị huỷ và xoá cờ; `keydown` khác hay `pointerdown` xoá cờ. Chuột phải không có cờ, nên menu của trình duyệt còn.
17. **Hai story kéo khớp chữ của KD1:** `KanbanDragRefused` dùng `canMove` trả `false` cho Tiềm năng (đúng chú thích KD1 (b) "canMove = false", nhãn là `cannotDrop` "Không nhận thẻ này"), không trả chuỗi lý do như §7 viết; đường "chuỗi lý do" được ghim ở unit test và ở `KanbanMouseDrag`.
18. **`KanbanPhoneMenu` dùng `withoutHover('flg-kanban')`** như một điện thoại (tay cầm 28px của KC1 (g)); §7 không nói.
19. **Bảng của story kéo `columnWidth={272}`** (cột `.mk-c` của KD1), không 300.
20. **`check:rsc` không thêm ca "bảng có `onCardMove` bị RSC từ chối"** (§3.1): `scripts/rsc-probe.mjs` render cây mà không qua Flight, và Flight cần `react-server-dom-*` (dependency mới, bị cấm). B chạy lại `check:rsc` để ca chỉ đọc của A còn qua với các file mới; việc từ chối prop hàm là của React, docs nói bảng dời được nằm trong client component.
21. **Theo một câu trả lời muộn** (sửa §3.7; Claude chốt khi duyệt plan, thay mục "để ngỏ" của người viết plan): yêu cầu theo **còn giữ** qua các commit đổi dấu bố cục khi thẻ vẫn đúng chỗ `from` (ứng dụng chưa trả lời); bỏ khi thẻ ở chỗ khác cả `from` lẫn `to`, hay không còn. Và **chỉ theo khi focus còn ở thẻ** (trong `<li>` của nó, hay ở dải của cột đích mà bước "focus bị mất" vừa đưa tới) **hay không ở đâu** (`<body>`): người dùng đã sang chỗ khác (ô tìm kiếm, thẻ khác) thì giữ focus của họ, không có dải "vừa dời". Lý do: lần dời trong cùng cột trả lời sau một render đổi dấu bố cục thì React dời `<li>` có focus bằng `insertBefore` (focus về `<body>`), mà bước "focus bị mất" của A chỉ làm khi phần tử đã rời DOM; còn câu trả lời tới sau 2 giây lưu không được kéo focus khỏi chỗ người dùng đang gõ. Giá: một thẻ ứng dụng từ chối mà sau đó được dời tới đúng `to` vì lý do khác (cập nhật từ người khác) vẫn được theo, nếu focus còn ở nó.
22. **Menu đóng trả focus qua `restoreFocusTo` đọc sau commit** (đúng §3.6, sửa Step 3 của Task 6 khi duyệt plan): điểm focus của thẻ theo khoá ở chỗ nó đang đứng (chỗ mới nếu ứng dụng đã dời trong cùng commit, chỗ cũ nếu chưa hay không dời), hay nút dải của cột của nó khi cột đó thu gọn; không bao giờ là tay cầm, không bao giờ để focus ở `<body>` khi ứng dụng không trả lời.

**Món mang theo** (mục 1–7 của brief):
- **VT1** (Task 5). Trong `react-dom-client.development.js` 19.3 (dòng 24296–24360), khi commit chạy trong view transition, `update` gọi `mutationCallback()` rồi, nếu font chuyển sang `'loading'` sau lần đo bố cục hay có ảnh chưa tải trong khung nhìn, chờ `Promise.race([…, setTimeout(500)])` rồi mới `layoutCallback`. Microtask của `MutationObserver` (97cf2a7) và của `onFocusOut` chạy trong khoảng chờ đó, buông phần tử đang giữ, nên bước "focus bị mất" không còn gì để làm. **Sửa:** cờ `inCommit` (Claude chốt 15). Insertion effect của `Kanban` chạy trong pha mutation, sau thay đổi DOM của cây con, đồng bộ, trước mọi microtask (cả React 18). **Giá:** trong tối đa 500 ms của một commit view transition, một control mà ứng dụng tự gỡ khỏi thẻ cũng bị coi là của bảng (focus về thẻ gần nhất thay vì ở lại trang); trong `<Activity mode="hidden">` cờ bật tới lần hiện lại (không có gì để focus). **Export của React:** B chỉ dùng `useInsertionEffect` (công khai từ React 18, qua `useWriteOnCommit`); React 19.3 không có hook công khai nào cho "commit đã đổi DOM, layout chưa chạy" ngoài nó. Test dùng `ViewTransition`, `startTransition` (công khai trong 19.3: `exports.ViewTransition`, `@types/react` 19.3 `export const ViewTransition`). **Cách test tái hiện thứ tự:** unit test (React 19) giả `document.startViewTransition` (gọi `update` trong một task, `ready`/`finished` xong sau đó), `document.fonts` (`status` là `'loaded'` ở lần đọc đầu, `'loading'` sau đó; `ready` không bao giờ xong) và `documentElement.getAnimations`, nên React đi đúng nhánh chờ 500 ms; test assert trạng thái giữa chừng (DOM đã đổi, focus ở `<body>`), rồi sau 500 ms focus ở đúng thẻ. Phải đỏ ở 6c172c2 trước khi sửa. Story `KanbanKeyMoves` thêm một bước ở engine thật (Chromium; nơi có `document.startViewTransition`).
- **DOC1** (Task 15): gạch đầu dòng ở `Kanban.mdx` dòng 299–302 viết lại đúng thứ tự (a)–(g) của Claude chốt 9 Plan A, thêm: dải mà ứng dụng gỡ bằng cách mở cột trao focus cho nút thu gọn; cột không còn thì không làm gì; quy tắc focus sau một lần dời của B.
- **Dấu "·" treo ở cuối dòng: để ngỏ, không có cách sửa trong ràng buộc.** CSS không chọn được phần tử flex ở mép một dòng đã xuống; mẹo "treo rồi cắt" cần bề rộng của "·" là một độ dài cố định, mà với chồng font hệ thống của theme thì đổi vị trí mọi "·" và ngày của hàng không xuống dòng một phần pixel (mọi ảnh KC đổi, trái "hàng không xuống dòng giữ pixel của KC1"); đo từng thẻ bằng JS trái §3.12 "không quan sát từng thẻ"; còn `<span>·</span>` là markup của ứng dụng, lib không biết phần tử nào là dấu ngăn. B không đổi ảnh chuẩn nào. Ghi vào mô tả PR để chủ dự án chọn: (a) giữ như vậy (trạng thái ngoài mockup; Claude đề xuất), (b) một chỗ dấu ngăn của lib (API mới, ngoài spec), (c) đổi hình hàng meta (đổi mọi ảnh KC).
- **Popover thẻ nổi** (Task 11): Claude chốt 9, 10; test ghim cả bốn ý (con trực tiếp của gốc; không bản ghi nào cho bộ quan sát có cùng tuỳ chọn với `use-scroll-edges.ts` trong cả lần kéo; bản sao không có `tabindex`, `id`; drag chỉ ghi thuộc tính ngoài `TABBABLE_KIND_ATTRIBUTES`).
- **CAN-WAIT của Plan A:**
  - Đã xong ở A (kiểm trong code): P4.5 (`pressed` đã khai báo, không còn "Task 6"), P4.8 (`Kanban.mdx:161`), P6.1, P6.2 (test có ở `Kanban.test.tsx`), P6.3 (`use-scroll-edges.ts`: `event.target === box` và thoát sớm), P6.4 (778c176), P6.6 (chú thích nguồn không còn mã ruling; tên test "(R13)" dòng 1173 là dòng test có sẵn, giữ), P8.3 (M2 của đợt sửa).
  - Task 0: P4.2 (các cảnh báo của A qua `<Kanban>`), P4.3 (ba test với giá trị của brief A), P6.5 (`write()` chỉ nhận thuộc tính nó ghi), Minor 0a (chú thích 105 cột `CustomerRecord.tsx:220`), Minor 2 (khoá React của hai thẻ trùng giá trị trong một cột).
  - Gộp vào task sửa file đó: Minor 1 (`%o` trong tên `it.each`, Task 1), P4.4 và P4.7 (Task 2), Minor 3 (vòng `for/if` một dòng `kanban-nav.ts:36,38`, Task 2), P4.6 (`parts/Column.tsx:104`, Task 11; `use-card-focus.ts:98,99,102`, Task 5), Minor 5 (Task 4: assert chữ ẩn của thẻ khoá trơn, bỏ ép kiểu `card.href as string`), P7.1 (`scripts/lib/contrast.ts:535-536`, Task 7), P8.2 (cỡ của KC1 (f) trong `KanbanCardsHrm`, Task 8).
  - Để ngỏ: Minor 11 (cột hay thẻ trùng giá trị chung trạng thái thu gọn): W2 đã cảnh báo; B không dời thẻ của cột trùng và không nhận thẻ vào nó (Claude chốt 4), nên trạng thái chung không làm sai lần dời nào; khoá theo vị trí sẽ làm trạng thái uncontrolled không theo cột khi ứng dụng đổi thứ tự cột. Minor 0a còn lại (`menus` dựng hai lần; story chưa ghi bước nào chạm kẹp): mã ví dụ và chú thích story, không đổi hành vi. Minor 0b (`toContain` theo ICU của `ar-EG`; `u` chung tháng): test Timeline, ngoài phạm vi, rủi ro ICU. Minor 0c (`hasText: 'Email'` khớp chuỗi con; `goto` không kiểm status): fixture, B không chạy fixture. Minor 0d (`CI=false` là chuỗi truthy: quy ước, giữ; tên phần lặp tên story): thẩm mỹ của harness. Minor 2 còn lại (`toHaveLength(4)` yếu: test mới của Task 0 thay vai; không kiểm `value` có mặt: kiểu đã bắt buộc, kiểm lúc chạy là một cảnh báo mới ngoài spec). Minor 8b (`toBe` trên phần tử ở story dòng 1230, kiểm vòng chỉ `outline-style` dòng 1190, chú thích nhánh engine): dòng assert có sẵn của story A, không được sửa.
  - Thấy khi viết plan, Claude chốt khi duyệt: một lần dời **trong cùng cột** mà ứng dụng trả lời sau `await`, khi một render khác của ứng dụng **đổi dấu bố cục** tới trước, mất focus (React dời `<li>` có focus bằng `insertBefore`). Sửa ở Task 5 theo Claude chốt 21; spec §3.7 sửa cùng commit; mô tả PR nêu.
- **Flake WebKit `KanbanCollapse`:** nếu một lần chạy story của B thấy, tìm nguyên nhân gốc theo §10 (như PinnedColumns của giai đoạn 6), ghi vào ledger; không chạy lại tới khi qua.
- **R34** (thứ trong tuần của TL2) là quyết định của chủ dự án, B không đụng.

**Đọc mockup** (đã kiểm: `.superpowers/mockups/pages/phase-9-drag.src.html` `kd1`, `phase-9-cards.src.html` `kc1` (b) (c) (g), `phase-9-board.src.html` `km1` (c); ảnh `.superpowers/mockups/shots/{kd1,kc1,km1}.png`). Dữ liệu là của Plan A trong `Kanban.stories.tsx` (`PROSPECT`, `CONTACT`, `NEGOTIATION`, `WON`, `LOST`, `dealCard`, `vi`).
- **`VI` thêm khoá của B:** `moveCard: (c) => \`Dời ${c}\``; `keyHelp: (m, s) => s ? \`Nhấn ${m}+Shift với phím mũi tên trái hay phải để dời thẻ sang cột khác, hoặc Shift+F10 để mở menu dời.\` : \`Nhấn ${m}+Shift với phím mũi tên để dời thẻ, hoặc Shift+F10 để mở menu dời.\``; `moveTo: 'Chuyển sang'`; `refused: 'không nhận'`; `moveUp: 'Lên'`; `moveDown: 'Xuống'`; `moveToTop: 'Lên đầu'`; `moveToBottom: 'Xuống cuối'`; `cannotDrop: 'Không nhận thẻ này'`; `cardMoved: (c, col, p, n) => \`${c} đã sang ${col}, vị trí ${p} trên ${n}\``; `cardMovedToColumn: (c, col) => \`${c} đã sang ${col}\``; `cardMovedCollapsed: (c, col) => \`${c} đã sang đầu cột ${col}, cột đang thu gọn\``; `cannotMove: (c, col, r) => \`${c} không sang ${col} được: ${r}\``; `cardLocked: (c) => \`${c} đã khoá, không dời được\``; `orderSorted: 'Bảng này tự sắp thẻ, nên thẻ chỉ dời được sang cột khác.'`.
- **KD1** (bảng `columnWidth={272}`, `aria-label="Pipeline bán hàng"`, `vi`, dời lạc quan bằng `splice`): (a) Đàm phán (`n1`–`n4`, `limit={3}`, "4,58 tỷ ₫"), Chốt thắng (`w1` khoá, `w2`), Chốt thua thu gọn; kéo `n1` "Gia hạn hợp đồng 2027" tới giữa `w1` và `w2`. (b) Tiềm năng (`p1`–`p4`, không nhận: `canMove` trả `false`), Tiếp cận (`c1`, `c2`), Đàm phán; kéo `n1` lên Tiềm năng. (c) Đàm phán, Chốt thắng, Chốt thua thu gọn (cột cuối); kéo `n1` lên dải. (d) `order="sorted"`, Đàm phán, Chốt thắng; kéo `n1` lên Chốt thắng. (e) Đàm phán, Chốt thắng; `Ctrl+Shift+→` trên `n1` → đầu Chốt thắng. (f) năm cột của KB1 (Tiềm năng không nhận), menu từ tay cầm của `n1`: "Chuyển sang"; Tiềm năng tắt "không nhận"; Tiếp cận `Ctrl+Shift+←`; Đàm phán ✓; Chốt thắng `Ctrl+Shift+→` (dưới con trỏ); Chốt thua; vạch; Lên (tắt), Xuống, Lên đầu (tắt), Xuống cuối, mỗi mục kèm Kbd.
- **KC1 (b) (c) (d):** cột Đàm phán của bảng dời được: `n1` dưới con trỏ, liên kết của `n2` có focus phím, `n3` `current`, `n4` nghỉ. **KC1 (g):** cột Đàm phán (`count={4}`, "4,58 tỷ ₫") chỉ có `n1`, cảm ứng.
- **KM1 (c):** khung 360 × 640 của `KanbanPhone` (Plan A), Đàm phán hít giữa, menu từ tay cầm của `n1` như KD1 (f) (§4.3: KM1 (c) vẽ menu của KD1 với Tiềm năng tắt).
- **Lệch đã biết khi so ảnh:** thẻ là KC1 (KD1 vẽ thẻ thay thế phẳng); câu đọc của KD1 (e) là tiếng Anh mặc định, story đọc `VI`; con trỏ và ngón tay vẽ tay không có trong ảnh; ô "4 / 3" của KD1 là Badge của A. **KD1 (b) vẽ cột nguồn đã khép**, còn spec §1 "Thả không dời gì" và §3.4 mục 5 (duyệt sau mockup) đặt khe về chỗ cũ khi đích không nhận hay không có đích: ảnh `KanbanDragRefused` có khe ở đầu Đàm phán (theo spec; ghi vào mô tả PR).

## Global Constraints

- Worktree `D:/Repositories/h2d-phase-9-spec`, nhánh `feat/phase-9-plan-b` từ `main` 6c172c2. Mọi so sánh "trước Plan B" dùng `"$(git merge-base HEAD main)"`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9b/progress.md` (checkout chính).
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`; không thư viện kéo thả; không dependency mới, kể cả dev; không cài gì.
- Theme mặc định đúng tuyệt đối KD1, KC1 (b) (c) (g), KM1 (c) (CSS `mk-` ở light và dark). Thiếu tương phản chỉ là dòng §4.9 **48–49** (chủ dự án duyệt 47–49 ngày 2026-12-11). Không token mới; thuộc tính tuỳ biến nội bộ mới chỉ có `--flg-kanban-shift` (thẻ) và `--flg-kanban-head-height` (cột không nhận, §4.3), cả hai do bộ kéo ghi.
- Không hỗ trợ viết từ phải sang trái.
- Không đổi: `src/internal/use-pointer-drag.ts`, `auto-scroll.ts`, `use-announce.ts`, `collect-children.ts`, `src/components/data-grid/`, `src/components/list/`, Menu ngoài `menu-context.ts` và chỗ vẽ dấu của `MenuRadioItem` trong `Menu.tsx`. B không cần đổi những file đó.
- `'use client'` chỉ ở `Kanban.tsx`. `kanban-move.ts`, `kanban-drop.ts` không React, không state; `kanban-drop.ts` chỉ chạm DOM trong `measureBoard`.
- **Mỗi lần con trỏ di** (§3.12): không đọc bố cục (`getBoundingClientRect`, `offsetTop`…), chỉ ghi `translate` của bản sao và, khi đích đổi, `--flg-kanban-shift` của đúng thẻ đổi độ dịch, khe, `data-drop`. React render đúng một lần lúc bắt đầu và một lần lúc kết thúc. Thẻ `memo` theo props của nó cùng ba cờ: `current`, `moved`, `menuControls`.
- Lần kéo không ghi thuộc tính nào trong `TABBABLE_KIND_ATTRIBUTES` (`tabindex`, `disabled`, `href`, `contenteditable`, `controls`, `type`) và không thêm, bớt nút con nào trong vùng cuộn.
- Dùng sai thì `devWarn`, không bao giờ throw; lời đúng Claude chốt 5; lời cũ không đổi. Mọi file test có assert cảnh báo gọi `resetDevWarnings()` trong `beforeEach`.
- **Không gì của Plan C:** trang Pipeline, fixture, `KanbanPerf500`, bench Playwright, changeset, dòng Getting started.
- Test có sẵn chỉ được thêm, trừ: `labels.test.ts` (dòng danh sách khoá); `Kanban.test-d.ts` (dòng 61, P4.7); `scripts/lib/contrast.test.ts` (dòng `e.row > 47`); `src/docs/ExceptionTable.test.tsx` (47 → 49 dòng, danh sách tiêu chí); `src/internal/icons.test.tsx:564` (tên `it.each`, Minor 1); `InlineEdit.stories.tsx` (bỏ `withoutHover` riêng, sửa dòng `beforeEach` 971). Kiểm bằng `git diff --numstat "$(git merge-base HEAD main)" --` (cột xoá bằng 0 ở mọi file test khác, trừ dòng `import`).
- Chữ trong repo tiếng Anh, chú thích gói ở 100 cột; MDX gói tay ở 100 cột; ledger tiếng Việt; chữ mặc định tiếng Anh, ghi đè qua `labels`.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi cùng lệnh với `--project unit-react18` (chỉ nhận `*.test.tsx` của `src/internal`, `src/components`); script: `pnpm vitest run --project scripts --maxWorkers=3 <đường dẫn>`. Test kiểu chạy trong project `unit` (`vitest.config.ts:46`) và `pnpm typecheck`.
- Story: một thư mục, một project, một trình duyệt mỗi lần: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw pnpm vitest run --project storybook-light --browser=chromium src/components/kanban`, rồi `firefox`, `webkit`, rồi ba lần với `storybook-dark` ("sáu lần chạy story"). `src/components/menu` và `src/components/inline-edit` chạy một lần (`storybook-light`, `chromium`). Không chạy cả bộ; không cài trình duyệt.
- Play của story giao diện chỉ assert điều đúng ở cả bốn chế độ harness chụp; nền, `outline`, `box-shadow`, `opacity` của bản sao và pseudo-element chỉ assert trong story `no-visual`. Không ghim bề rộng phụ thuộc font. Play không điều hướng (thẻ có `href="#deal-…"`: click guard).
- Không fixture. Không ghi ảnh chuẩn ở máy, không chạy vitest với `-u`.
- Được chạy: `pnpm typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:dist-css`, `check:use-client`, `check:rsc`, `check:contrast`, `check:docs-tables`, `check:package`, `size`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR.

## Review Focus

1. **`onCardMove`, `canMove` viết thẳng trong JSX (danh tính đổi mỗi lần render) và ứng dụng render lại giữa lúc kéo** (đồng hồ, tổng tiền): lần kéo không bị đặt lại, không đo lại khi dấu bố cục không đổi, `canMove` không bị hỏi lại, thả gọi `onCardMove` mới nhất đúng một lần, không `CardView` nào render lại (Task 11).
2. **Trang hay một khung tổ tiên cuộn trong lúc kéo** (bánh xe, phím, trang tự cuộn): đích tính theo chỗ mới của bảng, khe không sang cột hay chỗ sai (Task 11; trang tự cuộn: Task 12).
3. **Ứng dụng trả lời `onCardMove` sau một `await`, và một lần render khác của ứng dụng (cùng dấu bố cục) tới trước:** yêu cầu theo thẻ còn giữ; khi dữ liệu mới tới, focus ở thẻ tại chỗ mới và dải "vừa dời" hiện (Task 5).
4. **Hai bảng dời được trên một trang:** mỗi bảng một vùng live, một id mô tả, một menu, một popover; phím, menu, lần kéo ở bảng này không chạm thuộc tính, focus hay popover của bảng kia (Task 4, Task 6, Task 11).
5. **`canMove` ném lỗi:** bảng không ném; cột đó không nhận với lý do chung, một W21; phím đi qua nó và đọc câu từ chối khi không còn cột nhận; menu tắt mục đó; khi kéo, cột có sọc và nhãn `cannotDrop` (Task 3, Task 6, Task 11).

---

### Task 0: Món Plan A để lại

**Files:**
- Modify: `src/components/kanban/use-scroll-edges.ts:58-66` (P6.5), `src/docs/record-page-example/CustomerRecord.tsx:219-221` (Minor 0a)
- Test: `src/components/kanban/use-scroll-edges.test.tsx`, `src/components/kanban/Kanban.test.tsx`, `src/components/kanban/kanban-structure.test.tsx` (chỉ thêm)

**Interfaces:**
- Consumes: không gì mới.
- Produces: không gì mới.

- [ ] **Step 1: Viết test**
  - `use-scroll-edges.test.tsx` `'leaves an attribute that the box had before it'` (P6.5): hộp do người gọi vẽ với `role="group"` và `aria-label="Hàng cột"`, tràn, không có gì nhận Tab bên trong → hook làm nó thành điểm dừng; rồi một nút nhận Tab xuất hiện (hay gỡ hook) → `box.getAttribute('role')` vẫn `'group'`, `aria-label` vẫn `'Hàng cột'`, `tabindex` bị gỡ (hook đã ghi nó).
  - `Kanban.test.tsx` `it.each` `'warns %s once through <Kanban>'` (P4.2), mỗi ca một bảng nhỏ gây đúng cảnh báo, render rồi `rerender` → `console.warn` gọi đúng một lần với `said(Wn)`: W2 (hai cột `value="a"`), W3 (hai thẻ `value={7}`), W5 (`columnWidth={-1}`), W8 (`title={<b>X</b>}` của cột), W9 (`tone="info"`), W10 (`count={1.5}`), W11 (`limit={-1}`), W12 (`defaultCollapsed` không `collapsible`), W15 (`title={<b>X</b>}` của thẻ). (W1, W4, W6, W7, W13, W14, W16, W17 đã có test.)
  - `Kanban.test.tsx` (P4.3): `'reads a count in Vietnamese with the Vietnamese labels'` (`locale="vi-VN"`, `labels={VI}`, `count={1200}`, `limit={1000}` → hiện `'1.200 / 1.000'`, chữ ẩn `'1.200 thẻ, vượt giới hạn 1.000'`); `'names a loading strip with the loading word'` (cột "Ứng tuyển" `loading` `collapsible` `defaultCollapsed`, `labels` mặc định → nút tên `'Ứng tuyển, Loading'`); `'calls onCollapsedChange with true, then false, on a controlled column'` (bấm "Collapse Đàm phán" rồi dải → `onChange.mock.calls` là `[[true], [false]]`).
  - `kanban-structure.test.tsx` `'gives two cards with the same value in one column React keys of their own'` (Minor 2): một cột `<Card value={7} />`, `<Card value={7} />`, `<Card value={8} />` → ba `reactKey` khác nhau, `duplicate` là `[false, true, false]`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban`. Expected: FAIL đúng một test, P6.5 (`role` bị gỡ). Các test còn lại qua ngay (chúng ghim hành vi đã có); một test nào khác đỏ là lỗi của A: dừng, ghi vào ledger, báo controller.
- [ ] **Step 3: Viết.** `write(name, value)` của `use-scroll-edges.ts`: thuộc tính đã bằng `value` thì không ghi và không nhận (`if (box.getAttribute(name) === value) return;` trước `setAttribute`), nên `written` chỉ giữ thứ hook thật sự ghi. Gói lại chú thích `CustomerRecord.tsx:219-221` ở 100 cột.
- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban`, rồi `unit-react18` cùng thư mục; `pnpm lint && pnpm format:check`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/use-scroll-edges.ts src/components/kanban/use-scroll-edges.test.tsx src/components/kanban/Kanban.test.tsx src/components/kanban/kanban-structure.test.tsx src/docs/record-page-example/CustomerRecord.tsx
git commit -m "fix(kanban): the scroll edges claim only the attributes they wrote; pin plan A's untested warnings and counts

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 1: `BanIcon`, `RadioMarkContext`, `withoutHover`

**Files:**
- Modify: `src/internal/icons.tsx` (sau `PanelExpandIcon`), `src/components/menu/menu-context.ts`, `src/components/menu/Menu.tsx:383-386`, `src/components/inline-edit/InlineEdit.stories.tsx:935-971`
- Create: `.storybook/without-hover.ts`
- Test: `src/internal/icons.test.tsx` (thêm; dòng 564), `src/components/menu/Menu.test.tsx` (thêm)

**Interfaces:**
- Consumes: `strokeIcon` của `icons.tsx`, `CheckIcon`.
- Produces: `BanIcon` (cùng kiểu props với các icon nét khác); `RadioMarkContext: Context<'dot' | 'check'>` (mặc định `'dot'`; chỉ export từ `menu-context.ts`, không từ `menu/index.ts` hay gốc gói); `withoutHover(className: string): () => () => void` (một `beforeEach` của story: lật `(hover: none)` thành `all` và `(hover: hover)` thành `not all` trong mọi `CSSMediaRule` có `cssText` chứa `className`, kể cả trong `@import` và quy tắc nhóm; trả hàm khôi phục).

- [ ] **Step 1: Viết test**
  - `icons.test.tsx` `'draws BanIcon as a circle crossed from top left to bottom right'`: `svg` `viewBox="0 0 24 24"` `aria-hidden="true"`, `circle` `cx="12" cy="12" r="10"`, `path` `d="m4.9 4.9 14.2 14.2"`, nét như mọi icon nét (cùng assert với test `PanelCollapseIcon`). Minor 1: tên `it.each` dòng 564 đổi `%o` thành `$name` với một cột tên chữ.
  - `Menu.test.tsx` `'draws a dot for the checked radio item'`: `MenuRadioGroup value="a"` với hai mục → mục `a` có `.flg-menu-item-icon .flg-menu-radio-dot`, không `svg`; mục kia icon rỗng. `'draws a check inside RadioMarkContext "check"'`: bọc trong `<RadioMarkContext.Provider value="check">` → mục `a` có `.flg-menu-item-icon svg` (đường của `CheckIcon`), không `.flg-menu-radio-dot`; mục kia rỗng.
- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/internal/icons.test.tsx src/components/menu`. Expected: FAIL (`BanIcon`, `RadioMarkContext` chưa có).
- [ ] **Step 3: Viết.** `BanIcon` theo §4.6. `menu-context.ts`: `export const RadioMarkContext = createContext<'dot' | 'check'>('dot');` với chú thích "internal: the Kanban's move menu marks the current column with a check". `MenuRadioItem`: `const mark = useContext(RadioMarkContext);` và vẽ `CHECK` thay chấm khi `mark === 'check'`. Không CSS mới: `.flg-menu-item-icon svg` (15px) và quy tắc forced colours của icon mục (`CanvasText`, `HighlightText` khi sáng) đã có. `.storybook/without-hover.ts`: thân là `withoutHover` của story InlineEdit (dòng 935–963) với tên lớp là tham số; story InlineEdit nhập nó và dòng 971 thành `beforeEach: [onPlatform('other'), hold.beforeEach, withoutHover('flg-inline-edit')]`.
- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/internal src/components/menu src/index.test.ts`, rồi `unit-react18` `src/internal src/components/menu`; story một lần mỗi thư mục `src/components/menu`, `src/components/inline-edit`; `pnpm typecheck && pnpm lint`. Expected: PASS, mọi test Menu cũ không sửa, `index.test.ts` không sửa.
- [ ] **Step 5: Commit**

```bash
git add src/internal/icons.tsx src/internal/icons.test.tsx src/components/menu/menu-context.ts src/components/menu/Menu.tsx src/components/menu/Menu.test.tsx .storybook/without-hover.ts src/components/inline-edit/InlineEdit.stories.tsx
git commit -m "feat: BanIcon, an internal check mark for radio items, and a shared story helper for touch screens

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Kiểu, `labels.ts`, cờ dời của `readBoard`, cảnh báo

**Files:**
- Modify: `src/components/kanban/types.ts`, `labels.ts`, `kanban-structure.ts:8-38, 89-180`, `kanban-nav.ts:10-12, 33-40`, `Kanban.tsx:82-125`, `src/components/kanban/index.ts`, `src/index.ts:255-275`
- Test: `labels.test.ts`, `kanban-structure.test.tsx`, `kanban-nav.test.tsx`, `Kanban.test.tsx`, `Kanban.test-d.ts` (thêm; dòng danh sách khoá của `labels.test.ts`; dòng 61 của `Kanban.test-d.ts`)

**Interfaces:**
- Consumes: Board của Plan A.
- Produces:
  - `types.ts`: `KanbanOrder = 'manual' | 'sorted'`; `KanbanCanMove = (card: KanbanKey, from: KanbanKey, to: KanbanKey) => boolean | string`; `KanbanCardMove` đúng §6.3; `KanbanProps` thêm `onCardMove?: (move: KanbanCardMove) => void`, `canMove?: KanbanCanMove`, `order?: KanbanOrder` (chú thích như §6.3).
  - `KanbanLabels` thêm 15 khoá đúng kiểu §6.3: `moveCard`, `keyHelp(modifier: string, sorted: boolean)`, `moveTo`, `refused`, `moveUp`, `moveDown`, `moveToTop`, `moveToBottom`, `cannotDrop`, `cardMoved(card, column, position: number, count: number)`, `cardMovedToColumn`, `cardMovedCollapsed`, `cannotMove(card, column, reason)`, `cardLocked`, `orderSorted`.
  - `kanban-structure.ts`: `interface BoardMoves { movable: boolean; sorted: boolean }`; `Board` thêm `movable: boolean; sorted: boolean`; `BoardCard` thêm `stop: boolean; movable: boolean` (Claude chốt 1); `readBoard(children, warn, toggled?, moves: BoardMoves = { movable: false, sorted: false }): Board`.
  - `Kanban.tsx`: hằng `W_MOVES_WITHOUT_HANDLER` (W18), `W_ORDER` (W20); `movable`, `sorted` tính ở render.
  - `index.ts` của kanban và gốc gói: `KanbanCardMove`, `KanbanCanMove`, `KanbanOrder` (kiểu).

- [ ] **Step 1: Viết test**
  - `labels.test.ts` `'says the move words of spec §6.3'`: `moveCard('Gia hạn')` `'Move Gia hạn'`; `keyHelp('Control', false)` `'Press Control+Shift with an arrow key to move this card, or Shift+F10 for the move menu.'`; `keyHelp('Command', true)` `'Press Command+Shift with the left or right arrow key to move this card to another column, or Shift+F10 for the move menu.'`; `moveTo` `'Move to'`; `refused` `'Not allowed'`; `moveUp`…`moveToBottom` `'Move up'`, `'Move down'`, `'Move to top'`, `'Move to bottom'`; `cannotDrop` `"Doesn't accept this card"`; `cardMoved('A', 'Won', 1, 3)` `'A moved to Won, position 1 of 3'`; `cardMovedToColumn('A', 'Won')` `'A moved to Won'`; `cardMovedCollapsed('A', 'Lost')` `'A moved to the top of Lost, which is collapsed'`; `cannotMove('A', 'Leads', 'Needs a reason')` `"A can't move to Leads: Needs a reason"`; `cardLocked('A')` `"A is locked and can't be moved"`; `orderSorted` `'This board keeps its cards sorted, so a card can only move to another column.'`. Dòng danh sách khoá có sẵn thành 23 khoá đã sắp.
  - `kanban-structure.test.tsx` `'marks the stops and the movable cards of a movable board'`: `readBoard(…, warn, undefined, { movable: true, sorted: false })` trên cột A (`link`, thẻ trơn, thẻ khoá, thẻ trùng khoá) và cột A lần hai (W2) với một thẻ → `stop` `[true, true, true, true]`, `movable` `[true, true, false, false]`, thẻ của cột trùng `movable` `false`; không `moves` → `stop` bằng `pressable`, `movable` `false`, `board.movable` `false`; `{ movable: false, sorted: true }` → `board.sorted` `false`.
  - `kanban-nav.test.tsx` `'stops at the plain cards of a movable board'`: `cardBelow` từ thẻ liên kết tới thẻ trơn kế tiếp khi `movable`.
  - `Kanban.test.tsx` `'warns for canMove or order without onCardMove (W18)'` (`canMove={() => true}` một lần; `order="sorted"` một lần, cùng một lời), `'warns for an order out of range (W20)'` (`order={'random' as KanbanOrder}` với `onCardMove` → W20 một lần; gốc `data-order="manual"` kiểm ở Task 4), `'puts no move prop on the root'` (`onCardMove`, `canMove`, `order` → gốc không có thuộc tính `oncardmove`, `canmove`, `order`; `console.error` không gọi).
  - `Kanban.test-d.ts` `'types the move props'`: `KanbanProps['onCardMove']` `((move: KanbanCardMove) => void) | undefined`; `KanbanCardMove['to']` `{ column: KanbanKey; index: number; after: KanbanKey | null; before: KanbanKey | null }`; `KanbanCardMove['from']` `{ column: KanbanKey; index: number }`; `Parameters<KanbanCanMove>` `[card: KanbanKey, from: KanbanKey, to: KanbanKey]`; `ReturnType<KanbanCanMove>` `boolean | string`; `KanbanProps['order']` `KanbanOrder | undefined`, `// @ts-expect-error` cho `order: 'random'`. Khối gốc gói thêm `RootKanbanCardMove`, `RootKanbanCanMove`, `RootKanbanOrder`. P4.7: dòng 61 dùng `AnchorHTMLAttributes` nhập ở đầu file.
- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban`. Expected: FAIL (khoá, cờ, cảnh báo, kiểu chưa có).
- [ ] **Step 3: Viết.** Mặc định đúng §6.3. `readBoard` tính `stop`, `movable` theo Claude chốt 1; `isStop(card)` trả `card.stop`; Minor 3: hai vòng `for … if` dòng 36, 38 viết thành khối. `Kanban.tsx` tách `onCardMove`, `canMove`, `order` khỏi `...props`; `movable = typeof onCardMove === 'function'`; W18 khi `(canMove !== undefined || order !== undefined) && !movable`; `order` có mà không phải `'manual'`/`'sorted'` → W20 và `'manual'`; `readBoard(children, devWarn, toggled, { movable, sorted })`. Gốc `data-movable` và `data-order` để Task 4. `src/index.ts` (P4.4): khối Kanban thành một `export { … }` giá trị và một `export type { … }` kiểu liền nhau, không chen vào khối Timeline.
- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban src/index.test.ts`, rồi `unit-react18` `src/components/kanban`; `pnpm typecheck`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/types.ts src/components/kanban/labels.ts src/components/kanban/kanban-structure.ts src/components/kanban/kanban-nav.ts src/components/kanban/Kanban.tsx src/components/kanban/index.ts src/index.ts src/components/kanban/labels.test.ts src/components/kanban/kanban-structure.test.tsx src/components/kanban/kanban-nav.test.tsx src/components/kanban/Kanban.test.tsx src/components/kanban/Kanban.test-d.ts
git commit -m "feat(kanban): the move props, their words and warnings, and which cards a board can move

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: `kanban-move.ts`

**Files:**
- Create: `src/components/kanban/kanban-move.ts`, `src/components/kanban/kanban-move.test.tsx`

**Interfaces:**
- Consumes: `Board`, `BoardCard`, `BoardColumn`, `Warn`, `readBoard` (Task 2); `KanbanCanMove`, `KanbanCardMove`, `KanbanLabels`.
- Produces:

```ts
export interface CardAt { column: number; card: number }
/** `true` takes the card; a string refuses it, `''` for no reason of the app's. */
export type Ask = (card: BoardCard, from: BoardColumn, to: BoardColumn) => true | string;
export type MoveResult =
  | { kind: 'move'; move: KanbanCardMove }
  | { kind: 'refused'; column: BoardColumn; reason: string }
  | { kind: 'locked' }
  | { kind: 'sorted' };
export interface MenuColumn {
  index: number; name: string; current: boolean; disabled: boolean;
  keys: 'mod+shift+left' | 'mod+shift+right' | null;
}
export interface MenuState { columns: MenuColumn[]; within: { first: boolean; last: boolean } | null }
export const W_CAN_MOVE_VALUE: string; // W19
export const W_CAN_MOVE_THROWS: string; // W21
export function askOf(canMove: KanbanCanMove | undefined, warn: Warn): Ask;
export function moveTo(board: Board, at: CardAt, column: number, index: number): KanbanCardMove;
export function moveWithin(board: Board, at: CardAt, step: -1 | 1 | 'top' | 'bottom'): MoveResult | null;
export function moveSideways(board: Board, at: CardAt, direction: -1 | 1, ask: Ask): MoveResult | null;
export function moveToColumn(board: Board, at: CardAt, column: number): KanbanCardMove | null;
export function menuState(board: Board, at: CardAt, ask: Ask): MenuState;
export function sentenceOf(board: Board, move: KanbanCardMove, labels: KanbanLabels): string;
```

- [ ] **Step 1: Viết test** (bảng dựng bằng `readBoard` như `kanban-nav.test.tsx`, `{ movable: true, sorted: false }` trừ chỗ ghi; cột `a` "A" `a0`–`a3`, `b` "B" `b0`, `b1`, `c` "C" trống, `d` "D" `loading`, `e` "E" thu gọn `e0`–`e4`, `f` "F" `f0`; `a2` `locked` ở test thẻ khoá; `ask` mặc định nhận mọi cột, là `vi.fn` để đếm):
  - `'moves up, down, to the top and to the bottom of its column, and holds at the edges'`: `moveWithin(b, {0,1}, -1)` → `move.to` `{ column: 'a', index: 0, after: null, before: 'a0' }`, `move.from` `{ column: 'a', index: 1 }`, `card` `'a1'`; `+1` từ `{0,1}` → `{ index: 2, after: 'a2', before: 'a3' }`; `'top'` từ `{0,2}` → `index 0`; `'bottom'` từ `{0,1}` → `{ index: 3, after: 'a3', before: null }`; `-1` và `'top'` từ `{0,0}`, `+1` và `'bottom'` từ `{0,3}` → `null`.
  - `'keeps the place across columns and clamps it'`: `moveSideways(b, {0,3}, 1, ask)` → `{ column: 'b', index: 2, after: 'b1', before: null }`; từ `{0,1}` → `{ index: 1, after: 'b0', before: 'b1' }`.
  - `'puts a card at the top of an empty, loading or collapsed column, with no neighbours'`: `moveTo(b, {0,1}, 2, 0)` (C) → `{ column: 'c', index: 0, after: null, before: null }`; cột D (`loading`) và E (thu gọn) qua `moveSideways` khi các cột trước không nhận → `index 0`, `after`, `before` `null`.
  - `'skips refusing columns and says the first refusal when none takes it'`: `ask` từ chối B với `'Cần lý do'`, nhận C → kết quả là C; từ chối mọi cột bên phải với B `'Cần lý do'`, C `''` → `{ kind: 'refused', column: B, reason: 'Cần lý do' }`; cột cuối hướng 1 → `null`; `ask` không bao giờ được gọi với cột của chính thẻ (`expect(ask).not.toHaveBeenCalledWith(expect.anything(), A, A)`).
  - `'refuses a locked card and moves nothing in a sorted board'`: `a2` khoá → `moveWithin` và `moveSideways` `{ kind: 'locked' }`, `ask` không gọi; bảng `sorted` → `moveWithin` `{ kind: 'sorted' }`, `moveSideways` sang B → `{ index: 0, after: null, before: null }`.
  - `'passes over duplicate columns and leaves duplicate cards where they are'` (Claude chốt 4): cột trùng khoá không được hỏi và bị bỏ qua; thẻ trùng khoá → `moveWithin`, `moveSideways` `null`.
  - `'asks canMove and reads its answers'` (`askOf` với `warn = vi.fn()`): `true` → `true`; `false` → `''`; `''` → `''`; `'Cần lý do'` → `'Cần lý do'`; `undefined` → `true` và `warn` một lần với `W_CAN_MOVE_VALUE`; `42` → `true`; **Review Focus 5:** `() => { throw new Error('x') }` → `''`, `warn` với `W_CAN_MOVE_THROWS`, không ném; không `canMove` → `true`.
  - `'builds the menu of a card'`: `menuState(b, {0,0}, ask)` với `ask` từ chối B → `columns` là sáu cột theo thứ tự; A `current: true`, `disabled: false`; B `disabled: true`, `keys: null`; C `keys: 'mod+shift+right'`; không cột nào bên trái nên không `'mod+shift+left'`; cột trùng `disabled`; `ask` gọi đúng một lần cho mỗi cột khác không trùng; `within` `{ first: true, last: false }`; bảng `sorted` → `within` `null`.
  - `'says the sentence of spec §3.3'`: `sentenceOf` với `labels` mặc định: sang B ở `index 1` → `'a1 moved to B, position 2 of 3'`; trong A từ 1 xuống 2 → `'a1 moved to A, position 3 of 4'`; sang E → `'a1 moved to the top of E, which is collapsed'`; sang D → `'a1 moved to D, position 1 of 1'`; bảng `sorted` sang B → `'a1 moved to B'`.
- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban/kanban-move.test.tsx`. Expected: FAIL (module chưa có).
- [ ] **Step 3: Viết.** Thứ tự kiểm của `moveWithin`: thẻ khoá → `locked`; `!card.movable` → `null`; `board.sorted` → `sorted`; rồi bước. `moveSideways`: khoá → `locked`; `!card.movable` → `null`; duyệt cột theo hướng, bỏ cột trùng, `ask` từng cột tới cột nhận đầu tiên (`index` theo `min(from.index, số thẻ)`, `moveTo` lo các ca chỉ số 0). `menuState` hỏi mỗi cột khác không trùng đúng một lần; `keys` là cột nhận gần nhất mỗi bên. `sentenceOf` đọc `board` trước lần dời; thứ tự: cột đích thu gọn → `cardMovedCollapsed`; `board.sorted` → `cardMovedToColumn`; đang tải → `cardMoved(…, 1, 1)`; còn lại `cardMoved(card, column, to.index + 1, số thẻ của cột đích + (khác cột ? 1 : 0))`. `moveTo` (thuật toán của `after`/`before`):

```ts
const source = board.columns[at.column]!;
const target = board.columns[column]!;
const card = source.cards[at.card]!;
const from = { column: source.key, index: at.card };
if (board.sorted || target.collapsed || target.loading) {
  return { card: card.key, from, to: { column: target.key, index: 0, after: null, before: null } };
}
// The cards of the target as they stand once the card is out of them.
const rest = column === at.column ? target.cards.filter((_, i) => i !== at.card) : target.cards;
return {
  card: card.key,
  from,
  to: {
    column: target.key,
    index,
    after: index > 0 ? rest[index - 1]!.key : null,
    before: index < rest.length ? rest[index]!.key : null,
  },
};
```

- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban`, rồi `unit-react18` cùng thư mục. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/kanban-move.ts src/components/kanban/kanban-move.test.tsx
git commit -m "feat(kanban): where the move keys and the move menu send a card, as pure functions

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Bảng dời được: điểm focus, tay cầm, mô tả ẩn, vùng live, lần nhấn

**Files:**
- Modify: `src/components/kanban/Kanban.tsx`, `parts/Card.tsx`, `parts/Column.tsx` (truyền props mới), `kanban-dom.ts:29-34` (`focusPointOf`), `kanban-dom.ts` (thêm `handleOf`, `appControlAt`)
- Create: `src/components/kanban/Kanban.move.test.tsx`, `tests/kanban-deals.tsx` (bảng dùng chung cho ba file test của B)
- Test: `Kanban.test.tsx` (thêm, Minor 5)

**Interfaces:**
- Consumes: `Board`, `BoardCard.stop`, `.movable` (Task 2); `GripIcon`, `useApplePlatform`, `useAnnounce`, `CONTROL_SELECTOR`, `joinIds`.
- Produces:
  - `CardView` thêm props `name: string`, `movable: boolean`, `helpId: string | undefined` (có trên mọi thẻ của bảng dời được), `handleLabel: string` (= `words.moveCard(name)`, tính ở `Column`; chuỗi, không hàm, như `lockedLabel` của A, để `labels` viết thẳng trong JSX không làm mọi thẻ render lại).
  - `focusPointOf(item)`: tiêu đề `A`/`BUTTON`, không thì chính `item` khi nó có `tabindex="0"`.
  - `handleOf(item: HTMLElement): HTMLButtonElement | null` (tay cầm là con trực tiếp của `<li>`); `appControlAt(item: HTMLElement, target: Element): boolean` (`target.closest(CONTROL_SELECTOR)` nằm trong `item`, không phải `item`, điểm focus hay tay cầm).
  - `tests/kanban-deals.tsx`: `DEAL_COLUMNS` (Tiềm năng `p1`, `p2`; Tiếp cận `c1`, `c2`; Đàm phán `n1`–`n4` có `href`; Chốt thắng `w1` khoá, `w2`; Chốt thua `collapsible` `defaultCollapsed` `l1`, `l2`), `applyMove(columns, move): columns` (bỏ theo `from.index`, chèn theo `to.index`), `MovingBoard` (component giữ dữ liệu trong state; props: `answer?: 'now' | 'never' | ((apply: () => void) => void)`, cùng mọi `KanbanProps` khác; mặc định `'now'`).

- [ ] **Step 1: Viết test** (`Kanban.move.test.tsx`, `describe('a movable board')`):
  - `'makes a plain card its own focus point'`: thẻ trơn của bảng dời được là `<li tabindex="0" aria-labelledby={id của tiêu đề} aria-describedby={id mô tả}>`; bảng chỉ đọc: `<li>` không `tabindex` (A không đổi); ↓ từ thẻ liên kết tới thẻ trơn kế tiếp.
  - `'gives each movable card a handle, last in the card'`: `li > button.flg-kanban-handle:last-child` với `type="button"`, `tabindex="-1"`, `aria-haspopup="menu"`, `aria-expanded="false"`, không `aria-controls`, tên `'Move Gia hạn hợp đồng 2027'`, một `svg` `aria-hidden`; `li` có `data-movable`; thẻ khoá: không tay cầm, `data-locked`, không `data-movable`; thẻ trùng khoá: không tay cầm; bảng chỉ đọc: không tay cầm.
  - `'keeps links from dragging'`: `a.flg-kanban-card-title` có `draggable="false"`; `renderLink` (của bảng và của thẻ) nhận `draggable: false`; bảng chỉ đọc: props của `renderLink` không có khoá `draggable`.
  - `'describes how to move, and says it in words of the platform'`: `p.flg-visually-hidden` con trực tiếp của gốc, `id` = `aria-describedby` của điểm focus, chữ `keyHelp('Control', false)`; `order="sorted"` → chữ `keyHelp('Control', true)`; thẻ khoá: `aria-describedby` chỉ là id của "Locked"; trên Apple (`navigator.platform` giả `'MacIntel'`) sau khi mount → `'Press Command+Shift…'`; `renderToString` → `'Control'`, `hydrateRoot` trên Apple không có `console.error` (lệch hydrate) rồi `'Command'`.
  - `'has a live region of its own'`: một `[aria-live="polite"]` trong gốc của bảng dời được, không có ở bảng chỉ đọc; gốc `data-movable`, `data-order="manual"` (hay `"sorted"`; `order` lạ → `"manual"`); bảng chỉ đọc không có hai thuộc tính.
  - `'cancels a press on a card and gives the focus to its focus point'`: `fireEvent.mouseDown` (nút 0) trên dòng phụ của `n2` → `defaultPrevented` `true`, `document.activeElement` là liên kết `n2`; trên tay cầm → như vậy; trên một `button` của ứng dụng trong `children` → không huỷ, focus không đổi; nút 2 (chuột phải) → không huỷ; bảng chỉ đọc → không huỷ.
  - **Review Focus 4** `'gives each of two boards its own description and live region'`: hai `MovingBoard` → hai `id` mô tả khác nhau, mỗi thẻ trỏ vào `id` của bảng mình, mỗi gốc một vùng live.
  - `'renders a card again only when its own props change, on a movable board too'`: như test §3.12 của A (dòng 722) với `onCardMove`: thu gọn một cột khác không render lại thẻ nào của Đàm phán.
  - `Kanban.test.tsx` (Minor 5) `'keeps the hidden word of a plain locked card'`: thẻ trơn `locked` của bảng chỉ đọc vẫn có `.flg-visually-hidden` `'Locked'`.
- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban`. Expected: FAIL (không `tabindex`, không tay cầm, không mô tả, không vùng live).
- [ ] **Step 3: Viết.**
  - `Kanban.tsx`: `useId` → `helpId = \`${id}-help\``; `modifier = useApplePlatform() === true ? 'Command' : 'Control'`; trên bảng dời được, sau vùng cuộn: `<p className="flg-visually-hidden" id={helpId}>{words.keyHelp(modifier, board.sorted)}</p>` và `region` của `useAnnounce`; gốc `data-movable`, `data-order`. `onMouseDown` ở gốc (chỉ bảng dời được, nút 0): `cardOf` của chính bảng, bỏ qua khi `appControlAt`; không thì `preventDefault()` và `focusPointOf(item)?.focus({ preventScroll: true })`.
  - `CardView`: `<li>` thẻ trơn có `tabIndex={0}` và `aria-labelledby` khi `helpId !== undefined`; `aria-describedby` = `lockId` khi khoá, `helpId` khi `movable`, không thì không có; liên kết `draggable={false}` khi `helpId !== undefined` (cả trong props của `renderLink`); tay cầm khi `movable`, cuối `<li>`, `GripIcon` 8 × 14. Minor 5: `href` thu hẹp kiểu bằng biến, không `as string`.
- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban`, rồi `unit-react18`; `pnpm typecheck && pnpm lint`. Expected: PASS, mọi test của A không sửa.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/Kanban.tsx src/components/kanban/parts/Card.tsx src/components/kanban/parts/Column.tsx src/components/kanban/kanban-dom.ts src/components/kanban/Kanban.move.test.tsx src/components/kanban/Kanban.test.tsx tests/kanban-deals.tsx
git commit -m "feat(kanban): a movable board: every card a stop, a handle, the key help and a live region

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Phím dời, focus theo thẻ, dải "vừa dời", VT1

**Files:**
- Modify: `src/components/kanban/Kanban.tsx` (`handleKeyDown`, state `moved`), `use-card-focus.ts` (B; P4.6: dòng 98, 99, 102 gói lại), `parts/Card.tsx`, `parts/Column.tsx` (cờ `moved`), `docs/superpowers/specs/2026-12-11-h2d-glass-ui-phase-9-design.md:261` (Claude chốt 21)
- Test: `src/components/kanban/Kanban.move.test.tsx` (thêm)

**Interfaces:**
- Consumes: `moveWithin`, `moveSideways`, `askOf`, `sentenceOf`, `MoveResult` (Task 3); `isApplePlatform`; `layoutSignature`; `useWriteOnCommit`.
- Produces:
  - `useCardFocus(rootRef, board, onFollowed?: (card: KanbanKey) => void)` trả thêm `followMove(card: KanbanKey, to: KanbanCardMove['to'], kind: 'keys' | 'drop'): void`; `onFollowed` được gọi khi một lần dời bằng phím hay menu được theo vào một cột mở (bảng bật dải).
  - `Kanban.tsx`: `MOVED_MS = 1000`; `perform(result: MoveResult | null, at: CardAt, repeat: boolean, kind: 'keys' | 'drop'): void` (dùng chung với menu của Task 6 và lần thả của Task 11): `move` → `onCardMove(move)` một lần, `announce(sentenceOf(board, move, words))`, `followMove(…)`; `refused` → `announce(cannotMove(card, column, reason || cannotDrop))`; `locked` → `cardLocked`, `sorted` → `orderSorted`, chỉ khi `!repeat`.
  - `CardView` thêm cờ `moved: boolean` (`data-moved` trên `<li>`).

- [ ] **Step 1: Viết test** (`describe('move keys')`, `describe('focus after a move')`; `onPlatform` qua `navigator.platform` giả; đồng hồ giả của Vitest cho 1000 ms):
  - `'moves with Control+Shift and the arrows'` (không Apple): trên liên kết `n2`, `Ctrl+Shift+↑` → `onCardMove` một lần với `{ card: 'n2', from: { column: 'negotiation', index: 1 }, to: { column: 'negotiation', index: 0, after: null, before: 'n1' } }`, vùng live `'n2 moved to Đàm phán, position 1 of 4'` (theo `labels` của bảng thử), sự kiện bị huỷ; `Ctrl+Shift+→` → Chốt thắng `index: 1` (`after: 'w1'`, `before: 'w2'`); trên Apple `Meta+Shift` dời, `Ctrl+Shift` không; có thêm Alt, hay cả Ctrl và Meta → không dời, không huỷ.
  - `'says why a card stays'`: `Ctrl+Shift+←` trên `p1` (cột đầu) → không gọi, không câu; `canMove` từ chối mọi cột bên phải với `'Cần lý do'` → `"n2 can't move to Chốt thắng: Cần lý do"`; `w1` khoá → `"w1 is locked and can't be moved"`; bảng `order="sorted"` `Ctrl+Shift+↓` → `orderSorted`; giữ phím (`repeat: true`) với thẻ khoá hay bảng `sorted` → không câu lần hai.
  - `'moves again from the data of the last commit when the key repeats'`: `Ctrl+Shift+↓` rồi `repeat` trên `n1` với `answer: 'now'` → hai lần `onCardMove`, lần hai `from.index: 1`.
  - `'follows the card to its new place, and marks it for a second'`: `Ctrl+Shift+→` trên `n1` với `answer: 'now'` → focus ở liên kết `n1` trong Chốt thắng, `li` có `data-moved`; 999 ms vẫn có; 1000 ms → gỡ; một render khác của ứng dụng ở 500 ms không gỡ nó; lần dời sau thay khoá.
  - `'follows a card moved into a collapsed column to its strip, with no mark'`: dời sang Chốt thua (thu gọn) → focus ở nút của dải, không `data-moved` nào, câu `cardMovedCollapsed`.
  - `'leaves the focus where it is when the app does not move the card'` (`answer: 'never'`): focus vẫn ở liên kết `n2`, không `data-moved`, câu vẫn đọc; một commit sau đổi thứ khác (thêm thẻ ở cột khác) → focus không nhảy.
  - **Review Focus 3** `'follows an answer that comes after an await, past an unrelated render'`: `answer` lưu hàm `apply`; ứng dụng render lại (đổi `summary`) trước; rồi `apply()` → focus ở thẻ tại chỗ mới, `data-moved` có.
  - (Claude chốt 21) `'follows a late answer inside its column past a render that changes the layout'`: `Ctrl+Shift+↓` trên `n1`, `answer` lưu `apply`; ứng dụng thêm một thẻ vào Tiềm năng (dấu bố cục đổi, `n1` vẫn ở chỉ số 0) → focus vẫn ở liên kết `n1`, không `data-moved`; rồi `apply()` → `document.activeElement` là liên kết `n1` ở chỉ số 1 (không phải `<body>`), `data-moved` có.
  - (Claude chốt 21) `'keeps the focus where the user took it before the answer'`: `Ctrl+Shift+→` trên `n1`, `answer` lưu `apply`; focus một `<input>` của ứng dụng ngoài bảng; `apply()` → focus vẫn ở `<input>`, không `data-moved` nào; cùng ca với focus ở liên kết `n2` của bảng → focus vẫn ở `n2`.
  - **VT1** `it.runIf(IS_REACT_19)` `'keeps the focus on the board when its commit is a view transition that waits for a font'`: bảng trong `<ViewTransition>`, ứng dụng gỡ `n2` (đang có focus) trong `startTransition`; giả `document.startViewTransition`, `document.fonts`, `documentElement.getAnimations` như "Món mang theo"; `vi.useFakeTimers()`; sau 100 ms: `n2` không còn trong DOM và `document.activeElement` là `document.body` (thứ tự đã tái hiện); sau 500 ms nữa: focus ở liên kết `n3`.
  - **VT1** `it.runIf(IS_REACT_19)` `'follows a move answered in a view transition'`: `onCardMove` gọi `startTransition(apply)` trong `<ViewTransition>`; `Ctrl+Shift+→` trên `n1` → sau 600 ms focus ở `n1` trong Chốt thắng, `data-moved` có.
- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban/Kanban.move.test.tsx`. Expected: FAIL (phím chưa xử lý). Riêng test VT1 thứ nhất: chạy trước khi sửa `use-card-focus.ts` và ghi vào ledger rằng nó đỏ với focus ở `<body>` sau 600 ms (nếu nó xanh khi chưa sửa, giả lập chưa đi đúng nhánh chờ: sửa giả lập cho tới khi đỏ, không đi tiếp).
- [ ] **Step 3: Viết.**
  - Phím (trước dòng `if (event.altKey || …) return;`, sau kiểm `defaultPrevented` và IME): chỉ bảng dời được, chỉ khi `pointOf` cho một thẻ (`card !== null`); `apple = isApplePlatform()`, `modifier = apple ? metaKey : ctrlKey`, `other = apple ? ctrlKey : metaKey`; `modifier && !other && !altKey && shiftKey` và `ArrowUp`/`ArrowDown` → `moveWithin(±1)`, `ArrowLeft`/`ArrowRight` → `moveSideways(±1, askOf(canMove, devWarn))`; luôn `preventDefault()`; `perform(…, event.repeat, 'keys')`.
  - `use-card-focus.ts` (sau `pending`, cùng layout effect): `followMove` lưu `{ card, from: { column, index }, column: to.column, index: board.sorted || cột đích thu gọn hay đang tải ? null : to.index, signature: layoutSignature(latest), kind }`. Ở mỗi commit có dấu khác dấu đã lưu (Claude chốt 21): thẻ ở `to` (cột `to.column`, và ở `index` khi `index !== null`) → nếu focus ở trong `<li>` của thẻ, ở nút dải của cột đích, hay ở `<body>`: cột thu gọn → `focus()` nút dải; cột mở → `focus()` điểm focus (`{ preventScroll: true }` khi `drop`) và, khi `keys`, `onFollowed(card)`; rồi bỏ yêu cầu (dù theo hay không). Thẻ vẫn đúng chỗ `from` → giữ yêu cầu, lưu dấu mới. Còn lại → bỏ. Sau bước "focus bị mất" của A.
  - Spec §3.7, gạch đầu dòng đầu: câu "Không thì (ứng dụng từ chối, hay đổi dữ liệu cách khác) bỏ yêu cầu; focus ở đâu để đó." thành "Thẻ vẫn ở chỗ cũ (ứng dụng chưa trả lời) thì yêu cầu còn giữ; thẻ ở chỗ khác cả hai, hay không còn, thì bỏ yêu cầu; focus ở đâu để đó. Chỉ theo khi focus còn ở thẻ (trong `<li>` của nó, hay ở dải của cột đích) hay không ở đâu (`<body>`): người dùng đã sang chỗ khác thì giữ focus của họ, và không có dải "vừa dời" (Plan B: một câu trả lời muộn sau một render đổi dấu bố cục, hay sau khi người dùng đã đi chỗ khác)."
  - VT1 (Claude chốt 15): `const inCommit = useRef(false); useWriteOnCommit(() => { inCommit.current = true; });` cuối layout effect mỗi commit `inCommit.current = false;`; callback của `MutationObserver` và microtask của `onFocusOut` trả về sớm khi `inCommit.current`.
  - Dải: `const [moved, setMoved] = useState<{ key: KanbanKey } | null>(null)`; `onFollowed` đặt khoá và một `setTimeout(() => setMoved(null), MOVED_MS)` (huỷ hẹn cũ; huỷ khi unmount); `CardView` nhận `moved={moved !== null && Object.is(moved.key, card.key)}`.
- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban`, rồi `unit-react18` (hai test VT1 bỏ qua); `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/Kanban.tsx src/components/kanban/use-card-focus.ts src/components/kanban/parts/Card.tsx src/components/kanban/parts/Column.tsx src/components/kanban/Kanban.move.test.tsx docs/superpowers/specs/2026-12-11-h2d-glass-ui-phase-9-design.md
git commit -m "feat(kanban): the move keys, the focus that follows a moved card, and its flash; the focus survives a view transition

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: `parts/MoveMenu.tsx`

**Files:**
- Create: `src/components/kanban/parts/MoveMenu.tsx`, `src/components/kanban/Kanban.menu.test.tsx`
- Modify: `src/components/kanban/Kanban.tsx` (state menu, Shift+F10, ContextMenu, `onClick`, `onContextMenu` ở gốc), `parts/Card.tsx` (cờ `menuControls`), `kanban-dom.ts` (nếu cần tìm tay cầm theo vị trí)

**Interfaces:**
- Consumes: `menuState`, `moveWithin`, `moveToColumn`, `MenuState`, `CardAt` (Task 3); `perform` (Task 5); `MenuTreeContext`, `MenuPanel`, `MenuLabel`, `MenuRadioGroup`, `MenuRadioItem`, `MenuSeparator`, `MenuItem`, `MenuShortcut` (`src/components/menu`); `RadioMarkContext` (Task 1); `ArrowIcon`, `ChevronIcon`; `isMenuKey`. Khuôn: `src/components/data-grid/parts/RowMenu.tsx`.
- Produces:
  - `MoveMenu(props: { id: string; anchor: HTMLElement | null; open: boolean; name: string; state: MenuState | null; labels: KanbanLabels; onChoose: (choice: { column: number } | { step: -1 | 1 | 'top' | 'bottom' }) => void; onClose: () => void }): ReactElement` (vẽ `MenuPanel` khi đóng cũng có, rỗng; `className="flg-kanban-menu"`, `aria-label={labels.moveCard(name)}`, `side="bottom"`, `align="start"`, `offset={4}`, focus vào mục bật đầu tiên).
  - `CardView` thêm `menuControls: string | undefined` (id của menu khi menu của thẻ đó mở: `aria-expanded="true"` và `aria-controls`).

- [ ] **Step 1: Viết test** (`Kanban.menu.test.tsx`, khung `showPopover`/`hidePopover`/`:popover-open` giả như `DataGrid.row-reorder.test.tsx` dòng 36–66):
  - `'opens from the handle, from Shift+F10 and from the ContextMenu key'`: click tay cầm `n1` → menu mở (`role="menu"`, tên `'Move Gia hạn hợp đồng 2027'`), tay cầm `aria-expanded="true"`, `aria-controls` = id menu; click lần nữa → đóng (Claude chốt 7); click tay cầm `n2` khi menu của `n1` mở → menu của `n2`; `Enter` trên tay cầm (focus bằng code) → mở; Shift+F10 và `ContextMenu` trên liên kết `n1` → mở, `keydown` bị huỷ; Shift+F10 trên `w1` khoá → câu `cardLocked`, không menu.
  - `'cancels the contextmenu that follows the menu key, and only that one'` (Claude chốt 16): Shift+F10 rồi `contextmenu` trên liên kết `n1` → `defaultPrevented`; `contextmenu` không có phím trước → không huỷ.
  - `'lists the columns with a check on the current one'`: `MenuLabel` `'Move to'`; năm `menuitemradio` theo thứ tự cột; Đàm phán `aria-checked="true"` và một `svg` trong `.flg-menu-item-icon`; Tiềm năng (`canMove` từ chối) `aria-disabled="true"` với `.flg-menu-shortcut` `'Not allowed'`; Tiếp cận có Kbd `mod+shift+left`, Chốt thắng `mod+shift+right`; `separator`; bốn `menuitem` `'Move up'`, `'Move down'`, `'Move to top'`, `'Move to bottom'` với Kbd `mod+shift+up`, `mod+shift+down` ở hai mục đầu; trên `n1` "Move up" và "Move to top" `aria-disabled`; `order="sorted"` → không vạch, không bốn mục; `canMove` gọi đúng một lần cho mỗi cột khác khi mở.
  - `'moves the card and closes'`: chọn Chốt thắng → `onCardMove` một lần (như `Ctrl+Shift+→`), câu đọc, menu đóng, focus ở `n1` trong Chốt thắng, `data-moved`; chọn "Move to bottom" → `to.index: 3`; chọn Đàm phán (cột hiện tại) → chỉ đóng, không gọi, focus ở điểm focus `n1`; Esc → đóng, focus ở điểm focus `n1` (không ở tay cầm); (Claude chốt 22) `answer: 'never'`, chọn Chốt thắng → menu đóng, `document.activeElement` là liên kết `n1` ở chỗ cũ (không `<body>`), không `data-moved`; chọn Chốt thua (thu gọn) với `answer: 'now'` → focus ở nút dải của Chốt thua.
  - `'closes when its card leaves, when the board stops moving cards'`: ứng dụng gỡ `n1` → menu đóng; bỏ `onCardMove` → menu đóng, không tay cầm.
  - **Review Focus 5** `'disables a column whose canMove throws'`: `canMove` ném với Tiềm năng → mục tắt `'Not allowed'`, một W21, menu vẫn mở.
  - **Review Focus 4** `'keeps the menu of each board to itself'`: hai `MovingBoard`; mở menu ở bảng 1 → bảng 2 không có tay cầm nào `aria-expanded="true"`, menu của bảng 2 đóng.
  - `'renders only the card whose menu opens'`: đếm render như test §3.12 của A → mở và đóng menu render lại đúng thẻ `n1`.
  - `'writes a closed, empty menu into the server HTML'` (§3.9): `renderToString` → một `.flg-kanban-menu` đóng, không mục nào; mọi tay cầm `aria-expanded="false"`, không `aria-controls`.
- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban/Kanban.menu.test.tsx`. Expected: FAIL (chưa có menu).
- [ ] **Step 3: Viết.** State menu ở `Kanban`: `{ key, at, state: MenuState, signature } | null`; mở: `menuState(board, at, askOf(canMove, devWarn))`; ở mỗi render, dấu bố cục đổi mà thẻ còn → tính lại `at` và `state`; thẻ không còn, bảng hết dời được, hay đang kéo (Task 11) → đóng. Shift+F10/ContextMenu (`isMenuKey`) trên điểm focus của thẻ: khoá → câu `cardLocked` (một lần mỗi lần nhấn); thẻ không dời được khác → không làm gì; không thì mở, `preventDefault()`, đặt cờ `contextmenu` (Claude chốt 16). Mục chọn: cột → `perform({ kind: 'move', move: moveToColumn(…) }, …, false, 'keys')` (cột hiện tại → đóng); bước → `perform(moveWithin(…), …)`; menu đóng (chọn, Esc, bấm ra ngoài) trả focus qua `restoreFocusTo` đọc sau commit (Claude chốt 22): điểm focus của thẻ theo khoá ở chỗ nó đang đứng, hay nút dải của cột của nó khi cột đó thu gọn; không bao giờ là tay cầm. Bước theo của Task 5 chạy sau đó trong cùng commit (focus đã ở thẻ, nên nó theo và bật dải). `MoveMenu` bọc `MenuRadioGroup` trong `<RadioMarkContext.Provider value="check">`; `MenuItem` `icon` là `ArrowIcon` (`direction="up"`/`"down"`) cho Lên/Xuống, `ChevronIcon` (`"up"`/`"down"`) cho Lên đầu/Xuống cuối, như `RowMenu`.
- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban`, rồi `unit-react18`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/parts/MoveMenu.tsx src/components/kanban/Kanban.tsx src/components/kanban/parts/Card.tsx src/components/kanban/kanban-dom.ts src/components/kanban/Kanban.menu.test.tsx
git commit -m "feat(kanban): the move menu, from the handle, Shift+F10 and the ContextMenu key

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: Tương phản: chín check của B, dòng 48–49, nhãn của dòng 2 và 14

**Files:**
- Modify: `scripts/lib/contrast.ts` (`CHECKS` sau `'kanban-card-rating'`; đo sau khối thẻ Kanban dòng 856–891; P7.1: dòng 535–536), `scripts/contrast-exceptions.ts` (`D[2]`, `D[14]`, `D[48]`, `D[49]`, `KNOWN_EXCEPTIONS`)
- Test: `scripts/lib/contrast.test.ts` (thêm; dòng `e.row > 47`), `src/docs/ExceptionTable.test.tsx` (47 → 49)

**Interfaces:**
- Consumes: `composite`, `color`, `badgesOnRows`, `textOnRows` của `contrast.ts`; `cardBg` (dòng 537).
- Produces: chín check `kanban-touch-handle`, `kanban-card-moved-text-muted`, `kanban-card-moved-badge`, `kanban-target-text-muted`, `kanban-target-badge`, `kanban-target-outline`, `kanban-slot-edge`, `kanban-refusal-label`, `kanban-refusal-icon`; dòng 48, 49.

- [ ] **Step 1: Viết test** (`contrast.test.ts`, `describe('moving the cards of a Kanban (spec phase 9 §4.4)')`, cùng khuôn với khối thẻ dòng 1366):

```ts
it.each([
  ['kanban-touch-handle', 3, [5.93, 5.67, 6.07, 7.81]],
  ['kanban-card-moved-text-muted', 4.5, [6.09, 6.13, 7.65, 10.43]],
  ['kanban-card-moved-badge', 4.5, [4.01, 5.84, 4.94, 7.31]],
  ['kanban-target-text-muted', 4.5, [4.63, 3.86, 7.65, 10.43]],
  ['kanban-target-badge', 4.5, [3.13, 3.52, 4.94, 7.31]],
  ['kanban-target-outline', 3, [2.77, 2.15, 6.07, 7.42]],
  ['kanban-slot-edge', 3, [2.59, 2.06, 5.49, 6.6]],
  ['kanban-refusal-label', 4.5, [14.61, 13.77, 14.94, 14.23]],
  ['kanban-refusal-icon', 3, [7.98, 13.05, 8.16, 13.48]],
] as const)('measures %s', /* như khối dòng 1378–1386 */);
```

  `'records rows 48 and 49'`: `KNOWN_EXCEPTIONS` dòng 48 là `[['kanban-card-moved-badge', 'light', 4.01], ['kanban-target-text-muted', 'dark', 3.86], ['kanban-target-badge', 'light', 3.13], ['kanban-target-badge', 'dark', 3.52]]`, dòng 49 là `[['kanban-target-outline', 'light', 2.77], ['kanban-target-outline', 'dark', 2.15], ['kanban-slot-edge', 'light', 2.59], ['kanban-slot-edge', 'dark', 2.06]]`; `evaluate(…).findings` `[]`. Dòng có sẵn `e.row > 47` thành `e.row > 49`. `d(2)` chứa `'the handle of a card of a Kanban'`, `d(14)` chứa `'the 2px outline of a column or a strip of a Kanban that a card is dragged over'`. `ExceptionTable.test.tsx`: 49 dòng; `'48'` vào danh sách 1.4.3, `'49'` vào 1.4.11.
- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/contrast.test.ts`; unit `src/docs/ExceptionTable.test.tsx`. Expected: FAIL (check chưa có).
- [ ] **Step 3: Viết.** Nền (§4.4): nền thẻ `cardBg`; dải "vừa dời" `accent-solid` 16% trên `cardBg`; nền cột đích `accent-solid` 9% trên mỗi bề mặt tham chiếu; nền khe 7% trên nền cột đích. `prefers-contrast: more`: dải và nền cột đích bị bỏ (đo trên `cardBg`, trên bề mặt), nền khe còn (7% trên bề mặt). `kanban-target-outline` là min của viền so với nền cột đích và so với bề mặt; `kanban-slot-edge` là min so với nền khe và nền cột đích; `kanban-touch-handle` là `text-muted` trên `control-track` trên `cardBg` so với `control-track` trên `cardBg`; nhãn không nhận trên `glass-tint-solid`. Mô tả (tiếng Anh, theo §4.4):
  - `D[48]`: `'Text on the accent washes of moving a card of a Kanban: the text of a Badge on the "just moved" strip (`--flg-accent-solid` at 16% over the card, for about a second); on the wash of the target column during a drag (`--flg-accent-solid` at 9% over the surface), the muted text and the text of a Badge'`, `criterion: '1.4.3'`.
  - `D[49]`: `'The marks of the drop place of a Kanban during a drag: the 2px `--flg-accent-solid` outline of the target column or strip against its 9% wash (against the surface: row 14), and the 1.5px dashed edge of the slot against the slot (7%) and against the wash of the target column'`, `criterion: '1.4.11'`.
  - `D[2]` thêm `', the handle of a card of a Kanban'` sau `'the strip of a collapsed column'`; `D[14]` thêm `', and the 2px outline of a column or a strip of a Kanban that a card is dragged over'` sau `'the current card of a Kanban'`. Dòng 6, 12, 19, 37: không vị trí mới của B (§4.4 bảng "mở rộng" không ghi; dòng 37 đã nói "in a menu"). P7.1: gói lại chú thích dòng 535–536.
- [ ] **Step 4: Chạy, thấy qua.** Run: như Step 2; `pnpm check:contrast`. Expected: PASS, "Contrast check passed." với dòng 48, 49 là known exceptions.
- [ ] **Step 5: Commit**

```bash
git add scripts/lib/contrast.ts scripts/contrast-exceptions.ts scripts/lib/contrast.test.ts src/docs/ExceptionTable.test.tsx
git commit -m "test(contrast): the pairs of moving Kanban cards, and rows 48 and 49

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Hình B1: tay cầm, dải "vừa dời", menu dời; năm story giao diện

**Files:**
- Modify: `src/styles/components/kanban.css`, `src/styles/preferences.css`, `scripts/check-dist-css.ts` (sau `'flg-kanban-card-content'`), `src/components/kanban/Kanban.stories.tsx` (`VI`, năm story, P8.2)
- Test: `src/styles/forced-colors.test.ts` (chạy, không sửa)

**Interfaces:**
- Consumes: DOM của Task 4–6; `withoutHover` (Task 1); `holdTimeouts` (`.storybook/clock.ts`); `onPlatform`.
- Produces: story `components-kanban--kanban-card-states`, `--kanban-card-touch`, `--kanban-moved`, `--kanban-move-menu`, `--kanban-phone-menu`; `VI` có khoá B.

- [ ] **Step 1: Viết story** (bảng dời được: `MovingBoard` của story = state + `applyMove`, `vi`):
  1. `KanbanCardStates` (KC1 (b) (c) (d)), `tags: ['visual-after-play']`, khung 300: cột Đàm phán `n1`–`n4`, `n3` `current`, `n1` có `data-visual-hover`. Play: liên kết `n2` `.focus({ focusVisible: true })`; kiểm tay cầm `n2` 20 × 24, cách mép trên 5 và mép phải 5 của thẻ (±0.5), `svg` 8 × 14, `opacity` `'1'`; tay cầm `n4` `opacity` `'0'`; tiêu đề `paddingRight` `'16px'`.
  2. `KanbanCardTouch` (KC1 (g)), `beforeEach: [withoutHover('flg-kanban')]`, khung 300: cột Đàm phán `count={4}` chỉ `n1`. Play: tay cầm 28 × 28, cách mép trên 4 và mép phải 4, `opacity` `'1'`; tiêu đề `paddingRight` `'28px'`.
  3. `KanbanMoved` (KD1 (e)), `tags: ['visual-after-play', 'reduced-motion']`, `beforeEach: [onPlatform('other'), hold.beforeEach]` với `hold = holdTimeouts(MOVED_MS)` (1000): Đàm phán, Chốt thắng, `columnWidth={272}`. Play: liên kết `n1` focus, `hold.arm()`, `Ctrl+Shift+→`; `waitFor` `li[data-moved]` là thẻ đầu Chốt thắng; `hold.held()` `[1000]`; `document.activeElement` là liên kết của nó.
  4. `KanbanMoveMenu` (KD1 (f)), `tags: ['viewport-1440x720', 'visual-after-play']`: năm cột của KB1, `canMove` từ chối Tiềm năng với `false`, `columnWidth={272}`, khung `minHeight` đủ chỗ cho menu. Play: click tay cầm `n1` (chuột thật); `waitFor` menu mở; `data-visual-hover` lên mục Chốt thắng; kiểm menu rộng ≥ 250 (`min-width`), đáy menu ≤ đáy khung (sân khấu chứa menu), mục Đàm phán có `svg` ✓.
  5. `KanbanPhoneMenu` (KM1 (c)), `tags: ['viewport-360x640']`, `beforeEach: [withoutHover('flg-kanban')]` (Claude chốt 18), `parameters: { stage: 'page' }`: khung của `KanbanPhone` (Plan A) với bảng dời được. Play: Đàm phán hít giữa như `KanbanPhone`; chạm tay cầm `n1` (click); `waitFor` menu; `data-visual-hover` lên Chốt thắng; đáy menu ≤ 640.
  - P8.2: play của `KanbanCardsHrm` thêm: hàng meta cao ≥ 24, Rating `sm` của `h1` nằm trong hàng meta, Avatar 24 × 24.
- [ ] **Step 2: Chạy, thấy fail.** Run: `storybook-light` `chromium` `src/components/kanban`. Expected: năm story mới FAIL ở kiểm cỡ đầu tiên (tay cầm chưa có cỡ).
- [ ] **Step 3: CSS.** `SHIPPED_CLASSES` thêm `'flg-kanban-handle'`, `'flg-kanban-menu'`; `pnpm build && pnpm check:dist-css` FAIL. Rồi `kanban.css` (giá trị §4.3, KC1 `.mk-c1-h`, KD1 `.mk-g[aria-expanded=true]`, `.mk-flash`, `.mk-menu1`):
  - Tay cầm `button.flg-kanban-handle` đúng §4.3 (absolute 5/5, 20 × 24, `--flg-radius-xs`, `--flg-text-muted`, `cursor: grab; touch-action: none; -webkit-touch-callout: none`, `opacity: 0`, `z-index: 1`); hiện khi `@media (hover: hover)` thẻ dưới con trỏ, khi thẻ `:focus-within`, khi `[aria-expanded='true']` (nền `--flg-control-track`, màu `--flg-text`); `:focus-visible` có vòng chuẩn của nút (như `IconButton`). `@media (hover: none)`: luôn hiện, 4/4, 28 × 28, `--flg-radius-md`, nền `--flg-control-track`, `::before { content: ''; position: absolute; inset: -6px }`; tiêu đề của thẻ có tay cầm `padding-right: 28px`.
  - Thẻ dời được: trỏ như thẻ bấm được (`:is([data-interactive], [data-movable])`); `[data-movable]:not([data-interactive])` `cursor: grab`; `li.flg-kanban-card:focus-visible` có cùng vòng focus của A (bộ chọn `:has(…)` của A thêm `li:focus-visible`), `outline: none` mặc định.
  - Dải "vừa dời": `.flg-kanban-card[data-moved]::before { background: color-mix(in srgb, var(--flg-accent-solid) 16%, transparent); transition: none }`.
  - Menu: `.flg-menu.flg-kanban-menu { min-width: 250px }`; chữ "Not allowed" là `MenuShortcut` có sẵn (xs, muted).
  - `preferences.css`: giảm chuyển động (sau quy tắc InlineEdit, chú thích §3.10): `.flg-kanban-card[data-moved]::before { background: none }`; contrast-more (chú thích §4.4): cùng quy tắc; forced colors (§4.5): `.flg-kanban-handle { color: ButtonText }`, `@media (hover: none)` `.flg-kanban-handle { border: 1px solid ButtonText; background: ButtonFace }`, `.flg-kanban-handle[aria-expanded='true'] { background: Highlight; color: HighlightText }`, dải "vừa dời" `background: none`.
- [ ] **Step 4: Chạy, thấy qua.** Run: `pnpm build && pnpm check:dist-css`; unit `src/styles`; sáu lần chạy story `src/components/kanban`; `pnpm lint && pnpm format:check && pnpm build-storybook`. Expected: PASS, cả axe (`button-name` của tay cầm, `aria-allowed-attr`, `aria-valid-attr-value` của `aria-controls` khi menu mở và khi đóng).
- [ ] **Step 5: Commit**

```bash
git add src/styles/components/kanban.css src/styles/preferences.css scripts/check-dist-css.ts src/components/kanban/Kanban.stories.tsx
git commit -m "feat(kanban): the looks of the handle, the moved flash and the move menu, and their stories

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 9: Bốn story hành vi của B1

**Files:**
- Modify: `src/components/kanban/Kanban.stories.tsx`

**Interfaces:**
- Consumes: Task 4–8; `realUserEventFor` (`.storybook/real-input.ts`, thất bại rõ ở CI khi thiếu con trỏ thật); `onPlatform`.
- Produces: story `no-visual` `components-kanban--kanban-key-moves`, `--kanban-move-menu-keys`, `--kanban-app-refuses`, `--kanban-async-answer`.

- [ ] **Step 1: Viết story** (bảng của "Đọc mockup", vùng live đọc qua `textContent` sau `waitFor`; mỗi story trong một `<main>`, nút điều khiển trong `<nav aria-label="Story">`):
  1. `KanbanKeyMoves`, `beforeEach: [onPlatform('other')]`: mọi ca của §3.5 với ứng dụng nhận ngay: ↑ ↓ trong cột, mép, ← → giữ chỗ và kẹp, sang cột trống, đang tải, thu gọn (focus ở dải), thẻ khoá, cột không nhận với lý do (câu `cannotMove`), bảng `sorted` (câu `orderSorted`); focus và `data-moved` theo sau; giữ phím (`repeat`) dời tiếp; phím có Alt không dời. **Bước VT1** (chỉ nơi có `document.startViewTransition`; nơi khác `console.info` rồi bỏ bước này): bảng thứ hai trong `<ViewTransition>`, `onCardMove` gọi `startTransition`; thêm một `FontFace` mới (`url` không tồn tại, có `?${Date.now()}`) dùng cho tiêu đề của thẻ ở chỗ mới; một `MutationObserver` của story ghi `document.activeElement` trong microtask đầu sau lần đổi DOM; `Ctrl+Shift+→` → bản ghi là `<body>` (Chromium: thứ tự đã tái hiện; engine khác chỉ assert kết quả), rồi `waitFor` focus ở thẻ tại chỗ mới.
  2. `KanbanMoveMenuKeys`: Shift+F10 và `ContextMenu` trên điểm focus mở menu (focus ở mục bật đầu tiên); `contextmenu` của phím đó bị huỷ, chuột phải thật thì không (`defaultPrevented` `false` qua listener của story); `Enter` trên tay cầm (focus bằng code) mở; mũi tên trong menu bỏ qua mục tắt; chọn "Xuống cuối" dời và đóng, focus theo thẻ; Esc trả focus về điểm focus; Tab không vào tay cầm. Play kết thúc với menu **đang mở** (§7 lớp 3: axe chạy khi menu mở).
  3. `KanbanAppRefuses`: `answer: 'never'`: `Ctrl+Shift+→` và mục menu → câu đọc vẫn có, focus ở nguyên, không `data-moved`; một commit sau của ứng dụng không kéo focus đi.
  4. `KanbanAsyncAnswer`: ứng dụng đổi dữ liệu sau `await` 300 ms, và đổi `summary` ở 100 ms (Review Focus 3): focus theo thẻ khi dữ liệu tới, `data-moved` có.
- [ ] **Step 2: Chạy, thấy fail.** Trước khi có đủ code thì không có gì để đỏ (Task 4–8 đã xong); làm đỏ có chủ đích: tạm bỏ `followMove` trong `perform` → `KanbanKeyMoves` và `KanbanAsyncAnswer` FAIL; tạm bỏ cờ `inCommit` → bước VT1 FAIL ở Chromium; khôi phục. Ghi vào ledger.
- [ ] **Step 3: Viết.** Story chỉ dùng API công khai và helper của `.storybook/`; không sửa code thư viện trừ khi một story chỉ ra lỗi thật (ghi vào ledger, sửa ở file của task sở hữu, test unit kèm theo).
- [ ] **Step 4: Chạy, thấy qua.** Run: sáu lần chạy story `src/components/kanban`. Expected: PASS ở cả ba engine, cả axe khi menu mở. Thấy flake `KanbanCollapse` ở WebKit thì theo "Món mang theo".
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/Kanban.stories.tsx
git commit -m "test(kanban): the move keys, the move menu, a refusal and a late answer in real browsers

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

**——— Hết B1. Nếu tách: B1 thêm các bước của Task 15 cho phần của nó (bảng props, `labels`, "Moving cards" trừ kéo, Accessibility phím và menu, DOC1, size-limit); B2 bắt đầu ở Task 10. ———**

### Task 10: `kanban-drop.ts`

**Files:**
- Create: `src/components/kanban/kanban-drop.ts`, `src/components/kanban/kanban-drop.test.ts`

**Interfaces:**
- Consumes: `Board`, `CardAt`, `moveTo` (Task 3); `columnSections`, `cardItems` (`kanban-dom.ts`).
- Produces:

```ts
export const SLOT_HYSTERESIS = 8;
export interface DropCard { key: KanbanKey; top: number; height: number } // offsetTop/offsetHeight in the <ol>
export interface DropColumn {
  index: number; key: KanbanKey; kind: 'open' | 'strip' | 'loading';
  left: number; right: number;   // client x at measure
  headHeight: number;            // offsetHeight of the column's head: the top of its refusal layer
  listTop: number; scrollTop: number; gap: number; overflows: boolean;
  cards: DropCard[];             // DOM order, the dragged card included
}
export interface DropLayout {
  box: { left: number; top: number; right: number; bottom: number }; // the scroller, client, at measure
  scrollLeft: number; columns: DropColumn[];
  from: CardAt & { height: number; width: number; grabX: number; grabY: number };
  signature: string;
}
export interface DropScroll { scrollLeft: number; scrollTops: readonly number[]; dx: number; dy: number }
export type DropTarget =
  | { kind: 'slot'; column: number; index: number }
  | { kind: 'column'; column: number }
  | { kind: 'strip'; column: number }
  | { kind: 'refused'; column: number };
export function measureBoard(root: HTMLElement, board: Board, from: CardAt, pointer: { x: number; y: number }): DropLayout;
export function columnAt(layout: DropLayout, scroll: DropScroll, x: number, y: number, current: number | null): number | null;
export function slotAt(column: DropColumn, y: number, current: number | null, dragged: { card: number; height: number } | null): number;
export function slotTop(column: DropColumn, index: number, dragged: { card: number; height: number } | null): number;
export function shiftsFor(layout: DropLayout, target: DropTarget | null): number[][];
export function targetAt(board: Board, layout: DropLayout, scroll: DropScroll, x: number, y: number, previous: DropTarget | null, refused: ReadonlySet<number>): DropTarget | null;
export function targetMove(board: Board, from: CardAt, target: DropTarget | null): KanbanCardMove | null;
```

- [ ] **Step 1: Viết test** (`DropLayout` dựng tay, không DOM: cột 0 ở x 0–272, cột 1 ở 284–556, cột 2 là dải 568–612; thẻ cao 88, `gap` 8, `listTop` 100, `scrollTop` 0; `scroll` không cuộn trừ chỗ ghi):
  - `columnAt`: x 100 → 0; x 300 → 1; khe 272–284 với `current` 0 → 0, với `current` 1 → 1, với `current` `null` → x 275 → 0, x 281 → 1; x 700 (sau cột cuối) → `null`; y ngoài `box` → `null`; `scrollLeft` 100 → x 200 là cột 1; `dx: -50` (gốc dịch trái) → x 250 là cột 1.
  - `slotAt` (kéo thẻ 1 của cột 0, `dragged = { card: 1, height: 88 }`, bố cục đã khép: điểm giữa của thẻ còn lại 44, 140, 236): y 30 → 0; y 100 → 1; y 200 → 2; y 300 → 3; trễ: `current` 1, y 147 (|y − 140| ≤ 8) → 1; y 149 → 2; `current` 2, y 133 → 2; y 131 → 1; cột khác (`dragged` `null`): y 30 → 0, sau thẻ cuối → số thẻ; cột trống → 0; thẻ được kéo là thẻ đầu (`card: 0`) và thẻ cuối (`card: 3`) của cột (§7 lớp 1): điểm giữa đã khép vẫn là 44, 140, 236, y 300 → 3, y 30 → 0.
  - `slotTop`: chỉ số 0 → 0; 1 → 96 (đã khép); ở cuối → đáy thẻ cuối + `gap`; cột trống → 0.
  - `shiftsFor`: đích là khe 0 của cột 1 → cột 0: thẻ sau thẻ được kéo `-96`, cột 1: mọi thẻ `+96`; khe 2 của chính cột 0 (thẻ 1 kéo xuống) → thẻ 2 `-96`, thẻ 3 `0` (khép rồi mở lại sau thẻ 2); `null` hay `refused` → mọi độ dịch `0` (khe về chỗ cũ, §3.4 mục 5).
  - `targetAt`: cột trong `refused` → `refused`; dải → `strip`; cột đang tải → `column`; bảng `sorted`: cột khác → `column`, cột của thẻ → `null`; còn lại → `slot`.
  - `targetMove`: khe đúng chỗ cũ (cùng cột, `index === from.card`) → `null`; `refused`, `null` → `null`; khe 3 của cột 0 khi kéo thẻ 1 xuống → `to.index: 3`, `after: 'a3'`, `before: null` (không bao giờ là chính thẻ); dải → `index: 0`, hai khoá `null`; bảng `sorted` → `index: 0`.
  - `measureBoard` (DOM giả của jsdom, `offsetTop`/`offsetHeight`/`getBoundingClientRect` giả): đọc đúng số; thẻ được kéo có `grabX`, `grabY` = con trỏ trừ góc của thẻ; `signature` = `layoutSignature(board)`.
- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban/kanban-drop.test.ts`. Expected: FAIL (module chưa có).
- [ ] **Step 3: Viết.** Toạ độ "bây giờ": trái của cột = `left − (scroll.scrollLeft − layout.scrollLeft) + scroll.dx`; đỉnh `<ol>` = `listTop − (scrollTops[i] − scrollTop) + scroll.dy`; y trong danh sách = điểm giữa của thẻ nổi (`y − grabY + height / 2`) trừ đỉnh `<ol>` (Claude chốt 12). `slotAt` tìm nhị phân trên điểm giữa đã khép. `columnAt`:

```ts
const at = (c: DropColumn) => [c.left - shiftX, c.right - shiftX] as const; // shiftX = scroll.scrollLeft - layout.scrollLeft - scroll.dx
if (x < box.left || x > box.right || y < box.top || y > box.bottom) return null; // box moved by dx, dy
for (let i = 0; i < columns.length; i += 1) {
  const [left, right] = at(columns[i]!);
  if (x < left) {
    if (i === 0) return 0;
    const [, before] = at(columns[i - 1]!);
    if (current === i - 1 || current === i) return current; // in the gap: keep the target
    return x - before <= left - x ? i - 1 : i;
  }
  if (x <= right) return i;
}
return null; // after the last column
```

  `slotAt` với hysteresis:

```ts
// Middles of the cards as they stand with the dragged card out of its column (closed layout).
const middles = closedCards(column, dragged).map((card) => card.top + card.height / 2);
let r = 0; // binary search: the number of middles above y
for (let lo = 0, hi = middles.length; lo < hi; ) {
  const mid = (lo + hi) >> 1;
  if (middles[mid]! < y) { r = mid + 1; lo = mid + 1; } else hi = mid;
}
if (current !== null && Math.abs(r - current) === 1) {
  const between = middles[Math.min(r, current)]!;
  if (Math.abs(y - between) <= SLOT_HYSTERESIS) return current;
}
return r;
```

  `closedCards`: bỏ thẻ được kéo, mọi thẻ sau nó lên `height + gap`. `shiftsFor`: đích `null` hay `refused` được tính như khe ở chỗ cũ (`{ kind: 'slot', column: from.column, index: from.card }`); cột của thẻ: thẻ sau nó `-(height + gap)`; đích `slot` ở cột `c`, chỉ số `s`: thẻ (không tính thẻ được kéo) có chỉ số đã khép `≥ s` cộng `height + gap` của cột `c`; dải và cột cả cột (`column`) chỉ khép cột nguồn. `targetMove` gọi `moveTo` của Task 3.
- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/kanban-drop.ts src/components/kanban/kanban-drop.test.ts
git commit -m "feat(kanban): where a dragged card would land, as pure functions with an 8px hysteresis

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 11: `use-kanban-drag.ts`: phiên kéo

**Files:**
- Create: `src/components/kanban/use-kanban-drag.ts`, `src/components/kanban/Kanban.drag.test.tsx`
- Modify: `src/components/kanban/Kanban.tsx` (gốc: `onPointerDown`, `data-dragging`, popover, bỏ phím và đóng menu khi kéo), `parts/Column.tsx` (khe, lớp không nhận; P4.6 dòng 104), `parts/Strip.tsx` (`span.flg-kanban-strip-slot`), `kanban-dom.ts` (nếu cần tìm khe, lớp không nhận theo vị trí)

**Interfaces:**
- Consumes: `usePointerDrag` (ngưỡng 4, `cancelOnEscape: true`, không `click` sau khi kéo); `measureBoard`, `targetAt`, `shiftsFor`, `slotTop`, `targetMove` (Task 10); `askOf`, `Ask` (Task 3); `perform` (Task 5); `cardOf`, `handleOf`, `appControlAt`, `focusPointOf`; `layoutSignature`.
- Produces:

```ts
export interface KanbanDragOptions {
  rootRef: RefObject<HTMLDivElement | null>;
  popoverRef: RefObject<HTMLDivElement | null>;
  board: Board;                       // this render's; read through a ref
  canMove: KanbanCanMove | undefined; // read through a ref when a drag starts
  labels: KanbanLabels;
  onDrop: (move: KanbanCardMove, at: CardAt) => void; // the board's perform(…, 'drop')
}
export function useKanbanDrag(options: KanbanDragOptions): {
  dragging: boolean;
  onPointerDown: (event: ReactPointerEvent<HTMLDivElement>) => void;
};
```

  DOM mới (chỉ bảng dời được, có trong HTML của server, đóng hay ẩn): `li.flg-kanban-slot[aria-hidden="true"]` cuối mỗi `<ol>` của cột mở; `div.flg-kanban-refusal[aria-hidden="true"] > span.flg-kanban-refusal-label` (`BanIcon` 14px, chữ ở `data-reason`) sau thân cột; `span.flg-kanban-strip-slot` đầu nút của dải, trước icon; `div.flg-kanban-drag` (Claude chốt 10). Thuộc tính lúc kéo: gốc `data-dragging`; `<li>` nguồn `data-dragging-source`; `<html data-flg-kanban-cursor="grabbing" | "not-allowed">`; `<section>` `data-drop="target" | "refused"`; khe `data-active` và `style.top`, `style.height`; thẻ `--flg-kanban-shift`.

- [ ] **Step 1: Viết test** (`Kanban.drag.test.tsx`, khung của `DataGrid.row-reorder.test.tsx` dòng 22–117: `requestAnimationFrame` chạy tay, `showPopover` giả, bố cục giả: cột 272 cách 12 từ x 0, `<ol>` ở y 100, thẻ cao 88 cách 8; `pointer(type, id, from)` như story DataGridColumns):
  - `'starts after 4px with a mouse anywhere on the card, and with a finger only on the handle'`: chuột trên dòng phụ di 3px → không `data-dragging`; 5px → gốc `data-dragging`, nguồn `data-dragging-source`, `<html>` `data-flg-kanban-cursor="grabbing"`, popover hiện với một bản sao; bút như chuột; ngón tay trên dòng phụ di 20px → không gì; ngón tay trên tay cầm 5px → kéo; trên một `button` của ứng dụng trong thẻ → không kéo; thẻ khoá, thẻ trùng khoá, bảng chỉ đọc → không kéo.
  - `'measures once, and only after a scroll'`: spy `getBoundingClientRect`, `offsetTop`, `offsetHeight` → sau lần bắt đầu, hai mươi lần `pointermove` qua ba cột (chạy khung hình) không đọc lần nào; một `scroll` trên thân cột → đọc lại `scrollTop` (không đọc `offsetTop`).
  - `'renders once when it starts and once when it ends'`: đếm render của gốc và của mọi `CardView` → bắt đầu: gốc 1, thẻ 0; di qua mọi cột: 0; thả: gốc 1 (cộng render của ứng dụng), thẻ chỉ những thẻ mà dữ liệu đổi.
  - `'opens the slot between two cards, and moves the cards out of its way'`: giữ thẻ `n1` trên Chốt thắng giữa `w1` và `w2` → khe của Chốt thắng `data-active`, `top` `'96px'`, `height` `'88px'`; `w2` `--flg-kanban-shift` `'96px'`; thẻ sau `n1` ở Đàm phán `'-96px'`; `section` Chốt thắng `data-drop="target"`; đổi đích thì gỡ độ dịch của thẻ không còn dịch (`style.getPropertyValue` rỗng).
  - `'lights a refusing column with its reason'`: `canMove` trả `'Cần lý do'` cho Tiềm năng → giữ trên đó: `data-drop="refused"`, nhãn `data-reason="Cần lý do"`, `<html>` `"not-allowed"`, không khe; `false` → `data-reason` là `labels.cannotDrop`; `canMove` gọi một lần mỗi cột khác lúc bắt đầu, không lần nào sau đó.
  - `'lights a strip and a sorted column without a slot'`: dải → `data-drop="target"` trên section của dải, `.flg-kanban-strip-slot` hiện qua CSS (assert thuộc tính); bảng `sorted` → cả cột `data-drop="target"`, không khe `data-active`; cột của chính thẻ ở bảng `sorted` → không đích.
  - `'drops: calls onCardMove once, says it, and follows'`: thả trên khe giữa `w1` và `w2` → `onCardMove` một lần `{ card: 'n1', from: { column: 'negotiation', index: 0 }, to: { column: 'won', index: 1, after: 'w1', before: 'w2' } }`, câu `cardMoved`, focus ở `n1` mới (không cuộn), không `data-moved`.
  - `'moves nothing when dropped where it was, outside, on a refusal, or cancelled'`: con trỏ ngoài mọi cột hay trên cột không nhận → khe của Đàm phán `data-active` ở chỗ cũ (`top` `'0px'` với `n1`), không thẻ nào của Đàm phán có độ dịch (§3.4 mục 5); thả ở mỗi ca → không gọi; Esc, `pointercancel`, `lostpointercapture` → không gọi.
  - `'tears everything down on every end'` (thả, Esc, `pointercancel`, thẻ biến khỏi dữ liệu, `onCardMove` bị bỏ, gỡ bảng): không `data-dragging`, `data-dragging-source`, `data-drop`, `data-flg-kanban-cursor`, khe `data-active`, `--flg-kanban-shift` nào; popover ẩn và rỗng; không listener `scroll` còn lại (spy `removeEventListener`). Thẻ biến mất, `onCardMove` bị bỏ, gỡ bảng → không gọi gì, không bay.
  - **Mục popover:** `'keeps the floating card out of the scroll boxes, and asks them for no look'`: popover là `:scope > .flg-kanban-drag` của gốc; một `MutationObserver` của test trên vùng cuộn với đúng tuỳ chọn của `use-scroll-edges.ts` (`childList`, `subtree`, `attributes`, `attributeFilter: [...TABBABLE_KIND_ATTRIBUTES]`) ghi **0** bản ghi từ lúc bắt đầu tới ngay trước lúc thả; bản sao của một thẻ trơn không có `tabindex`, không phần tử nào trong bản sao có `id`, `aria-describedby`, `aria-labelledby`; popover có `inert` và `aria-hidden="true"`.
  - `'keeps the menu shut and the keys off while dragging'`: menu đang mở → đóng khi bắt đầu; `Ctrl+Shift+→` trong lúc kéo → không gọi.
  - **Review Focus 1** `'survives an app that renders with new inline callbacks during a drag'`: ứng dụng render lại mỗi 50 ms với `onCardMove={(m) => …}` và `canMove={() => true}` mới → không đo lại (spy), `canMove` không bị hỏi lại, không `CardView` render lại; thả gọi `onCardMove` mới nhất một lần.
  - `'measures again when the layout changes, and ends when its card goes'`: ứng dụng thu gọn cột đích giữa chừng → đo lại ở khung hình kế, đích thành dải; ứng dụng bỏ thẻ được kéo → kết thúc lặng lẽ.
  - **Review Focus 2** `'follows the board when the page scrolls under the pointer'`: hộp của gốc dịch lên 200 sau một `scroll` của `window` → cùng `clientY`, đích là thẻ dưới con trỏ ở chỗ mới.
  - **Review Focus 4** `'drags in one board and leaves the other alone'`: hai bảng → kéo ở bảng 1; bảng 2 không `data-dragging`, không `data-drop`, popover của nó ẩn.
  - **Review Focus 5** `'refuses a column whose canMove throws'`: `canMove` ném với Tiềm năng → `data-drop="refused"`, `data-reason` = `cannotDrop`, một W21, lần kéo vẫn chạy.
  - `'writes the floating card, slot and popover into the server HTML, closed'`: `renderToString` → `div.flg-kanban-drag[popover="manual"]` rỗng, mỗi `<ol>` mở một `li.flg-kanban-slot` không `data-active`, mỗi cột mở một `.flg-kanban-refusal`, mỗi dải một `.flg-kanban-strip-slot`; bảng chỉ đọc không có cái nào.
- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban/Kanban.drag.test.tsx`. Expected: FAIL (không kéo).
- [ ] **Step 3: Viết.**
  - Trạng thái `idle | dragging | landing` trong ref; `dragging` (state) chỉ đổi lúc bắt đầu và lúc kết thúc (Claude chốt 8).
  - `onPointerDown` ở gốc: chuột, bút: `cardOf` của chính bảng, thẻ `movable`, không `appControlAt`; ngón tay: chỉ khi đích trong `handleOf(item)`; rồi `onPointerDown` của `usePointerDrag` và ghi `at`. Một lần nhấn mới khi đang `landing` kết thúc chuyến bay (Task 12).
  - `onStart`: `measureBoard`; `ask` một lần mỗi cột khác (cột trùng → không nhận, không hỏi) thành `refused: Set<number>` và lý do; ghi `data-reason` lên nhãn và `--flg-kanban-head-height` (`headHeight` px) lên `<section>` của mỗi cột không nhận; gắn bản sao (Claude chốt 10), `showPopover()`; nguồn `data-dragging-source`; con trỏ trang; `scroll` capture thụ động ở `document` (Claude chốt 11); `setDragging(true)`.
  - `onMove` (một lần mỗi khung hình nhờ `usePointerDrag`): `translate` của bản sao theo con trỏ trừ chỗ nắm; `targetAt`; đích đổi thì ghi: `shiftsFor` (chỉ thẻ đổi số), khe (`slotTop`; đích `null` hay `refused` → khe của cột nguồn ở chỗ cũ), `data-drop`, con trỏ `not-allowed` khi `refused`.
  - `scroll`: đọc `scrollLeft`, `scrollTop` của thân mỗi cột mở, hộp của gốc (`dx`, `dy`); tính lại đích với con trỏ cuối.
  - Dấu bố cục của `board` đổi (layout effect của hook) → đo lại ở khung hình kế; thẻ được kéo không còn, hay `onCardMove` thôi là hàm → kết thúc lặng lẽ.
  - `onEnd`: đích tính lại từ `board` mới nhất ở con trỏ cuối; gỡ độ dịch, khe, `data-drop`, nhãn, con trỏ, listener; `targetMove` → có thì `onDrop(move, at)`; `setDragging(false)`; `landing` (Task 12; ở task này: gỡ bản sao, ẩn popover). `onCancel` và mọi đường khác: như vậy, không gọi `onDrop`. Cleanup khi unmount làm cùng việc.
  - `Kanban.tsx`: `handleKeyDown` bỏ qua khi `dragging` (cùng dòng với `defaultPrevented`); menu đóng khi `dragging`; `perform(…, 'drop')` cho `onDrop`; `inert` của popover gán trong layout effect lúc mount.
- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban`, rồi `unit-react18`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client && pnpm check:rsc`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/use-kanban-drag.ts src/components/kanban/Kanban.tsx src/components/kanban/parts/Column.tsx src/components/kanban/parts/Strip.tsx src/components/kanban/kanban-dom.ts src/components/kanban/Kanban.drag.test.tsx
git commit -m "feat(kanban): drag a card: measured once, drawn by DOM writes, two renders, every end torn down

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 12: Tự cuộn hai trục, trang, và chuyến bay về chỗ

**Files:**
- Modify: `src/components/kanban/use-kanban-drag.ts`
- Test: `src/components/kanban/Kanban.drag.test.tsx` (thêm)

**Interfaces:**
- Consumes: `createAutoScroll(element, { axis, onScroll, area })` (vùng 40px, 20px mỗi khung); `DropColumn.overflows` (Task 10).
- Produces: không gì mới ngoài hành vi.

- [ ] **Step 1: Viết test** (`Element.prototype.animate` giả trả một đối tượng có `finished`, `cancel`, `finish`; `getComputedStyle(root).getPropertyValue('--flg-duration-normal')` giả):
  - `'scrolls the row of columns while the pointer is near its side'`: con trỏ cách mép phải vùng cuộn 10px → `scrollLeft` tăng qua các khung hình; đích tính lại theo `onScroll`; rời vùng → dừng.
  - `'scrolls the body of the target column, and switches with the target'`: thân Chốt thắng tràn, con trỏ cách đáy nó 10px → `scrollTop` của nó tăng; đổi đích sang cột khác tràn → bộ cuộn dọc cũ dừng, bộ mới chạy; cột đích không tràn → không cuộn thân nào.
  - `'scrolls the page when the board has no height'`: không thân nào tràn, không khung tổ tiên cuộn được → `document.scrollingElement.scrollTop` tăng khi con trỏ cách đáy khung nhìn 10px (`area` là khung nhìn); có một khung tổ tiên `overflow-y: auto` cuộn được → khung đó cuộn, tìm một lần lúc bắt đầu.
  - `'stops every scroller on every end'`: thả, Esc, `pointercancel`, gỡ bảng → không khung hình nào còn chờ.
  - `'flies the floating card to the card after the drop'`: `--flg-duration-normal: 200ms`, `--flg-ease: cubic-bezier(0.2, 0, 0, 1)` → `animate` gọi một lần trên bản sao, `duration: 200`, `easing: 'cubic-bezier(0.2, 0, 0, 1)'`, khung cuối `rotate` `'0deg'` và `translate` tới hộp của `<li>` thật; `<li>` thật `data-landing` tới khi `finished` xong, rồi bản sao bị gỡ, popover ẩn; `'0.2s'` cũng đọc thành 200.
  - `'does not fly at 0ms, nor where there is no card to land on'`: `0ms` → không `animate`, bản sao gỡ ngay; thả lên dải (thẻ không có trong DOM) → không bay.
  - `'ends a flight at a new press'`: `pointerdown` trên một thẻ khi đang bay → `finish` hay `cancel`, `data-landing` gỡ, bản sao gỡ.
- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/kanban/Kanban.drag.test.tsx`. Expected: FAIL (không cuộn, không bay).
- [ ] **Step 3: Viết.** Ngang: `createAutoScroll(scroller, { axis: 'x', onScroll })` suốt lần kéo. Dọc: thân cột đích khi `overflows`, đổi theo đích; không thì khung cuộn của trang: tổ tiên gần nhất có `overflow-y` `auto`/`scroll` và `scrollHeight > clientHeight` (tìm một lần lúc bắt đầu), không có thì `document.scrollingElement` với `area: () => ({ left: 0, top: 0, right: innerWidth, bottom: innerHeight })`. `onScroll` → tính lại đích với con trỏ cuối. Chuyến bay (Claude chốt 13): ở layout effect của commit kết thúc lần kéo, tìm `<li>` của khoá thẻ trong `board` mới nhất; đọc thời lượng (`ms`/`s` → số ms) và easing của gốc; `> 0` và có `<li>` → `data-landing`, `clone.animate([{ translate: từ, rotate: '2.5deg' }, { translate: tới, rotate: '0deg' }], { duration, easing, fill: 'forwards' })`, `finished` → gỡ; không thì gỡ ngay.
- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/components/kanban`, rồi `unit-react18`; `pnpm typecheck && pnpm lint`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/use-kanban-drag.ts src/components/kanban/Kanban.drag.test.tsx
git commit -m "feat(kanban): auto-scroll on both axes and the page, and the flight of a dropped card

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 13: Hình B2: KD1 (a)–(d); bốn story kéo

**Files:**
- Modify: `src/styles/components/kanban.css`, `src/styles/preferences.css`, `scripts/check-dist-css.ts`, `src/components/kanban/Kanban.stories.tsx`

**Interfaces:**
- Consumes: DOM và thuộc tính của Task 11, 12; `scripts/lib/visual-drag.ts` (`data-visual-drag="dx,dy"`: nhấn giữa phần tử, di năm bước, chờ hai khung, chụp khi còn giữ nút).
- Produces: story `components-kanban--kanban-drag-between`, `--kanban-drag-refused`, `--kanban-drag-strip`, `--kanban-drag-sorted`.

- [ ] **Step 1: Viết story** (bảng "Đọc mockup" KD1, `columnWidth={272}`, `tags` có `visual-after-play`; play tính `dx,dy` từ bố cục và ghi `data-visual-drag` lên `<li>` của `n1`, rồi assert điểm dừng — giữa thẻ cộng `dx,dy` — cách ≥ 40px vào trong hộp vùng cuộn ngang, hộp thân cột đích (khi tràn) và khung nhìn: ảnh không phụ thuộc thời gian; khung `minHeight` chứa được bản sao, assert đáy bản sao ước tính ≤ đáy khung):
  1. `KanbanDragBetween` (KD1 (a)), thêm `reduced-motion`: điểm dừng (harness nhấn ở giữa `<li>`, nên đó cũng là giữa thẻ nổi) là x giữa cột Chốt thắng, y = đáy `w1` + 4 (giữa khe 8px giữa `w1` và `w2`).
  2. `KanbanDragRefused` (KD1 (b); Claude chốt 17): x giữa cột Tiềm năng, y ngang tầm `n1`.
  3. `KanbanDragStrip` (KD1 (c)), thêm `reduced-motion`, khung `minHeight: 400`: x giữa dải Chốt thua, y ngang tầm `n1`.
  4. `KanbanDragSorted` (KD1 (d)), `order="sorted"`, khung `minHeight: 482`: x giữa cột Chốt thắng, y ngang tầm `n1`.
  - Play của bốn story còn assert `getComputedStyle(slot).borderStyle` `'dashed'` cho `li.flg-kanban-slot` (đúng ở mọi chế độ, cả khi khe đang ẩn). Harness kéo sau play, nên số của đích, khe, nhãn, bản sao lúc đang kéo kiểm ở `KanbanMouseDrag` (Task 14).
- [ ] **Step 2: Chạy, thấy fail.** Run: `storybook-light` `chromium` `src/components/kanban`. Expected: bốn story FAIL ở kiểm `borderStyle` của khe (chưa có CSS: `'none'`).
- [ ] **Step 3: CSS.** `SHIPPED_CLASSES` thêm `'flg-kanban-slot'`, `'flg-kanban-strip-slot'`, `'flg-kanban-refusal'`, `'flg-kanban-refusal-label'`, `'flg-kanban-drag'` (đủ bảy lớp B của §7 cùng Task 8), và một yêu cầu `['core.css', 'ships the page cursor of a Kanban drag', /html\[data-flg-kanban-cursor=["']?grabbing["']?\]/.test(core)]`; `pnpm build && pnpm check:dist-css` FAIL. Rồi `kanban.css` theo §4.3 và KD1 (`.mk-d1`, `.mk-target`, `.mk-fly`, `.mk-slot`, `.mk-sslot`, `.mk-hatch`, `.mk-nopill`):
  - Thẻ: `transform: translateY(var(--flg-kanban-shift, 0px))`; chuyển tiếp `transform` `--flg-duration-normal` `--flg-ease` chỉ khi `.flg-kanban[data-dragging]`; `[data-dragging-source]`, `[data-landing]` `visibility: hidden`. Mọi bộ chọn trỏ của thẻ và của dải (A và Task 8) thêm `.flg-kanban:not([data-dragging])` ở đầu.
  - Khe: `li.flg-kanban-slot` `position: absolute; left: 0; right: 0; display: none; box-sizing: border-box; border: 1.5px dashed var(--flg-accent-solid); border-radius: var(--flg-radius-md); background: color-mix(in srgb, var(--flg-accent-solid) 7%, transparent); pointer-events: none`, `transition: top` `--flg-duration-normal`; `[data-active]` `display: block`; ô cột trống ẩn khi khe của cột đó `data-active`.
  - Đích: `section[data-drop='target']` `outline: 2px solid var(--flg-accent-solid); outline-offset: -1px` và `::before` nền `color-mix(in srgb, var(--flg-accent-solid) 9%, transparent)`; dải đích: `span.flg-kanban-strip-slot` 30 × 44, `1.5px dashed` accent, bo 6px, nền khe, chỉ hiện khi `data-drop='target'`.
  - Không nhận: thẻ của cột `opacity: .45`; `.flg-kanban-refusal` `position: absolute; inset: var(--flg-kanban-head-height, 55px) 5px 5px; z-index: 2; display: none; justify-content: center; padding-top: 24px; border-radius: var(--flg-radius-md); background: repeating-linear-gradient(-45deg, color-mix(in srgb, var(--flg-text-muted) 20%, transparent) 0 1.5px, transparent 1.5px 8px); pointer-events: none`, `flex` khi `data-drop='refused'`; nhãn `inline-flex; align-items: flex-start; gap: 6px; max-width: calc(100% - 16px); padding: 5px 12px 5px 9px; border-radius: var(--flg-radius-full); background: var(--flg-glass-tint-solid); box-shadow: inset 0 0 0 1px var(--flg-control-border), var(--flg-list-card-shadow)`, `--flg-text-xs` đậm `--flg-weight-semibold`, `line-height: 16px`, màu `--flg-text`, `::after { content: attr(data-reason) }`; `BanIcon` 14px `--flg-danger`. Dải không nhận: sọc phủ nút từ 12px dưới đỉnh, không nhãn.
  - Bản sao: `.flg-kanban-drag` `position: fixed; inset: auto; top: 0; left: 0; margin: 0; padding: 0; border: 0; background: none; overflow: visible; pointer-events: none`; `[data-floating]` nền `--flg-glass-tint-solid`, `rotate: 2.5deg`, `box-shadow: 0 2px 6px rgba(0, 0, 0, 0.08), var(--flg-glass-shadow)`, tay cầm hiện với màu `--flg-accent-text`.
  - Con trỏ trang (cuối `kanban.css`, như `data-grid.css:1172-1181`): `html[data-flg-kanban-cursor='grabbing'], html[data-flg-kanban-cursor='grabbing'] * { cursor: grabbing !important; user-select: none }` và cùng với `'not-allowed'`.
  - Màn hẹp: `.flg-kanban[data-dragging] > .flg-kanban-scroller { scroll-snap-type: none }`.
  - `preferences.css`: giảm chuyển động (§3.10): `.flg-kanban-drag [data-floating] { rotate: none }`; contrast-more (§4.4): `section[data-drop='target']::before { background: none }`; forced colors (§4.5): bản sao `background: Canvas; border: 2px solid Highlight; box-shadow: none; rotate: none`; đích `outline: 2px solid Highlight; outline-offset: -2px`, `::before` `background: none`; khe và khe của dải `border: 2px dashed Highlight; background: none`; lớp không nhận `background: none` (thẻ vẫn 45%); nhãn `background: Canvas; box-shadow: none; border: 1px solid CanvasText; color: CanvasText`, `BanIcon` `CanvasText`.
- [ ] **Step 4: Chạy, thấy qua.** Run: `pnpm build && pnpm check:dist-css`; unit `src/styles`; sáu lần chạy story `src/components/kanban`; `pnpm lint && pnpm format:check && pnpm build-storybook`. Expected: PASS, cả axe trong lúc kéo (`aria-hidden-focus` của bản sao, `list`/`listitem` với khe).
- [ ] **Step 5: Commit**

```bash
git add src/styles/components/kanban.css src/styles/preferences.css scripts/check-dist-css.ts src/components/kanban/Kanban.stories.tsx
git commit -m "feat(kanban): the looks of KD1: the floating card, the slot, the target, the refusal, and their stories

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 14: Năm story hành vi của B2

**Files:**
- Modify: `src/components/kanban/Kanban.stories.tsx`

**Interfaces:**
- Consumes: Task 10–13; `realUserEventFor`; `withViewport`; mẫu sự kiện con trỏ giả `pointer(type, id, from)` của story DataGridColumns; mẫu CDP `Emulation.setEmulatedMedia` của `InlineEditReducedMotion` (chỉ Chromium).
- Produces: story `no-visual` `components-kanban--kanban-mouse-drag`, `--kanban-touch-handle`, `--kanban-auto-scroll`, `--kanban-phone-auto-scroll`, `--kanban-reduced-motion`.

- [ ] **Step 1: Viết story:**
  1. `KanbanMouseDrag` (chuột thật): giữa hai thẻ, sang cột khác, trong cùng cột lên và xuống (`to.index` đã bỏ thẻ ra), lên dải, lên cột `sorted` (bảng thứ hai), lên cột không nhận (nhãn với chuỗi lý do `'Cần lý do'`, `getComputedStyle(document.body).cursor` `'not-allowed'`), ra ngoài, về đúng chỗ cũ, Esc; ở đây assert số của đích (`outline` 2px, nền `::before`), khe (cao bằng thẻ), nhãn (padding, bo), bản sao (`rotate` `'2.5deg'`, rộng bằng thẻ); dưới 4px là bấm (liên kết: click guard thấy click; `onSelect` chạy; tay cầm mở menu); sau khi kéo không có `click`; nhấn trên `button` của ứng dụng không kéo; `getSelection().toString()` rỗng; bánh xe trong lúc kéo cuộn thân cột và khe theo; bản sao nằm trên một `Dialog` đang mở (`elementFromPoint` ở giữa bản sao không phải Dialog… bản sao `pointer-events: none`, nên kiểm thứ tự top layer: popover hiện sau Dialog); trỏ qua thẻ khác trong lúc kéo không làm nó nhấc lên (`transform` không đổi ngoài độ dịch). Play kết thúc khi **còn giữ chuột** trên một cột đích (§7 lớp 3: axe chạy trong lúc kéo); `beforeEach` của story trả hàm dọn nhả chuột.
  2. `KanbanTouchHandle`, `beforeEach: [withoutHover('flg-kanban')]`: `pointerType: 'touch'` trên thân thẻ di 30px → không kéo, sự kiện không bị huỷ; trên tay cầm di 30px → kéo, thả dời; chạm tay cầm không di → menu mở; tay cầm 28 × 28, `::before` vùng chạm 40 × 40.
  3. `KanbanAutoScroll` (chuột thật): giữ ở mép phải hàng cột → `scrollLeft` tăng tới cột cuối; giữ ở đáy thân một cột tràn → `scrollTop` tăng; bảng không chiều cao trong trang dài → trang cuộn; thả thì mọi cuộn dừng (`scrollTop` không đổi qua 300 ms).
  4. `KanbanPhoneAutoScroll` (KM1 (b), `viewport-360x640`): kéo `n1` bằng chuột thật tới mép phải → hàng cột cuộn sang Chốt thắng; trong lúc kéo `scrollSnapType` của vùng cuộn `'none'`; thả → hít lại (`'x mandatory'`, cột ở giữa).
  5. `KanbanReducedMotion` (Chromium; engine khác `console.info` rồi chỉ kiểm thời lượng token): giảm chuyển động bật → bản sao `rotate` `'none'`; thả → `document.getAnimations()` không có hoạt ảnh của bản sao, bản sao gỡ ngay; `Ctrl+Shift+→` → `data-moved` có nhưng `::before` không nền.
- [ ] **Step 2: Chạy, thấy fail** có chủ đích: tạm bỏ `:not([data-dragging])` → `KanbanMouseDrag` FAIL ở bước trỏ; tạm bỏ quy tắc tắt hít → `KanbanPhoneAutoScroll` FAIL; khôi phục; ghi vào ledger.
- [ ] **Step 3: Viết.** Như Task 9 Step 3.
- [ ] **Step 4: Chạy, thấy qua.** Run: sáu lần chạy story `src/components/kanban`. Expected: PASS ở cả ba engine, axe khi đang kéo.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/Kanban.stories.tsx
git commit -m "test(kanban): dragging with a mouse and a finger, auto-scroll and reduced motion in real browsers

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 15: `Kanban.mdx` "Moving cards", DOC1, Accessibility, Theming, size-limit

**Files:**
- Modify: `src/components/kanban/Kanban.mdx`, `src/docs/Accessibility.mdx` (`## A Kanban board`, dòng 254–270), `src/docs/Theming.mdx` (sau đoạn `--flg-rating-empty`), `.size-limit.json`

**Interfaces:**
- Consumes: Task 0–14.
- Produces: không gì mới.

- [ ] **Step 1: `Kanban.mdx`** (gói tay ở 100 cột):
  - "Props": ba dòng `onCardMove` (`(move: KanbanCardMove) => void`), `canMove` (`KanbanCanMove`), `order` (`'manual' \| 'sorted'`, `'manual'`); "`labels` takes eight keys" thành hai mươi ba, bảng thêm mười lăm khoá với mặc định.
  - Mục mới `## Moving cards` (sau "Opening a card"): `onCardMove` gọi một lần cho mỗi lần dời, câu đọc ngay; đoạn mã `splice` theo `from.index`/`to.index` (cùng hay khác cột); đoạn mã chèn theo `to.after`/`to.before` cho cột đang lọc hay phân trang; giữ nguyên phần tử `KanbanCard` của thẻ không đổi (`WeakMap` trong `useMemo`); lưu lạc quan, trả lại khi hỏng và báo `Toast`; từ chối bằng cách không đổi dữ liệu (một `Dialog` hỏi lý do); `canMove` với chuỗi lý do, phải rẻ và thuần, ném lỗi thì cột không nhận; `order="sorted"`; `locked`; bảng phím (`mod+Shift+↑/↓/←/→`, Shift+F10, phím ContextMenu); menu dời; cảm ứng chỉ kéo bằng tay cầm, chạm tay cầm mở menu; câu đọc và `labels`; 500 thẻ, không ảo hoá, cột dài thì phân trang. `Canvas` `KanbanDragBetween`, `KanbanMoved`, `KanbanMoveMenu`.
  - "On the server": bảng dời được nằm trong một client component (prop là hàm). "Keyboard": thêm phím dời. "Do and don't": "Do keep the elements of unchanged cards"; "Don't make `canMove` slow or impure"; "Don't move a card on `onCardMove` you cannot save without telling the user".
  - "Accessibility" (DOC1): gạch đầu dòng dòng 299–302 thành: "When a change of the board's cards or columns removes the card or the control that has the focus, the focus goes, in this order: to the card if it is still on the board, or to its column's strip when that column is collapsed; to the strip of its old column when that column is now collapsed; to the card now at its place in the old column, else the nearest one; to the column's collapse button when no card is left; else to the column. A column that is gone takes the focus nowhere, and a strip that your app takes out by opening its column gives the focus to the collapse button. A control that your app takes out of a card on its own (the card stays) leaves the focus to your app." Gạch mới: sau một lần dời bằng phím hay menu, focus theo thẻ (hay sang dải của cột thu gọn) và thẻ sáng một giây; sau khi thả, focus theo thẻ không cuộn; ứng dụng không dời thì focus ở nguyên; câu trả lời muộn không kéo focus về khi người dùng đã sang chỗ khác (Claude chốt 21). Gạch mới: mỗi thẻ của bảng dời được là một điểm Tab, có mô tả ẩn cách dời ("Control" hay "Command"), câu đọc sau mỗi lần dời; kéo luôn có cách bằng phím và bằng menu (WCAG 2.5.7); dòng 48–49.
- [ ] **Step 2: `Accessibility.mdx`**: gạch "One Tab stop for each card that opens something" thêm "and for every card of a board that moves cards"; hai gạch mới: "**Moving a card has a keyboard way.** `mod+Shift` with an arrow key moves the focused card, Shift+F10 opens the move menu, and a hidden description says so; a drag with the mouse always has these (WCAG 2.5.7)." và "**A move is said.** The board's live region says where the card went, why it cannot go, or that it is locked; the washes of a move are rows 48 and 49 of the contrast table above." **`Theming.mdx`**: "The target wash, the slot and the "just moved" strip of a Kanban are mixed from `--flg-accent-solid` (9%, 7% and 16%), and the box of an empty column is `--flg-dropzone-border`: no token of their own."
- [ ] **Step 3: size-limit.** Run: `pnpm build && pnpm exec size-limit --json`. Đặt `limit` = `Math.ceil(size × 1.1)` B cho "JS (all exports)", "CSS (styles.css)", "CSS (core.css)" (§8); ba mục khác giữ nguyên (không dùng `pnpm size:record`). Dự kiến so với 778c176 (147,67 kB; 27,32 kB; 23,17 kB): JS +6 tới +9 kB (153–157 kB, dưới ngưỡng 162093 cũ); `styles.css` và `core.css` mỗi file +1,2 tới +1,8 kB (khoảng 28,5–29,1 kB dưới 30034; 24,4–25,0 kB dưới 25430, sát hơn). Ghi số trước và sau của sáu mục vào ledger; `sha256sum dist/data-grid.css` không đổi.
- [ ] **Step 4: Chạy, thấy qua.** Run: `pnpm format:check && pnpm build-storybook && pnpm check:docs-tables && pnpm size && pnpm check:package`; unit `src/docs src/index.test.ts`. Expected: PASS.
- [ ] **Step 5: Commit**

```bash
git add src/components/kanban/Kanban.mdx src/docs/Accessibility.mdx src/docs/Theming.mdx .size-limit.json
git commit -m "docs(kanban): moving cards, the focus order after a change, and the size limits of plan B

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/components/kanban src/components/menu src/components/inline-edit src/internal src/styles src/docs src/index.test.ts`; `unit-react18` với cùng các thư mục trừ `src/index.test.ts src/docs src/styles`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm check:docs-tables && pnpm size`
5. Sáu lần chạy story của `src/components/kanban`; một lần `src/components/menu`, một lần `src/components/inline-edit`.
6. `git diff --numstat "$(git merge-base HEAD main)" --` mọi file test có sẵn: cột xoá 0, trừ các file Global Constraints liệt kê.
7. `git diff "$(git merge-base HEAD main)" -- src/components/data-grid src/components/list src/internal/use-pointer-drag.ts src/internal/auto-scroll.ts src/internal/use-announce.ts src/internal/collect-children.ts` rỗng; `src/components/menu` chỉ đổi `menu-context.ts`, chỗ vẽ dấu của `Menu.tsx` và `Menu.test.tsx`.

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver: thẻ trơn là `<li>` nhận focus, mô tả cách dời, câu sau mỗi lần dời và khi từ chối, menu dời, tay cầm với con trỏ ảo; Safari macOS và iOS thật: kéo bằng tay cầm, cuộn bằng ngón trên thân thẻ, menu từ tay cầm) ghi "chưa kiểm tra" trong mô tả PR, trừ khi chủ dự án làm. Mô tả PR nêu: Claude chốt 1–22 (21 sửa một câu của spec §3.7); dấu "·" để ngỏ với ba lựa chọn; các món để ngỏ; khe ở chỗ cũ của `KanbanDragRefused` khác KD1 (b); số tăng của ba mục size-limit; bảng §4.9 thành 1–49; nếu VT1 cần sửa giả lập để đỏ, ghi cách. Rồi hỏi chủ dự án có push không.

Khi chủ dự án nói push (không phải bước của plan), chạy:

```bash
gh workflow run visual-update.yml --ref feat/phase-9-plan-b -f stories="components-kanban--kanban-card-states|components-kanban--kanban-card-touch|components-kanban--kanban-drag-between|components-kanban--kanban-drag-refused|components-kanban--kanban-drag-strip|components-kanban--kanban-drag-sorted|components-kanban--kanban-moved|components-kanban--kanban-move-menu|components-kanban--kanban-phone-menu"
```

Lần chạy đó phải ghi đúng **78 ảnh mới**: chín story × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors` (72), cộng `reduced-motion` light/dark của `KanbanDragBetween`, `KanbanDragStrip`, `KanbanMoved` (6). B không đổi ảnh có sẵn nào (dấu "·" để ngỏ), nên không `git rm` ảnh nào trước lần chạy. Mỗi ảnh `normal` được so với mockup trước khi mở PR: `KanbanCardStates` với KC1 (b) (c) (d), `KanbanCardTouch` với KC1 (g), `KanbanDragBetween`, `KanbanDragRefused`, `KanbanDragStrip`, `KanbanDragSorted`, `KanbanMoved`, `KanbanMoveMenu` với KD1 (a)–(f), `KanbanPhoneMenu` với KM1 (c). Lệch đã biết ở "Đọc mockup". Job visual của CI trên PR phải xanh cho mọi ảnh có sẵn: ảnh Menu giữ chấm, ảnh InlineEdit giữ nguyên, ảnh Kanban của Plan A giữ nguyên (bảng chỉ đọc không có thuộc tính nào của B). Một ảnh cũ đổi nghĩa là CSS của B đổi pixel ngoài phần của mình: dừng, tìm nguyên nhân.
