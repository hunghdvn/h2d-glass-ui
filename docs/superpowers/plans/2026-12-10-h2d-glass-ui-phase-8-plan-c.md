# h2d-glass-ui giai đoạn 8, Plan C: Task 0, `relative-time`, `useNow` và phần mới của `zone.ts`, Timeline (TL1, TL2, TL3), trang Examples/Record page, fixtures, docs chung và changeset `0.7.0`: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Làm xong các món Plan B để lại, rồi giao khối cuối của trang hồ sơ: `Timeline` cùng `TimelineItem` (`rail` TL1 mặc định, `gutter` TL2, `cards` TL3, client) với ba primitive thời gian (`relative-time.ts`, `use-now.ts`, `writtenOffset`/`wallClockAtOffset` của `zone.ts`), CSS, quy tắc chế độ ưu tiên, nhãn tương phản, story, `Timeline.mdx`; trang docs "Examples/Record page" (CRM, HRM); kịch bản fixture Vite và Next.js; docs chung, export, ngưỡng size-limit và changeset `minor` → `0.7.0`.

**Architecture:** Timeline đọc các `TimelineItem` từ `children` bằng `collectChildren` (như Stepper đọc `Step`; `TimelineItem` là phần đánh dấu trong file `'use client'`, nên mục viết ở Server Component vẫn đọc được qua tham chiếu lazy), tính mọi chữ bằng hai module thuần: `timeline/timeline-time.ts` (đọc `time`, ngày trong múi hay theo độ lệch ghi trong chuỗi, chữ của giờ theo `timeFormat`, `title`, nhãn ngày) và `timeline/timeline-groups.ts` (nhóm theo thứ tự ứng dụng đưa). "Bây giờ" đến từ `useNow` (`now` cố định, hay đồng hồ đọc sau khi mount, nhịp 60 giây trong một effect), múi đến từ `timeZone` hay `useMachineTimeZone`, nên HTML từ server và lần hydrate viết giống nhau. DOM theo variant (như Stepper), mỗi nhóm là một `<li>` chứa nhãn và một `<ol>` lồng `aria-labelledby`; đường ray, đoạn nối và nhãn nhóm là pseudo-element và container query của `timeline.css`.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6 browser mode, Playwright 1.63), Lightning CSS, size-limit 14.1, Node 24 (ICU 78.2). Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-05-h2d-glass-ui-phase-8-design.md` (cùng `.superpowers/spec/decisions.md`, "Claude chốt sau mockup", điểm Timeline 1–9):
- Task 0: brief Plan C "Task 0"; mô tả PR #64 ("Known limitations and follow-ups"); ledger `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8b/sdd/progress.md` (dòng 78–91) và `.../p8b/review/progress.md`; §3.7 "Rời khỏi"; §5 dòng `editor-keys.ts`.
- Task 1: §3.4 "Múi giờ", "Tương đối"; §5 `relative-time.ts`, `zone.ts`, `intl.ts`; §7 lớp 1 `relative-time.ts`, `writtenOffset`.
- Task 2: §3.4 "Bây giờ"; §3.8 (Timeline); §5 `use-now.ts`; §7 lớp 1 `use-now`.
- Task 3: §3.4 (giá trị `time`, chữ của giờ, mục sắp tới, `title`, nhóm); §5 helper `timeline-groups.ts`, `timeline-time.ts`; §7 lớp 1 `timeline-groups.ts`, `timeline-time.ts`.
- Task 4: §3.1, §3.2, §3.3, §3.4, §3.8 (Timeline); §5 cảnh báo Timeline và chung; §6.1; §6.3 `Timeline`, `TimelineItem`; §7 lớp 1 (Timeline), test kiểu, `check:use-client`, `check:rsc`, `src/index.test.ts`; §10 (TimelineItem bọc, đổi chữ sau hydrate).
- Task 5: §3.10, §4.2 (đường ray, hiệu năng), §4.3 "Timeline `rail`", "`gutter`", "`cards`"; §4.4 (`timeline-mark-icon`, `timeline-group-pill`, dòng 4, 6, 12, 30, 32); §4.5 Timeline; §4.6 (Plan C); §7 lớp 2, 3, 5 (mười story Timeline), `check:dist-css`; §8 `Timeline.mdx`; §10 (container co về 0, nhiều thẻ kính).
- Task 6: §1 dòng "Trang Examples/Record page"; §8 "Trang Examples/Record page"; §7 lớp 5 (ba story Record page).
- Task 7: §7 "Fixtures"; §9 mục 4.
- Task 8: §8 Getting started, Accessibility, Theming, `size-limit`, "Phát hành"; §6.1 (kiểu export); §9; §10 (bản phát hành cắt trước khi Plan C merge).

**Chia task:** khuôn brief (0)–(7), ba chỗ chỉnh:
- Task 0 tách 0a (sửa chung trong `useFocusLeave`, một test đỏ ở WebKit) và 0b (các món nhỏ, docs, spec): một reviewer có thể nhận cái này mà trả cái kia.
- Phần (3) của brief tách thành Task 3 (hai module thuần, test `.test.ts`, không React) và Task 4 (component): Task 3 chốt mọi chữ và mọi khoá nhóm bằng giá trị của `Intl`, đủ để reviewer trả riêng.
- Export từ gốc gói, mục của `src/index.test.ts`, `check:use-client`, ca `check:rsc` và test kiểu đi với Task 4 (bài học P11 của Plan A: tsdown chỉ dựng `dist/components/timeline/` khi Timeline được export từ gốc).

**Claude chốt khi viết plan (ngoài spec hay chi tiết hoá spec; chủ dự án duyệt khi xem plan):**
1. **Task 0, mục 1 (Safari):** `useFocusLeave` ghi lại lần bấm cuối (`pointerdown` và `mousedown`, pha capture, trên document). Một `focusout` không có `relatedTarget` xảy ra **trong lúc** một lần bấm trong gốc (cờ đọc ngay ở `focusout`, xoá bằng một `setTimeout(0)` đặt lúc bấm) không phải rời khỏi; một task sau, nếu focus vẫn ở `<body>` và cửa sổ có focus, hook **đưa focus cho phần tử đã bấm** (`closest('button, input, select, textarea, [tabindex]')` trong gốc, không `:disabled`), không có thì cho phần tử vừa mất focus (còn trong gốc), như Chromium và Firefox tự làm. Lý do đưa focus: nếu để focus ở `<body>`, lần bấm ra ngoài sau đó không sinh `focusout` nào, và lần sửa không bao giờ kết thúc. F2 của Plan B (chặn `mousedown` trên nút của trình sửa ngoài popup rồi focus nó) **giữ nguyên**: nó cho lần blur một `relatedTarget` là nút được bấm, nên `handleBlur` của `use-typed-entry.ts` (dòng 277–283: `relatedTarget` `null` mà cửa sổ có focus thì đọc và cam kết chữ gõ dở) thấy focus còn trong DatePicker khi bấm nút lịch của nó; sửa chung chạy sau lần blur, không đổi được `relatedTarget`. Test của F2 giữ nguyên.
2. **Task 0, mục 2:** một dòng docs (Plan B ruling), không sửa InlineEdit: TagInput dùng `customError` cho "thiếu tag", không phân biệt được với chữ bị từ chối. Docs khuyên `validate` thay `required`.
3. **Task 0, mục 6:** **không** đọc `validationMessage` của control: các picker của lib đã hiện lời báo dưới ô và đọc nó qua vùng live riêng khi rời ô, InlineEdit đọc nữa thì lời báo bị đọc hai lần. Một dòng docs nói control của ứng dụng phải tự hiện và tự đọc lời báo.
4. **Task 0, mục 5:** lấy cả bốn món (lọc nút chính ở nhánh F2; chú thích và test cho cửa `defaultPrevented`; `useMemo` cho hai context của DescriptionList; gói lại chú thích dòng 83 của `EditForm.tsx`).
5. **"Bây giờ" có nhịp cả khi `groupBy="day"`** (không có `now`), không chỉ khi có mục `'relative'` như §3.4: nếu không, trang mở qua nửa đêm vẫn ghi "Hôm nay" cho mục hôm qua (Review Focus 2). Giá: một lần render mỗi phút khi trang đang hiện.
6. **`useNow` nhịp bằng `setTimeout(NOW_TICK_MS)` đặt lại sau mỗi lần đọc** (không `setInterval`), trong một effect khoá theo `[given === undefined, tick]`: đọc lần đầu trong layout effect lúc mount, `visibilitychange` sang hiện thì đọc và đặt lại nhịp, sang ẩn thì bỏ nhịp. Nhờ vậy `holdTimeouts(NOW_TICK_MS)` của `.storybook/clock.ts` giữ được nhịp trong story, và `<Activity>` ẩn thì effect dọn timer, hiện lại thì đọc đồng hồ lần nữa.
7. **"Hôm nay" của nhóm:** múi đã biết → `dayInZone(clock, zone)` (spec viết `todayIn(zone, now)`, nhưng `todayIn` có sẵn không nhận `now`; `dayInZone` chính là nó); chưa biết múi mà có `now` → ngày tại độ lệch ghi trong `now`; còn lại → chưa biết (nhãn là ngày).
8. **Tháng của giờ tương đối dài 30 ngày, tối đa 11** (spec không nói độ dài tháng): 30–364 ngày → 1–11 tháng; từ 365 ngày → năm (365 ngày một năm). `-0` thành `0`.
9. **`groupItems(items, { groupBy, isUpcoming, dayOf })`** trả `{ before, groups }` (spec viết `{ groupBy, dayOf, monthOf }`): khoá tháng là `dayOf(item).slice(0, 7)`, nên không cần `monthOf`.
10. **Nhãn nhóm của `cards`** nằm trong `div.flg-timeline-group-head` như `gutter` (spec chỉ vẽ viên `span.flg-timeline-group-label`): hàng nhãn cần một khối mang đệm `6px 0 12px` và đoạn ray, mà `<li>` của nhóm chứa cả các mục.
11. **Dòng phụ chỉ có giờ của `rail`:** mục không có `meta` vẫn có `div.flg-timeline-meta[data-time-only]` chứa bản sao giờ, `display: none` từ 480px (để hàng rộng không thêm 1px `margin-top`).
12. **Hai dòng của `gutter`:** `<time>` chứa `<span>giờ</span><span class="flg-visually-hidden">{dateTimeSeparator}</span><span class="flg-timeline-day">ngày</span>`; lớp mới `flg-timeline-day` (thêm vào `check:dist-css`; spec §7 không có lớp cho dòng ngày).
13. **Chấm mặc định** là `.flg-timeline-mark:empty::before` (6px, `currentColor`).
14. **Ray trong DOM lồng:** "mục cuối của cả danh sách" `L` = `.flg-timeline > .flg-timeline-item:last-child, .flg-timeline > .flg-timeline-group:last-child > .flg-timeline-items > .flg-timeline-item:last-child`; "mục đứng ngay trước một nhãn nhóm" `B` = `.flg-timeline > .flg-timeline-item:has(+ .flg-timeline-group), .flg-timeline > .flg-timeline-group:not(:last-child) > .flg-timeline-items > .flg-timeline-item:last-child`; "nhóm đầu" = `.flg-timeline > .flg-timeline-group:first-child`. Biến cỡ (`--flg-timeline-mark`, `--flg-timeline-gutter`, `--flg-timeline-gap`, `--flg-timeline-pad`) đặt trên gốc theo variant và `size`, ghi đè trên `.flg-timeline > li` trong container query hẹp (một container không đổi được chính nó); không khai báo biến dẫn xuất nào trên gốc (vị trí ray tính `calc` ngay trong quy tắc).
15. **Chữ dài không ngắt** (URL, email, tên tệp): `overflow-wrap: anywhere` trên tiêu đề, dòng phụ và nội dung (ngoài mockup; chữ của mockup ngắt như cũ) (Review Focus 1).
16. **Timeline rỗng** (không mục, `[]`, chỉ `null`/`false`): `<ol role="list">` không con, không cảnh báo (danh sách hoạt động rỗng là trạng thái thường; docs khuyên EmptyState) (Review Focus 5).
17. **Icon:** story Timeline vẽ icon của mockup tại chỗ bằng `strokeIcon` (tiền lệ `Stat.stories.tsx`), dùng `CalendarIcon`, `PlusIcon`, `FileIcon`, `MoreVerticalIcon` có sẵn của `src/internal/icons.tsx` (cùng đường vẽ với mockup); trang Record page có `record-page-example/icons.tsx` riêng (tiền lệ App shell: code của trang được hiện trên docs). Không dùng `.storybook/icons` (spec §4.6), vì `MailIcon`, `MoreIcon` ở đó khác đường vẽ của mockup.
18. **Cảnh báo `timeline-mark-icon`** không đo ô `danger` của `cards` (`--flg-on-danger` trên `--flg-danger-fill` là cặp của `indicator-count-text`; đo vào thì dark "+" thành 5.44, không phải 7.31 của spec).
19. **Trang Record page** cố định `now="2026-11-14T12:00:00+07:00"` và `timeZone="Asia/Ho_Chi_Minh"` (dữ liệu là của ngày đó; chú thích nói ứng dụng thật bỏ `now`). `RecordPagePhone` là bản CRM ở tab "Hoạt động" (390px), để một ảnh chuẩn có Timeline của trang.
20. **README và `description` của `package.json`** đổi "52" thành "58 accessible components" và thêm sáu component vào danh sách (tiền lệ `e7315b8e` của giai đoạn 7; spec §8 không ghi).
21. **Lời cảnh báo dev:**
    - `"<Timeline> variant is 'rail', 'gutter' or 'cards'; 'rail' is used."`
    - `"<Timeline> groupBy is 'none', 'day' or 'month'; 'none' is used."`
    - `"<Timeline> timeFormat is 'time', 'date', 'datetime' or 'relative'; the default of groupBy is used."`
    - `"<Timeline> size is 'sm' or 'md'; 'md' is used."`
    - `'<Timeline> timeZone is not a time zone Intl knows; the zone of the device is used.'`
    - `now` sai: lời có sẵn của `checkedInstant('Timeline', 'now', now)` (`<Timeline> now is not an ISO 8601 date-time with an offset (Z or +hh:mm); it is ignored.`).
    - `'<Timeline> has a child that is not a <TimelineItem>; it is left out. Map your data to TimelineItem elements: a component of your own that renders one is not read.'`
    - `'<TimelineItem> time is not a date written YYYY-MM-DD nor an ISO 8601 date-time with an offset (Z or +hh:mm); the item has no time.'`
    - `"<TimelineItem> tone is 'neutral', 'accent', 'success', 'warning' or 'danger'; 'neutral' is used."`
    - `'<TimelineItem> rendered outside <Timeline>. Write the items as children of the Timeline: a component of your own that renders a TimelineItem is not read.'`

**Đọc mockup (đã kiểm, `.superpowers/mockups/pages/phase-8-timeline.src.html`, ảnh `tl1.png`, `tl2.png`, `tl3.png`):**
- Mỗi phương án bốn ô: (a) rộng ≈1300px (Card "Hoạt động" / "Deal “Gia hạn hợp đồng 2027” · Công ty TNHH An Phát" ở TL1, TL2; TL3 đặt thẳng trên trang dưới chữ "Hoạt động" kiểu `.mk-title` (`--flg-weight-semibold` `--flg-text-md`), khoảng 12px); (c) HRM `size="sm"` không nhóm chỉ ngày (Card "Quá trình công tác" / "Lê Thu Hà · NV-0142 · Phòng Kinh doanh"; TL3 trên trang); (b) lát hai mục, focus bàn phím trên "…" của "Cuộc gọi", con trỏ trên mục email; (d) điện thoại 360px. (c) và (b) xếp dọc cách 20px trong ô rộng ≈640px.
- Nội dung (a), mới nhất trước, `groupBy="day"`: Sắp tới: `upcoming`, lịch, "Hẹn gặp Công ty TNHH An Phát", `2026-11-16T14:30:00+07:00`, meta "Trần Quốc Bảo · Tại văn phòng An Phát". Hôm nay: `accent`, mũi tên phải, "Trần Quốc Bảo <verb>chuyển giai đoạn</verb> <strong>Tiếp cận → Đàm phán</strong>", `…T10:42:00+07:00`; điện thoại, "Cuộc gọi với Nguyễn Minh Anh", `…T09:15:00+07:00`, `end` IconButton `ghost` `sm` "Thao tác khác" (`MoreVerticalIcon`), meta "12 phút · Gọi đi", nội dung "Khách muốn giảm 5% nếu ký 2 năm. Gửi lại báo giá trước thứ Hai.". Hôm qua: thư, "Email: Báo giá gia hạn 2027", `2026-11-13T16:20:00+07:00`, meta "Gửi tới minhanh@anphat.vn", nội dung đoạn trích (`.mk-tl-muted`) và chip tệp "BaoGia_2027.pdf · 284 KB" (`.mk-tl-file`); Avatar "LH" (không ảnh), "Lê Thu Hà <verb>thêm ghi chú</verb>", `…T11:05:00+07:00`, nội dung ba dòng nối `<br>`. 05/11/2026: `success`, dấu cộng, "Tạo deal Gia hạn hợp đồng 2027 — 1.200.000.000 ₫", `2026-11-05T08:30:00+07:00`. Chữ đúng từng ký tự: đọc trong file `.src.html`. (c), cũ nhất trước: `success` "Vào làm — Nhân viên kinh doanh" `2021-03-03`; "Ký hợp đồng không xác định thời hạn" `2023-03-03`; `accent` "Thăng chức Trưởng nhóm" `2024-07-01`; `warning` "Điều chuyển sang Kinh doanh miền Nam" `2026-09-01`, mỗi mục một meta. (d): bốn mục đầu của (a).
- `.mk-tl-verb`, `.mk-tl-muted`, `.mk-tl-file` là nội dung của ứng dụng: story dựng lại bằng CSS của story.
- Lệch mockup đã duyệt (spec §1, §3.4): "Thứ Hai, 16/11" có dấu phẩy (`Intl`); khi có mục có `end`, mọi mục chừa ô `end` 22px (điểm Timeline 8), nên ở (a) và (d) giờ của mục không có "…" nằm lệch trái so với mockup 38px ở `rail` (ô 22px + khoảng 16px của `.mk-t1-head`) và 34px ở `cards` (22px + 12px của `.mk-t3-top`); `gutter` không có giờ trong hàng đầu.
- Lệch của cách chụp: (b) có thêm nhãn "Hôm nay" trên "Cuộc gọi" (mockup cắt nó đi; `groupBy="day"` luôn vẽ nhãn); (d) là Card 360px như spec (mockup vẽ Card ≈334px trong khung điện thoại 360px); con trỏ vẽ tay không có trong ảnh. Ghi vào ledger để so ảnh.
- 10 story giao diện × 8 = 80 ảnh Timeline; 3 story Record page × 8 = 24 ảnh, tạo sau khi chủ dự án xem trang quyết định.

## Global Constraints

- Nhánh `feat/phase-8-plan-c` ở worktree `D:/Repositories/h2d-phase-8-spec`, từ main `01383ff` (Plan A = PR #61, sửa nhãn Rating = PR #63, Plan B = PR #64). Mọi so sánh "trước Plan C" dùng `"$(git merge-base HEAD main)"`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8c/progress.md` (checkout chính).
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`. Không dependency mới dưới bất kỳ dạng nào; không cài gì ngoài `pnpm install` (và `npm install` mà chính `test-fixtures.mjs` chạy trong thư mục fixture).
- Theme mặc định đúng tuyệt đối TL1, TL2, TL3 (CSS `mk-tl`, `mk-t1`, `mk-t2`, `mk-t3` ở light và dark). Lệch đã duyệt: mục "Đọc mockup". Plan C **không thêm dòng §4.9 nào**: `timeline-mark-icon` và `timeline-group-pill` đạt; chỉ mở rộng nhãn dòng 4, 6, 12, 30, 32.
- Không token mới. Thuộc tính tuỳ biến nội bộ `--flg-timeline-line`, `--flg-timeline-mark`, `--flg-timeline-gutter`, `--flg-timeline-gap`, `--flg-timeline-pad` (không phải token, như `--flg-description-band`).
- Không hỗ trợ viết từ phải sang trái.
- CSS mới vào `core.css` (`timeline.css` sau `inline-edit.css` trong `src/styles/index.css`; quy tắc trong `preferences.css`). `preferences.css` là lớp `flg.preferences`, đứng sau `flg.components`: quy tắc ở đó thắng bất kể độ cụ thể, không nâng độ cụ thể để thắng. CSS của trang Record page là CSS của chính ví dụ, không vào lib.
- `Timeline.tsx` có `'use client'`; `relative-time.ts`, `timeline-groups.ts`, `timeline-time.ts`, `zone.ts`, `intl.ts` không React, không biến toàn cục của trình duyệt.
- Dùng sai thì `devWarn`, không bao giờ throw; lời không chứa giá trị, đúng Claude chốt 21. Lời cũ không đổi một chữ. Mọi file test có assert cảnh báo gọi `resetDevWarnings()` trong `beforeEach`.
- Không đổi: `Card`, `Avatar`, `Badge`, `IconButton`, `Button`, `Stepper`, `List`, `Stat`, `EmptyState`, `Rating`, `Select`, `DatePicker`, `SegmentedControl`, `Switch`, `Tabs`. Chỉ đổi: `use-focus-leave.ts` (Task 0a), `InlineEdit.tsx` (Task 0b, `handleMouseDown` và chú thích), `DescriptionList.tsx` (Task 0b, `useMemo`), `EditForm.tsx` (Task 0b, chú thích dòng 83). DataGrid: hành vi, DOM, ảnh chuẩn như cũ.
- Test có sẵn chỉ được thêm, không sửa dòng nào, trừ danh sách của `src/index.test.ts` và `Probe` của `src/internal/use-focus-leave.test.tsx` (thêm phần tử). Kiểm bằng `git diff --numstat "$(git merge-base HEAD main)" --` (cột xoá bằng 0).
- Chữ trong repo bằng tiếng Anh, chú thích gói ở 100 cột; MDX gói tay ở 100 cột (Prettier không gói chữ MDX); ledger tiếng Việt; chữ mặc định tiếng Anh, ghi đè qua `labels`.
- Chữ của `Intl` ghim trong test là chữ của Node 24 (ICU 78.2), đã chạy thử 2026-12-10 (`node -e`, Node 24.15.0); CI chạy Node 24 (`ci.yml`, `node-version: 24`) với ICU có sẵn của Node, nên cùng chữ. Lệch thì kiểm lại bằng `node -e` ở máy đó, không nới thành regex. Story không ghim chữ giờ `en-US` (trình duyệt có thể viết U+202F trước AM/PM); chữ `vi-VN` trong story chỉ assert khi nó đến từ `labels` hay đã ghim ở lớp 1.
- Test giờ và múi không phụ thuộc múi của máy chạy (máy này là `Asia/Bangkok`, CI là UTC): truyền `timeZone`, hay giả múi máy bằng `vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions')` cùng `forgetMachineTimeZone()` trước và sau (khuôn `DateTimePicker.test.tsx`).
- So thời điểm bằng số (`parseInstant`, `getTime()`), không bao giờ bằng tham chiếu `Date`.
- Timer theo trạng thái nằm trong effect khoá theo trạng thái đó, không đặt trong handler rồi dọn lúc unmount (React 19.2 `<Activity>` dọn effect mà giữ state).
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi cùng lệnh với `--project unit-react18` (chỉ nhận `*.test.tsx` của `src/internal`, `src/components`); script: `--project scripts`.
- Story: một thư mục, một project, một trình duyệt mỗi lần: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw pnpm vitest run --project storybook-light --browser=chromium <thư mục>`, rồi `firefox`, `webkit`, rồi ba lần với `storybook-dark` ("sáu lần chạy story"). Không chạy cả bộ; không cài trình duyệt.
- Mọi assert trong play của story giao diện đúng ở cả bốn chế độ harness chụp (`normal`, `solid`, `contrast-more`, `forced-colors`): nền, `box-shadow` và pseudo-element chỉ assert trong story `no-visual`. Không ghim bề rộng phụ thuộc font. Play không điều hướng trang: bấm liên kết thì assert bằng một click guard (`preventDefault` trong listener của story).
- Vùng bấm hay dải mới: không gì được định vị hay có hiệu ứng nằm trên vùng bấm (dải trỏ `::before` có `z-index: -1` và `pointer-events: none`; story kiểm `elementFromPoint` ở tâm nút "…").
- Fixtures: không bao giờ chạy `pnpm test:fixtures`; chạy bản sao đổi cổng (Vite 5173 → 5179, 4173 → 4179; Next.js giữ 3100/3101), kiểm bốn cổng rảnh trước, xoá bản sao sau. Không dùng hay kill cổng 5173, 4173, 5174, 4174.
- Không ghi ảnh chuẩn ở máy, không chạy vitest với `-u`. Ảnh chuẩn do `gh workflow run visual-update.yml` tạo sau khi chủ dự án nói push.
- Được chạy: `typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:dist-css`, `check:use-client`, `check:rsc`, `check:contrast`, `check:docs-tables`, `check:package`, `size`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR. Không bao giờ chạy `changeset version` hay `changeset publish`; chủ dự án publish.

## Review Focus

1. **Chữ dài không ngắt** (email, URL, tên tệp, mã hợp đồng) trong tiêu đề, dòng phụ và nội dung của một Timeline 324px, ở cả ba variant: chữ xuống dòng, Card không cuộn ngang, giờ và nút "…" vẫn trong hàng (Task 5, `TimelineLongText`).
2. **Trang mở qua nửa đêm** (không `now`, `groupBy="day"`, không mục `'relative'`): trong vòng một phút sau 00:00 nhãn "Hôm nay" thành "Hôm qua" mà không tải lại, không đổi tab (Task 2, Task 4).
3. **Mục chỉ có ngày** (`'2021-03-03'`) dưới mọi `timeZone` hay múi máy (UTC+14, UTC−11, không múi): không bao giờ lệch một ngày, nằm trong nhóm của chính ngày đó, `'relative'` vẫn viết ngày (Task 3, Task 4).
4. **Độ lệch ghi trong chuỗi khác `timeZone`** (dữ liệu từ máy chủ ở múi khác, `'2026-11-13T22:30:00-05:00'` hiện ở `Asia/Ho_Chi_Minh`): nhóm và viết theo `timeZone` (14/11, 10:30); trước khi mount mà không có `timeZone` thì theo độ lệch ghi (13/11, 22:30); `dateTime` giữ chuỗi gốc (Task 3, Task 4).
5. **Timeline rỗng hay chỉ có mục sắp tới:** không mục, `[]`, chỉ `null`/`false` → `<ol>` rỗng, không nhóm, không `data-has-end`, không cảnh báo, không throw; chỉ mục `upcoming` → đúng một nhóm "Upcoming" (Task 4).

---

### Chuẩn bị (trước Task 0)

- [ ] Kiểm: `git merge-base HEAD main` là `01383ff`; `package.json` `"version": "0.6.0"`; `.changeset/` chỉ có `config.json`; `npm view h2d-glass-ui version` là `0.6.0` (không bản nào cắt sau 0.6.0; nếu có, dừng và báo controller: changeset Task 8 khi đó chỉ liệt kê phần còn lại, spec §10). Ghi vào ledger `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8c/progress.md`. `pnpm install`; `pnpm build`; `pnpm exec size-limit --json > D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8c/size-before.json` (đo ở `01383ff` lúc viết plan: all exports 141075, DataGrid 110038, styles.css 24679, core.css 20493, data-grid.css 5483, Button 1359); `sha256sum dist/styles.css dist/core.css dist/data-grid.css > D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8c/css-before.sha256`.

### Task 0a: Một lần bấm trong InlineEdit để focus ở đâu cũng không phải rời khỏi (Safari)

**Files:**
- Modify: `src/internal/use-focus-leave.ts`, `src/components/inline-edit/InlineEdit.tsx` (chỉ chú thích của `handleMouseDown`, dòng 517–521)
- Test: `src/internal/use-focus-leave.test.tsx`, `src/components/inline-edit/InlineEdit.stories.tsx`

**Interfaces:**
- Consumes: `useFocusLeave(rootRef, onLeave, enabled)` (chữ ký không đổi).
- Produces: không gì mới; hành vi mới theo Claude chốt 1.

- [ ] **Step 1: Viết test hook** (`use-focus-leave.test.tsx`). `Probe` thêm trong gốc `<input type="checkbox" aria-label="Done" />` và trong `div popover` `<span>Hint</span>` (thêm, không sửa dòng cũ):

```tsx
describe('a press inside the root that leaves the focus nowhere (WebKit)', () => {
  // WebKit does not focus a pressed button, checkbox or radio: the focus leaves with no
  // relatedTarget. jsdom moves no focus on a press either, so the blur below is WebKit's.
  const press = (element: Element) => {
    fireEvent.pointerDown(element);
    fireEvent.mouseDown(element);
  };
  const done = () => screen.getByLabelText('Done');

  it('is not leaving, and gives the focus to the pressed button of a popup', async () => {
    const onLeave = vi.fn();
    render(<Probe onLeave={onLeave} />);
    act(() => inside().focus());
    press(day());
    act(() => inside().blur());
    await task();
    expect(onLeave).not.toHaveBeenCalled();
    expect(day()).toHaveFocus();
  });

  it('is not leaving for a native checkbox, which gets the focus', async () => {
    // same with done(): onLeave not called, done() has the focus
  });

  it('gives the focus back to where it was when what was pressed cannot take it', async () => {
    // press(screen.getByText('Hint')): onLeave not called, inside() has the focus
  });

  it('still leaves for a press outside the root', async () => {
    // press(outside()), inside().blur(), task: onLeave called once
  });

  it('still leaves when the focus goes nowhere a task after a press inside', async () => {
    // press(day()), await task(), inside().blur(), await task(): onLeave called once
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/use-focus-leave.test.tsx`. Expected: ba test đầu FAIL (`onLeave` được gọi một lần); hai test cuối PASS (chốt chặn).

- [ ] **Step 3: Viết story `InlineEditPressInside`** (`no-visual`, `beforeEach: [onClock(), onPlatform('other')]`; `realUserEvent()` null thì thôi): một `Slice` với ba hàng của `DescriptionList`: "Ngày sinh nhật" (DatePicker, hàm render bóc `commit`/`cancel`/`onValueChange` như `BirthdayRow`, `onValueChange={commit}`), "Giai đoạn" (`SegmentedControl` "Tiếp cận / Đàm phán / Chốt", hàm render dùng `onValueChange` của InlineEdit, không `commit`), "Đã xác minh" (`Switch`, `onCheckedChange` → `onValueChange`), mỗi hàng một `fn()`; ngoài lát `<button type="button">Ngoài</button>`. `wait()` = `new Promise((r) => setTimeout(r, 50))`. Play:
  1. Bấm "Sửa Ngày sinh nhật", bấm `button[aria-label="Choose date"]`, chờ dialog mở, bấm `button[aria-label="Next month"]`, `await wait()`: `data-state` vẫn `'editing'`, `onSave` chưa gọi, `root.contains(document.activeElement)`; bấm `button[data-date="2026-12-20"]` → `onSave` một lần với `'2026-12-20'`.
  2. Bấm "Sửa Giai đoạn", bấm radio "Chốt", `await wait()`: vẫn `'editing'`, chưa lưu, focus trong gốc; bấm "Ngoài" → `onSave` một lần với `'Chốt'`, `data-state` `'idle'` (không assert focus sau đó: WebKit không focus nút "Ngoài").
  3. Như 2 với Switch → `onSave` một lần với `true`.

  Comment của story: "WebKit does not focus a pressed button or a native checkbox or radio, so the focus goes nowhere on each press here; before the fix in useFocusLeave a task later counted that as leaving."

- [ ] **Step 4: Chạy story, thấy fail ở WebKit.** Run: ba lần `storybook-light` (`chromium`, `firefox`, `webkit`) của `src/components/inline-edit`. Expected: Chromium và Firefox PASS (chúng focus phần tử được bấm); WebKit FAIL ở `InlineEditPressInside` bước 1 (`data-state` là `'idle'`: lần sửa đã đóng như "không đổi" một task sau khi bấm "Next month"), vì Playwright WebKit trên Windows không focus nút hay radio được bấm, `focusout` tới với `relatedTarget` `null` và một task sau `activeElement` là `<body>`. Trên Linux (CI), WebKit focus nút được bấm (PR #64, ghi chú `InlineEditPopups`), nên story có thể xanh ở CI cả trước khi sửa: lần chạy đỏ là lần ở máy này. Nếu WebKit ở máy này cũng xanh trước khi sửa: dừng, ghi ledger, báo controller (test hook vẫn ghim hành vi).

- [ ] **Step 5: Sửa `use-focus-leave.ts`** theo Claude chốt 1, trong cùng effect (listener gắn và gỡ cùng `focusout`): `onPress` (`pointerdown` và `mousedown`, `{ capture: true }`, trên `doc`) ghi `pressed = root.contains(target) ? target : null` và đặt `setTimeout(() => (pressed = null), 0)`; `onFocusOut` đọc `const byPress = pressed` **ngay lúc đó**; trong task đã có: `!doc.hasFocus()` → thôi; `activeElement` trong gốc → thôi; `byPress` → focus `byPress.closest('button, input, select, textarea, [tabindex]')` (trong gốc, không `:disabled`) hay, không có, `event.target` (còn `isConnected` và trong gốc), với `{ preventScroll: true }`, rồi thôi; còn lại → `onLeave`. Timer của lần bấm cũng dọn trong cleanup. Doc comment thêm đoạn: "WebKit focuses no button, checkbox or radio that is pressed: the focus leaves for nowhere. A press inside the root is not leaving, and the focus is given to what was pressed, as the other engines do, so that a later press outside still leaves." Chú thích của `handleMouseDown` (InlineEdit) thêm một câu: "A press in a popup, or on a native checkbox or radio, keeps its default: useFocusLeave keeps the edit open where WebKit sends the focus nowhere."

- [ ] **Step 6: Chạy, thấy qua.** Run: unit (hai project) `src/internal/use-focus-leave.test.tsx src/components/inline-edit`; sáu lần chạy story của `src/components/inline-edit` (`InlineEditPopups` vẫn xanh). Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add src/internal/use-focus-leave.ts src/internal/use-focus-leave.test.tsx src/components/inline-edit/InlineEdit.tsx src/components/inline-edit/InlineEdit.stories.tsx
git commit -m "fix(internal): a press inside the root that sends the focus nowhere is not leaving

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 0b: Các món nhỏ, docs và một dòng spec

**Files:**
- Modify: `src/components/inline-edit/InlineEdit.tsx` (`handleMouseDown`, dòng 522–541), `src/components/description-list/DescriptionList.tsx` (dòng 81–84, 127), `src/components/data-grid/parts/EditForm.tsx:83` (chỉ chú thích), `src/components/inline-edit/InlineEdit.mdx` (dòng 102–112, sau dòng 237, sau dòng 241), `src/docs/Accessibility.mdx` (dòng 238–243), `docs/superpowers/specs/2026-12-05-h2d-glass-ui-phase-8-design.md:572`
- Test: `src/components/inline-edit/InlineEdit.test.tsx`, `src/components/description-list/DescriptionList.test.tsx`

**Interfaces:**
- Consumes: không.
- Produces: không gì mới.

**Món lấy và lý do** (brief mục 2–6): mục 2, 3, 6 là docs (Claude chốt 2, 3); mục 4 là một dòng spec; mục 5 lấy cả bốn (Claude chốt 4). Để lại thành ghi chú PR (brief): vòng `:focus-visible` sau focus bằng code (kiểm bằng mắt), TagInput rời đi với chữ bị từ chối (khác nhau theo engine), ngày gõ → lịch → Tab mất ngày, các khoảng trống test của mô tả PR #64.

- [ ] **Step 1: Viết test** (`InlineEdit.test.tsx`, hàm render vẽ `<input aria-label="Field" />`, `<button type="button">Pick</button>` và `<button type="button" onMouseDown={(e) => e.preventDefault()}>Bold</button>`; `md(el, init)` = `fireEvent.mouseDown(el, init)`, trả `false` khi bị chặn):

```tsx
it('focuses a pressed button of the editor only for the main button of the mouse', () => {
  // open; act(() => field.focus())
  expect(md(pick, { button: 2 })).toBe(true);
  expect(field).toHaveFocus();
  expect(md(pick, { button: 0 })).toBe(false);
  expect(pick).toHaveFocus();
});

it('leaves alone a button of the editor that cancels its own press', () => {
  // open; act(() => field.focus())
  md(bold, { button: 0 });
  expect(field).toHaveFocus();
});
```

`DescriptionList.test.tsx`:

```tsx
it('hands its consumers the same context while its words and the label stay the same', () => {
  let renders = 0;
  const Spy = memo(function Spy() {
    useDescriptionItem();
    renders += 1;
    return null;
  });
  const spy = <Spy />;
  const Page = ({ n }: { n: number }) => (
    <DescriptionList data-n={n}>
      <DescriptionItem label="Email">{spy}</DescriptionItem>
    </DescriptionList>
  );
  const { rerender } = render(<Page n={1} />);
  rerender(<Page n={2} />);
  expect(renders).toBe(1);
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/inline-edit/InlineEdit.test.tsx src/components/description-list`. Expected: test nút chính FAIL (`button: 2` bị chặn và `pick` có focus); test DescriptionList FAIL (`renders` là 2); test "cancels its own press" PASS (chốt chặn cho cửa có sẵn).

- [ ] **Step 3: Sửa.** `handleMouseDown`: điều kiện của nhánh F2 thêm `event.button === 0`; chú thích trên dòng `onMouseDown={composeEventHandlers(onMouseDown, handleMouseDown)}`: "A button of the editor that prevents its own mousedown keeps the focus where it is on purpose: the event comes here default-prevented, composeEventHandlers skips handleMouseDown, and the button is not focused." `DescriptionList`: `const listValue = useMemo(() => ({ labels: { empty: words.empty } }), [words.empty])`; `DescriptionItem`: `const itemValue = useMemo(() => ({ labelId, empty }), [labelId, empty])` (test ghim context của mục, cái `useDescriptionItem` đọc; context của danh sách chỉ DescriptionItem đọc, nên không có consumer nào để đếm). `EditForm.tsx:83`: gói chú thích thành hai dòng ≤ 100 cột, chữ không đổi.

- [ ] **Step 4: Docs và spec** (chữ tiếng Anh, gói ở 100 cột; spec tiếng Việt):
  - `InlineEdit.mdx` dòng 102–112 (mục 3): thay hai câu từ "So does a save that the user leaves while it runs" tới "brings it back too." bằng: "So does a save that the user leaves while it runs, with one exception: an editor of yours is disabled while saving, which drops its focus to the page (`<body>`). When such a save settles with the focus on `<body>`, the focus goes back to the edit button if the save was made with a key or by `commit()`, and to the editor if it failed, however it was made: a save made by leaving that fails late brings the focus from `<body>` to the editor too, since the edit stays open with its message. A press on an empty part of the page during such a save looks the same, and brings the focus back too." Câu cuối về text field và textarea giữ nguyên.
  - `InlineEdit.mdx` sau khối code TagInput (dòng 237, mục 2): "Do not make a TagInput editor `required`: with no tags it marks itself invalid, so the edit stays open when it is left, and it shows no message for that; Enter still saves `[]`. Ask for a tag with `validate` instead, which says why: `validate={(tags) => (tags.length === 0 ? 'Add a tag' : undefined)}`."
  - `InlineEdit.mdx` sau đoạn "Leaving text that a control of yours refuses…" (dòng 241, mục 6): "The InlineEdit says nothing more itself. The library's pickers show their message under the field and say it through a live region of their own when the text is left, so a control of yours that refuses its text should show and say why in the same way."
  - `Accessibility.mdx` dòng 241–243 (mục 3): thay "and the InlineEdit takes it back when a save made with a key settles; the library's text field and textarea keep it." bằng "and the InlineEdit takes it back from there when the save settles: to the edit button after a save made with a key, and to the editor after any save that fails, one made by leaving too. The library's text field and textarea keep it."
  - Spec dòng 572 (mục 4): thay "`savesOnEnter` dời nguyên từ `data-grid/hooks/edit-keys.ts`;" bằng "`savesOnEnter(target, root)` lấy từ `data-grid/hooks/edit-keys.ts`, nhưng nhận gốc của trình sửa và chỉ bỏ qua control đang mở nằm trong gốc (`inOpenControl`; review PR #64, sửa 2);".

- [ ] **Step 5: Chạy, thấy qua.** Run: unit (hai project) `src/components/inline-edit src/components/description-list src/components/data-grid/parts`; `pnpm typecheck && pnpm lint && pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`; `git diff -U0 -- src/components/data-grid | grep -E '^[-+][^-+]' | grep -vE '^[-+]\s*(\*|//|/\*)'` (Expected: không dòng nào); `git diff -U0 -- src/components/data-grid src/components/inline-edit/InlineEdit.mdx src/docs/Accessibility.mdx | grep -E '^\+' | awk 'length($0) > 101'` (Expected: không dòng nào). Expected: PASS.

- [ ] **Step 6: Commit** (ba commit)

```bash
git add src/components/inline-edit/InlineEdit.tsx src/components/inline-edit/InlineEdit.test.tsx
git commit -m "fix(inline-edit): focus a pressed button of the editor for the main button only

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git add src/components/description-list/DescriptionList.tsx src/components/description-list/DescriptionList.test.tsx src/components/data-grid/parts/EditForm.tsx
git commit -m "perf(description-list): keep the context of a list and of an item while nothing in it changes

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git add src/components/inline-edit/InlineEdit.mdx src/docs/Accessibility.mdx docs/superpowers/specs/2026-12-05-h2d-glass-ui-phase-8-design.md
git commit -m "docs(inline-edit): a failed save by leaving, a required TagInput, and a control's own message

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 1: `writtenOffset`, `wallClockAtOffset`, `relativeTimeFormat`, `relative-time.ts`

**Files:**
- Modify: `src/internal/zone.ts`, `src/internal/intl.ts`
- Create: `src/internal/relative-time.ts`, `src/internal/relative-time.test.ts`
- Test: `src/internal/zone.test.ts`, `src/internal/intl.test.ts`

**Interfaces:**
- Consumes: `parseInstant`, `WallClock` (`zone.ts`), `toIso` (`date.ts`), `cached`/`usableLocale` (`intl.ts`, nội bộ).
- Produces:
  - `writtenOffset(text: string): number | null` — phút về phía đông (`+07:00` → 420, `Z` → 0, `-03:30` → −210, `-00:00` → 0), `null` cho mọi chuỗi `parseInstant` từ chối.
  - `wallClockAtOffset(instant: number, minutes: number): WallClock | null` — ngày và giờ của đồng hồ đi trước UTC `minutes` phút; `null` ngoài phạm vi của `Date` hay ngoài năm 1–9999.
  - `relativeTimeFormat(locale: string): Intl.RelativeTimeFormat` — `{ numeric: 'auto' }`, một đối tượng cho mỗi locale, qua cùng bộ đệm và `usableLocale` (khoá loại `'relative'`).
  - `type RelativeUnit = 'second' | 'minute' | 'hour' | 'day' | 'week' | 'month' | 'year'`
  - `relativeUnit(ms: number): { value: number; unit: RelativeUnit }` (`ms` = thời điểm − bây giờ)
  - `relativeTime(instant: number, now: number, locale: string): string`

- [ ] **Step 1: Viết test**

```ts
// zone.test.ts
it('writtenOffset reads the offset written in an instant, in minutes east of UTC', () => {
  expect(
    ['+07:00', 'Z', '-03:30', '+00:00', '-00:00', '+05:45'].map((o) =>
      writtenOffset(`2026-11-14T10:42:00${o}`),
    ),
  ).toEqual([420, 0, -210, 0, 0, 345]);
  for (const text of ['2026-11-14', '2026-11-14T10:42', '2026-02-30T10:00:00+07:00', '', 'x']) {
    expect(writtenOffset(text)).toBeNull();
  }
});

it('wallClockAtOffset is the clock that many minutes ahead of UTC', () => {
  expect(wallClockAtOffset(at('2026-11-13T16:59:59Z'), 420)).toEqual({ date: '2026-11-13', time: '23:59:59' });
  expect(wallClockAtOffset(at('2026-11-13T17:00:00Z'), 420)).toEqual({ date: '2026-11-14', time: '00:00:00' });
  expect(wallClockAtOffset(at('2026-11-14T03:42:00Z'), 0)).toEqual({ date: '2026-11-14', time: '03:42:00' });
  expect(wallClockAtOffset(at('2026-11-14T03:42:00Z'), -210)).toEqual({ date: '2026-11-14', time: '00:12:00' });
  expect(wallClockAtOffset(Number.NaN, 0)).toBeNull();
  expect(wallClockAtOffset(8.64e15 + 1, 0)).toBeNull();
});

// intl.test.ts
it('gives one RelativeTimeFormat per locale, with numeric auto, through the same fallback', () => {
  expect(relativeTimeFormat('vi-VN')).toBe(relativeTimeFormat('vi-VN'));
  expect(relativeTimeFormat('vi-VN')).not.toBe(relativeTimeFormat('en-US'));
  expect(relativeTimeFormat('vi-VN').resolvedOptions().numeric).toBe('auto');
  vi.spyOn(console, 'warn').mockImplementation(() => {});
  expect(relativeTimeFormat('vi_VN').resolvedOptions().locale).toBe('en-US');
});

// relative-time.test.ts
const S = 1000, M = 60 * S, H = 60 * M, D = 24 * H;
it.each([
  [-59 * S, 0, 'second'], [59 * S, 0, 'second'], [-60 * S, -1, 'minute'], [60 * S, 1, 'minute'],
  [-(5 * M + 59 * S), -5, 'minute'], [-(59 * M + 59 * S), -59, 'minute'], [-H, -1, 'hour'],
  [-23 * H, -23, 'hour'], [2 * H, 2, 'hour'], [-D, -1, 'day'], [-6 * D, -6, 'day'],
  [-(6 * D + 23 * H), -6, 'day'], [-7 * D, -1, 'week'], [-29 * D, -4, 'week'],
  [-30 * D, -1, 'month'], [-90 * D, -3, 'month'], [-364 * D, -11, 'month'],
  [-365 * D, -1, 'year'], [730 * D, 2, 'year'],
] as const)('relativeUnit(%d) is %d %s (spec phase 8 §3.4)', (ms, value, unit) => {
  expect(relativeUnit(ms)).toEqual({ value, unit });
});

it('writes the words of the locale, from Node 24 (ICU 78.2)', () => {
  const now = Date.parse('2026-11-14T12:00:00+07:00');
  expect(
    [-5 * M, -D, 2 * H, -90 * D, -30 * S].map((d) => relativeTime(now + d, now, 'vi-VN')),
  ).toEqual(['5 phút trước', 'Hôm qua', 'sau 2 giờ nữa', '3 tháng trước', 'bây giờ']);
  expect(
    [-5 * M, -D, 2 * H, -7 * D, 30 * S].map((d) => relativeTime(now + d, now, 'en-US')),
  ).toEqual(['5 minutes ago', 'yesterday', 'in 2 hours', 'last week', 'now']);
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/internal/zone.test.ts src/internal/intl.test.ts src/internal/relative-time.test.ts`. Expected: FAIL (các export chưa có).

- [ ] **Step 3: Viết.** `writtenOffset`: dùng lại `DATETIME` và kết quả `parseInstant(text) !== null`; trả `(h * 60 + m) * sign`, `Z` → 0, rồi `|| 0` để không có `-0`. `wallClockAtOffset`: `instant + minutes * 60_000` đọc bằng `getUTC*`, cùng giới hạn `MAX_INSTANT` và năm 1–9999 như `wallClockOf`. `intl.ts`: kiểu `Formatter` thêm `Intl.RelativeTimeFormat`, `cached` nhận loại `'relative'`. `relativeUnit` (Claude chốt 8):

```ts
const abs = Math.abs(ms);
const whole = (n: number) => Math.trunc(n) || 0; // never -0
if (abs < MINUTE) return { value: 0, unit: 'second' };
if (abs < HOUR) return { value: whole(ms / MINUTE), unit: 'minute' };
if (abs < DAY) return { value: whole(ms / HOUR), unit: 'hour' };
if (abs < 7 * DAY) return { value: whole(ms / DAY), unit: 'day' };
if (abs < 30 * DAY) return { value: whole(ms / (7 * DAY)), unit: 'week' };
if (abs < 365 * DAY) {
  return { value: Math.sign(ms) * Math.min(11, Math.trunc(abs / (30 * DAY))), unit: 'month' };
}
return { value: whole(ms / (365 * DAY)), unit: 'year' };
```

`relativeTime` = `relativeTimeFormat(locale).format(value, unit)` của `relativeUnit(instant - now)`. Doc comment của module nêu §3.4 và "a month is 30 days here, and the eleventh month is the last".

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/internal/zone.ts src/internal/zone.test.ts src/internal/intl.ts src/internal/intl.test.ts src/internal/relative-time.ts src/internal/relative-time.test.ts
git commit -m "feat(internal): the written offset of an instant, and relative time in the locale

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: `useNow`

**Files:**
- Create: `src/internal/use-now.ts`, `src/internal/use-now.test.tsx`

**Interfaces:**
- Consumes: `useIsoLayoutEffect` (`src/internal/use-iso-layout-effect.ts`).
- Produces:
  - `NOW_TICK_MS = 60_000`
  - `interface UseNowOptions { given: number | undefined; tick: boolean }`
  - `useNow(options: UseNowOptions): number | undefined`

**Quyết định** (Claude chốt 6): `given !== undefined` → trả nó, không đọc đồng hồ, không listener, không timer. Không thì state `undefined` (server và lần render hydrate), rồi một `useIsoLayoutEffect` khoá `[given === undefined, tick]`: đọc `Date.now()`; nếu `tick` và `document.visibilityState === 'visible'` thì `setTimeout(read, NOW_TICK_MS)` (mỗi lần đọc đặt lại); `visibilitychange`: hiện → đọc (và đặt lại nhịp khi `tick`), ẩn → bỏ nhịp. Cleanup gỡ listener và timer.

- [ ] **Step 1: Viết test** (`Probe` render `String(useNow(props) ?? 'none')`; `vi.useFakeTimers()` + `vi.setSystemTime(T)` trong các test đồng hồ; `Activity` lấy như `InlineEdit.test.tsx` dòng 117–119):

```tsx
const T = Date.parse('2026-11-14T05:00:00Z');

it('is undefined in the server HTML, then the clock once hydrated, with no warning', async () => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(T);
  const element = <Probe given={undefined} tick={false} />;
  const container = document.createElement('div');
  container.innerHTML = renderToString(element);
  expect(container.textContent).toBe('none');
  // hydrateRoot in act, console.error spied: container.textContent is String(T), error not called
});

it('returns a given now and never reads the clock', () => {
  const now = vi.spyOn(Date, 'now');
  render(<Probe given={T} tick />);
  expect(screen.getByText(String(T))).toBeInTheDocument();
  expect(now).not.toHaveBeenCalled();
  expect(vi.getTimerCount()).toBe(0); // with fake timers
});
```

Các test còn lại (mỗi dòng một `it`):
- Nhịp: `tick` → `act(() => vi.advanceTimersByTime(NOW_TICK_MS))` (đồng hồ giả tiến cùng timer, không gọi thêm `setSystemTime`) → chữ `String(T + NOW_TICK_MS)`, và lại đúng một timer; `tick={false}` → không timer (`vi.getTimerCount()` 0), chữ giữ `String(T)`.
- `visibilitychange`: `Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state })`; ẩn → `getTimerCount()` 0; đặt đồng hồ `T + 5 phút`, hiện + `dispatchEvent(new Event('visibilitychange'))` → chữ mới, một timer lại (`tick`); không `tick` vẫn đọc lại khi hiện.
- `it.skipIf(Activity === undefined)`: `tick`, ẩn Activity → `getTimerCount()` 0; `setSystemTime(T + 5 phút)`; hiện → chữ `String(T + 5 phút)` và một timer.
- Unmount → `getTimerCount()` 0; `visibilitychange` sau unmount không cảnh báo.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/internal/use-now.test.tsx`. Expected: FAIL (module chưa có).

- [ ] **Step 3: Viết `use-now.ts`** theo Quyết định. Doc comment nêu §3.4, §3.8 và lý do effect (Activity).

- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/internal/use-now.test.tsx`. Expected: PASS (test Activity bị bỏ ở React 18).

- [ ] **Step 5: Commit**

```bash
git add src/internal/use-now.ts src/internal/use-now.test.tsx
git commit -m "feat(internal): useNow, the clock read after mounting, again on show and every minute

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: `timeline-time.ts` và `timeline-groups.ts`

**Files:**
- Create: `src/components/timeline/timeline-time.ts`, `src/components/timeline/timeline-time.test.ts`, `src/components/timeline/timeline-groups.ts`, `src/components/timeline/timeline-groups.test.ts`

**Interfaces:**
- Consumes: Task 1 `writtenOffset`, `wallClockAtOffset`, `relativeTime`; `parseInstant`, `wallClockOf`, `toIsoInstant` (`zone.ts`); `isIsoDate`, `formatDate`, `formatMonthYear`, `addDays` (`date.ts`); `formatTime`, `hourCycleOf` (`time.ts`).
- Produces (`timeline-time.ts`):
  - `type TimelineTime = { kind: 'date'; day: string } | { kind: 'instant'; instant: number; offset: number }`
  - `type TimelineTimeFormat = 'time' | 'date' | 'datetime' | 'relative'`
  - `readTime(text: unknown): TimelineTime | null` (thời điểm chỉ khi `toIsoInstant(instant) !== null`)
  - `dayOf(time: TimelineTime, zone: string | undefined): string | null` (ngày: chính nó; thời điểm: `wallClockOf` trong `zone`, hay `wallClockAtOffset` theo `offset` khi `zone` là `undefined`)
  - `interface TimeWordsOptions { format: TimelineTimeFormat; groupBy: 'none' | 'day' | 'month'; upcoming: boolean; zone: string | undefined; now: number | undefined; locale: string; separator: string }`
  - `interface TimeWords { text: string; clock: string | null; day: string | null }` (`clock` và `day` cùng khác `null` khi chữ có cả hai: `gutter` vẽ hai dòng)
  - `timeWords(time: TimelineTime, options: TimeWordsOptions): TimeWords`
  - `timeTitle(time: TimelineTime, zone: string | undefined, locale: string): string`
  - `dayLabel(day: string, today: string | undefined, labels: { today: string; yesterday: string; tomorrow: string }, locale: string): string`
  - `defaultTimeFormat(groupBy: 'none' | 'day' | 'month'): TimelineTimeFormat`
- Produces (`timeline-groups.ts`):
  - `interface TimelineGroup<T> { key: string; items: T[] }` (`key`: `'upcoming'`, `'YYYY-MM-DD'` hay `'YYYY-MM'`)
  - `groupItems<T>(items: readonly T[], options: { groupBy: 'day' | 'month'; isUpcoming: (item: T) => boolean; dayOf: (item: T) => string | null }): { before: T[]; groups: TimelineGroup<T>[] }`

**Chữ** (§3.4; mọi `Intl` qua `formatDate` (nó tự ghim `calendar: 'gregory'` và `timeZone: 'UTC'`, nên ngày không bao giờ lệch) và `formatTime(time, locale, { hourCycle: hourCycleOf(locale), precision: 'minute' })`):
- `WEEKDAY` = `{ weekday: 'long', day: '2-digit', month: '2-digit' }`; `WEEKDAY_YEAR` thêm `year: 'numeric'`.
- Ngày: `upcoming` → `day` = `formatDate(day, locale, WEEKDAY)`, `text` = `day`; `'time'` với `groupBy === 'day'` → `text: ''`; còn lại → `formatDate(day, locale)`.
- Thời điểm (giờ treo tường `w` theo `dayOf`): `upcoming` → `day` = `formatDate(w.date, locale, WEEKDAY)`, `clock` = `formatTime(w.time)`, `text` = `day + separator + clock`, bất kể `format`; `'time'` → `clock`; `'date'` → `formatDate(w.date)`; `'datetime'` → `formatDate(w.date) + separator + clock` (cả hai phần); `'relative'` → `now === undefined` thì như `'datetime'`, không thì `text = relativeTime(instant, now, locale)`, `clock`/`day` `null`.
- `timeTitle`: ngày → `formatDate(day, locale)`; thời điểm → `formatDate(w.date, locale, WEEKDAY_YEAR) + ' ' + formatTime(w.time)`.
- `dayLabel`: `today` có và `day === today` → `labels.today`; `day === addDays(today, -1)` → `labels.yesterday`; `day === addDays(today, 1)` → `labels.tomorrow`; còn lại (cả khi `today` là `undefined`) → `formatDate(day, locale)`.

**Nhóm** (§3.4 bước 1–3): khoá = `isUpcoming(item)` ? `'upcoming'` : `dayOf(item)` là `null` ? không khoá : `groupBy === 'day'` ? ngày : `ngày.slice(0, 7)`. Mục có khoá khác nhóm đang mở mở nhóm mới; không khoá vào nhóm đang mở, hay vào `before` khi chưa có nhóm.

- [ ] **Step 1: Viết test**

```ts
// timeline-time.test.ts
const ZONE = 'Asia/Ho_Chi_Minh';
const NOW = Date.parse('2026-11-14T12:00:00+07:00');
const I = readTime('2026-11-14T10:42:00+07:00')!;
const U = readTime('2026-11-16T14:30:00+07:00')!;
const D = readTime('2021-03-03')!;
const words = (time: TimelineTime, format: TimelineTimeFormat, locale: string, more = {}) =>
  timeWords(time, { format, groupBy: 'none', upcoming: false, zone: ZONE, now: NOW, locale, separator: ' · ', ...more });

it('reads a date, an instant with its written offset, and nothing else', () => {
  expect(D).toEqual({ kind: 'date', day: '2021-03-03' });
  expect(I).toEqual({ kind: 'instant', instant: Date.parse('2026-11-14T03:42:00Z'), offset: 420 });
  expect(readTime('2026-11-14T03:42:00Z')).toEqual({ kind: 'instant', instant: Date.parse('2026-11-14T03:42:00Z'), offset: 0 });
  for (const bad of ['2026-11-14T10:42', '2026-02-30', '14/11/2026', '', 42, null, undefined]) {
    expect(readTime(bad)).toBeNull();
  }
});

it.each([
  ['vi-VN', ['10:42', '14/11/2026', '14/11/2026 · 10:42', '1 giờ trước'], '03/03/2021'],
  ['en-US', ['10:42 AM', '11/14/2026', '11/14/2026 · 10:42 AM', '1 hour ago'], '03/03/2021'],
  ['de-DE', ['10:42', '14.11.2026', '14.11.2026 · 10:42', 'vor 1 Stunde'], '03.03.2021'],
] as const)('writes an instant and a date in %s for each timeFormat (Node 24)', (locale, instant, date) => {
  expect((['time', 'date', 'datetime', 'relative'] as const).map((f) => words(I, f, locale).text)).toEqual(instant);
  expect((['time', 'date', 'datetime', 'relative'] as const).map((f) => words(D, f, locale).text)).toEqual([date, date, date, date]);
});

it('writes no time for a date under groupBy day, and the date under month', () => {
  expect(words(D, 'time', 'vi-VN', { groupBy: 'day' }).text).toBe('');
  expect(words(D, 'time', 'vi-VN', { groupBy: 'month' }).text).toBe('03/03/2021');
});

it('writes an upcoming item with its weekday and time, whatever the format', () => {
  for (const format of ['time', 'relative'] as const) {
    expect(words(U, format, 'vi-VN', { upcoming: true })).toEqual({ text: 'Thứ Hai, 16/11 · 14:30', clock: '14:30', day: 'Thứ Hai, 16/11' });
  }
  expect(words(U, 'time', 'en-US', { upcoming: true }).text).toBe('Monday, 11/16 · 2:30 PM');
  expect(words(U, 'time', 'de-DE', { upcoming: true }).text).toBe('Montag, 16.11. · 14:30');
  expect(words(readTime('2026-11-16')!, 'time', 'vi-VN', { upcoming: true }).text).toBe('Thứ Hai, 16/11');
});
```

Các test còn lại của `timeline-time.test.ts`:
- Phần của chữ: `'datetime'` của `I` → `{ clock: '10:42', day: '14/11/2026' }`; `'time'` → `clock '10:42'`, `day null`; `'relative'` → cả hai `null`; `'relative'` với `now: undefined` → `text '14/11/2026 · 10:42'`.
- `title`: `timeTitle(I, ZONE, 'vi-VN')` `'Thứ Bảy, 14/11/2026 10:42'`; `en-US` `'Saturday, 11/14/2026 10:42 AM'`; `timeTitle(D, ZONE, 'vi-VN')` `'03/03/2021'`.
- Chưa biết múi (`zone: undefined`): `I` `'time'` → `'10:42'`; `readTime('2026-11-14T03:42:00Z')` → `'03:42'` (cùng chuỗi với `ZONE` → `'10:42'`).
- **Review Focus 4:** `R = readTime('2026-11-13T22:30:00-05:00')!`: `dayOf(R, ZONE)` `'2026-11-14'`, `words(R, 'time', 'vi-VN').text` `'10:30'`; `dayOf(R, undefined)` `'2026-11-13'`, với `zone: undefined` → `'22:30'`.
- **Review Focus 3:** `dayOf(D, z)` là `'2021-03-03'` với `z` của `'Pacific/Kiritimati'`, `'Pacific/Pago_Pago'`, `undefined`.
- `dayLabel(d, '2026-11-14', VI, 'vi-VN')` với `d` `'2026-11-14'`, `'2026-11-13'`, `'2026-11-15'`, `'2026-11-05'` → `['Hôm nay', 'Hôm qua', 'Ngày mai', '05/11/2026']`; `today` `undefined` → `'14/11/2026'`.
- `dayLabel` với "bây giờ" lúc 23:59 và 00:00 giờ địa phương: `today` = `dayOf(readTime(n)!, ZONE)` cho `n` `'2026-11-14T23:59:00+07:00'` và `'2026-11-15T00:00:00+07:00'`, mục `'2026-11-14'` → `'Hôm nay'` rồi `'Hôm qua'`.
- `defaultTimeFormat`: `'day'` → `'time'`; `'month'`, `'none'` → `'datetime'`.

```ts
// timeline-groups.test.ts
type T = { id: string; day: string | null; upcoming?: boolean };
const t = (id: string, day: string | null, upcoming = false): T => ({ id, day, upcoming });
const group = (items: readonly T[], groupBy: 'day' | 'month' = 'day') => {
  const { before, groups } = groupItems(items, { groupBy, isUpcoming: (i) => i.upcoming === true, dayOf: (i) => i.day });
  return { before: before.map((i) => i.id), groups: groups.map((g) => [g.key, g.items.map((i) => i.id)]) };
};
const NEWEST = [t('u', '2026-11-16', true), t('a', '2026-11-14'), t('b', '2026-11-14'), t('c', '2026-11-13'), t('d', '2026-11-13'), t('e', '2026-11-05')];

it('groups by day newest first, the upcoming group first (spec phase 8 §3.4)', () => {
  expect(group(NEWEST)).toEqual({
    before: [],
    groups: [['upcoming', ['u']], ['2026-11-14', ['a', 'b']], ['2026-11-13', ['c', 'd']], ['2026-11-05', ['e']]],
  });
});
```

Các test còn lại của `timeline-groups.test.ts`:
- Cũ nhất trước (`[...NEWEST].reverse()`): `[['2026-11-05', ['e']], ['2026-11-13', ['d', 'c']], ['2026-11-14', ['b', 'a']], ['upcoming', ['u']]]`.
- Mục không có `time`: `[t('n1', null), t('a', '2026-11-14'), t('n2', null), t('b', '2026-11-13')]` → `before: ['n1']`, `[['2026-11-14', ['a', 'n2']], ['2026-11-13', ['b']]]`.
- Cùng khoá không liền nhau, và hai mục cùng thời điểm: `[t('a', '2026-11-14'), t('b', '2026-11-13'), t('c', '2026-11-14'), t('d', '2026-11-14')]` → `[['2026-11-14', ['a']], ['2026-11-13', ['b']], ['2026-11-14', ['c', 'd']]]`.
- Hai mục `upcoming` tách bởi một mục đã qua → hai nhóm `'upcoming'`; một mục `upcoming` không ngày vẫn có khoá `'upcoming'`.
- Theo tháng: `[t('a', '2026-11-14'), t('b', '2026-11-02'), t('c', '2026-10-31')]` → `[['2026-11', ['a', 'b']], ['2026-10', ['c']]]`.
- Ranh giới ngày trong múi (`dayOf: (i) => dayOf(readTime(i.text)!, zone)`): `Asia/Ho_Chi_Minh` `'2026-11-13T16:59:59Z'`, `'2026-11-13T17:00:00Z'` → hai nhóm `'2026-11-13'`, `'2026-11-14'`; `America/New_York` `'2026-11-01T03:59:59Z'`, `'2026-11-01T04:00:00Z'`, `'2026-11-02T04:59:59Z'`, `'2026-11-02T05:00:00Z'` → `'2026-10-31'`, `'2026-11-01'` (hai mục: ngày đổi giờ dài 25 giờ), `'2026-11-02'`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/timeline`. Expected: FAIL (module chưa có).

- [ ] **Step 3: Viết hai module** theo Interfaces, "Chữ" và "Nhóm". Không React, không DOM, không `devWarn` (component cảnh báo).

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/timeline/timeline-time.ts src/components/timeline/timeline-time.test.ts src/components/timeline/timeline-groups.ts src/components/timeline/timeline-groups.test.ts
git commit -m "feat(timeline): the words of a time and the groups of a timeline

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: `Timeline`, `TimelineItem`: hành vi

**Files:**
- Create: `src/components/timeline/Timeline.tsx`, `src/components/timeline/index.ts`, `src/components/timeline/Timeline.test.tsx`, `src/components/timeline/Timeline.test-d.ts`
- Modify: `src/index.ts` (sau khối InlineEdit, dòng 259), `src/index.test.ts`, `scripts/check-use-client.ts`, `scripts/rsc-probe.mjs`

**Interfaces:**
- Consumes: Task 1, 2, 3; `collectChildren`, `markPart`, `childKeys`, `withDefaults`, `hasContent`, `dataAttr`, `devWarn`, `checkedInstant` (`date-props.ts`), `isTimeZone`, `dayInZone`, `useMachineTimeZone`.
- Produces:
  - Kiểu đúng spec §6.3: `TimelineVariant`, `TimelineTone`, `TimelineLabels`, `TimelineProps`, `TimelineItemProps`; nhãn mặc định `today: 'Today'`, `yesterday: 'Yesterday'`, `tomorrow: 'Tomorrow'`, `upcoming: 'Upcoming'`, `upcomingItem: 'Upcoming:'`, `dateTimeSeparator: ' · '`.
  - `Timeline` (`forwardRef<HTMLOListElement, TimelineProps>`), `TimelineItem` (`markPart(function TimelineItem(props: TimelineItemProps): null, 'timeline-item')`).
  - DOM (§6.3): gốc `ol.flg-timeline[role="list"][data-variant][data-size]` (`data-has-end` khi một mục có `end`); nhóm `li.flg-timeline-group` (`data-upcoming` cho nhóm sắp tới) > nhãn, rồi `ol.flg-timeline-items[role="list"][aria-labelledby]`. Nhãn: `rail` `div.flg-timeline-group-label[id]`; `gutter` `div.flg-timeline-group-head` > `span.flg-timeline-group-label[id]`, `span.flg-timeline-group-node[aria-hidden]`, `span.flg-timeline-group-rule[aria-hidden]`; `cards` `div.flg-timeline-group-head` > `span.flg-timeline-group-label[id]` (Claude chốt 10). Id nhãn `${useId()}-${n}`. Mục `li.flg-timeline-item[data-tone]` (`data-upcoming`): `gutter` bắt đầu bằng `div.flg-timeline-when` (chứa `<time>` hay rỗng); rồi `span.flg-timeline-mark[aria-hidden="true"]` (`icon`, hay rỗng); rồi `div.flg-timeline-content` (`cards`: thêm `flg-timeline-card flg-surface`) > `div.flg-timeline-head` (`span.flg-timeline-title` có `span.flg-visually-hidden` `${upcomingItem} ` khi sắp tới; `time.flg-timeline-time` trừ `gutter`; `span.flg-timeline-end` ở mọi mục khi gốc có `data-has-end`), `div.flg-timeline-meta` (`rail`: đầu là `span.flg-timeline-meta-time` = `<time>` + `dateTimeSeparator` khi có `meta`, chỉ `<time>` khi không; không `meta` thì div có `data-time-only`; không `time` và không `meta` thì không có div), `div.flg-timeline-body` (khi `children` có nội dung). Mọi `<time>` có `dateTime` = chuỗi gốc và `title` = `timeTitle`. `gutter` hai dòng: Claude chốt 12.

**Quyết định** (thứ tự tính trong render):

```text
words   = withDefaults(DEFAULT_LABELS, labels); check variant, groupBy, size, timeFormat (warnings, defaults)
format  = valid timeFormat ?? defaultTimeFormat(groupBy)
zone    = timeZone === undefined ? machine : isTimeZone(timeZone) ? timeZone : (warn, machine)
          where machine = useMachineTimeZone(timeZone === undefined || !isTimeZone(timeZone))
nowText = checkedInstant('Timeline', 'now', now)      // undefined when absent or wrong (warns)
items   = collectChildren(children, { parts: ['timeline-item'], onUnknown: warn })
          each: time = readTime(props.time) (warn once when given and null), tone checked
tick    = nowText === undefined && (groupBy === 'day' || (format === 'relative' && some item is a
          non-upcoming instant))
clock   = useNow({ given: nowText === undefined ? undefined : parseInstant(nowText)!, tick })
today   = clock === undefined ? undefined
        : zone !== undefined ? dayInZone(clock, zone)
        : nowText !== undefined ? wallClockAtOffset(clock, writtenOffset(nowText)!)?.date
        : undefined
groups  = groupBy === 'none' ? none : groupItems(items, { groupBy, isUpcoming, dayOf: (i) => i.time && dayOf(i.time, zone) })
label   = 'upcoming' → words.upcoming; day key → dayLabel(key, today, words, locale);
          month key → formatMonthYear(key, locale)
```

Cảnh báo trong render như Stepper (`devWarn` tự gộp). `TimelineItem` ngoài Timeline: cảnh báo, render `null`.

- [ ] **Step 1: Viết test** (`beforeEach(resetDevWarnings)`; `said(m)` = `` `${WARN_PREFIX} ${m}` ``; `VI` = `{ today: 'Hôm nay', yesterday: 'Hôm qua', tomorrow: 'Ngày mai', upcoming: 'Sắp tới', upcomingItem: 'Sắp diễn ra:' }`; `NOW` = `'2026-11-14T12:00:00+07:00'`; `ZONE` = `'Asia/Ho_Chi_Minh'`; `ITEMS` = sáu mục của (a) ở "Đọc mockup", icon là `<svg />`, `end` của "Cuộc gọi" là `<button type="button">Thao tác khác</button>`; `Deal(props)` = `<Timeline groupBy="day" locale="vi-VN" now={NOW} timeZone={ZONE} labels={VI} aria-label="Hoạt động" {...props}>{ITEMS}</Timeline>`):

```tsx
it('renders rail with a nested list per group, as spec §6.3 draws it', () => {
  render(<Deal />);
  const root = screen.getByRole('list', { name: 'Hoạt động' });
  expect(root.tagName).toBe('OL');
  expect(root).toHaveClass('flg-timeline');
  expect({ ...root.dataset }).toEqual({ variant: 'rail', size: 'md', hasEnd: '' });
  const groups = [...root.children];
  expect(groups.every((g) => g.className === 'flg-timeline-group')).toBe(true);
  expect(groups.map((g) => g.querySelector('.flg-timeline-group-label')!.textContent)).toEqual(['Sắp tới', 'Hôm nay', 'Hôm qua', '05/11/2026']);
  expect(groups[0]).toHaveAttribute('data-upcoming', '');
  const today = screen.getByRole('list', { name: 'Hôm nay' });
  expect(today).toHaveClass('flg-timeline-items');
  const [stage] = within(today).getAllByRole('listitem');
  expect(within(today).getAllByRole('listitem')).toHaveLength(2);
  expect({ ...stage!.dataset }).toEqual({ tone: 'accent' });
  expect(stage!.querySelector('.flg-timeline-mark')).toHaveAttribute('aria-hidden', 'true');
  const time = stage!.querySelector('.flg-timeline-head > time.flg-timeline-time')!;
  expect(time).toHaveAttribute('datetime', '2026-11-14T10:42:00+07:00');
  expect(time).toHaveAttribute('title', 'Thứ Bảy, 14/11/2026 10:42');
  expect(time.textContent).toBe('10:42');
  expect(stage!.querySelector('.flg-timeline-meta')).toHaveAttribute('data-time-only', '');
  expect(root.querySelectorAll('.flg-timeline-end')).toHaveLength(6);
  const meet = groups[0]!.querySelector('.flg-timeline-item')!;
  expect(meet).toHaveAttribute('data-upcoming', '');
  expect(meet.querySelector('.flg-timeline-title > .flg-visually-hidden')!.textContent).toBe('Sắp diễn ra: ');
  expect(meet.querySelector('.flg-timeline-head > time')!.textContent).toBe('Thứ Hai, 16/11 · 14:30');
  expect(meet.querySelector('.flg-timeline-meta-time')!.textContent).toBe('Thứ Hai, 16/11 · 14:30 · ');
});
```

Các test còn lại (mỗi dòng một `it`, giá trị đúng như ghi):
- `gutter`: con của mục là `['DIV', 'SPAN', 'DIV']` với lớp `flg-timeline-when`, `flg-timeline-mark`, `flg-timeline-content`; không `time` trong `.flg-timeline-head`, không `.flg-timeline-meta-time`; `<time>` của mục sắp tới có ba `span` chữ `'14:30'`, `' · '` (`flg-visually-hidden`), `'Thứ Hai, 16/11'` (`flg-timeline-day`); `groupBy="none"` mặc định `'datetime'` → `'10:42'` rồi `'14/11/2026'` hai dòng; mục `'time'` một dòng; nhãn nhóm `div.flg-timeline-group-head` có `span.flg-timeline-group-label[id]`, node và rule `aria-hidden="true"`.
- `cards`: `.flg-timeline-content` có lớp `flg-timeline-card` và `flg-surface`; thứ tự con của nó `head`, `meta`, `body`; nhãn nhóm là `div.flg-timeline-group-head > span.flg-timeline-group-label`; không `.flg-timeline-meta-time`.
- Không nhóm (`groupBy` bỏ đi): sáu `li.flg-timeline-item` thẳng trong gốc, không `ol` lồng; mục sắp tới vẫn có `data-upcoming` và chữ ẩn; `'datetime'` mặc định (`'14/11/2026 · 10:42'`).
- Mục không có `time` trước nhóm đầu nằm thẳng trong gốc, trước `li.flg-timeline-group` đầu; ở giữa thì vào nhóm đang mở.
- Theo tháng (`groupBy="month"`): nhãn `'tháng 11 năm 2026'`; `locale` mặc định → `'November 2026'`; giờ `'datetime'`.
- `timeFormat="relative"`: `'1 giờ trước'` cho 10:42; mục sắp tới vẫn `'Thứ Hai, 16/11 · 14:30'`; mục chỉ ngày vẫn ngày.
- Đọc mục qua Fragment và mảng lồng → đủ mục, đúng thứ tự. `it.runIf(IS_REACT_19)` (`src/internal/react-version.ts`, như `Nav.test.tsx` dòng 889–890): mục có kiểu là tham chiếu lazy (`{ ...(<TimelineItem title="Lazy" time="2026-11-14T08:00:00+07:00" />), type: { $$typeof: Symbol.for('react.lazy'), _payload: TimelineItem, _init: (x: unknown) => x } }`, khuôn `collect-children.test.tsx` dòng 64–76) → có mục "Lazy", không cảnh báo.
- Không mục nào có `end` → không `data-has-end`, không `.flg-timeline-end`; `className`, `style` của `TimelineItem` vào `<li>`; `ref` và prop HTML còn lại (`aria-label`, `id`) vào gốc; `size="sm"` → `data-size="sm"`.
- Cảnh báo (mỗi lời một lần, dùng mặc định): `variant="list"`, `groupBy="week"`, `size="lg"`, `timeFormat="iso"` (→ `'time'` khi `groupBy="day"`), `timeZone="Mars/Base"` (→ múi máy), `now="2026-11-14T12:00"` (→ đồng hồ; lời của `checkedInstant`), `tone="info"` (→ `data-tone="neutral"`), `time="14/11/2026"` (mục không có `<time>`), con `<li>x</li>` (bị bỏ), `<TimelineItem title="x" />` render ngoài Timeline (render rỗng): lời đúng Claude chốt 21.
- **Review Focus 5:** `<Timeline>{[]}</Timeline>`, `<Timeline>{null}{false}</Timeline>`, `<Timeline groupBy="day">{[]}</Timeline>` → `ol.flg-timeline` không con, không `data-has-end`, `console.warn` không được gọi; chỉ mục `upcoming` → đúng một `li.flg-timeline-group[data-upcoming]` nhãn "Sắp tới".
- **Review Focus 4:** mục `'2026-11-13T22:30:00-05:00'`, `groupBy="day"`, `timeZone={ZONE}`, `now={NOW}` → nhóm "Hôm nay", giờ `'10:30'`, `datetime` giữ `'2026-11-13T22:30:00-05:00'`.
- **Review Focus 3:** mục `'2026-11-14'` rồi `'2026-11-13'`, `groupBy="day"`, `now={NOW}`: `timeZone="Pacific/Kiritimati"` (`NOW` là 14/11 19:00 ở đó) → nhãn `['Hôm nay', 'Hôm qua']`; `timeZone="Pacific/Pago_Pago"` (`NOW` là 13/11 18:00 ở đó) → `['Ngày mai', 'Hôm nay']`; mỗi nhóm vẫn chứa đúng mục của ngày đó; `groupBy` bỏ đi với `timeFormat="relative"` → giờ của mục đầu vẫn `'14/11/2026'` ở cả hai múi.
- **Review Focus 2 (Claude chốt 5):** `vi.useFakeTimers()`, `vi.setSystemTime(Date.parse('2026-11-14T16:59:30Z'))` (23:59:30 ở `ZONE`), `<Timeline groupBy="day" timeZone={ZONE} labels={VI} locale="vi-VN">` với mục `'2026-11-14T10:42:00+07:00'` → nhãn `'Hôm nay'`; `act(() => vi.advanceTimersByTime(NOW_TICK_MS))` (đồng hồ giả tới 00:00:30 ngày 15/11) → `'Hôm qua'`. Với `now={NOW}` → `vi.getTimerCount()` 0.
- HTML từ server (`renderToString`; hàm `serverHtml` khuôn `InlineEdit.test.tsx` dòng 104–116, bỏ cảnh báo `useLayoutEffect` của React 18):
  - có `now` và `timeZone`: có `'Hôm nay'`, `'Hôm qua'`, và `'1 giờ trước'` khi `'relative'`; `hydrateRoot` không `console.error`; `Profiler` `onRender` một lần (không đọc đồng hồ hay múi máy).
  - không `now` (`timeZone={ZONE}`, `timeFormat="relative"`, đồng hồ giả `2026-11-14T05:00:00Z`, tức 12:00 ở `ZONE`): HTML có nhãn đầu `'14/11/2026'`, không có `'Hôm nay'`, giờ của mục 10:42 là `'14/11/2026 · 10:42'`; sau `hydrateRoot` trong `act` → nhãn `'Hôm nay'`, giờ `'1 giờ trước'`, không `console.error`.
  - không `timeZone` (`now={NOW}`, `groupBy="day"`), mục `'2026-11-14T03:42:00Z'` rồi `'2026-11-13T22:30:00-05:00'`: HTML theo độ lệch ghi trong chuỗi: nhóm "Hôm nay" với `'03:42'`, nhóm "Hôm qua" với `'22:30'` (hôm nay là 14/11 theo độ lệch `+07:00` của `now`); giả múi máy `America/New_York` (`resolvedOptions` spy + `forgetMachineTimeZone()` trước và sau), hydrate → một nhóm "Hôm qua" với `'22:42'` và `'22:30'` (`NOW` là 14/11 00:00 ở New York), không `console.error`.
- `src/index.test.ts`: thêm `'Timeline'`, `'TimelineItem'` ngay sau `'TimePicker'`.
- `Timeline.test-d.ts`: `variant` chỉ `'rail' | 'gutter' | 'cards'`, `groupBy` chỉ `'none' | 'day' | 'month'`, `timeFormat` chỉ bốn giá trị, `size` chỉ `'sm' | 'md'`, `tone` là `TimelineTone` (`// @ts-expect-error` cho `'list'`, `'week'`, `'iso'`, `'lg'`, `'info'`); `children` bắt buộc; `title` bắt buộc là `ReactNode`; `time?: string`; `labels` là `Partial<TimelineLabels>`; hai kiểu props là object thường; `test('the package root exports the components and their types', …)` nhập từ `'../../index'`, `expectTypeOf(Timeline).toEqualTypeOf(TimelineFromRoot)`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/timeline src/index.test.ts`. Expected: FAIL (component chưa có).

- [ ] **Step 3: Viết `Timeline.tsx`** (`'use client'`) theo Interfaces và Quyết định; `<ol>` có `role="list"` với `eslint-disable-next-line jsx-a11y/no-redundant-roles` và lý do của Stepper. `index.ts` export hai component và năm kiểu. `src/index.ts`: `export { Timeline, TimelineItem } from './components/timeline'; export type { TimelineItemProps, TimelineLabels, TimelineProps, TimelineTone, TimelineVariant } from './components/timeline';`. `check-use-client.ts`: `CLIENT_MODULES` thêm `'src/components/timeline/Timeline.tsx'` sau `InlineEdit.tsx`.

- [ ] **Step 4: Ca `check:rsc`** (sau ca InlineEdit, khuôn ca DescriptionList): `label: 'Timeline and TimelineItem are client components a Server Component writes straight'`, `file: '../dist/index.js'`, `exportName: 'Timeline'`, `clients` `Timeline` và `TimelineItem` của `'../dist/components/timeline/Timeline.js'`, `element` (`async`, nhập `TimelineItem` từ `../dist/index.js`) = `createElement(C, { groupBy: 'day', now: '2026-11-14T12:00:00+07:00', timeZone: 'Asia/Ho_Chi_Minh', locale: 'vi-VN' }, createElement(TimelineItem, { title: 'Cuộc gọi', time: '2026-11-14T09:15:00+07:00' }))`, `expect: { type: { client: 'Timeline' } }`, `check` ném lỗi khi `findNode(tree.props.children, (n) => n.type?.name === 'TimelineItem' && n.props.time === '2026-11-14T09:15:00+07:00')` không thấy gì, hay `tree.props.timeZone !== 'Asia/Ho_Chi_Minh'`.

- [ ] **Step 5: Chạy, thấy qua.** Run: unit (hai project) `src/components/timeline src/internal src/index.test.ts`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client && pnpm check:rsc`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/timeline/Timeline.tsx src/components/timeline/index.ts src/components/timeline/Timeline.test.tsx src/components/timeline/Timeline.test-d.ts src/index.ts src/index.test.ts scripts/check-use-client.ts scripts/rsc-probe.mjs
git commit -m "feat(timeline): Timeline and TimelineItem, groups, time words, server HTML and warnings

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: Timeline: hình TL1, TL2, TL3, hẹp, quy tắc chế độ ưu tiên, nhãn tương phản, story, `Timeline.mdx`

**Files:**
- Create: `src/styles/components/timeline.css`, `src/components/timeline/Timeline.stories.tsx`, `src/components/timeline/Timeline.mdx`
- Modify: `src/styles/index.css` (sau `inline-edit.css`, dòng 53), `src/styles/preferences.css`, `scripts/lib/contrast.ts`, `scripts/contrast-exceptions.ts` (nhãn `D[4]`, `D[6]`, `D[12]`, `D[30]`, `D[32]`), `scripts/check-dist-css.ts` (sau `'flg-inline-edit-saved'`), `.storybook/clock.ts`
- Test: `scripts/lib/contrast.test.ts`

**Interfaces:**
- Consumes: DOM của Task 4; `NOW_TICK_MS` (Task 2); `holdTimeouts`, `onClock`, `STORY_NOW` (`.storybook/clock.ts`).
- Produces: check `timeline-mark-icon` (3), `timeline-group-pill` (4.5); `movableClock(start?: number): { beforeEach: () => () => void; set: (at: number) => void }` (`.storybook/clock.ts`); story `components-timeline--timeline-rail`, `--timeline-rail-states`, `--timeline-rail-narrow`, `--timeline-gutter`, `--timeline-gutter-states`, `--timeline-gutter-narrow`, `--timeline-cards`, `--timeline-cards-states`, `--timeline-cards-narrow`, `--timeline-options` (giao diện), `--timeline-widths`, `--timeline-end-column`, `--timeline-gutter-hover`, `--timeline-relative-tick`, `--timeline-long-text` (`no-visual`).

- [ ] **Step 1: Viết test tương phản** (`scripts/lib/contrast.test.ts`):

```ts
describe('the marks and the group pill of a Timeline (spec phase 8 §4.4)', () => {
  it.each([
    ['timeline-mark-icon', 3, [3.4, 3.36, 4.94, 7.31]],
    ['timeline-group-pill', 4.5, [14.61, 13.77, 14.94, 14.23]],
  ] as const)('measures %s', (check, threshold, expected) => {
    expect(CHECKS[check]).toBe(threshold);
    expect([
      measure(values, 'light', 'default')[check],
      measure(values, 'dark', 'default')[check],
      measure(values, 'light', 'contrast-more')[check],
      measure(values, 'dark', 'contrast-more')[check],
    ]).toEqual(expected);
  });
  it('passes everywhere, so no row of §4.9 is added', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
    expect(KNOWN_EXCEPTIONS.some((e) => e.check.startsWith('timeline-'))).toBe(false);
  });
});

describe('the Timeline in the shared rows (spec phase 8 §4.4)', () => {
  const d = (row: number) => KNOWN_EXCEPTIONS.find((e) => e.row === row)!.description;
  it('names the Timeline in the rows it shares', () => {
    expect(d(4)).toContain('the icon on the `accent` tile of a Timeline `cards`');
    expect(d(6)).toContain('in a Timeline the time, the line under the title, the label of a group of `rail`, the day line of `gutter` and the title of an upcoming item');
    expect(d(12)).toContain('the day line and the line under the title of a Timeline `gutter` item under the pointer');
    expect(d(30)).toContain('the dashed edge of an upcoming item of a Timeline: its mark in `rail` and `gutter`, its tile and its card in `cards`');
    expect(d(32)).toContain('of a Badge in a Timeline `gutter` item under the pointer');
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/contrast.test.ts`. Expected: FAIL.

- [ ] **Step 3: Viết.** `contrast.ts`: hai check sau `'inline-edit-saved-badge'` trong `CHECKS`; trong vòng `for (const surface of surfaces)`, cạnh `savedFlash`:

```ts
// The icon on the mark of a Timeline (timeline.css), lowest over every tone of `rail` (its wash on
// the surface) and `gutter` (control-bg), and over the neutral, success and warning tiles of
// `cards`. The accent tile of `cards` is row 4; its danger tile is the Indicator's pair.
const markIcon = Math.min(
  textOn('text-muted', composite(color('control-track'), surface)),
  ...paintStops(resolveToken(t, 'accent-subtle')).map((stop) =>
    textOn('accent-text', composite(stop, surface)),
  ),
  ...(['success', 'warning', 'danger'] as const).map((name) =>
    textOn(name, composite(withOpacity(name, statusAlpha), surface)),
  ),
  ...(['text-muted', 'accent-text', 'success', 'warning', 'danger'] as const).map((name) =>
    textOn(name, control),
  ),
  textOn('text-muted', composite(color('glass-tint-solid'), surface)),
  textOn('on-status', composite(color('success'), surface)),
  textOn('on-status', composite(color('warning'), surface)),
);
```

(`textOn(fg, under)` như hàm có sẵn ở dòng 314; `withOpacity` ở dòng 371: đặt khối này sau nó.) Đo `'timeline-mark-icon': markIcon`, `'timeline-group-pill': textOn('text', composite(color('glass-tint-solid'), surface))`. `contrast-exceptions.ts`: `D[4]` thêm cuối `', and the icon on the \`accent\` tile of a Timeline \`cards\`'`; `D[6]` chèn `'in a Timeline the time, the line under the title, the label of a group of \`rail\`, the day line of \`gutter\` and the title of an upcoming item, '` ngay sau `'the hint and the "Saving…" line of an InlineEdit, '`; `D[12]` chèn `'the day line and the line under the title of a Timeline \`gutter\` item under the pointer, '` ngay trước `'and the count of a Nav '`; `D[30]` thêm cuối `', and the dashed edge of an upcoming item of a Timeline: its mark in \`rail\` and \`gutter\`, its tile and its card in \`cards\`'`; `D[32]` thêm cuối `', and of a Badge in a Timeline \`gutter\` item under the pointer'`.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; unit `src/docs/ExceptionTable.test.tsx`; `pnpm check:contrast`. Expected: PASS (hai check `pass` ở cả bốn chế độ; bảng §4.9 vẫn 46 dòng).

- [ ] **Step 5: CSS.** `SHIPPED_CLASSES` thêm `'flg-timeline'`, `'flg-timeline-group'`, `'flg-timeline-group-label'`, `'flg-timeline-group-head'`, `'flg-timeline-group-node'`, `'flg-timeline-group-rule'`, `'flg-timeline-items'`, `'flg-timeline-item'`, `'flg-timeline-when'`, `'flg-timeline-day'`, `'flg-timeline-mark'`, `'flg-timeline-content'`, `'flg-timeline-card'`, `'flg-timeline-head'`, `'flg-timeline-title'`, `'flg-timeline-time'`, `'flg-timeline-end'`, `'flg-timeline-meta'`, `'flg-timeline-meta-time'`, `'flg-timeline-body'`; `pnpm build && pnpm check:dist-css` FAIL. Rồi `timeline.css` (`@layer flg.components`), giá trị của §4.3 và CSS `mk-` của mockup, đổi lớp theo bảng:

| Mockup | Lib |
|---|---|
| `.mk-tl` | `.flg-timeline` (cùng `.flg-timeline-items`: `margin: 0; padding: 0; list-style: none`) |
| `.mk-tl>li` | `.flg-timeline-item`, `.flg-timeline-group` (`position: relative`) |
| `.mk-tl-title`, `.mk-tl-meta`, `.mk-tl-body` | `.flg-timeline-title`, `.flg-timeline-meta`, `.flg-timeline-body` (`p` qua `:where(.flg-timeline-body p)`) |
| `.mk-t1-item`, `.mk-t2-item`, `.mk-t3-item` | `.flg-timeline[data-variant='rail' \| 'gutter' \| 'cards'] .flg-timeline-item` |
| `.mk-t1-mark`, `.mk-t2-mark`, `.mk-t3-tile` | `.flg-timeline-mark` theo variant |
| `.mk-t1-main`, `.mk-t2-main` | `.flg-timeline-content` |
| `.mk-t1-head`, `.mk-t2-head` (+ `time`) | `.flg-timeline-head` (+ `.flg-timeline-time`) |
| `.mk-t2-time`, `.mk-t2-day` | `.flg-timeline-when`, `.flg-timeline-day` |
| `.mk-t3-card`, `.mk-t3-top` | `.flg-timeline-card` (lưới, `.flg-timeline-head { display: contents }`) |
| `.mk-t1-group` | `rail` `.flg-timeline-group-label` (mang đệm và đoạn ray) |
| `.mk-t2-group`, `.mk-t2-glabel`, `.mk-t2-node`, `.mk-t2-rule` | `gutter` `.flg-timeline-group-head`, `.flg-timeline-group-label`, `-node`, `-rule` |
| `.mk-t3-group`, `.mk-t3-pill` | `cards` `.flg-timeline-group-head`, `.flg-timeline-group-label` |
| `:first-child` của nhóm, `:last-child` / `:has(+ group)` của mục | "nhóm đầu", `L`, `B` của Claude chốt 14 |
| `[data-hover]` | `@media (hover: hover)` `:hover` (chỉ `gutter`) |
| `.mk-narrow` | `@container flg-timeline (width < 480px)` |
| `.mk-sm` | `[data-size='sm']` |

  Những gì bảng không nói:
  - Gốc: `container: flg-timeline / inline-size; isolation: isolate; box-sizing: border-box; width: 100%; width: -webkit-fill-available; width: -moz-available; width: stretch` (chuỗi của Stepper), `--flg-timeline-line: color-mix(in srgb, var(--flg-text-muted) 45%, transparent)`. Biến theo variant và `size` (Claude chốt 14): `rail` mốc 24 (22), khoảng 12 (10), đệm dưới 18 (12); `gutter` cột 96 (72), mốc 28 (24), khoảng 14 (12), đệm 18 (12); `cards` mốc 32 (26), khoảng 14 (12), đệm 10 (8). `L` đặt `--flg-timeline-pad: 0px`; mọi mục `padding-bottom: var(--flg-timeline-pad)`.
  - Ray là `::after` của mọi mục trừ `L` (`top: calc(mốc + 4px)`, `cards` `+ 7px`; `bottom: 4px`; `B`: `bottom: 0; border-radius: 2px 2px 0 0`); `left`: `rail`, `cards` `calc(var(--flg-timeline-mark) / 2 - 1px)`, `gutter` `calc(var(--flg-timeline-gutter) + var(--flg-timeline-gap) + var(--flg-timeline-mark) / 2 - 1px)`. `::before` của mục chỉ là dải trỏ của `gutter`; đoạn nối của `cards` là `::before` của thẻ; đoạn ray của nhãn nhóm là `::before`/`::after` của nhãn (`rail`) hay của head (`gutter`, `cards`), trừ nhóm đầu.
  - `.flg-timeline time { white-space: nowrap; font-variant-numeric: tabular-nums }`, trừ `<time>` của `.flg-timeline-when` (`white-space: normal`, cột căn cuối).
  - Ô `end`: `display: flex; flex: none; justify-content: flex-end; min-width: 22px`; `.flg-timeline-end > .flg-button[data-icon-only] { margin: -5px -6px -5px 0 }`. Thẻ `cards`: `grid-template-columns: minmax(0, 1fr) auto` (`auto auto` khi gốc có `data-has-end`), `column-gap: 12px`, `align-items: start`; có `meta` (`:has(> .flg-timeline-meta)`): meta, giờ, `end` ở hàng 1, tiêu đề hàng 2 `margin-top: 2px; display: block`, nội dung hàng 3 trải cả hàng; không `meta`: tiêu đề, giờ, `end` ở hàng 1, nội dung hàng 2.
  - Mốc là Avatar: `.flg-timeline-mark > .flg-avatar { --flg-avatar-size: var(--flg-timeline-mark) }` (thắng `[data-size]` của Avatar nhờ đứng sau `avatar.css`), `.flg-timeline-mark:has(> .flg-avatar)` không nền, viền, bóng. Chấm: Claude chốt 13. `rail` thời điểm của dòng phụ: `.flg-timeline-meta-time` và `.flg-timeline-meta[data-time-only]` `display: none`; trong container hẹp: chúng hiện (`inline`, `block`), `.flg-timeline-head > .flg-timeline-time` `display: none`, `<time>` của dòng phụ `color: inherit`.
  - `overflow-wrap: anywhere` trên tiêu đề, dòng phụ, nội dung (Claude chốt 15).
  - Dải trỏ `gutter`: `inset: -6px -10px calc(var(--flg-timeline-pad) - 6px) -10px; z-index: -1; pointer-events: none; border-radius: var(--flg-radius-md); background: var(--flg-control-track)`.
  - `gutter` hẹp (`.mk-t2.mk-narrow`, dòng 97–101 của mockup): hàng nhãn `grid-template-columns: auto minmax(0, 1fr); column-gap: 10px; padding: 2px 0 14px` (nhóm đầu `padding-top: 0`), nhãn căn trái, nút và hai đoạn ray của hàng nhãn `display: none`, `B` thành `bottom: 4px; border-radius: 2px`. `rail` hẹp: `<time>` trong dòng phụ `color: inherit` (dòng 57).

  `preferences.css`, ba khối, mỗi quy tắc một chú thích nêu §4.4/§4.5:
  - contrast-more: `.flg-timeline[data-variant='gutter'] .flg-timeline-item::before { display: none; }`.
  - forced colors: `.flg-timeline-item::after`, `.flg-timeline-card::before`, `:is(.flg-timeline-group-label, .flg-timeline-group-head)::before`, `.flg-timeline-group-head::after` → `forced-color-adjust: none; background: GrayText`; `.flg-timeline-mark:empty::before` và `.flg-timeline-group-rule` → `forced-color-adjust: none; background: CanvasText`; mốc `rail` và ô `cards` → `background: none; border: 1px solid CanvasText; color: CanvasText`, mục sắp tới giữ `border-style: dashed`; Avatar giữ quy tắc của nó (mốc không viền); viên nhãn `cards` → `background: Canvas; border: 1px solid CanvasText`; dải trỏ `gutter` `display: none`. Vòng `gutter`, nút nhãn nhóm và nét đứt tự thành màu viền bị ép; thẻ theo `.flg-surface`.
  - Không quy tắc giảm chuyển động (Timeline không có chuyển động, §3.9).

  Run: `pnpm build && pnpm check:dist-css`; unit `src/styles`. Expected: PASS.

- [ ] **Step 6: `movableClock`** trong `.storybook/clock.ts`, doc comment khuôn `onClock`: cùng `Proxy` của `onClock`, đọc `at` từ biến mà `set(at)` ghi; `beforeEach` trả cleanup đặt lại `Date` thật và đưa `at` về `start`.

- [ ] **Step 7: Story** (`title: 'Components/Timeline'`; nội dung, ngày và bề rộng ở "Đọc mockup"; icon theo Claude chốt 17; CSS của story cho `.story-tl-verb`, `.story-tl-muted`, `.story-tl-file` chép từ `.mk-tl-verb`, `.mk-tl-muted`, `.mk-tl-file`; mọi Timeline giao diện `locale="vi-VN"`, `labels={VI}`, `now="2026-11-14T12:00:00+07:00"`, `timeZone="Asia/Ho_Chi_Minh"`; Card có `CardHeader`/`CardTitle`/`CardDescription` như mockup; `cards` trên trang dưới chữ kiểu `.mk-title`):
  1. `TimelineRail` (TL1 (a)), `tags: ['viewport-1440x720']`, Card 1280px, `groupBy="day"`. Play kiểm: mốc 24 × 24; mục `columnGap` `'12px'`, `paddingBottom` `'18px'` (mục cuối `'0px'`); nhãn nhóm `fontSize` `'10.5px'`, `textTransform` `'uppercase'`, `paddingTop` `'12px'` (nhóm đầu `'0px'`); tiêu đề `fontWeight` `'500'`, `lineHeight` `'18px'`; giờ `fontSize` `'11.5px'`; dòng phụ `marginTop` `'1px'`; nội dung `marginTop` `'6px'`, `maxWidth` `'680px'`; `.flg-avatar` 24 × 24.
  2. `TimelineRailStates` (TL1 (c), rồi (b)), `tags: ['visual-after-play']`: cột 640px khoảng 20px; (c) Card "Quá trình công tác", `size="sm"`, không nhóm, bốn mục chỉ ngày; (b) Card với "Cuộc gọi" và "Email", `groupBy="day"`, `data-visual-hover=""` trên mục email. Play: "Thao tác khác" của (b) `.focus({ focusVisible: true })`; kiểm nó có `outlineStyle` `'solid'`; (c) mốc 22 × 22, giờ `'03/03/2021'`.
  3. `TimelineRailNarrow` (TL1 (d)): Card 360px, bốn mục đầu. Play kiểm: `.flg-timeline-head > .flg-timeline-time` `display` `'none'`; `.flg-timeline-meta-time` không `'none'`; dòng phụ của mục "chuyển giai đoạn" chỉ `'10:42'`.
  4–6. `TimelineGutter`, `TimelineGutterStates`, `TimelineGutterNarrow` (TL2, cùng khuôn). Play kiểm: `.flg-timeline-when` rộng 96px (`sm` 72, hẹp 50); mốc 28 (24); hàng nhãn nhóm `padding` `'6px 0px 16px'` (nhóm đầu `'0px 0px 16px'`, hẹp `'2px 0px 14px'` và `'0px 0px 14px'`); nút 10 × 10 (hẹp `display` `'none'`); mục sắp tới có `.flg-timeline-day`. (b) đặt `data-visual-hover=""` trên mục email (dải nền là phần của ảnh chuẩn).
  7–9. `TimelineCards`, `TimelineCardsStates`, `TimelineCardsNarrow` (TL3, trên trang). Play kiểm: ô mốc 32 × 32 `marginTop` `'3px'` `borderRadius` `'8px'` (`sm` 26); thẻ `padding` `'10px 14px 12px'` (`sm` `'8px 12px 9px'`, hẹp `'10px 12px 12px'`); viên cao 22px `padding` `'0px 10px'`; mục `columnGap` `'14px'` (hẹp `'10px'`).
  10. `TimelineOptions` (ngoài mockup), `tags: ['viewport-1440x720']`, lưới 2 × 640px khoảng 12px: (a) `rail` `groupBy="month"` `timeFormat="relative"`, năm mục không `icon` (chấm), một mục `tone="danger"`, thời điểm 14/11 10:42, 02/11, 20/10, 05/10 → nhãn "tháng 11 năm 2026", "tháng 10 năm 2026"; (b) `gutter` không nhóm, `'datetime'` hai dòng, có mục `danger`; (c) `cards` `size="sm"` với ô `danger` và mốc Avatar. Play kiểm: chấm `::before` không có (assert số `.flg-timeline-mark:empty` là 5), `.flg-timeline-day` có trong (b).

`no-visual` (thiếu chuột thật thì bỏ qua như `PressAnywhere` của List; `cdp` chỉ Chromium):
- `TimelineWidths` (lớp 2, §3.10, §10): ba variant trong khung đổi bề rộng ở play: 479px → dạng hẹp (Step 7 mục 3, 6, 9), 480px → dạng rộng; một Timeline trong hàng `display: flex` 600px rộng 600px.
- `TimelineEndColumn` (lớp 2): một mục có `end`; mép phải (`rail`, `cards`) của mọi `.flg-timeline-time` bằng nhau (±0.5px), mọi `.flg-timeline-when` cùng mép phải (`gutter`); `document.elementFromPoint` ở tâm mỗi nút "…" (ba variant) nằm trong nút đó.
- `TimelineGutterHover` (lớp 2, Chromium): chuột thật trỏ vào mục → `getComputedStyle(item, '::before').backgroundColor` khác `'rgba(0, 0, 0, 0)'`; `Emulation.setEmulatedMedia` `prefers-contrast: more` → `content` `'none'`; tắt lại trong `finally`.
- `TimelineRelativeTick` (lớp 2): `const clock = movableClock(Date.parse('2026-11-14T12:05:00+07:00'))`, `const hold = holdTimeouts(NOW_TICK_MS)`, `beforeEach: [clock.beforeEach, hold.beforeEach, () => hold.arm()]`; Timeline không `now`, `timeFormat="relative"`, mục `'2026-11-14T12:00:00+07:00'`. Play: `waitFor` chữ `'5 phút trước'` (`{ timeout: 3000 }`); `hold.held()` là `[60000]`; `clock.set(+60 giây)`; `hold.release()` → `'6 phút trước'`.
- `TimelineLongText` (Review Focus 1): ba variant trong Card 360px, tiêu đề `'Email: averyveryverylongsubjectwithnospacesatallthatgoesonandon@lumen-example.vn'`, dòng phụ là một URL không dấu cách, nội dung là tên tệp dài; `scrollWidth <= clientWidth` của Card và của `.flg-timeline`; giờ và nút "…" có `getBoundingClientRect().right` ≤ mép phải của mục.

Axe sau play (tự động): `list`, `listitem`, `aria-required-children`, `aria-hidden-focus`.

- [ ] **Step 8: `Timeline.mdx`** (khuôn `DescriptionList.mdx`; `<Meta of={Stories} />`): mở đầu, `import { Timeline, TimelineItem } from 'h2d-glass-ui'`, `Canvas` `TimelineRail`; bảng props hai component (§6.3); "Variants" (`rail`, `gutter`, `cards`; `Canvas` ba story; `cards` cho dòng thời gian vừa phải: mỗi thẻ một lớp kính; không variant nào có kính ngoài, đặt `rail`, `gutter` trong Card); "Groups" (`groupBy`, thứ tự của ứng dụng, mục không `time`, cùng ngày không liền nhau thành hai nhóm); "Upcoming" (`upcoming`, nhóm "Upcoming", chữ ẩn, luôn có ngày và giờ, không có năm); "Time" (bảng `timeFormat` của §3.4; `title` có ngày giờ đầy đủ; chữ `Intl` có dấu phẩy sau thứ); "On the server" (`now` và `timeZone`: không có thì "Today" và giờ tương đối có sau khi hydrate, giờ theo độ lệch ghi trong chuỗi tới khi biết múi; khuyên truyền `timeZone`; trang mở qua nửa đêm tự đổi nhãn); "The mark" (`icon`, Avatar được đặt cỡ, chấm mặc định; mốc bị ẩn khỏi trình đọc màn hình nên tiêu đề phải nói điều icon nói); "A menu on each item" (`end`, mọi mục chừa chỗ để giờ thẳng cột); "Write the items directly" (map dữ liệu ra `TimelineItem`; component riêng bọc `TimelineItem` không được đọc, §10); "Nothing yet" (Timeline rỗng là `<ol>` rỗng: hiện EmptyState thay nó); "Narrow widths" (dưới 480px của chính Timeline); "Accessibility" (danh sách lồng không heading, "Today, list, 2 items"; nét đứt là dòng 30, icon trắng trên ô `accent` của `cards` là dòng 4); "Do and don't".

- [ ] **Step 9: Chạy, thấy qua.** Run: sáu lần chạy story của `src/components/timeline`; `pnpm lint && pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS, cả axe.

- [ ] **Step 10: Commit**

```bash
git add src/styles/components/timeline.css src/styles/index.css src/styles/preferences.css scripts/lib/contrast.ts scripts/lib/contrast.test.ts scripts/contrast-exceptions.ts scripts/check-dist-css.ts .storybook/clock.ts src/components/timeline/Timeline.stories.tsx src/components/timeline/Timeline.mdx
git commit -m "feat(timeline): the looks of TL1, TL2 and TL3, narrow widths, contrast labels, stories and docs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: Trang "Examples/Record page"

**Files:**
- Create: `src/docs/RecordPageExample.mdx`, `src/docs/RecordPageExample.stories.tsx`, `src/docs/record-page-example/RecordHeader.tsx`, `src/docs/record-page-example/CustomerRecord.tsx`, `src/docs/record-page-example/EmployeeRecord.tsx`, `src/docs/record-page-example/icons.tsx`, `src/docs/record-page-example/record-page.css`

**Interfaces:**
- Consumes: mọi component của gốc gói, nhập từ `'../../index'` (MDX hiện code qua `asShown` như `AppShellExample.mdx`).
- Produces: `CustomerRecord({ defaultTab }: { defaultTab?: 'overview' | 'activity' | 'documents' })`, `EmployeeRecord()`; story `examples-record-page--record-page-crm`, `--record-page-hrm`, `--record-page-phone` (giao diện), `--record-page-crm-flows`, `--record-page-hrm-flows` (`no-visual`).

**Bố cục** (Claude chốt; spec §8: không mockup, không thêm gì vào lib). `record-page.css` không nằm trong layer (thắng lib như `notifications.css`), chú thích đầu file nói vậy:
- `.record-page`: `container: record-page / inline-size; display: grid; gap: 20px; box-sizing: border-box; max-width: 1200px; margin: 0 auto; padding: 24px` (`width < 560px`: `padding: 16px`).
- Đầu trang `.record-head`: `display: flex; flex-wrap: wrap; align-items: center; gap: 16px`; Avatar `lg`; khối tên: `h1` (`margin: 0; font-size: var(--flg-text-lg); font-weight: var(--flg-weight-semibold)`), dòng phụ `--flg-text-xs` màu `--flg-text-muted`, Badge; nút `margin-left: auto`, hàng khoảng 8px (`width < 560px`: cả hàng, `margin-left: 0`).
- Hàng Stat `.record-stats`: `grid-template-columns: repeat(4, minmax(0, 1fr)); gap: 16px`; `width < 960px` hai cột; `width < 560px` một cột (công thức của `Stat.mdx`).
- Hai cột `.record-columns`: `minmax(0, 2fr) minmax(0, 1fr)`, khoảng 16px, căn trên; `width < 960px` một cột.
- Tab "Hoạt động" `.record-activity`: cột khoảng 12px: `SegmentedControl`, `form.record-note` (`Textarea` rồi `Button`, hàng căn cuối), `Timeline`.
- Tiêu đề Card là `<h2>` (`CardTitle asChild`); EmptyState trong Card `headingLevel={3}`, trong panel tab `headingLevel={2}`; mỗi trang đúng một `h1`.

**Nội dung** (`locale="vi-VN"`, `labels` tiếng Việt như story của từng component; `now` và `timeZone` theo Claude chốt 19, hằng `EXAMPLE_NOW` với chú thích "The data of the example are of 14 November 2026: an app leaves `now` out, and the Timeline reads the clock."):
- **CRM `CustomerRecord`:** đầu: Avatar "AP", "Công ty TNHH An Phát", "Khách hàng · Bán lẻ · TP. Hồ Chí Minh", Badge `accent` "Đàm phán", nút `secondary` "Gửi email", `primary` "Tạo báo giá". Stat: "Doanh thu năm 2026" (`'3,45 tỷ ₫'`, `delta={0.082}`, "so với năm 2025", `trend`), "Deal đang mở" (`3`, `delta={1}`, `deltaFormat={{}}`, "so với tháng trước"), "Giá trị đang đàm phán" (`'1,2 tỷ ₫'`), "Lần liên hệ gần nhất" (`'Hôm nay'`, so sánh "Cuộc gọi · 09:15"). `Tabs` "Tổng quan" / "Hoạt động" / "Tài liệu" (`defaultValue` từ `defaultTab`, mặc định `'overview'`). Tổng quan, `.record-columns`: Card "Thông tin liên hệ" với `DescriptionList` `divided` và sáu hàng của E2 (Email liên kết `mailto:` có `validate`; Điện thoại liên kết `tel:`; Giai đoạn Select hiện Badge `accent`; Chủ sở hữu chỉ đọc, Avatar `sm` "TB" + "Trần Quốc Bảo"; Ngày sinh nhật DatePicker, `placeholder="Thêm ngày sinh nhật"`; Ghi chú `editor="textarea"`, `span`), giá trị giữ trong `useState`, `onSave` đồng bộ; Card "Đánh giá": `Field` "Chấm điểm lead" với `Rating` có `valueLabels` (`['Rất kém', 'Kém', 'Được', 'Tốt', 'Rất tốt']`), rồi `Rating readOnly value={4.3}` kèm chữ "4,3 (128 đánh giá)" do trang viết. Hoạt động: `SegmentedControl` `aria-label="Lọc hoạt động"` "Tất cả / Cuộc gọi / Email / Ghi chú" lọc theo loại; ô ghi chú (`Textarea` `aria-label="Ghi chú mới"`, `Button` "Thêm ghi chú": thêm một mục `type: 'note'` ở đầu với `time: EXAMPLE_NOW`, tiêu đề "Bạn thêm ghi chú", nội dung là chữ đã gõ, rồi xoá ô); `Timeline` `rail` `groupBy="day"` với sáu mục của TL1 (a), `end` của mỗi mục đã qua là `DropdownMenu` mở bằng `IconButton` `ghost` `sm` "Thao tác khác" (mục "Sửa", "Xoá"; "Xoá" bỏ mục). Tài liệu: `EmptyState` `disc` "Chưa có tài liệu" / "Tải lên hợp đồng, báo giá hay biên bản để cả nhóm cùng xem." với `Button` "Tải lên tài liệu".
- **HRM `EmployeeRecord`:** đầu: Avatar "LH", "Lê Thu Hà", "NV-0142 · Trưởng nhóm · Phòng Kinh doanh", Badge `success` "Đang làm việc", nút "Gửi email", "Tạo quyết định". Stat: "Ngày phép còn lại" (thẻ `leave` của K1: `9`, "/ 12 ngày", `progress` "Đã dùng 3 ngày" / "còn 75%"), "Thâm niên" (`'5 năm 8 tháng'`), "KPI quý 4" (`0.92`, `format` phần trăm, `delta={0.04}`), "Đánh giá năm 2025" (`'4,5'`, `suffix="/ 5"`). `Tabs` "Hồ sơ" / "Khen thưởng". Hồ sơ, `.record-columns`: Card "Thông tin nhân sự" với `DescriptionList` `inset` `columns={2}` và InlineEdit (Email, Điện thoại, Phòng ban bằng Select, Chức danh, Ngày vào làm chỉ đọc "03/03/2021", Quản lý trực tiếp chỉ đọc, Địa chỉ `span` textarea); cột phải: Card "Quá trình công tác" với `Timeline` `gutter` `size="sm"` `timeFormat="date"` và bốn mục của TL (c); Card "Đánh giá năm 2026" với `Field` + `Rating`. Khen thưởng: `EmptyState` `disc` "Chưa có khen thưởng nào" / "Quyết định khen thưởng của nhân viên sẽ hiện ở đây." `headingLevel={2}`.
- `icons.tsx`: các icon trang dùng (của mockup TL, Stat K1, nút), vẽ bằng một `base` riêng như `app-shell-example/icons.tsx`.

- [ ] **Step 1: Viết story hành vi trước** (`title: 'Examples/Record page'`; `RecordPageCrmFlows`, `RecordPageHrmFlows`, `tags: ['no-visual']`, `beforeEach: [onClock(), onPlatform('other')]`, click guard trên mọi `a[href]`):
  - CRM: đúng một `h1`; không heading nào nhảy cấp (`h2` của Card, `h3` của EmptyState trong Card); bấm tab "Hoạt động" → `screen.getByRole('list', { name: 'Hôm nay' })` có 2 mục; chọn "Cuộc gọi" → chỉ còn mục "Cuộc gọi với Nguyễn Minh Anh"; "Tất cả" → lại sáu; gõ "Gọi lại thứ Hai" vào "Ghi chú mới", bấm "Thêm ghi chú" → mục đầu của nhóm "Hôm nay" có chữ đó, ô trống; tab "Tài liệu" → heading "Chưa có tài liệu" cấp 2 và nút "Tải lên tài liệu"; tab "Tổng quan": sửa Email `thuha@lumen.vn`, Enter → giá trị mới, vùng live của InlineEdit có "Đã lưu"; ở tab "Hoạt động", `document.elementFromPoint` ở tâm mỗi nút "Thao tác khác" nằm trong chính nút đó (CSS của trang không phủ gì lên vùng bấm).
  - HRM: đúng một `h1`; chọn sao 4 của "Đánh giá năm 2026" → chữ mức "Tốt"; sửa Phòng ban bằng Select → giá trị mới và "Đã lưu"; Timeline `gutter` có bốn mục, `.flg-timeline-when` đầu có chữ `'03/03/2021'`.

  Run: ba lần `storybook-light` của `src/docs/RecordPageExample.stories.tsx`. Expected: FAIL (trang chưa có).

- [ ] **Step 2: Viết các file của `record-page-example/`** theo "Bố cục" và "Nội dung".

- [ ] **Step 3: Story giao diện:** `RecordPageCrm` (`tags: ['viewport-1280x720']`, `parameters` như `A_PAGE` của App shell), `RecordPageHrm` (cùng), `RecordPagePhone` (`tags: ['viewport-390x844']`, `<CustomerRecord defaultTab="activity" />`). Play mỗi story kiểm một điều không phụ thuộc chế độ: một `h1`; `.record-stats` có 4 (`1280px`) hay 1 (`390px`) cột (`gridTemplateColumns.split(' ').length`).

- [ ] **Step 4: `RecordPageExample.mdx`** (khuôn `AppShellExample.mdx`): mở đầu (một trang hồ sơ ghép từ các khối đã có, không có gì mới trong lib; CSS là của ví dụ); "The customer" (`StoryFrame` `examples-record-page--record-page-crm`); "The employee" (`StoryFrame` `--record-page-hrm`); "On a phone" (`StoryFrame` `--record-page-phone` `phone`); "The parts" (mỗi khối một dòng trỏ tới trang của nó: Stat, DescriptionList, InlineEdit, Timeline, Rating, EmptyState, Tabs, SegmentedControl); "Headings and names" (một `h1`; `CardTitle asChild` với `h2`; `headingLevel` của EmptyState; tiêu đề mục Timeline nói điều mốc nói); "Server and client" (Stat, EmptyState viết thẳng ở server; DescriptionList, Timeline cùng `TimelineItem`, Rating chỉ đọc là client mà props tuần tự hoá được; InlineEdit cần component client của ứng dụng vì `onSave`); "Time" (`timeZone` khi render ở server, `now` của ví dụ là cố định); rồi code: `<Source code={asShown(…)} language="tsx" />` cho `RecordHeader.tsx`, `CustomerRecord.tsx`, `EmployeeRecord.tsx`, và `language="css"` cho `record-page.css`.

- [ ] **Step 5: Chạy, thấy qua.** Run: sáu lần chạy story của `src/docs/RecordPageExample.stories.tsx`; `pnpm lint && pnpm format:check && pnpm typecheck && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS, cả axe (`heading-order`, `page-has-heading-one` không lỗi).

- [ ] **Step 6: Commit**

```bash
git add src/docs/RecordPageExample.mdx src/docs/RecordPageExample.stories.tsx src/docs/record-page-example
git commit -m "docs: Examples/Record page, a CRM customer and an HRM employee from the record blocks

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: Fixtures Vite và Next.js: trang `/record`

**Files:**
- Create: `fixtures/next-app/app/record/page.tsx`, `fixtures/next-app/app/record/record-client.tsx`, `fixtures/next-app/app/record/actions.ts`, `fixtures/vite-app/record.html`, `fixtures/vite-app/src/record-main.tsx`, `fixtures/vite-app/src/RecordPage.tsx`
- Modify: `fixtures/vite-app/vite.config.ts` (entry `record`, chú thích "Five entries"), `scripts/test-fixtures.mjs`

**Interfaces:**
- Consumes: gói từ tarball (`file:../h2d-glass-ui.tgz`).
- Produces: `APPS.vite.recordPath = '/record.html'`, `APPS.next.recordPath = '/record'`; `checkRecordHtml(origin, path): Promise<string[]>` (chỉ Next), `checkRecord(browser, url): Promise<string[]>`.

**Trang** (spec §7 "Fixtures"; Vite React 18.3.1, Next 19.3/16.3.8):
- `app/record/page.tsx` là Server Component: hàng `Stat` (một thẻ "Doanh thu tháng 11" `'1,28 tỷ ₫'` có `href="/record/revenue"` và `renderLink={(props) => <Link {...props} />}` của `next/link`; một thẻ "Tỷ lệ nghỉ việc" `value={0.031}` `format={{ style: 'percent', maximumFractionDigits: 1 }}` `delta={0.4}` `goodDirection="down"` với hàm `deltaFormat={(d) => `${String(Math.abs(d)).replace('.', ',')} điểm`}` viết `'0,4 điểm'`); `EmptyState` `row` "Chưa có tài liệu"; `DescriptionList` với `DescriptionItem` "Mã NV" / "NV-0142" và "Email" / `minhanh@anphat.vn`; `Timeline` `aria-label="Hoạt động"` `groupBy="day"` `locale="vi-VN"` `now="2026-11-14T12:00:00+07:00"` `timeZone="Asia/Ho_Chi_Minh"` `labels` (chỉ chuỗi) với ba `TimelineItem` viết ngay ở đây ("Cuộc gọi với Nguyễn Minh Anh" `…T09:15:00+07:00`, "Email: Báo giá gia hạn 2027" `2026-11-13T16:20:00+07:00`, "Tạo deal" `2026-11-05T08:30:00+07:00`); `Timeline` `aria-label="Nhật ký"` `groupBy="day"` `timeZone="Asia/Ho_Chi_Minh"` không `now`, một mục `'2026-11-14T10:42:00+07:00'`; `Rating readOnly value={4.3}`; rồi `<RecordClient />`.
- `record-client.tsx` (`'use client'`): `data-hydrated` sau mount (khuôn `form-echo.tsx`); `DescriptionList` > `DescriptionItem` "Email" > `InlineEdit` (`labels` tiếng Việt, `saved: 'Đã lưu'`, `edit: 'Sửa'`) lưu qua `saveEmail` của `actions.ts` rồi `setEmail`; `<form>` với `Rating name="score" aria-label="Điểm"`, nút `type="submit"` "Send" và `type="reset"` "Reset", in `FormData` ra `<output data-form>` như `FormEcho`; `DataGrid` ba dòng (`filterRow`) với `empty={(reason, clear) => reason === 'noMatches' && <EmptyState size="sm" title="Không có deal nào khớp" actions={<Button size="sm" onClick={clear}>Xoá bộ lọc</Button>} />}`.
- `actions.ts`: `'use server'`; `export async function saveEmail(email: string): Promise<string>` trả `email.trim()`.
- Vite: `RecordPage.tsx` dựng cùng bộ ở client (Timeline có `now` và Timeline không `now` y như trên), `record-main.tsx` `createRoot` trong `StrictMode` với `h2d-glass-ui/core.css` như `dates-main.tsx`.

- [ ] **Step 1: Viết kịch bản** trong `test-fixtures.mjs` (khuôn `checkDatesHtml`, `checkDates`):
  - `checkRecordHtml`: HTML có `class="flg-stat` và `1,28 tỷ ₫` và `0,4 điểm`; `<a href="/record/revenue"`; `<dl class="flg-description-list"` và `<dt class="flg-description-label" id="` … `Email`; `<ol` của "Hoạt động" có `Hôm nay` và `Cuộc gọi với Nguyễn Minh Anh` (mục viết ở server được Timeline đọc); `<ol` của "Nhật ký" có `14/11/2026` và không có `Hôm nay`; `role="img"` của Rating.
  - `checkRecord` (context `{ timezoneId: 'Asia/Ho_Chi_Minh' }`, `page.clock.setFixedTime(new Date('2026-11-14T05:00:00Z'))`, `listenForProblems`): chờ `[data-hydrated]` và `networkidle`; `waitUntil` nhãn đầu của "Nhật ký" là `Hôm nay`; "Hoạt động" có `Hôm nay`; bấm radio "4 out of 5 stars", "Send" → dòng `score=4`; "Reset", "Send" → không dòng nào bắt đầu `score=`; bấm "Sửa Email", điền `thuha@lumen.vn`, Enter → `<dd>` có `thuha@lumen.vn` và vùng live có `Đã lưu`; điền `zzz` vào "Filter Customer" → heading "Không có deal nào khớp", bấm "Xoá bộ lọc" → ba dòng lại hiện.
  - `testApp`: sau khối "Phase 7", `// Phase 8: the record page, in the HTML of the server and in the browser.` gom `checkRecordHtml` (khi `serverRendered`) và `checkRecord` với tiền tố `${label} record: `.

- [ ] **Step 2: Chạy, thấy fail.** Kiểm cổng rảnh rồi chạy bản sao đổi cổng:

```bash
for p in 5179 4179 3100 3101; do netstat -ano | grep -E "[:.]$p\s.*LISTENING" && echo "port $p is taken"; done
pnpm build
sed -e 's/4173/4179/g' -e 's/5173/5179/g' scripts/test-fixtures.mjs > scripts/test-fixtures.p8c.mjs
PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw node scripts/test-fixtures.p8c.mjs
rm scripts/test-fixtures.p8c.mjs
```

Expected: vòng `for` không in gì (có cổng bận thì dừng, báo controller, không kill); lần chạy FAIL với `vite (production) record: …` và `next (production) record: …` (trang `/record` chưa có: 404).

- [ ] **Step 3: Viết các trang** theo "Trang".

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2 (cùng kiểm cổng, cùng bản sao, xoá sau). Expected: `Fixtures OK: vite, next.`; `git status --short` không có `scripts/test-fixtures.p8c.mjs`.

- [ ] **Step 5: Commit**

```bash
git add fixtures/next-app/app/record fixtures/vite-app/record.html fixtures/vite-app/src/record-main.tsx fixtures/vite-app/src/RecordPage.tsx fixtures/vite-app/vite.config.ts scripts/test-fixtures.mjs
git commit -m "test(fixtures): the record page from a Server Component and on the client

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Docs chung, soát export, size-limit, README và changeset `0.7.0`

**Files:**
- Create: `.changeset/phase-8-record-page.md`
- Modify: `src/docs/GettingStarted.mdx` (cuối mục "Show data", trước dòng 540), `src/docs/Accessibility.mdx` (mục "The blocks of a record page"), `src/docs/Theming.mdx` (mục "Performance", dòng 92–96), `.size-limit.json`, `README.md`, `package.json` (`description`)

**Interfaces:**
- Consumes: Task 0–7.
- Produces: không gì mới.

- [ ] **Step 1: Soát export.** `src/index.ts` có `Timeline`, `TimelineItem`, `TimelineProps`, `TimelineItemProps`, `TimelineLabels`, `TimelineVariant`, `TimelineTone`, cùng các export của Plan A và B; không có `useNow`, `NOW_TICK_MS`, `relativeTime`, `relativeUnit`, `relativeTimeFormat`, `writtenOffset`, `wallClockAtOffset`, `groupItems`, `readTime`, `timeWords`, `dayOf`. Run: unit `src/index.test.ts src/components/timeline/Timeline.test-d.ts`. Expected: PASS.

- [ ] **Step 2: Docs** (gói tay ở 100 cột):
  - `GettingStarted.mdx`, câu cuối của "Show data": "A whole record page, a customer of a CRM and an employee of an HRM, put together from Stat, DescriptionList, InlineEdit, Timeline, Rating and EmptyState, is on [Examples/Record page](?path=/docs/examples-record-page--docs)."
  - `Accessibility.mdx`, sau gạch đầu dòng InlineEdit cuối: "- **Timeline is a list of lists, with no headings.** Each group is an item that holds its label and a list named by it, so a screen reader reads "Today, list, 2 items". An upcoming item says so before its title ("Upcoming: …"). The mark beside an item is hidden from screen readers, so the title must say what the icon says ("Email: …", "Lê Thu Hà added a note"). A time is a `<time>` whose `title` holds the full date and time. The dashed edge of an upcoming item is row 30 of the contrast table above, and the white icon on the `accent` tile of `cards` is row 4." Rồi một dòng: "The blocks together are on [Examples/Record page](?path=/docs/examples-record-page--docs)."
  - `Theming.mdx`, cuối "Performance": "Each card of a Timeline `cards`, each row of a List `cards` and the disc of an EmptyState `disc` is a layer of its own: use `rail` or `gutter` for a long timeline."

- [ ] **Step 3: size-limit.** Run: `pnpm build && pnpm exec size-limit --json`. Đặt `limit` = `Math.ceil(size × 1.1)` B cho "JS (all exports)", "CSS (styles.css)", "CSS (core.css)" (§8); "JS (DataGrid)", "CSS (data-grid.css)", "JS (Button)" giữ nguyên. Không dùng `pnpm size:record` (nó ghi lại cả sáu). Dự kiến: JS cả gói thêm khoảng 3–4 kB (khoảng 144–145 kB, dưới 154703 cũ), `core.css` thêm khoảng 1,4–2,0 kB (khoảng 21,9–22,5 kB: có thể vượt 22558 cũ, nên ghi lại là bắt buộc), `styles.css` cùng mức (dưới 27143). Ghi số trước (`size-before.json`) và sau của sáu mục vào ledger. Run: `pnpm size && pnpm check:package`. Expected: PASS.

- [ ] **Step 4: README và `package.json`** (Claude chốt 20): "52 accessible components" → "58" ở `README.md` dòng 7 và `description`; danh sách: **Forms** thêm `[Rating], [InlineEdit]`, **Data display** thêm `[Stat], [DescriptionList], [Timeline]`, **Feedback** thêm `[EmptyState]`, cùng sáu dòng liên kết `https://hunghdvn.github.io/h2d-glass-ui/?path=/docs/components-<tên thường>--docs` (`stat`, `emptystate`, `rating`, `descriptionlist`, `inlineedit`, `timeline`) đặt theo thứ tự của danh sách liên kết; dòng "Small" (dòng 45–46) lấy ba số của Step 3 ("JS (all exports)", "JS (DataGrid)", "CSS (styles.css)"), viết bằng kB = 1024 B và làm tròn xuống như dòng hiện có (110038 B là "107 kB").

- [ ] **Step 5: Changeset** `.changeset/phase-8-record-page.md`, đúng chữ này (trước đó kiểm `git log --no-merges --oneline a378608..HEAD -- src/components/data-grid src/components/progress`: sửa duy nhất cho hành vi đã phát hành ở 0.6.0 là `fc2462d8` cùng `2f81c55a`; thấy sửa khác thì thêm một dòng và ghi ledger):

```md
---
'h2d-glass-ui': minor
---

Phase 8 of the roadmap: the blocks of a record page.

- Stat: a number with a label, a change told in words and by an arrow (`delta`, `deltaFormat`, `goodDirection`), a comparison, a sparkline (`trend`), a progress bar, a loading state, and a card that can be a link or a button. It renders in a Server Component.
- EmptyState: a title, a description and actions for a place with nothing in it, as a glass disc (`variant="disc"`) or a compact row (`variant="row"`), in three sizes and two tones, with a heading level of your choice. It renders in a Server Component.
- Rating: stars that are native radios, with a preview under the pointer, half stars (`precision={0.5}`), a word for each level, Space on the chosen star to clear it, forms and Field, and a read-only image for an average such as 4.3.
- DescriptionList and DescriptionItem: a real `<dl>` of labels and values, with rules (`divided`) or bands (`inset`), and one to three columns that become one on a narrow list.
- InlineEdit: a value that becomes a field when it is pressed. Enter saves, Esc cancels, leaving saves; `onSave` may return a promise; `validate`; a textarea, or an editor of your own (Select, DatePicker, NumberInput, Combobox, TagInput). "Saved" shows for a second and is read out.
- Timeline and TimelineItem: activities on a rail (`rail`), beside a column of times (`gutter`) or as cards (`cards`); grouped by day or month with "Today" and "Yesterday", an upcoming group, times in the locale and zone you give or relative ("5 minutes ago"), and a place for a menu on each item. A Server Component can write the items.
- DataGrid: `empty`, your own content for a grid with no rows or none that match its filters, which the keyboard reaches.
- Progress: `valueText`, a value text that a Server Component can pass.
- Tokens: `--flg-text-lg` (1.25rem), `--flg-text-2xl` (1.75rem) and `--flg-rating-empty`.
- Docs: the page Examples/Record page, a customer of a CRM and an employee of an HRM built from these blocks.

One fix: in the batch mode of a DataGrid, a value of a new row that is cleared in one edit and set again in a later one keeps the type `initNewRow` gave it (a `Date` stays a `Date`).

No change breaks existing code.
```

- [ ] **Step 6: Chạy, thấy qua.** Run: `pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`; unit `src/docs src/index.test.ts`. Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add .changeset/phase-8-record-page.md src/docs/GettingStarted.mdx src/docs/Accessibility.mdx src/docs/Theming.mdx .size-limit.json README.md package.json
git commit -m "chore(release): the 0.7.0 changeset, size limits, README and docs notes for phase 8

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/components/timeline src/components/inline-edit src/components/description-list src/components/data-grid src/internal src/styles src/docs src/index.test.ts`; `unit-react18` với cùng các thư mục trừ `src/index.test.ts src/docs src/styles`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm check:docs-tables && pnpm size`
5. Sáu lần chạy story của `src/components/timeline`, `src/components/inline-edit`, `src/components/description-list`, và của `src/docs/RecordPageExample.stories.tsx`.
6. Fixtures: Task 7 Step 2 (kiểm cổng, bản sao, xoá).
7. `git diff --numstat "$(git merge-base HEAD main)" --` mọi file test có sẵn: cột xoá 0, trừ `src/index.test.ts`.

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver: Timeline đọc "Today, list"; chữ "Upcoming:"; trang Record page) ghi "chưa kiểm tra" cho mô tả PR, trừ khi chủ dự án làm. Mô tả PR nêu: Task 0 (món lấy, món để lại, Claude chốt 1–4), Claude chốt 5, 7, 8, 10, 14, 15, 18, 20 của plan, lệch mockup ở "Đọc mockup", số tăng của sáu mục size-limit, bảng §4.9 vẫn 1–46 với nhãn mới. Rồi hỏi chủ dự án có push không.

Khi chủ dự án nói push (không phải bước của plan), chạy lần thứ nhất, **chỉ Timeline**:

```bash
gh workflow run visual-update.yml --ref feat/phase-8-plan-c -f stories="components-timeline--timeline-rail|components-timeline--timeline-rail-states|components-timeline--timeline-rail-narrow|components-timeline--timeline-gutter|components-timeline--timeline-gutter-states|components-timeline--timeline-gutter-narrow|components-timeline--timeline-cards|components-timeline--timeline-cards-states|components-timeline--timeline-cards-narrow|components-timeline--timeline-options"
```

Lần chạy đó phải ghi đúng 80 ảnh mới (mười story × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors`). Mỗi ảnh `normal` được so với mockup trước khi mở PR: `TimelineRail`, `TimelineRailStates`, `TimelineRailNarrow` với TL1 (a), (c) + (b), (d); `TimelineGutter*` với TL2; `TimelineCards*` với TL3; `TimelineOptions` theo §4.3 ngoài mockup. Lệch đã biết ở "Đọc mockup". Job visual của CI trên PR phải xanh cho mọi ảnh có sẵn (Task 0 không đổi CSS; `preferences.css` chỉ thêm quy tắc Timeline): một ảnh cũ đổi nghĩa là CSS mới đổi pixel ngoài phần của mình: dừng, tìm nguyên nhân.

**Ba story Record page chờ chủ dự án** (spec §8; bước của Claude, không phải của implementer): Claude chụp `RecordPageCrm`, `RecordPageHrm`, `RecordPagePhone` ở light và dark từ `storybook-static` (một server tĩnh `node:http` viết ở thư mục nháp, trên một cổng rảnh ngoài 5173, 4173, 5174, 4174; Playwright Chromium với `PLAYWRIGHT_BROWSERS_PATH` ở trên, chụp `[data-testid="flg-stage"]` ở viewport của tag), lưu ảnh ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8c/record-shots/`, đăng một trang quyết định có sáu ảnh và các điểm Claude chốt của bố cục, rồi sửa bố cục theo nhận xét của chủ dự án (sửa thì chạy lại Task 6 Step 5). Chỉ sau đó mới chạy:

```bash
gh workflow run visual-update.yml --ref feat/phase-8-plan-c -f stories="examples-record-page--record-page-crm|examples-record-page--record-page-hrm|examples-record-page--record-page-phone"
```

Lần này ghi đúng 24 ảnh mới, và mỗi ảnh `normal` được so với ảnh chủ dự án đã xem.
