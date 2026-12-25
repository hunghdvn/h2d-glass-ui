# h2d-glass-ui giai đoạn 9, Plan C: trang Examples/Pipeline (CRM, HRM), phép đo 500 thẻ, fixtures, docs và changeset `0.8.0`: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Đóng giai đoạn 9: làm nốt các món B2 để lại trong file story, tách `Kanban.stories.tsx` (4 997 dòng) thành ba file story cùng `title` mà không đổi id hay ảnh chuẩn nào, dựng trang docs "Examples/Pipeline" (bảng CRM "Pipeline bán hàng" và bảng HRM tuyển dụng "Chuyên viên kinh doanh") chỉ từ component có sẵn, thêm story đo `KanbanPerf500` cùng hai kịch bản kéo 500 thẻ, trang `/pipeline` của hai fixture, docs chung, README, changeset `minor` → `0.8.0` và ghi lại ngưỡng size-limit.

**Architecture:** Plan C không thêm gì vào thư viện (không lớp, token, CSS, prop hay export mới); mọi thứ là docs, story, fixture, kịch bản và changeset. Trang Pipeline là code của chính ví dụ trong `src/docs/pipeline-example/` (dữ liệu và hàm thuần có unit test, hai component bảng, CSS không nằm trong layer), MDX hiện đúng code đó qua `?raw`; phần tử `KanbanCard` được đệm theo đối tượng deal (`useDealCards`), và `KanbanPerf500` đo chính cách đệm đó trên 500 deal sinh từ dữ liệu của ví dụ. Phép đo thật (production, ba engine, năm lần) và trang quyết định ảnh là bước của controller sau các task.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6.1 browser mode, Playwright 1.63), Lightning CSS, size-limit 14.1, Node 24; fixture Vite (React 18.3.1) và Next.js 16.3.8 (React 19.3). Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-11-h2d-glass-ui-phase-9-design.md` (đã duyệt 2026-12-11, trên `main`; cùng `.superpowers/spec/decisions.md`: "Quy mô", "Phạm vi" §6 "Công thức Examples/Pipeline", "Thứ tự plan" dòng C). Các phần của Plan C:
- Task 0: mô tả PR #69 ("Known limits and follow-ups"); `D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9b/sdd/final-review-b2.md` ("Deferred-minor triage", dòng 14); `progress.md` dòng 192–196.
- Task 1: §2 (mỗi plan tự mang story; "Không đổi"); mục 6 của brief Plan C.
- Task 2: §3.3 (`to.after`/`to.before`, cột đang lọc), §3.12 (giữ nguyên phần tử thẻ), §8 "Trang Examples/Pipeline" (dữ liệu, `locale`, `labels`), §4.1 (nội dung mẫu là của người dùng).
- Task 3: §8 CRM (thanh lọc, `summary`, `limit`, thu gọn, `canMove`, Dialog, Drawer, lưu lạc quan, Toast, thẻ khoá); §3.3 (từ chối bằng cách không đổi dữ liệu); §3.7 (focus theo thẻ).
- Task 4: §8 HRM (`order="sorted"`, thẻ ứng viên, cột trống); §3.3 bảng tự sắp.
- Task 5: §8 ("Ghi chú", "Bố cục chưa có mockup"); §7 lớp 5 Plan C (ba story, 24 ảnh); §1 dòng "Trang Examples/Pipeline".
- Task 6: §3.12 trọn (ngân sách, cách đo, phần tử thẻ được giữ); §7 "Story hành vi" C (`KanbanPerf500`); §3.4 "Tự cuộn" (trang, phần tử cuộn bao bảng, "Chỗ cho thẻ"); §10 dòng hiệu năng; mô tả PR #69 "Plan C".
- Task 7: §7 "Fixtures"; §9 mục 4; §10 dòng `to.index`.
- Task 8: §8 (`Kanban.mdx` Plan C, Getting started, Accessibility, `size-limit`, "Phát hành"); §6.1 (kiểu export); §9 mục 7, 9; §10 (bản phát hành cắt trước Plan C).
- Bước của controller: §3.12 (bench ba engine, số vào PR), §8 (trang quyết định trước ảnh chuẩn), §9 mục 6.

**Chia task** (khuôn (0)–(8) của brief, sửa theo code):
- **Story hành vi của mỗi bảng đi với task của bảng đó** (Task 3: `PipelineCrmFlows`, `PipelineCrmSaves`; Task 4: `PipelineHrmFlows`), không đợi Task 5: mỗi task bảng cần một test đỏ trước khi viết code. Task 5 còn lại ba story giao diện và MDX.
- **Task 2 là dữ liệu và hàm thuần có unit test** (`src/docs/**/*.test.ts(x)` chạy trong project `unit`): chèn theo khoá, tổng tiền, lọc, sắp theo điểm, bộ đệm phần tử thẻ. Reviewer nhận hay trả nó riêng được với hai bảng.
- **Task 0 đứng trước Task 1:** các sửa nhỏ trong story làm trên file cũ, để lần tách của Task 1 là một lần dời nguyên văn kiểm được bằng máy.
- **Phép đo và hai kịch bản kéo là một task (Task 6)** vì chung một bảng 500 thẻ và một harness.

**Claude chốt khi viết plan** (ngoài spec hay chi tiết hoá spec; chủ dự án duyệt khi xem plan):
1. **Tách story: ba file cùng `title: 'Components/Kanban'`.** Storybook 10.6.1 nhận hai file CSF cùng `title`: `StoryIndexGenerator.chooseDuplicate` (`node_modules/storybook/dist/core-server/index.js` dòng 16767) chỉ báo lỗi khi hai mục **story** trùng id; các mục docs cùng id được gộp (mục MDX thắng mục autodocs, vì preview có `tags: ['autodocs']`). Id của story là `title` + tên export, nên giữ nguyên tên export là giữ nguyên id và tên ảnh chuẩn (`tests/visual/stories.visual.ts` đặt tên ảnh theo id). Cách tách: `Kanban.stories.tsx` giữ mọi story giao diện (A, B1, B2, `KanbanOptions`) và story hành vi của A; `KanbanMoving.stories.tsx` nhận năm story hành vi của B1 (từ chú thích "Moving with the keys and the menu" tới trước "Dragging, in the real engines"); `KanbanDragging.stories.tsx` nhận tám story hành vi của B2 (từ "Dragging, in the real engines" tới hết). Helper dùng chung sang ba module không phải story trong `.storybook/` (tiền lệ `.storybook/data-grid-orders.tsx`). `Kanban.mdx` không đổi: `<Meta of>` và mười hai `<Canvas of>` của nó đều trỏ vào story ở lại `Kanban.stories.tsx`.
2. **Chuyển sang "Chốt thua" hỏi trước, không dời lạc quan:** `onCardMove` tới cột `lost` không đổi dữ liệu, chỉ mở Dialog; "Huỷ" (hay Esc) không làm gì (thẻ và focus ở nguyên); "Chốt thua" dời thẻ, ghi lý do. Đúng cách docs khuyên ("You may ask first … and move the card once the user has answered"). Hệ quả theo spec §3.3: bảng đã đọc câu dời ngay lúc gọi `onCardMove`, trước khi Dialog hỏi (ghi vào mô tả PR).
3. **`canMove` của CRM theo cờ `negotiated` của deal** (đúng cho deal đang ở Đàm phán, Chốt thắng, Chốt thua lúc đầu, và bật khi deal vào Đàm phán): `to === 'prospect'` và deal có cờ → `'Deal đã qua đàm phán'`; còn lại `true`. Theo cột `from` thì một deal đi Đàm phán → Tiếp cận → Tiềm năng lọt qua. Hàm đọc một `Map` id → deal được nhớ theo `deals` (rẻ, thuần).
4. **Khi lọc:** `summary` là tổng tiền của các deal **đang thấy** (§8 "tính lại khi dời và khi lọc"), `count` là số deal **thật** của giai đoạn (như cột phân trang, §6.3), để giới hạn 3 của Đàm phán vẫn cảnh báo đúng; cột lọc không còn deal nào ghi `empty="Không có deal khớp bộ lọc"` và tổng `"0 ₫"`; cột thật sự trống ghi "Chưa có deal". Lần dời khi lọc luôn chèn theo khoá (`placeDeal`), không bao giờ theo chỉ số (§3.3).
5. **Lưu giả:** `SAVE_DELAY_MS = 800`; Switch "Lưu đôi khi thất bại" (tắt lúc đầu) làm mỗi lần lưu hỏng khi `Math.random() < 1 / 3`. Hỏng thì trả thẻ về đúng chỗ cũ theo hàng xóm (`placeOf` lúc dời, `placeDeal` lúc trả) và `toast.error`. **Lần hỏng của một lần dời đã bị lần dời sau của cùng thẻ thay thì bỏ qua** (không trả, không Toast): mỗi deal giữ số hiệu lần dời mới nhất trong một ref; chỗ lưu cuối cùng là chỗ đúng. Lần lưu tới sau khi trang đã gỡ không làm gì.
6. **Bộ đệm phần tử thẻ** (§3.12): `useDealCards(currentId, onOpen)` giữ một `WeakMap<Deal, { current: boolean; element: ReactElement }>` trong `useMemo` khoá theo `onOpen`; trả phần tử cũ khi cùng đối tượng deal và cùng cờ `current`, không thì dựng mới và ghi đè. Mọi hàm đổi dữ liệu (`placeDeal`, `moveCandidate`, đổi tên) giữ nguyên đối tượng của deal không đổi, nên một lần dời chỉ dựng lại phần tử của thẻ được dời. `useCandidateCards()` như vậy, không có `current`.
7. **Bảng HRM sắp theo điểm giảm dần, cùng điểm thì theo tên với `Intl.Collator('vi')`**; ứng viên vừa dời có `days: 0` (hàng meta "Mới vào bước này") và mất lịch phỏng vấn. Dữ liệu chọn tên sao cho mọi cặp cùng điểm khác nhau ở chữ cái đầu không dấu (B, Đ, L, N, V), để thứ tự giống nhau ở mọi bản ICU.
8. **Bố cục trang** (spec §8: không mockup, không gì vào lib): trang cao đúng cửa sổ (`height: 100dvh`), bảng lấy phần còn lại (`flex: 1; min-height: 0`), nên cột cuộn trong bảng (§8 "bảng cao theo khung của trang"); `headingLevel={2}` (trang có một `h1`); bảng mang `aria-labelledby` trỏ vào `h1`; cột **không** có `actions` hay `footer` (mỗi nút phải có việc làm; trang quyết định hỏi chủ dự án). Thẻ CRM có `onSelect` (mở Drawer, thẻ `current`); thẻ HRM có `href="#ung-vien-<id>"`.
9. **Icon là của ví dụ** (`pipeline-example/icons.tsx`): bản sao đúng markup (`viewBox`, nét, đường vẽ) của `CalendarIcon`, `CheckIcon`, `ClockIcon`, `AlertCircleIcon` trong `src/internal/icons.tsx` (icon nội bộ, không export cho ứng dụng), để thẻ vẽ đúng KC1. CSS nội dung của ứng dụng mà story KC1 tự viết (`STORY_CSS`: svg trong Badge 11px, `margin` của Rating trong thẻ) chép vào `pipeline.css`.
10. **`KanbanPerf500` và hai kịch bản ở `src/components/kanban/KanbanAtScale.stories.tsx`** (cùng `title`), dùng một harness `PerfBench`: nút `data-bench` (`mount`, `move`, `drag`), ô `data-bench="cache"`, kết quả JSON ghi thẳng vào `<output data-bench-result>` qua ref (không qua state, để việc ghi không render lại bảng). Story có `args: { bench: false, layout: 'box' }`; bench mở story với `&args=bench:!true;layout:<box|page|shell>`, play thấy `bench` thì không chạy gì, để bench đo một trang nguội. Kịch bản "bảng trong AppShell": `AppShellMain` **không** là hộp cuộn (`app-shell.css` dòng 183: "The page of a shell is scrolled by the document"), nên kịch bản là bảng trong `main` với tài liệu cuộn dưới header dính; story ghim tiền đề đó.
11. **Kiểm của `KanbanPerf500` ở CI theo engine:** vẽ lần đầu ≤ 750 ms và vẽ lại sau một lần dời ≤ 150 ms ở cả ba engine (trung vị ba lần); khung hình p95 khi kéo ≤ 50 ms **chỉ ở Chromium**. Lý do: Firefox headless chạy `requestAnimationFrame` 30 Hz (phép đo 10k hàng 2026-11-28: trang trống cũng 31.5 ms một khung), nên một khung rơi là 66 ms và p95 nằm đúng trên ranh; WebKit trên Linux của CI chạy story chậm 2–3 lần (`vitest.config.ts`) và không phải Safari (WebKit trên Windows cuộn grid ~30 khung/giây khi Chromium 60). Mọi số của mọi engine ghi `console.info`. Ngoài Vitest (Storybook UI) play chỉ ghi số.
12. **Fixtures dùng `labels` mặc định tiếng Anh** (một `labels` có hàm không qua được ranh giới RSC; câu kiểm là chữ của spec §6.3), nội dung tiếng Việt; Vite chỉ nhập `h2d-glass-ui/core.css` (chứng minh Kanban nằm trong `core.css`); kiểm tree-shaking thêm trang `/pipeline` (không mang data grid). Ứng dụng của fixture giữ đủ danh sách và dời bằng `splice` theo chỉ số (đoạn mã thứ nhất của docs); trang Pipeline dời theo khoá (đoạn thứ hai); `KanbanPerf500` dời theo chỉ số.
13. **Size:** `pnpm size:record` rồi đặt lại giá trị cũ cho "JS (DataGrid)", "JS (Button)", "CSS (data-grid.css)" nếu làm tròn đổi chúng (spec §8 chỉ nói ba mục của Kanban). README: "58" → "59 accessible components", `[Kanban]` vào "Data display".

**Món mang theo** (brief "Carried items"):
- **`b2-carried.md` C1–C10, kiểm trên `main` 5dc9788:**
  - C1 xong: `use-move-menu.ts:83` (`useMoveMenu`). C2 xong: `use-card-focus.ts:256-262` (mục của menu còn mở rời DOM → `focusMenuEdge(content, 'Home')`). C3 xong: `kanban-move.ts:96` (kẹp). C4 xong: `use-card-focus.ts:113-114` (`quiet` → `preventScroll`), dải cũng vậy. C7 xong: `use-card-focus.ts:543` và test `Kanban.menu.test.tsx:657`; spec §3.7 đã sửa. C8 xong: `use-move-menu.ts:189-247` (`menuKeyTarget`). C9 (1) xong `use-card-focus.ts:245-248`; (3) xong spec dòng 264; (4) xong `Kanban.tsx:155-163` cùng test `Kanban.move.test.tsx:848`; (6) xong `Kanban.move.test.tsx:830`. C10 xong: `kanban-move.test.tsx:122`, `:323`, `:341`; `sentenceOf` không còn `!` (`kanban-move.ts:214-229`).
  - C5 gần xong: `preventScroll` của lần nhấn (`Kanban.drag.test.tsx:424`) và bảng lồng (`:432`) đã có test. **Để ngỏ:** `handleMouseDown` (`Kanban.tsx:363-371`) gọi `cardOf` rồi `itemAt`, đọc danh sách cột và thẻ hai lần mỗi lần nhấn: không đổi hành vi, giá là một lần đọc `≤ 500` phần tử mỗi lần nhấn; sửa là đổi lib mà không có người dùng nào được lợi.
  - C6 **để ngỏ:** chạm ra ngoài menu dời đang mở trên điện thoại thật, việc lớp 6 của chủ dự án (đã có trong danh sách "Not checked" của PR #69).
  - Không món nào vào Task 0.
- **Dòng LEAVE của `final-review-b2.md` gắn với "lần sửa sau" của một file Plan C sửa:** `Kanban.stories.tsx` (Task 1 dời nó) → Task 0: kiểm "bánh xe đã dừng" bằng `frameUntil`; ấn 3px trên nút tiêu đề và tay cầm; ghim focus sau ba lần thả không dời gì; `'2.5deg'` → `TILT`; cùng dòng 14: phần đo token của `KanbanReducedMotion` chạy trước lần hỏi con trỏ thật. **Để ngỏ** (C không sửa file đó): dòng 10 (`kanban-drop.test.ts`, khe 10px), 11 (bốn test giữa lần kéo), 12 (khung nhìn 1024 của `Kanban.drag.test.tsx`, chú thích cũ): nếu Task 6 sửa một lỗi kéo thật trong `kanban-drop.ts`, `use-kanban-drag.ts` hay `kanban-drag-dom.ts` và vì thế thêm test vào hai file test đó, ba dòng này đi cùng task đó, mỗi dòng một commit. Dòng 14 còn lại (`kanban-css.test.ts` ghim chữ; chữ commit 2dc5a68) để ngỏ: kiểu test, không sửa lịch sử.
- **Món "Known limits" của PR #69:** file story 4 700+ dòng → Task 1. Ghi con trỏ trang mỗi lần đích đổi → phép đo quyết định: lần kéo 4 giây của bench đi qua mọi cột (đích đổi hàng chục lần); Chromium đạt ngân sách §3.12 thì để nguyên, ghi số vào PR; trượt thì dừng và báo chủ dự án cùng các số khác (bước bench). Tổ tiên `sticky` → để ngỏ: hiếm, sự kiện `scroll` đọc lại hộp gốc mỗi khung nên chỉ lệch một khung. Một bộ cuộn dọc mỗi lúc → để ngỏ: đúng quy tắc §3.4, vùng cắt theo khung nhìn nên thân cột vẫn cuộn; Task 6 ghim trang cuộn dưới bảng không chiều cao. Đầu cột đổi cao không commit, không đổi danh sách → để ngỏ: lần kéo không đo lại; cần một ảnh hay chữ trong đầu cột đổi cao đúng lúc đang kéo, và chỉ làm lệch lớp sọc của cột không nhận.
- **Phút deferred khác ở file C sửa:** `Accessibility.mdx` gọi dải "vừa dời" là "strip" như dải thu gọn (Task 9b) → để ngỏ: `Theming.mdx:61` (C không sửa) dùng cùng chữ, sửa một file thì hai file lệch nhau.

**Để ngỏ cho chủ dự án** (không plan nào đổi hình đã duyệt): forced colours của dải không nhận (chỉ có con trỏ); viền của cột nguồn trong lúc kéo; dấu "·" ở cuối hàng meta xuống dòng (ba câu của PR #69 "Open for the owner"); R34; lớp 6 (NVDA, VoiceOver, Safari macOS và iOS, bút trên máy tính bảng, C6). Mới từ Task 6: trong AppShell, vùng tự cuộn lên là 40px đầu khung nhìn, nằm dưới header dính 56px, nên thẻ giữ ở 16px cuối của header chưa cuộn (đúng §3.4 "`area` là khung nhìn"); ghi vào PR.

## Global Constraints

- Worktree `D:/Repositories/h2d-phase-9-spec`, nhánh `feat/phase-9-plan-c` từ `main` 5dc9788 (Plan A = PR #67, B1 = PR #68, B2 = PR #69). Mọi so sánh "trước Plan C" dùng `"$(git merge-base HEAD main)"`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9c/progress.md` (checkout chính).
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`; không dependency mới, kể cả dev; không cài gì (trừ `npm install` mà chính `test-fixtures.mjs` chạy trong thư mục fixture).
- **Không đổi thư viện:** `git diff --stat "$(git merge-base HEAD main)" -- src/components src/internal src/styles src/index.ts ':!*.stories.tsx' ':!*.test.ts' ':!*.test.tsx' ':!*.test-d.ts' ':!*.mdx'` rỗng, trừ một lỗi thật mà chính test của Plan C tìm ra (Task 3, 4, 6; sửa ở gốc trong `src/components/kanban/`, unit test đỏ trước, commit riêng `fix(kanban): …`, ghi ledger và PR). Một test của C đỏ vì code của ví dụ hay của story thì sửa ở đó, không ở lib. Lỗi nằm trong file spec §2 "Không đổi" (`use-pointer-drag.ts`, `auto-scroll.ts`, `use-announce.ts`, `collect-children.ts`, `src/components/data-grid/`, `list/`, Menu): dừng, báo controller.
- Theme mặc định đúng tuyệt đối mockup đã duyệt: không ảnh chuẩn nào đổi (job visual của CI chứng minh); ảnh mới chỉ của ba story Pipeline, tạo sau trang quyết định. Không hỗ trợ viết từ phải sang trái.
- **Trang Pipeline:** chỉ component có sẵn cùng `Kanban`, `KanbanColumn`, `KanbanCard`; nhập từ `'../../index'` (MDX hiện thành `'h2d-glass-ui'` bằng `asShown`); CSS ở `pipeline-example/pipeline.css`, không trong layer, mọi lớp bắt đầu bằng `pipeline-`; chữ hiện bằng tiếng Việt (`locale="vi-VN"`, `labels` tiếng Việt); không nhập từ `src/internal/` hay `.storybook/`.
- Chữ trong repo tiếng Anh, chú thích gói ở 100 cột; MDX gói tay ở 100 cột; ledger tiếng Việt.
- Test có sẵn chỉ được thêm, trừ: các dòng Task 0 sửa trong `KanbanMouseDrag`, `KanbanMouseDrops`, `KanbanReducedMotion`; lần dời nguyên văn của Task 1. Kiểm bằng `git diff --numstat "$(git merge-base HEAD main)" --` (cột xoá 0 ở mọi file test khác, trừ dòng `import`).
- Play của story giao diện chỉ assert điều đúng ở cả bốn chế độ harness chụp (`normal`, `solid`, `contrast-more`, `forced-colors`): kích thước, thuộc tính, số phần tử; không nền, bóng, pseudo-element; không ghim bề rộng phụ thuộc font. Play không điều hướng (liên kết `#…`: click guard). Play cần con trỏ hay phím thật thì lấy qua `realUserEventFor(part)` (CI thất bại rõ, ở máy ghi `console.info`).
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi `--project unit-react18` cho `src/components`, `src/internal` (project đó không nhận `src/docs`); script: `pnpm vitest run --project scripts --maxWorkers=3`.
- Story: một thư mục hay file, một project, một trình duyệt mỗi lần: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw pnpm vitest run --project storybook-light --browser=chromium <đường dẫn>`, rồi `firefox`, `webkit`; "sáu lần chạy" thêm ba lần `storybook-dark`; `-t "<regex>"` để thu hẹp, theo **tên hiện** của story (`KanbanMouseDrag` là "Kanban Mouse Drag", `KanbanPerf500` là "Kanban Perf 500"). Không chạy cả bộ; không cài trình duyệt.
- Fixtures: không bao giờ `pnpm test:fixtures`; kiểm cổng rảnh, chạy bản sao đổi cổng (Vite 5173 → 5179, 4173 → 4179; Next.js 3100/3101), xoá bản sao sau (Task 7 Step 2). Không dùng hay kill cổng 5173, 4173, 5174, 4174; chỉ dừng tiến trình mình chạy.
- Không ghi ảnh chuẩn ở máy, không chạy vitest với `-u`.
- Được chạy: `pnpm typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:package`, `check:use-client`, `check:rsc`, `check:dist-css`, `check:contrast`, `check:docs-tables`, `size`, `size:record`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR. Không bao giờ chạy `changeset version` hay `changeset publish`; chủ dự án publish.

## Review Focus

1. **Bộ lọc ẩn hàng xóm thật của chỗ thả** (lọc người phụ trách hay chữ tìm; cột đích chỉ thấy một phần, hay không thấy deal nào): deal được chèn vào danh sách đầy đủ ngay sau `to.after` (hay ngay trước `to.before`), ở đầu giai đoạn khi cả hai `null`; bỏ lọc thì thứ tự đúng như vậy, không deal nào khác đổi chỗ (Task 2 `placeDeal`, Task 3 `PipelineCrmFlows`).
2. **Một lần lưu hỏng tới sau khi người dùng đã dời thẻ đó lần nữa:** lần hỏng cũ không kéo thẻ về, không Toast; lần hỏng của lần dời mới nhất trả thẻ về đúng chỗ cũ theo hàng xóm, Toast "Không lưu được", focus theo thẻ về chỗ cũ (Task 3 `PipelineCrmSaves`).
3. **Sửa deal trong Drawer (InlineEdit "Tên deal") khi phần tử thẻ được đệm:** thẻ hiện tên mới ngay, hết `current` khi Drawer đóng, focus về tiêu đề thẻ; deal không đổi giữ đúng phần tử cũ (Task 2 `useDealCards`, Task 3).
4. **Tổng và số thẻ của cột khi đang lọc và sau một lần dời:** `summary` là tổng các deal đang thấy, `count` là số deal thật của giai đoạn (Đàm phán vẫn "vượt giới hạn 3"), cột lọc trống ghi "0 ₫" và "Không có deal khớp bộ lọc" (Task 2 `moneyShort`, Task 3).
5. **Bảng HRM `sorted` nhận một ứng viên cùng điểm với ứng viên khác trong cột:** thứ tự xác định (điểm giảm dần, rồi tên theo `Intl.Collator('vi')`), focus theo ứng viên tới chỗ đó, câu đọc không có vị trí (Task 2 `byScore`, Task 4 `PipelineHrmFlows`).

---

### Chuẩn bị (trước Task 0)

- [ ] Kiểm: `git merge-base HEAD main` là `5dc9788`; `package.json` `"version": "0.7.0"`; `.changeset/` chỉ có `config.json`; `npm view h2d-glass-ui version` là `0.7.0` (không bản nào cắt sau 0.7.0; nếu có, dừng và báo controller: changeset Task 8 khi đó chỉ liệt kê phần còn lại, spec §10). Ghi vào ledger.
- [ ] `pnpm build`; `pnpm exec size-limit --json > D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9c/size-before.json` (mô tả PR #69: all exports 155 692, DataGrid 110 028, styles.css 28 083, Button 1 359, core.css 23 925, data-grid.css 5 483); `sha256sum dist/styles.css dist/core.css dist/data-grid.css > D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9c/css-before.sha256`.
- [ ] `pnpm build-storybook`, rồi ghi id và tag của story Kanban:

```bash
node -e "const e=require('./storybook-static/index.json').entries;const keep=(t)=>t==='no-visual'||t==='reduced-motion'||t==='visual-after-play'||t.startsWith('viewport-');console.log(Object.values(e).filter((x)=>x.type==='story'&&x.id.startsWith('components-kanban--')).map((x)=>x.id+' '+(x.tags??[]).filter(keep).sort().join(',')).sort().join('\n'))" > D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9c/kanban-ids-before.txt
```

Expected: 37 dòng (`components-kanban--kanban-board` … `--kanban-reduced-motion`).

### Task 0: Các món B2 để lại trong story kéo

**Files:**
- Modify: `src/components/kanban/Kanban.stories.tsx` (`KanbanMouseDrag`, `KanbanMouseDrops`, `KanbanReducedMotion`)

**Interfaces:**
- Consumes: helper có sẵn của file (`frameUntil`, `real.dragAndDrop`, `TILT`, `dropOf`).
- Produces: không gì mới.

- [ ] **Step 1: Năm chỗ sửa** (dòng 14 của triage `final-review-b2.md`):
  - (a) `KanbanMouseDrag`, bước bánh xe (khối `await real.wheel(body, …)` rồi `waitFor` "the body has stopped scrolling"): thay `waitFor` bằng `frameUntil`, đọc `body.scrollTop` một lần mỗi khung: đã dừng khi ba lần đọc liên tiếp (mỗi lần cách một khung) bằng nhau và `> 0`; thông báo `'the body has stopped scrolling'`.
  - (b) `KanbanMouseDrag`, khối "Less than 4px is a press": nút tiêu đề "Hội thảo khách hàng" và tay cầm của "Nâng cấp máy chủ" được ấn như liên kết, bằng `real.dragAndDrop(el, el, { sourcePosition: half, targetPosition: { x: half.x + 3, y: half.y } })` (`half` của chính phần tử) thay cho `real.click`; assert giữ nguyên (`dealOpened` một lần; menu mở, `aria-expanded="true"`; `drags.count()` vẫn bằng `started`).
  - (c) `KanbanMouseDrops`, sau mỗi `await landed(root)` của ba lần thả không dời gì: `await expect(kit.link(n4)).toHaveFocus();`.
  - (d) Hai chữ `'2.5deg'` (`css(copy).rotate` trong `KanbanMouseDrag`; `rotate` mong đợi trong `KanbanReducedMotion`) thành `` `${TILT}deg` ``.
  - (e) `KanbanReducedMotion`: lần đo token (`--flg-duration-normal > 0` và lần thả đầu bằng `pressHeld`, `{ rotate, connected: true, durations: [token] }`) chạy trước `realUserEventFor(...)`; chỉ phần CDP và phím thật đứng sau `if (!real) return`.

- [ ] **Step 2: Chứng minh (b) cắn được.** Đổi tạm `half.x + 3` thành `half.x + 6` ở nút tiêu đề. Run: `… --project storybook-light --browser=chromium src/components/kanban -t "Kanban Mouse Drag$"`. Expected: FAIL `none of these presses became a drag`. Trả về `+ 3`.

- [ ] **Step 3: Chạy, thấy qua.** Run: ba lần `storybook-light` (chromium, firefox, webkit) của `src/components/kanban -t "Kanban Mouse Drag$|Kanban Mouse Drops|Kanban Reduced Motion"`; rồi chạy lại riêng `webkit` một lần nữa (story kéo từng chập chờn ở WebKit). Expected: PASS cả bốn lần; `pnpm lint && pnpm format:check && pnpm typecheck` sạch.

- [ ] **Step 4: Commit**

```bash
git add src/components/kanban/Kanban.stories.tsx
git commit -m "test(kanban): press the title button and the handle 3px, pin the focus after drops that move nothing, and wait for the wheel by frames

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 1: Tách `Kanban.stories.tsx` thành ba file story cùng `title`

**Files:**
- Create: `src/components/kanban/KanbanMoving.stories.tsx`, `src/components/kanban/KanbanDragging.stories.tsx`, `.storybook/kanban-deals.tsx`, `.storybook/kanban-queries.ts`, `.storybook/kanban-drag.ts`
- Modify: `src/components/kanban/Kanban.stories.tsx`
- Không đổi: `src/components/kanban/Kanban.mdx`

**Interfaces:**
- Consumes: không gì mới.
- Produces (các task sau nhập những tên này; tên nào hôm nay chỉ một file dùng mà Task 3, 4, 6 cần thì cũng vào module):
  - `.storybook/kanban-deals.tsx`: `kanbanDecorators: Decorator[]` (decorator `STORY_CSS`), `kanbanParameters` (axe `region` bật), `VI: Partial<KanbanLabels>`, `vi`, dữ liệu deal và ứng viên của mockup, `Lanes`, `applyMove`, `applySorted`, `MovingBoard`, `AnsweringBoard`, `dealColumn`, `dragColumns`.
  - `.storybook/kanban-queries.ts`: `WAIT`, `all`, `css`, `box`, `size`, `near`, `rootOf`, `column`, `bodyOf`, `card`, `handleOf`, `linkOf`, `middle`, `middleX`, `delay`, `settle`, `moveKeys`, `keysOf`, `voiceOf`, `marked`, `whereIs`, `followed`, `stays`.
  - `.storybook/kanban-drag.ts`: `ZONE`, `TILT`, `HELD`, `letGo`, `Point`, `HeldDrag`, `centreOf`, `pressHeld`, `lifted`, `popoverOf`, `floatingOf`, `animationsOf`, `landed`, `alphaOf`, `relativeTo`, `dropAt`, `slotPoint`, `dragsSeen`, `clicksOf`, `atSize`, `frameUntil`, `msOf`.
  - Ba file story, mỗi file `meta = { title: 'Components/Kanban', component: Kanban, decorators: kanbanDecorators, parameters: kanbanParameters } satisfies Meta<typeof Kanban>` (`title` là chữ tĩnh để indexer đọc).

- [ ] **Step 1: Chạy trước khi dời.** Run: ba lần `storybook-light` (chromium, firefox, webkit) của `src/components/kanban`. Expected: 37 story qua mỗi lần; ghi số vào ledger.

- [ ] **Step 2: Dời.** Quy tắc: mỗi story giữ nguyên tên export, `tags`, `parameters`, `beforeEach`, `render`, `play`, từng chữ. Story của khối B1 hành vi (`KanbanKeyMoves`, `KanbanMoveMenuKeys`, `KanbanAppRefuses`, `KanbanAsyncAnswer`, `KanbanAskFirst`) sang `KanbanMoving.stories.tsx`; khối B2 hành vi (`KanbanMouseDrag`, `KanbanMouseDrops`, `KanbanTouchHandle`, `KanbanLateAnswer`, `KanbanCardGrows`, `KanbanAutoScroll`, `KanbanPhoneAutoScroll`, `KanbanReducedMotion`) sang `KanbanDragging.stories.tsx`; còn lại ở `Kanban.stories.tsx`. Helper và hằng (kể cả spy `fn()` ở cấp module) chỉ một file dùng thì đi theo story của file đó; hai file trở lên, hay có trong danh sách Produces, vào module đúng loại (dữ liệu, bảng và lời → `kanban-deals.tsx`; truy vấn DOM, phím, câu đọc → `kanban-queries.ts`; lần kéo, khung hình, khung nhìn → `kanban-drag.ts`), chỉ thêm `export`. Chú thích đầu mỗi khối đi cùng khối. Mỗi file mới mở bằng một chú thích nói nó là phần nào của story Kanban và vì sao cùng `title`.

- [ ] **Step 3: Kiểm dời nguyên văn.** Viết `split-check.mjs` ở thư mục nháp: đọc `git show HEAD:src/components/kanban/Kanban.stories.tsx` và sáu file mới; bỏ các câu `import` (cả nhiều dòng), khối `meta` và `export default`; mọi dòng còn lại của file cũ phải có trong hợp sáu file đúng số lần, nguyên văn hay chỉ thêm `export ` ở đầu; dòng thừa của hợp chỉ được là `import`, ba khối `meta`, và chú thích đầu file. Run: `node <nháp>/split-check.mjs`. Expected: `verbatim: OK`.

- [ ] **Step 4: Id, cỡ, kiểu.** Run: `pnpm build-storybook`, rồi lệnh `node -e` của Chuẩn bị ghi ra `kanban-ids-after.txt`, `diff` với `kanban-ids-before.txt`. Expected: không khác (37 id, cùng tag); trang `components-kanban--docs` vẫn là MDX. `wc -l` mỗi file story ≤ 2 500 (dự kiến khoảng 2 000, 1 150, 1 450). `pnpm lint && pnpm format:check && pnpm typecheck && pnpm check:docs-tables` sạch.

- [ ] **Step 5: Chạy sau khi dời.** Run: sáu lần chạy của `src/components/kanban`. Expected: 37 story qua mỗi lần (cùng số với Step 1); không ảnh chuẩn nào được đụng (`git status` không có `tests/visual/__screenshots__`).

- [ ] **Step 6: Commit**

```bash
git add src/components/kanban/Kanban.stories.tsx src/components/kanban/KanbanMoving.stories.tsx src/components/kanban/KanbanDragging.stories.tsx .storybook/kanban-deals.tsx .storybook/kanban-queries.ts .storybook/kanban-drag.ts
git commit -m "refactor(stories): split the Kanban stories into the looks, the moves and the drags, with their shared helpers in .storybook

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: Dữ liệu, hàm thuần và phần tử thẻ của trang Pipeline

**Files:**
- Create: `src/docs/pipeline-example/deals.ts`, `src/docs/pipeline-example/candidates.ts`, `src/docs/pipeline-example/cards.tsx`, `src/docs/pipeline-example/labels.tsx`, `src/docs/pipeline-example/icons.tsx`
- Test: `src/docs/pipeline-example/deals.test.ts`, `src/docs/pipeline-example/candidates.test.ts`, `src/docs/pipeline-example/cards.test.tsx`

**Interfaces:**
- Consumes: `KanbanCard`, `Avatar`, `Badge`, `Rating`, kiểu `KanbanLabels`, `KanbanTone`, `TimelineLabels`, `InlineEditLabels`, `SearchFieldLabels`, `ToasterLabels` từ `'../../index'`.
- Produces:
  - `deals.ts`: `type StageId = 'prospect' | 'contact' | 'negotiation' | 'won' | 'lost'`; `type OwnerId = 'TB' | 'LH' | 'PH' | 'VL'`; `interface DealActivity { id: string; time: string; title: string; tone?: 'accent' | 'success' | 'danger'; note?: string }`; `interface Deal { id: string; title: string; company: string; amount: number; stage: StageId; owner: OwnerId; due?: string; signedOn?: string; priority?: boolean; negotiated?: boolean; lostReason?: string; activities: readonly DealActivity[] }`; `interface Stage { id: StageId; title: string; tone: KanbanTone; limit?: number; collapsed?: boolean }`; `interface DealPlace { stage: StageId; after: string | null; before: string | null }`; `interface DealFilter { query: string; owner: OwnerId | 'all' }`; hằng `STAGES`, `OWNERS`, `INITIAL_DEALS`, `LOST_REASONS`, `EXAMPLE_TODAY = '2026-11-14'`, `EXAMPLE_NOW = '2026-11-14T12:00:00+07:00'`, `EXAMPLE_ZONE = 'Asia/Ho_Chi_Minh'`; `moneyFull(amount: number): string`; `moneyShort(amount: number): string`; `dayMonth(date: string): string`; `daysBetween(from: string, to: string): number`; `matchesFilter(deal: Deal, filter: DealFilter): boolean`; `placeOf(deals: readonly Deal[], id: string): DealPlace | null`; `placeDeal(deals: readonly Deal[], id: string, place: DealPlace, change?: Partial<Omit<Deal, 'id' | 'stage'>>): Deal[]`.
  - `candidates.ts`: `type HireStageId = 'applied' | 'screening' | 'interview' | 'offer' | 'hired'`; `interface Candidate { id: string; name: string; initials: string; source: string; score: 1 | 2 | 3 | 4 | 5; days: number; interviewAt?: string; stage: HireStageId }`; `interface HireStage { id: HireStageId; title: string; tone: KanbanTone; empty?: string }`; hằng `HIRE_STAGES`, `INITIAL_CANDIDATES`; `byScore(a: Candidate, b: Candidate): number`; `moveCandidate(list: readonly Candidate[], id: string, stage: HireStageId): Candidate[]`.
  - `cards.tsx`: `interface DealCardOptions { current: boolean; onOpen: (id: string) => void }`; `dealCard(deal: Deal, options: DealCardOptions): ReactElement`; `useDealCards(currentId: string | null, onOpen: (id: string) => void): (deal: Deal) => ReactElement`; `candidateCard(candidate: Candidate): ReactElement`; `useCandidateCards(): (candidate: Candidate) => ReactElement`.
  - `labels.tsx` (có JSX: `hint` của `EDIT_LABELS`): `KANBAN_LABELS: Partial<KanbanLabels>`, `TIMELINE_LABELS: Partial<TimelineLabels>`, `EDIT_LABELS: Partial<InlineEditLabels>`, `SEARCH_LABELS: Partial<SearchFieldLabels>`, `TOASTER_LABELS: Partial<ToasterLabels>`.
  - `icons.tsx`: `CalendarIcon`, `CheckIcon`, `ClockIcon`, `AlertCircleIcon` (`() => ReactElement`).

**Dữ liệu CRM** (deal của KC1, cộng năm deal thua; số tiền là đồng; `created` là giờ `+07:00`, hoạt động "Tạo deal" `success` của deal; `negotiated: true` ở mọi deal `negotiation`, `won`, `lost`):

| id | title | company | amount | stage | owner | khác | created |
|---|---|---|---|---|---|---|---|
| p1 | Phần mềm kế toán | Công ty CP Minh Long | 85 000 000 | prospect | PH | due 2026-11-30 | 2026-11-02T09:00 |
| p2 | Thiết bị văn phòng | Hoà Bình Group | 240 000 000 | prospect | VL | due 2026-12-15 | 2026-11-04T10:30 |
| p3 | Đào tạo nhân sự | Sao Việt Academy | 60 000 000 | prospect | PH | — | 2026-11-06T14:00 |
| p4 | Camera an ninh | Khách sạn Biển Xanh | 400 000 000 | prospect | TB | due 2026-12-05 | 2026-11-09T08:45 |
| c1 | Gói CRM 50 người dùng | Đại Dương Logistics | 450 000 000 | contact | VL | due 2026-11-28 | 2026-10-20T09:15 |
| c2 | Bảo trì hệ thống 2027 | Cảng Tân Thuận | 180 000 000 | contact | TB | due 2026-11-10 | 2026-10-15T15:00 |
| n1 | Gia hạn hợp đồng 2027 | Công ty TNHH An Phát | 1 200 000 000 | negotiation | TB | due 2026-11-20, priority | 2026-11-05T08:30 |
| n2 | Nâng cấp máy chủ | Ngân hàng Phương Nam | 2 300 000 000 | negotiation | LH | due 2026-11-30 | 2026-10-08T10:00 |
| n3 | Bản quyền Office 365 | Trường Quốc tế Á Châu | 320 000 000 | negotiation | PH | due 2026-11-25 | 2026-10-12T11:20 |
| n4 | Tủ điện công nghiệp | Nhà máy Đức Thành | 760 000 000 | negotiation | VL | due 2026-12-02 | 2026-10-18T13:40 |
| w1 | Hệ thống chấm công | Siêu thị Mai Linh | 150 000 000 | won | LH | signedOn 2026-11-12 | 2026-09-22T09:30 |
| w2 | Website thương mại | Thời trang Cỏ May | 95 000 000 | won | PH | signedOn 2026-11-09 | 2026-09-30T16:00 |
| l1 | Phần mềm bán hàng | Cửa hàng Thiên Phú | 120 000 000 | lost | PH | lostReason Giá cao hơn đối thủ | 2026-09-14T10:00 |
| l2 | Máy in văn phòng | Văn phòng luật Hồng Đức | 45 000 000 | lost | VL | lostReason Khách hoãn dự án | 2026-09-18T11:00 |
| l3 | Gói bảo hành 2026 | Bệnh viện Tâm An | 210 000 000 | lost | TB | lostReason Chọn nhà cung cấp khác | 2026-09-25T14:30 |
| l4 | Màn hình LED | Trung tâm Hội nghị Sông Hàn | 530 000 000 | lost | LH | lostReason Không đủ ngân sách | 2026-10-01T09:00 |
| l5 | Tổng đài IP | Công ty Vận tải Bắc Nam | 95 000 000 | lost | PH | lostReason Giá cao hơn đối thủ | 2026-10-05T15:30 |

- n1 có thêm, mới nhất trước: "Cuộc gọi với Nguyễn Minh Anh" `2026-11-14T09:15:00+07:00`, "Email: Báo giá gia hạn 2027" `2026-11-13T16:20:00+07:00` (TL1). `activities` luôn mới nhất trước.
- `OWNERS`: TB Trần Quốc Bảo, LH Lê Thu Hà, PH Phạm Gia Huy, VL Võ Ngọc Lan.
- `STAGES`: prospect "Tiềm năng" `neutral`; contact "Tiếp cận" `neutral`; negotiation "Đàm phán" `accent`, `limit: 3`; won "Chốt thắng" `success`; lost "Chốt thua" `danger`, `collapsed: true`.
- `LOST_REASONS`: "Giá cao hơn đối thủ", "Khách hoãn dự án", "Không đủ ngân sách", "Chọn nhà cung cấp khác", "Khác".

**Dữ liệu HRM** (`days` là số ngày ở bước này):

| id | name | initials | source | score | stage | days | khác |
|---|---|---|---|---|---|---|---|
| a1 | Nguyễn Thu Trang | NT | TopCV · 1 năm kinh nghiệm | 3 | applied | 1 | |
| a2 | Trần Đức Anh | ĐA | LinkedIn · 4 năm kinh nghiệm | 4 | applied | 2 | |
| a3 | Phạm Minh Châu | MC | Website công ty | 2 | applied | 5 | |
| a4 | Vũ Quang Huy | QH | Giới thiệu nội bộ | 3 | applied | 9 | |
| s1 | Lê Hoàng Anh | HA | TopCV · 3 năm kinh nghiệm | 4 | screening | 2 | |
| s2 | Đỗ Ngọc Mai | NM | LinkedIn | 5 | screening | 4 | |
| s3 | Ngô Văn Tùng | VT | Hội chợ việc làm | 3 | screening | 7 | |
| h1 | Đặng Minh Khoa | ĐK | TopCV · 2 năm kinh nghiệm | 4 | interview | 3 | |
| h2 | Bùi Thanh Tâm | BT | LinkedIn | 4 | interview | 1 | interviewAt 2026-11-16T09:00:00+07:00 |
| h3 | Hoàng Yến Nhi | HN | Giới thiệu nội bộ | 3 | interview | 8 | |
| o1 | Mai Anh Thư | AT | LinkedIn · 5 năm kinh nghiệm | 5 | offer | 1 | |

- `HIRE_STAGES`: applied "Ứng tuyển" `neutral`; screening "Sàng lọc" `neutral`; interview "Phỏng vấn" `accent`; offer "Đề nghị" `warning`; hired "Nhận việc" `success`, `empty: 'Chưa có ứng viên'`.

**Phần tử thẻ:**
- `dealCard`: `<KanbanCard key={id} value={id} title={title} description={company} badge={priority ? <Badge variant="warning">Ưu tiên cao</Badge> : undefined} meta={…} end={<Avatar size="sm" alt={OWNERS[owner]} fallback={owner} />} locked={signedOn !== undefined} onSelect={() => onOpen(id)} current={current} />`. `meta` = `<strong>{moneyFull(amount)}</strong>` rồi, nếu có phần sau, `<span>·</span>` và đúng một trong: `signedOn` → `<span><CheckIcon />Đã ký {dayMonth(signedOn)}</span>`; `stage === 'lost'` → `<span>{lostReason}</span>`; `due` trước `EXAMPLE_TODAY` → `<span style={{ color: 'var(--flg-danger)', fontWeight: 500 }}><AlertCircleIcon />{dayMonth(due)} · Quá hạn {n} ngày</span>`; `due` → `<span><CalendarIcon />{dayMonth(due)}</span>`; không có gì → không "·".
- `candidateCard`: `href={`#ung-vien-${id}`}`, `description={source}`, `end` Avatar (`alt={name}`, `fallback={initials}`), `meta` = `<Rating size="sm" readOnly value={score} labels={{ readOnly: (value, max) => `Đánh giá ${value} trên ${max}` }} />` rồi đúng một trong: `interviewAt` → `<Badge variant="accent"><ClockIcon />Phỏng vấn {dd/mm hh:mm}</Badge>` (cắt chuỗi ISO, không `Intl`); `days === 0` → `<span><ClockIcon />Mới vào bước này</span>`; `days >= 7` → `<span style={{ color: 'var(--flg-warning)', fontWeight: 500 }}><AlertCircleIcon />{days} ngày ở bước này</span>`; còn lại → `<span><ClockIcon />{days} ngày ở bước này</span>`.

**Lời:** `KANBAN_LABELS` là bản sao đúng từng chữ của `VI` (sau Task 1 ở `.storybook/kanban-deals.tsx`); `TIMELINE_LABELS` bản sao của `CustomerRecord.tsx:96-102`; `EDIT_LABELS` bản sao của `record-page-example/shared.tsx:29-39`; `SEARCH_LABELS = { clear: 'Xoá chữ tìm' }`; `TOASTER_LABELS = { region: 'Thông báo', dismiss: 'Đóng thông báo', success: 'Thành công', error: 'Lỗi', warning: 'Cảnh báo', info: 'Thông tin' }`. Mỗi file chép có chú thích nói nó chép từ đâu và vì sao (code của ví dụ phải tự đủ).

- [ ] **Step 1: Viết test**
  - `deals.test.ts`:
    - `'writes the amounts as the cards and the column totals do'`: `moneyFull(1_200_000_000) === '1.200.000.000 ₫'`; `moneyShort(785_000_000) === '785 tr ₫'`, `(630_000_000) === '630 tr ₫'`, `(4_580_000_000) === '4,58 tỷ ₫'`, `(1_200_000_000) === '1,20 tỷ ₫'`, `(0) === '0 ₫'`; `dayMonth('2026-11-20') === '20/11'`; `daysBetween('2026-11-10', EXAMPLE_TODAY) === 4`.
    - `'filters by the name without accents and by the owner'`: `matchesFilter(n1, { query: 'gia han', owner: 'all' })` và `'GIA HẠN'` → `true`; `matchesFilter(p3, { query: 'dao tao', owner: 'all' })` → `true` (đ gộp thành d); `matchesFilter(n1, { query: '', owner: 'PH' })` → `false`; `{ query: '', owner: 'all' }` → `true` với mọi deal.
    - `'finds the neighbours of a deal in its stage'`: `placeOf(INITIAL_DEALS, 'n3')` → `{ stage: 'negotiation', after: 'n2', before: 'n4' }`; `'p1'` → `{ stage: 'prospect', after: null, before: 'p2' }`; `'zz'` → `null`.
    - `'inserts by the keys, as a filtered board asks'` (Review Focus 1): ids theo thứ tự của giai đoạn sau `placeDeal(INITIAL_DEALS, 'p1', { stage: 'negotiation', after: null, before: 'n3' })` là `['n1', 'n2', 'p1', 'n3', 'n4']`; `placeDeal(INITIAL_DEALS, 'n2', { stage: 'contact', after: null, before: null })` cho `contact` là `['n2', 'c1', 'c2']`; `placeDeal(INITIAL_DEALS, 'n1', { stage: 'won', after: 'w2', before: null })` cho `won` là `['w1', 'w2', 'n1']`; `placeDeal(INITIAL_DEALS.filter((deal) => deal.stage !== 'contact'), 'p1', { stage: 'contact', after: null, before: null })` (giai đoạn không còn deal nào) → p1 ở cuối mảng với `stage: 'contact'`; `change` được gộp (`{ negotiated: true }`); mọi deal khác giữ nguyên đối tượng (`toBe`).
    - `'puts a deal back where it was'`: sau hai lần `placeDeal` của p1, `placeDeal(moved, 'p1', placeOf(INITIAL_DEALS, 'p1')!)` cho thứ tự id bằng `INITIAL_DEALS`.
  - `candidates.test.ts` (Review Focus 5): `'sorts by the score, then by the name'`: ứng viên `interview` của `INITIAL_CANDIDATES` sắp bằng `byScore` → `['h2', 'h1', 'h3']`; `applied` → `['a2', 'a1', 'a4', 'a3']`; sau `moveCandidate(…, 's1', 'interview')` → `['h2', 'h1', 's1', 'h3']`. `'moves a candidate to the start of its new step'`: `s1` có `stage: 'interview'`, `days: 0`; `moveCandidate(…, 'h2', 'offer')` bỏ `interviewAt`; mọi ứng viên khác giữ nguyên đối tượng.
  - `cards.test.tsx` (Review Focus 3): `'draws the facts of KC1'`: render `<Kanban aria-label="Thử" locale="vi-VN"><KanbanColumn value="x" title="X">{dealCard(c2, { current: false, onOpen })}{dealCard(w1, …)}</KanbanColumn></Kanban>` → chữ `'180.000.000 ₫'`, `'10/11 · Quá hạn 4 ngày'`, `'Đã ký 12/11'`; thẻ w1 có `data-locked`; bấm tiêu đề c2 → `onOpen` gọi với `'c2'`. `'keeps the element of a deal that did not change'`: `renderHook` của `useDealCards(null, onOpen)` → cùng đối tượng deal cho phần tử `toBe` nhau; `{ ...n1, title: 'Gia hạn hợp đồng 2028' }` cho phần tử khác; `rerender` với `currentId = 'n1'` → phần tử của n1 mới, `props.current === true`, phần tử của n2 vẫn `toBe` cái cũ.

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/docs/pipeline-example`. Expected: FAIL, không tìm thấy module `./deals`, `./candidates`, `./cards`.

- [ ] **Step 3: Viết năm file** theo Interfaces, hai bảng dữ liệu và "Phần tử thẻ". `placeDeal`: bỏ deal ra; chèn ngay sau `after` nếu có trong phần còn lại, không thì ngay trước `before`, không thì ngay trước deal đầu tiên của `stage`, không thì ở cuối; deal được dời là đối tượng mới `{ ...deal, ...change, stage }`. `matchesFilter` gộp chữ bằng `toLocaleLowerCase('vi').normalize('NFD').replace(/\p{M}/gu, '').replace(/đ/g, 'd')`. `moneyFull` dùng `Intl.NumberFormat('vi-VN')`; `moneyShort`: `0` → `'0 ₫'`; từ 1 tỷ → hai chữ số thập phân với dấu phẩy và `' tỷ ₫'`; dưới đó → số triệu làm tròn và `' tr ₫'` (công thức `totalOf` của story B1).

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; `pnpm lint && pnpm typecheck`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/docs/pipeline-example
git commit -m "docs: the data, the pure moves and the cached card elements of Examples/Pipeline

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: Bảng CRM "Pipeline bán hàng"

**Files:**
- Create: `src/docs/pipeline-example/SalesPipeline.tsx`, `src/docs/pipeline-example/LostReasonDialog.tsx`, `src/docs/pipeline-example/DealDrawer.tsx`, `src/docs/pipeline-example/pipeline.css`, `src/docs/PipelineExample.stories.tsx`

**Interfaces:**
- Consumes: Task 2 (mọi tên của `deals.ts`, `cards.tsx`, `labels.tsx`); `realUserEventFor` (`.storybook/real-input.ts`); `onPlatform` (`.storybook/platform.ts`); `PAGE_RULES` (`.storybook/app-shell-demo.tsx`); `WAIT`, `all`, `box`, `column`, `card`, `whereIs`, `moveKeys`, `voiceOf`, `settle`, `delay` (`.storybook/kanban-queries.ts`); từ gốc gói: `Kanban`, `KanbanColumn`, `SearchField`, `Select`, `SelectItem`, `Switch`, `Field`, `Textarea`, `Button`, `Dialog`, `DialogContent`, `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogFooter`, `DialogClose`, `Drawer`, `DrawerContent`, `DrawerHeader`, `DrawerTitle`, `DrawerDescription`, `DrawerFooter`, `DrawerClose`, `DescriptionList`, `DescriptionItem`, `InlineEdit`, `Avatar`, `Timeline`, `TimelineItem`, `Toaster`, `toast`.
- Produces: `SalesPipeline(): ReactElement` (`'use client'`); `SAVE_DELAY_MS = 800` (export, story chờ theo nó); `LostReasonDialog({ deal, onConfirm, onCancel }: { deal: Deal | null; onConfirm: (reason: string, note: string) => void; onCancel: () => void }): ReactElement`; `DealDrawer({ deal, onClose, onRename }: { deal: Deal | null; onClose: () => void; onRename: (id: string, title: string) => void }): ReactElement`; file story `title: 'Examples/Pipeline'` với `A_PAGE = { stage: 'page', a11y: { config: { rules: PAGE_RULES } } }`, story `PipelineCrmFlows`, `PipelineCrmSaves` (`no-visual`).

**Trang:**
- `div.pipeline-page`: `header.pipeline-head` với `h1.pipeline-title` "Pipeline bán hàng" (`id` từ `useId`) và `p.pipeline-sub` "Lumen CRM · 17 deal"; `div.pipeline-toolbar`: `SearchField` `aria-label="Tìm deal"` `placeholder="Tìm theo tên deal"` `labels={SEARCH_LABELS}`; `Select` `aria-label="Người phụ trách"` với "Tất cả người phụ trách" (`all`) rồi bốn người theo thứ tự TB, LH, PH, VL; `Switch` "Lưu đôi khi thất bại"; `div.pipeline-board` chứa `Kanban` `aria-labelledby={titleId}` `headingLevel={2}` `locale="vi-VN"` `labels={KANBAN_LABELS}` `onCardMove` `canMove` (Claude chốt 3), mỗi giai đoạn một `KanbanColumn` (`tone`, `limit`, `collapsible` và `defaultCollapsed` cho `lost`, `count` và `summary` và `empty` theo Claude chốt 4); rồi `LostReasonDialog`, `DealDrawer`, `<Toaster labels={TOASTER_LABELS} />`.
- **Một lần dời** (không phải tới `lost`): `place = placeOf(deals, card)`; `placeDeal(deals, card, { stage: to.column, after: to.after, before: to.before }, { negotiated: …, lostReason: undefined khi rời lost, activities: [{ id, time: EXAMPLE_NOW, title: `Chuyển giai đoạn ${from} → ${to}`, tone: 'accent' }, …cũ] })`, rồi lưu theo Claude chốt 5. Toast hỏng: `toast.error({ title: 'Không lưu được', description: `${title} đã về ${stageTitle}.` })`.
- **Tới `lost`:** giữ `move` chờ; `LostReasonDialog`: `Dialog open={deal !== null}`, `DialogTitle` "Lý do chốt thua", `DialogDescription` `Deal “${title}” sẽ chuyển sang Chốt thua.`; `Field label="Lý do"` với `Select` (`placeholder="Chọn lý do"`, `LOST_REASONS`), lỗi "Chọn một lý do" khi gửi mà chưa chọn; `Field label="Ghi chú"` với `Textarea` (`rows={3}`); `DialogFooter`: `DialogClose` "Huỷ" (`secondary`), `Button type="submit" variant="danger"` "Chốt thua". Xác nhận → dời như trên với `lostReason`, hoạt động `Chuyển giai đoạn … → Chốt thua: ${reason}` (`tone: 'danger'`, `note`).
- **Drawer:** bấm tiêu đề thẻ → `DealDrawer` của deal (thẻ `current`); `DrawerTitle` là tên deal, `DrawerDescription` `${company} · ${stageTitle}`; `DescriptionList divided`: "Tên deal" (`InlineEdit`, `labels={EDIT_LABELS}`, `validate` rỗng → "Tên deal không được để trống"), "Giá trị", "Người phụ trách" (Avatar `sm` và tên), "Hạn chốt" (`dd/mm/yyyy`, "Đã ký dd/mm/yyyy", hay "—"), "Lý do thua" (chỉ deal thua); `h3` "Hoạt động" và `Timeline size="sm" groupBy="day" locale="vi-VN" labels={TIMELINE_LABELS} now={EXAMPLE_NOW} timeZone={EXAMPLE_ZONE}` với các hoạt động (`note` là nội dung mục); `DrawerFooter` với `DrawerClose` "Đóng".
- **`pipeline.css`** (chú thích đầu file: không trong layer; không gì là của lib): `.pipeline-page` `box-sizing: border-box; display: flex; flex-direction: column; gap: 16px; height: 100dvh; padding: 24px; font-family: var(--flg-font-sans); color: var(--flg-text)`, là container `pipeline / inline-size` (đầy hàng bằng chuỗi từ khoá kéo giãn như `.record-page`); `.pipeline-title` `margin: 0; font-size: var(--flg-text-lg); font-weight: var(--flg-weight-semibold)`; `.pipeline-sub` `margin: 2px 0 0; font-size: var(--flg-text-xs); color: var(--flg-text-muted)`; `.pipeline-toolbar` `display: flex; flex-wrap: wrap; align-items: center; gap: 12px`, ô tìm rộng 280px, Select 240px, Switch `margin-left: auto`; `@container pipeline (width < 600px)`: ô tìm và Select rộng 100%, Switch `margin-left: 0`; `.pipeline-board` `flex: 1; min-height: 0`; ba quy tắc nội dung của KC1 (Claude chốt 9).

- [ ] **Step 1: Viết story hành vi trước** (`tags: ['no-visual']`, `parameters: A_PAGE`, `beforeEach: [onPlatform('other'), mathRandom, dismissToasts]` với `mathRandom` = `spyOn(Math, 'random').mockReturnValue(0.9)`, trả hàm `mockRestore`, và `dismissToasts` trả `() => toast.dismiss()`; `render` là `<main><SalesPipeline /></main>`; cả hai lấy phím thật qua `realUserEventFor`):
  - `PipelineCrmFlows`, theo thứ tự, mỗi bước bắt đầu từ trạng thái bước trước để lại:
    1. Đúng một `h1` "Pipeline bán hàng"; bốn vùng cột và nút dải "Chốt thua, 5 thẻ"; chữ ẩn số thẻ của Đàm phán `'4 thẻ, vượt giới hạn 3'`; tổng `'785 tr ₫'`, `'630 tr ₫'`, `'4,58 tỷ ₫'`, `'245 tr ₫'`.
    2. Gõ "gia han" vào "Tìm deal" → Đàm phán chỉ còn "Gia hạn hợp đồng 2027", tổng `'1,20 tỷ ₫'`, chữ ẩn vẫn `'4 thẻ, vượt giới hạn 3'`; Tiềm năng có ô trống "Không có deal khớp bộ lọc" và tổng `'0 ₫'`. Bấm "Xoá chữ tìm".
    3. (Review Focus 1, 4) Chọn "Phạm Gia Huy" → Tiềm năng thấy p1, p3 (`'145 tr ₫'`), Tiếp cận trống (`'0 ₫'`), Đàm phán thấy n3 (`'320 tr ₫'`). Focus tiêu đề "Phần mềm kế toán", `moveKeys('ArrowRight')` → `voice.says('Phần mềm kế toán đã sang Tiếp cận, vị trí 1 trên 1')`, Tiếp cận `'85 tr ₫'`, Tiềm năng `'60 tr ₫'`; `moveKeys('ArrowRight')` lần nữa → Đàm phán thấy p1 rồi n3 (`'405 tr ₫'`), chữ ẩn `'5 thẻ, vượt giới hạn 3'`, focus ở tiêu đề p1. Chọn "Tất cả người phụ trách" → `whereIs` cho Đàm phán: Gia hạn hợp đồng 2027 (0), Nâng cấp máy chủ (1), Phần mềm kế toán (2), Bản quyền Office 365 (3), Tủ điện công nghiệp (4); Tiếp cận: Gói CRM 50 người dùng (0), Bảo trì hệ thống 2027 (1).
    4. Focus "Nâng cấp máy chủ", `moveKeys('ArrowLeft')` → `'Nâng cấp máy chủ đã sang Tiếp cận, vị trí 2 trên 3'`; `moveKeys('ArrowLeft')` → `'Nâng cấp máy chủ không sang Tiềm năng được: Deal đã qua đàm phán'`, thẻ ở nguyên Tiếp cận (1).
    5. Focus "Tủ điện công nghiệp", `{Shift>}{F10}{/Shift}` → menu "Dời Tủ điện công nghiệp", chọn radio "Chốt thua" → `voice.says('Tủ điện công nghiệp đã sang đầu cột Chốt thua, cột đang thu gọn')` (câu của bảng, nói trước khi app hỏi: Claude chốt 2) và dialog "Lý do chốt thua" mở; bấm "Huỷ" → dialog đóng, thẻ ở Đàm phán (3), focus ở tiêu đề của nó. Lại menu → "Chốt thua" → chọn "Không đủ ngân sách" trong "Lý do", bấm "Chốt thua" → dialog đóng; nút dải "Chốt thua, 6 thẻ" có focus; Đàm phán còn Gia hạn hợp đồng 2027, Phần mềm kế toán, Bản quyền Office 365.
    6. (Review Focus 3) Bấm tiêu đề "Gia hạn hợp đồng 2027" → dialog tên "Gia hạn hợp đồng 2027" mở; tiêu đề thẻ có `aria-current="true"`; Timeline trong Drawer có "Tạo deal" và "Cuộc gọi với Nguyễn Minh Anh". Bấm "Sửa Tên deal", thay bằng "Gia hạn hợp đồng 2028", Enter → vùng live của InlineEdit có "Đã lưu". Esc → Drawer đóng; thẻ có tiêu đề "Gia hạn hợp đồng 2028" ở Đàm phán (0); không phần tử nào có `aria-current`; focus ở tiêu đề đó.
  - `PipelineCrmSaves` (Review Focus 2), từ dữ liệu đầu: bật "Lưu đôi khi thất bại"; `random.mockReturnValueOnce(0)`; focus "Gói CRM 50 người dùng", `moveKeys('ArrowRight')` (sang Đàm phán (0), lần lưu này hỏng), chờ focus theo thẻ sang đó, rồi ngay `moveKeys('ArrowRight')` (sang Chốt thắng (0), lần lưu này được); `await delay(SAVE_DELAY_MS * 2 + 400)` → thẻ ở Chốt thắng (0), Toaster không có "Không lưu được". `random.mockReturnValueOnce(0)`; focus "Bảo trì hệ thống 2027", `moveKeys('ArrowRight')` → thẻ ở Đàm phán (0); chờ tới khi Toaster có "Không lưu được" và "Bảo trì hệ thống 2027 đã về Tiếp cận." → thẻ ở Tiếp cận (0), focus ở tiêu đề của nó.

  Run: ba lần `storybook-light` của `src/docs/PipelineExample.stories.tsx`. Expected: FAIL (không tìm thấy `./pipeline-example/SalesPipeline`).

- [ ] **Step 2: Viết bốn file của bảng** theo "Trang" và Claude chốt 2–6, 8. Hàm lưu giả rút `Math.random()` ngay lúc được gọi (lúc dời), không lúc hẹn giờ chạy, để `mockReturnValueOnce` của story trúng đúng lần dời. Hai chỗ focus dựa vào lib, story là phép kiểm: sau "Huỷ", Dialog trả focus về phần tử có focus lúc nó mở (tiêu đề thẻ, vì commit đóng menu đã trả focus cho thẻ trước layout effect của Dialog, `use-card-focus.ts:401-407`, `internal/focus.ts` `returnFocus`); sau lần lưu hỏng, bảng đưa focus theo thẻ được app trả về cột cũ. Một trong hai đỏ vì lib thì đó là lỗi thật (Global Constraints), không vá trong ví dụ bằng `focus()` tay.

- [ ] **Step 3: Chạy, thấy qua.** Run: ba lần `storybook-light` (chromium, firefox, webkit) của `src/docs/PipelineExample.stories.tsx`; `pnpm lint && pnpm format:check && pnpm typecheck`. Expected: PASS, axe sạch (`heading-order`, `region`, `landmark-unique`, `aria-allowed-attr`).

- [ ] **Step 4: Commit**

```bash
git add src/docs/pipeline-example/SalesPipeline.tsx src/docs/pipeline-example/LostReasonDialog.tsx src/docs/pipeline-example/DealDrawer.tsx src/docs/pipeline-example/pipeline.css src/docs/PipelineExample.stories.tsx
git commit -m "docs: the sales pipeline of Examples/Pipeline, with a filter, a reason for a lost deal, a Drawer and optimistic saves

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: Bảng HRM tuyển dụng "Chuyên viên kinh doanh"

**Files:**
- Create: `src/docs/pipeline-example/RecruitingPipeline.tsx`
- Modify: `src/docs/PipelineExample.stories.tsx`

**Interfaces:**
- Consumes: Task 2 (`HIRE_STAGES`, `INITIAL_CANDIDATES`, `byScore`, `moveCandidate`, `useCandidateCards`, `KANBAN_LABELS`); Task 3 (`pipeline.css`, `A_PAGE`); `dropAt`, `centreOf`, `landed`, `clicksOf` (`.storybook/kanban-drag.ts`); `voiceOf`, `moveKeys`, `whereIs`, `column`, `bodyOf`, `rootOf` (`.storybook/kanban-queries.ts`).
- Produces: `RecruitingPipeline(): ReactElement` (`'use client'`); story `PipelineHrmFlows` (`no-visual`).

**Trang:** cùng khung `.pipeline-page` với `h1` "Tuyển dụng: Chuyên viên kinh doanh" và `p.pipeline-sub` "Phòng Kinh doanh · 11 ứng viên", không thanh lọc; `Kanban` `aria-labelledby` `h1`, `order="sorted"`, `headingLevel={2}`, `locale="vi-VN"`, `labels={KANBAN_LABELS}`, `onCardMove={({ card, to }) => setList((list) => moveCandidate(list, String(card), to.column as HireStageId))}`; mỗi bước một `KanbanColumn` (`tone`, `empty` của bước), thẻ là ứng viên của bước sắp bằng `byScore`, phần tử qua `useCandidateCards()`.

- [ ] **Step 1: Viết `PipelineHrmFlows`** (`tags: ['no-visual']`, `parameters: A_PAGE`, `beforeEach: [onPlatform('other')]`, click guard trên mọi `a[href]`, phím và chuột thật qua `realUserEventFor`): một `h1`; gốc bảng `data-order="sorted"`; Phỏng vấn theo thứ tự Bùi Thanh Tâm, Đặng Minh Khoa, Hoàng Yến Nhi; Nhận việc có ô trống "Chưa có ứng viên". (Review Focus 5) Focus liên kết "Lê Hoàng Anh", `moveKeys('ArrowRight')` → `voice.says('Lê Hoàng Anh đã sang Phỏng vấn')`; Phỏng vấn: Bùi Thanh Tâm, Đặng Minh Khoa, Lê Hoàng Anh, Hoàng Yến Nhi; focus ở liên kết "Lê Hoàng Anh"; thẻ đó có chữ "Mới vào bước này". `moveKeys('ArrowUp')` → `voice.says('Bảng này tự sắp thẻ, nên thẻ chỉ dời được sang cột khác.')`, thứ tự không đổi. `dropAt` thật của "Mai Anh Thư" lên `centreOf(bodyOf(column(root, 'Nhận việc')))` (bảng tự sắp nhận cả cột) → `landed`; Nhận việc có Mai Anh Thư, không còn ô trống; Đề nghị có ô trống "Chưa có thẻ" (`emptyColumn` của `KANBAN_LABELS`); click guard không nghe click nào.

  Run: ba lần `storybook-light` của `src/docs/PipelineExample.stories.tsx -t "Pipeline Hrm Flows"`. Expected: FAIL (không tìm thấy `./pipeline-example/RecruitingPipeline`).

- [ ] **Step 2: Viết `RecruitingPipeline.tsx`** theo "Trang".

- [ ] **Step 3: Chạy, thấy qua.** Run: ba lần `storybook-light` của cả file story; `pnpm lint && pnpm typecheck`. Expected: PASS ba story, axe sạch.

- [ ] **Step 4: Commit**

```bash
git add src/docs/pipeline-example/RecruitingPipeline.tsx src/docs/PipelineExample.stories.tsx
git commit -m "docs: the hiring pipeline of Examples/Pipeline, a board that keeps its candidates sorted by score

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Ba story giao diện và `PipelineExample.mdx`

**Files:**
- Modify: `src/docs/PipelineExample.stories.tsx`
- Create: `src/docs/PipelineExample.mdx`

**Interfaces:**
- Consumes: Task 3, 4; `withViewport` (`.storybook/viewport.ts`); `near` (`.storybook/kanban-queries.ts`); `StoryFrame` (`.storybook/story-frame.tsx`).
- Produces: story `examples-pipeline--pipeline-crm`, `--pipeline-hrm` (`tags: ['viewport-1280x720']`), `--pipeline-phone` (`tags: ['viewport-390x844']`, bảng CRM), `parameters: A_PAGE`, `beforeEach: [onPlatform('other')]`; trang docs `examples-pipeline--docs`.

- [ ] **Step 1: Viết ba story** với một `checkLook(root, width, height, kind)` chung (khuôn `checkLook` của `RecordPageExample.stories.tsx`): trong `withViewport` ở cỡ của tag: đúng một `h1`; `box(rootOf(root)).bottom ≤ innerHeight + 0.5` và `document.scrollingElement.scrollHeight ≤ innerHeight + 1` (trang vừa cửa sổ, bảng lấy phần còn lại); ở 1280px mỗi cột mở rộng `300` (`near`); ở 390px cột đầu rộng `0.85 ×` bề rộng gốc bảng (`near`) và gốc bảng cao `≥ 400`; CRM: có `.flg-kanban-strip` và cột Đàm phán có `data-over-limit`; HRM: cột Nhận việc có `.flg-kanban-empty`. Run: ba lần `storybook-light` của file. Expected: PASS ngay (story mới trên code đã có); ghi vào ledger rằng ba story chưa có ảnh chuẩn.

- [ ] **Step 2: `PipelineExample.mdx`** (khuôn `RecordPageExample.mdx`, `asShown` thay `'../../index'` bằng `'h2d-glass-ui'`): mở đầu (một pipeline của CRM và một của HRM, ghép từ khối có sẵn; không gì mới trong lib; CSS và dữ liệu là của ví dụ; code là code story chạy); "The sales pipeline" (`StoryFrame` `examples-pipeline--pipeline-crm`); "The hiring pipeline" (`--pipeline-hrm`); "On a phone" (`--pipeline-phone`, `phone`); "The parts" (mỗi khối một dòng trỏ tới trang của nó: Kanban, SearchField, Select, Switch, Dialog, Textarea, Drawer, DescriptionList, InlineEdit, Timeline, Toast, Avatar, Rating, Badge); "Moving deals" (dời lạc quan rồi lưu; hỏng thì trả về theo hàng xóm và Toast; lần hỏng đã bị lần dời sau thay thì bỏ; "Chốt thua" hỏi trước và không đổi gì khi huỷ; `canMove` với lý do; khi lọc thì chèn theo `to.after`/`to.before`, `count` là cả giai đoạn, `summary` là phần đang thấy); "Cards that stay the same" (`useDealCards`, vì sao `WeakMap` theo đối tượng deal, `current`); "A sorted board" (điểm rồi tên, câu đọc không có vị trí); "Headings and names" (một `h1`, cột `headingLevel={2}`, tiêu đề Drawer `h2`, "Hoạt động" `h3`, bảng mang tên của `h1`); "Server and client" (hai bảng là client vì `onCardMove`; bảng chỉ đọc viết thẳng trong Server Component, trỏ Kanban "On the server"); "The code" (`<Source code={asShown(…)} language="tsx" />` cho `deals.ts`, `candidates.ts`, `cards.tsx`, `labels.tsx`, `SalesPipeline.tsx`, `LostReasonDialog.tsx`, `DealDrawer.tsx`, `RecruitingPipeline.tsx`, `icons.tsx`; `language="css"` cho `pipeline.css`).

- [ ] **Step 3: Chạy, thấy qua.** Run: sáu lần chạy của `src/docs/PipelineExample.stories.tsx`; `pnpm lint && pnpm format:check && pnpm typecheck && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS sáu story mỗi lần, axe sạch (`page-has-heading-one`, `landmark-one-main`).

- [ ] **Step 4: Commit**

```bash
git add src/docs/PipelineExample.stories.tsx src/docs/PipelineExample.mdx
git commit -m "docs: the page Examples/Pipeline and the looks of its two boards and the phone

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: `KanbanPerf500` và hai lần kéo trên 500 thẻ

**Files:**
- Create: `src/components/kanban/KanbanAtScale.stories.tsx`
- Modify (chỉ khi tìm ra lỗi thật): file lib trong `src/components/kanban/` và test của nó

**Interfaces:**
- Consumes: `dealCard`, `useDealCards`, `INITIAL_DEALS`, `KANBAN_LABELS`, `Deal` (Task 2); `HELD`, `letGo`, `pressHeld`, `lifted`, `landed`, `dropAt`, `slotPoint`, `frameUntil`, `atSize`, `centreOf` (`.storybook/kanban-drag.ts`); `kanbanDecorators`, `kanbanParameters` (`.storybook/kanban-deals.tsx`); `all`, `box`, `bodyOf`, `column`, `middle`, `middleX` (`.storybook/kanban-queries.ts`); `DemoPage`, `PAGE_RULES` (`.storybook/app-shell-demo.tsx`); `realUserEventFor`; `onPlatform('other')`.
- Produces: story `components-kanban--kanban-perf-500`, `--kanban-full-column-target`, `--kanban-in-app-shell` (cả ba `no-visual`); harness `PerfBench({ layout }: { layout: PerfLayout })` với `type PerfLayout = 'box' | 'page' | 'shell'`; API DOM cho bench: nút `[data-bench="mount"]` (bật tắt bảng), `[data-bench="move"]`, `[data-bench="drag"]`, ô `input[data-bench="cache"]` ("Giữ phần tử thẻ", bật lúc đầu), `output[data-bench-result]` chứa JSON `{ kind: 'mount' | 'move' | 'drag'; ms?: number; p95?: number; max?: number; frames?: number; over33?: number; longTasks?: number[] }`; `meta = { title: 'Components/Kanban', decorators: kanbanDecorators, parameters: kanbanParameters, argTypes: { bench: { control: 'boolean' }, layout: { control: 'select', options: ['box', 'page', 'shell'] } } } satisfies Meta<PerfStoryArgs>` (không `component`: các args này không phải props của `Kanban`), `interface PerfStoryArgs { bench: boolean; layout: PerfLayout }`, `KanbanPerf500.args = { bench: false, layout: 'box' }`.

**Bảng 500 thẻ:** `PERF_SIZES = [200, 100, 60, 50, 40, 30, 15, 5]`, `PERF_TITLES = ['Tiềm năng', 'Tiếp cận', 'Đánh giá', 'Demo', 'Báo giá', 'Đàm phán', 'Ký hợp đồng', 'Chốt thắng']`, giá trị cột `c0`…`c7`; `manyDeals(sizes: readonly number[]): Deal[][]` lấy lần lượt 12 deal không thua của `INITIAL_DEALS` (p1…w2) làm nội dung, id `d<số chạy>`, tiêu đề `${base.title} ${số chạy + 1}`. App giữ `Deal[][]` và dời bất biến theo chỉ số (danh sách đầy đủ): mảng ngoài mới, mảng mới cho đúng hai cột đổi (`splice` trên bản sao), mọi cột và mọi deal khác giữ nguyên đối tượng (§3.12 "chỉ hai cột đổi"); phần tử qua `useDealCards(null, OPEN_NOTHING)` với `OPEN_NOTHING` là một hàm rỗng cấp module, để bộ đệm không bị dựng lại (ô cache bật), hay `dealCard` mỗi render (tắt). Bố cục: `box` = bảng trong `main` cao 640px (cột cuộn, hàng cuộn ngang); `page` = bảng không chiều cao trên trang; `shell` = bảng không chiều cao trong `DemoPage footer={false}`.
**Đo** (§3.12): `t0` là `performance.now()` ngay trước khi đổi state (bấm "mount"), hay lúc app nhận `onCardMove` (bấm "move": focus điểm focus của thẻ `d0` rồi gửi `keydown` `Control+Shift+ArrowRight`, lần sau `ArrowLeft`, để dữ liệu về như cũ); `t1` là lúc một tin `MessageChannel` gửi từ `requestAnimationFrame` đầu tiên sau commit tới nơi (sau khung hình đó); `ms = t1 - t0`. "drag": `driveDrag(root, DRAG_MS = 4000)` gửi `pointerdown` (id `HELD`, `mouse`) lên thẻ có tay cầm thứ ba của cột đầu, mỗi khung một `pointermove` trên đường: x từ giữa cột đầu tới mép phải hàng cột − 8 trong 1.5 s, đứng đó 0.5 s, về mép trái + 8 trong 1.5 s, đứng 0.5 s; y theo sóng tam giác chu kỳ 1 s giữa đỉnh phần thấy được của thân cột + 60 và đáy phần thấy được − 8 (trong khung nhìn); cuối cùng `pointercancel` và chờ hạ cánh; ghi khoảng cách các khung (p95 = phần tử `floor(0.95 n)` của dãy đã sắp, `max`, số khung, số khoảng > 33.4 ms) và `longtask` qua `PerformanceObserver` khi `PerformanceObserver.supportedEntryTypes` có nó.

- [ ] **Step 1: Viết ba story.**
  - `KanbanPerf500` (`tags: ['no-visual']`, `parameters: { stage: 'page' }`, `beforeEach: [onPlatform('other'), letGo]`; `args.bench` → `return` ngay): trong `atSize(1280, 720)`: ba lần (bấm "mount", đọc `ms`; bấm "mount" tắt); bấm "mount" lần nữa; ba lần "move"; một lần "drag". `console.info` một dòng `KanbanPerf500 <engine>: mount …, move …, drag p95 … max … frames … long tasks …`. Assert (Claude chốt 11): trung vị mount `≤ 750`, trung vị move `≤ 150` ở mọi engine; `p95 ≤ 50` khi engine là `chromium`; `frames > 60` ở mọi engine (lần kéo có chạy); lần kéo không gọi `onCardMove` (story giữ một `fn()`). Engine lấy từ `(await import('vitest/browser')).server.browser`, chỉ khi `globalThis.__vitest_browser__` (khuôn `realFinger` của `.storybook/real-input.ts`); ngoài Vitest: chỉ ghi số, không assert.
  - `KanbanFullColumnTarget` (`args: { bench: false, layout: 'page' }`, `tags: ['no-visual']`, `parameters: { stage: 'page' }`, `beforeEach: [letGo]`), trong `atSize(1280, 720)`: cuộn trang để thẻ cuối của Tiếp cận đứng ở `y ≈ 200`. Trước hết một `dropAt` thật (qua `realUserEventFor`, không cần tự cuộn) của thẻ có tay cầm cuối của Tiếp cận lên `slotPoint(Tiềm năng, j)`, với `j` là chỉ số của thẻ Tiềm năng đầu tiên có đỉnh dưới giữa cửa sổ → `onCardMove` cuối là `{ card, from: { column: 'c1', index }, to: { column: 'c0', index: j, after: <khoá thẻ j−1>, before: <khoá thẻ j> } }`, thẻ ở chỉ số `j` của Tiềm năng. Rồi `pressHeld` thẻ có tay cầm cuối mới của Tiếp cận; `to` giữa Tiềm năng, `y = innerHeight − 8`; `frameUntil` trang cuộn thêm `> 200`px, trong lúc đó `scrollLeft` của hàng cột không đổi và mọi thân cột có `scrollTop === 0`; `to` giữa cửa sổ, chờ trang đứng yên; Tiềm năng `data-drop="target"`, khe `data-active`, hộp khe nằm trong cửa sổ và trong hộp thân cột; thẻ ngay sau khe có `--flg-kanban-shift` là `${h + 8}px` (`h` là cao của thẻ được kéo, đo trước khi nhấn); thẻ cuối của Tiềm năng nằm trong hộp thân cột (I1); `up()` → `onCardMove` cuối có `to` là `{ column: 'c0', index: k, after: <khoá thẻ k−1>, before: <khoá thẻ k> }` với `k` là chỉ số của thẻ ngay sau khe; sau khi app áp dụng, thẻ ở chỉ số `k` của Tiềm năng.
  - `KanbanInAppShell` (`args: { bench: false, layout: 'shell' }`, `tags: ['no-visual']`, `parameters: { stage: 'page', a11y: { config: { rules: PAGE_RULES } } }`, `beforeEach: [letGo]`), trong `atSize(1280, 720)`: `getComputedStyle(main).overflowY === 'visible'` (tiền đề, Claude chốt 10); cuộn trang để thẻ đầu của Tiếp cận đứng ở `y ≈ 300`; giữ một thẻ có tay cầm của Tiếp cận, `to` giữa Tiềm năng ở `innerHeight − 8` → trang cuộn thêm `> 200`px, `main.scrollTop === 0`, `scrollTop` của `.flg-app-shell-sidebar-body` không đổi, header vẫn ở `top === 0`; `to` `y = 20` (trên header, trong 40px đầu khung nhìn) → trang cuộn ngược `> 100`px; `to` giữa cửa sổ, chờ đứng yên; hộp khe nằm dưới đáy header và trong cửa sổ; `up()` → `to.index` là chỉ số của thẻ ngay sau khe, như trên.
- [ ] **Step 2: Chạy.** Run: ba lần `storybook-light` của `src/components/kanban/KanbanAtScale.stories.tsx`. Expected: PASS; nếu một kịch bản đỏ vì lỗi của lib (không phải của story), sửa ở gốc theo Global Constraints: một unit test đỏ trước trong file test của module đó, rồi sửa, rồi chạy lại, commit riêng `fix(kanban): …`; ba dòng 10–12 của triage đi cùng nếu task chạm hai file test đó.
- [ ] **Step 3: Chứng minh kiểm cắn được.** Đổi tạm `ol.flg-kanban-cards[style*='--flg-kanban-room']` trong `src/styles/components/kanban.css` thành một bộ chọn không khớp, `pnpm build` không cần (story dùng nguồn) → `KanbanFullColumnTarget` FAIL ở "thẻ cuối nằm trong thân cột"; trả lại. Đổi tạm ngưỡng mount thành `1` → `KanbanPerf500` FAIL; trả lại. `git diff --stat` rỗng sau đó.
- [ ] **Step 4: Đo ở máy, quyết theo quy tắc.** Run: `KanbanPerf500` ba lần ở mỗi engine (`storybook-light`, `src/components/kanban/KanbanAtScale.stories.tsx -t "Kanban Perf 500"`); ghi mọi số vào ledger. Nếu trung vị ở máy này của một phép kiểm đã chốt vượt **nửa** ngưỡng CI của nó (mount > 375, move > 75, p95 Chromium > 25), dừng và báo controller với các số: không nới ngưỡng, không bỏ phép kiểm.
- [ ] **Step 5: Chạy cả thư mục.** Run: sáu lần chạy của `src/components/kanban`; `pnpm lint && pnpm format:check && pnpm typecheck`; `pnpm build-storybook` rồi lệnh id của Chuẩn bị: 37 id cũ không đổi, thêm đúng ba id mới. Expected: PASS.
- [ ] **Step 6: Commit**

```bash
git add src/components/kanban/KanbanAtScale.stories.tsx
git commit -m "test(kanban): KanbanPerf500, and drags of 500 cards on a board with no height and in an AppShell

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: Fixtures Vite và Next.js: trang `/pipeline`

**Files:**
- Create: `fixtures/next-app/app/pipeline/page.tsx`, `fixtures/next-app/app/pipeline/pipeline-client.tsx`, `fixtures/next-app/app/pipeline/deals/[id]/page.tsx`, `fixtures/vite-app/pipeline.html`, `fixtures/vite-app/src/pipeline-main.tsx`, `fixtures/vite-app/src/PipelinePage.tsx`
- Modify: `fixtures/vite-app/vite.config.ts` (entry `pipeline`, chú thích "Six entries"), `scripts/test-fixtures.mjs`

**Interfaces:**
- Consumes: gói từ tarball (`file:../h2d-glass-ui.tgz`).
- Produces: `APPS.vite.pipelinePath = '/pipeline.html'`, `APPS.next.pipelinePath = '/pipeline'`; `checkPipelineHtml(browser, origin, path): Promise<string[]>` (chỉ Next), `checkPipeline(browser, url, app): Promise<string[]>`.

**Trang** (spec §7 "Fixtures"; `labels` mặc định, Claude chốt 12):
- `app/pipeline/page.tsx`, Server Component: `h1` "Pipeline"; `Kanban` **chỉ đọc** `aria-label="Pipeline chỉ đọc"` `locale="vi-VN"` viết ngay ở đây: Tiềm năng (`summary="325 tr ₫"`; p1 "Phần mềm kế toán", `description` "Công ty CP Minh Long", `href="/pipeline/deals/p1"`; p2 "Thiết bị văn phòng" `current`), Chốt thắng `tone="success"` (w1 "Hệ thống chấm công" `locked`), Chốt thua `tone="danger"` `collapsible` `defaultCollapsed` (l1 "Phần mềm bán hàng", l2 "Máy in văn phòng"), Tạm dừng `empty="Chưa có deal"`; rồi `<PipelineClient lanes={LANES} />` với dữ liệu thuần.
- `pipeline-client.tsx` (`'use client'`): `data-hydrated` sau mount (khuôn `record-client.tsx`); `Kanban` `aria-label="Pipeline dời được"` giữ `lanes` trong state, dời bằng `splice` theo chỉ số (đoạn mã thứ nhất của `Kanban.mdx`), `canMove={(card, from, to) => (to === 'won' ? 'Cần hợp đồng đã ký' : true)}`, `renderLink` của bảng là một hàm cấp module `(props) => <Link {...props} />` (`next/link`). `LANES`: Tiềm năng (p1 "Phần mềm kế toán" `href="/pipeline/deals/p1"`, p2 "Thiết bị văn phòng" `href="/pipeline/deals/p2"`), Đàm phán (n1 "Gia hạn hợp đồng 2027" `href="/pipeline/deals/n1"`), Chốt thắng (w2 "Website thương mại" `href="/pipeline/deals/w2"`).
- `app/pipeline/deals/[id]/page.tsx`: `h1` `Deal ${id}` (đọc `await params`).
- Vite: `PipelinePage.tsx` dựng cùng bảng dời được (liên kết `href="#deal-<id>"`, không router); `pipeline-main.tsx` `createRoot` trong `StrictMode`, chỉ nhập `h2d-glass-ui/core.css`.

- [ ] **Step 1: Viết kịch bản** trong `test-fixtures.mjs` (khuôn `checkRecordHtml`, `checkRecord`):
  - `checkPipelineHtml` (context `javaScriptEnabled: false`, đọc DOM): trong `[aria-label="Pipeline chỉ đọc"]`: các `h3` "Tiềm năng", "Chốt thắng", "Tạm dừng"; nút `[aria-label="Chốt thua, 2 cards"][aria-expanded="false"]`; chữ ẩn "2 cards" của Tiềm năng; `a.flg-kanban-card-title[href="/pipeline/deals/p1"]` chữ "Phần mềm kế toán"; `li[data-current]` có "Thiết bị văn phòng" và một `[aria-current="true"]`; "Locked" trong thẻ w1; "Chưa có deal"; `[aria-label="Pipeline dời được"][data-movable]` có một `p.flg-visually-hidden` chứa "Control".
  - `checkPipeline` (`listenForProblems`, chờ `[data-hydrated]` và `networkidle`), trong bảng "Pipeline dời được": focus liên kết "Phần mềm kế toán", `Control+Shift+ArrowRight` → thẻ đầu của Đàm phán là "Phần mềm kế toán", `document.activeElement` có chữ đó, vùng live (`[aria-live]` của bảng) có `Phần mềm kế toán moved to Đàm phán, position 1 of 2`; focus "Gia hạn hợp đồng 2027", `Control+Shift+ArrowRight` → vùng live `Gia hạn hợp đồng 2027 can't move to Chốt thắng: Cần hợp đồng đã ký`, thẻ còn ở Đàm phán; `page.mouse` kéo "Thiết bị văn phòng" (xuống ở giữa thẻ, 12 bước tới giữa Đàm phán ngay dưới thẻ cuối + 20px, nhả) → thẻ cuối của Đàm phán là nó, Tiềm năng có "No cards"; focus "Gia hạn hợp đồng 2027", `Shift+F10` → menu "Move Gia hạn hợp đồng 2027", bấm radio "Tiềm năng" → Tiềm năng có "Gia hạn hợp đồng 2027"; bấm liên kết "Phần mềm kế toán": Next → URL kết thúc `/pipeline/deals/p1` và heading "Deal p1"; Vite → `location.hash === '#deal-p1'`.
  - `testApp`: sau khối "Phase 8", `// Phase 9: the pipeline, a read-only board from the server and a board that moves cards.` gom `checkPipelineHtml` (khi `serverRendered`) và `checkPipeline` với tiền tố `${label} pipeline: `. `checkTreeShaking`: `scriptsOf(app.pipelinePath)` có `flg-data-grid-frame` → lỗi `the scripts of the pipeline page (…) carry the data grid (…)`.
- [ ] **Step 2: Chạy, thấy fail.**

```bash
for p in 5179 4179 3100 3101; do netstat -ano | grep -E "[:.]$p\s.*LISTENING" && echo "port $p is taken"; done
pnpm build
sed -e 's/4173/4179/g' -e 's/5173/5179/g' scripts/test-fixtures.mjs > scripts/test-fixtures.p9c.mjs
PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw node scripts/test-fixtures.p9c.mjs
rm scripts/test-fixtures.p9c.mjs
```

Expected: vòng `for` không in gì (cổng bận thì dừng, báo controller, không kill); lần chạy FAIL với `vite (production) pipeline: …` và `next (production) pipeline: …` (trang chưa có: 404).
- [ ] **Step 3: Viết các trang** theo "Trang".
- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2 (cùng kiểm cổng, bản sao, xoá sau). Expected: `Fixtures OK: vite, next.`; `git status --short` không có `scripts/test-fixtures.p9c.mjs`.
- [ ] **Step 5: Commit**

```bash
git add fixtures/next-app/app/pipeline fixtures/vite-app/pipeline.html fixtures/vite-app/src/pipeline-main.tsx fixtures/vite-app/src/PipelinePage.tsx fixtures/vite-app/vite.config.ts scripts/test-fixtures.mjs
git commit -m "test(fixtures): the pipeline, a read-only board from a Server Component and a board that moves cards

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Docs chung, README, changeset `0.8.0`, soát export, size-limit

**Files:**
- Create: `.changeset/phase-9-kanban.md`
- Modify: `src/components/kanban/Kanban.mdx` (sau `<Canvas of={Stories.KanbanBoard} />`, dòng 37), `src/docs/GettingStarted.mdx` (sau câu Record page, dòng 540–542), `src/docs/Accessibility.mdx` (cuối mục "A Kanban board", sau dòng 277), `README.md` (dòng 7, 45–47, 47, danh sách liên kết sau dòng 209), `package.json` (`description`), `.size-limit.json`

**Interfaces:**
- Consumes: Task 0–7.
- Produces: không gì mới.

- [ ] **Step 1: Soát export.** `src/index.ts` có `Kanban`, `KanbanColumn`, `KanbanCard` và mười kiểu của spec §6.1 (`KanbanProps`, `KanbanColumnProps`, `KanbanCardProps`, `KanbanLabels`, `KanbanKey`, `KanbanCardMove`, `KanbanCanMove`, `KanbanOrder`, `KanbanTone`, `KanbanCardLinkProps`); không có `MOVED_MS`, `RadioMarkContext`. Run: `pnpm vitest run --project unit --maxWorkers=3 src/index.test.ts src/components/kanban/Kanban.test-d.ts`. Expected: PASS không sửa gì.
- [ ] **Step 2: Docs** (gói tay ở 100 cột):
  - `Kanban.mdx`: "A whole pipeline, a CRM board with a filter, a Dialog that asks why a deal was lost and a Drawer for the deal, and an HRM board that keeps its candidates sorted, is on [Examples/Pipeline](?path=/docs/examples-pipeline--docs)."
  - `GettingStarted.mdx`: "A pipeline of deals and one of candidates, put together from Kanban, SearchField, Select, Dialog, Drawer, DescriptionList, InlineEdit, Timeline and Toast, is on [Examples/Pipeline](?path=/docs/examples-pipeline--docs)."
  - `Accessibility.mdx`: mọi ý của spec §8 "Accessibility" đã có ở dòng 256–277 (vùng có heading và danh sách; một điểm Tab mỗi thẻ, mũi tên; `mod+Shift` và Shift+F10, mô tả ẩn, câu đọc; WCAG 2.5.7) và bảng §4.9 tự có dòng 47–49; chỉ thêm: "A board in a whole page, with a filter, a Dialog that asks before a move and a Drawer for the card, is on [Examples/Pipeline](?path=/docs/examples-pipeline--docs)."
- [ ] **Step 3: size-limit.** Run: `pnpm build && pnpm size:record`; rồi `git diff .size-limit.json`: nếu "JS (DataGrid)", "JS (Button)" hay "CSS (data-grid.css)" đổi (làm tròn), đặt lại giá trị cũ của chúng (Claude chốt 13). Dự kiến: ba mục của Kanban không tăng (Plan C không thêm code lib): "JS (all exports)" 155 692 B → giới hạn 171 262 (cũ 170 784), "CSS (styles.css)" 28 083 → 30 892 (cũ 30 847), "CSS (core.css)" 23 925 → 26 318 (cũ 26 270): giới hạn cũ của B2 đo trước đợt sửa cuối nên lần ghi lại nhích lên dưới 0,3%. Có số tăng (Task 6 sửa lỗi) thì ghi vào ledger. Ghi số trước (`size-before.json`) và sau của sáu mục vào ledger; `sha256sum dist/data-grid.css` bằng `css-before.sha256`. Run: `pnpm size && pnpm check:package`. Expected: PASS.
- [ ] **Step 4: README và `package.json`:** "58 accessible components" → "59" ở `README.md` dòng 7 và `description`; **Data display** thêm `[Kanban]` sau `[Timeline]`; dòng liên kết `[Kanban]: https://hunghdvn.github.io/h2d-glass-ui/?path=/docs/components-kanban--docs` sau dòng `[Timeline]`; dòng "Small" (45–47) lấy "JS (all exports)", "JS (DataGrid)", "CSS (styles.css)" của Step 3, kB = 1024 B làm tròn xuống (dự kiến "152 kB of JavaScript (107 kB of it the data grid) and 27 kB of CSS").
- [ ] **Step 5: Changeset.** Trước đó: `git log --no-merges --oneline v0.7.0..HEAD -- src/internal src/components src/index.ts ':!src/components/kanban' ':!*.stories.tsx' ':!*.test.ts' ':!*.test.tsx' ':!*.test-d.ts' ':!*.mdx'` phải là đúng bảy commit `21680f18`, `1be1c79f`, `92b447eb`, `f0f54d49`, `778c1765`, `9b72eebd`, `3399cc91` (export của Kanban, icon và dấu ✓ nội bộ của menu, hằng nội bộ của `focus.ts`; chỉ `21680f18` đổi hành vi đã phát hành); thấy commit khác thì thêm một dòng sửa và ghi ledger. Sửa ví dụ Record page của Plan A (`2a930e9`) là docs, đi vào dòng "Docs". Nội dung `.changeset/phase-9-kanban.md`, đúng chữ này:

```md
---
'h2d-glass-ui': minor
---

Phase 9 of the roadmap: a Kanban board.

- Kanban, KanbanColumn and KanbanCard: columns of cards, read from the children, with the data kept by your app. A column has a coloured dot, a count with a `limit` that warns, a `summary`, buttons of your own, a foot, an empty and a loading state, and can collapse to a strip. A card has a title that is a link (`href`, `renderLink`) or a button (`onSelect`), a line under it with a `badge`, a row of facts, an `end` for an Avatar, and can be `current` or `locked`. A read-only board renders in a Server Component; the arrow keys move between the cards, and a narrow board snaps one column to the middle.
- Moving cards: with `onCardMove`, a card moves by a drag (a mouse anywhere on the card, a finger or a pen by its handle), by Control+Shift with an arrow key (Command on a Mac), or by a move menu (Shift+F10, the ContextMenu key or the handle). `onCardMove` is called once, with the place by index and by the keys of the new neighbours (`to.after`, `to.before`) for a filtered or paged column. `canMove` refuses a column, with a reason that is drawn and said; `order="sorted"` leaves the order to you. The focus follows the card, a live region says each move, and every drag has a key way and a menu way.
- Types: `KanbanProps`, `KanbanColumnProps`, `KanbanCardProps`, `KanbanLabels`, `KanbanKey`, `KanbanCardMove`, `KanbanCanMove`, `KanbanOrder`, `KanbanTone` and `KanbanCardLinkProps`.
- Docs: the page Examples/Pipeline, a sales pipeline of a CRM and a hiring pipeline of an HRM built on the board. The Record page example keeps the focus when its last activity is deleted.

One fix: a real finger drags the movable `Dialog` by its title, and a DataGrid row by its handle, again; since 0.5.0 a drag of either by a real finger ended as soon as it began. The Slider, the column drag and resize of the DataGrid and its group chips share that code, so a finger that presses an element inside what they drag works there too.

No change breaks existing code.
```

- [ ] **Step 6: Chạy, thấy qua.** Run: `pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`; `pnpm vitest run --project unit --maxWorkers=3 src/docs src/index.test.ts`. Expected: PASS.
- [ ] **Step 7: Commit**

```bash
git add .changeset/phase-9-kanban.md src/components/kanban/Kanban.mdx src/docs/GettingStarted.mdx src/docs/Accessibility.mdx README.md package.json .size-limit.json
git commit -m "chore(release): the 0.8.0 changeset, size limits, README and the docs lines to Examples/Pipeline

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/components/kanban src/internal src/styles src/docs src/index.test.ts`; `unit-react18` với `src/components/kanban src/internal`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm check:docs-tables && pnpm size && pnpm build-storybook`
5. Sáu lần chạy của `src/components/kanban` và của `src/docs/PipelineExample.stories.tsx`; một lần `storybook-light` chromium của `src/docs` (các trang ví dụ khác không đổi).
6. Fixtures: Task 7 Step 2 (kiểm cổng, bản sao, xoá).
7. `git diff --numstat "$(git merge-base HEAD main)" --` mọi file test có sẵn: cột xoá 0, trừ ba story Task 0 sửa và lần dời của Task 1; lệnh "Không đổi thư viện" của Global Constraints rỗng (hay chỉ có lỗi Task 6 đã ghi).
8. Id: 37 id `components-kanban--*` cũ như `kanban-ids-before.txt`, thêm ba của Task 6; sáu id `examples-pipeline--*`.

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver, Safari macOS và iOS, bút trên máy tính bảng, C6) ghi "chưa kiểm tra" cho mô tả PR, trừ khi chủ dự án làm. Mô tả PR nêu: các món mang theo (làm và để ngỏ, có lý do); Claude chốt 1–13; số của bench (bước dưới); câu đọc trước Dialog "Chốt thua" (Claude chốt 2); tiền đề AppShell và dải 16px dưới header dính; ba câu hỏi để ngỏ của PR #69; số tăng của sáu mục size-limit; ảnh chuẩn: không ảnh cũ nào đổi, 24 ảnh mới tạo sau trang quyết định. Rồi hỏi chủ dự án có push không.

### Bước của controller (không phải của implementer)

1. **Bench 500 thẻ** (spec §3.12; brief quyết định 3). Kịch bản và ghi chép ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9c/bench/` (không vào repo), khuôn `after-phase-6/grid-perf/bench/grid-bench.mjs`: `kanban-bench.mjs <repo> <origin> [engines]`. `pnpm build-storybook` (production); kiểm cổng 6109 rảnh (`netstat`), chạy `node scripts/serve-static.mjs storybook-static 6109` ở nền (server `node:http` của repo), dừng theo PID sau. Với mỗi engine (chromium, firefox, webkit; `PLAYWRIGHT_BROWSERS_PATH` như trên), cửa sổ 1280 × 720, mở `iframe.html?id=components-kanban--kanban-perf-500&viewMode=story&args=bench:!true;layout:<box|page|shell>` (URL không áp được `args` thì play chạy trước: chờ nó xong, ghi rằng lần đầu không nguội): đo nền khung hình khi không có bảng (2 s `requestAnimationFrame`); `box`: mount 1 + 5 lần (lần đầu riêng, trung vị của 5), move 5 lần với ô cache bật và 5 lần tắt (số "không đệm" chỉ ghi, không phải ngưỡng), drag 5 lần; `page`, `shell`: drag 5 lần. Ghi bảng vào `bench/notes.md` (tiếng Việt) và mô tả PR; WebKit trên Windows chỉ ghi lại (không phải Safari); Firefox headless 30 Hz ghi cùng nền khung của nó. **Chromium so với ngân sách của máy chủ dự án** (mount ≤ 250 ms; move có đệm ≤ 50 ms; drag p95 ≤ 20 ms và không `longtask` > 50 ms): trượt một mục thì dừng, báo chủ dự án với mọi số; plan không định sẵn sửa lib nào. Đạt thì món "ghi con trỏ mỗi lần đích đổi" của PR #69 để nguyên.
2. **Trang quyết định ba story Pipeline** (spec §8): chụp `PipelineCrm`, `PipelineHrm`, `PipelinePhone` ở light và dark từ `storybook-static` (server trên ở cổng rảnh ngoài 5173, 4173, 5174, 4174; Playwright Chromium; chụp `[data-testid="flg-stage"]` ở viewport của tag), lưu ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-9/p9c/pipeline-shots/`, đăng một trang quyết định có sáu ảnh, các điểm bố cục Claude chốt (Claude chốt 8, 9: trang cao đúng cửa sổ, thanh lọc, cột không có nút và chân, thẻ CRM là nút mở Drawer) cùng đề xuất, rồi sửa bố cục theo nhận xét của chủ dự án (sửa thì chạy lại Task 5 Step 3 và Task 3, 4 Step 3).
3. **Ảnh chuẩn**, chỉ sau khi chủ dự án đã xem trang quyết định và nói push:

```bash
gh workflow run visual-update.yml --ref feat/phase-9-plan-c -f stories="examples-pipeline--pipeline-crm|examples-pipeline--pipeline-hrm|examples-pipeline--pipeline-phone"
```

Lần chạy đó ghi đúng 24 ảnh mới (ba story × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors`); mỗi ảnh `normal` được so với ảnh chủ dự án đã xem. Job visual của CI phải xanh cho mọi ảnh có sẵn: Task 1 dời story mà không đổi id, và không task nào đổi CSS của lib; một ảnh cũ đổi là dừng, tìm nguyên nhân.
