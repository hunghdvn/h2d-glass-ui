# h2d-glass-ui giai đoạn 8, Plan B: Task 0, `editor-keys` và `useFocusLeave`, máy trạng thái của InlineEdit, DescriptionList (P1, P3), InlineEdit (E2): kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Làm xong các món Plan A để lại, rồi giao hai khối của trang hồ sơ: `DescriptionList` cùng `DescriptionItem` (`divided` P1 mặc định, `inset` P3, client) và `InlineEdit` (E2, trên P1 và P3, client), cùng hai primitive `editor-keys.ts` (dời từ grid) và `use-focus-leave.ts`, máy trạng thái thuần của InlineEdit, CSS, quy tắc chế độ ưu tiên, dòng tương phản 44 và 45, story, trang MDX, export và ngưỡng size-limit.

**Architecture:** DescriptionList là `<dl>` thật với mỗi cặp bọc trong `<div>`; nó không đọc con: `DescriptionItem` lấy `labels` của list qua context và cấp context `{ labelId, empty }` cho con (InlineEdit lấy tên và chữ "rỗng" từ đó); cột, một cột khi hẹp và đường kẻ của P1 chỉ là CSS (container query trên gốc, bộ chọn anh em). InlineEdit chạy trên reducer thuần `inline-edit/inline-edit-state.ts` (`idle` → `editing` → `saving`, cùng `planCommit` và `sameValue`), bắt phím ở gốc theo quy tắc chung của `src/internal/editor-keys.ts` (grid dùng lại, cùng hành vi), coi "rời khỏi" là `focusout` ra ngoài gốc theo DOM qua `useFocusLeave` (popup của trình sửa nằm trong gốc dù ở top layer), đọc kết quả qua `useAnnounce`, và vẽ giây "đã lưu" bằng `data-saved` cùng một thuộc tính tuỳ biến nội bộ để khối giảm chuyển động bỏ dải chớp bằng đúng một quy tắc.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, Vitest 5 (jsdom; Storybook 10.6 browser mode, Playwright 1.63), Lightning CSS, size-limit 14.1. Không thêm dependency.

**Spec:** `docs/superpowers/specs/2026-12-05-h2d-glass-ui-phase-8-design.md` (cùng `.superpowers/spec/decisions.md`, "Claude chốt sau mockup", điểm DescriptionList 1–10):
- Task 0: brief Plan B "Task 0" (mục 2, 3; mục 1 đã bỏ theo controller); ledger `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8a/progress.md` (các dòng "minor (deferred)" của Task 7, Task 9 và dòng "Parked … F8 comment lines").
- Task 1: §3.7 "Phím"; §5 `editor-keys.ts` và "`data-grid/hooks/edit-keys.ts` (B)"; §7 lớp 1 `editor-keys.ts`; §9 mục 2.
- Task 2: §3.7 "Rời khỏi"; §5 `use-focus-leave.ts`; §10 dòng 1.
- Task 3: §3.7 bảng trạng thái, "So không đổi", `validate`, "Giá trị đổi từ bên ngoài", `readOnly`; §5 `inline-edit-state.ts`; §7 lớp 1 `inline-edit-state.ts`.
- Task 4: §3.1, §3.3, §3.8 (DescriptionList); §5 cảnh báo DescriptionList và chung; §6.3 `DescriptionList`, `DescriptionItem`; §7 lớp 1 (component), test kiểu, `check:use-client`, `check:rsc`, `src/index.test.ts`.
- Task 5: §3.10 (DescriptionList); §4.3 "DescriptionList `divided` (P1)", "`inset` (P3)", `size="sm"`; §4.4 dòng 44 và dòng 6, 29 (phần DescriptionList); §4.5 DescriptionList; §7 lớp 2, 3, 5 (`DescriptionListDivided`, `DescriptionListInset`, `DescriptionListOptions`), `check:dist-css`; §8 `DescriptionList.mdx`; §10 (bộ chọn anh em, container co về 0).
- Task 6: §3.7 (toàn bộ); §3.8 (InlineEdit); §5 cảnh báo InlineEdit; §6.3 `InlineEdit`; §7 lớp 1 (InlineEdit), test kiểu, `check:rsc`; §10 (lưu bất đồng bộ chạy đua).
- Task 7: §3.9 (InlineEdit); §4.2 (dải P3, dải chớp); §4.3 "InlineEdit (E2), trên `divided`", "InlineEdit trên `inset`"; §4.4 dòng 45 và dòng 2, 6, 12, 29, 32, 37 (phần InlineEdit); §4.5 InlineEdit; §4.6 (Plan B); §7 lớp 2, 3, 5 (sáu story InlineEdit, `InlineEditSavedKeyboard`); §8 `InlineEdit.mdx`; §10 (ảnh "đã lưu").
- Task 8: §8 Accessibility, Theming, `size-limit`; §6.1 (kiểu export); §9.

**Chia task:** đúng khuôn brief (0–8). Ba chỗ chỉnh từ code:
- Export từ gốc gói, mục của `src/index.test.ts`, `check:use-client` và ca `check:rsc` đi với task hành vi của component (Task 4, Task 6): tsdown chỉ dựng `dist/components/<x>/` cho component được export từ gốc, nên mỗi commit qua `check:rsc` (bài học P11 của Plan A). Test kiểu cũng ở đó.
- `holdTimeouts` của `.storybook/clock.ts` (giữ timer của giây "đã lưu" khi chụp, Claude chốt 12) ở Task 7, nơi duy nhất dùng nó.
- Task 8 chỉ còn Accessibility, Theming, size-limit, `check:package` và một lượt soát export.

**Claude chốt khi viết plan (ngoài spec hay chi tiết hoá spec; chủ dự án duyệt khi xem plan):**
1. **`escapeIsEditors(target, root)`** = `target` nằm trong `[aria-expanded="true"]` (ở đâu cũng được, như grid vẫn đọc) **hoặc** trong một phần tử của `POPUP_SELECTOR` (`[popover]`, `dialog`) mà `root` chứa. "`:popover-open`, `dialog[open]`" của spec đọc là "popup đang mở": phần tử có focus chỉ có thể nằm trong popup đang mở, và jsdom không khớp `:popover-open` trong `closest`. Grid gọi `escapeIsEditors(target, cell)` ở `cellKeys` và `editKeys`; hành vi không đổi vì phím từ popup không bao giờ tới `editKeys` (`isOwn` của `grid-dom.ts`). `widgetKeys` (`grid-keys.ts`) và `EditForm.tsx` giữ quy tắc riêng (§5 chỉ nêu `edit-keys.ts`).
2. **Phím của InlineEdit bỏ qua** sự kiện `defaultPrevented`, phím của IME (`isComposing`), và phím đến từ một popup (`POPUP_SELECTOR`) nằm trong gốc (Enter lẫn Esc là của popup, như `isOwn` của grid).
3. **Phím lưu:** Ctrl/⌘+Enter (`ctrlKey || metaKey`, không Alt, không Shift) lưu từ mọi trình sửa trừ control đang mở popup; Enter trần lưu khi `savesOnEnter(target)`. Enter giữ (`repeat`) bị `preventDefault` và không lưu; Enter giữ trên nút sửa bị `preventDefault` (không mở lại trình sửa vừa đóng). Đang lưu: Enter bị `preventDefault` (form bao ngoài không gửi), Esc không làm gì. Enter nào lưu cũng `preventDefault` (chặn gửi form ngầm).
4. **"Không đổi" xét trước `validate`,** so bản nháp với `start` (bản nháp lúc vào sửa): mở rồi rời hay Enter mà chưa sửa gì thì đóng, không lời báo, không `onSave`, cả khi giá trị cũ sai `validate` (RF1). Trình sửa `'text'`/`'textarea'` bắt đầu từ `value == null ? '' : String(value)`.
5. **`validate` throw:** `devWarn('<InlineEdit> validate threw; the value is not saved.')`, ở lại `editing` với lời báo thất bại (`error.message` khác rỗng hay `labels.saveFailed`), đọc qua vùng live, không `aria-invalid`, không gọi `onSave`.
6. **`onSave` không phải hàm:** `devWarn('<InlineEdit> onSave is not a function; nothing is saved.')`, lần lưu đóng như "không đổi".
7. **Focus theo nguyên nhân** (`'key'` | `'api'` | `'leave'`): sau khi lưu xong, "không đổi" hay huỷ, focus về nút sửa chỉ khi nguyên nhân không phải `'leave'` **và** focus đang trong gốc hay ở `<body>`; sau thất bại (kể cả `validate` throw), focus về phần tử focus được đầu tiên của trình sửa khi focus đang trong gốc hay ở `<body>`.
8. **Pha được giữ thêm trong một ref ghi đồng bộ** (`phaseRef`), nên lần lưu thứ hai trong cùng một sự kiện (DatePicker ghi ngày gõ tay khi Enter rồi Enter nổi bọt tới gốc) không làm gì (RF5).
9. **Giây "đã lưu":** `data-saved="shown"` trong `SAVED_MS = 1000` (export từ `InlineEdit.tsx`, không từ gốc gói), rồi `"fading"` trong `transitionDuration` tính được của `.flg-inline-edit-saved` (đọc `getComputedStyle`; `''` của jsdom và `0s` của giảm chuyển động là 0), rồi gỡ. Lần sửa mới hay unmount xoá timer.
10. **Thuộc tính tuỳ biến nội bộ** (không phải token, §4.2 "Màu mới không thành token"): `--flg-inline-edit-flash` = `color-mix(in srgb, var(--flg-success) var(--flg-status-bg-alpha), transparent)`, đặt trên hàng đang hiện dải chớp (mục có InlineEdit `[data-saved='shown']`, hay chính gốc InlineEdit); dải `::before` của P1, dải của gốc đứng riêng và nền mục P3 đọc nó với giá trị dự phòng. Quy tắc duy nhất của khối giảm chuyển động: `.flg-description-item, .flg-inline-edit { --flg-inline-edit-flash: initial; }`. Mờ dần là `transition` của `background-color` và `opacity` chỉ trên `[data-saved='fading']` (`shown` hiện ngay). Dải P3 là `--flg-description-band` trên list `inset`; đệm dọc của `divided` là `--flg-description-pad-y` (9px; 6px ở `sm`; 4px ở hàng có InlineEdit).
11. **Chỗ của "✓ Saved":** trong `@media (hover: hover)`, khi có `data-saved`, nút sửa không `:focus` và hàng không dưới con trỏ thì `position: absolute` ở cuối gốc (vẫn `opacity: 0`, vẫn trong thứ tự Tab); gốc `position: relative; isolation: isolate`. Dải của gốc đứng riêng là `.flg-inline-edit:not(.flg-description-value > *)::before`. Màu của nút (`--flg-text-muted`) viết `.flg-inline-edit-button[data-variant='ghost']` (0,2,0), sau `button.css`, để thắng `.flg-button[data-variant='ghost']`.
12. **Chụp giây "đã lưu" bằng cách giữ timer ở story**, không bằng `page.clock` của harness: `holdTimeouts(delay)` trong `.storybook/clock.ts` thay `setTimeout`/`clearTimeout` cho các lời gọi có đúng `delay` sau khi `arm()`, giữ chúng tới `release()`. Lý do: một story có nhiều hàng vừa lưu (`InlineEditInset`), assert của story `no-visual` không phụ thuộc tải của CI, có tiền lệ (`onClock`, `onPlatform`), harness không đổi; đồng hồ của harness chỉ cho một lần lưu mỗi story và đụng với trình sửa đang mở. Mọi `waitFor` trong story đã `arm()` truyền `{ timeout: 3000 }` (mặc định của testing-library là 1000 ms, sẽ bị giữ).
13. **`columns={3}`** là `repeat(6, minmax(0, 1fr))`, mục `span 2` (từ 720px), `span 3` (480–719px), cả hàng (dưới 480px), vì container không đổi được lưới của chính nó; với khoảng cột `g` các cột hiện ra rộng đúng như lưới ba hay hai cột thật. Mọi quy tắc `grid-column` dùng bộ chọn `.flg-description-list[data-columns] > .flg-description-item…` và đứng theo thứ tự: số cột, các khoảng, `span`, hẹp.
14. **Hàng đầu và hàng sau `span`** (P1): hàng đầu `border-top-width: 0; padding-top: calc(var(--flg-description-pad-y) - 1px)` (8px; 3px ở hàng có InlineEdit; 5px ở `sm`, ngoài spec); mục `span` không phải mục cuối `border-bottom: 1px solid var(--flg-control-border)`; hàng ngay sau nó chỉ `border-top-width: 0` (giữ đệm 9px, cùng nhịp với một đường kẻ). Bộ chọn ở Task 5.
15. **Chữ "rỗng" của InlineEdit:** `labels.empty` của chính nó, không thì `labels.empty` của DescriptionList qua context của mục, không thì "—". Context của mục là `{ labelId, empty }`; `useDescriptionItem()` export từ `DescriptionList.tsx`, không từ gốc gói.
16. **Bấm vùng giá trị** vào sửa trừ khi `takesOwnPress(event)` (danh sách control của lib) hay có vùng chữ bôi đen (`getSelection()` không thu gọn, neo trong vùng giá trị). Cần `eslint-disable-next-line` cho `jsx-a11y/click-events-have-key-events` và `jsx-a11y/no-static-element-interactions` với lý do "the keyboard uses the edit button".
17. **Trình sửa nằm dưới `FieldContext.Provider value={null}`:** một Field bao ngoài không đặt tên, id hay `aria-invalid` cho nó (InlineEdit có tên riêng, §6.3).
18. **Props của hàm render:** `aria-labelledby` (id của tên) có khi có tên; `InlineEditEditorProps` không có `aria-label` (controller chốt khi duyệt plan, spec §6.3 sửa theo): tên luôn đến qua `aria-labelledby`, kể cả khi tên là `aria-label` của InlineEdit (id của `span[hidden]`). Docs và story bóc `commit`, `cancel`, `onValueChange` ra trước khi rải props: ví dụ của spec §6.3 rải cả `cancel` vào DatePicker, nó rơi xuống `<input>` và React cảnh báo.
19. **Spinner trong gợi ý** có `aria-hidden` (chữ "Saving…" đã nằm trong mô tả của trình sửa; `role="status"` của Spinner sẽ đọc lần nữa).
20. **`useRequireName` chỉ khi sửa được,** với `otherName: { description: 'put it in a DescriptionItem', given: () => item !== null }`. Lời: `<InlineEdit> needs a name: put it in a DescriptionItem, or pass aria-label or aria-labelledby.`
21. **`aria-label`, `aria-labelledby`, `aria-describedby` của InlineEdit không rơi xuống `<div>` gốc:** hai cái đầu là tên (§6.3); `aria-describedby` của ứng dụng đi tới nút sửa và trình sửa (sau lời báo và gợi ý).
22. **`readOnly`/`disabled` thành `true`:** đang `editing` → `idle`, bỏ bản nháp; đang `saving` → không đổi (kết quả về trước; thất bại thì về `editing` rồi lập tức `idle`).
23. **Mockup E2 (d) chụp không có vòng focus** (một trang chỉ có một focus; (g) giữ vòng của nó). Story có Kbd `mod` chạy với `onPlatform('other')` để gợi ý là "Ctrl".
24. **Lời cảnh báo dev** (mẫu `<Component> … ; … is used.`):
    - `"<DescriptionList> variant is 'divided' or 'inset'; 'divided' is used."`
    - `"<DescriptionList> layout is 'horizontal' or 'vertical'; 'horizontal' is used."`
    - `'<DescriptionList> columns is 1, 2 or 3; 1 is used.'`
    - `"<DescriptionList> size is 'sm' or 'md'; 'md' is used."`
    - `'<DescriptionItem> must be inside a DescriptionList: a <dt> outside a <dl> is not valid HTML.'`
    - `"<InlineEdit> editor is 'text', 'textarea' or a function; 'text' is used."`
    - `"<InlineEdit> editor 'text' and 'textarea' edit a string; the value is written with String() and saved as a string."` (không với `null`/`undefined`)
    - cùng lời của mục 5, 6, 20.

**Đọc mockup (đã kiểm, `.superpowers/mockups/pages/phase-8-fields.src.html`, ảnh `p1.png`, `p3.png`, `e2.png`):**
- P1, P3: hàng `display: grid; grid-template-columns: 650px 360px; gap: 24px; align-items: start`. Cột 1: (a) rồi (c), cách 16px; cột 2: (b). (a) Card 650px "Thông tin nhân sự", `columns={2}`: Mã NV "NV-0142"; Họ và tên "Lê Thu Hà"; Email `thuha@lumen.vn` (liên kết `mailto:`); Điện thoại "0912 384 551"; Phòng ban "Kinh doanh"; Chức danh "Trưởng nhóm"; Ngày vào làm "03/03/2021"; Quản lý trực tiếp: Avatar `sm` "TB" + "Trần Quốc Bảo" (markup của story: `span` `display: inline-flex; align-items: center; gap: 8px; vertical-align: top`, Avatar `margin: -2.625px 0`); Địa chỉ (`span`) "12 Nguyễn Huệ, Phường Bến Nghé, Quận 1, TP. Hồ Chí Minh"; Ghi chú rỗng ("—"). (c) Card "Công việc", `layout="vertical"` `columns={2}`: Mã NV, Phòng ban, Chức danh, Ngày vào làm. (b) Card 360px, cùng nội dung (a); mockup ghi `data-cols="1"`, story dùng `columns={2}` để chứng minh quy tắc hẹp (`<dl>` 324px).
- E2: lưới mockup 3 × 436px khoảng 12px. Mỗi "lát" là `Surface` đệm `4px 18px` chứa một DescriptionList `divided` một cột. (a) Card 436px "Nguyễn Minh Anh" / "Liên hệ · Công ty TNHH An Phát": Email `minhanh@anphat.vn` (liên kết); Điện thoại "0903 412 785" (liên kết `tel:`); Giai đoạn Badge `accent` "Đàm phán" (Select: Tiềm năng, Tiếp cận, Đàm phán, Chốt); Chủ sở hữu chỉ đọc (Avatar "TB" + "Trần Quốc Bảo"); Ngày sinh nhật rỗng, lời mời "Thêm ngày sinh nhật"; Ghi chú "Ưu tiên gọi buổi sáng. Quyết định cuối do giám đốc tài chính." (h) lát Ngày sinh nhật. (i) lát Chủ sở hữu, con trỏ trên hàng (không có dải). (b) lát Email, con trỏ trên hàng. (c) lát Điện thoại, focus bàn phím trên nút sửa. (d) lát Email đang sửa "minhanh@anphat", lỗi "Email không hợp lệ". (f) lát Điện thoại đang lưu "0903 412 786", "Đang lưu…". (e) lát ba hàng (Giai đoạn đang sửa với Select mở, "Đàm phán" đã chọn, "Chốt" được tô; Chủ sở hữu; Ngày sinh nhật), `padding-bottom: 64px` giữ chỗ cho danh sách. (g) lát Ghi chú, textarea "Ưu tiên gọi buổi sáng. Quyết định cuối do giám đốc tài chính. Gửi báo giá trước thứ Hai.", lời báo "Không lưu được. Thử lại.", gợi ý "Ctrl" "Enter" để lưu · "Esc" để huỷ. (j) lát Điện thoại "0903 412 786" vừa lưu: dải chớp, "✓ Đã lưu" ở cuối hàng.
- Lệch mockup đã duyệt (spec §1, §4.3): hàng đầu của hàng có InlineEdit ngắn hơn mockup E 2px; cột nhãn 112px (mockup E 104px). Lệch của cách chụp: (d) không vòng focus (Claude chốt 23); (e) lát của mockup bỏ `backdrop-filter` vì danh sách của nó là `absolute` trong lát, còn danh sách thật ở top layer nên lát giữ kính; trigger của Select có focus và vòng của nó theo `:focus-visible` của engine (mockup không vẽ); con trỏ vẽ trong mockup (`mk-cur`) không có trong ảnh. Ghi các điểm này vào ledger để so ảnh.
- Không story mới nào gắn `reduced-motion`, nên 9 story giao diện × 8 = 72 ảnh như §7.

## Global Constraints

- Nhánh `feat/phase-8-plan-b` ở worktree `D:/Repositories/h2d-phase-8-spec`, từ main `5d44d9e` (Plan A = PR #61, `stories` của visual-update = PR #62), rebase lên bản sửa nhãn của Rating (PR riêng lên main, trước Task 0). Mọi so sánh "trước Plan B" dùng `"$(git merge-base HEAD main)"`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8b/progress.md` (checkout chính, không chỉ trong worktree).
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`. Không dependency mới dưới bất kỳ dạng nào, không cài gì ngoài `pnpm install`.
- Theme mặc định đúng tuyệt đối P1, P3, E2 (CSS `mk-` của `[data-choice=p1|p3|e2]`, `.mk-dl`, `.mk-p1`, `.mk-p3`, `.mk-iedl`, `.mk-ie*`, `.mk-pen*`, `.mk-band`, `.mk-flash`, `.mk-saved`, `.mk-hint`, `.mk-add`, ở cả light và dark). Lệch đã duyệt: mục "Đọc mockup". Chỗ thiếu tương phản duy nhất của Plan B là dòng **44** và **45** của §4.9 (đã duyệt 2026-12-05).
- Không token mới. Dải P3 và dải chớp là thuộc tính tuỳ biến nội bộ (Claude chốt 10); không đổi token đã duyệt.
- Không hỗ trợ viết từ phải sang trái.
- CSS mới vào `core.css` (`description-list.css`, `inline-edit.css`, quy tắc trong `preferences.css`). `preferences.css` là lớp `flg.preferences`, đứng sau `flg.components`: quy tắc ở đó thắng bất kể độ cụ thể, không nâng độ cụ thể để thắng.
- `DescriptionList.tsx`, `InlineEdit.tsx` có `'use client'`; `editor-keys.ts`, `inline-edit-state.ts` là hàm thuần.
- Dùng sai thì `devWarn`, không bao giờ throw; lời không chứa giá trị; chữ đúng Claude chốt 24. Lời cũ không đổi một chữ. Mọi file test có assert cảnh báo gọi `resetDevWarnings()` trong `beforeEach`.
- Không đổi: `Card`, `Field`, `Input`, `Textarea`, `Select`, `DatePicker`, `Kbd`, `Badge`, `Avatar`, `Button`, `IconButton`, `Spinner`, `Surface`. DataGrid: hành vi, DOM và ảnh chuẩn như cũ (Task 0 chỉ sửa ô trống khi nội dung `empty` rút đi; Task 1 không đổi hành vi). Rating: chỉ `handleKeyDown` của `Rating.tsx` (Task 0); không đụng `rating.css`, `Rating.stories.tsx`.
- Test có sẵn chỉ được thêm, không sửa dòng nào, trừ `src/docs/ExceptionTable.test.tsx` (số dòng, dòng 44, 45, chỉ số của dòng 46) và danh sách của `src/index.test.ts`. Kiểm bằng `git diff --numstat "$(git merge-base HEAD main)" --` (cột xoá bằng 0).
- Chữ trong repo bằng tiếng Anh, chú thích gói ở 100 cột; ledger tiếng Việt; chữ mặc định tiếng Anh, ghi đè qua `labels`.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi cùng lệnh với `--project unit-react18` (chỉ nhận `*.test.tsx`); script: `--project scripts`.
- Story: một thư mục, một project, một trình duyệt mỗi lần: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw pnpm vitest run --project storybook-light --browser=chromium <thư mục>`, rồi `firefox`, `webkit`, rồi ba lần với `storybook-dark` ("sáu lần chạy story"). Không chạy cả bộ; không cài trình duyệt.
- Mọi assert trong play của story giao diện đúng ở cả bốn chế độ harness chụp (`normal`, `solid`, `contrast-more`, `forced-colors`): nền dải và `box-shadow` chỉ assert trong story `no-visual`. Không ghim bề rộng phụ thuộc font. Play không điều hướng trang: bấm liên kết thì assert bằng một click guard (`preventDefault` trong listener của story).
- Vùng bấm hay dải mới: không gì được định vị hay có hiệu ứng nằm trên vùng bấm (dải `::before` có `z-index: -1` và `pointer-events: none`).
- Không fixtures (Plan C). Không `pnpm test:fixtures`; không dùng hay kill cổng 5173, 4173, 5174, 4174.
- Không ghi ảnh chuẩn ở máy, không chạy vitest với `-u`. Ảnh chuẩn do `gh workflow run visual-update.yml` tạo sau khi chủ dự án nói push.
- Được chạy: `typecheck`, `lint`, `format:check`, `build`, `build-storybook`, `check:dist-css`, `check:use-client`, `check:rsc`, `check:contrast`, `check:docs-tables`; `pnpm size` và `pnpm check:package` ở Task 8.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push, không PR, không changeset (changeset `0.7.0` là của Plan C).

## Review Focus

1. **Giá trị chưa sửa mà sai `validate`** (dữ liệu cũ, như email "not-an-email" nhập từ hệ thống khác), mở rồi Enter hay rời đi: đóng như "không đổi", không lời báo, không `onSave`, focus theo quy tắc thường (Task 3, Task 6, RF1).
2. **Giá trị dài không ngắt** (email, URL) trong `<dl>` 324px (P1, P3, InlineEdit đứng riêng): chữ xuống dòng, thẻ không cuộn ngang, nút sửa vẫn trong hàng (Task 5, Task 7, RF2).
3. **Giá trị rỗng:** `DescriptionItem` với `null`, `undefined`, `false`, `''`, `[]` hiện "—" (hay `labels.empty`); `0` hiện "0"; InlineEdit với `0` hiện "0" chứ không phải lời mời, với `[]` là rỗng (Task 4, Task 6, RF3).
4. **`onSave` xong sau khi InlineEdit bị gỡ, hay sau khi prop `value` đổi:** sau khi gỡ không có cảnh báo React, không đọc, không focus; sau khi `value` đổi, về `idle` hiện giá trị mới của prop (Task 6, RF4).
5. **Một Enter được hai nơi thấy** (trình sửa tự lưu khi Enter như DatePicker, Enter giữ, InlineEdit trong `<form>`): đúng một `onSave`, không mở lại trình sửa, form không gửi (Task 6, Task 7, RF5).

---

### Chuẩn bị (trước Task 0)

- [ ] Kiểm nhánh có bản sửa nhãn của Rating (`git log --oneline main -5` có PR đó và `git merge-base HEAD main` là đầu main); chưa có thì dừng, báo controller. Tạo ledger `D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8b/progress.md`. `pnpm install` nếu `node_modules` cũ; `pnpm build`; rồi `pnpm exec size-limit --json > D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8b/size-before.json` (đo ở `5d44d9e` lúc viết plan: all exports 138146, DataGrid 110130, styles.css 23588, core.css 19396, data-grid.css 5483, Button 1359) và `sha256sum dist/styles.css dist/core.css dist/data-grid.css > D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8b/css-before.sha256`.

### Task 0: Các món Plan A để lại

**Files:**
- Modify (chỉ chú thích): `src/components/data-grid/grid-dom.ts:190`, `src/components/data-grid/hooks/grid-keys.ts:35,238`, `src/components/data-grid/hooks/grid-place.ts:9,60,104`, `src/components/data-grid/hooks/grid-pointer.ts:64`, `src/components/data-grid/hooks/use-editing.ts:199-200,353`, `src/components/data-grid/hooks/use-release-controls.ts:13`, `src/components/data-grid/types.ts:955-956`, `src/components/data-grid/DataGridFiltering.stories.tsx:2589,2689-2691,2713`, `src/styles/preferences.css:936-937,950-951,958-964,1198,1210-1212`
- Modify: `src/components/data-grid/parts/EmptyRow.tsx`, `src/components/data-grid/hooks/use-grid-keyboard.ts`, `src/components/rating/Rating.tsx` (chỉ `handleKeyDown`)
- Test: `src/components/data-grid/DataGrid.empty.test.tsx`, `src/components/rating/Rating.test.tsx`

**Interfaces:**
- Consumes: `giveBackFocus`, `focusActive` (có sẵn trong `use-grid-keyboard.ts`); `clear(step)` của `Rating.tsx`.
- Produces: không gì mới cho task sau.

**Món lấy và lý do** (từ ledger Plan A):
- **Lấy:** (a) chú thích quá 100 cột của đợt sửa (dòng "Parked … F8"); (b) focus kẹt khi ô trống đổi từ nội dung `empty` về chữ `noData` mặc định lúc đang có focus (Task 7 mục 3: người dùng gặp được: Tab không còn ra khỏi ô); (c) Space giữ sau khi bỏ chấm chọn lại sao (Task 9: người dùng gặp được); hai test chốt chặn vài dòng: focus sau `clear()` gọi từ control của ô `empty` (Task 7 mục 4), `FormData` và thuộc tính `form` của input ẩn của Rating chỉ đọc (Task 9).
- **Để lại:** `deltaFormat` trả không phải chuỗi (TypeScript cấm); cảnh báo `renderLink` hai lần (như ListItem); nút không có `progress.label`; `StatKeyboardRing` dùng click listener; assert forced colors trong play (ảnh chuẩn phủ); ca âm của bóng EmptyState; `toHaveBeenCalledExactlyOnceWith` dễ vỡ dưới StrictMode; vòng Shift+Tab; bấm ô ngoài control; control được thả khi dòng thành ô trống; assert không nhãn ở play `DataGridEmpty`; `fillOf(NaN)`; `ratingSteps` với `max` không nguyên. Chỉ là thiếu test hay đã có cảnh báo và giới hạn kiểu. Các món của Stat.mdx, Accessibility đã sửa ở F3, F5 và đợt review #61.

- [ ] **Step 1: Gói lại chú thích** ở các dòng trên (chỉ chú thích, ≤ 100 cột, chữ không đổi; `*` và `//` giữ thụt lề; khối CSS giữ thụt lề của dòng nối). Chú thích quá 100 cột khác của Plan A (Stat, EmptyState, Progress, `scripts/`, và Rating mà controller dặn không đụng) để nguyên: ngoài phạm vi brief.

- [ ] **Step 2: Chứng minh chỉ đổi chú thích.** Run: `pnpm build && sha256sum -c D:/Repositories/glassmorphism-ui/.superpowers/phase-8/p8b/css-before.sha256` (Expected: ba `OK`); `git diff -U0 -- src/components/data-grid | grep -E '^[-+][^-+]' | grep -vE '^[-+]\s*(\*|//|/\*)'` (Expected: không dòng nào); `git diff -U0 -- src/components/data-grid src/styles/preferences.css | grep -E '^\+' | awk 'length($0) > 101'` (Expected: không dòng nào); `pnpm typecheck && pnpm lint && pnpm format:check` (Expected: PASS).

- [ ] **Step 3: Commit**

```bash
git add src/components/data-grid/grid-dom.ts src/components/data-grid/hooks/grid-keys.ts src/components/data-grid/hooks/grid-place.ts src/components/data-grid/hooks/grid-pointer.ts src/components/data-grid/hooks/use-editing.ts src/components/data-grid/hooks/use-release-controls.ts src/components/data-grid/types.ts src/components/data-grid/DataGridFiltering.stories.tsx src/styles/preferences.css
git commit -m "style: wrap the comments of phase 8 plan A's fixes at 100 columns

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

- [ ] **Step 4: Viết test ô trống** (`DataGrid.empty.test.tsx`, helper có sẵn `Orders`, `grid`, `stops`, `head`, `press`, `cell`, `NONE`, `CONTROLS`):

```tsx
describe('the empty cell when the content of empty goes away while it has the focus', () => {
  it('gives the focus to the title of its column, not to a cell that is no place any more', () => {
    const { rerender } = render(<Orders data={[]} empty={CONTROLS} />);
    act(() => head('Customer').focus());
    press(head('Customer'), 'ArrowDown');
    expect(document.activeElement).toBe(cell());
    rerender(<Orders data={[]} />);
    expect(grid().querySelector('.flg-data-grid-empty-content')).not.toHaveAttribute('data-custom');
    expect(document.activeElement).toBe(head('Customer'));
    expect(stops()).toEqual([head('Customer')]);
  });

  it('keeps the focus in the grid when a control of the content clears the filter', () => {
    render(
      <Orders
        defaultFilter={NONE}
        empty={(reason, clear) => reason === 'noMatches' && <button onClick={clear}>Show all</button>}
      />,
    );
    act(() => head('Customer').focus());
    press(head('Customer'), 'ArrowDown');
    press(cell(), 'Enter');
    const showAll = screen.getByRole('button', { name: 'Show all' });
    expect(showAll).toHaveFocus();
    act(() => showAll.click());
    expect(grid().querySelectorAll('tbody > tr.flg-data-grid-row')).toHaveLength(12);
    expect(grid().contains(document.activeElement)).toBe(true);
    expect(stops()).toEqual([document.activeElement]);
  });
});
```

- [ ] **Step 5: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/components/data-grid/DataGrid.empty.test.tsx`. Expected: test đầu FAIL (`activeElement` là `<td>` không còn `tabindex`); test thứ hai PASS (chốt chặn; `windowDrawn` đã trả focus khi danh sách dòng đổi). Nếu test thứ hai FAIL với focus ở `<body>`, Step 6 sửa luôn nó.

- [ ] **Step 6: Sửa.** `EmptyRow.tsx`: `<tr>` của nhánh nội dung `empty` có `key="custom"` (nhánh mặc định không đổi), nên React gỡ ô có focus thay vì dùng lại nó. `use-grid-keyboard.ts`: một `useIsoLayoutEffect` khai báo sau các effect ghi `latest`, phụ thuộc `[emptyCell]`, gọi `giveBackFocus(focusActive)` (cùng quy tắc với `windowDrawn`: chỉ khi grid có focus và focus không còn trong bảng). Comment: "The empty cell that stops being a place takes the focus with it: the focus is given back as for a list of rows that changes."

- [ ] **Step 7: Viết test Rating** (`Rating.test.tsx`; helper mới cạnh `press`):

```tsx
const pressHeld = (element: HTMLElement, pressed: string): boolean => {
  const event = createEvent.keyDown(element, { key: pressed, repeat: true, bubbles: true, cancelable: true });
  act(() => {
    fireEvent(element, event);
  });
  return event.defaultPrevented;
};

it('keeps a held Space from choosing the star again after it cleared it', () => {
  const onValueChange = vi.fn();
  render(<Rating aria-label="Score" defaultValue={4} onValueChange={onValueChange} />);
  const four = screen.getByRole('radio', { name: '4 out of 5 stars' });
  expect(press(four, ' ')).toBe(true);
  expect(pressHeld(four, ' ')).toBe(true);
  expect(pressHeld(four, ' ')).toBe(true);
  expect(four).not.toBeChecked();
  expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
  // A new press is the browser's again: Space on a star that is not chosen chooses it.
  expect(press(four, ' ')).toBe(false);
});

it('sends the read-only value with the form, also through the form attribute', () => {
  render(
    <>
      <form data-testid="inside"><Rating readOnly value={4.3} name="avg" /></form>
      <form id="outside" data-testid="outside" />
      <Rating readOnly value={4} name="score" form="outside" />
    </>,
  );
  expect(new FormData(screen.getByTestId('inside') as HTMLFormElement).get('avg')).toBe('4.3');
  expect(new FormData(screen.getByTestId('outside') as HTMLFormElement).get('score')).toBe('4');
});
```

- [ ] **Step 8: Chạy, thấy fail.** Run: unit `src/components/rating/Rating.test.tsx`. Expected: test Space giữ FAIL (lần `pressHeld` đầu trả `false`); test form PASS (chốt chặn).

- [ ] **Step 9: Sửa `handleKeyDown`** của `Rating.tsx`: một `useRef(false)` `spaceCleared`; Space không `repeat` ghi `spaceCleared.current = clear(step)` và `preventDefault` khi đúng; Space `repeat` chỉ `preventDefault` khi `spaceCleared.current`. Comment: "A held Space repeats its keydown: after it cleared the level, the repeats must not let the browser choose it again on keyup."

- [ ] **Step 10: Chạy, thấy qua.** Run: unit (hai project) `src/components/data-grid src/components/rating`. Expected: PASS, mọi test cũ không đổi.

- [ ] **Step 11: Commit** (hai commit)

```bash
git add src/components/data-grid/parts/EmptyRow.tsx src/components/data-grid/hooks/use-grid-keyboard.ts src/components/data-grid/DataGrid.empty.test.tsx
git commit -m "fix(data-grid): give back the focus when the content of empty leaves the empty cell

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
git add src/components/rating/Rating.tsx src/components/rating/Rating.test.tsx
git commit -m "fix(rating): a held Space after a clear does not choose the star again

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 1: `editor-keys.ts`, grid dùng lại

**Files:**
- Create: `src/internal/editor-keys.ts`, `src/internal/editor-keys.test.ts`
- Modify: `src/components/data-grid/hooks/edit-keys.ts` (bỏ `savesOnEnter` riêng, dòng 8–18; dòng 64 và 178)

**Interfaces:**
- Consumes: `POPUP_SELECTOR` (`src/internal/controls.ts`).
- Produces: `savesOnEnter(target: Element): boolean`, `escapeIsEditors(target: Element, root: Element): boolean`.

- [ ] **Step 1: Viết test** (`editor-keys.test.ts`, DOM dựng bằng `document.body.innerHTML`, dọn trong `afterEach`):

```ts
describe('savesOnEnter (spec phase 8 §3.7)', () => {
  it.each([
    ['an input', '<input id="t">', true],
    ['the trigger of a Select', '<button id="t" role="combobox">', true],
    ['a textarea', '<textarea id="t"></textarea>', false],
    ['a control whose popup is open', '<button id="t" role="combobox" aria-expanded="true">', false],
    ['an input inside an open control', '<div aria-expanded="true"><input id="t"></div>', false],
    ['a button that is not a trigger', '<button id="t">20</button>', false],
  ])('is %s → %s', (_, html, saves) => {
    document.body.innerHTML = html;
    expect(savesOnEnter(document.getElementById('t')!)).toBe(saves);
  });
});

describe('escapeIsEditors (spec phase 8 §3.7)', () => {
  it.each([
    ['a plain input', '<div id="root"><input id="t"></div>', false],
    ['a control whose popup is open', '<div id="root"><button id="t" aria-expanded="true"></button></div>', true],
    ['inside an open control outside the root', '<div aria-expanded="true"><div id="root"><input id="t"></div></div>', true],
    ['in a popover in the root', '<div id="root"><div popover><button id="t"></button></div></div>', true],
    ['in a dialog in the root', '<div id="root"><dialog open><button id="t"></button></dialog></div>', true],
    ['in a popover around the root', '<div popover><div id="root"><input id="t"></div></div>', false],
  ])('is %s → %s', (_, html, editors) => {
    document.body.innerHTML = html;
    expect(escapeIsEditors(document.getElementById('t')!, document.getElementById('root')!)).toBe(editors);
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project unit --maxWorkers=3 src/internal/editor-keys.test.ts`. Expected: FAIL (module chưa có).

- [ ] **Step 3: Viết `editor-keys.ts`.** `savesOnEnter` dời nguyên thân và doc comment từ `edit-keys.ts` (gói lại ≤ 100 cột), thêm `export`. `escapeIsEditors`:

```ts
export function escapeIsEditors(target: Element, root: Element): boolean {
  if (target.closest('[aria-expanded="true"]')) return true;
  const popup = target.closest(POPUP_SELECTOR);
  return popup !== null && root.contains(popup);
}
```

Doc comment: "Whether an `Esc` belongs to the editor rather than cancelling the edit: it closes the popup of a control that is open, or one that sits inside the editor (a popover, a nested dialog). The next `Esc` cancels." `edit-keys.ts` import `savesOnEnter`, `escapeIsEditors` từ `../../../internal/editor-keys`; dòng 64 thành `if (escapeIsEditors(target, cell)) return true;`, dòng 178 cũng vậy (comment ở dòng 177 giữ).

- [ ] **Step 4: Chạy, thấy qua.** Run: unit `src/internal/editor-keys.test.ts`; unit (hai project) `src/components/data-grid` (mọi test sửa ô, popup, form chạy không sửa). Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/internal/editor-keys.ts src/internal/editor-keys.test.ts src/components/data-grid/hooks/edit-keys.ts
git commit -m "refactor(internal): move the Enter and Esc rules of an editor to editor-keys

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 2: `useFocusLeave`

**Files:**
- Create: `src/internal/use-focus-leave.ts`, `src/internal/use-focus-leave.test.tsx`

**Interfaces:**
- Consumes: `useWriteOnCommit` (`src/internal/use-write-on-commit.ts`).
- Produces: `useFocusLeave(rootRef: RefObject<HTMLElement | null>, onLeave: () => void, enabled: boolean): void`.

**Quyết định:** listener `focusout` gốc (DOM, không qua React) gắn khi `enabled`. `relatedTarget` là `Node` trong gốc → không rời; `Node` ngoài gốc → gọi `onLeave` ngay; `null` → `setTimeout(…, 0)`, rồi: `!document.hasFocus()` → không rời; `root.contains(document.activeElement)` → không rời; còn lại → rời. `onLeave` mới nhất đọc qua ref (`useWriteOnCommit`). Timer đang chờ bị xoá khi `enabled` thành `false`, khi gỡ, và khi một `focusout` mới tới.

- [ ] **Step 1: Viết test** (component thử `Probe` render `<div ref>` gốc có `<input aria-label="Inside">`, một `<div popover>` chứa `<button>Day</button>`, và `<button>Outside</button>` ngoài gốc; `enabled` là prop):

```tsx
it('calls onLeave once when the focus goes to an element outside the root', () => {
  const onLeave = vi.fn();
  render(<Probe onLeave={onLeave} enabled />);
  act(() => inside().focus());
  act(() => outside().focus());
  expect(onLeave).toHaveBeenCalledOnce();
});

it('does not count the focus going into a popup that sits in the root, though the top layer shows it elsewhere', () => {
  // focus Inside, then Day
  expect(onLeave).not.toHaveBeenCalled();
});

it('waits a task when the focus goes nowhere, then counts it as leaving', async () => {
  // focus Inside, then inside().blur()
  expect(onLeave).not.toHaveBeenCalled();
  await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
  expect(onLeave).toHaveBeenCalledOnce();
});

it('does not count the window losing the focus as leaving', async () => {
  vi.spyOn(document, 'hasFocus').mockReturnValue(false);
  // focus Inside, blur, wait a task
  expect(onLeave).not.toHaveBeenCalled();
});

it('does not count a focus that came back into the root within the task', async () => {
  // focus Inside, blur, focus Inside again before the task runs
  expect(onLeave).not.toHaveBeenCalled();
});

it('listens only while enabled, and drops a pending check when it is turned off or unmounted', async () => {
  // enabled={false}: focus Inside → Outside: not called.
  // enabled: blur, rerender enabled={false} before the task: not called; same with unmount.
});

it('calls the onLeave of the latest render', () => {
  // rerender with a new spy, then leave: only the new spy is called.
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/internal/use-focus-leave.test.tsx`. Expected: FAIL (module chưa có).

- [ ] **Step 3: Viết `use-focus-leave.ts`** theo Quyết định. Doc comment nêu: popup của lib không portal, nên popup của Select, DatePicker, Combobox nằm trong gốc theo DOM dù hiện ở top layer; một popup portal ra ngoài gốc (thư viện khác) sẽ là "rời khỏi" (§10).

- [ ] **Step 4: Chạy, thấy qua.** Run: unit (hai project) `src/internal/use-focus-leave.test.tsx`. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/internal/use-focus-leave.ts src/internal/use-focus-leave.test.tsx
git commit -m "feat(internal): useFocusLeave, the focus leaving a root by the DOM

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 3: `inline-edit-state.ts`

**Files:**
- Create: `src/components/inline-edit/inline-edit-state.ts`, `src/components/inline-edit/inline-edit-state.test.ts`

**Interfaces:**
- Consumes: không.
- Produces:
  - `type InlineEditPhase = 'idle' | 'editing' | 'saving'`
  - `interface InlineEditError { kind: 'invalid' | 'failed'; message: string }`
  - `interface InlineEditState<T> { phase: InlineEditPhase; draft: T; start: T; error: InlineEditError | null }`
  - `type InlineEditAction<T> = { type: 'start'; draft: T } | { type: 'change'; draft: T } | { type: 'invalid'; message: string } | { type: 'saving' } | { type: 'saved' } | { type: 'failed'; message: string } | { type: 'cancel' } | { type: 'lock' }`
  - `initialState<T>(value: T): InlineEditState<T>` (`idle`, `draft` = `start` = `value`, `error: null`)
  - `inlineEditReducer<T>(state: InlineEditState<T>, action: InlineEditAction<T>): InlineEditState<T>`
  - `type CommitPlan<T> = { kind: 'ignore' } | { kind: 'unchanged' } | { kind: 'invalid'; message: string } | { kind: 'threw'; error: unknown } | { kind: 'save'; next: T }`
  - `planCommit<T>(state: InlineEditState<T>, validate?: (next: T) => string | undefined): CommitPlan<T>`
  - `failureMessage(error: unknown, fallback: string): string`
  - `sameValue(a: unknown, b: unknown): boolean`
  - `isEmptyValue(value: unknown): boolean` (`null`, `undefined`, `''`, mảng rỗng)

**Bảng chuyển** (mọi cặp khác trả về **chính** `state`, để React bỏ qua lần render):

| Pha | Hành động | Kết quả |
|---|---|---|
| `idle` | `start` | `editing`, `draft` = `start` = bản nháp, `error: null` |
| `editing` | `change` | `draft` mới, `error` giữ (lời báo ở tới lần lưu kế hay huỷ) |
| `editing` | `invalid` | `error: { kind: 'invalid', message }` |
| `editing` | `saving` | `saving`, `error: null` |
| `editing`, `saving` | `saved` | `idle`, `error: null` |
| `editing`, `saving` | `failed` | `editing`, bản nháp giữ, `error: { kind: 'failed', message }` |
| `editing` | `cancel`, `lock` | `idle`, `error: null` |
| `saving` | `cancel`, `lock`, `change`, `start` | không đổi |

- [ ] **Step 1: Viết test**

```ts
const editing = (draft: string, start = 'a@b.vn'): InlineEditState<string> => ({ phase: 'editing', draft, start, error: null });

describe('sameValue', () => {
  it('is Object.is, and item by item for two arrays', () => {
    expect(sameValue('a', 'a')).toBe(true);
    expect(sameValue(Number.NaN, Number.NaN)).toBe(true);
    expect(sameValue(0, -0)).toBe(false);
    expect(sameValue(['a', 'b'], ['a', 'b'])).toBe(true);
    expect(sameValue(['a', 'b'], ['b', 'a'])).toBe(false);
    expect(sameValue(['a'], ['a', 'b'])).toBe(false);
    expect(sameValue([{}], [{}])).toBe(false);
    expect(sameValue([], '')).toBe(false);
  });
});

describe('isEmptyValue', () => {
  it('is null, undefined, an empty string or an empty array, and not 0 or false', () => {
    expect([null, undefined, '', []].map(isEmptyValue)).toEqual([true, true, true, true]);
    expect([0, false, ' ', ['']].map(isEmptyValue)).toEqual([false, false, false, false]);
  });
});

describe('planCommit (spec phase 8 §3.7)', () => {
  it('ignores a commit that is not made while editing', () => {
    expect(planCommit(initialState('a'))).toEqual({ kind: 'ignore' });
    expect(planCommit({ ...editing('x'), phase: 'saving' })).toEqual({ kind: 'ignore' });
  });
  it('closes an untouched value without asking validate, even one validate would refuse (RF1)', () => {
    const validate = vi.fn(() => 'Not an email');
    expect(planCommit(editing('not-an-email', 'not-an-email'), validate)).toEqual({ kind: 'unchanged' });
    expect(validate).not.toHaveBeenCalled();
  });
  it('refuses a changed value validate answers with words, and saves on undefined or an empty string', () => {
    expect(planCommit(editing('x@'), () => 'Not an email')).toEqual({ kind: 'invalid', message: 'Not an email' });
    expect(planCommit(editing('x@y.vn'), () => undefined)).toEqual({ kind: 'save', next: 'x@y.vn' });
    expect(planCommit(editing('x@y.vn'), () => '')).toEqual({ kind: 'save', next: 'x@y.vn' });
  });
  it('hands back what a throwing validate threw', () => {
    const error = new Error('boom');
    expect(planCommit(editing('x'), () => { throw error; })).toEqual({ kind: 'threw', error });
  });
});

describe('failureMessage', () => {
  it('is the message of an Error that has one, and the fallback for anything else', () => {
    expect(failureMessage(new Error('Network down'), "Couldn't save. Try again.")).toBe('Network down');
    expect(failureMessage(new Error(''), 'F')).toBe('F');
    expect(failureMessage('Network down', 'F')).toBe('F');
    expect(failureMessage(undefined, 'F')).toBe('F');
  });
});

describe('inlineEditReducer', () => {
  // One `it` per row of the table above, plus:
  it('keeps the draft through a failed save and back to editing', () => {
    const saving = inlineEditReducer(editing('x@y.vn'), { type: 'saving' });
    expect(inlineEditReducer(saving, { type: 'failed', message: 'Network down' })).toEqual({
      phase: 'editing', draft: 'x@y.vn', start: 'a@b.vn', error: { kind: 'failed', message: 'Network down' },
    });
  });
  it('ignores Esc, a change and readOnly while saving: the very same state comes back', () => {
    const saving = { ...editing('x'), phase: 'saving' as const };
    for (const type of ['cancel', 'lock'] as const) expect(inlineEditReducer(saving, { type })).toBe(saving);
    expect(inlineEditReducer(saving, { type: 'change', draft: 'y' })).toBe(saving);
  });
  it('drops the draft when readOnly or disabled turns on while editing', () => {
    expect(inlineEditReducer(editing('x'), { type: 'lock' })).toMatchObject({ phase: 'idle', error: null });
  });
});
```

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/inline-edit/inline-edit-state.test.ts`. Expected: FAIL (module chưa có).

- [ ] **Step 3: Viết `inline-edit-state.ts`** theo bảng. `planCommit`: `phase !== 'editing'` → `ignore`; `sameValue(draft, start)` → `unchanged`; gọi `validate` trong `try` (throw → `threw`); chuỗi khác rỗng → `invalid`; còn lại → `save`. Không React, không DOM, không `devWarn` (component cảnh báo).

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2. Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add src/components/inline-edit/inline-edit-state.ts src/components/inline-edit/inline-edit-state.test.ts
git commit -m "feat(inline-edit): the state machine of an inline edit

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 4: `DescriptionList`, `DescriptionItem`: hành vi

**Files:**
- Create: `src/components/description-list/DescriptionList.tsx`, `src/components/description-list/index.ts`, `src/components/description-list/DescriptionList.test.tsx`, `src/components/description-list/DescriptionList.test-d.ts`
- Modify: `src/index.ts` (sau khối Rating, dòng 246), `src/index.test.ts`, `scripts/check-use-client.ts`, `scripts/rsc-probe.mjs`

**Interfaces:**
- Consumes: `withDefaults`, `hasContent`, `dataAttr`, `devWarn`.
- Produces:
  - Kiểu đúng spec §6.3: `DescriptionListVariant`, `DescriptionListLabels`, `DescriptionListProps`, `DescriptionItemProps`.
  - `DescriptionList` (`forwardRef<HTMLDListElement, DescriptionListProps>`), `DescriptionItem` (`forwardRef<HTMLDivElement, DescriptionItemProps>`).
  - `useDescriptionItem(): { labelId: string; empty: string } | null` (export từ `DescriptionList.tsx`, không từ `index.ts`).
  - DOM: `dl.flg-description-list[data-variant][data-layout][data-columns][data-size]`; mục `div.flg-description-item` (`data-span=""` khi `span`) chứa `dt.flg-description-label[id]` và `dd.flg-description-value`; giá trị rỗng `span.flg-description-empty`.

- [ ] **Step 1: Viết test** (`beforeEach(resetDevWarnings)`; `said(m)` = `` `${WARN_PREFIX} ${m}` ``):

```tsx
it('renders a dl with one div per pair, as spec §6.3 draws it', () => {
  render(
    <DescriptionList columns={2} aria-label="Staff">
      <DescriptionItem label="Email"><a href="mailto:thuha@lumen.vn">thuha@lumen.vn</a></DescriptionItem>
      <DescriptionItem label="Ghi chú" span />
    </DescriptionList>,
  );
  expect(document.querySelector('dl')).toHaveAttribute('class', 'flg-description-list');
  expect(document.querySelector('dl')).toHaveAttribute('aria-label', 'Staff');
  expect(document.querySelector('dl')!.dataset).toEqual({ variant: 'divided', layout: 'horizontal', columns: '2', size: 'md' });
  const [email, note] = document.querySelectorAll('dl > div.flg-description-item');
  expect(email!.children[0]!.tagName).toBe('DT');
  expect(email!.children[0]).toHaveClass('flg-description-label');
  expect(email!.children[0]!.id).not.toBe('');
  expect(email!.children[1]).toHaveClass('flg-description-value');
  expect(note).toHaveAttribute('data-span', '');
  expect(note!.querySelector('dd > span.flg-description-empty')!.textContent).toBe('—');
});

it.each([['null', null], ['undefined', undefined], ['false', false], ['an empty string', ''], ['an empty array', []]])(
  'shows labels.empty for %s (RF3)', (_, value) => {
    render(<DescriptionList><DescriptionItem label="Ghi chú">{value}</DescriptionItem></DescriptionList>);
    expect(document.querySelector('.flg-description-empty')!.textContent).toBe('—');
  },
);

it('shows 0 as 0, and the words of labels.empty when the app gives them', () => {
  render(
    <DescriptionList labels={{ empty: 'Chưa có' }}>
      <DescriptionItem label="Số con">{0}</DescriptionItem>
      <DescriptionItem label="Ghi chú" />
    </DescriptionList>,
  );
  expect(screen.getByText('0').closest('dd')).not.toBeNull();
  expect(document.querySelectorAll('.flg-description-empty')).toHaveLength(1);
  expect(document.querySelector('.flg-description-empty')!.textContent).toBe('Chưa có');
});

it('hands the id of its label and the empty words of the list to what it holds', () => {
  const seen: unknown[] = [];
  function Spy() { seen.push(useDescriptionItem()); return null; }
  render(<><Spy /><DescriptionList labels={{ empty: 'Chưa có' }}><DescriptionItem label="Email"><Spy /></DescriptionItem></DescriptionList></>);
  expect(seen[0]).toBeNull();
  expect(seen.at(-1)).toEqual({ labelId: screen.getByText('Email').id, empty: 'Chưa có' });
});

it.each([
  [{ columns: 4 }, '<DescriptionList> columns is 1, 2 or 3; 1 is used.', 'columns', '1'],
  [{ variant: 'cards' }, "<DescriptionList> variant is 'divided' or 'inset'; 'divided' is used.", 'variant', 'divided'],
  [{ layout: 'grid' }, "<DescriptionList> layout is 'horizontal' or 'vertical'; 'horizontal' is used.", 'layout', 'horizontal'],
  [{ size: 'lg' }, "<DescriptionList> size is 'sm' or 'md'; 'md' is used.", 'size', 'md'],
])('warns once about %o and uses the default', (props, message, key, used) => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
  render(<DescriptionList {...(props as object)}><DescriptionItem label="A">1</DescriptionItem></DescriptionList>);
  expect(warn).toHaveBeenCalledExactlyOnceWith(said(message));
  expect(document.querySelector('dl')!.dataset[key]).toBe(used);
});

it('warns when a DescriptionItem is not inside a DescriptionList, and still renders it', () => {
  // console.warn once with said('<DescriptionItem> must be inside a DescriptionList: a <dt> outside a <dl> is not valid HTML.')
  // and the dt and dd are there, with "—" from the default labels.
});
```

Thêm: `className` gộp và `ref` tới `<dl>`/`<div>`; props còn lại rơi xuống gốc; `renderToString` có `<dl class="flg-description-list"`, `data-columns="2"`, `<dt class="flg-description-label" id=`; `hydrateRoot` trên HTML đó không có `console.error` (id từ `useId` khớp). `src/index.test.ts`: thêm `'DescriptionItem'`, `'DescriptionList'` sau `'DateTimePicker'`. `DescriptionList.test-d.ts`: `columns` nhận `1 | 2 | 3` (`// @ts-expect-error` với `4`), `variant` chỉ `'divided' | 'inset'`, `span` là `boolean | undefined`, `label` bắt buộc, `DescriptionItemProps` không có `children` của `HTMLAttributes` mà là `ReactNode`, hai kiểu props là object thường, và `test('the package root exports the components and their types', …)` nhập từ `'../../index'` với `expectTypeOf(DescriptionList).toEqualTypeOf(DescriptionListFromRoot)`.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/description-list src/index.test.ts`. Expected: FAIL (module chưa có).

- [ ] **Step 3: Viết `DescriptionList.tsx`** (`'use client'`): hai context (list: `{ labels } | null`; mục: `{ labelId, empty } | null`). `DescriptionList` kiểm `variant`, `layout`, `columns`, `size` (cảnh báo Claude chốt 24, dùng mặc định), render `<dl>` với bốn `data-*`. `DescriptionItem`: `useId()` cho `<dt>`; ngoài list thì `devWarn` (trong effect) và dùng nhãn mặc định; `<dd>` hiện `children` khi `hasContent(children)`, không thì `span.flg-description-empty`. `index.ts` export hai component và bốn kiểu. `src/index.ts`: `export { DescriptionItem, DescriptionList } from './components/description-list'; export type { DescriptionItemProps, DescriptionListLabels, DescriptionListProps, DescriptionListVariant } from './components/description-list';`. `check-use-client.ts`: `CLIENT_MODULES` thêm `'src/components/description-list/DescriptionList.tsx'`.

- [ ] **Step 4: Ca `check:rsc`** (sau ca Rating): `label: 'DescriptionList and DescriptionItem are client components a Server Component writes straight'`, `file: '../dist/index.js'`, `exportName: 'DescriptionList'`, `clients` cả `DescriptionList` lẫn `DescriptionItem` của `'../dist/components/description-list/DescriptionList.js'`, `element` (hàm `async`, nhập `DescriptionItem` từ `../dist/index.js` như ca DateRangePicker) là `createElement(C, { columns: 2 }, createElement(DescriptionItem, { label: 'Email' }, 'thuha@lumen.vn'))`, `expect: { type: { client: 'DescriptionList' } }`, `check` ném lỗi khi `findNode(tree.props.children, (n) => n.type?.client === 'DescriptionItem' && n.props.label === 'Email')` không thấy gì.

- [ ] **Step 5: Chạy, thấy qua.** Run: unit (hai project) `src/components/description-list src/index.test.ts`; `pnpm typecheck && pnpm build && pnpm check:use-client && pnpm check:rsc`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/description-list/DescriptionList.tsx src/components/description-list/index.ts src/components/description-list/DescriptionList.test.tsx src/components/description-list/DescriptionList.test-d.ts src/index.ts src/index.test.ts scripts/check-use-client.ts scripts/rsc-probe.mjs
git commit -m "feat(description-list): DescriptionList and DescriptionItem, markup, labels and context

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 5: DescriptionList: hình P1, P3, cột và hẹp, quy tắc chế độ ưu tiên, dòng 44, story, `DescriptionList.mdx`

**Files:**
- Create: `src/styles/components/description-list.css`, `src/components/description-list/DescriptionList.stories.tsx`, `src/components/description-list/DescriptionList.mdx`
- Modify: `src/styles/index.css` (sau `rating.css`, dòng 51), `src/styles/preferences.css`, `scripts/lib/contrast.ts`, `scripts/contrast-exceptions.ts`, `scripts/check-dist-css.ts` (sau `'flg-rating-label'`)
- Test: `scripts/lib/contrast.test.ts`, `src/docs/ExceptionTable.test.tsx`

**Interfaces:**
- Consumes: DOM của Task 4.
- Produces: `--flg-description-band`, `--flg-description-pad-y` (nội bộ; Task 7 đọc); quy tắc hàng đầu đọc `--flg-description-pad-y` (Task 7 đặt 4px ở hàng có InlineEdit); check `description-band-text-muted`, `description-band-link`, `description-band-badge` (ngưỡng 4.5); dòng 44; story `components-descriptionlist--description-list-divided`, `--description-list-inset`, `--description-list-options` (giao diện), `--description-list-widths`, `--description-list-lines` (`no-visual`).

- [ ] **Step 1: Viết test tương phản** (`scripts/lib/contrast.test.ts`):

```ts
describe('the band of a DescriptionList inset (spec phase 8 §4.4, row 44)', () => {
  it.each([
    ['description-band-text-muted', [4.48, 3.64, 7.65, 10.43]],
    ['description-band-link', [3.48, 3.79, 5.95, 9.29]],
    ['description-band-badge', [3.03, 3.3, 4.94, 7.31]],
  ])('measures %s, on the surface itself under contrast-more', (check, expected) => {
    expect(CHECKS[check]).toBe(4.5);
    expect([
      measure(values, 'light', 'default')[check],
      measure(values, 'dark', 'default')[check],
      measure(values, 'light', 'contrast-more')[check],
      measure(values, 'dark', 'contrast-more')[check],
    ]).toEqual(expected);
  });
  it('records row 44 in both themes and passes everything else', () => {
    expect(evaluate(values, KNOWN_EXCEPTIONS).findings).toEqual([]);
    expect(KNOWN_EXCEPTIONS.filter((e) => e.row === 44).map((e) => [e.check, e.theme, e.recorded])).toEqual([
      ['description-band-text-muted', 'light', 4.48], ['description-band-text-muted', 'dark', 3.64],
      ['description-band-link', 'light', 3.48], ['description-band-link', 'dark', 3.79],
      ['description-band-badge', 'light', 3.03], ['description-band-badge', 'dark', 3.3],
    ]);
  });
});
```

`src/docs/ExceptionTable.test.tsx`: test đầu đổi tên thành `'lists the forty-five rows of spec §4.9 (1 to 44, and 46) with light and dark measurements'`, `toHaveLength(45)`, mảng số dòng thêm `'44'` trước `'46'`; dòng `cells(rows[43]!)` của dòng 46 thành `rows[44]`; thêm `expect(cells(rows[43]!).slice(1, 3)).toEqual(['4.48:1 / 3.48:1 / 3.03:1', '3.64:1 / 3.79:1 / 3.30:1']);` với comment "The text on the band of a DescriptionList inset (spec phase 8 §4.4)."

- [ ] **Step 2: Chạy, thấy fail.** Run: `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/contrast.test.ts`; unit `src/docs/ExceptionTable.test.tsx`. Expected: FAIL.

- [ ] **Step 3: Viết.** `contrast.ts`: ba check `4.5` sau `'rating-empty-star'` trong `CHECKS`; trong vòng `for (const surface of surfaces)`, sau `badgesOnRows`:

```ts
// The band of each item of a DescriptionList `inset` (description-list.css): the control track at
// 60% on the surface. Contrast-more draws a frame instead (preferences.css).
const descriptionBand =
  mode === 'contrast-more' ? [surface] : [composite(withOpacity('control-track', 0.6), surface)];
```

và sau `'rating-empty-star'` trong object đo: `'description-band-text-muted': textOnRows('text-muted', descriptionBand)`, `'description-band-link': textOnRows('accent-text', descriptionBand)`, `'description-band-badge': badgesOnRows(descriptionBand)`. `contrast-exceptions.ts`: ``D[44] = { description: 'The text on the band of each item of a DescriptionList `inset` (the control track at 60%): the muted label, a link in the value, the text of a Badge in the value', criterion: '1.4.3' }``; sáu mục `KNOWN_EXCEPTIONS` (thứ tự và số ở Step 1) trước các mục của dòng 46. Nhãn: `D[6]` chèn `'the label and the "—" of an empty value of a DescriptionList, '` ngay sau `'the description of an EmptyState, '`; `D[29]` thêm cuối `', a link in the value of a DescriptionList'`.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; `pnpm check:contrast`. Expected: PASS (`known-exception` cho ba check ở light và dark mặc định; `pass` ở contrast-more).

- [ ] **Step 5: CSS.** `SHIPPED_CLASSES` thêm `'flg-description-list'`, `'flg-description-item'`, `'flg-description-label'`, `'flg-description-value'`, `'flg-description-empty'`; `pnpm build && pnpm check:dist-css` FAIL. Rồi `description-list.css` (`@layer flg.components`; giá trị §4.3, `.mk-dl`, `.mk-p1`, `.mk-p3`):
- `.flg-description-list`: `container: flg-description-list / inline-size; isolation: isolate; display: grid; grid-template-columns: minmax(0, 1fr); box-sizing: border-box; width: 100%; width: -webkit-fill-available; width: -moz-available; width: stretch; margin: 0; color: var(--flg-text); font-family: var(--flg-font-sans); font-size: var(--flg-text-sm); line-height: 1.5`; `[data-columns='2']` `repeat(2, minmax(0, 1fr))`; `[data-columns='3']` `repeat(6, minmax(0, 1fr))`; `[data-size='sm']` `font-size: var(--flg-text-xs)`.
- `.flg-description-item`: `position: relative; min-width: 0`. `.flg-description-label`: `color: var(--flg-text-muted)`. `.flg-description-value`: `position: relative; min-width: 0; margin: 0; overflow-wrap: anywhere`. `.flg-description-empty`: `color: var(--flg-text-muted)`.
- Liên kết: `:where(.flg-description-value a[href]:not([class])) { color: var(--flg-accent-text); text-decoration: underline; text-decoration-color: color-mix(in srgb, currentColor 40%, transparent); text-underline-offset: 2px; }`.
- Cột (thứ tự Claude chốt 13): `.flg-description-list[data-columns='3'] > .flg-description-item { grid-column: span 2; }`; `@container flg-description-list (480px <= width < 720px) { …[data-columns='3'] > .flg-description-item { grid-column: span 3; } }`; `.flg-description-list[data-columns] > .flg-description-item[data-span] { grid-column: 1 / -1; }`; `@container flg-description-list (width < 480px) { .flg-description-list[data-columns] > .flg-description-item { grid-column: 1 / -1; } }`.
- `divided`: list `--flg-description-pad-y: 9px; column-gap: 24px`; `[data-size='sm']` `--flg-description-pad-y: 6px`; mục `border-top: 1px solid var(--flg-control-border); padding: var(--flg-description-pad-y) 0`; `horizontal`: mục `display: grid; grid-template-columns: 112px minmax(0, 1fr); column-gap: 12px` (`sm` 96px); `vertical`: mục `display: flex; flex-direction: column; gap: 2px`, nhãn `font-size: var(--flg-text-xs); font-weight: var(--flg-weight-medium); line-height: 1.3`.
- Đường kẻ (`D` = `.flg-description-list[data-variant='divided']`, `I` = `.flg-description-item`, `N` = `:not([data-span])`), theo Claude chốt 14:
  - mọi bề rộng: `D > I:first-child { border-top-width: 0; padding-top: calc(var(--flg-description-pad-y) - 1px); }`; `D > [data-span] + I { border-top-width: 0; }`; `D > I[data-span]:not(:last-child) { border-bottom: 1px solid var(--flg-control-border); }`.
  - hai cột đang hiện (`[data-columns='2']` trong `(width >= 480px)`; `[data-columns='3']` trong `(480px <= width < 720px)`): hàng đầu thêm `I:first-child:N + I:N`; sau `span` thêm `[data-span] + I:N + I:N`.
  - ba cột đang hiện (`[data-columns='3']` trong `(width >= 720px)`): hàng đầu thêm `I:first-child:N + I:N` và `I:first-child:N + I:N + I:N`; sau `span` thêm `[data-span] + I:N + I:N` và `[data-span] + I:N + I:N + I:N`.
- `inset`: list `--flg-description-band: color-mix(in srgb, var(--flg-control-track) 60%, transparent); column-gap: 6px; row-gap: 4px`; mục `padding: 8px 12px; border-radius: var(--flg-radius-md); background: var(--flg-description-band)` (`sm` `6px 10px`); `horizontal`: mục `display: flex; align-items: flex-start; justify-content: space-between; gap: 16px`, nhãn `flex: none`, giá trị `text-align: end; font-weight: var(--flg-weight-medium)`; `vertical`: mục cột khoảng 2px, nhãn như `divided`, giá trị `font-weight: var(--flg-weight-medium)`.

`preferences.css`: contrast-more (khối `@media (prefers-contrast: more)`, cạnh quy tắc của Stat): `.flg-description-list[data-variant='inset'] > .flg-description-item { background: none; box-shadow: inset 0 0 0 1px var(--flg-control-border); }`, comment "The band of an `inset` item becomes a frame: a Badge on it would fall below 4.5:1 (spec phase 8 §4.4)." Forced colors: `.flg-description-list[data-variant='inset'] > .flg-description-item { background: none; outline: 1px solid CanvasText; outline-offset: -1px; }` (`box-shadow` bị bỏ ở chế độ này); đường kẻ `divided` tự thành `CanvasText`; liên kết tự là `LinkText`.

Run: `pnpm build && pnpm check:dist-css` và unit `src/styles`. Expected: PASS.

- [ ] **Step 6: Story** (`title: 'Components/DescriptionList'`; nội dung ở "Đọc mockup"; `labels={{ empty: '—' }}` mặc định đã đúng):
1. `DescriptionListDivided` (P1): hàng của "Đọc mockup" với ba Card. Play kiểm: `<dl>` (a) `gridTemplateColumns` có hai cột, mục `gridTemplateColumns` `'112px …'` và `columnGap` `'12px'`; `padding` mục thường `'9px 0px'`, mục đầu và mục thứ hai `borderTopWidth` `'0px'` và `paddingTop` `'8px'`, mục thứ ba `borderTopWidth` `'1px'`; Địa chỉ `gridColumn` `'1 / -1'`; liên kết `textUnderlineOffset` `'2px'`; (c) nhãn `fontSize` `'11.5px'`, `fontWeight` `'500'`; (b) mọi mục cùng `left` (một cột ở `<dl>` 324px).
2. `DescriptionListInset` (P3): như trên với `variant="inset"`. Play kiểm: list `columnGap` `'6px'`, `rowGap` `'4px'`; mục `padding` `'8px 12px'`, `borderRadius` `'8px'`, `display` `'flex'`; giá trị `textAlign` `'end'`, `fontWeight` `'500'`; (b) một cột.
3. `DescriptionListOptions` (ngoài mockup): (a) Card, `columns={3}`, `<dl>` 800px, bảy mục với "Ghi chú" `span` ở vị trí 4; (b) cùng list ở `<dl>` 700px (hai cột: quy tắc 480–719px của spec "`columns={3}` ở 700px"); (c) hàng hai Card 360px: `size="sm"` `divided` và `size="sm"` `inset`. Play kiểm: (a) ba `left` khác nhau ở hàng đầu, mục 5–7 `borderTopWidth` `'0px'`, "Ghi chú" `borderBottomWidth` `'1px'`; (b) hai `left`; (c) `fontSize` `'11.5px'`, `sm` `divided` `gridTemplateColumns` `'96px …'` và `padding` `'6px 0px'`, `sm` `inset` `padding` `'6px 10px'`.

`no-visual`:
- `DescriptionListWidths` (lớp 2, §10, RF2): khung đổi bề rộng trong play: `columns={2}` ở 479px → một `left`, 480px → hai; `columns={3}` ở 719px → hai, 720px → ba; `<dl>` trong một hàng `display: flex` rộng 600px có bề rộng 600px (không co về 0); một giá trị `averyveryverylongaddressforthelistthatdoesnotbreak@lumen-example.vn` và một URL không dấu cách trong `<dl>` 324px (`divided` và `inset`): `scrollWidth <= clientWidth` của `<dd>` và của Card.
- `DescriptionListLines` (lớp 2, §10): bảy mục, `span` ở chỉ số 0, 3, 6, trong bốn khung (400px `columns={2}` = một cột; 600px `columns={2}` và 600px `columns={3}` = hai; 800px `columns={3}` = ba); với mỗi tổ hợp, `borderTopWidth`/`borderBottomWidth` của từng mục (`1` là `'1px'`) phải là:

```ts
const LINES: Record<1 | 2 | 3, Record<0 | 3 | 6, { tops: number[]; bottoms: number[] }>> = {
  1: {
    0: { tops: [0, 0, 1, 1, 1, 1, 1], bottoms: [1, 0, 0, 0, 0, 0, 0] },
    3: { tops: [0, 1, 1, 1, 0, 1, 1], bottoms: [0, 0, 0, 1, 0, 0, 0] },
    6: { tops: [0, 1, 1, 1, 1, 1, 1], bottoms: [0, 0, 0, 0, 0, 0, 0] },
  },
  2: {
    0: { tops: [0, 0, 0, 1, 1, 1, 1], bottoms: [1, 0, 0, 0, 0, 0, 0] },
    3: { tops: [0, 0, 1, 1, 0, 0, 1], bottoms: [0, 0, 0, 1, 0, 0, 0] },
    6: { tops: [0, 0, 1, 1, 1, 1, 1], bottoms: [0, 0, 0, 0, 0, 0, 0] },
  },
  3: {
    0: { tops: [0, 0, 0, 0, 1, 1, 1], bottoms: [1, 0, 0, 0, 0, 0, 0] },
    3: { tops: [0, 0, 0, 1, 0, 0, 0], bottoms: [0, 0, 0, 1, 0, 0, 0] },
    6: { tops: [0, 0, 0, 1, 1, 1, 1], bottoms: [0, 0, 0, 0, 0, 0, 0] },
  },
};
```

cùng: mục của hàng đầu `paddingTop` `'8px'`, mục ngay sau `span` (không ở hàng đầu) `'9px'`.

Axe sau play: `definition-list`, `dlitem`.

- [ ] **Step 7: `DescriptionList.mdx`** (khuôn `Rating.mdx`; `<Meta of={Stories} />`): mở đầu, `import { DescriptionList, DescriptionItem } from 'h2d-glass-ui'`, `Canvas` `DescriptionListDivided`; bảng props hai component (§6.3); "Variants" (`divided`, `inset`; `Canvas` `DescriptionListInset`); "Layout" (`horizontal`, `vertical`); "Columns and narrow widths" (`columns`; một cột dưới 480px của chính list; `columns={3}` hai cột từ 480 tới 719px; list đầy hàng như Stepper; `Canvas` `DescriptionListOptions`); "A whole row" (`span`); "Empty values" (`null`, `undefined`, `false`, `''`, `[]` là "—"; `0` là "0"; `labels.empty`); "Links in a value" (`a[href]` không lớp lấy màu nhấn; lớp của ứng dụng thắng); "With InlineEdit" (một dòng, trỏ tới `InlineEdit.mdx`); "Server Components" (client, nhưng props tuần tự hoá được: trang server viết thẳng các mục); "Accessibility" (`<dl>` thật, đọc "Email, thuha@lumen.vn"; dải của `inset` là dòng 44); "Do and don't".

- [ ] **Step 8: Chạy, thấy qua.** Run: sáu lần chạy story của `src/components/description-list`; `pnpm lint && pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS, cả axe.

- [ ] **Step 9: Commit**

```bash
git add src/styles/components/description-list.css src/styles/index.css src/styles/preferences.css scripts/lib/contrast.ts scripts/lib/contrast.test.ts scripts/contrast-exceptions.ts scripts/check-dist-css.ts src/docs/ExceptionTable.test.tsx src/components/description-list/DescriptionList.stories.tsx src/components/description-list/DescriptionList.mdx
git commit -m "feat(description-list): the look of P1 and P3, narrow widths, contrast row 44, stories and docs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 6: `InlineEdit`: hành vi

**Files:**
- Create: `src/components/inline-edit/InlineEdit.tsx`, `src/components/inline-edit/index.ts`, `src/components/inline-edit/InlineEdit.test.tsx`, `src/components/inline-edit/InlineEdit.test-d.ts`
- Modify: `src/index.ts` (sau khối DescriptionList), `src/index.test.ts`, `scripts/check-use-client.ts`, `scripts/rsc-probe.mjs`

**Interfaces:**
- Consumes: Task 1 `savesOnEnter`, `escapeIsEditors`; Task 2 `useFocusLeave`; Task 3 cả module; Task 4 `useDescriptionItem`; `useAnnounce`, `useRequireName`, `withDefaults`, `joinIds`, `getFocusables`, `takesOwnPress`, `POPUP_SELECTOR`, `isComposing`, `FieldContext`, `PencilIcon`, `PlusIcon`, `CheckIcon`; `Input`, `Textarea`, `IconButton`, `Kbd`, `Spinner`.
- Produces:
  - Kiểu đúng spec §6.3: `InlineEditLabels`, `InlineEditEditorProps<T>`, `InlineEditProps<T = string>`.
  - `InlineEdit` generic qua ép kiểu `forwardRef` như DataGrid: `<T = string>(props: InlineEditProps<T> & { ref?: Ref<HTMLDivElement> }) => ReactElement | null`.
  - `SAVED_MS = 1000` (từ `InlineEdit.tsx`).
  - DOM nghỉ: `div.flg-inline-edit[data-state][data-editable][data-empty][data-saved]` > `span[hidden][id]` (`labels.edit`), `span[hidden][id]` (chữ của `aria-label`, chỉ khi tên là `aria-label`), `div.flg-inline-edit-value` (giá trị, hay `span.flg-inline-edit-invite` có `PlusIcon`, hay `span.flg-inline-edit-empty`), `span.flg-inline-edit-saved[aria-hidden="true"]` (`CheckIcon` + `labels.saved`, chỉ khi có `data-saved`), `IconButton` `ghost` `sm` lớp `flg-inline-edit-button` với `PencilIcon` (chỉ khi sửa được), vùng live. Đang sửa: `div.flg-inline-edit-editor` > trình sửa, `p.flg-field-error[id]` (khi có lời báo), `p.flg-field-description.flg-inline-edit-hint[id]`.
  - `data-state`: `idle` | `editing` | `saving`; `data-saved`: `shown` | `fading`.

**Quyết định** (ngoài Claude chốt 1–24):
- Tên: `aria-labelledby` của prop, không thì `labelId` của mục, không thì id của `span[hidden]` chứa `aria-label`. Nút: `aria-labelledby="<id của labels.edit> <id của tên>"`; trình sửa: `aria-labelledby` = id của tên.
- Trình sửa `'text'`: `<Input size="sm" autoFocus value onChange readOnly={saving} invalid={lỗi invalid} aria-labelledby aria-describedby placeholder={typeof placeholder === 'string' ? placeholder : undefined} />`; `'textarea'`: `<Textarea …>` cùng props trừ `size`. Gợi ý: `labels.hint({ save, cancel })`, `save` = `<Kbd>Enter</Kbd>` (textarea: `<><Kbd keys="mod" /> <Kbd>Enter</Kbd></>`, có dấu cách giữa hai Kbd), `cancel` = `<Kbd>Esc</Kbd>`; đang lưu: `<Spinner size="sm" aria-hidden />` + `labels.saving`. Lời báo `invalid` thay chỗ gợi ý; lời báo `failed` đứng trên gợi ý. `aria-describedby` của trình sửa: `joinIds(id lời báo, id gợi ý, aria-describedby của ứng dụng)`.
- Vào sửa: một layout effect khi pha thành `editing` từ `idle`: nếu focus chưa trong `div.flg-inline-edit-editor` thì focus `getFocusables(editor)[0]`; nếu phần tử có focus là `input`/`textarea` thì `setSelectionRange(length, length)`.
- `commit` của hàm render phân biệt `commit()` và `commit(undefined)` bằng số đối số.
- Kết quả `onSave` là thenable (`typeof result?.then === 'function'`) thì `saving`; kết quả về sau khi gỡ (`mounted` ref) hay của một lần lưu cũ (số thứ tự lần lưu) bị bỏ qua.

- [ ] **Step 1: Viết test** (`beforeEach`: `resetDevWarnings()`, `HTMLElement.prototype.checkVisibility = () => true`; `afterEach` xoá nó và `vi.restoreAllMocks()`). Helper: `Contact(props)` render `<DescriptionList><DescriptionItem label="Email"><InlineEdit … /></DescriptionItem></DescriptionList>`, giữ `value` trong `useState` (mặc định `'minhanh@anphat.vn'`), gọi `onSave` của test và ghi giá trị khi nó xong (ngay, hay khi Promise hoàn tất); `root()`, `editButton()` = `getByRole('button', { name: 'Edit Email' })`, `field()` = `getByRole('textbox', { name: 'Email' })`, `live()` = `root().querySelector('[aria-live]')`, `press(el, key, init)` như `DataGrid.empty.test.tsx`, `type(el, text)` = `fireEvent.change`, `tick()` = `act(() => new Promise((r) => setTimeout(r, 0)))`.

```tsx
it('rests as the value and an edit button named "Edit Email"', () => {
  render(<Contact />);
  expect(root()).toHaveAttribute('data-state', 'idle');
  expect(root()).toHaveAttribute('data-editable', '');
  expect(root().querySelector('.flg-inline-edit-value')!.textContent).toBe('minhanh@anphat.vn');
  const [word, name] = editButton().getAttribute('aria-labelledby')!.split(' ');
  expect(document.getElementById(word!)).toHaveAttribute('hidden');
  expect(name).toBe(screen.getByText('Email').id);
  expect(root().querySelector('.flg-inline-edit-saved')).toBeNull();
  expect(live()!.textContent).toBe('');
});

it('opens from the button with the focus in the field, the caret at the end and the hint as its description', () => {
  render(<Contact />);
  act(() => editButton().click());
  expect(root()).toHaveAttribute('data-state', 'editing');
  expect(field()).toHaveFocus();
  expect([field().selectionStart, field().selectionEnd]).toEqual([17, 17]);
  expect(field()).toHaveAccessibleDescription('Enter to save · Esc to cancel');
  expect(field().closest('.flg-input')).toHaveAttribute('data-size', 'sm');
  expect(screen.queryByRole('button', { name: 'Edit Email' })).toBeNull();
});

it('opens from a press on the value, not from a link in it nor after selecting text', () => {
  render(<Contact display={(v) => <>Mail: <a href={`mailto:${v}`}>{v}</a></>} />);
  const link = screen.getByRole('link');
  link.addEventListener('click', (event) => event.preventDefault());
  act(() => link.click());
  expect(root()).toHaveAttribute('data-state', 'idle');
  const text = root().querySelector('.flg-inline-edit-value')!.firstChild!;
  const range = document.createRange();
  range.setStart(text, 0);
  range.setEnd(text, 4);
  getSelection()!.addRange(range);
  fireEvent.click(root().querySelector('.flg-inline-edit-value')!);
  expect(root()).toHaveAttribute('data-state', 'idle');
  getSelection()!.removeAllRanges();
  fireEvent.click(root().querySelector('.flg-inline-edit-value')!);
  expect(root()).toHaveAttribute('data-state', 'editing');
});

it('saves with Enter: one onSave, the button takes the focus back, "Saved" shows and is said', async () => {
  const onSave = vi.fn();
  render(<Contact onSave={onSave} />);
  act(() => editButton().click());
  type(field(), 'thuha@lumen.vn');
  expect(press(field(), 'Enter')).toBe(true);
  expect(onSave).toHaveBeenCalledExactlyOnceWith('thuha@lumen.vn');
  expect(root()).toHaveAttribute('data-state', 'idle');
  expect(editButton()).toHaveFocus();
  expect(root()).toHaveAttribute('data-saved', 'shown');
  const saved = root().querySelector('.flg-inline-edit-saved')!;
  expect(saved).toHaveAttribute('aria-hidden', 'true');
  expect(saved.textContent).toBe('Saved');
  expect(saved.nextElementSibling).toBe(editButton());
  await tick();
  expect(live()!.textContent).toBe('Saved');
});
```

Các test còn lại (mỗi dòng một `it`, giá trị đúng như ghi):
- Giây "đã lưu" (`vi.useFakeTimers()` trong `describe` riêng): sau Enter, `advanceTimersByTime(999)` → `data-saved="shown"`; thêm 1 → `"fading"`; `runOnlyPendingTimers()` → không `data-saved`, không `.flg-inline-edit-saved`. Vào sửa lại trong lúc `shown` → gỡ ngay; unmount trong lúc `shown` → không timer nào còn (`vi.getTimerCount()` là 0).
- Esc huỷ: không `onSave`, giá trị cũ, nút có focus, `press` trả `true`. Esc với `target` trong `[aria-expanded="true"]` (hàm render vẽ `<button aria-expanded="true">`): `press` trả `false`, vẫn `editing`.
- `validate={(v) => (v.includes('.') ? undefined : 'Not an email')}`: gõ `'x@y'`, Enter → `editing`, `field()` `aria-invalid="true"`, mô tả `'Not an email'` (gợi ý bị thay), `p.flg-field-error`, `onSave` không gọi, vùng live rỗng sau `tick()`; gõ tiếp → lời báo còn; Esc → mất.
- RF1: `value="not-an-email"` cùng `validate` trên; mở, Enter → `idle`, không `p.flg-field-error`, `onSave` không gọi; mở rồi focus ra `<button>Outside</button>` → cũng vậy.
- Lưu bất đồng bộ (`onSave` trả Promise tự giữ `resolve`/`reject`): `data-state="saving"`, `field()` có `readonly`, vẫn có focus, mô tả `'Saving…'`, Spinner `aria-hidden="true"`; Enter → `press` `true`, `onSave` vẫn một lần; Esc → vẫn `saving`; `resolve()` → `idle`, nút có focus, live `'Saved'`.
- Bị từ chối `new Error('Network down')` → `editing`, `field()` giá trị đã gõ, không `aria-invalid`, mô tả `'Network down Enter to save · Esc to cancel'`, focus ở `field()`, live `'Network down'`. Từ chối với `'x'` hay `new Error('')`, và `onSave` throw đồng bộ: lời báo `"Couldn't save. Try again."`.
- `validate` throw: cảnh báo `'<InlineEdit> validate threw; the value is not saved.'` một lần, lời báo `"Couldn't save. Try again."`, live đọc nó, `onSave` không gọi.
- `editor="textarea"` (`value` hai dòng): Enter → `press` `false`, vẫn `editing`; `{ ctrlKey: true }` → lưu; mở lại, `{ metaKey: true }` → lưu; mô tả `'Ctrl Enter to save · Esc to cancel'`; `textarea` có lớp `flg-textarea`.
- Rời khỏi: gõ, focus `<button>Outside</button>` → `onSave` một lần, focus ở Outside (không kéo về), `data-saved="shown"`. Rời khi `validate` sai → `editing` với lời báo, focus ở Outside. Hàm render vẽ `<input>` và `<div popover><button>Day</button></div>`: focus Day → vẫn `editing`, `onSave` không gọi.
- Props của hàm render (spy `editor`): lần render đầu nhận `{ value: 'minhanh@anphat.vn', size: 'sm', autoFocus: true, invalid: false, disabled: false, 'aria-labelledby': <id của dt>, 'aria-describedby': <id gợi ý> }` cùng `onValueChange`, `commit`, `cancel` là hàm, và không có khoá `'aria-label'`; khi có lời báo, `'aria-describedby'` là `'<id lời báo> <id gợi ý>'`; `commit('x@y.vn')` → `onSave('x@y.vn')`; `onValueChange('a@b.vn')` rồi `commit()` → `onSave('a@b.vn')`; `cancel()` → `idle`, focus ở nút; đang lưu nhận `disabled: true`; trình sửa bị tắt làm focus rơi về `<body>`, lưu xong → nút có focus.
- `aria-describedby="note"` của ứng dụng: nút có `aria-describedby="note"`; trình sửa `'<id gợi ý> note'`; gốc không có `aria-describedby`.
- Tên: `<InlineEdit aria-label="Email" …/>` đứng riêng → `span[hidden]` chữ `'Email'`, nút tên `'Edit Email'`, gốc không có `aria-label`; `aria-labelledby` của prop thắng tên của mục; không tên → cảnh báo `'<InlineEdit> needs a name: put it in a DescriptionItem, or pass aria-label or aria-labelledby.'` một lần; `readOnly` không tên → không cảnh báo.
- Giá trị đổi từ bên ngoài khi đang sửa (§3.7): mở, gõ `'x@y.vn'`, `rerender` với `value="moi@anphat.vn"` → `field()` vẫn `'x@y.vn'`; Esc → hiện `'moi@anphat.vn'`.
- `readOnly` và `disabled`: không nút, không `data-editable`, bấm giá trị không mở, giá trị không mờ (không `data-disabled`); `rerender` với `readOnly` khi đang `editing` → `idle`, `onSave` không gọi, giá trị cũ.
- Lời mời và rỗng: `value=""` `placeholder="Add birthday"` → `span.flg-inline-edit-invite` chữ `'Add birthday'` có `svg`, gốc `data-empty`; bấm lời mời → `editing`, `field()` có `placeholder="Add birthday"`; không `placeholder` → `span.flg-inline-edit-empty` `'—'`; trong list `labels={{ empty: 'Chưa có' }}` → `'Chưa có'`; `labels={{ empty: 'None' }}` của InlineEdit thắng; `readOnly` rỗng có `placeholder` → `'—'`, không lời mời.
- RF3: `value={0}` (hàm render) → `'0'`, không `data-empty`; `value={[]}` → rỗng; `value={null}` `editor="text"` → rỗng, mở với `field()` giá trị `''`, không cảnh báo.
- `display`: mặc định mảng `['a', 'b']` → `'a, b'`; ``display={(v) => <a href={`mailto:${v}`}>{v}</a>}`` → liên kết; `display` không được gọi khi rỗng.
- Cảnh báo: `editor="text"` với `value={42}` → cảnh báo chữ string một lần, mở với `'42'`, lưu `'43'` (chuỗi); `editor={'select' as never}` → cảnh báo editor, dùng ô chữ; `onSave={undefined as never}`, gõ, Enter → cảnh báo `onSave`, `idle`, không throw.
- RF4 (InlineEdit render thẳng trong một `DescriptionItem`, `value` do test giữ qua `rerender`, `onSave` trả Promise tự giữ `resolve`/`reject`): lưu, `unmount()`, rồi `resolve()` (và ở một lần khác `reject(new Error('x'))`) → không `console.error`, không throw, vùng live không đổi; lưu `'x@y.vn'`, `rerender` với `value="moi@anphat.vn"` trong lúc `saving`, `resolve()` → `idle`, giá trị hiện `'moi@anphat.vn'` (prop, không phải bản nháp).
- RF5: hàm render vẽ `<input onKeyDown={(e) => e.key === 'Enter' && commit()} />`: gõ, Enter → `onSave` một lần, `idle`; Enter `{ repeat: true }` trong ô chữ → `press` `true`, không lưu; sau khi lưu, Enter `{ repeat: true }` trên nút sửa → `press` `true`, vẫn `idle`; Contact trong `<form onSubmit={submit}>`: Enter lưu → `press` `true` (chặn gửi ngầm).
- IME: `press(field(), 'Enter', { isComposing: true })` → `false`, vẫn `editing`.
- Field: `<Field label="Contact" error="Bad"><Contact /></Field>` → mở, `field()` không `aria-invalid`, `id` không phải id điều khiển của Field, tên vẫn `'Email'`.
- SSR: `renderToString(<Contact />)` có `class="flg-inline-edit"`, `data-state="idle"`, `aria-labelledby=`; `hydrateRoot` trên HTML đó không có `console.error`.

`src/index.test.ts`: thêm `'InlineEdit'` giữa `'Indicator'` và `'Input'`. `InlineEdit.test-d.ts`: `<InlineEdit value={3} onSave={(n) => expectTypeOf(n).toEqualTypeOf<number>()} … />`; `value={['a']}` → `string[]`; hàm render nhận `InlineEditEditorProps<number>` (`commit` là `(value?: number) => void`); `// @ts-expect-error` với `onSave={(s: string) => {}}` khi `value={3}`, với `editor="select"`, với `placeholder` là hàm; `labels.hint` nhận `{ save: ReactNode; cancel: ReactNode }`; kiểu props là object thường; `test('the package root exports the component and its types', …)` như Task 4.

- [ ] **Step 2: Chạy, thấy fail.** Run: unit `src/components/inline-edit src/index.test.ts`. Expected: FAIL (component chưa có).

- [ ] **Step 3: Viết `InlineEdit.tsx`** (`'use client'`) theo Interfaces, Quyết định và Claude chốt 2–9, 15–22. Phím ở `onKeyDown` của gốc:

```text
if defaultPrevented or isComposing → return
if target is inside a POPUP_SELECTOR element that root contains → return
phase idle:   Enter + repeat on the edit button → preventDefault
phase saving: Enter → preventDefault; return
phase editing:
  Escape, no modifier, no Shift: escapeIsEditors(target, root) → return; else preventDefault, cancel('key')
  Enter: repeat → preventDefault; return
         (ctrlKey || metaKey) and no Alt/Shift and !target.closest('[aria-expanded="true"]') → preventDefault, commit('key')
         bare and editor is not 'textarea' and savesOnEnter(target) → preventDefault, commit('key')
```

`commit(cause, …draft)`: `phaseRef.current !== 'editing'` thì thôi; `planCommit` → `unchanged`: `cancel`-như; `invalid`: `dispatch invalid`; `threw`: cảnh báo, `failed`; `save`: `onSave` không phải hàm → cảnh báo, như `unchanged`; gọi `onSave(next)` trong `try` (throw → `failed`); thenable → `phaseRef.current = 'saving'`, `dispatch saving`, rồi `then`/`catch` theo số thứ tự lần lưu và `mounted`; còn lại → `saved`. `saved` bật giây "đã lưu" (Claude chốt 9), `announce(labels.saved)`, focus theo Claude chốt 7; `failed` → `announce(message)`, focus theo Claude chốt 7. `useFocusLeave(rootRef, () => commit('leave'), phase === 'editing')`. `index.ts`, `src/index.ts`: `export { InlineEdit } from './components/inline-edit'; export type { InlineEditEditorProps, InlineEditLabels, InlineEditProps } from './components/inline-edit';`. `check-use-client.ts` thêm `'src/components/inline-edit/InlineEdit.tsx'`.

- [ ] **Step 4: Ca `check:rsc`:** `label: 'InlineEdit is a client component: a Server Component hands it serializable props'`, `file: '../dist/index.js'`, `exportName: 'InlineEdit'`, `clients: [{ file: '../dist/components/inline-edit/InlineEdit.js', exportName: 'InlineEdit' }]`, `element: (C) => createElement(C, { value: 'a@b.vn', 'aria-label': 'Email', readOnly: true })`, `expect: { type: { client: 'InlineEdit' } }`, `check` ném lỗi khi `tree.props.value !== 'a@b.vn'`.

- [ ] **Step 5: Chạy, thấy qua.** Run: unit (hai project) `src/components/inline-edit src/components/description-list src/internal src/index.test.ts`; `pnpm typecheck && pnpm lint && pnpm build && pnpm check:use-client && pnpm check:rsc`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/components/inline-edit/InlineEdit.tsx src/components/inline-edit/index.ts src/components/inline-edit/InlineEdit.test.tsx src/components/inline-edit/InlineEdit.test-d.ts src/index.ts src/index.test.ts scripts/check-use-client.ts scripts/rsc-probe.mjs
git commit -m "feat(inline-edit): InlineEdit, keys, saving, focus and the live region

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 7: InlineEdit: hình E2 trên P1 và P3, giây "đã lưu", quy tắc chế độ ưu tiên, dòng 45, story, `InlineEdit.mdx`

**Files:**
- Create: `src/styles/components/inline-edit.css`, `src/components/inline-edit/InlineEdit.stories.tsx`, `src/components/inline-edit/InlineEdit.mdx`
- Modify: `src/styles/index.css` (sau `description-list.css`), `src/styles/preferences.css`, `scripts/lib/contrast.ts`, `scripts/contrast-exceptions.ts`, `scripts/check-dist-css.ts`, `.storybook/clock.ts`
- Test: `scripts/lib/contrast.test.ts`, `src/docs/ExceptionTable.test.tsx`

**Interfaces:**
- Consumes: DOM của Task 6; `--flg-description-pad-y`, `--flg-description-band` (Task 5).
- Produces: `holdTimeouts(delay: number): { beforeEach: () => () => void; arm: () => void; release: () => void; held: () => number[] }` (`.storybook/clock.ts`; `held()` là các `delay` đang giữ); check `inline-edit-hover-link`, `inline-edit-saved-text-muted`, `inline-edit-saved-link`, `inline-edit-saved-badge` (4.5); dòng 45; story `components-inlineedit--inline-edit-rest`, `--inline-edit-hover-focus`, `--inline-edit-editing`, `--inline-edit-select`, `--inline-edit-saved`, `--inline-edit-inset` (giao diện), `--inline-edit-saved-keyboard`, `--inline-edit-keys`, `--inline-edit-popups`, `--inline-edit-touch`, `--inline-edit-reduced-motion`, `--inline-edit-long-value` (`no-visual`).

- [ ] **Step 1: Viết test tương phản** (`scripts/lib/contrast.test.ts`), khuôn Task 5:

```ts
it.each([
  ['inline-edit-hover-link', [3.19, 3.42, 5.95, 9.29]],
  ['inline-edit-saved-text-muted', [4.29, 3.1, 7.65, 10.43]],
  ['inline-edit-saved-link', [3.33, 3.09, 5.95, 9.29]],
  ['inline-edit-saved-badge', [2.91, 2.79, 4.94, 7.31]],
])('measures %s, on the surface itself under contrast-more', …);
// row 45: [check, theme, recorded] in this order, light then dark per check:
// hover-link 3.19 / 3.42, saved-text-muted 4.29 / 3.1, saved-link 3.33 / 3.09, saved-badge 2.91 / 2.79
```

`ExceptionTable.test.tsx`: `'lists the forty-six rows of spec §4.9 (1 to 46) with light and dark measurements'`, `toHaveLength(46)`, thêm `'45'`; dòng 46 thành `rows[45]`; thêm `expect(cells(rows[44]!).slice(1, 3)).toEqual(['3.19:1 / 4.29:1 / 3.33:1 / 2.91:1', '3.42:1 / 3.10:1 / 3.09:1 / 2.79:1']);` với comment "The text on the background of a row that holds an InlineEdit (spec phase 8 §4.4)."

- [ ] **Step 2: Chạy, thấy fail.** Run: như Task 5 Step 2. Expected: FAIL.

- [ ] **Step 3: Viết.** `contrast.ts`: bốn check `4.5`; cạnh `descriptionBand`:

```ts
// The band under the pointer of a row that holds an InlineEdit, and its "Saved" flash (success at the
// status alpha), on the surface (inline-edit.css). Contrast-more takes both away (preferences.css).
const editHover = mode === 'contrast-more' ? [surface] : [composite(color('control-track'), surface)];
const savedFlash =
  mode === 'contrast-more' ? [surface] : [composite(withOpacity('success', statusAlpha), surface)];
```

đo `'inline-edit-hover-link': textOnRows('accent-text', editHover)`, `'inline-edit-saved-text-muted': textOnRows('text-muted', savedFlash)`, `'inline-edit-saved-link': textOnRows('accent-text', savedFlash)`, `'inline-edit-saved-badge': badgesOnRows(savedFlash)`. `contrast-exceptions.ts`: `D[45] = { description: 'The text on the background of a row that holds an InlineEdit: a link on the band under the pointer; on the "Saved" flash (success at the status alpha, about a second) the muted label, a link and the text of a Badge', criterion: '1.4.3' }`; tám mục `KNOWN_EXCEPTIONS` sau dòng 44. Nhãn: `D[2]` chèn `'on the edit button of an InlineEdit, '` ngay sau `'on the star of a Rating that has the keyboard focus, '`; `D[6]` chèn `'the hint and the "Saving…" line of an InlineEdit, '` ngay sau phần DescriptionList của Task 5; `D[12]` chèn ``'the label of a row of a DescriptionList that holds an InlineEdit under the pointer (an `inset` item whose band darkens too), '`` ngay trước `'and the count of a Nav '`; `D[29]` thêm cuối `', and the invitation of an empty InlineEdit'`; `D[32]` thêm cuối `', and of a Badge in the value of a row that holds an InlineEdit, under the pointer'`; `D[37]` chèn `'in the hint of an InlineEdit, '` ngay sau `'in a sentence, '`.

- [ ] **Step 4: Chạy, thấy qua.** Run: Step 2; `pnpm check:contrast`. Expected: PASS.

- [ ] **Step 5: CSS.** `SHIPPED_CLASSES` thêm `'flg-inline-edit'`, `'flg-inline-edit-value'`, `'flg-inline-edit-button'`, `'flg-inline-edit-invite'`, `'flg-inline-edit-empty'`, `'flg-inline-edit-editor'`, `'flg-inline-edit-hint'`, `'flg-inline-edit-saved'`; `pnpm build && pnpm check:dist-css` FAIL. Rồi `inline-edit.css` (giá trị §4.3, `.mk-ie*`, `.mk-pen*`, `.mk-band`, `.mk-flash`, `.mk-saved`, `.mk-hint`, `.mk-add`, `.mk-fta`, `.mk-locked`; `E` = `.flg-inline-edit`, `R` = hàng có dải `::before`: `.flg-description-list[data-variant='divided'] > .flg-description-item:has(> .flg-description-value > .flg-inline-edit)` hay `.flg-inline-edit:not(.flg-description-value > *)`; mục `inset` dùng chính nền của nó):
- `E`: `position: relative; isolation: isolate; display: flex; align-items: flex-start; gap: 8px; min-width: 0; min-height: 28px`; `[data-state='editing'], [data-state='saving']` `gap: 4px`.
- `.flg-inline-edit-value`: `flex: 1; min-width: 0; padding: 4.625px 0; line-height: 18.75px; overflow-wrap: anywhere`; `E[data-editable][data-state='idle'] > .flg-inline-edit-value { cursor: pointer; }`.
- `.flg-inline-edit-empty` `color: var(--flg-text-muted)`. `.flg-inline-edit-invite`: `display: inline-flex; align-items: center; gap: 4px; color: var(--flg-accent-text); font-weight: var(--flg-weight-medium); cursor: pointer`, `> svg` 14 × 14.
- Nút: `.flg-inline-edit-button { flex: none; opacity: 0; }`; `.flg-inline-edit-button[data-variant='ghost'] { color: var(--flg-text-muted); }`; `.flg-inline-edit-button:focus { opacity: 1; }`; `@media (hover: hover) { R:hover .flg-inline-edit-button { opacity: 1; } .flg-inline-edit-button[data-variant='ghost']:hover { color: var(--flg-text); } }`; `@media (hover: none) { .flg-inline-edit-button { opacity: 1; } }`; `> svg` 14px.
- Dải: `R::before { content: ''; position: absolute; inset: 2px -8px; z-index: -1; border-radius: var(--flg-radius-md); background: var(--flg-inline-edit-flash, transparent); pointer-events: none; }` chỉ khi `E` sửa được (bộ chọn hàng có `[data-editable]`); `@media (hover: hover) { R:hover::before` khi `E[data-editable][data-state='idle']` `{ background: var(--flg-inline-edit-flash, var(--flg-control-track)); } }`; `E[data-saved='shown']` và mục `:has(… > .flg-inline-edit[data-saved='shown'])` đặt `--flg-inline-edit-flash: color-mix(in srgb, var(--flg-success) var(--flg-status-bg-alpha), transparent)`; mục và gốc có `[data-saved='fading']` `::before { transition: background-color var(--flg-duration-normal) var(--flg-ease); }`.
- "✓ Saved": `.flg-inline-edit-saved { display: inline-flex; flex: none; align-items: center; gap: 4px; height: 28px; color: var(--flg-success); font-size: var(--flg-text-xs); font-weight: var(--flg-weight-medium); transition: opacity var(--flg-duration-normal) var(--flg-ease); }`, `> svg` 14px; `E[data-saved='fading'] > .flg-inline-edit-saved { opacity: 0; }`; `@media (hover: hover)`: nút của `E[data-saved]` mà không `:focus` và hàng không `:hover` là `position: absolute; top: 0; right: 0` (Claude chốt 11).
- Đang sửa: `.flg-inline-edit-editor { display: flex; flex: 1; flex-direction: column; gap: 5px; min-width: 0; }`, `> .flg-input { width: 100%; }`, `> .flg-textarea { display: block; height: 84px; min-height: 84px; resize: none; }`, `> :is(.flg-field-error, .flg-field-description) { margin: 0; }`; `.flg-inline-edit-hint { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }`, `.flg-inline-edit-hint .flg-kbd { height: 18px; font-size: 10px; }`; `E[data-state='saving'] .flg-inline-edit-hint { gap: 6px; }`; `E[data-state='saving'] .flg-inline-edit-editor :is(.flg-input, .flg-textarea) { cursor: progress; }`, `… :is(.flg-input > input, .flg-textarea) { color: var(--flg-text-muted); }`.
- Hàng có InlineEdit trên `divided`: `.flg-description-list[data-variant='divided'] > .flg-description-item:has(> .flg-description-value > .flg-inline-edit) { --flg-description-pad-y: 4px; }` (sau quy tắc `sm`), nhãn `line-height: 28px`. Trên `inset`: mục `padding: 4px 12px`, nhãn `line-height: 28px`, `<dd>` `flex: 1`; `horizontal`: `.flg-inline-edit-value` `text-align: end`; không `::before` (bộ chọn `R` chỉ cho `divided` và gốc đứng riêng); `@media (hover: hover)` mục dưới con trỏ có `E[data-editable][data-state='idle']`: `background: var(--flg-inline-edit-flash, var(--flg-control-track))`; mục có `[data-saved='shown']`: `background: var(--flg-inline-edit-flash, var(--flg-description-band))`; mục có `[data-saved='fading']`: `transition: background-color var(--flg-duration-normal) var(--flg-ease)`.
- Không quy tắc "đang có focus" nào ngoài `:focus` của nút; thêm thì viết `:is(:focus-within, :has(:focus))` (§3.7).

`preferences.css`: contrast-more: `:is(.flg-description-item, .flg-inline-edit)::before { display: none; }` (dải trỏ và dải chớp; dải `inset` đã `background: none` từ Task 5 và lớp này thắng cả nền trỏ, nền chớp). Forced colors: `::before` như trên; `.flg-inline-edit-invite { color: ButtonText; }`; `.flg-inline-edit-saved { color: CanvasText; }`. Giảm chuyển động (khối ở dòng ~1430, đúng một quy tắc): `.flg-description-item, .flg-inline-edit { --flg-inline-edit-flash: initial; }`, comment "No flash band for a saved InlineEdit: "Saved" still shows for a second (spec phase 8 §3.9)."

Run: `pnpm build && pnpm check:dist-css` và unit `src/styles` (cả `forced-colors.test.ts`). Expected: PASS.

- [ ] **Step 6: `holdTimeouts`** trong `.storybook/clock.ts`, doc comment khuôn `onClock`: `beforeEach` thay `globalThis.setTimeout`/`clearTimeout` bằng hàm bọc, trả cleanup đặt lại hàm thật và bỏ lời gọi đang giữ; trước `arm()` mọi lời gọi đi thẳng; sau `arm()` lời gọi có đúng `delay` được giữ (trả một id riêng, `clearTimeout` với id đó bỏ nó); `release()` chạy các lời gọi đang giữ theo thứ tự và thôi giữ; `held()` là danh sách `delay` đang giữ.

- [ ] **Step 7: Story** (`title: 'Components/InlineEdit'`; nội dung ở "Đọc mockup"; `VI` = `{ edit: 'Sửa', hint: ({ save, cancel }) => <>{save} để lưu · {cancel} để huỷ</>, saving: 'Đang lưu…', saved: 'Đã lưu', saveFailed: 'Không lưu được. Thử lại.' }`; giá trị giữ trong `useState` của story; Email `validate` `(v) => (/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v) ? undefined : 'Email không hợp lệ')`, `display` liên kết `mailto:`; Điện thoại liên kết `tel:`; Giai đoạn hàm render `({ value, commit, cancel: _cancel, onValueChange: _change, ...props }) => <Select {...props} value={value} onValueChange={commit}>…</Select>`, `display` Badge `accent`; Ngày sinh nhật DatePicker cùng cách bóc, `placeholder="Thêm ngày sinh nhật"`; Ghi chú `editor="textarea"`; Chủ sở hữu `readOnly`; mọi story có Kbd `beforeEach: onPlatform('other')`; lát = `Surface` `padding: '4px 18px'`, rộng 436px):
1. `InlineEditRest` (E2 (a), (h), (i)): cột 436px khoảng 12px. `data-visual-hover=""` trên hàng của (i). Play kiểm: hàng có InlineEdit `paddingTop` `'4px'` (hàng đầu `'3px'`), nhãn `lineHeight` `'28px'`; gốc `minHeight` `'28px'`, `columnGap` `'8px'`; vùng giá trị `paddingTop` `'4.625px'`; nút `opacity` `'0'`, 28 × 28; lời mời `columnGap` `'4px'`, `fontWeight` `'500'`, `svg` 14 × 14; (i) không có nút.
2. `InlineEditHoverFocus` (E2 (b), (c)), `tags: ['visual-after-play']`: `data-visual-hover=""` trên hàng (b); play: nút "Sửa Điện thoại" của (c) `.focus({ focusVisible: true })`; kiểm nút đó `opacity` `'1'`, `outlineStyle` `'solid'`.
3. `InlineEditEditing` (E2 (d), (f), (g)), `tags: ['visual-after-play']`: (f) `onSave` trả Promise không bao giờ xong; (g) `onSave` trả Promise bị từ chối không lời. Play: (d) mở, gõ `minhanh@anphat`, Enter; (f) mở, gõ `0903 412 786`, Enter; (g) mở, thêm `" Gửi báo giá trước thứ Hai."`, Ctrl+Enter, chờ lời báo. Kiểm: (d) `.flg-input` `data-invalid`, `p.flg-field-error` `'Email không hợp lệ'`, không gợi ý; (f) `readOnly`, gợi ý `columnGap` `'6px'` chữ `'Đang lưu…'`; (g) `textarea` cao 84px, `resize` `'none'`, `p.flg-field-error` `'Không lưu được. Thử lại.'` rồi gợi ý có ba `kbd` `'Ctrl'`, `'Enter'`, `'Esc'`; (g) có focus.
4. `InlineEditSelect` (E2 (e)), `tags: ['visual-after-play']`: lát ba hàng, `paddingBottom: 64`. Play: bấm "Sửa Giai đoạn", `ArrowDown` mở, `ArrowDown` tới "Chốt". Kiểm: trigger `aria-expanded="true"`, "Đàm phán" `aria-selected="true"`, "Chốt" `data-highlighted`; đáy listbox ≤ đáy `.flg-stage` (giữ chỗ cho popup ở top layer).
5. `InlineEditSaved` (E2 (j)), `tags: ['visual-after-play']`, `beforeEach: [onPlatform('other'), hold.beforeEach]` với `const hold = holdTimeouts(SAVED_MS)`: lát Điện thoại, và ngoài lát `<div tabIndex={-1} data-testid="away" style={{ outline: 'none' }} />`. Play: bấm "Sửa Điện thoại", gõ `0903 412 786`, `hold.arm()`, focus `away` (lưu do rời khỏi). Kiểm (`waitFor` `{ timeout: 3000 }`): `data-saved="shown"`, `hold.held()` là `[1000]`, nút `position` `'absolute'` và `opacity` `'0'`, mép phải của "Đã lưu" bằng mép phải của gốc (±1px), giá trị `'0903 412 786'`.
6. `InlineEditInset` (ngoài mockup, P3): Card 436px, `variant="inset"`: Email, Điện thoại, Giai đoạn, Ghi chú; `beforeEach` như (5). Play: `hold.arm()`; sửa Điện thoại rồi bấm "Sửa Ghi chú" (Điện thoại lưu do rời khỏi, Ghi chú mở); `data-visual-hover=""` trên mục Email. Kiểm: mục có InlineEdit `padding` `'4px 12px'`; Điện thoại `data-saved="shown"`; Ghi chú `editing`; không mục nào có `::before` hiện (`content` `'none'`).

`no-visual` (thiếu chuột hay phím thật thì bỏ qua như `PressAnywhere` của List; `cdp` chỉ Chromium):
- `InlineEditSavedKeyboard` (spec §7): `hold` như (5). Sửa Email, Enter → focus ở nút, nút `opacity` `'1'`, "Đã lưu" hiện, `saved.right <= button.left` (không chồng), live `'Đã lưu'`; `hold.held()` `[1000]`; `hold.release()` → `data-saved="fading"`, rồi không `data-saved` (`waitFor` 3000). Rồi bằng chuột thật (`realUserEvent()`): "Sửa Giai đoạn", bấm trigger, bấm "Chốt" → nút `matches(':focus')`, `opacity` `'1'`, "Đã lưu" trước nút.
- `InlineEditKeys` (lớp 2): Email, Ghi chú, Điện thoại (`onSave` Promise mà play giữ `resolve`/`reject`), cả list trong `<form onSubmit={submit}>` (`submit` gọi `preventDefault` và ghi lại). Kiểm: Enter lưu, Esc huỷ, focus về nút; textarea Enter xuống dòng, Ctrl+Enter lưu; đang lưu `readOnly`, focus ở ô, Enter và Esc không làm gì; `resolve()` → nút có focus; `reject(new Error('Mạng lỗi'))` → lời báo, focus ở ô; `submit` không bao giờ được gọi (RF5).
- `InlineEditPopups` (lớp 2, `beforeEach: onClock()`): Giai đoạn: Enter mở, `ArrowDown`, Enter chọn → `onSave` một lần với `'Chốt'`, focus ở nút; mở lại, Esc đóng listbox (vẫn `editing`), Esc lần nữa huỷ. Ngày sinh nhật: mở, mở lịch (focus vào `role="dialog"` ở top layer) → vẫn `editing`, `onSave` chưa gọi; bấm ngày 20 → `onSave('2026-11-20')` một lần. Email: sửa, bấm `<button>Ngoài</button>` → `onSave` một lần, focus ở "Ngoài".
- `InlineEditTouch` (Chromium, `Emulation.setTouchEmulationEnabled({ enabled: true, maxTouchPoints: 1 })`, tắt lại trong `finally`; `matchMedia('(hover: none)').matches` sai thì bỏ qua): nút `opacity` `'1'` lúc nghỉ; Enter lưu → "Đã lưu" trước nút, nút `position` `'static'`.
- `InlineEditReducedMotion` (Chromium, `setEmulatedMedia` `prefers-reduced-motion: reduce`, `hold` như (5)): rời khỏi để lưu → `getComputedStyle(item, '::before').backgroundColor` `'rgba(0, 0, 0, 0)'`, "Đã lưu" hiện; `hold.release()` → không `data-saved` ngay ở `waitFor` đầu. So với khi không giảm: nền `::before` khác `'rgba(0, 0, 0, 0)'`.
- `InlineEditLongValue` (RF2): Email `averyveryverylongaddressforthelistthatdoesnotbreak@lumen-example.vn` trong `<dl>` 324px (`divided`, `inset`) và đứng riêng 324px: `scrollWidth <= clientWidth` của Card và gốc; mép phải của nút ≤ mép phải của mục; đang sửa: `.flg-input` không rộng hơn `<dd>`.

Axe sau play: `label`, `aria-input-field-name`, `aria-hidden-focus`, `definition-list`, `dlitem`.

- [ ] **Step 8: `InlineEdit.mdx`**: mở đầu, import, `Canvas` `InlineEditRest`; bảng props (§6.3, cả `InlineEditEditorProps`); "Saving one field" (`onSave` đồng bộ hay Promise; đang lưu khoá trình sửa; thất bại giữ bản nháp, `error.message` hay `labels.saveFailed`); "Validation" (`validate` chỉ chạy khi lưu; giá trị chưa sửa không bị hỏi); "Display and empty values" (`display`, `placeholder` là lời mời, "—", `labels.empty` của list); "A longer text" (`editor="textarea"`, Ctrl/⌘+Enter); "Your own editor" (hàm render với Select, DatePicker, NumberInput, Combobox, TagInput; ví dụ bóc `commit`, `cancel`, `onValueChange` trước khi rải props; `commit(value)` lưu ngay; popup portal ra ngoài gốc thì là "rời khỏi"); "Keys" (Enter, Ctrl/⌘+Enter, Esc, Esc đầu đóng popup, rời khỏi là lưu); `Canvas` `InlineEditHoverFocus`, `InlineEditEditing`, `InlineEditSelect`, `InlineEditSaved`, `InlineEditInset`; "In a DescriptionItem, or with a name of its own" (`aria-label` trong tiêu đề Card); "Edit the whole record" (công thức form + Field với nút Lưu/Huỷ); "Accessibility" (nút sửa luôn trong thứ tự Tab, tên "Edit Email"; gợi ý là mô tả; "Saved" và lời báo qua vùng live; dải là dòng 45; giảm chuyển động bỏ dải chớp); "Do and don't".

- [ ] **Step 9: Chạy, thấy qua.** Run: sáu lần chạy story của `src/components/inline-edit` và của `src/components/description-list`; `pnpm lint && pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`. Expected: PASS, cả axe.

- [ ] **Step 10: Commit**

```bash
git add src/styles/components/inline-edit.css src/styles/index.css src/styles/preferences.css scripts/lib/contrast.ts scripts/lib/contrast.test.ts scripts/contrast-exceptions.ts scripts/check-dist-css.ts src/docs/ExceptionTable.test.tsx .storybook/clock.ts src/components/inline-edit/InlineEdit.stories.tsx src/components/inline-edit/InlineEdit.mdx
git commit -m "feat(inline-edit): the look of E2 on P1 and P3, the saved second, contrast row 45, stories and docs

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Task 8: Soát export, Accessibility, Theming, size-limit

**Files:**
- Modify: `src/docs/Accessibility.mdx`, `src/docs/Theming.mdx`, `.size-limit.json`

**Interfaces:**
- Consumes: Task 0–7.
- Produces: không gì mới (từ gốc gói đã có `DescriptionList`, `DescriptionItem`, `InlineEdit` và bảy kiểu từ Task 4, Task 6).

- [ ] **Step 1: Soát export.** `src/index.ts` có đúng: `DescriptionList`, `DescriptionItem`, `DescriptionListProps`, `DescriptionItemProps`, `DescriptionListLabels`, `DescriptionListVariant`, `InlineEdit`, `InlineEditProps`, `InlineEditLabels`, `InlineEditEditorProps`; không có `useDescriptionItem`, `SAVED_MS`, `savesOnEnter`, `escapeIsEditors`, `useFocusLeave`, tên nào của `inline-edit-state.ts`. Run: unit `src/index.test.ts src/components/description-list/DescriptionList.test-d.ts src/components/inline-edit/InlineEdit.test-d.ts`. Expected: PASS.

- [ ] **Step 2: `Accessibility.mdx`.** Mục `## The blocks of a record page` (dòng 216) thêm: DescriptionList là `<dl>` thật, cặp bọc trong `<div>`, đọc "Email, thuha@lumen.vn", giá trị rỗng đọc `labels.empty`; dải của `inset` là dòng 44. InlineEdit: nút sửa luôn trong thứ tự Tab (ẩn bằng `opacity`, luôn hiện trên màn chạm), tên "Edit Email"; trình sửa đọc tên, gợi ý phím là mô tả; lỗi `validate` là `aria-invalid` cùng lời báo; "Saved" và lời báo thất bại qua một vùng live lịch sự; focus về nút sửa sau Enter hay Esc, ở nguyên chỗ mới khi lưu do rời khỏi; dải dưới con trỏ và dải chớp là dòng 45. Bảng §4.9 tự có dòng 44, 45 và nhãn mới.

- [ ] **Step 3: `Theming.mdx`.** `## Reduced motion` (dòng 84) thêm: "An InlineEdit shows "Saved" for a second without its success band, and the word goes at once."

- [ ] **Step 4: size-limit.** Run: `pnpm build && pnpm exec size-limit --json`. Đặt `limit` = `Math.ceil(size × 1.1)` B cho "JS (all exports)", "CSS (styles.css)", "CSS (core.css)" (§8); "JS (DataGrid)", "CSS (data-grid.css)", "JS (Button)" giữ nguyên (Plan B không đổi chúng; Task 0, Task 1 chỉ dời vài dòng). Không dùng `pnpm size:record`. Dự kiến: JS cả gói thêm khoảng 3,5–5 kB (còn trong 151750), `core.css` thêm khoảng 1,2–1,6 kB brotli (khoảng 20,6–21 kB, sát nhưng dưới 21326), `styles.css` cùng mức (dưới 25911). Ghi số trước (`size-before.json`) và sau của sáu mục vào ledger cho mô tả PR. Run: `pnpm size && pnpm check:package`. Expected: PASS.

- [ ] **Step 5: Chạy, thấy qua.** Run: `pnpm format:check && pnpm build-storybook && pnpm check:docs-tables`; unit `src/docs`. Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add src/docs/Accessibility.mdx src/docs/Theming.mdx .size-limit.json
git commit -m "chore(release): docs notes and size limits of phase 8 plan B

Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>"
```

### Kiểm tra cuối (trước khi hỏi chủ dự án)

Mỗi lệnh phải qua:
1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. Unit `src/components/description-list src/components/inline-edit src/components/data-grid src/components/rating src/internal src/styles src/docs src/index.test.ts`; `unit-react18` với cùng các thư mục trừ `src/index.test.ts src/docs src/styles`.
3. `pnpm vitest run --project scripts --maxWorkers=3`
4. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm check:docs-tables && pnpm size`
5. Sáu lần chạy story của `src/components/description-list`, `inline-edit`, `data-grid`, `rating`.
6. `git diff --numstat "$(git merge-base HEAD main)" --` mọi file test có sẵn: cột xoá 0, trừ `src/docs/ExceptionTable.test.tsx` và `src/index.test.ts`.

Ghi kết quả vào ledger. Lớp 6 (NVDA, VoiceOver: DescriptionList đọc cặp nhãn – giá trị; InlineEdit đọc "Edit Email", gợi ý, "Saved", lời báo thất bại) ghi "chưa kiểm tra" cho mô tả PR, trừ khi chủ dự án làm. Mô tả PR nêu: Task 0 (món lấy, món để lại), Claude chốt 1, 4, 7, 10–14, 18 của plan, dòng 44–45 (đã duyệt), lệch mockup ở "Đọc mockup", số tăng của sáu mục size-limit, bảng §4.9 đủ 1–46. Rồi hỏi chủ dự án có push không.

Khi chủ dự án nói push (không phải bước của plan), chạy:

```bash
gh workflow run visual-update.yml --ref feat/phase-8-plan-b -f stories="components-descriptionlist--description-list-divided|components-descriptionlist--description-list-inset|components-descriptionlist--description-list-options|components-inlineedit--inline-edit-rest|components-inlineedit--inline-edit-hover-focus|components-inlineedit--inline-edit-editing|components-inlineedit--inline-edit-select|components-inlineedit--inline-edit-saved|components-inlineedit--inline-edit-inset"
```

Lần chạy đó phải:
- ghi đúng 72 ảnh mới: chín story × light/dark × `normal`, `solid`, `contrast-more`, `forced-colors`;
- không ghi lại ảnh nào có sẵn (DataGrid, Rating, Input, Select, Card…). Một ảnh cũ bị ghi lại nghĩa là Task 0, Task 1 hay CSS mới đã đổi pixel ngoài phần của mình: dừng, tìm nguyên nhân.
- Độ ổn định của ảnh "đã lưu": chạy lại lệnh trên hai lần với `-f stories="components-inlineedit--inline-edit-saved|components-inlineedit--inline-edit-inset"`; cả hai lần không commit gì.

Mỗi ảnh mới được so với mockup trước khi mở PR: `DescriptionListDivided` với P1 (a), (b), (c); `DescriptionListInset` với P3 (a), (b), (c); `DescriptionListOptions` theo §4.3 ngoài mockup (ba cột ở 800px, hai cột ở 700px, `sm`); `InlineEditRest` với E2 (a), (h), (i); `InlineEditHoverFocus` với (b), (c); `InlineEditEditing` với (d) (không vòng focus), (f), (g); `InlineEditSelect` với (e); `InlineEditSaved` với (j); `InlineEditInset` theo §4.3 "InlineEdit trên `inset`". Lệch đã biết ở "Đọc mockup".
