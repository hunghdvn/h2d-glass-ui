# h2d-glass-ui — Thiết kế giai đoạn 9 (Kanban: Kanban, KanbanColumn, KanbanCard)

> Liên kết tới các spec trước giữ tên file cũ (`fl-glass-ui`), để các plan đã thực thi vẫn trỏ đúng.

- **Ngày:** 2026-12-11
- **Trạng thái:** Đã duyệt (2026-12-11, kèm dòng tương phản 47–49 và chấm `accent` 2.29 ở theme tối giữ như mockup)
- **Phạm vi spec này:** Giai đoạn 9: ba component mới `Kanban`, `KanbanColumn`, `KanbanCard`; ba icon mới; một thay đổi nội bộ của `MenuRadioItem` (dấu ✓ cho menu dời, không đổi API công khai); trang docs "Examples/Pipeline"; bản phát hành `0.8.0`.
- **Spec trước:** [`2026-10-01-fl-glass-ui-phase-0-1-design.md`](2026-10-01-fl-glass-ui-phase-0-1-design.md) ("spec 0+1"), [`2026-10-05-fl-glass-ui-phase-2-design.md`](2026-10-05-fl-glass-ui-phase-2-design.md) ("spec giai đoạn 2"), [`2026-11-02-fl-glass-ui-phase-3-design.md`](2026-11-02-fl-glass-ui-phase-3-design.md) ("spec giai đoạn 3"), [`2026-11-06-h2d-glass-ui-phase-4-design.md`](2026-11-06-h2d-glass-ui-phase-4-design.md) ("spec giai đoạn 4"), [`2026-11-10-h2d-glass-ui-phase-5-design.md`](2026-11-10-h2d-glass-ui-phase-5-design.md) ("spec giai đoạn 5"), [`2026-11-13-h2d-glass-ui-phase-6-design.md`](2026-11-13-h2d-glass-ui-phase-6-design.md) ("spec giai đoạn 6"), [`2026-11-28-h2d-glass-ui-css-entry-points-design.md`](2026-11-28-h2d-glass-ui-css-entry-points-design.md) ("spec CSS lõi"), [`2026-12-01-h2d-glass-ui-phase-7-design.md`](2026-12-01-h2d-glass-ui-phase-7-design.md) ("spec giai đoạn 7") và [`2026-12-05-h2d-glass-ui-phase-8-design.md`](2026-12-05-h2d-glass-ui-phase-8-design.md) ("spec giai đoạn 8"). Mọi quy ước ở chín spec đó vẫn áp dụng, trừ chỗ spec này ghi rõ là thay thế.

---

## 1. Bối cảnh và mục tiêu

Giai đoạn 8 (trang hồ sơ) đã merge hết (Plan C là PR #65 = `150798d`); PR #66 "Version Packages" đã merge (`34c1ab7`) và `0.7.0` đã publish ngày 2026-12-11. Cùng ngày chủ dự án chọn "Bắt đầu phase 9": bảng Kanban. CRM của chủ dự án cần pipeline deal, pipeline lead và ticket hỗ trợ; HRM cần pipeline tuyển dụng theo vị trí, việc onboarding và đơn chờ duyệt. Thư viện chưa có gì để dời một bản ghi giữa các giai đoạn bằng chuột, ngón tay và bàn phím (`.superpowers/spec/decisions.md`, "Dùng cho"). Hỏi màn hình nào dùng Kanban và một cột có bao nhiêu thẻ, chủ dự án trả lời "tự chốt"; quy mô Claude chốt là 3–8 cột, thường 0–50 thẻ mỗi cột, ngân sách 500 thẻ một bảng, không ảo hoá.

Các ràng buộc của giai đoạn 1–8 giữ nguyên, spec này không nhắc lại:

- Mốc trình duyệt Safari/iOS 17.4 (spec giai đoạn 2 §3.1); `:has()`, container query và `popover` dùng được.
- Dependency lúc chạy chỉ có `clsx` và `@floating-ui/dom` (spec 0+1 §1, spec giai đoạn 2 §3.2). **Không thư viện kéo thả:** mọi thao tác kéo dựng trên `use-pointer-drag.ts` và `auto-scroll.ts` có sẵn, như kéo cột, kéo dòng, kéo chip nhóm của DataGrid (spec giai đoạn 6 §3.8).
- Theme mặc định đúng tuyệt đối mockup đã duyệt; tương phản AA bảo đảm ở các chế độ người dùng bật (spec 0+1 §1, §4.6, §4.9).
- Quy tắc React Server Components (spec 0+1 §6.2, spec giai đoạn 2 §3.6, spec giai đoạn 4 §3.1, spec giai đoạn 8 §3.1).
- Dùng sai thì `devWarn`, không bao giờ throw (spec 0+1 §5).
- Chữ mặc định bằng tiếng Anh, ghi đè qua prop `labels`; khoá cần chèn giá trị là hàm (spec giai đoạn 3 §6.1).
- Forced colors (spec 0+1 §4.6, spec giai đoạn 2 §4.5) và giảm chuyển động (spec 0+1 §4.6, spec giai đoạn 4 §3.3).
- **Không hỗ trợ viết từ phải sang trái** (chủ dự án, 2026-11-09).
- CSS mới nằm trong `core.css`: mọi lớp mới bắt đầu bằng `flg-kanban`, không lớp nào bắt đầu bằng `flg-data-grid` (spec CSS lõi).

**Ai quyết định gì.** Như giai đoạn 5–8: phạm vi, hành vi và API là của Claude ("Claude chốt"), ghi ở `.superpowers/spec/decisions.md` ("bản quyết định") và chi tiết hoá ở đây; giao diện do chủ dự án chọn qua mockup. Ngày 2026-12-11 chủ dự án trả lời trang chọn "ok", tức theo đề xuất: **KB1** (mỗi cột một tấm kính), **KM1** (cột hít ngang trên điện thoại), **KC1** (thẻ gọn), **KD1** (nhấc lên và chừa chỗ). Mỗi câu một phương án, nên **không có `variant`** nào. Trong spec này, "bản quyết định §N" là mục N của phần "Phạm vi" của file đó; "điểm Bảng N", "điểm Thẻ N", "điểm Kéo N" là điểm N của ba nhóm trong "Claude chốt sau mockup"; "điểm mở Thẻ N", "điểm mở Kéo N", "điểm mở Bảng N" là điểm N của ba nhóm trong "Điểm mở người vẽ mockup nêu". Chỗ ghi "(Claude chốt)" mà không có trong bản quyết định là chỗ chủ dự án nên đọc kỹ; chúng được gom ở bảng dưới.

### Các điểm Claude chốt chủ dự án nên đọc

| Chủ đề | Quyết định |
|---|---|
| **Tương phản: ba dòng mới cần duyệt (47–49)** | Đo bằng chính các hàm của `scripts/lib/contrast.ts` trên mọi nền tham chiếu và trên panel phủ lớp tối, làm tròn xuống (§4.4). **47:** chữ của Badge trên thẻ `current` (`--flg-selected-bg` trên nền thẻ) 4.09 ở light (dark đạt 5.55). **48:** chữ trên các nền màu nhấn của việc dời thẻ: Badge trên dải "vừa dời" 4.01 ở light (dark đạt 5.84); trên nền 9% của cột đích khi đang kéo: chữ mờ 3.86 ở dark (light đạt 4.63), chữ của Badge 3.13 / 3.52 (Badge cảnh báo vượt giới hạn của lib: 4.16 / 4.28). **49:** dấu của chỗ thả: viền 2px của cột đích so với nền 9% của nó 2.77 / 2.15, viền nét đứt 1.5px của khe so với nền khe 2.59 / 2.06. Cả ba đạt ở `prefers-contrast: more` (thẻ `current` bỏ nền, dải "vừa dời" và nền cột đích bị bỏ) |
| Tương phản: dòng cũ được mở rộng | Dòng 2 (vòng focus: thẻ, nút thu gọn, dải thu gọn, tay cầm), 6 (chữ mờ trên bề mặt: số thẻ, tổng, chữ của cột trống, số trên dải thu gọn), 12 (chữ mờ trên nền trỏ: số thẻ của dải thu gọn dưới con trỏ, dark 3.36), 14 (`--flg-accent-solid` so với bề mặt: viền 1.5px của thẻ `current` như hàng `current` của List `cards`, viền 2px của cột đích, dark 2.29), 19 (viền đứt của ô cột trống: chính là `--flg-dropzone-border`, 1.89 / 1.99). Dòng 37 (Kbd trong menu, trên mục đang sáng) đã ghi sẵn vị trí của gợi ý phím trong menu dời |
| Chữ mờ đi có chủ ý khi kéo | Thẻ của cột không nhận mờ còn 45% trong lúc kéo và thẻ nổi đang kéo **không đo**, theo đúng tiền lệ hàng đang kéo của DataGrid (spec giai đoạn 6 §4.4 "Không đo: chip đang kéo, mờ 35% của cột hay dòng gốc khi kéo (tạm thời, trong lúc kéo)"); không thành dòng §4.9 (điểm Kéo 8, điểm mở Kéo 7) |
| Chấm màu giai đoạn `accent` | KB1 vẽ chấm `accent` bằng `--flg-accent-solid`, 2.29 ở dark (dưới 3:1); các tông trạng thái dùng token mức chữ như bản quyết định nói (≥ 5.08 / 4.10). Giữ đúng mockup: chấm là trang trí, nghĩa nằm ở tên cột, như màu tông của mốc Timeline (spec giai đoạn 8 §4.4 "Không đo"). Đổi sang `--flg-accent-text` là đổi điểm ảnh của mockup, chỉ làm khi chủ dự án chọn |
| Dải "vừa dời" trên nền thẻ thật | Bản quyết định (điểm Kéo 9) ghi "accent 16% trên control-bg" vì thẻ thay thế ở trang KD có nền `control-bg`; thẻ thật là KC1 có nền `--flg-glass-tint-solid`, nên dải là `color-mix(in srgb, var(--flg-accent-solid) 16%, transparent)` phủ trên nền của chính thẻ (§4.3). Hiện tĩnh 1000 ms rồi mờ dần trong `--flg-duration-normal`, như dải "đã lưu" của InlineEdit, để ảnh chuẩn chụp được |
| Hình dạng `onCardMove` | Một đối số `{ card, from: { column, index }, to: { column, index, after, before } }`. `to.index` là chỗ chèn trong cột đích **khi đã bỏ thẻ ra** (0 … số thẻ còn lại), nên ứng dụng đưa cả danh sách của cột chỉ cần `splice` bỏ rồi `splice` chèn, cùng cột hay khác cột. `to.after` / `to.before` là khoá của thẻ đứng ngay trên / ngay dưới chỗ chèn (`null` ở đầu / cuối), cho ứng dụng chỉ đưa một phần của cột (đang lọc, phân trang): chỉ số đếm trên thẻ bảng thấy, khoá thì không phụ thuộc phần nào được vẽ (builder check; như `onRowReorder` của DataGrid dùng khoá). Bảng `order="sorted"`, cột đích thu gọn hay đang tải: `to.index` là 0, `after` và `before` là `null` (§3.3) |
| Tên prop | `order: 'manual' \| 'sorted'` (mặc định `'manual'`); thẻ khoá là `locked`; bề rộng cột là `columnWidth` (mặc định 300px, KB1 `.mk-k1-col`); khoá là `KanbanKey = string \| number`, so bằng `Object.is`, như `DataGridKey` |
| Đọc phần con | Kanban đọc `KanbanColumn` và `KanbanCard` từ `children` bằng `collectChildren` (cả tham chiếu lazy của RSC), như Timeline đọc `TimelineItem`; hai component con là phần đánh dấu, không tự render. Hệ quả: một component của ứng dụng bọc `KanbanCard` không được đọc (`devWarn`); docs viết `deals.map(d => <KanbanCard …/>)` hay một hàm trả `KanbanCard` (§3.2) |
| Thẻ: chỗ `badge` | KC1 vẽ Badge ở cuối dòng phụ, căn phải và không co, còn chữ công ty bị cắt "…". Một ReactNode `description` không tách được hai phần đó (chữ trơn trong flex không cắt "…" được), nên thêm chỗ `badge` cạnh `description`, `meta`, `end` (điểm Thẻ 1 ghi Badge do ứng dụng đặt trong `description`; `badge` thay cách đó). Rating của thẻ ứng viên nằm trong `meta` như KC1 (f), không trong `children` như điểm Thẻ 1 ghi |
| Thẻ: điểm focus khi không có `href` hay `onSelect` | Trên bảng dời được, chính `<li>` của thẻ nhận focus (`tabindex="0"`, `aria-labelledby` trỏ vào tiêu đề), để thẻ trơn cũng dời được bằng phím. Trên bảng chỉ đọc (không có `onCardMove`) thẻ trơn không nhận focus, như hàng trơn của ListItem |
| Thẻ: `aria-current` | `"true"`, không phải `"page"` như List: thẻ đang mở ở Drawer cạnh bảng không phải trang đang xem (điểm Thẻ 5) |
| `renderLink` trên bảng | `Kanban` nhận `renderLink` làm mặc định cho mọi thẻ có `href` (thẻ tự có `renderLink` thì thắng). Hàm không đi qua ranh giới RSC, nên thẻ viết trong Server Component chỉ có `href`; bảng dời được luôn ở client, và `renderLink` của bảng cho các thẻ đó dùng `next/link` (§3.1) |
| Cột đang tải | `loading` thay thẻ bằng ba thẻ Skeleton theo các hàng của KC1 (KB1 vẽ trên thẻ thay thế bốn hàng); số thẻ là vạch Skeleton (điểm Bảng 1). Cột đang tải nhận thẻ thả vào như cột thu gọn: cả cột sáng, thẻ vào đầu cột |
| Cột trống | Ô viền đứt 88px với `InboxIcon` 18px là của lib (KB1 `.mk-k1-empty`); `empty` chỉ thay chữ (mặc định `labels.emptyColumn` "No cards"). Viền là token có sẵn `--flg-dropzone-border` (cùng giá trị 45% chữ mờ), không màu mới |
| Thu gọn | Nút thu gọn không có `aria-expanded` (tên đã nói việc nó làm, như câu đọc của KB1 (b)); dải thu gọn có `aria-expanded="false"` và `aria-label` = `labels.collapsedColumn(tên, số thẻ)`. Bấm một trong hai thì focus sang cái kia. `collapsed`/`defaultCollapsed` mà không có `collapsible` thì cột vẫn thu gọn được (`devWarn`). Nút thu gọn vẫn có ở màn hẹp: KM1 vẽ cột thay thế không có nút đó, cột thật là của KB1 |
| Màn hẹp (KM1) | Ngưỡng `@container flg-kanban (width < 600px)` (điểm Bảng 5): cột rộng `85cqi` (306px ở 360px), khe 8px, `scroll-snap-type: x mandatory`, cột `scroll-snap-align: center`, vùng cuộn đệm ngang `7.5cqi` để cột đầu và cột cuối cũng hít giữa. `columnWidth` chỉ áp dụng từ 600px. Trong lúc kéo, hít tắt (tự cuộn từng bước bị hít kéo ngược lại), bật lại khi thả |
| Mũi tên ở cột trống, đang tải, thu gọn | ←/→ bỏ qua cột trống và cột đang tải (không có gì nhận focus), dừng ở dải của cột thu gọn (nút mở là chỗ focus của cột đó, như khi dời thẻ vào đó); từ dải, ←/→ đi tiếp. Không vòng ở hai đầu; mọi mũi tên trên thẻ bị huỷ để cột không cuộn theo (§3.5) |
| Vùng cuộn không có gì nhận focus | Thân cột tràn trên bảng chỉ đọc với thẻ trơn (không gì nhận focus) tự nhận focus (`tabindex="0"`, tên là tên cột), để cuộn được bằng phím ở mọi engine (§3.5) |
| Phím dời bị từ chối | Phím bỏ qua cột không nhận; chỉ khi không còn cột nào nhận theo hướng đó, câu đọc nói `labels.cannotMove(thẻ, cột không nhận đầu tiên, lý do)`. Ở hai mép (không có cột): im lặng, như hàng của DataGrid. Giữ phím thì dời tiếp; câu "thẻ khoá" và "bảng tự sắp" chỉ đọc một lần mỗi lần nhấn |
| Menu dời | Dấu ✓ của cột hiện tại (KD1) cần một công tắc nội bộ trong `menu/`: `MenuRadioItem` hôm nay vẽ chấm tròn. Thêm một context nội bộ (không export) cho dấu của mục radio; mọi menu cũ y như trước (§5). Chọn một cột trong menu giữ số thứ tự (kẹp ở cuối), như ←/→. Menu rộng tối thiểu 250px (KD1 `.mk-menu1`). Thẻ khoá không có menu: Shift+F10 đọc `labels.cardLocked` |
| Chuột trên thân thẻ | Lần nhấn trên thẻ huỷ `mousedown` (không bôi đen chữ, không kéo liên kết gốc của trình duyệt) và đưa focus vào điểm focus của thẻ, như tay cầm dòng của DataGrid; control của ứng dụng trong thẻ (nút, ô nhập) không bắt đầu kéo (`controls.ts`). Chữ của thẻ vì vậy không bôi đen được bằng chuột |
| Bộ máy kéo | Chỉ `transform` khi kéo: thẻ gốc giữ chỗ trong bố cục nhưng ẩn, các thẻ khác dịch bằng `transform`, khe là một phần tử tuyệt đối, thẻ nổi là bản sao DOM (bỏ mọi `id`) trong một `popover="manual"`. Đo một lần khi bắt đầu, mỗi lần cuộn và khi bố cục hay cỡ của một danh sách đổi; mỗi lần con trỏ di chỉ ghi DOM, React không render (§3.4, §3.12) |
| Chống giật | Khe giữa hai cột thuộc cột đang là đích (đổi cột khi con trỏ vào hẳn cột kia); vị trí khe tính theo bố cục "đã khép" (không phụ thuộc chỗ khe đang mở) với dải trễ 8px quanh ranh giới (§3.4) |
| Thả không dời gì | Ngoài mọi cột, trên cột không nhận, đúng chỗ cũ: khe về chỗ cũ, thả thì thẻ bay về đó, không gọi `onCardMove`. Thẻ bay vào chỗ của nó sau mỗi lần thả trong `--flg-duration-normal` (ghi chú "thẻ không bay về chỗ khi thả" của KD1 cho chế độ giảm chuyển động) |
| Focus sau khi dời | Focus đi theo khoá của thẻ, ở lần commit đầu tiên mà cấu trúc bảng đổi (ứng dụng đã trả lời). Thẻ vào cột thu gọn: focus sang dải của cột đó. Ứng dụng từ chối (không đổi dữ liệu): focus ở nguyên thẻ (§3.7) |
| Câu đọc | Đúng câu của bản quyết định cho bảng tự sắp xếp thứ tự: "{card} moved to {column}, position {n} of {total}". Thêm: bảng `sorted` không có vị trí ("{card} moved to {column}"), cột thu gọn ("{card} moved to the top of {column}, which is collapsed"), từ chối, thẻ khoá (§3.8) |
| Ngân sách 500 thẻ | Vẽ lần đầu (bản build, Chromium, máy của chủ dự án) ≤ 250 ms; khi kéo, khung hình p95 ≤ 20 ms, không tác vụ nào dài hơn 50 ms. CI kiểm lỏng (§3.12), số thật đo ba engine ghi vào PR, như phép đo 10k hàng của DataGrid (§3.12) |
| Task 0 của Plan A | Năm việc nhỏ còn lại của PR #65 (focus khi xoá hết hoạt động ở trang Record page, các nhánh chưa có test, test `ar-EG` ghim chuỗi ICU, regex của fixture phụ thuộc thứ tự thuộc tính, hai story bỏ qua lặng lẽ). Không vào Task 0: R34 (thứ trong tuần tràn ở TL2 hẹp, là đổi hình của mockup đã duyệt), hai câu hỏi của PR #59 và các phép kiểm tra trình đọc màn hình, Safari, iOS thật (việc của chủ dự án) (§2) |
| Trang "Examples/Pipeline" | Không có mockup của trang ghép. Đây là công thức docs chỉ ghép khối đã duyệt và component có sẵn. Plan C đăng một trang quyết định có ảnh chụp bản CRM, HRM và điện thoại cho chủ dự án xem **trước khi** tạo ảnh chuẩn của chúng, như trang Record page (§8) |
| Phát hành | Mỗi plan export phần của nó khi xong (A: ba component ở dạng chỉ đọc; B: các prop dời thẻ); một changeset `minor` cho `0.8.0` ở plan C. Chủ dự án vẫn là người publish |

---

## 2. Phạm vi và chia plan

| Plan | Nội dung | Phụ thuộc |
|---|---|---|
| **A** | Task 0 (món còn lại của giai đoạn 8). Icon `PanelCollapseIcon`, `PanelExpandIcon`. **Kanban, KanbanColumn, KanbanCard ở dạng chỉ đọc** (KB1, KC1): bố cục, chiều cao, cuộn ngang và cuộn trong cột, mép cuộn mờ; đầu cột (chấm tông, tên, số thẻ, `summary`, `limit`, `actions`), `footer`, `empty`, `loading`, thu gọn (controlled và uncontrolled); thẻ (`title`, `description`, `badge`, `meta`, `end`, `children`, `href` + `renderLink`, `onSelect`, `current`, `locked`); focus bằng mũi tên; màn hẹp (KM1 không có tay cầm); `labels`, `locale`, `headingLevel`, `columnWidth` | — |
| **B** | **Dời thẻ** (KD1, phần dời của KC1 và KM1): `onCardMove`, `canMove`, `order`; tay cầm (chuột, bút, cảm ứng), kéo cả thẻ bằng chuột, thẻ nổi, khe, cột không nhận, dải thu gọn làm đích, cột tự sắp làm đích, tự cuộn hai trục; phím `mod+Shift+mũi tên`; menu dời (Shift+F10, phím ContextMenu, tay cầm) cùng dấu ✓ nội bộ của `MenuRadioItem`; focus sau khi dời; dải "vừa dời"; câu đọc; mô tả ẩn cách dời; icon `BanIcon` | A |
| **C** | Trang **Examples/Pipeline** (CRM và HRM; không có mockup: một trang quyết định có ảnh chụp cho chủ dự án xem trước khi tạo ảnh chuẩn, §8), docs chung, fixtures (Next.js, Vite), phép đo 500 thẻ, changeset `minor` → `0.8.0` | A, B |

- **Các plan chạy lần lượt** A → B → C, mỗi plan một PR theo quy trình giai đoạn 5–8 (bản nháp trong draft worktree, Opus viết plan, chủ dự án xem plan, thực thi, review từng task, review cả nhánh, sửa, PR, chủ dự án review, merge). B cần A vì kéo thả viết lên cấu trúc, CSS và bàn phím của A, và vì hai plan cùng viết `kanban.css`, `preferences.css`, `scripts/lib/contrast.ts`, `scripts/contrast-exceptions.ts`, `icons.tsx` và các danh sách kiểm tra gói. C cần A và B vì trang Pipeline ghép mọi khối.
- **Mỗi plan tự mang đủ phần của mình,** như giai đoạn 2–8:
  - Stories: mỗi trạng thái của mockup một story vẽ lại đúng hình (§7), cộng các story hành vi gắn `no-visual`.
  - Test các lớp ở §7, ảnh chuẩn visual (workflow `visual-update.yml`).
  - Trang MDX `Kanban.mdx` (A viết, B bổ sung phần dời thẻ, C trỏ tới trang Pipeline).
  - Danh sách `check:use-client`, `check:dist-css` (lớp mới trong `core.css`), các ca của `check:rsc`.
  - Check tương phản mới, nhãn của các dòng §4.9 được mở rộng và các dòng mới (§4.4) trong `scripts/lib/contrast.ts` và `scripts/contrast-exceptions.ts`.
  - Export từ `src/index.ts` và test của nó (`src/index.test.ts`).
  - Ghi lại ngưỡng `size-limit` (`pnpm size:record`).
- **Task 0 của Plan A** (bản quyết định "Món còn lại", phần ghi chú của PR #65; như Task 0 của giai đoạn 8):
  1. **Trang Record page, xoá hết hoạt động đã qua:** focus rơi về `<body>`. Sửa trong code của công thức (`src/docs/record-page-example/`): khi mục có focus bị xoá và không còn mục nào, focus về ô thêm ghi chú (`Textarea`) của tab Hoạt động; còn mục thì về mục cùng chỉ số (kẹp). Story `no-visual` chứng minh.
  2. **Các nhánh chưa có test** mà ghi chú PR #65 liệt kê: thêm test, không đổi code (đổi code chỉ khi test đỏ cho thấy lỗi, và khi đó ghi vào PR).
  3. **Test `ar-EG` ghim chuỗi ICU:** so với chính đầu ra của `Intl` trong lúc chạy test (cùng tuỳ chọn), không so với chuỗi viết sẵn, để bản ICU khác của Node không làm đỏ.
  4. **Regex của fixture phụ thuộc thứ tự thuộc tính:** đọc thuộc tính từ phần tử (qua DOM của Playwright hay một bộ phân tích HTML trong kịch bản) thay cho regex trên chuỗi HTML.
  5. **Hai story bỏ qua lặng lẽ khi không có con trỏ thật:** khi biến môi trường của CI nói phải có con trỏ thật mà không có, play function thất bại với lời nói rõ; chạy ở máy thì ghi một dòng `console.info` nói phần nào bị bỏ.
  - **Không vào Task 0:** R34 (ở TL2 hẹp, thứ trong tuần tràn ở `en`/`de`): sửa là đổi hình của một mockup đã duyệt, nên chỉ ghi lại trong mô tả PR của Plan A để chủ dự án chọn. Hai câu hỏi của PR #59 (luật khoảng cho cột datetime, mặc định `format` của giờ) là quyết định của chủ dự án. Kiểm tra NVDA, VoiceOver, Safari thật, iOS vẫn là việc của chủ dự án.
- **Thay đổi ở code cũ** (không đổi hành vi, ảnh chuẩn cũ giữ nguyên), chi tiết ở §5:
  - Plan A: `src/internal/icons.tsx` (`PanelCollapseIcon`, `PanelExpandIcon`); `src/styles/index.css` (`kanban.css`, sau `timeline.css`); `preferences.css`; Task 0 (công thức Record page, test, fixtures, hai story).
  - Plan B: `src/internal/icons.tsx` (`BanIcon`); `src/components/menu/menu-context.ts` và `Menu.tsx` (dấu của mục radio, nội bộ); `.storybook/` (dời `withoutHover` của story InlineEdit thành helper dùng chung, nhận tên lớp; story InlineEdit dùng lại, không đổi hành vi); `preferences.css`.
  - Plan C: `src/docs/` (Pipeline, Accessibility, Getting started); fixtures; `.changeset/`.
- **Không đổi:** `List`, `Card`, `Badge`, `Avatar`, `Skeleton`, `Button`, `IconButton`, `Kbd`, `Menu`/`DropdownMenu`/`ContextMenu` (trừ dấu nội bộ ở trên), `DataGrid`, `use-pointer-drag.ts`, `auto-scroll.ts`, `use-announce.ts`, `collect-children.ts`.

**Ngoài phạm vi** (bản quyết định §5, §1; có thể làm ở giai đoạn sau):

- Kéo cột để đổi thứ tự cột; swimlane (nhiều `Kanban` chồng nhau được, nhưng không kéo thẻ giữa chúng); chọn nhiều thẻ, kéo nhiều thẻ; kéo giữa hai bảng hay ra ngoài bảng.
- Ảo hoá (ngân sách 500 thẻ, §3.12); cột dài hơn thì ứng dụng phân trang trong cột (`footer` "Xem thêm", `count` là tổng thật).
- Ô soạn thẻ nhanh, lọc, tìm, nhóm thẻ, ảnh bìa, tự tính tổng giá trị cột: ứng dụng ghép (trang Pipeline có thanh lọc).
- Chặn thả theo `limit` (chỉ cảnh báo; muốn chặn thì `canMove`); tự mở cột thu gọn khi giữ thẻ trên nó (điểm Kéo 5); nhấn giữ để kéo trên cảm ứng.
- **RTL.**

---

## 3. Kiến trúc

### 3.1 Client và server

| Component | Phân loại | Lý do |
|---|---|---|
| `Kanban` | Client (`kanban/Kanban.tsx`, `'use client'`) | Trạng thái thu gọn của cột uncontrolled, focus, menu, kéo thả, vùng live, bộ nhớ "vừa dời", theo dõi mép cuộn. Không phần nào của bảng cần là server-safe: bảng là một khối tương tác, và HTML của nó vẫn đủ từ server (§3.9) |
| `KanbanColumn`, `KanbanCard` | Phần đánh dấu (`markPart`) trong cùng file `'use client'`, như `TimelineItem` | Bảng đọc chúng và tự render (§3.2). Khi một Server Component viết chúng, RSC chuyển chúng thành tham chiếu client và `collectChildren` đọc được qua `resolveLazy`, đúng như `TimelineItem`, `SelectItem` (Claude chốt) |

- **Viết ở Server Component:** một bảng **chỉ đọc** (không có `onCardMove`) viết thẳng được trong Server Component, cột và thẻ cũng vậy, với props tuần tự hoá được: chuỗi, số, boolean, ReactNode (`title`, `description`, `badge`, `meta`, `end`, `children`, `summary`, `actions`, `footer`, `empty`), `href`. **Prop là hàm** (`onCardMove`, `canMove`, `onCollapsedChange`, `onSelect`, `renderLink`) chỉ có ở client: một bảng dời được luôn nằm trong một client component của ứng dụng, nhận dữ liệu thuần từ server, giữ chúng trong state (để dời lạc quan) và render cột, thẻ. Thẻ có `href` mà cần liên kết của router thì dùng `renderLink` của **bảng** (một hàm duy nhất, ở client component bọc bảng; Claude chốt): thẻ có `href` mà không có `renderLink` riêng dùng `renderLink` của bảng, kể cả thẻ mà Server Component viết rồi đưa vào bảng qua `children`.
- **`check:use-client`** thêm `kanban/Kanban.tsx`. `kanban-structure.ts`, `kanban-nav.ts`, `kanban-move.ts`, `kanban-drop.ts`, `labels.ts` không có `'use client'`.
- **`check:rsc`** thêm: `Kanban` chỉ đọc viết trong Server Component với các `KanbanColumn` và `KanbanCard` (`href`, `current`, `locked`, các chỗ ReactNode) trả về tham chiếu client `Kanban` với các phần con là tham chiếu client; một `Kanban` có `onCardMove` trong Server Component bị RSC từ chối như mọi prop hàm.

### 3.2 Đọc các phần con

- **Kanban đọc cột** từ `children` bằng `collectChildren` với `parts: ['kanban-column', 'kanban-card']` và `groups: ['kanban-column']` (qua Fragment, mảng và tham chiếu lazy). Con của bảng không phải `KanbanColumn` (kể cả một `KanbanCard` đặt thẳng trong bảng, và chữ không chỉ là khoảng trắng): `devWarn`, bị bỏ. Con của một cột không phải `KanbanCard`: `devWarn`, bị bỏ. `KanbanColumn` hay `KanbanCard` render ở ngoài `Kanban` thì không ra gì và `devWarn`, như `TimelineItem`. Một component của ứng dụng bọc `KanbanCard` không được đọc (nó đi vào `onUnknown`): docs viết `deals.map((deal) => <KanbanCard key={deal.id} value={deal.id} … />)` hay gọi một hàm trả `KanbanCard` (không phải một component).
- Nhờ đọc trước, bảng biết ngay từ lần render đầu trên server: thứ tự cột, thẻ của từng cột và chỉ số của chúng, cột nào thu gọn, đang tải, trống. Đó là thứ phím, menu, câu đọc và `canMove` cần (`kanban/kanban-structure.ts`, hàm thuần `readBoard(children)` → `{ columns: BoardColumn[] }`, mỗi cột `{ key, props, name, cards: BoardCard[] }`, mỗi thẻ `{ key, props, name, index }`).
- **Tên đọc** của cột và thẻ (dùng trong câu đọc, tên tay cầm, menu, dải thu gọn): `textValue` nếu có; không thì `title` khi là chuỗi hay số; không thì `String(value)` và `devWarn` (một lần: "title is not text; pass textValue").
- **Khoá trùng** (Claude chốt; lời cảnh báo không chứa giá trị, để `devWarn` gộp các lần lặp): hai cột cùng `value`: cột sau vẫn vẽ nhưng không bao giờ là đích (như một cột không nhận, lý do chung), thẻ của nó không dời được. Hai thẻ cùng `value` trên cả bảng: thẻ sau vẫn vẽ (React nhận khoá phụ theo lần xuất hiện) nhưng không có tay cầm và không dời được. Không bao giờ throw.
- **Dấu của bố cục** (`layoutSignature(board)`): một chuỗi ghép khoá cột và khoá thẻ theo thứ tự, cùng cờ thu gọn và đang tải của từng cột. Bộ máy kéo đo lại khi nó đổi giữa chừng (§3.4); focus sau khi dời chờ nó đổi (§3.7).

### 3.3 Dữ liệu và một lần dời

**Dữ liệu là của ứng dụng** (bản quyết định §1), như `onRowReorder` của DataGrid: bảng không tự dời thẻ. Mỗi lần người dùng dời một thẻ (thả chuột, phím, menu), bảng gọi `onCardMove` đúng một lần, đọc câu thông báo ngay (trước khi ứng dụng trả lời), rồi chờ dữ liệu mới. Ứng dụng đổi state ngay (lạc quan), lưu, và tự trả lại khi lưu hỏng; bảng không giữ trạng thái "đang chờ". Ứng dụng từ chối bằng cách không đổi dữ liệu (ví dụ docs: chuyển sang "Chốt thua" mở Dialog hỏi lý do, huỷ thì trả lại).

```ts
type KanbanKey = string | number;
interface KanbanCardMove {
  /** Khoá của thẻ. */
  card: KanbanKey;
  /** Cột và chỉ số của thẻ trong cột đó, như ứng dụng đã đưa. */
  from: { column: KanbanKey; index: number };
  /**
   * Cột đến; chỗ chèn trong cột đó khi đã bỏ thẻ ra (0 … số thẻ còn lại); khoá của thẻ sẽ đứng ngay trên
   * (`after`) và ngay dưới (`before`) thẻ được dời, `null` ở đầu / cuối cột.
   */
  to: { column: KanbanKey; index: number; after: KanbanKey | null; before: KanbanKey | null };
}
```

**Nghĩa của `to.index`** (Claude chốt): là chỗ chèn trong danh sách thẻ của cột đích **sau khi đã bỏ thẻ được dời ra khỏi danh sách của nó**. Ứng dụng làm đúng một việc cho mọi trường hợp, cùng cột hay khác cột: `fromCards.splice(from.index, 1); toCards.splice(to.index, 0, card)` (docs có đoạn mã này). Bảng không bao giờ gọi `onCardMove` cho một lần dời không đổi gì (cùng cột và `to.index === from.index`).

**`to.after` và `to.before`** (Claude chốt sau builder check): mọi chỉ số (`from.index`, `to.index`) đếm trên các thẻ **bảng đang thấy** (các `KanbanCard` ứng dụng đưa vào cột). Ứng dụng chỉ đưa một phần của cột (đang lọc, phân trang trong cột) thì chỉ số không trỏ vào danh sách đầy đủ của nó; khi đó ứng dụng dùng khoá: tìm thẻ được dời theo `card`, bỏ nó ra, rồi chèn ngay sau `to.after` (hay ngay trước `to.before`; `after` là `null` thì chèn ngay trước `before`, cả hai `null` thì cột đích không có thẻ nào bảng thấy: ứng dụng tự chọn, thường là đầu cột). Hai khoá tính trên bố cục đã bỏ thẻ được dời ra, nên không bao giờ là `card`. Với "Move to bottom" hay thả sau thẻ cuối của một cột đang phân trang, `before` là `null` và `after` là thẻ cuối **đang thấy**: ứng dụng quyết định đó là "sau thẻ ấy" hay "cuối cột thật" (docs nói rõ; ví dụ Pipeline chọn "sau thẻ ấy"). Bảng `sorted`, cột đích thu gọn hay đang tải: cả hai `null`. Docs có hai đoạn mã: `splice` theo chỉ số cho danh sách đầy đủ, và chèn theo khoá cho danh sách đã lọc.

| Lần dời | `to.column` | `to.index` | Câu đọc |
|---|---|---|---|
| Thả giữa hai thẻ, cùng hay khác cột | Cột dưới con trỏ | Chỗ của khe (§3.4) | `cardMoved(thẻ, cột, to.index + 1, số thẻ của cột đích sau khi dời)` |
| `mod+Shift+↑` / `↓`, menu "Move up" / "Move down" | Cột hiện tại | `from.index − 1` / `from.index + 1` | như trên |
| Menu "Move to top" / "Move to bottom" | Cột hiện tại | `0` / số thẻ còn lại | như trên |
| `mod+Shift+←` / `→` (cột nhận gần nhất theo hướng đó), menu "Move to" (cột được chọn) | Cột đó | `min(from.index, số thẻ của cột đích)` (giữ số thứ tự, kẹp ở cuối; bản quyết định §4.3) | như trên |
| Đích là cột thu gọn (thả lên dải, phím, menu) | Cột đó | `0` (đầu cột; bản quyết định §2, §4.3) | `cardMovedCollapsed(thẻ, cột)` |
| Đích là cột đang tải | Cột đó | `0` (Claude chốt: bảng không biết thẻ của cột) | `cardMoved(thẻ, cột, 1, 1)` |
| Bảng `order="sorted"`, sang cột khác | Cột đích | `0` (ứng dụng bỏ qua: chính nó sắp thẻ; Claude chốt) | `cardMovedToColumn(thẻ, cột)` (không có vị trí: bảng không biết thẻ sẽ nằm đâu) |

- **Số thẻ trong câu đọc:** đếm thẻ mà bảng đang thấy trong cột đích (cộng thẻ vừa tới), không phải `count` của ứng dụng (phân trang). `count`, `summary` và giới hạn không đổi trong lúc kéo: chúng theo dữ liệu, ứng dụng đổi khi nhận `onCardMove` (điểm Kéo 2).
- **`canMove(card, from, to)`** (khoá thẻ, khoá cột đi, khoá cột đến) → `boolean | string` (điểm Kéo 3):
  - `true`: nhận. `false` hay chuỗi rỗng: không nhận, lý do chung (`labels.cannotDrop`). Chuỗi khác rỗng: không nhận, chuỗi là lý do (hiện trên nhãn của cột khi kéo, đọc trong câu từ chối của phím; menu vẫn ghi chữ ngắn). Giá trị khác (`undefined`, số…): như `true`, `devWarn` một lần.
  - **Không bao giờ được hỏi với cột của chính thẻ** (dời trong cột luôn được), cũng không với thẻ khoá. Khi kéo, bảng hỏi một lần cho mỗi cột khác lúc bắt đầu và giữ kết quả tới hết lần kéo; phím hỏi lần lượt các cột theo hướng đó tới cột nhận đầu tiên; menu hỏi mọi cột khi mở. Docs nói `canMove` phải rẻ và thuần.
- **Bảng tự sắp** (`order="sorted"`; bản quyết định §1): thả chỉ chọn cột (cả cột sáng lên, không có khe); `mod+Shift+↑/↓` không dời và đọc `labels.orderSorted` (một lần mỗi lần nhấn); menu không có bốn mục Lên / Xuống / Lên đầu / Xuống cuối (và không có vạch ngăn); thả vào chính cột của thẻ không dời gì.
- **Bảng không dời được:** không có `onCardMove` (hay không phải hàm) thì bảng chỉ đọc: không tay cầm, không kéo, không phím dời, không menu, không mô tả ẩn. `canMove` hay `order="sorted"` mà không có `onCardMove`: `devWarn`, không có tác dụng.
- **Thẻ khoá** (`locked`): không tay cầm, không kéo; phím dời và Shift+F10 đọc `labels.cardLocked(tên)` (một lần mỗi lần nhấn); ổ khoá có chữ ẩn `labels.locked` (điểm Thẻ 3). Ổ khoá vẽ cả trên bảng chỉ đọc (nó là thông tin của bản ghi).

### 3.4 Kéo bằng con trỏ

**Cái gì kéo được** (bản quyết định §4.1, §4.2; điểm mở Thẻ 3):

| Con trỏ | Nhấn trên | Kết quả |
|---|---|---|
| Chuột | Bất kỳ đâu trên thẻ (kể cả liên kết hay nút chính đã kéo giãn, kể cả tay cầm), trừ một control của ứng dụng trong nội dung thẻ (`target.closest(CONTROL_SELECTOR)` của `controls.ts` mà không phải điểm focus của thẻ hay tay cầm) | Kéo sau 4px (ngưỡng mặc định của `usePointerDrag`). Dưới 4px là bấm: liên kết mở, `onSelect` chạy, tay cầm mở menu. Thả không gửi `click` (đã có trong `usePointerDrag`) |
| Ngón tay, bút | Tay cầm (`touch-action: none`) | Kéo sau 4px; chạm không di là mở menu. Bảng đưa focus vào điểm focus của thẻ ngay ở `pointerdown` (ngón tay không gửi `mousedown` trước, bút trên Safari cũng có thể không) |
| Ngón tay, bút | Thân thẻ | Không làm gì: trình duyệt cuộn bảng hay cột (bảng không giành cử chỉ). Không nhấn giữ (đụng chọn chữ và menu của iOS). Bút như ngón tay (Claude chốt, review PR #69): máy tính bảng cuộn dưới bút như dưới ngón tay (Safari iPadOS, Chrome Android, Windows Ink), và chỉ tay cầm có `touch-action: none`, nên bút trên thân thẻ sẽ cuộn rồi `pointercancel` |
| Mọi loại | Thẻ khoá, thẻ trùng khoá, thẻ của bảng chỉ đọc | Không kéo |

- **Lần nhấn** (chuột, và ngón tay hay bút trên tay cầm): `mousedown` của lần nhấn bị huỷ ở `<li>` của thẻ (không bôi đen chữ, không kéo liên kết hay ảnh theo kiểu HTML gốc, focus không tự chạy), rồi bảng đưa focus vào điểm focus của thẻ (`preventScroll`), như tay cầm dòng của DataGrid (Claude chốt). `pointerdown` không bị huỷ. Liên kết của thẻ trên bảng dời được còn mang `draggable={false}` (cũng có trong props của `renderLink`).
- Một `usePointerDrag` cho cả bảng (như tay cầm dòng của DataGrid): `<li>` của mỗi thẻ có `onPointerDown`, chuyển cho hook khi lần nhấn đủ điều kiện ở bảng trên (với ngón tay và bút: chỉ khi đích nằm trong tay cầm) và ghi khoá của thẻ được nhấn.

**Đo** (một lần khi bắt đầu; Claude chốt): lúc vượt ngưỡng, bảng ghi chỗ cho thẻ ở cuối các cột khác (**Chỗ cho thẻ**, mục "Vẽ một đích" dưới), rồi đọc một lần hộp của vùng cuộn ngang, hộp và `scrollTop` của thân mỗi cột mở, `offsetTop`/`offsetHeight` của mỗi thẻ so với `<ol>` của nó (vị trí bố cục, không bị `transform` làm sai), hộp của thẻ được kéo và chỗ con trỏ trong thẻ. Đo lại: khi vùng cuộn ngang hay thân một cột cuộn (sự kiện `scroll` thụ động; chỉ đọc `scrollLeft`/`scrollTop` mới), và khi dấu bố cục đổi giữa chừng (ứng dụng render lại với thẻ khác; đo lại ở khung hình kế), cũng như khi danh sách của một cột đã đo đổi cỡ (một thẻ cao lên hay thấp đi: dữ liệu mới từ máy chủ, một ảnh vừa tải, kể cả không có commit; `ResizeObserver` trên các `<ol>` trong lúc kéo, bỏ qua thông báo đầu; những gì lần kéo ghi không đổi hộp nội dung của danh sách; đo lại ở khung hình kế; Claude chốt, review PR #69); khi đo lại, chỗ cho thẻ được ghi lại trước (theo cột của lần đo đó), thẻ được kéo được tìm lại theo khoá, chỗ nắm giữ như lúc bắt đầu, câu trả lời của `canMove` giữ theo khoá cột (cột mới có giữa chừng được hỏi một lần), và lần thả tới trước khung hình đó thì đo lại ngay lúc thả. Thẻ được kéo biến khỏi dữ liệu giữa chừng: lần kéo kết thúc lặng lẽ, không gọi gì.

**Trạng thái** (`use-kanban-drag.ts`):

| Trạng thái | Vào khi | Thấy gì |
|---|---|---|
| `idle` | Đầu tiên; sau `landing` | — |
| `dragging` | Vượt ngưỡng 4px | Thẻ gốc ẩn bằng `opacity: 0` (vẫn giữ chỗ trong bố cục và giữ focus: phần tử có focus mà thành `visibility: hidden` thì mất focus về `<body>` ở cả ba engine); thẻ nổi hiện đúng chỗ thẻ gốc, giữ chỗ nắm của con trỏ (chuột hay ngón tay trên tay cầm), nghiêng 2.5°; khe nét đứt mở ngay ở chỗ cũ, nên lúc bắt đầu không thẻ nào nhảy; `<html>` mang `data-flg-kanban-cursor="grabbing"`; gốc bảng mang `data-dragging` |
| `landing` | Thả, Esc, `pointercancel`, mất capture | Thẻ nổi bay tới chỗ của thẻ thật sau lần commit kết thúc lần kéo (chỗ mới nếu ứng dụng đổi dữ liệu ngay trong `onCardMove`, chỗ cũ nếu không dời gì hay ứng dụng chưa trả lời) trong `--flg-duration-normal` `--flg-ease`, nghiêng về 0; thẻ thật ở đó mang `data-landing` (ẩn bằng `opacity: 0`, focus của nó giữ nguyên) tới khi thẻ nổi đến nơi rồi bị gỡ. Một commit trong lúc bay vẽ thẻ ở chỗ khác (ứng dụng trả lời muộn hơn: sau `startTransition`, một `await`, một timer), bỏ thẻ đi hay bảng thôi dời thẻ thì chuyến bay **đổi hướng** (Claude chốt, review PR #69): thẻ nổi bay tiếp từ chỗ và độ nghiêng nó đang có tới chỗ mới, thẻ ở chỗ cũ hiện lại; không còn chỗ để đáp thì thẻ nổi biến mất ngay. Không bao giờ có hai thẻ cùng hiện. Thời lượng 0 ms (giảm chuyển động): không bay, thẻ nổi biến mất ngay. Một lần nhấn mới trong lúc bay kết thúc chuyến bay ngay |

**Đích của con trỏ** (hàm thuần trong `kanban-drop.ts`; mọi toạ độ là toạ độ client của khung nhìn, đổi qua độ cuộn đã đo):

1. **Ngoài bảng:** con trỏ ngoài hộp nhìn thấy của vùng cuộn ngang, hay trên vùng trống sau cột cuối → không có đích.
2. **Cột:** cột có hộp chứa `x`. Con trỏ ở khe giữa hai cột (12px; 8px ở màn hẹp): giữ cột đang là đích nếu nó là một trong hai cột ấy, không thì cột gần hơn (chống giật: đổi cột khi con trỏ vào hẳn cột kia; Claude chốt). Hộp của cột gồm cả đầu và chân cột.
3. **Loại đích:** cột không nhận (theo `canMove` đã giữ, hay cột trùng khoá) → `refused`; cột thu gọn → `strip` (chỉ số 0); cột đang tải → `column` (chỉ số 0); bảng `sorted` → `column` (chỉ số 0), riêng cột của thẻ thì không có đích; còn lại → `slot` với chỉ số dưới đây.
4. **Chỗ của khe** (`slotAt`): trong cột đích, lấy bố cục **đã khép** (không tính thẻ được kéo: ở cột của nó, mọi thẻ sau nó lùi lên `h + 8px`, với `h` là cao của thẻ được kéo và 8px là khe giữa hai thẻ của KB1). `m_k` là điểm giữa theo chiều dọc của thẻ thứ `k` trong bố cục đó, đổi sang toạ độ client qua `scrollTop` hiện tại. Chỉ số thô `r` = số thẻ có `m_k < y` (0 … `n`). Chống giật (Claude chốt): khi `r` cách chỉ số đang dùng `c` đúng 1 và con trỏ còn trong khoảng 8px quanh điểm giữa ngăn hai chỗ đó, giữ `c`; khác thì nhận `r`. Vì điểm giữa tính trên bố cục đã khép, khe mở ở đâu cũng không dời các điểm giữa, nên không có vòng lặp khe ↔ con trỏ.
5. **Thả không dời gì** (không có đích, `refused`, hay `slot` đúng chỗ cũ: cùng cột và chỉ số bằng `from.index`): khe về chỗ cũ của thẻ trong cột của nó (thấy thẻ sẽ về đâu), thả thì không gọi `onCardMove`.

**Vẽ một đích** (chỉ ghi DOM, không React; §3.12):

- **Dịch thẻ:** mỗi thẻ có độ dịch `--flg-kanban-shift` (ghi bằng `style.setProperty` lên `<li>`, chỉ ở những thẻ mà độ dịch đổi): `−(h + 8px)` nếu nó sau thẻ được kéo trong cùng cột, cộng `+(h + 8px)` nếu nó ở cột đích và chỉ số của nó (trong bố cục đã khép) `≥` chỗ của khe. Chỉ khi gốc có `data-dragging` (§4.3), CSS dịch bằng `transform: translateY(var(--flg-kanban-shift))`, chuyển trong `--flg-duration-normal` `--flg-ease` (các thẻ trượt khi khe đổi chỗ; điểm Kéo 6). `transform`, không `translate`, để không đụng `translate` của hiệu ứng trỏ. Thẻ dịch xuống vẫn nằm trong thân cột: chỗ cho một thẻ ở cuối danh sách đã có từ lúc đo (**Chỗ cho thẻ**, dưới).
- **Khe:** mỗi `<ol>` của cột có một `<li class="flg-kanban-slot" aria-hidden="true">` (React render một lần, ẩn); bộ máy bật `data-active` cho khe của cột đích và ghi `top` (đỉnh của thẻ thứ `i` trong bố cục đã khép; khi cột trống, đỉnh của ô "trống", đo lúc bắt đầu: ô đứng trước `<ol>` trong thân cột nên số này âm, và khe phủ đúng chỗ ô; đáy của thẻ cuối cộng 8px khi `i = n`) và `height` (= `h`). Khe nằm tuyệt đối trong `<ol>` (`position: relative`) và cuộn theo cột; nó không đẩy gì, vì chỗ cho nó ở cuối cột đã có từ lúc đo (**Chỗ cho thẻ**, dưới): khe ở cuối (`i = n`) nằm trong thân cột. Cột trống: ô "trống" ẩn đi (`visibility: hidden`) khi khe ở đó, khe nằm đúng chỗ của nó.
- **Chỗ cho thẻ** (Claude chốt, RF-1; KD1 (a): cột đích chứa khe của nó): ngay trước mỗi lần đo, trên bảng thứ tự tay (không `sorted`), mỗi cột mở khác cột của thẻ (không thu gọn, không đang tải) có thêm chỗ cho một thẻ ở cuối `<ol>`: `padding-block-end` = `h + 8px` (cao của thẻ được kéo và khe của danh sách), ghi bằng `--flg-kanban-room` lên `<ol>` (§4.3). Mọi số đọc lúc đo đã gồm chỗ đó, nên mô hình không tính thêm gì và lần di con trỏ vẫn không đọc bố cục. Cột còn chưa tới một thẻ chỗ trống thì cao thêm phần thiếu (bảng không có chiều cao: hàng cột cao thêm, có khi thêm một thẻ ngay lúc bắt đầu kéo, và hộp căn giữa bao bảng như Dialog dời theo), hay tràn ra và cuộn được (bảng có chiều cao: thân cột đó cuộn theo con trỏ như mọi thân tràn). Cột của thẻ đã có chỗ của chính thẻ; dải, cột đang tải, bảng `sorted` không mở khe nên không có chỗ. Mọi đường kết thúc gỡ chỗ đó trước khi chuyến bay đọc chỗ của thẻ.
- **Cột:** `data-drop="target"` (đích có khe, đích cả cột, dải thu gọn) hay `data-drop="refused"` (sọc chéo và nhãn lý do, §4.3) lên `<section>` của cột; `<html>` đổi `data-flg-kanban-cursor` thành `not-allowed` trên cột không nhận.
- **Thẻ nổi:** một `div.flg-kanban-drag[popover="manual"]` trong gốc bảng (React render rỗng một lần); lúc bắt đầu, bộ máy bỏ vào đó một bản sao DOM của `<li>` (`cloneNode(true)`, bỏ mọi thuộc tính `id`, mang `data-floating`, cả popover `inert` và `aria-hidden`), gọi `showPopover()` (lớp trên cùng, nên nổi trên Dialog và trên các tấm kính), và mỗi khung hình chỉ ghi `translate` của bản sao (popover đứng yên ở góc khung nhìn; chuyến bay về chỗ cũng chạy trên bản sao). Bản sao là ảnh tĩnh của thẻ lúc bắt đầu (Claude chốt: không render React thêm, không trùng `id`); bản sao bị xoá khi popover đóng.

**Tự cuộn** (`createAutoScroll`, vùng 40px, tối đa 20px mỗi khung hình; bản quyết định §4.1):

- **Ngang:** vùng cuộn ngang của bảng (`axis: 'x'`), suốt lần kéo.
- **Dọc:** thân của cột đích khi nó cuộn được (`scrollHeight > clientHeight`; `axis: 'y'`); đổi cột đích thì dừng bộ cuộn cũ, tạo bộ mới. Thân cột đích không cuộn được, không có đích, hay đích là dải: phần tử cuộn được gần nhất bao bảng (`overflow-y` là `auto`/`scroll` và đang tràn, tìm một lần lúc bắt đầu), không có thì trang (`document.scrollingElement`, `area` là khung nhìn). Trang không cuộn khi bảng nằm trong một hộp `position: fixed` (như Dialog modal), khi chính gốc bảng `position: fixed`, hay trang bị khoá cuộn (`overflow-y: hidden` ở `<html>`, hay ở `<body>` khi `<html>` để `visible`): bảng không đi theo trang.
- **Vùng 40px** của hàng cột và của thân cột là hộp đo lúc bắt đầu (hay lúc đo lại), dời theo độ cuộn từ đó (của hàng cột, của trang hay của phần tử cuộn bao bảng), cắt theo khung nhìn (hay phần khung nhìn của phần tử cuộn bao bảng): phần chạy quá mép khung nhìn vẫn cuộn được từ mép đó. Vùng của phần tử cuộn bao bảng (hay của trang: khung nhìn) đo một lần lúc bắt đầu và không dời theo độ cuộn: chính phần tử đó không đi khi nó cuộn; một phần tử như thế nằm trong một trang cũng cuộn thì lệch theo trang, chấp nhận.
- Mỗi lần một bộ cuộn báo đã cuộn (`onScroll`), và mỗi sự kiện `scroll` (kể cả người dùng lăn chuột trong lúc kéo), bảng tính lại đích ở chỗ con trỏ cuối cùng.
- **Cuộn ngay:** trong lúc kéo, mọi lần cuộn đi ngay, kể cả trên trang có `scroll-behavior: smooth` của ứng dụng (`scroll-behavior: auto !important` cùng chỗ với con trỏ trang, §4.3): bộ tự cuộn đọc lại độ đã cuộn ngay sau mỗi bước, một lần cuộn mượt lúc đó chưa đi, và bộ cuộn sẽ đứng tới khi con trỏ di (Claude chốt).
- **Màn hẹp:** khi kéo, vùng cuộn ngang tắt hít (`[data-dragging]` → `scroll-snap-type: none`), vì hít kéo ngược từng bước của bộ tự cuộn; thả xong thì bật lại và trình duyệt hít về cột gần nhất (Claude chốt).

**Kết thúc** (mỗi đường tháo đúng những gì lần kéo đặt: thẻ gốc, độ dịch, chỗ cho thẻ ở cuối cột, khe, nhãn cột, con trỏ trang, bộ cuộn, listener `scroll`, popover):

- **Thả** trên một đích dời được: gọi `onCardMove` một lần với `to` của đích (đích tính lại từ dữ liệu mới nhất ở chỗ con trỏ cuối), đọc câu (§3.8), rồi `landing`.
- **Thả** trên một đích không dời gì, **Esc** (`cancelOnEscape` của `usePointerDrag`), `pointercancel`, mất capture: không gọi gì, `landing` về chỗ cũ.
- **Phím trong lúc kéo:** Esc là của lần kéo; bảng không xử lý phím nào khác (phím dời, menu, mũi tên). Enter và Space bị huỷ (`preventDefault`), vì focus nằm trên thẻ đang kéo mà chúng sẽ mở (liên kết, `onSelect`); một Space nhấn trong lúc kéo bị huỷ cả các lần lặp và lúc nhả, kể cả sau khi thả, tới lần nhấn Space mới (Chromium và WebKit bấm nút khi nhả Space) (Claude chốt, review PR #69).
- `onCardMove` thôi là hàm, thẻ biến khỏi dữ liệu, bảng gỡ: kết thúc lặng lẽ, không bay.

### 3.5 Bàn phím

**Điểm focus của thẻ** (bản quyết định §4.3): mỗi thẻ có đúng một điểm Tab của thư viện: liên kết (`href`) hay nút (`onSelect`) là tiêu đề kéo giãn; không có cả hai thì trên bảng dời được, chính `<li>` (`tabindex="0"`, `aria-labelledby` trỏ vào tiêu đề), còn trên bảng chỉ đọc thì thẻ không nhận focus (Claude chốt). Tay cầm không thêm điểm Tab (`tabindex="-1"`). Nút thu gọn, dải thu gọn và các control của ứng dụng trong `actions`, `footer` và nội dung thẻ là điểm Tab của riêng chúng.

**Phím** bắt ở gốc bảng (pha nổi bọt), chỉ khi đích của sự kiện là điểm focus của một thẻ hay nút của một dải thu gọn; bỏ qua khi `defaultPrevented`, khi đang gõ IME và trong lúc kéo. Phím đã xử lý bị huỷ (`preventDefault`), kể cả khi không đi đâu (ở mép), để cột và trang không cuộn theo.

| Phím | Trên thẻ | Trên dải thu gọn |
|---|---|---|
| ↑ / ↓ | Thẻ trước / sau trong cột; ở đầu / cuối: không làm gì | — (không xử lý) |
| Home / End | Thẻ đầu / cuối của cột | — |
| ← / → | Cột bên theo hướng đó: bỏ qua cột trống và cột đang tải (không có thẻ nhận focus); cột thu gọn: focus vào dải của nó; cột có thẻ: thẻ có điểm giữa dọc gần điểm giữa dọc của thẻ hiện tại nhất (đo `getBoundingClientRect` lúc nhấn; bằng nhau thì thẻ trên). Không còn cột: không làm gì. Không vòng | Như trên thẻ, lấy điểm giữa dọc của dải |
| `mod+Shift+↑` / `↓` | Dời lên / xuống trong cột (§3.3); ở đầu / cuối: không làm gì; bảng `sorted`: đọc `labels.orderSorted` | — |
| `mod+Shift+←` / `→` | Dời sang cột nhận gần nhất theo hướng đó, bỏ qua cột không nhận (§3.3); không còn cột nhận: đọc `cannotMove` của cột không nhận đầu tiên theo hướng đó; không có cột nào: im lặng | — |
| Shift+F10, ContextMenu | Mở menu dời (§3.6); thẻ khoá: đọc `cardLocked` | — |
| Enter, Space | Của liên kết hay nút (trình duyệt); `<li>` trơn: không làm gì | Mở cột (nút) |

- `mod` là ⌘ trên Apple, Ctrl ở nơi khác (`isApplePlatform()`), với phím bổ trợ còn lại và Alt nhả, Shift giữ: cùng phép thử với phím dời hàng của DataGrid (`grid-keys.ts`; bản quyết định §4.3). Shift+F10 và ContextMenu qua `isMenuKey` của `menu-key.ts`, bị huỷ ở `keydown`; sự kiện `contextmenu` mà trình duyệt vẫn gửi cho cùng phím đó tới điểm focus của thẻ cũng bị huỷ, như menu cột của DataGrid. Chuột phải trên thẻ giữ menu của trình duyệt. Phím menu tới một mục của menu dời đang mở (giữ Shift+F10, phím lặp lại) cũng bị huỷ, cùng sự kiện `contextmenu` theo sau nó; menu ở nguyên.
- Giữ phím (`repeat`): mũi tên và phím dời lặp lại (mỗi lần tính trên dữ liệu đã commit mới nhất); câu "thẻ khoá", "bảng tự sắp" chỉ đọc ở lần nhấn đầu (như `reorderDisabled` của DataGrid).
- Trên bảng chỉ đọc, mũi tên đi giữa các thẻ nhận focus (có `href` hay `onSelect`), bỏ qua thẻ trơn; không có phím dời.
- **Màn hẹp** (điểm Bảng 4): không có quy tắc riêng: ←/→ đưa focus sang thẻ ở cột bên kể cả khi cột đó ngoài màn; `focus()` (không `preventScroll`) để trình duyệt cuộn cột vào tầm nhìn, và vùng cuộn hít lại vào cột chứa phần tử có focus (luật hít theo focus của CSS Scroll Snap).
- **Vùng cuộn không có gì nhận focus** (Claude chốt; axe `scrollable-region-focusable`, và WebKit không tự cho phần tử cuộn nhận focus): thân cột tràn (`data-overflow`) mà không chứa phần tử nhận focus nào (bảng chỉ đọc với thẻ trơn) nhận `tabindex="0"` và `aria-labelledby` tên cột, để cuộn được bằng phím; vùng cuộn ngang tràn mà không chứa gì nhận focus cũng vậy (tên là tên của bảng nếu có). Thuộc tính ghi cùng lúc với dấu mép cuộn (§3.12), không render; có phần tử nhận focus thì bỏ.

### 3.6 Menu dời

Một menu cho cả bảng (như menu dòng của DataGrid), dựng bằng `MenuPanel` của lib với `MenuLabel`, `MenuRadioGroup`, `MenuRadioItem`, `MenuSeparator`, `MenuItem`, `MenuShortcut keys` (bản quyết định §4.4; điểm Kéo 1).

- **Mở:** bấm (hay chạm) tay cầm mà không kéo (`useTriggerPress` của `use-popover-trigger.ts`: bấm lại khi menu mở thì đóng); Enter/Space trên tay cầm (con trỏ ảo của trình đọc màn hình); Shift+F10 hay phím ContextMenu trên điểm focus của thẻ. Neo vào tay cầm của thẻ (tay cầm luôn hiện khi menu của nó mở), `side="bottom"`, `align="start"`, `offset={4}` (KD1 (f)). Focus vào mục đầu bật được.
- **Tên:** `aria-label={labels.moveCard(tên thẻ)}` ("Move Gia hạn hợp đồng 2027"; KD1 "Dời …").
- **Nội dung**, theo thứ tự:
  1. `MenuRadioGroup` có `MenuLabel` `labels.moveTo` ("Move to") bên trong (tên của nhóm), rồi một `MenuRadioItem` cho mỗi cột theo thứ tự của bảng (giá trị nội bộ là chỉ số cột dạng chuỗi), chữ là tên đọc của cột. Cột hiện tại: `aria-checked="true"`, dấu ✓ (KD1; §5); chọn nó chỉ đóng menu. Cột không nhận (và cột trùng khoá): `disabled`, có `MenuShortcut` chữ `labels.refused` ("Not allowed"; menu luôn ghi chữ ngắn, không ghi lý do riêng). Cột nhận gần nhất bên trái và bên phải (cột mà `mod+Shift+←` / `→` sẽ tới) có `MenuShortcut keys="mod+shift+left"` / `"mod+shift+right"`.
  2. `MenuSeparator`, rồi bốn `MenuItem` (bảng `sorted`: không có vạch ngăn và bốn mục này): "Move up" (`ArrowIcon` lên, `MenuShortcut keys="mod+shift+up"`), "Move down" (`ArrowIcon` xuống, `keys="mod+shift+down"`), "Move to top" (`ChevronIcon` lên), "Move to bottom" (`ChevronIcon` xuống), cùng icon với menu dòng của DataGrid. "Move up" và "Move to top" tắt ở thẻ đầu, "Move down" và "Move to bottom" tắt ở thẻ cuối (điểm Kéo 1, điểm mở Bảng 7).
- **Chọn:** dời như phím (§3.3), đọc câu, menu đóng; `restoreFocusTo` đọc sau lần commit: điểm focus của thẻ (theo khoá), hay dải của cột đích khi cột đó thu gọn (§3.7).
- **Đóng** (Esc, bấm ra ngoài): focus về điểm focus của thẻ. Menu đóng hẳn khi thẻ của nó biến khỏi dữ liệu, khi bảng thôi dời được, khi bắt đầu một lần kéo. Mục đang có focus rời DOM khi menu vẫn mở (ứng dụng gỡ một cột, bảng thành `sorted`): focus sang mục đầu tiên bật được của menu.
- Menu rộng tối thiểu 250px (`.flg-menu.flg-kanban-menu`, KD1 `.mk-menu1`).

### 3.7 Focus sau khi dời và dải "vừa dời"

**Focus đi theo thẻ** (Claude chốt; như `useRowReorder` của DataGrid, nhưng bảng không có prop `data` để so, nên so dấu bố cục §3.2):

- Sau một lần dời bằng phím, menu hay một lần thả, bảng nhớ `{ khoá thẻ, from, to, dấu bố cục lúc hỏi }`. Ở lần commit đầu tiên mà dấu bố cục khác: nếu thẻ nằm ở cột `to.column` thì **theo**: ở bất kỳ chỉ số nào khi đó là cột khác cột `from` (ứng dụng đã nhận thẻ vào cột, dù đặt ở chỗ khác chỗ bảng xin, như khi nó tự sắp trong cột; cột đích thu gọn hay đang tải thì không có chỉ số), còn với lần dời trong cùng cột thì chỉ khi thẻ ở đúng chỉ số `to.index` (chỉ số là dấu duy nhất cho biết ứng dụng đã trả lời). Cột đích mở → focus vào điểm focus của thẻ (thẻ đã mount lại ở cột khác, nên focus thật sự phải chuyển), bằng `focus({ preventScroll: true })`, rồi bảng tự cuộn thẻ, và sau đó điểm focus của nó, vào tầm nhìn (`block: 'nearest'`, kể cả khi điểm đó đã có focus; từ giai đoạn 10, vì WebKit cuộn muộn khoảng 10 ms, lúc các thẻ đã bắt đầu trượt); cột đích thu gọn → focus vào dải của cột đó (bản quyết định §4.3). Trang còn inert ở lần commit đó (một `Dialog` modal vẽ sau bảng, mà cùng lần cập nhật đóng lại trong layout effect của nó, chạy sau của bảng) thì focus không tới: bảng thử lại một lần khi commit xong, nếu focus vẫn không ở đâu, hay đã ở điểm focus của thẻ (thẻ dời trong cột giữ nguyên `<li>`, nên `Dialog` trả focus cho nó mà không cuộn): khi đó bảng cuộn thẻ vào tầm nhìn và có dải "vừa dời" như thường. Thẻ vẫn ở `from` (ứng dụng chưa trả lời) thì yêu cầu còn giữ, và dấu bố cục được nhớ lại là dấu của lần commit đó; thẻ ở chỗ khác cả hai, hay không còn, thì bỏ yêu cầu; focus ở đâu để đó. Chỉ theo khi focus còn ở thẻ (trong `<li>` của nó, hay ở dải của cột đích) hay không ở đâu (`<body>`): người dùng đã sang chỗ khác thì giữ focus của họ, và không có dải "vừa dời" (Plan B: một câu trả lời muộn sau một render đổi dấu bố cục, hay sau khi người dùng đã đi chỗ khác). Ứng dụng không bao giờ đổi dữ liệu: yêu cầu chờ mà không làm gì, và lần dời sau thay nó.
- Sau một lần thả chuột: cùng quy tắc, focus vẫn ở thẻ (lần nhấn đã đưa focus vào thẻ), không cuộn thêm; thả lên dải thu gọn → focus vào dải đó.
- **Focus bị mất** (mọi lần commit, không riêng việc dời): nếu điểm focus của một thẻ đang có focus mà rời DOM (`document.activeElement` thành `<body>`), focus sang: chính thẻ đó ở chỗ mới nếu nó còn và cột của nó mở; dải của cột của nó nếu cột thu gọn; thẻ cùng chỉ số trong cột cũ (kẹp) nếu thẻ đã biến mất; nút thu gọn của cột đó nếu cột hết thẻ và thu gọn được; không thì `<section>` của cột (`tabindex="-1"`, chỉ để nhận focus lúc đó). Một `<li>` có focus mà lần commit đưa ra khỏi thứ tự Tab (thẻ trơn khi bảng thôi dời thẻ, hay thẻ có thêm liên kết hay nút làm điểm focus) tính như đã rời DOM, dù trình duyệt bỏ focus khỏi nó ngay hay muộn hơn một chút.
- Bấm nút thu gọn: focus sang dải của cột; bấm dải: focus sang nút thu gọn của cột vừa mở (chỉ khi focus đang ở nút được bấm).

**Dải "vừa dời"** (điểm Kéo 4): khi lần dời bằng phím hay menu được **theo** (ở trên), cột đích mở và focus đã tới điểm focus của thẻ, bảng ghi `{ khoá, hạn }` (`hạn` = bây giờ + 1000 ms) và thẻ mang `data-moved` tới lúc đó, qua mọi lần ứng dụng render lại (bảng đọc khoá ở mỗi render; một bộ hẹn xoá nó). Activity ẩn rồi hiện lại hay Fast Refresh đặt lại bộ hẹn (dải còn tối đa thêm một giây), không bao giờ kẹt lại. Lần dời sau thay khoá. Thả chuột không có dải. Đây là trạng thái hình tạm của bảng, không phải trạng thái "đang chờ" mà bản quyết định loại. Hình ở §4.3; giảm chuyển động, `prefers-contrast: more` và forced colors không có dải.

### 3.8 Câu đọc và cấu trúc ARIA

**Vùng live** (`useAnnounce`, lịch sự, trong gốc bảng như DataGrid): đọc ngay khi gọi `onCardMove` (trước khi ứng dụng trả lời; bản quyết định §1). Các câu (`labels`, §6.3): `cardMoved`, `cardMovedToColumn`, `cardMovedCollapsed`, `cannotMove`, `cardLocked`, `orderSorted`. Thả chuột cũng đọc câu dời (như DataGrid đọc khi thả dòng). Bắt đầu kéo, huỷ, mở và đóng cột không đọc gì (trạng thái của nút đã nói). Ứng dụng trả lại một lần dời (lưu hỏng) thì tự báo (docs: Toast).

**Mô tả ẩn cách dời** (bản quyết định §4.3): một `<p class="flg-visually-hidden" id>` trong gốc của bảng dời được, chữ `labels.keyHelp(mod, sorted)` với `mod` là "Control" (server và lần hydrate) hay "Command" sau khi mount trên Apple (`useApplePlatform`), `sorted` là `order === 'sorted'`. Điểm focus của mọi thẻ dời được có `aria-describedby` trỏ vào nó. Thẻ khoá trỏ `aria-describedby` vào chữ ẩn "Locked" của ổ khoá thay vào đó.

**Trình đọc màn hình đọc gì** (theo KB1, KC1, KD1; ví dụ bằng `labels` mặc định):

| Phần | Đọc |
|---|---|
| Cột mở | Vùng (`<section aria-labelledby>`, vai trò `region`) tên "Đàm phán"; heading cấp `headingLevel` "Đàm phán"; số thẻ "4 cards, over the limit of 3" (chữ số hiện `aria-hidden`, chữ ẩn ghép `cardCount`, `limit` hay `overLimit`); `summary`; các nút của `actions`; "Collapse Đàm phán, button"; "list, 4 items"; các thẻ; nút của `footer` |
| Cột đang tải | Số thẻ là chữ ẩn `labels.loading` ("Loading"; điểm Bảng 1); danh sách `aria-busy="true"`, các thẻ Skeleton `aria-hidden` |
| Cột trống | "0 cards", rồi chữ của ô trống ("No cards" hay `empty`) |
| Cột thu gọn | Vùng tên như dải; heading chứa một nút: "Chốt thua, 5 cards, collapsed, button" (`aria-label` = `collapsedColumn(tên, cardCount(…))`, `aria-expanded="false"`; KB1 (c)) |
| Thẻ (khi có focus) | Tên của liên kết hay nút = tiêu đề ("Gia hạn hợp đồng 2027, link"); "current" khi `current`; mô tả: câu cách dời |
| Thẻ (khi duyệt) | Tiêu đề, dòng phụ, `badge`, `meta`, `end`, nội dung, rồi tay cầm "Move Gia hạn hợp đồng 2027, menu button" (`aria-haspopup="menu"`, `aria-expanded`, `aria-controls` khi mở) |
| Thẻ khoá | Tiêu đề, "Locked" (chữ ẩn của ổ khoá, cũng là mô tả khi có focus); không có tay cầm |
| Menu | "Move Gia hạn hợp đồng 2027, menu"; "Move to, group"; "Đàm phán, radio, checked"; "Tiềm năng, Not allowed, radio, dimmed"; gợi ý phím đọc bằng tên của Kbd ("Control+Shift+Right Arrow") |

### 3.9 HTML từ server và hydrate

| Điều | Cách làm |
|---|---|
| Bảng, cột, thẻ, số thẻ, dải thu gọn, Skeleton | HTML đủ từ server (cột thu gọn theo `collapsed`/`defaultCollapsed`); `useId` khớp khi hydrate; chữ số theo `locale`, giống nhau trên server và client trừ khi bản ICU khác |
| Màn hẹp | Chỉ CSS (container query), đúng ngay từ HTML của server |
| Mép cuộn mờ | Thuộc tính `data-overflow`/`data-at-start`/`data-at-end` ghi sau khi mount (như Tabs), nên trước khi hydrate cột tràn chưa có mép mờ |
| Mô tả ẩn cách dời | "Control" trên server và lần hydrate, "Command" sau khi mount trên Apple (như Kbd, spec giai đoạn 6 §3.3) |
| Tay cầm | Có trong HTML (ẩn lúc nghỉ bằng `opacity`, luôn hiện khi `(hover: none)`); kéo, phím, menu chỉ có sau khi hydrate |
| Menu, thẻ nổi, khe | `MenuPanel` và `div[popover]` có trong HTML ở trạng thái đóng, rỗng; khe ẩn |

### 3.10 Chuyển động và giảm chuyển động

| Phần | Chuyển động | Khi `prefers-reduced-motion: reduce` |
|---|---|---|
| Thẻ, dải thu gọn khi trỏ | Nhấc 1px, bóng đậm hơn, nền trỏ, trong `--flg-duration-fast` (List `cards`) | Đổi ngay (token) |
| Thẻ nổi | Nghiêng 2.5° (KD1) | Không nghiêng (`rotate: none`, quy tắc viết tay; điểm Kéo 6) |
| Thẻ trượt khi khe đổi chỗ, khe mở và đóng | `transform` trong `--flg-duration-normal` `--flg-ease` | Tức thì (token) |
| Thẻ nổi bay vào chỗ khi thả | `--flg-duration-normal` (Web Animations API, thời lượng đọc từ token) | Không bay (token 0 ms) |
| Dải "vừa dời" | Hiện ngay, giữ 1000 ms, mờ dần trong `--flg-duration-normal` | Không có dải (quy tắc viết tay) |
| Skeleton | Của Skeleton | Quy tắc có sẵn |

Khối `prefers-reduced-motion` của `preferences.css` thêm đúng hai quy tắc (thẻ nổi không nghiêng, không có dải "vừa dời").

### 3.11 Container query và màn hẹp

| Container | Ngưỡng | Đổi gì |
|---|---|---|
| Gốc `.flg-kanban`: `container: flg-kanban / inline-size` | `width < 600px` (KM1; điểm Bảng 5; Claude chốt) | Cột rộng `85cqi` (306px ở 360px, KM1 `.mk-ph-col`); khe giữa các cột 8px (KM1 `.mk-snap`); vùng cuộn ngang `scroll-snap-type: x mandatory`, đệm ngang `7.5cqi` (27px ở 360px: cột giữa cách mép 27px, hai cột bên ló 19px như KM1 (a)); cột và dải `scroll-snap-align: center` |

- Vì sao 600px: hai cột 300px và khe 12px cần 612px; dưới 600px bố cục rộng hiện chưa tới hai cột và cột cắt ngang ở mép, nên một cột hít giữa với hai cột bên ló ra (KM1) đọc tốt hơn. Ở 599px cột rộng 509px.
- Ngưỡng viết theo cú pháp khoảng như Timeline; gốc là container có tên, để một Kanban trong container của người dùng không bị áp nhầm. Gốc đầy hàng bằng chuỗi từ khoá kéo giãn của Stepper (`width: 100%`, `-webkit-fill-available`, `-moz-available`, `stretch`), vì container `inline-size` không lấy cỡ từ nội dung. Vùng cuộn ngang là con của gốc (một container không tự đổi bố cục của chính nó, và `cqi` trên chính container trỏ tới container bên ngoài).
- `(hover: none)` (tay cầm luôn hiện, 28px) là luật theo thiết bị, ở mọi bề rộng (điểm Bảng 5).

### 3.12 Hiệu năng

**Ngân sách** (bản quyết định "Quy mô"; Claude chốt các con số):

| Phép đo | Ngân sách (bản build, Chromium, máy của chủ dự án) | CI (lỏng, gấp năm số CI đo được) |
|---|---|---|
| Vẽ lần đầu 500 thẻ (8 cột: 200, 100, 60, 50, 40, 30, 15, 5; nội dung như thẻ deal của KC1), từ lệnh render tới khung hình đầu | ≤ 250 ms | ≤ 1750 ms |
| Kéo 4 giây qua mọi cột (khe đổi chỗ liên tục, tự cuộn ngang và dọc) | Khung hình p95 ≤ 20 ms; không tác vụ dài hơn 50 ms | p95 ≤ 170 ms |
| Ứng dụng vẽ lại cả bảng sau một lần dời (cập nhật bất biến, chỉ hai cột đổi; phần tử `KanbanCard` của thẻ không đổi được giữ nguyên, như ví dụ Pipeline) | Từ `onCardMove` tới khung hình kế ≤ 50 ms | ≤ 360 ms |

- **Đo trong trình duyệt thật,** như phép đo 10k hàng của DataGrid (2026-11-28): một story `no-visual` `KanbanPerf500` (Plan C) có play function kiểm các ngưỡng lỏng ở CI, và một kịch bản Playwright (lưu cùng ghi chép của Plan C như bench 10k hàng, không vào gói) chạy ba engine, năm lần, lấy trung vị (`performance.now()` quanh lần render, `requestAnimationFrame` đếm khung, `PerformanceObserver` cho `longtask` ở Chromium). Số thật của ba engine ghi vào mô tả PR; WebKit trên Windows chỉ ghi lại (không phải Safari). Ngưỡng ở CI là năm lần số của một lượt CI tốt (2026-12-25), chỉ chặn chậm nghiêm trọng: máy CI nhanh chậm khác nhau, và ngưỡng 50 ms đầu tiên đã trượt trên một máy chậm hơn một phần ba với cùng mã của bảng. Đọc bố cục hay render lại trong lúc kéo do unit test đếm, không phụ thuộc máy.
- **Mỗi lần con trỏ di** (Claude chốt): một khung hình nhiều nhất một lần tính (`usePointerDrag` đã gộp theo khung hình); tính đích bằng các số đã đo (tìm nhị phân trên điểm giữa); **không đọc bố cục** (không `getBoundingClientRect`, không `offsetTop`); chỉ ghi: `translate` của thẻ nổi, và khi đích đổi thì `--flg-kanban-shift` của đúng những thẻ đổi độ dịch, vị trí của khe, `data-drop` của cột. **React không render** trong lúc kéo: chỉ một lần lúc bắt đầu (cờ `data-dragging` của gốc, thẻ gốc ẩn) và một lần lúc kết thúc. Mọi chuyển động là `transform`/`translate`. Đo lại chỉ khi cuộn (đọc độ cuộn) hay khi dấu bố cục đổi.
- **Render:** mỗi thẻ render qua một component con được nhớ (`memo`) theo đúng props của nó và vài cờ của riêng nó (`current`, `data-moved`, menu của nó đang mở), nên mở menu, thu gọn một cột, bắt đầu và kết thúc lần kéo không render lại 500 thẻ. Ứng dụng render lại cả bảng thì mỗi `KanbanCard` viết lại bằng JSX mới mang props mới (các chỗ ReactNode là phần tử mới), nên `memo` không giúp. **Cách giữ ổn định** (Claude chốt sau builder check): ứng dụng giữ nguyên **phần tử** `KanbanCard` của thẻ không đổi (bộ nhớ đệm theo đối tượng dữ liệu, ví dụ `WeakMap<Deal, ReactElement>` trong một `useMemo`, hay một hàm `useCallback` tạo thẻ được nhớ theo deal); phần tử giống hệt thì `props` giống hệt, `memo` của thẻ bỏ qua. Ví dụ Pipeline làm đúng như vậy, docs ("Moving cards") có đoạn mã đó, và ngân sách "vẽ lại sau một lần dời" ở bảng trên đo đúng cách đó. Số của cách viết JSX mới mỗi lần (không đệm) cũng được đo và ghi vào mô tả PR của Plan C, không phải ngưỡng đạt/trượt.
- **Không `backdrop-filter` trên thẻ** (bản quyết định "Quy mô"): kính chỉ ở cột, nhiều nhất một lớp mờ mỗi cột; bổ sung danh sách `backdrop-filter` của spec giai đoạn 2 §4.2: mỗi cột (và dải thu gọn) của Kanban. Chế độ `solid` bỏ lớp mờ như mọi tấm kính.
- **Theo dõi mép cuộn:** một listener `scroll` thụ động và một `ResizeObserver` (thân cột và `<ol>`) mỗi cột, gộp theo khung hình, ghi thẳng thuộc tính lên thân cột, không render; không quan sát từng thẻ. Mỗi hộp cuộn (thân cột, hàng cột) có thêm một `MutationObserver` trên cây con của nó (phần tử vào ra, và các thuộc tính làm nên một điểm dừng Tab: `tabindex`, `disabled`, `href`…), để biết khi những gì Tab tới bên trong đổi mà bảng không commit lần nào (review PR #67: thân cột tự bỏ `tabindex` của nó thì hàng cột phải nhận lại điểm dừng). Lúc kéo (Plan B) không đụng các thuộc tính đó, nên không thêm lần nhìn nào.

### 3.13 Cấu trúc file bổ sung

```
src/internal/          icons.tsx (A: PanelCollapseIcon, PanelExpandIcon; B: BanIcon)
src/components/menu/   menu-context.ts, Menu.tsx (B: dấu nội bộ của mục radio)
src/components/kanban/ Kanban.tsx ('use client': Kanban, KanbanColumn, KanbanCard),
                       parts/Column.tsx, parts/Strip.tsx, parts/Card.tsx (A), parts/MoveMenu.tsx (B),
                       kanban-structure.ts (A), kanban-nav.ts (A), kanban-move.ts (B), kanban-drop.ts (B),
                       use-scroll-edges.ts (A), use-card-focus.ts (A, B bổ sung), use-move-menu.ts (B),
                       use-kanban-drag.ts (B), kanban-drag-dom.ts (B), labels.ts, index.ts
src/styles/components/ kanban.css (A, B)
src/docs/              PipelineExample.mdx, PipelineExample.stories.tsx, pipeline-example/ (C)
.storybook/            without-hover.ts (B: helper dùng chung, dời từ story InlineEdit)
scripts/               lib/contrast.ts, contrast-exceptions.ts (A, B), check-dist-css.ts (A, B)
```

---

## 4. Token và giao diện

### 4.1 Mockup đã duyệt

Các file nằm ở `docs/superpowers/specs/mockups/`; CSS đọc được của từng phương án nằm ở `.superpowers/mockups/pages/*.src.html` (lớp `mk-` của phương án đó; trang đã build có CSS của lib trên dòng đầu), ảnh chụp ở `.superpowers/mockups/shots/` (`kb1.png`, `km1.png`, `kc1.png`, `kd1.png`). Chủ dự án chọn ngày 2026-12-11 ([trang chọn](https://claude.ai/artifact/MYzRhBq62sEXD5JWE9vpNY)).

| File | Câu | Đã chọn | Không chọn (không làm) |
|---|---|---|---|
| `phase-9-board.html` | KB | KB1 cột kính (`mk-k1-*`; phần chung `mk-dot`, `[data-tone]`, `mk-acts`, `mk-scroll`, `mk-thumb`, `mk-cards`, `mk-skcard`, `mk-vert`). Ba khung: (a) cả bảng ≈1300 × 520px; (b) cột trống, cột đang tải, focus phím trên nút thu gọn, chuột trên dải thu gọn; (c) dải thu gọn phóng to 1,4× (nghỉ, focus phím) | KB2 một tấm kính, KB3 làn màu giai đoạn |
| | KM | KM1 cột hít ngang (`mk-snap`, `mk-ph-col`, `mk-ph-strip`). (a) nghỉ; (b) kéo tay cầm ở mép phải; (c) menu dời từ tay cầm | KM2 hàng chip giai đoạn, KM3 mục xếp dọc |
| `phase-9-cards.html` | KC | KC1 gọn (`mk-kc`, `mk-c1`, `mk-c1-sub`, `mk-c1-meta`, `mk-c1-h`, `mk-c1-lock`; phần chung `mk-t`, `mk-ell`, `mk-amt`, `mk-ico`, `mk-sep`, `mk-danger`, `mk-warn`). (a) bốn thẻ khi nghỉ; (b) trỏ; (c) focus phím; (d) `current`; (e) thẻ khoá, thẻ quá hạn; (f) HRM ba ứng viên; (g) cảm ứng | KC2 nhiều thông tin, KC3 hàng trong cột |
| `phase-9-drag.html` | KD | KD1 nhấc lên và chừa chỗ (`mk-d1`, `mk-target`, `mk-fly`, `mk-slot`, `mk-sslot`, `mk-hatch`, `mk-nopill`, `mk-flash`, `mk-menu1`, `mk-g[aria-expanded]`). (a) kéo giữa hai thẻ; (b) cột không nhận; (c) dải thu gọn làm đích; (d) bảng `sorted`; (e) sau `Ctrl+Shift+→`; (f) menu dời | KD2 vạch chèn, KD3 xem trước tại chỗ |

- **Mọi số liệu ở §4.3** lấy từ CSS `mk-` của đúng phương án đó, hay từ lớp của lib mà mockup dùng (`flg-surface`, `flg-button`, `flg-badge`, `flg-skeleton`, `flg-avatar`, `flg-rating`, `flg-menu-*`, `flg-kbd`). Mockup dùng chung token của lib, nên dark khác light chỉ ở giá trị token.
- **Phần thay thế thắng thua** (writer-brief): mỗi trang vẽ phần của câu khác bằng kiểu thay thế. Cột thật là của KB1 (trang KD vẽ cột thay thế `mk-c`, `mk-h`, `mk-hn` với số thẻ là Badge `neutral`; KM vẽ cột không có nút thu gọn), thẻ thật là của KC1 (trang KB và KD vẽ thẻ phẳng nền `--flg-control-bg`), dấu kéo thật là của KD1 (KM1 (b) vẽ vạch và chấm của KD2). Chỗ khác nhau có ảnh hưởng được ghi ở §4.3.
- **Phần khung của trang mockup** (nhãn `mk-tag`, con trỏ vẽ tay `mk-cursor`, `mk-hand`, khung điện thoại `mk-phone`, `mk-ph-bar`, `mk-ph-view`, các hàng đặt cột `mk-brow`, `mk-crop`, `mk-stack`, `mk-pair`, `mk-state`, `mk-st`, `mk-bd`, phóng to 1,4×) không thuộc component. Nội dung mẫu (Lumen CRM, các deal, công ty, số tiền, ứng viên, nút "Thêm deal", nút "Thao tác cột", "Xem thêm") là nội dung của người dùng, dựng lại trong story và trang Pipeline.

### 4.2 Màu mới

**Không có token mới** (Claude chốt): mọi màu mới là `color-mix()` trên token có sẵn, viết thẳng trong `kanban.css` (như dải nhóm của grid, dải chớp của InlineEdit); script tương phản dựng đúng các màu đó bằng `withOpacity` (§4.4). Token đã duyệt không đổi.

| Màu | Giá trị | Mockup | Dùng ở |
|---|---|---|---|
| Nền cột đích | `color-mix(in srgb, var(--flg-accent-solid) 9%, transparent)` | KD1 `.mk-d1 .mk-target::before` | Cột hay dải là đích khi kéo |
| Nền khe | `color-mix(in srgb, var(--flg-accent-solid) 7%, transparent)` | KD1 `.mk-slot`, `.mk-sslot` | Khe nét đứt, khe của dải |
| Sọc của cột không nhận | `repeating-linear-gradient(-45deg in srgb, color-mix(in srgb, var(--flg-text-muted) 20%, transparent) 0 1.5px, transparent 1.5px 8px)` | KD1 `.mk-hatch` | Cột không nhận khi kéo (nội suy `in srgb`, như màu viết kiểu cũ: với màu của `color-mix()` không gian mặc định là Oklab, và Firefox vẽ hai vạch của gradient lặp mảnh thế này thay cho sọc) |
| Dải "vừa dời" | `color-mix(in srgb, var(--flg-accent-solid) 16%, transparent)` phủ trên nền thẻ | KD1 `.mk-flash` (trên `--flg-control-bg` của thẻ thay thế; §1) | Thẻ vừa dời bằng phím hay menu, khoảng 1 giây |
| Viền ô cột trống | `var(--flg-dropzone-border)` (token có sẵn, cùng giá trị `color-mix(in srgb, var(--flg-text-muted) 45%, transparent)` của mockup) | KB1 `.mk-k1-empty` | Ô "No cards" |
| Thanh cuộn của thân cột | `color-mix(in srgb, var(--flg-text-muted) 45%, transparent)` (như Tabs) | KB1 `.mk-thumb` (vẽ thay thanh cuộn) | `scrollbar-color` của thân cột |

**Quy tắc hiệu năng** (bổ sung danh sách `backdrop-filter` của spec giai đoạn 2 §4.2): mỗi cột và mỗi dải thu gọn của Kanban là một tấm kính; thẻ, thẻ nổi, nhãn không nhận không có `backdrop-filter` (§3.12).

### 4.3 Kích thước và giao diện từng phần

Trong mục này "kính" là các khai báo của `.flg-surface` (nền tint, viền gradient 1px, `backdrop-filter`, bo `--flg-radius-lg`, `--flg-glass-shadow`); "màu tông" của cột là `--flg-text-muted` (`neutral`), `--flg-accent-solid` (`accent`), `--flg-success`, `--flg-warning`, `--flg-danger` theo `tone` (KB1 `.mk-cell [data-tone]`).

#### Bảng (KB1)

- **Gốc** `.flg-kanban`: `container: flg-kanban / inline-size`; đầy hàng bằng chuỗi từ khoá kéo giãn (§3.11); `height: 100%` (bảng cao bằng cha khi cha có chiều cao, không thì cao theo nội dung; bản quyết định §1); `display: flex; flex-direction: column; min-height: 0; min-width: 0`; chữ `--flg-text`, `--flg-font-sans`. `--flg-kanban-column-width` đặt trên gốc từ `columnWidth` (mặc định `300px`, KB1 `.mk-k1-col`).
- **Vùng cuộn ngang** `.flg-kanban-scroller`: `display: flex; flex: 1; align-items: stretch; gap: 12px` (KB1 `.mk-k1-board`); `overflow-x: auto; overflow-y: hidden; overscroll-behavior-x: contain`; `padding: 12px 24px 36px; margin: -12px -24px -36px` (chỗ cho vòng focus 2px + 2px và cho bóng của kính, mờ hết trước khi vùng cuộn cắt, mà không đổi chỗ của cột so với gốc; dưới 600px hai bên theo màn hẹp; owner, 2026-12-12: R8b, option B, thay `6px 6px 16px` của Claude chốt; thanh cuộn ngang nằm ở đáy chỗ đó); `scrollbar-width: thin` và màu thanh cuộn như thân cột. Bảng có chiều cao: cột cao bằng vùng cuộn; không có: cột cao theo thẻ, cột dài nhất quyết định.
- Mép cuộn ngang không mờ (KB1 (a) không vẽ; cột bị cắt ở mép là đủ dấu).

#### Cột (KB1 `.mk-k1-col`)

- **Cột** `section.flg-kanban-column.flg-surface`: kính; `display: flex; flex: none; flex-direction: column; width: var(--flg-kanban-column-width); min-height: 0`; `isolation: isolate` (nền cột đích ở `::before`, mục "Kéo thả" dưới).
- **Đầu cột** `header.flg-kanban-column-head` (`.mk-k1-head`): `padding: 10px 8px 6px 14px`.
  - Hàng đầu (`.mk-k1-row`): `display: flex; align-items: center; gap: 6px; min-height: 28px`.
  - Chấm tông (`.mk-dot`): 8 × 8px, tròn, `flex: none`, nền màu tông; `aria-hidden`.
  - Tên (`.mk-k1-title`; `h3` theo `headingLevel`): margin 0, `min-width: 0`, `--flg-text-md` đậm `--flg-weight-semibold`, `line-height: 1.3`, màu `--flg-text`, một dòng, dài thì "…".
  - Số thẻ (`.mk-k1-count`): `inline-flex`, căn giữa, `--flg-text-sm`, màu `--flg-text-muted`, chữ số đều, không co. Không có `limit`: "4". Có `limit`, chưa vượt (`count ≤ limit`): "2 / 3" cùng kiểu (Claude chốt; KB1 chỉ vẽ ca vượt). Vượt (`count > limit`; KB1 "Đàm phán"): `Badge` `warning` (`.mk-k1-over`) gồm `StatusIcon` cảnh báo 11px và "4 / 3", chữ số đều. Chữ hiện `aria-hidden`; chữ ẩn ở §3.8. Đang tải: `Skeleton` `rect` 18 × 12px thay chữ số (KB1 (b) "Đang tải").
  - Nút (`.mk-acts`): `display: flex; flex: none; gap: 2px; margin-left: auto`; `actions` của ứng dụng trước, nút thu gọn của lib cuối (điểm Bảng 2). Nút thu gọn: `IconButton` `ghost` `sm` với `PanelCollapseIcon`, tên `labels.collapseColumn(tên)`. Các nút `ghost` trong hàng này (của lib và của ứng dụng, qua `:where(.flg-kanban-column-actions) .flg-button`) có màu `--flg-text-muted`, `--flg-text` khi trỏ và khi `:focus-visible` (KB1 `.mk-acts .flg-button`, `.mk-focus`).
  - Dòng tổng (`.mk-k1-sum`; `summary`): `display: flex; align-items: center; min-height: 16px; padding-left: 14px` (thẳng chữ tên, sau chấm 8px và khe 6px), `--flg-text-xs`, màu `--flg-text-muted`, chữ số đều. Không có `summary`: không có dòng (KB1 cột HRM).
- **Thân** `.flg-kanban-column-body` (`.mk-k1-body`, `.mk-scroll`): `flex: 1; min-height: 0; overflow-y: auto; overflow-x: hidden; overscroll-behavior-y: contain; padding: 4px 10px 8px; scroll-padding-block: 28px` (thẻ được focus không nằm dưới mép mờ; điểm mở Bảng 3); `scrollbar-width: thin`, `scrollbar-color` §4.2. Bảng không có chiều cao: thân cao theo thẻ, không cuộn.
  - **Mép mờ** (KB1 (a) "Tiềm năng đã cuộn xuống cuối"): mặt nạ 28px. `[data-overflow]:not([data-at-end])`: mờ ở đáy; `[data-overflow]:not([data-at-start])`: mờ ở đỉnh; cả hai: `mask-image: linear-gradient(to bottom, transparent 0, #000 28px, #000 calc(100% - 28px), transparent 100%)` (kèm `-webkit-mask-image`). Theo dõi như Tabs (§3.12).
  - **Danh sách** `ol.flg-kanban-cards` (`.mk-cards`, `role="list"`): `display: flex; flex-direction: column; gap: 8px; margin: 0; padding: 0; list-style: none; position: relative`.
- **Chân** `.flg-kanban-column-footer` (`.mk-k1-foot`; `footer`): `padding: 2px 8px 8px`. Nút của ứng dụng trong đó (`:where(.flg-kanban-column-footer) .flg-button`): `width: 100%; justify-content: flex-start`, màu `--flg-text-muted`, `--flg-text` khi trỏ và khi `:focus-visible`. Không có `footer`: không có phần tử; thân có đệm đáy 8px như trên.
- **Cột trống** (KB1 (b) "Cột trống (HRM)"; `.mk-k1-empty`): ô `div.flg-kanban-empty` ngay trước `<ol>`; `<ol>` không có thẻ (chỉ có khe ẩn) mang `aria-hidden="true"`, để trình đọc màn hình không đọc một danh sách cho cột trống (Claude chốt). Ô: `display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 6px; box-sizing: border-box; min-height: 88px; padding: 12px; border: 1.5px dashed var(--flg-dropzone-border); border-radius: var(--flg-radius-md)`; `--flg-text-sm`, màu `--flg-text-muted`, căn giữa chữ (`empty` dài thì xuống dòng và ô cao lên; ngoài mockup). `InboxIcon` 18px trên chữ.
- **Cột đang tải** (KB1 (b) "Đang tải"): số thẻ là vạch Skeleton (trên); thân có ba thẻ Skeleton (`aria-hidden`) trong khung của thẻ KC1 (nền, viền, bo, bóng, đệm `9px 12px 10px`; không trỏ, không focus): vạch `text` cao 9px rộng 72% (chỗ của tiêu đề, giữa dòng 18px), vạch 48% cách 6px (dòng phụ), rồi hàng meta cách 12px: vạch 40% và `Skeleton` `circle` 24px ở cuối hàng (KB1 `.mk-skcard`, `.mk-sk2`, `.mk-sk3`; điểm Bảng 1, bốn hàng của thẻ thay thế đổi thành ba hàng của KC1). `actions`, `summary`, `footer` giữ nguyên.

#### Dải thu gọn (KB1 (a) "Chốt thua", (b), (c); `.mk-k1-strip`)

- `section.flg-kanban-column.flg-kanban-strip.flg-surface[data-collapsed]`: kính; `display: flex; flex: none; flex-direction: column; width: 44px`. Cao như cột khi bảng có chiều cao; không có thì như cột cao nhất (`align-items: stretch`).
- Heading (`.mk-k1-sh`, `h3` theo `headingLevel`): `display: flex; flex: 1; margin: 0`.
- Nút (`.mk-k1-sbtn`): `display: flex; flex: 1; flex-direction: column; align-items: center; gap: 10px; margin: 0; padding: 12px 0; border: 0; border-radius: calc(var(--flg-radius-lg) - 1px); background: none`; chữ `--flg-text`, `--flg-text-md` đậm `--flg-weight-semibold` `line-height: 1.3`; `cursor: pointer`. Bên trong, theo thứ tự: `PanelExpandIcon` 16px màu `--flg-text-muted`; chấm tông 8px; số thẻ (`.mk-k1-scount`: `--flg-text-sm`, `--flg-weight-regular`, màu `--flg-text-muted`, chữ số đều; vượt giới hạn: cùng kiểu, không có Badge, Claude chốt; đang tải: Skeleton 12 × 18px); tên dọc (`.mk-vert`: `writing-mode: vertical-rl; white-space: nowrap; min-height: 0; overflow: hidden; text-overflow: ellipsis`). Mọi phần bên trong `aria-hidden` (tên của nút là `aria-label`, §3.8).
- **Trỏ** (KB1 (b) "Trỏ chuột", `@media (hover: hover)`; `.mk-k1-strip.mk-hover`): dải `box-shadow: var(--flg-list-card-shadow-hover); translate: 0 -1px`; nút nền `--flg-list-card-hover-bg`; icon màu `--flg-text`; `transition` của `box-shadow`, `translate`, `background-color` trong `--flg-duration-fast` `--flg-ease`.
- **Focus** (KB1 (c) "Focus phím"): vòng ở cả dải khi nút khớp `:focus-visible` (`.flg-kanban-strip:has(.flg-kanban-strip-button:focus-visible)`): `outline: 2px solid var(--flg-focus-outline-color); outline-offset: 2px; box-shadow: var(--flg-focus-ring)`; nút tự bỏ `outline`.
- Màn hẹp: dải giữ 44px, `scroll-snap-align: center` (KM1 `.mk-ph-strip`).

#### Màn hẹp (KM1)

- `@container flg-kanban (width < 600px)` (§3.11): vùng cuộn ngang `gap: 8px` (KM1 `.mk-snap`), `scroll-snap-type: x mandatory`, `padding-inline: 7.5cqi` (và `margin-inline` âm cùng cỡ, như ở bảng rộng), `scroll-padding-inline: 7.5cqi`; cột `width: 85cqi` (KM1 `.mk-ph-col` 306px ở 360px) và `scroll-snap-align: center`. Đầu cột, thân, thẻ, chân như KB1 (KM1 vẽ đúng các số đó; nút thu gọn KM1 không vẽ vẫn có, §1).
- Trong lúc kéo: `.flg-kanban[data-dragging] .flg-kanban-scroller { scroll-snap-type: none }` (§3.4).
- KM1 (b) vẽ dấu thả bằng vạch và chấm của KD2; dấu thật là của KD1 (khe, thẻ nổi). KM1 (c) vẽ menu dời của KD1 với "Tiềm năng" tắt: đúng §3.6.

#### Thẻ (KC1 `.mk-kc.mk-c1`)

- **Thẻ** `li.flg-kanban-card`: `position: relative; isolation: isolate; box-sizing: border-box; min-width: 0`; `border: 1px solid transparent; border-radius: var(--flg-radius-md)`; nền `linear-gradient(var(--flg-glass-tint-solid), var(--flg-glass-tint-solid))` trên `padding-box` và `var(--flg-glass-border)` trên `border-box` (viền của kính, không có lớp mờ; KC1 `.mk-kc`); `box-shadow: var(--flg-list-card-shadow)`; `--flg-text-xs`; `padding: 9px 12px 10px` (`.mk-c1`); lớp `::before` (phủ kín, `z-index: -1`, bo theo thẻ, không nhận con trỏ) mang nền trỏ, nền `current` và dải "vừa dời"; `transition` của `box-shadow`, `translate` trong `--flg-duration-fast` `--flg-ease`, của nền `::before` trong `--flg-duration-normal` (để dải "vừa dời" mờ dần, §3.7). `-webkit-tap-highlight-color: transparent`.
- **Tiêu đề** (`.mk-t`): `display: block; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap`; `--flg-text-sm` đậm `--flg-weight-semibold`, `line-height: 18px`, màu `--flg-text`; `padding-right: 16px` (chỗ của tay cầm hiện khi trỏ, hay ổ khoá; `.mk-c1 > .mk-t`). Là liên kết hay nút: kéo giãn như ListItem (`::after` phủ cả thẻ, bo theo thẻ; spec giai đoạn 4 §4.3 List), không gạch chân, màu như trên, `outline: none` (vòng focus ở thẻ).
- **Dòng phụ** (`.mk-c1-sub`; có khi có `description` hay `badge`): `display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-top: 1px`; `--flg-text-xs`, `line-height: 18px`, màu `--flg-text-muted`. `description` một dòng, dài thì "…" (`.mk-ell`); `badge` không co (`flex: none`), ở cuối dòng (KC1 Badge `warning` "Ưu tiên cao").
- **Hàng meta** (`.mk-c1-meta`; có khi có `meta` hay `end`): `display: flex; align-items: center; gap: 6px; min-height: 24px; margin-top: 6px`; màu `--flg-text-muted`, `line-height: 16px`; `min-width: 0`. `end` (`.flg-kanban-card-end`) ở cuối hàng, `margin-left: auto`, không co (KC1 Avatar `sm` 24px `.mk-c1-meta > .flg-avatar`).
  - Kiểu cho nội dung thường gặp của ứng dụng (độ đặc hiệu 0 bằng `:where()`, ứng dụng ghi đè được; Claude chốt, để story và docs viết đúng KC1 mà không cần CSS riêng): `strong` trong hàng meta có kiểu số tiền (`.mk-amt`: màu `--flg-text`, `--flg-weight-medium`, chữ số đều, không xuống dòng); một `span` không có lớp, con trực tiếp của hàng meta mà có `svg` con trực tiếp, là `inline-flex` căn giữa, khoảng cách 4px, không xuống dòng, và `svg` đó 12 × 12px, không co (`.mk-ico`). Màu quá hạn (`.mk-danger`: `--flg-danger` đậm `--flg-weight-medium`) và cảnh báo (`.mk-warn`) là của ứng dụng (docs ghi `style={{ color: 'var(--flg-danger)', fontWeight: 500 }}`), dấu "·" là chữ thường (màu mờ của hàng).
- **Nội dung** (`children`): khối sau hàng meta, `margin-top: 8px`, không kiểu gì thêm (ngoài mockup; Claude chốt).
- **Lớp bấm**: trên thẻ bấm được, `::after` của tiêu đề phủ cả thẻ; dòng phụ, hàng meta và nội dung `position: relative; pointer-events: none`, trừ control bên trong (`:where(a, button, input, select, textarea, label, [tabindex], .flg-slider, dialog, [popover]) { pointer-events: auto }`, như phần cuối của ListItem), nên control của ứng dụng bấm được, còn chữ thì bấm qua tới liên kết.
- **Trỏ** (KC1 (b), `@media (hover: hover)`, chỉ thẻ bấm được hay dời được, và không khi gốc có `data-dragging`; `.mk-kc.is-hover`): `translate: 0 -1px; box-shadow: var(--flg-list-card-shadow-hover)`; `::before` nền `--flg-list-card-hover-bg`; tay cầm hiện. `cursor: pointer` khi bấm được; `cursor: grab` khi dời được mà không bấm được (Claude chốt; thẻ bấm được giữ con trỏ tay của liên kết, kéo vẫn được).
- **Focus** (KC1 (c); `.mk-kc.is-focus`): khi điểm focus của thẻ khớp `:focus-visible` (`li:focus-visible`, hay `li:has(> .flg-kanban-card-head :focus-visible)` cho liên kết, nút): thẻ `z-index: 1; outline: 2px solid var(--flg-focus-outline-color); outline-offset: 2px; box-shadow: var(--flg-focus-ring)`; tay cầm hiện. Focus ở một control của ứng dụng trong thẻ: vòng của chính control đó, tay cầm hiện (`:focus-within`).
- **`current`** (KC1 (d); `.mk-kc.is-current`): `outline: 1.5px solid var(--flg-accent-solid); outline-offset: -1px`; `::before` nền `--flg-selected-bg`; tiêu đề màu `--flg-selected-text`. Có cả focus: vòng focus thay `outline` (cùng thuộc tính), nền và màu tiêu đề giữ.
- **Khoá** (KC1 (e) thẻ "đã ký"; `.mk-c1-lock`): `LockIcon` 14 × 14px ở `position: absolute; top: 8px; right: 9px`, màu `--flg-text-muted`, kèm chữ ẩn `labels.locked`; không tay cầm; trỏ không nhấc khi thẻ không bấm được.
- **Tay cầm** (`.mk-c1-h`; chỉ trên bảng dời được, thẻ không khoá): `button.flg-kanban-handle`, `position: absolute; top: 5px; right: 5px; width: 20px; height: 24px; display: grid; place-items: center; box-sizing: border-box; margin: 0; padding: 0; border: 0; border-radius: var(--flg-radius-xs); background: none`; màu `--flg-text-muted`; `cursor: grab; touch-action: none; -webkit-touch-callout: none`; `GripIcon` 8 × 14px (cùng icon với tay cầm dòng của DataGrid); `opacity: 0`, nằm trên lớp bấm (`z-index: 1`). Hiện (`opacity: 1`) khi thẻ dưới con trỏ, khi thẻ `:focus-within`, khi menu của nó mở (`[aria-expanded='true']`: nền `--flg-control-track`, màu `--flg-text`; KD1 `.mk-g[aria-expanded=true]`).
- **Cảm ứng** (KC1 (g), `@media (hover: none)`; `.mk-c1.is-touch`): tay cầm luôn hiện, `top: 4px; right: 4px; width: 28px; height: 28px; border-radius: var(--flg-radius-md)`, nền `--flg-control-track`; vùng chạm vô hình `::before { content: ''; position: absolute; inset: -6px }` (40 × 40px; điểm Thẻ 4); tiêu đề `padding-right: 28px`.
- **HRM** (KC1 (f)): nội dung của ứng dụng: `Rating` `sm` `readOnly` trong `meta` (bản quyết định điểm Thẻ 1 ghi Rating ở `children`; KC1 (f) vẽ nó trong hàng meta, nên mockup thắng; `children` vẫn có cho phần thêm) (`margin-right: 2px` ở story), Badge `accent` có icon trong `meta`, chữ "3 ngày ở bước này" có `ClockIcon` (`.mk-ico`), Avatar trong `end`.

#### Kéo thả (KD1)

- **Thẻ nổi** (KD1 (a) `.mk-fly`, `.mk-d1 .mk-fly`): popover `.flg-kanban-drag` (`position: fixed; inset: auto; top: 0; left: 0; margin: 0; padding: 0; border: 0; background: none; overflow: visible; pointer-events: none`) đứng yên; bản sao trong đó dịch bằng `translate` mỗi khung hình. Bản sao của thẻ trong đó (`[data-floating]`): rộng đúng bằng thẻ gốc (ghi lúc bắt đầu), nền `--flg-glass-tint-solid`, `rotate: 2.5deg` (quanh tâm thẻ), `box-shadow: 0 2px 6px rgba(0, 0, 0, .08), var(--flg-glass-shadow)`; tay cầm trong bản sao hiện, màu `--flg-accent-text` (`.mk-fly .mk-g`); không có kiểu trỏ, focus.
- **Thẻ gốc** và thẻ chờ thẻ nổi bay tới: `opacity: 0` (`[data-dragging-source]`, `[data-landing]`), không `visibility: hidden`, để điểm focus của thẻ (lần nhấn đã đưa focus vào) không mất focus; chỗ của thẻ gốc khép lại bằng độ dịch của các thẻ sau nó (KD1 (a) "chỗ cũ đã khép").
- **Thẻ dịch**: chỉ khi gốc có `data-dragging`, qua chuỗi con trực tiếp `.flg-kanban[data-dragging] > .flg-kanban-scroller > .flg-kanban-column > .flg-kanban-column-body > .flg-kanban-cards > .flg-kanban-card` (một bảng vẽ trong thẻ không nhận độ dịch nó thừa kế của thẻ bao nó; F10): `transform: translateY(var(--flg-kanban-shift, 0px))`; `transition` của `box-shadow`, `translate` trong `--flg-duration-fast` và của `transform` trong `--flg-duration-normal`, `--flg-ease`. Lúc nghỉ, bảng chỉ đọc và thẻ nổi không có `transform`.
- **Chỗ cho thẻ** (§3.4): `ol.flg-kanban-cards[style*='--flg-kanban-room'] { padding-block-end: var(--flg-kanban-room) }`. Đọc trên đúng `<ol>` bộ máy ghi, không qua `[data-dragging]` (gốc mang nó chỉ sau lần đo) và không thừa kế (một bảng vẽ trong thẻ sẽ nhận chỗ của danh sách bao nó). Lúc nghỉ không quy tắc nào khớp.
- **Khe** (KD1 `.mk-slot`): `li.flg-kanban-slot`, ẩn khi không `data-active`; khi có: `position: absolute; left: 0; right: 0; box-sizing: border-box; border: 1.5px dashed var(--flg-accent-solid); border-radius: var(--flg-radius-md)`, nền khe (§4.2), cao bằng thẻ được kéo (KD1 vẽ 110px, cỡ của thẻ thay thế), `pointer-events: none`; `transition` của `top` trong `--flg-duration-normal` (thời lượng 0 ms khi giảm chuyển động).
- **Cột đích** (KD1 (a) cột "Chốt thắng", (d) bảng `sorted`; `.mk-target`): `section[data-drop='target']`: `outline: 2px solid var(--flg-accent-solid); outline-offset: -1px`; `::before` (phủ kín, `z-index: -1`, bo theo cột, không nhận con trỏ) nền cột đích (§4.2). Bảng `sorted`: chỉ vậy, không có khe (KD1 (d)).
- **Dải thu gọn là đích** (KD1 (c)): như cột đích; thêm khe của dải `span.flg-kanban-strip-slot` (KD1 `.mk-sslot`: `flex: none; width: 30px; height: 44px; box-sizing: border-box; border: 1.5px dashed var(--flg-accent-solid); border-radius: 6px`, nền khe), hiện sau số thẻ, trước tên dọc, khi dải là đích (React render sẵn, ẩn; CSS hiện theo `data-drop`).
- **Cột không nhận** (KD1 (b); `.mk-hatch`, `.mk-nopill`): `section[data-drop='refused']`: thẻ của cột mờ `opacity: .45`; lớp sọc `.flg-kanban-refusal` (React render sẵn trong mỗi cột, ẩn; điểm Kéo 7): `position: absolute; inset: var(--flg-kanban-head-height, 55px) 5px 5px; z-index: 2; display: flex; justify-content: center; align-items: flex-start; padding-top: 24px; border-radius: var(--flg-radius-md)`, nền sọc (§4.2), `pointer-events: none`; đỉnh của lớp là đáy của đầu cột (bộ máy ghi `--flg-kanban-head-height` lúc đo; KD1 vẽ 55px cho đầu cột thay thế). Trong lớp, nhãn: `display: inline-flex; align-items: flex-start; gap: 6px; box-sizing: border-box; padding: 5px 12px 5px 9px; border-radius: var(--flg-radius-full)`; nền `--flg-glass-tint-solid`; `box-shadow: inset 0 0 0 1px var(--flg-control-border), var(--flg-list-card-shadow)`; `--flg-text-xs` đậm `--flg-weight-semibold`, `line-height: 16px`, màu `--flg-text`; `BanIcon` 14px màu `--flg-danger`, `margin-top: 1px` (giữa dòng 16px đầu tiên: lý do dài xuống dòng thì icon đứng cạnh dòng đầu, căn giữa thì nó trôi xuống giữa các dòng); chữ là lý do của `canMove` hay `labels.cannotDrop`, tối đa hết bề rộng của lớp trừ 16px, xuống dòng khi dài (ngoài mockup). Nhãn là chữ hiện cho người nhìn; với trình đọc màn hình, lần kéo bằng chuột không đọc gì (§3.8). Dải thu gọn không nhận: sọc trên `::after` của dải, `inset: 12px 5px 5px` (từ 12px dưới đỉnh, cách hai bên và đáy 5px như lớp của cột), không có nhãn (dải hẹp 44px; Claude chốt), con trỏ `not-allowed`.
- **Con trỏ trang** (bản quyết định §4.1): `html[data-flg-kanban-cursor='grabbing'], html[data-flg-kanban-cursor='grabbing'] * { cursor: grabbing !important }`, tương tự `not-allowed`; `user-select: none` và `scroll-behavior: auto !important` (§3.4 "Cuộn ngay") cùng chỗ. Trong `kanban.css` (không dùng dấu của grid, để `core.css` không phụ thuộc `data-grid.css`).
- **Dải "vừa dời"** (KD1 (e); `.mk-flash`): `li[data-moved]::before` nền dải (§4.2) phủ trên nền thẻ; khi thuộc tính mất, nền mờ dần trong `--flg-duration-normal` (transition của `::before`). Thẻ có focus nên vòng focus hiện cùng lúc (KD1 (e)).
- **Menu dời** (KD1 (f); `.mk-menu1`): `MenuPanel` của lib (kính, mục 30px, nhãn nhóm, vạch ngăn, mục tắt mờ `.5` như mọi menu); `min-width: 250px`. Mục cột hiện tại có `CheckIcon` ở cột icon 16px (§5). Gợi ý phím là `MenuShortcut` (Kbd `sm`); chữ "Not allowed" của cột không nhận đứng ở chỗ của gợi ý, `--flg-text-xs` màu mờ của chữ gợi ý. Tay cầm của thẻ đang mở menu hiện với nền `--flg-control-track`.

### 4.4 Tương phản (bổ sung cho §4.9 của spec 0+1)

`scripts/check-contrast.ts` đo thêm các cặp sau, trên kính thường và trên panel phủ lớp tối (spec giai đoạn 2 §4.4), lấy số thấp nhất trên mọi nền tham chiếu và mọi điểm màu của viền kính. Các số dưới đây Claude đã đo khi viết spec bằng chính các hàm của `scripts/lib/contrast.ts` (`parseColor`, `composite`, `contrastRatio`, `paintStops`, `colorsIn`, `tokensFor`, `resolveToken`) trên token của `src/styles/theme/values.ts`, làm tròn xuống (script ở thư mục nháp của phiên viết spec). Nền được dựng như CSS vẽ: **nền thẻ** là `--flg-glass-tint-solid` trên bề mặt; nền trỏ, nền `current`, dải "vừa dời" phủ trên nền thẻ; **nền cột đích** là `--flg-accent-solid` 9% trên bề mặt; **nền khe** là 7% trên nền cột đích; Badge đủ năm kiểu như `badgesOnRows`.

**Cặp mới** ("+" là `prefers-contrast: more`):

| Check | Plan | Cặp | Ngưỡng | Light | Dark | Light + | Dark + |
|---|---|---|---|---|---|---|---|
| `kanban-card-text-muted` | A | `--flg-text-muted` (dòng phụ, hàng meta, tay cầm khi hiện) trên nền thẻ | 4.5 | 7.48 | 7.02 | 7.65 | 10.43 |
| `kanban-card-status-text` | A | `--flg-danger`, `--flg-warning`, `--flg-success` (quá hạn, cảnh báo trong meta) trên nền thẻ | 4.5 | 7.91 | 12.97 | 8.09 | 13.40 |
| `kanban-card-badge` | A | Chữ của Badge (năm kiểu) trên nền thẻ | 4.5 | 4.84 | 7.05 | 4.94 | 7.31 |
| `kanban-card-hover-text-muted` | A | Chữ mờ trên nền trỏ của thẻ | 4.5 | 7.85 | 5.67 | 7.65 | 10.43 |
| `kanban-card-hover-badge` | A | Chữ của Badge trên nền trỏ của thẻ | 4.5 | 5.06 | 5.31 | 4.94 | 7.31 |
| `kanban-card-current-title` | A | Tiêu đề `--flg-selected-text` trên nền `current` ("+": `--flg-text` trên nền thẻ) | 4.5 | 4.84 | 7.05 | 14.94 | 14.23 |
| `kanban-card-current-text-muted` | A | Chữ mờ trên nền `current` | 4.5 | 6.22 | 5.88 | 7.65 | 10.43 |
| `kanban-card-current-badge` | A | Chữ của Badge trên nền `current` | 4.5 | **4.09** | 5.55 | 4.94 | 7.31 |
| `kanban-card-current-outline` | A | Viền 1.5px `--flg-accent-solid` của thẻ `current` so với nền `current` (so với bề mặt: dòng 14) | 3 | 3.73 | 3.29 | 6.07 | 7.42 |
| `kanban-card-rating` | A | Rating `sm` trên nền thẻ: viền sao trống so với nền thẻ và phần kính trong sao, sao đã tô so với nền thẻ | 3 | 3.57 | 3.90 | 6.07 | 7.42 |
| `kanban-touch-handle` | B | Icon `--flg-text-muted` của tay cầm cảm ứng trên `--flg-control-track` trên nền thẻ | 3 | 5.93 | 5.67 | 6.07 | 7.81 |
| `kanban-card-moved-text-muted` | B | Chữ mờ trên dải "vừa dời" | 4.5 | 6.09 | 6.13 | 7.65 | 10.43 |
| `kanban-card-moved-badge` | B | Chữ của Badge trên dải "vừa dời" | 4.5 | **4.01** | 5.84 | 4.94 | 7.31 |
| `kanban-target-text-muted` | B | Chữ mờ trên nền cột đích (số thẻ, `summary`, nút của `actions` và `footer` khi nghỉ) | 4.5 | 4.63 | **3.86** | 7.65 | 10.43 |
| `kanban-target-badge` | B | Chữ của Badge trên nền cột đích (năm kiểu; Badge cảnh báo vượt giới hạn của lib: 4.16 / 4.28) | 4.5 | **3.13** | **3.52** | 4.94 | 7.31 |
| `kanban-target-outline` | B | Viền 2px `--flg-accent-solid` của cột hay dải đích so với nền cột đích và so với bề mặt | 3 | **2.77** | **2.15** | 6.07 | 7.42 |
| `kanban-slot-edge` | B | Viền nét đứt 1.5px `--flg-accent-solid` của khe so với nền khe và so với nền cột đích | 3 | **2.59** | **2.06** | 5.49 | 6.60 |
| `kanban-refusal-label` | B | Chữ `--flg-text` của nhãn không nhận trên `--flg-glass-tint-solid` | 4.5 | 14.61 | 13.77 | 14.94 | 14.23 |
| `kanban-refusal-icon` | B | `BanIcon` `--flg-danger` trên nhãn không nhận | 3 | 7.98 | 13.05 | 8.16 | 13.48 |

Số in đậm là dưới ngưỡng ở theme mặc định, thành ba dòng mới của §4.9 (dưới). Ở cột "+", nền trỏ, nền `current`, dải "vừa dời" và nền cột đích đã bị bỏ (dưới), nên cặp được đo trên nền thẻ hay trên bề mặt; nền khe giữ (viền khe 5.49 / 6.60).

**Cặp đã đo, đạt** (không thêm check): `--flg-accent-text` trên nền thẻ (liên kết trong nội dung, 5.81 / 8.99); chữ của Avatar trên nền thẻ (11.59 / 10.24); chữ `--flg-text` trên nền cột đích (9.05 / 6.29) và trên dải "vừa dời" (11.89 / 11.40); chữ mờ và Badge trên thẻ nằm trên nền cột đích (thẻ có nền riêng: 7.44 / 7.00 và 4.82 / 7.02); Badge cảnh báo vượt giới hạn trên bề mặt (là cặp Badge `warning` có sẵn, 4.54 / 4.55); chấm tông `success`, `warning`, `danger`, `neutral` so với bề mặt (≥ 5.08 / 4.10).

**Cặp đã có trong §4.9, được mở rộng** (cùng cặp màu, nên cùng số đo; không thêm check, chỉ sửa nhãn trong `contrast-exceptions.ts`):

| Dòng §4.9 | Vị trí mới | Light / Dark | "+" |
|---|---|---|---|
| 2 (vòng focus) | Thẻ của Kanban, nút thu gọn, dải thu gọn | như dòng 2 | như dòng 2 |
| 6 (`--flg-text-muted` trên bề mặt) | Số thẻ, `summary`, chữ và icon của ô cột trống, số trên dải thu gọn, icon của dải, nút `ghost` của đầu và chân cột khi nghỉ | 5.08 / 4.10 | 7.65 / 10.43 |
| 12 (`--flg-text-muted` trên `--flg-control-track`) | Số thẻ trên dải thu gọn dưới con trỏ (chỉ dark: nền trỏ ở light là `--flg-control-bg`, đo 7.44) | 4.10 / 3.36 | như dòng 12 |
| 14 (viền 1.5px của hàng `current` của List `cards`, vạch thả của DataGrid, viền đích của khu nhóm so với bề mặt) | Viền của thẻ `current` so với bề mặt quanh thẻ (đường viền lấn ra 0.5px); viền 2px của cột hay dải đích so với bề mặt | 3.04 / 2.29 | 6.07 / 7.42 |
| 19 (viền nét đứt của vùng thả của FileUpload) | Viền của ô cột trống (`--flg-dropzone-border`) | 1.89 / 1.99 | như dòng 19 |
| 37 (chữ của Kbd, cả trong menu và trên mục đang sáng) | Gợi ý phím của menu dời | như dòng 37 | như dòng 37 |

**Dòng mới của §4.9** (cần chủ dự án duyệt; tiếp số sau dòng 46):

| Dòng | Mô tả (nhãn trong `contrast-exceptions.ts`) | Check | Light | Dark | Tiêu chí |
|---|---|---|---|---|---|
| **47** | Chữ của Badge trên thẻ `current` của Kanban (`--flg-selected-bg` trên nền thẻ) | `kanban-card-current-badge` | 4.09 | đạt (5.55) | 1.4.3 |
| **48** | Chữ trên các nền màu nhấn khi dời thẻ của Kanban: chữ của Badge trên dải "vừa dời" (`--flg-accent-solid` 16% trên nền thẻ, khoảng 1 giây); trên nền của cột đích trong lúc kéo (`--flg-accent-solid` 9% trên bề mặt): chữ mờ, chữ của Badge | `kanban-card-moved-badge`, `kanban-target-text-muted`, `kanban-target-badge` | 4.01, đạt (4.63), 3.13 | đạt (5.84), 3.86, 3.52 | 1.4.3 |
| **49** | Dấu chỗ thả của Kanban trong lúc kéo: viền 2px `--flg-accent-solid` của cột hay dải đích so với nền 9% của nó (và so với bề mặt: dòng 14); viền nét đứt 1.5px của khe so với nền khe (7%) và nền cột đích | `kanban-target-outline`, `kanban-slot-edge` | 2.77, 2.59 | 2.15, 2.06 | 1.4.11 |

- Ba dòng giữ đúng mockup ở theme mặc định, như mọi dòng của §4.9. Dòng 48 và 49 chỉ có khi đang kéo hay trong giây sau khi dời; theo tiền lệ dòng 45 (dải "đã lưu" của InlineEdit, khoảng 1 giây) chúng vẫn được đo và ghi, không được miễn như "tạm thời": chỉ nội dung **cố ý làm mờ** khi kéo được miễn (dưới).
- Theo tiền lệ dòng 32–34 và 44, Badge là nội dung của ứng dụng mà khối của lib đặt trên nền của nó, nên được đo đủ năm kiểu.

**`prefers-contrast: more`:** mọi cặp mới và mọi vị trí mở rộng đạt với token của chế độ này (cột "+"), nhờ bốn quy tắc trong `preferences.css`: nền trỏ của thẻ và của dải thu gọn bị bỏ (như List `cards`; thẻ vẫn nhấc lên và đậm bóng); thẻ `current` bỏ nền, tiêu đề về `--flg-text`, giữ viền (giữ nền thì nền là `--flg-highlight-bg` đặc của chế độ này và Badge còn 1.0 / 1.3); dải "vừa dời" bị bỏ (giữ thì Badge còn 3.98 light); nền cột đích bị bỏ, chỉ còn viền (6.07 / 7.42; giữ thì Badge còn 4.38 light). Viền của ô cột trống thành đặc nhờ token `--flg-dropzone-border` của chế độ này.

**Không đo** (theo tiền lệ của spec giai đoạn 6 §4.4: "chip đang kéo, mờ 35% của cột hay dòng gốc khi kéo (tạm thời, trong lúc kéo)"; điểm Kéo 8, điểm mở Kéo 7): thẻ của cột không nhận, mờ 45% trong lúc kéo (cố ý làm mờ để nói "không thả ở đây"; nhãn không nhận nói bằng chữ, và được đo); thẻ nổi đang kéo và tay cầm màu nhấn của nó (bản sao tạm thời của thẻ, chữ của nó đã đo ở thẻ gốc); sọc chéo (trang trí, 20% chữ mờ); chấm tông của cột (`aria-hidden`, trang trí; tên cột nói giai đoạn; chấm `accent` là `--flg-accent-solid` 3.04 / 2.29, §1); vạch Skeleton; mục tắt của menu dời và chữ "Not allowed" của nó (control không hoạt động, WCAG 1.4.3 miễn; như mục tắt của mọi menu); con trỏ trang.

### 4.5 Forced colors

Mọi phần mới có quy tắc riêng trong `preferences.css`, trừ chỗ dùng lại nguyên lớp có sẵn. Icon dùng `currentColor`, màu đặt trên phần tử bọc ngoài (spec giai đoạn 2 §4.5). Button, IconButton, Badge, Avatar, Rating, Skeleton, Menu, Kbd trong bảng theo quy tắc có sẵn của chúng.

- **Cột, dải thu gọn:** theo `.flg-surface` (`Canvas`, viền 1px `CanvasText`, không bóng). Chấm tông: `forced-color-adjust: none; background: CanvasText` (tông nằm ở tên). Mép mờ của thân cột bị bỏ (`mask-image: none`), thanh cuộn theo hệ thống (`scrollbar-color: auto`). Ô cột trống: viền nét đứt `CanvasText` (viền là dấu duy nhất của ô; Claude chốt), chữ và icon `CanvasText`. Dải dưới con trỏ: nền trỏ bị bỏ. Vòng focus của dải: `outline` `Highlight` (quy tắc chung).
- **Thẻ:** như `.flg-surface` (`Canvas`, viền 1px `CanvasText`, không bóng); nền trỏ bị bỏ; `current`: `outline: 2px solid Highlight; outline-offset: -2px` (như hàng `current` của List); focus: `outline: 2px solid CanvasText; outline-offset: 2px`; chữ mờ và màu trạng thái trong meta theo màu hệ thống (`CanvasText`), quá hạn vẫn có chữ. Ổ khoá `CanvasText`. Tay cầm: icon `ButtonText` (như tay cầm dòng của DataGrid); cảm ứng: viền 1px `ButtonText`, nền `ButtonFace`; mở menu: `Highlight` nền, `HighlightText` icon.
- **Kéo:** thẻ nổi `Canvas` với viền 2px `Highlight`, không bóng, không nghiêng (bóng là dấu duy nhất của "nhấc lên" mà chế độ này bỏ, nên viền thay; Claude chốt). Cột và dải đích: `outline: 2px solid Highlight; outline-offset: -2px`, nền đích bị bỏ. Khe: viền nét đứt 2px `Highlight`, không nền. Cột không nhận: sọc bị bỏ (nền ảnh bị ép), thẻ vẫn mờ 45%; nhãn `Canvas` với viền 1px `CanvasText`, chữ `CanvasText`, `BanIcon` `CanvasText`. Dải "vừa dời" bị bỏ.
- **Menu dời:** theo Menu; dấu ✓ `CanvasText` (`HighlightText` trên mục đang sáng).

### 4.6 Icon

Icon dùng chung ở `src/internal/icons.tsx`; đường vẽ lấy từ mockup (`viewBox="0 0 24 24"`, nét 2, đầu và góc tròn, `strokeIcon`):

- Plan A: **`PanelCollapseIcon`** (`rect x=3 y=3 width=18 height=18 rx=2`, `M9 3v18`, `m16 15-3-3 3-3`; KB1 nút thu gọn) và **`PanelExpandIcon`** (cùng khung và vạch, `m14 9 3 3-3 3`; KB1 dải thu gọn). `InboxIcon` (ô cột trống), `LockIcon` (thẻ khoá), `StatusIcon` cảnh báo (vượt giới hạn) có sẵn.
- Plan B: **`BanIcon`** (`circle cx=12 cy=12 r=10`, `m4.9 4.9 14.2 14.2`; KD1 `.mk-nopill`). `GripIcon` (tay cầm), `ArrowIcon`, `ChevronIcon` (menu), `CheckIcon` (dấu ✓) có sẵn.
- Plan C: không có icon mới. Icon trong nội dung thẻ (đồng hồ, lịch, người) là của ứng dụng; story và trang Pipeline lấy từ `.storybook/icons`.

---

## 5. Primitives nội bộ mới

| File | Export | Nhiệm vụ |
|---|---|---|
| `kanban/kanban-structure.ts` (A) | `readBoard(children, warn)`, `layoutSignature(board)`, `nameOf(props)` | Đọc cột và thẻ (§3.2): thứ tự, chỉ số, tên đọc, cờ thu gọn và đang tải, khoá trùng; dấu bố cục |
| `kanban/kanban-nav.ts` (A) | `cardAbove`, `cardBelow`, `edgeCard`, `sideTarget(board, from, direction, centreOf)` | Mũi tên của §3.5: cột bên bỏ qua cột trống và đang tải, dừng ở dải thu gọn, thẻ có điểm giữa dọc gần nhất (`centreOf` đọc hộp lúc nhấn, để hàm thuần test được) |
| `kanban/kanban-move.ts` (B) | `moveWithin(board, card, delta \| 'top' \| 'bottom')`, `moveSideways(board, card, direction, ask)`, `moveToColumn(board, card, column)`, `menuState(board, card, ask)` | Lần dời của §3.3: `KanbanCardMove` hay `{ refused, column, reason }` hay `null` (mép, không có gì); kẹp chỉ số; cột thu gọn, đang tải, bảng `sorted` về 0; `ask` là `canMove` đã chuẩn hoá (`true` hay chuỗi lý do). `menuState` cho từng mục: chọn, tắt, gợi ý phím |
| `kanban/kanban-drop.ts` (B) | `measureBoard(root, board, from, grab)`, `columnAt(layout, scroll, x, y, current)`, `slotAt(column, y, current, dragged)`, `slotTop(column, index, dragged)`, `shiftsFor(layout, target)`, `targetAt(board, layout, scroll, x, y, previous, refused)`, `targetMove(board, from, target)` | Đích của con trỏ (§3.4): đo một lần, cột theo `x` có trễ, chỗ khe trên bố cục đã khép có dải trễ 8px, độ dịch từng thẻ, lần dời khi thả |
| `kanban/use-kanban-drag.ts` (B) | `useKanbanDrag(options)` | Phiên kéo của §3.4 trên `usePointerDrag` và `createAutoScroll`: trạng thái, ghi DOM mỗi khung hình, tự cuộn hai trục, con trỏ trang, thẻ nổi, chuyến bay khi thả, tháo dỡ ở mọi đường kết thúc |
| `kanban/kanban-drag-dom.ts` (B) | `measure(root, board, at, grab, answers, ask)`, `copyOf(item, width)`, `aim(session)`, `label(session, labels)`, `pageOf(root)`, `teardown(session, landing)`, `launch(flight, board)`, `onCourse(flight, board)`, `turn(flight)`, `endFlight(flight)` | Phía DOM của lần kéo (§3.4), tách khỏi `use-kanban-drag.ts`, không React: những gì một lần đo đọc, thẻ nổi, ghi DOM của một đích và mọi thứ được tháo ở mỗi đường kết thúc, các bộ tự cuộn, chuyến bay về chỗ |
| `kanban/use-card-focus.ts` (A, B bổ sung) | `useCardFocus(rootRef, board)` | Focus theo khoá thẻ (§3.7): A: focus bị mất, mở và đóng cột; B: yêu cầu theo sau một lần dời, khoá "vừa dời" và bộ hẹn 1000 ms |
| `kanban/use-move-menu.ts` (B) | `useMoveMenu(options)` | Menu dời của bảng (§3.6): trạng thái, câu trả lời của `canMove` lúc mở, phím menu, tay cầm, `contextmenu`; đưa thẻ của menu đang mở cho `useCardFocus` để menu và phím chung một thứ tự focus (§3.7) |
| `kanban/use-scroll-edges.ts` (A) | `useScrollEdges(bodyRef, listRef)` | `data-overflow`/`data-at-start`/`data-at-end` của thân cột (listener `scroll` thụ động, `ResizeObserver`, gộp theo khung hình; ngưỡng 1px như Tabs) |
| `kanban/labels.ts` (A, B bổ sung) | `defaultKanbanLabels`, `KanbanLabels` | §6.3 |
| `menu/menu-context.ts` (B) | `RadioMarkContext` (nội bộ, không export từ `index.ts`) | `'dot' \| 'check'`, mặc định `'dot'`. `MenuRadioItem` đọc nó: `'check'` vẽ `CheckIcon` trong `.flg-menu-item-icon` thay chấm `.flg-menu-radio-dot`. Menu dời của Kanban bọc `MenuRadioGroup` trong `RadioMarkContext.Provider value="check"`; mọi menu khác y như cũ (ảnh chuẩn cũ không đổi) |
| `.storybook/without-hover.ts` (B) | `withoutHover(className)` | Dời từ `InlineEdit.stories.tsx` (đổi `'flg-inline-edit'` thành tham số): bật các quy tắc `(hover: none)` của một lớp cho story cảm ứng; story InlineEdit gọi `withoutHover('flg-inline-edit')`, hành vi y như cũ |
| `icons.tsx` (A, B) | `PanelCollapseIcon`, `PanelExpandIcon` (A), `BanIcon` (B) | §4.6 |

**Thay đổi ở component và primitive có sẵn:** chỉ `MenuRadioItem` (đọc `RadioMarkContext`; có test: mặc định vẫn là chấm, `'check'` vẽ `CheckIcon`, `aria-checked` không đổi) và `icons.tsx`. **Không đổi:** mọi component liệt kê ở §2.

**Primitives của giai đoạn 1–8 được dùng lại:** `collectChildren`, `markPart`, `resolveLazy` (đọc phần con); `usePointerDrag`, `createAutoScroll` (kéo); `useAnnounce` (câu đọc); `isMenuKey` (Shift+F10); `isApplePlatform`, `useApplePlatform` (`mod`); `CONTROL_SELECTOR`, `takesOwnPress` (`controls.ts`; lần nhấn trên control của ứng dụng); `useTriggerPress` (tay cầm mở menu); `MenuPanel` và các mục của Menu; `useControllableState` (thu gọn); `useIsoLayoutEffect` (focus theo sau một commit); `numberFormat`, `usableLocale` (`intl.ts`; số thẻ); `useId`, `mergeRefs`, `dataAttr`, `hasContent`, `withDefaults`, `devWarn`, `joinIds`; `IconButton`, `Badge`, `Skeleton`, `StatusIcon`, `GripIcon`, `LockIcon`, `InboxIcon`, `ArrowIcon`, `ChevronIcon`, `CheckIcon`.

**Cảnh báo dev mới** (lời không chứa giá trị, để `devWarn` gộp được các lần lặp; không bao giờ throw):

- Kanban: con không phải `KanbanColumn` (bị bỏ); hai cột cùng `value` (cột sau không là đích, thẻ của nó không dời được); hai thẻ cùng `value` (thẻ sau không dời được); `canMove` hay `order` mà không có `onCardMove` (không có tác dụng); `canMove` trả giá trị không phải boolean hay chuỗi (như `true`); `order`, `headingLevel` (ngoài 2–6), `columnWidth` (số không hữu hạn hay ≤ 0, chuỗi rỗng) lạ (dùng mặc định).
- KanbanColumn: render ngoài `Kanban` (không ra gì); con không phải `KanbanCard` (bị bỏ); `title` không phải chữ mà không có `textValue` (tên đọc là `String(value)`); `tone` lạ (`neutral`); `count`, `limit` không phải số nguyên ≥ 0 (bỏ qua: số thẻ là số thẻ đã vẽ, không giới hạn); `collapsed` hay `defaultCollapsed` mà không có `collapsible` (vẫn thu gọn được); `collapsed` không có `onCollapsedChange` (cột thu gọn cố định, như mọi prop controlled của lib).
- KanbanCard: render ngoài `Kanban`; `title` không phải chữ mà không có `textValue`; có cả `href` lẫn `onSelect` (`href` thắng); `renderLink` không có `href` (bỏ qua).

---

## 6. Component giai đoạn 9

### 6.1 Quy ước API chung (bổ sung cho §6.1 của các spec trước)

- **`ref`** của `Kanban` trỏ vào `div` gốc; `className`, `style` và prop HTML còn lại vào gốc. `KanbanColumn` và `KanbanCard` là phần đánh dấu, không có `ref` (như `TimelineItem`); `className`, `style` của chúng vào `<section>` của cột (cả dải thu gọn) và `<li>` của thẻ.
- **`labels`** từng phần trên `Kanban`, gộp với mặc định tiếng Anh (`withDefaults`); khoá chèn giá trị là hàm. Export các kiểu: `KanbanProps`, `KanbanColumnProps`, `KanbanCardProps`, `KanbanLabels`, `KanbanKey`, `KanbanCardMove`, `KanbanCanMove`, `KanbanOrder`, `KanbanTone`, `KanbanCardLinkProps`.
- **`tone`** dùng từ vựng của Badge (`neutral | accent | success | warning | danger`), mặc định `neutral`. **`locale`** mặc định `'en-US'` (chữ số của số thẻ và giới hạn).
- **`value`** của cột và thẻ là `KanbanKey` (`string | number`), so bằng `Object.is`, như khoá của DataGrid; bắt buộc.

### 6.2 Phân loại client và server

Như §3.1.

### 6.3 Đặc tả từng component

#### Kanban

```ts
type KanbanKey = string | number;
type KanbanOrder = 'manual' | 'sorted';
type KanbanTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
/** `true` nhận; `false` hay chuỗi rỗng không nhận (lý do chung); chuỗi khác rỗng không nhận, chuỗi là lý do. */
type KanbanCanMove = (card: KanbanKey, from: KanbanKey, to: KanbanKey) => boolean | string;

interface KanbanCardMove {
  card: KanbanKey;
  from: { column: KanbanKey; index: number };
  /**
   * `index`: chỗ chèn trong cột đến khi đã bỏ thẻ ra; `after` / `before`: khoá của thẻ ngay trên / ngay dưới
   * chỗ đó (`null` ở đầu / cuối). Bảng `sorted`, cột thu gọn, cột đang tải: `index` 0, hai khoá `null` (§3.3).
   */
  to: { column: KanbanKey; index: number; after: KanbanKey | null; before: KanbanKey | null };
}

/** Thứ lib đặt lên `<a>` của một thẻ có `href`; `renderLink` chuyển hết sang liên kết của router. */
type KanbanCardLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string;
  className: string;
  children: ReactNode;
};

interface KanbanProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  /** Các KanbanColumn. */
  children?: ReactNode;
  /** Có thì bảng dời được: gọi một lần cho mỗi lần dời; ứng dụng đổi dữ liệu (hay không, để từ chối). */
  onCardMove?: (move: KanbanCardMove) => void;
  /** Hỏi khi dời sang cột khác (§3.3). Không có: mọi cột nhận. */
  canMove?: KanbanCanMove;
  /** 'sorted': ứng dụng tự sắp thẻ trong cột; chỉ dời giữa các cột. Mặc định 'manual'. */
  order?: KanbanOrder;
  /** Bề rộng cột từ 600px trở lên (số là px). Mặc định 300. Dưới 600px: 85% bề rộng của bảng. */
  columnWidth?: number | string;
  /** Cấp heading của tên cột. Mặc định 3. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
  /** Liên kết mặc định của các thẻ có `href` mà không có `renderLink` riêng. */
  renderLink?: (props: KanbanCardLinkProps) => ReactElement;
  /** Mặc định 'en-US'. */
  locale?: string;
  labels?: Partial<KanbanLabels>;
}
```

- Gốc là `div` không vai trò; `aria-label`/`aria-labelledby` của ứng dụng đặt lên gốc thì gốc có `role="group"` (một tên trên `div` không vai trò không được đọc; Claude chốt).
- Bảng dời được: gốc mang `data-movable`; `data-order` theo `order`; `data-dragging` trong lúc kéo; `data-narrow` không có (màn hẹp chỉ là CSS).

**`KanbanLabels`** (mặc định tiếng Anh; `card`, `column` là tên đọc của thẻ, cột):

| Khoá | Kiểu | Mặc định |
|---|---|---|
| `cardCount` | `(count: number, text: string) => string` | `` `${text} ${count === 1 ? 'card' : 'cards'}` `` ("4 cards", "1 card") |
| `limit` | `(text: string) => string` | `` `limit ${text}` `` |
| `overLimit` | `(text: string) => string` | `` `over the limit of ${text}` `` |
| `loading` | `string` | `'Loading'` |
| `emptyColumn` | `string` | `'No cards'` |
| `collapseColumn` | `(column: string) => string` | `` `Collapse ${column}` `` |
| `collapsedColumn` | `(column: string, count: string) => string` | `` `${column}, ${count}` `` (`count` là chữ của `cardCount`, hay `loading`) |
| `locked` | `string` | `'Locked'` |
| `moveCard` | `(card: string) => string` | `` `Move ${card}` `` |
| `keyHelp` | `(modifier: string, sorted: boolean) => string` | `` `Press ${modifier}+Shift with an arrow key to move this card, or Shift+F10 for the move menu.` ``; `sorted`: `` `Press ${modifier}+Shift with the left or right arrow key to move this card to another column, or Shift+F10 for the move menu.` `` (`modifier` là "Control" hay "Command") |
| `moveTo` | `string` | `'Move to'` |
| `refused` | `string` | `'Not allowed'` |
| `moveUp`, `moveDown`, `moveToTop`, `moveToBottom` | `string` | `'Move up'`, `'Move down'`, `'Move to top'`, `'Move to bottom'` (chữ của menu dòng DataGrid) |
| `cannotDrop` | `string` | `"Doesn't accept this card"` |
| `cardMoved` | `(card: string, column: string, position: number, count: number) => string` | `` `${card} moved to ${column}, position ${position} of ${count}` `` |
| `cardMovedToColumn` | `(card: string, column: string) => string` | `` `${card} moved to ${column}` `` |
| `cardMovedCollapsed` | `(card: string, column: string) => string` | `` `${card} moved to the top of ${column}, which is collapsed` `` |
| `cannotMove` | `(card: string, column: string, reason: string) => string` | `` `${card} can't move to ${column}: ${reason}` `` (`reason` là chuỗi của `canMove`, hay `cannotDrop`) |
| `cardLocked` | `(card: string) => string` | `` `${card} is locked and can't be moved` `` |
| `orderSorted` | `string` | `'This board keeps its cards sorted, so a card can only move to another column.'` |

`count` và giới hạn qua `numberFormat(locale)` trước khi vào `cardCount`, `limit`, `overLimit`, `collapsedColumn`; `position`, `count` của `cardMoved` là số (ứng dụng tự định dạng nếu muốn), như `announceRowMoved` của DataGrid.

#### KanbanColumn

```ts
interface KanbanColumnProps {
  value: KanbanKey;
  /** Tên cột; nên là chữ (không thì cần `textValue`). */
  title: ReactNode;
  textValue?: string;
  /** Màu của chấm. Mặc định 'neutral'. */
  tone?: KanbanTone;
  /** Số thẻ của cột theo ứng dụng (cột phân trang). Mặc định: số KanbanCard đã đưa. */
  count?: number;
  /** Dòng dưới tên (tổng tiền…). */
  summary?: ReactNode;
  /** Giới hạn số thẻ: vượt thì cảnh báo, không chặn. */
  limit?: number;
  /** Nút của ứng dụng ở đầu cột, trước nút thu gọn. */
  actions?: ReactNode;
  /** Nút của ứng dụng dưới danh sách ("Add deal", "Show more"). */
  footer?: ReactNode;
  /** Chữ của cột trống. Mặc định `labels.emptyColumn`. */
  empty?: ReactNode;
  /** Đang tải: Skeleton thay thẻ và số thẻ. Mặc định false. */
  loading?: boolean;
  /** Có nút thu gọn. Mặc định false. */
  collapsible?: boolean;
  collapsed?: boolean;
  /** Mặc định false. */
  defaultCollapsed?: boolean;
  onCollapsedChange?: (collapsed: boolean) => void;
  /** Các KanbanCard. */
  children?: ReactNode;
  className?: string;
  style?: CSSProperties;
}
```

**Cấu trúc HTML** của một cột mở (ví dụ KB1 "Đàm phán"; `…` là id của `useId`):

```html
<section class="flg-kanban-column flg-surface" data-tone="accent" data-over-limit aria-labelledby="…-title">
  <header class="flg-kanban-column-head">
    <div class="flg-kanban-column-row">
      <span class="flg-kanban-dot" aria-hidden="true"></span>
      <h3 class="flg-kanban-column-title" id="…-title">Đàm phán</h3>
      <span class="flg-kanban-count">
        <span aria-hidden="true"><span class="flg-badge" data-variant="warning">⚠ 4 / 3</span></span>
        <span class="flg-visually-hidden">4 cards, over the limit of 3</span>
      </span>
      <div class="flg-kanban-column-actions">{actions}<button … aria-label="Collapse Đàm phán">…</button></div>
    </div>
    <div class="flg-kanban-column-summary">{summary}</div>
  </header>
  <div class="flg-kanban-column-body" data-overflow data-at-start>
    <ol class="flg-kanban-cards" role="list" aria-labelledby="…-title">
      <li class="flg-kanban-card" …>…</li>
      <li class="flg-kanban-slot" aria-hidden="true"></li>
    </ol>
  </div>
  <div class="flg-kanban-refusal" aria-hidden="true"><span class="flg-kanban-refusal-label">…</span></div>
  <div class="flg-kanban-column-footer">{footer}</div>
</section>
```

- `<ol>` có tên của cột (nên "Đàm phán, list, 4 items"); khe và lớp không nhận chỉ có trên bảng dời được. Đang tải: `<ol aria-busy="true">` chứa ba `li.flg-kanban-skeleton` `aria-hidden`; số thẻ là Skeleton với chữ ẩn "Loading". Trống: `div.flg-kanban-empty` (InboxIcon `aria-hidden` và chữ) trước `<ol aria-hidden="true">`.
- **Thu gọn** (`collapsible`): `useControllableState` của `collapsed`/`defaultCollapsed`/`onCollapsedChange`. Nút thu gọn gọi `onCollapsedChange(true)`; nút của dải gọi `onCollapsedChange(false)`; focus như §3.7. Cột thu gọn render:

```html
<section class="flg-kanban-column flg-kanban-strip flg-surface" data-collapsed data-tone="danger" aria-labelledby="…-strip">
  <h3 class="flg-kanban-strip-heading">
    <button type="button" class="flg-kanban-strip-button" id="…-strip" aria-expanded="false" aria-label="Chốt thua, 5 cards">
      <span class="flg-kanban-strip-slot"></span> <!-- chỉ trên bảng dời được -->
      <svg …PanelExpandIcon aria-hidden="true"/><span class="flg-kanban-dot" aria-hidden="true"></span>
      <span class="flg-kanban-strip-count" aria-hidden="true">5</span><span class="flg-kanban-strip-name" aria-hidden="true">Chốt thua</span>
    </button>
  </h3>
</section>
```

- Thẻ của cột thu gọn không được render (không trong DOM, không trong thứ tự Tab); bảng vẫn biết chúng (§3.2) cho số thẻ và câu đọc.
- **Đọc lên:** §3.8.

#### KanbanCard

```ts
interface KanbanCardProps {
  value: KanbanKey;
  /** Tiêu đề, một dòng; là liên kết hay nút khi có `href`/`onSelect`. Nên là chữ (không thì cần `textValue`). */
  title: ReactNode;
  textValue?: string;
  /** Dòng phụ, một dòng, dài thì "…" (KC1: công ty, nguồn ứng viên). */
  description?: ReactNode;
  /** Ở cuối dòng phụ, không co (KC1: Badge "Ưu tiên cao"). */
  badge?: ReactNode;
  /** Hàng meta (KC1: số tiền, ngày, trạng thái, Rating). */
  meta?: ReactNode;
  /** Cuối hàng meta (KC1: Avatar). */
  end?: ReactNode;
  /** Nội dung thêm, dưới hàng meta. */
  children?: ReactNode;
  href?: string;
  renderLink?: (props: KanbanCardLinkProps) => ReactElement;
  /** Tiêu đề là nút. Bỏ qua khi có `href`. */
  onSelect?: (event: MouseEvent<HTMLButtonElement>) => void;
  /** Thẻ đang mở (Drawer bên cạnh). Mặc định false. */
  current?: boolean;
  /** Không dời được (đã ký…). Mặc định false. */
  locked?: boolean;
  className?: string;
  style?: CSSProperties;
}
```

**Cấu trúc HTML** (thẻ có `href` trên bảng dời được; ví dụ KC1 "Gia hạn hợp đồng 2027"):

```html
<li class="flg-kanban-card" data-interactive data-movable>
  <div class="flg-kanban-card-head">
    <a class="flg-kanban-card-title" href="/deals/42" id="…-title" draggable="false" aria-describedby="…-help">Gia hạn hợp đồng 2027</a>
  </div>
  <div class="flg-kanban-card-sub">
    <span class="flg-kanban-card-description">Công ty TNHH An Phát</span>
    <span class="flg-kanban-card-badge">{badge}</span>
  </div>
  <div class="flg-kanban-card-meta">{meta}<span class="flg-kanban-card-end">{end}</span></div>
  <div class="flg-kanban-card-content">{children}</div>
  <button type="button" class="flg-kanban-handle" tabindex="-1" aria-haspopup="menu" aria-expanded="false" aria-label="Move Gia hạn hợp đồng 2027">
    <svg …GripIcon aria-hidden="true"/>
  </button>
</li>
```

- `onSelect`: tiêu đề là `<button type="button" class="flg-kanban-card-title">`. Không có cả hai: tiêu đề là `<span id>`; trên bảng dời được, `<li tabindex="0" aria-labelledby="…-title" aria-describedby="…-help">` là điểm focus (§3.5).
- `current`: `aria-current="true"` trên điểm focus (trên `<li>` khi thẻ không có điểm focus), `data-current` trên `<li>`.
- `locked`: `<span class="flg-kanban-card-lock"><LockIcon aria-hidden/><span class="flg-visually-hidden" id="…-locked">Locked</span></span>` sau tiêu đề; điểm focus `aria-describedby="…-locked"`; không có tay cầm; `data-locked`.
- Các phần không có nội dung (`hasContent`) không render (không dòng phụ khi không có `description` và `badge`, không hàng meta khi không có `meta` và `end`).
- **Đọc lên:** §3.8.

---

## 7. Kiểm thử

Các lớp 1–6 của spec 0+1 §7 và phần bổ sung của spec giai đoạn 2–8 §7 giữ nguyên, thêm phần sau.

| # | Lớp | Bổ sung ở giai đoạn 9 |
|---|---|---|
| 1 | Unit (jsdom, React 19 và 18.3) | **`kanban-structure.ts`:** đọc cột và thẻ qua Fragment, mảng và tham chiếu lazy; con lạ bị bỏ (`devWarn`); tên đọc (`textValue`, chữ, số, ReactNode → `String(value)`); cột trùng khoá, thẻ trùng khoá; `layoutSignature` đổi khi thẻ đổi cột, đổi chỗ, khi cột thu gọn hay đang tải, không đổi khi chỉ nội dung thẻ đổi. **`kanban-nav.ts`:** ↑/↓ không vòng; Home/End; ←/→ chọn thẻ có điểm giữa gần nhất (bằng nhau thì thẻ trên), bỏ qua cột trống và đang tải, dừng ở dải thu gọn, đi tiếp từ dải, mép không làm gì; bảng chỉ đọc bỏ qua thẻ trơn. **`kanban-move.ts`:** lên, xuống, đầu, cuối, mép; ←/→ giữ chỉ số và kẹp (`from.index` 3 sang cột 2 thẻ → 2), bỏ qua cột không nhận, không còn cột nhận → từ chối với lý do của cột không nhận đầu tiên, không có cột → `null`; cột thu gọn, đang tải → 0; bảng `sorted` (←/→ → 0, ↑/↓ → `orderSorted`); thẻ khoá; `canMove` trả `true`, `false`, `''`, `'Cần lý do'`, `undefined` (như `true`, `devWarn`); không bao giờ hỏi cột của chính thẻ; `menuState`: dấu chọn, mục tắt, gợi ý phím đúng cột nhận gần nhất hai bên, bốn mục Lên/Xuống tắt ở mép, không có ở bảng `sorted`. **`kanban-drop.ts`:** `columnAt` ở khe giữa hai cột (giữ cột đang là đích, không thì cột gần hơn), ngoài bảng, màn hẹp; `slotAt` trên bố cục đã khép (thẻ được kéo ở đầu, giữa, cuối cột của nó), dải trễ 8px theo hai chiều, cột trống, sau thẻ cuối; `shiftsFor` cho cùng cột và khác cột; `targetMove` cho thả đúng chỗ cũ, trên cột không nhận, ngoài bảng (đều `null`), trên dải, cột `sorted`; `to.index` cùng cột khi kéo xuống (chỉ số đã bỏ thẻ ra); `to.after`/`to.before` ở đầu, giữa, cuối cột, cột trống, cùng cột khi kéo xuống (không bao giờ là chính thẻ), `null` với dải, cột đang tải, bảng `sorted` (cả ở `kanban-move.ts` cho phím và menu). **`use-kanban-drag.ts`** (bố cục giả): mỗi lần con trỏ di không đọc bố cục (spy `getBoundingClientRect`, `offsetTop`), chỉ đọc lại sau `scroll` và khi dấu bố cục đổi; React không render giữa lúc bắt đầu và kết thúc (đếm render); mọi đường kết thúc (thả, Esc, `pointercancel`, gỡ bảng, thẻ biến mất, `onCardMove` thôi là hàm) tháo hết: thuộc tính, độ dịch, khe, nhãn, con trỏ trang, bộ cuộn, listener, popover. **`use-card-focus.ts`:** theo ở lần commit đầu có dấu bố cục khác; ứng dụng từ chối (commit không đổi dấu, rồi commit đổi thứ khác) thì không theo; đích thu gọn → dải; focus bị mất → chỗ mới, dải, thẻ cùng chỉ số, nút thu gọn, `<section>`; khoá "vừa dời" còn qua nhiều lần render lại, hết sau 1000 ms (đồng hồ giả), bị thay bởi lần dời sau, không có khi thả chuột. **`labels.ts`:** mọi chuỗi mặc định đúng từng chữ; `cardCount` số ít và số nhiều; số qua `numberFormat` (`vi-VN` "1.200", `en-US` "1,200"). **Component:** `renderToString` của bảng chỉ đọc và bảng dời được (không `window`), `hydrateRoot` không lệch (mô tả ẩn "Control" rồi "Command" sau khi mount trên Apple, `onPlatform`); thu gọn controlled/uncontrolled, `onCollapsedChange`; mọi `devWarn` của §5; cấu trúc ARIA của §3.8 và §6.3 (tên của vùng, `<ol>`, số thẻ, dải, tay cầm, mô tả ẩn, `aria-current`, `aria-busy`, ổ khoá). **Menu:** `MenuRadioItem` mặc định vẫn vẽ chấm, trong `RadioMarkContext` `'check'` vẽ `CheckIcon`; mọi test cũ của Menu chạy không sửa |
| 2 | Trình duyệt thật (Chromium, Firefox, WebKit) | **A:** mũi tên, Home/End, ←/→ qua cột trống, đang tải, dải; màn hẹp ở 599 và 600px (cột `85cqi`, hít, ←/→ cuộn cột vào giữa); thuộc tính mép cuộn khi cuộn và khi thêm thẻ; vòng focus của thẻ đầu cột và cột đầu bảng không bị cắt (đo hộp của `outline` trong vùng cuộn); bảng cao theo cha và theo nội dung; liên kết kéo giãn và control của ứng dụng trong thẻ bấm được. **B:** kéo bằng chuột thật giữa hai thẻ, sang cột khác, trong cùng cột lên và xuống, lên dải thu gọn, lên cột `sorted`, lên cột không nhận (nhãn với lý do, con trỏ `not-allowed`), ra ngoài, về đúng chỗ cũ, Esc; dưới 4px là bấm (liên kết, `onSelect`, menu của tay cầm), sau khi kéo không có `click`; nhấn trên control của ứng dụng không kéo; chữ không bị bôi đen; cuộn bằng bánh xe trong lúc kéo; tự cuộn ngang và dọc, bảng không có chiều cao cuộn trang; màn hẹp tắt hít khi kéo và bật lại; thẻ nổi nằm trên một Dialog đang mở; khi trỏ không nhấc thẻ khác trong lúc kéo; ngón tay (sự kiện con trỏ `pointerType: 'touch'`) chỉ kéo từ tay cầm, chạm tay cầm mở menu; `mod+Shift+mũi tên` mọi ca của §3.5 với ứng dụng nhận ngay, nhận sau một `await`, và từ chối; focus và dải "vừa dời" theo sau; vùng live đọc đúng câu; Shift+F10, phím ContextMenu, Enter trên tay cầm mở menu; chọn mục, Esc trả focus; `(hover: none)` qua `withoutHover('flg-kanban')` (tay cầm luôn hiện, 28px, vùng chạm 40px); giảm chuyển động (không nghiêng, không bay, không dải) |
| 3 | Accessibility (axe) | Chạy sau play function, cả khi menu mở và trong lúc kéo (story giữ chuột). Đặc biệt: `region` và `landmark-unique` (mỗi cột là vùng có tên riêng), `heading-order`, `list`/`listitem` (`<ol>` chỉ có `<li>`, khe `aria-hidden`), `aria-hidden-focus` (thẻ nổi `inert`, Skeleton, phần bên trong dải), `scrollable-region-focusable` (§3.5), `aria-allowed-attr` (`aria-current`, `aria-busy`, `aria-expanded` trên nút của dải), `button-name` (tay cầm, nút thu gọn, dải), `aria-valid-attr-value` (`aria-describedby`, `aria-controls` khi menu đóng không có) |
| 4 | Tương phản | Các check mới ở §4.4, cả chế độ mặc định lẫn `prefers-contrast: more`; nhãn mới của các dòng được mở rộng; ba dòng 47–49 trong `contrast-exceptions.ts` |
| 5 | Visual regression | Mỗi phương án đã chọn một hay nhiều story vẽ lại đúng các trạng thái của mockup, ở 4 chế độ × light/dark (danh sách bên dưới); story có chuyển động gắn tag `reduced-motion` có thêm hai ảnh của chế độ đó. Ảnh chuẩn cũ không đổi (Menu vẫn vẽ chấm) |
| 6 | Screen reader và thiết bị (thủ công, chủ dự án) | NVDA (Chrome, Firefox) và VoiceOver (macOS, iOS): tên vùng và danh sách của cột, số thẻ "4 cards, over the limit of 3", "Loading", dải thu gọn "Chốt thua, 5 cards, collapsed"; thẻ có liên kết và **thẻ trơn là `<li>` nhận focus** (tên và mô tả có được đọc không); mô tả cách dời; câu đọc sau mỗi lần dời và khi từ chối; menu dời (radio, mục tắt, gợi ý phím); tay cầm với con trỏ ảo. Safari macOS và iOS thật: kéo bằng tay cầm, cuộn bảng bằng ngón tay trên thân thẻ, hít ở màn hẹp, menu từ tay cầm. Mục chưa làm ghi rõ **"chưa kiểm tra"** |

**Story giao diện** (nội dung của mockup, `locale="vi-VN"`, `labels` tiếng Việt như mockup; deal của Lumen CRM, ứng viên "Chuyên viên kinh doanh"; hover qua `data-visual-hover`, kéo dở qua `data-visual-drag`, focus bàn phím và menu mở qua play function; popup ở top layer không làm sân khấu cao thêm, nên story có menu mở giữ chỗ bằng chiều cao tối thiểu của khung và assert nó):

- **Plan A** (9 × 8 = 72 ảnh): `KanbanBoard` (KB1 (a): rộng 1280px, bảng cao 520px, Tiềm năng cuộn xuống cuối trong play nên gắn `visual-after-play`, Đàm phán vượt giới hạn 4 / 3, Chốt thua thu gọn), `KanbanColumnStates` (KB1 (b): cột trống HRM, cột đang tải, focus phím trên nút thu gọn, dải dưới con trỏ), `KanbanStrip` (KB1 (c): dải nghỉ và dải có focus; ảnh ở cỡ thật, không phóng to), `KanbanPhone` (KM1 (a), `viewport-360x640`, Đàm phán hít giữa), `KanbanCards` (KC1 (a)), `KanbanCardCurrent` (KC1 (d), bảng chỉ đọc), `KanbanCardKinds` (KC1 (e): thẻ khoá, thẻ quá hạn), `KanbanCardsHrm` (KC1 (f)), `KanbanOptions` (ngoài mockup: `columnWidth={260}`, giới hạn chưa vượt "2 / 3", năm tông, tên dài "…", thẻ có `children`, thẻ có `onSelect`, `empty` riêng).
- **Plan B** (9 × 8 + 3 × 2 = 78): `KanbanCardStates` (KC1 (b), (c), (d) trên bảng dời được: tay cầm hiện khi trỏ và khi focus), `KanbanCardTouch` (KC1 (g), `beforeEach: [withoutHover('flg-kanban')]`), `KanbanDragBetween` (KD1 (a); `reduced-motion`), `KanbanDragRefused` (KD1 (b), `canMove` trả lý do), `KanbanDragStrip` (KD1 (c)), `KanbanDragSorted` (KD1 (d)), `KanbanMoved` (KD1 (e): play gõ `Ctrl+Shift+→`; `holdTimeouts(1000)` của `.storybook/clock.ts` giữ dải như `InlineEditSaved`; `reduced-motion`), `KanbanMoveMenu` (KD1 (f)), `KanbanPhoneMenu` (KM1 (c), `viewport-360x640`). `KanbanDragStrip` cũng gắn `reduced-motion` (khe của dải hiện tức thì).
  - Bốn story kéo đặt `data-visual-drag` lên thẻ "Gia hạn hợp đồng 2027" với `dx,dy` dừng **ngoài mọi vùng tự cuộn** (40px quanh vùng cuộn ngang và thân cột), để ảnh không phụ thuộc thời gian; story assert điều đó bằng toạ độ trong play (Claude chốt). KM1 (b) (kéo tới mép phải để tự cuộn) vì vậy không có ảnh; nó là story `no-visual` `KanbanPhoneAutoScroll`.
- **Plan C** (3 × 8 = 24): `PipelineCrm`, `PipelineHrm` (1280px), `PipelinePhone` (`viewport-390x844`); ảnh chuẩn chỉ được tạo sau khi chủ dự án xem trang quyết định của chúng (§8).
- Ảnh chuẩn mới: khoảng 174 ảnh qua ba plan.

**Story hành vi** (`no-visual`, ba engine): A: `KanbanArrowKeys`, `KanbanNarrowKeys`, `KanbanScrollEdges`, `KanbanCollapse` (controlled và uncontrolled, focus giữa nút và dải). B: `KanbanMouseDrag`, `KanbanTouchHandle`, `KanbanKeyMoves`, `KanbanMoveMenuKeys`, `KanbanAppRefuses` (ứng dụng không đổi dữ liệu: focus ở nguyên, không dải), `KanbanAsyncAnswer` (đổi dữ liệu sau `await`), `KanbanAutoScroll`, `KanbanPhoneAutoScroll`, `KanbanReducedMotion`. Story cần con trỏ thật mà không có thì thất bại rõ ràng (cùng quy tắc với Task 0 mục 5), không bỏ qua lặng lẽ. C: `KanbanPerf500` (§3.12).

**Kiểm tra bổ sung:**

- **Test kiểu:** `value` là `string | number`; `onCardMove` nhận `KanbanCardMove`; `canMove` trả `boolean | string`; `order` chỉ `'manual' | 'sorted'`; `headingLevel` chỉ 2–6; `columnWidth` là `number | string`; `tone` chỉ năm giá trị; `renderLink` nhận `KanbanCardLinkProps` và trả `ReactElement`; `onSelect` nhận `MouseEvent<HTMLButtonElement>`; các kiểu props là object thường.
- **Gói phát hành:** `check:use-client` và `check:rsc` theo §3.1; `check:dist-css` thêm vào `core.css` (không vào `data-grid.css`): `flg-kanban`, `flg-kanban-scroller`, `flg-kanban-column`, `flg-kanban-column-head`, `flg-kanban-column-row`, `flg-kanban-dot`, `flg-kanban-column-title`, `flg-kanban-count`, `flg-kanban-column-actions`, `flg-kanban-column-summary`, `flg-kanban-column-body`, `flg-kanban-cards`, `flg-kanban-column-footer`, `flg-kanban-empty`, `flg-kanban-skeleton`, `flg-kanban-strip`, `flg-kanban-strip-heading`, `flg-kanban-strip-button`, `flg-kanban-strip-count`, `flg-kanban-strip-name`, `flg-kanban-card`, `flg-kanban-card-head`, `flg-kanban-card-title`, `flg-kanban-card-lock`, `flg-kanban-card-sub`, `flg-kanban-card-description`, `flg-kanban-card-badge`, `flg-kanban-card-meta`, `flg-kanban-card-end`, `flg-kanban-card-content` (A); `flg-kanban-handle`, `flg-kanban-slot`, `flg-kanban-strip-slot`, `flg-kanban-refusal`, `flg-kanban-refusal-label`, `flg-kanban-drag`, `flg-kanban-menu` (B). Quy tắc `html[data-flg-kanban-cursor]` cũng ở `core.css`.
- **`src/index.test.ts`:** Plan A thêm `Kanban`, `KanbanColumn`, `KanbanCard`; Plan B không thêm export (chỉ thêm prop). `RadioMarkContext` **không** được export (test khẳng định).
- **Fixtures** (Plan C), mỗi app một trang riêng `/pipeline` (Next.js: route; Vite: entry `pipeline.html`), để trang hiện có không đổi:
  - `next-app`: `app/pipeline/page.tsx` là Server Component, render thẳng một `Kanban` **chỉ đọc** với các `KanbanColumn` và `KanbanCard` (thẻ có `href`, thẻ `current`, thẻ khoá, cột thu gọn, cột trống) viết ngay trong Server Component, và đưa dữ liệu thuần cho `pipeline-client.tsx`: client component giữ dữ liệu trong state, render bảng dời được với `onCardMove` (dời lạc quan), `canMove` (một cột trả lý do), `renderLink` của bảng dùng `next/link`.
  - `vite-app`: bảng dời được trong client.
  - Kịch bản (Playwright): HTML từ server có heading của các cột, tiêu đề thẻ, chữ ẩn số thẻ, mô tả "Control"; hydrate không có cảnh báo; `Control+Shift+ArrowRight` trên một thẻ dời nó (thứ tự DOM đổi, focus theo, vùng live có câu dời); một lần dời bị từ chối đọc lý do; kéo bằng `page.mouse` giữa hai cột; Shift+F10 mở menu và chọn cột; liên kết của thẻ (qua `next/link`) mở trang của deal.

---

## 8. Docs và phát hành

- **Trang MDX `Kanban.mdx`** (một trang cho cả ba component, như `Timeline.mdx` có `TimelineItem`), cùng khuôn với các giai đoạn trước (cách dùng, bảng props của ba component, ví dụ, ghi chú accessibility, "nên / không nên"):
  - Plan A: dữ liệu là của ứng dụng và đọc phần con (viết `KanbanCard` trực tiếp, không bọc trong component riêng); đầu cột (`tone`, `count` cho cột phân trang, `summary`, `limit`, `actions`), `footer` "Show more", `empty`, `loading`; thu gọn; chỗ của thẻ (`title`, `description`, `badge`, `meta`, `end`, `children`) và kiểu của `strong` và icon trong `meta`; `href` + `renderLink` (của thẻ và của bảng), `onSelect`, `current` (thẻ đang mở ở Drawer); bảng chỉ đọc trong Server Component; chiều cao (cha có chiều cao thì cột cuộn); màn hẹp; mũi tên.
  - Plan B: mục "Moving cards": `onCardMove`, đoạn mã `splice` theo chỉ số và đoạn mã chèn theo khoá `to.after`/`to.before` cho cột đang lọc hay phân trang (§3.3), cách giữ nguyên phần tử `KanbanCard` của thẻ không đổi (§3.12); lưu lạc quan và trả lại khi hỏng (Toast); từ chối bằng cách không đổi dữ liệu (Dialog hỏi lý do); `canMove` với chuỗi lý do, phải rẻ và thuần; `order="sorted"`; `locked`; bảng phím; menu dời; cảm ứng chỉ kéo bằng tay cầm; câu đọc và `labels`; 500 thẻ, không ảo hoá, cột dài thì phân trang trong cột.
  - Plan C: trỏ tới trang Pipeline.
- **Trang "Examples/Pipeline"** (C; bản quyết định "Plan C"; như "Examples/Record page" của giai đoạn 8): `src/docs/PipelineExample.mdx`, `PipelineExample.stories.tsx` và `pipeline-example/`. Hai bảng, `locale="vi-VN"` và `labels` tiếng Việt; chỉ dùng component có sẵn ngoài ba component mới:
  - **CRM, "Pipeline bán hàng"** (Tiềm năng → Tiếp cận → Đàm phán → Chốt thắng / Chốt thua): thanh lọc trên bảng (`SearchField` tìm theo tên deal, `Select` lọc người phụ trách; khi đang lọc, bảng chỉ thấy một phần của cột nên `onCardMove` của ví dụ chèn theo khoá `to.after`/`to.before`, không theo chỉ số, §3.3; phần tử thẻ được đệm theo deal, §3.12); `summary` là tổng tiền của cột (tính lại khi dời và khi lọc); Đàm phán có `limit={3}`; Chốt thua `collapsible`, thu gọn sẵn; `canMove`: "Tiềm năng" không nhận deal đã qua đàm phán, với lý do; dời sang "Chốt thua" mở `Dialog` hỏi lý do (Select + Textarea), huỷ thì trả thẻ về (ứng dụng không đổi dữ liệu, hay trả lại nếu đã đổi lạc quan); bấm thẻ mở `Drawer` (thẻ `current`) với `DescriptionList` (có `InlineEdit`) và `Timeline` hoạt động của deal (giai đoạn 8); lưu lạc quan qua một hàm giả có độ trễ, thất bại ngẫu nhiên có thể bật bằng một `Switch` của ví dụ, khi hỏng trả thẻ về và báo `Toast`; deal đã ký là thẻ khoá.
  - **HRM, tuyển dụng "Chuyên viên kinh doanh"** (Ứng tuyển → Sàng lọc → Phỏng vấn → Đề nghị → Nhận việc): thẻ ứng viên có `Avatar` trong `end`, `Rating` `sm` chỉ đọc và số ngày ở bước này (`ClockIcon`) trong `meta`, nguồn ứng viên trong `description`; `order="sorted"` (ứng dụng sắp theo điểm), nên chỉ dời giữa các cột; cột "Nhận việc" trống lúc đầu.
  - Ghi chú: một `h1` mỗi trang; `headingLevel` của cột theo cấu trúc trang; bảng cao theo khung của trang; story ở màn rộng và điện thoại.
  - **Bố cục chưa có mockup** (Claude chốt; như trang Record page): trang Pipeline chỉ ghép các khối đã duyệt và component có sẵn, không thêm lớp, token hay CSS của lib (bố cục là CSS của chính trang ví dụ). Trước khi tạo ảnh chuẩn của `PipelineCrm`, `PipelineHrm`, `PipelinePhone`, Plan C đăng một trang quyết định có ảnh chụp ba story đó (light và dark) cho chủ dự án xem và sửa theo nhận xét; ảnh chuẩn chỉ được tạo sau đó.
- **Getting started:** mục "Show data" có sẵn thêm một dòng trỏ tới "Examples/Pipeline".
- **Accessibility:** bảng §4.9 tự dựng từ `scripts/contrast-exceptions.ts`, nên có ba dòng mới 47–49 và nhãn mới của các dòng được mở rộng (§4.4). Ghi chú: mỗi cột là một vùng có heading và danh sách; mỗi thẻ là một điểm Tab, mũi tên đi giữa các thẻ; dời bằng `mod+Shift+mũi tên` hay menu (Shift+F10), có mô tả ẩn và câu đọc; kéo bằng chuột luôn có cách tương đương bằng phím (WCAG 2.5.7).
- **Theming:** không có token mới; một câu về các màu suy ra từ `--flg-accent-solid` (nền đích, khe, dải "vừa dời") và `--flg-dropzone-border`.
- **`size-limit`:** mỗi plan ghi lại "JS (all exports)", "CSS (styles.css)", "CSS (core.css)"; mô tả PR nêu số tăng của mỗi plan.
- **Phát hành:**
  - Một changeset `minor` cho `0.8.0` (C): `.changeset/phase-9-kanban.md`, liệt kê `Kanban`, `KanbanColumn`, `KanbanCard` cùng các kiểu. Không có thay đổi phá vỡ (dấu ✓ của menu là nội bộ).
  - **Việc của chủ dự án không đổi** (spec 0+1 §8.3): chủ dự án là người publish.

---

## 9. Tiêu chí hoàn thành giai đoạn 9

1. Kanban, KanbanColumn, KanbanCard qua các lớp 1–5 ở §7. Lớp 6 đã làm, hoặc được ghi rõ "chưa kiểm tra" cho từng mục.
2. Menu sau khi thêm `RadioMarkContext` và story InlineEdit sau khi dời `withoutHover`: mọi test hiện có xanh không sửa hành vi, ảnh chuẩn không đổi.
3. Toàn bộ kiểm tra bổ sung ở §7 xanh trong CI, kể cả phép kiểm tương đương của CSS tách (lớp mới ở `core.css`).
4. Fixture Vite và fixture Next.js chạy đủ kịch bản ở §7 từ tarball.
5. Mọi cặp tương phản mới đã đạt, hoặc là dòng có sẵn của §4.9 với nhãn đã mở rộng, hoặc là dòng 47–49 **đã được chủ dự án duyệt**.
6. Ngân sách 500 thẻ của §3.12 đạt trên máy của chủ dự án (Chromium), số của ba engine ghi trong mô tả PR của Plan C.
7. Trang `Kanban.mdx` và trang "Examples/Pipeline" (CRM và HRM) có trên docs.
8. Task 0 xong (năm mục của §2).
9. Changeset `0.8.0` đã sẵn sàng. Việc publish là quyết định của chủ dự án.

---

## 10. Rủi ro và cách xử lý

| Rủi ro | Cách xử lý |
|---|---|
| Kéo bằng con trỏ khác nhau giữa ba engine (capture, `click` sau khi kéo, cuộn trong lúc kéo) và story kéo chập chờn ở CI (WebKit từng chập chờn ở grid) | Dựng trên `usePointerDrag` đã chạy ở ba engine qua giai đoạn 6; story kéo dùng con trỏ thật của harness và dừng ngoài vùng tự cuộn (§7); hành vi kéo kiểm bằng story `no-visual` với hàm thuần đã có test lớp 1; chập chờn được sửa ở gốc (chờ khung hình, chờ commit), không chạy lại cho qua |
| iOS: chạm tay cầm cuộn trang thay vì kéo, menu "chạm giữ" của iOS, quán tính cuộn kéo thẻ lệch | `touch-action: none` và `-webkit-touch-callout: none` trên tay cầm; không nhấn giữ; đích tính lại ở mỗi sự kiện `scroll`; kiểm trên iPhone thật là việc của chủ dự án (lớp 6) |
| Hít của màn hẹp chống lại tự cuộn | Tắt hít trong lúc kéo, bật lại khi thả (§3.4); story `KanbanPhoneAutoScroll` |
| Bản sao DOM của thẻ nổi mất trạng thái của nội dung ứng dụng (canvas trống, ô nhập controlled, video) | Bản sao là ảnh tĩnh, chỉ để nhìn (§3.4); docs nói nội dung thẻ nên là chữ, Badge, Avatar, Rating chỉ đọc; KC1 không có gì khác |
| Ứng dụng render lại cả bảng mỗi lần dời, 500 thẻ thành chậm | Thẻ `memo` theo props (§3.12); docs khuyên giữ dữ liệu ổn định (cập nhật bất biến chỉ hai cột đổi); phép đo của Plan C đo đúng trường hợp có render lại |
| Ứng dụng hiểu sai `to.index` (chỉ số đã bỏ thẻ ra), hay dùng chỉ số khi chỉ đưa một phần của cột (lọc, phân trang) | Một nghĩa cho mọi lần dời, đoạn mã `splice` trong docs và trong fixture; khoá `to.after`/`to.before` cho cột đang lọc hay phân trang, ví dụ Pipeline dùng chúng khi lọc; test lớp 1 cho kéo xuống trong cùng cột |
| Ứng dụng trả lời chậm (không lạc quan) và một thay đổi khác đến trước (dữ liệu thời gian thực) | Focus theo sau lần commit đầu có dấu bố cục khác mà thẻ đã ở chỗ mới; thẻ còn ở chỗ cũ (ứng dụng chưa trả lời) thì yêu cầu còn giữ qua các commit đó, thẻ đã sang cột đích của một lần dời sang cột khác thì theo ở bất kỳ chỉ số nào, còn ở chỗ nào khác hay không còn thì yêu cầu bị bỏ, focus ở nguyên chỗ (không nhảy lung tung); chỉ theo khi focus còn ở thẻ hay không ở đâu, người dùng đã sang chỗ khác thì giữ focus của họ (§3.7); docs khuyên dời lạc quan |
| `canMove` đắt hay có tác dụng phụ | Gọi số cột − 1 lần khi bắt đầu kéo, khi mở menu và theo hướng của phím, không bao giờ mỗi khung hình; docs nói phải rẻ và thuần |
| Thẻ trơn là `<li tabindex="0">` đọc không tốt ở một trình đọc màn hình | `aria-labelledby` và `aria-describedby` theo ARIA; lớp 6 kiểm NVDA và VoiceOver; nếu kém, docs khuyên thẻ có `onSelect`/`href` và cách đặt tên được sửa ở bản vá, không đổi API |
| Vùng cuộn không có gì nhận focus (bảng chỉ đọc với thẻ trơn) không cuộn được bằng phím | Vùng cuộn tràn mà không chứa phần tử nhận focus thì tự nhận focus (§3.5); axe `scrollable-region-focusable` |
| Tay cầm nằm trong lớp bấm của liên kết kéo giãn | Tay cầm `z-index: 1` trên `::after` của tiêu đề; test lớp 2 bấm tay cầm mở menu, không mở liên kết |
| Một bản phát hành khác được cắt trước khi Plan C merge (changeset duy nhất ở Plan C) | Như giai đoạn 8: bản đó phải mang một mục changeset `minor` cho phần đã export ở các plan đã merge; changeset của Plan C khi đó chỉ liệt kê phần còn lại |
| Ba dòng tương phản mới không được duyệt | Mỗi dòng có cách sửa ở theme mặc định nhưng đổi pixel của mockup (47: bỏ nền `current`, chỉ giữ viền; 48: bỏ dải "vừa dời" và nền cột đích, hay đậm chữ lên; 49: viền đích 3px, nền khe đặc hơn); chỉ làm khi chủ dự án chọn, như quy tắc "mockup đã duyệt là ràng buộc" |
