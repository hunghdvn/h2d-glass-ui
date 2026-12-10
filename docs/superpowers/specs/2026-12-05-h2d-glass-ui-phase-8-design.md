# h2d-glass-ui — Thiết kế giai đoạn 8 (Trang hồ sơ: Stat, EmptyState, Rating, DescriptionList, InlineEdit, Timeline)

> Liên kết tới các spec trước giữ tên file cũ (`fl-glass-ui`), để các plan đã thực thi vẫn trỏ đúng.

- **Ngày:** 2026-12-05
- **Trạng thái:** Đã duyệt (2026-12-05, kèm dòng tương phản 44–46 và năm chỗ lệch có chủ ý so với mockup)
- **Phạm vi spec này:** Giai đoạn 8: sáu component mới `Stat`, `EmptyState`, `Rating`, `DescriptionList` (cùng `DescriptionItem`), `InlineEdit`, `Timeline` (cùng `TimelineItem`); prop `empty` của `DataGrid`; hai token cỡ chữ mới; trang docs "Examples/Record page"; bản phát hành `0.7.0`.
- **Spec trước:** [`2026-10-01-fl-glass-ui-phase-0-1-design.md`](2026-10-01-fl-glass-ui-phase-0-1-design.md) ("spec 0+1"), [`2026-10-05-fl-glass-ui-phase-2-design.md`](2026-10-05-fl-glass-ui-phase-2-design.md) ("spec giai đoạn 2"), [`2026-11-02-fl-glass-ui-phase-3-design.md`](2026-11-02-fl-glass-ui-phase-3-design.md) ("spec giai đoạn 3"), [`2026-11-06-h2d-glass-ui-phase-4-design.md`](2026-11-06-h2d-glass-ui-phase-4-design.md) ("spec giai đoạn 4"), [`2026-11-10-h2d-glass-ui-phase-5-design.md`](2026-11-10-h2d-glass-ui-phase-5-design.md) ("spec giai đoạn 5"), [`2026-11-13-h2d-glass-ui-phase-6-design.md`](2026-11-13-h2d-glass-ui-phase-6-design.md) ("spec giai đoạn 6"), [`2026-11-28-h2d-glass-ui-css-entry-points-design.md`](2026-11-28-h2d-glass-ui-css-entry-points-design.md) ("spec CSS lõi") và [`2026-12-01-h2d-glass-ui-phase-7-design.md`](2026-12-01-h2d-glass-ui-phase-7-design.md) ("spec giai đoạn 7"). Mọi quy ước ở tám spec đó vẫn áp dụng, trừ chỗ spec này ghi rõ là thay thế.

---

## 1. Bối cảnh và mục tiêu

Giai đoạn 7 (ngày và giờ) đã merge hết (Plan D là PR #59 = `8f8d81c`); PR #60 "Version Packages" đã merge (`a378608`) và `0.6.0` đã publish ngày 2026-12-05. Ngày 2026-12-05 chủ dự án hỏi "Sau phase 7 sẽ làm gì" và chọn "Phase 8: trang hồ sơ". Gần như mọi màn hình danh sách của CRM và HRM dẫn tới một trang chi tiết (khách hàng, deal, liên hệ; nhân viên, ứng viên, hợp đồng), và trang đó luôn có cùng các khối: vài con số đầu trang, khối nhãn – giá trị sửa nhanh tại chỗ, dòng thời gian hoạt động, chỗ trống khi chưa có gì, và đánh giá. Thư viện chưa có khối nào trong số đó (`.superpowers/spec/decisions.md`, "Vì sao trang hồ sơ").

Các ràng buộc của giai đoạn 1–7 giữ nguyên, spec này không nhắc lại:

- Mốc trình duyệt Safari/iOS 17.4 (spec giai đoạn 2 §3.1); `:has()` và container query dùng được.
- Dependency lúc chạy chỉ có `clsx` và `@floating-ui/dom` (spec 0+1 §1, spec giai đoạn 2 §3.2). Không thư viện ngày giờ (spec giai đoạn 7 §1), không thư viện biểu đồ: sparkline của `Stat` là một `<polyline>` lib tự vẽ.
- Giá trị ngày giờ là chuỗi ISO, không bao giờ `Date`; "hôm nay" và "bây giờ" chỉ đọc sau khi mount (spec giai đoạn 3 §3.3, §3.4; spec giai đoạn 7 §3.4).
- Theme mặc định đúng tuyệt đối mockup đã duyệt; tương phản AA bảo đảm ở các chế độ người dùng bật (spec 0+1 §1, §4.6, §4.9).
- Quy tắc React Server Components (spec 0+1 §6.2, spec giai đoạn 2 §3.6, spec giai đoạn 3 §3.7, spec giai đoạn 4 §3.1, spec giai đoạn 5 §3.1).
- Dùng sai thì `devWarn`, không bao giờ throw (spec 0+1 §5).
- Chữ mặc định bằng tiếng Anh, ghi đè qua prop `labels`; khoá cần chèn giá trị là hàm (spec giai đoạn 3 §6.1).
- Form và Field: input gốc hay input ẩn, `useFormReset`, `useFieldProps`, `markAsFieldGroup` (spec giai đoạn 3 §3.1, §3.2).
- Forced colors (spec 0+1 §4.6, spec giai đoạn 2 §4.5) và giảm chuyển động (spec 0+1 §4.6, spec giai đoạn 4 §3.3).
- **Không hỗ trợ viết từ phải sang trái** (chủ dự án, 2026-11-09).
- CSS mới nằm trong `core.css`, trừ phần trong grid (lớp `flg-data-grid*`, vào `data-grid.css`; spec CSS lõi).

**Ai quyết định gì.** Như giai đoạn 5–7: phạm vi, hành vi và API là của Claude ("Claude chốt"), ghi ở `.superpowers/spec/decisions.md` ("bản quyết định") và chi tiết hoá ở đây; giao diện do chủ dự án chọn qua mockup. Ngày 2026-12-05 chủ dự án trả lời trang chọn: "Tôi muốn cả 3 kiểu timeline. P1 và P3. E2. K1. N1 và N2. S2". Vì vậy, theo tiền lệ "mọi phương án đã duyệt thành `variant`" của giai đoạn 4 (spec giai đoạn 4 §3.2): `Timeline` có `variant` `rail | gutter | cards` (TL1, TL2, TL3), `DescriptionList` có `variant` `divided | inset` (P1, P3), `EmptyState` có `variant` `disc | row` (N1, N2); `Stat` (K1), `InlineEdit` (E2) và `Rating` (S2) có một giao diện, không có `variant`. Trong spec này, "bản quyết định §N" là mục N của phần "Phạm vi" của file đó, và "điểm X.N" là điểm N của nhóm X trong phần "Claude chốt sau mockup" (ví dụ "điểm Timeline 3"). Chỗ ghi "(Claude chốt)" mà không có trong bản quyết định là chỗ chủ dự án nên đọc kỹ; chúng được gom ở bảng dưới.

### Các điểm Claude chốt chủ dự án nên đọc

| Chủ đề | Quyết định |
|---|---|
| **Tương phản: ba dòng mới cần duyệt (44–46)** | Đo bằng chính các hàm của `scripts/lib/contrast.ts` trên mọi nền tham chiếu và trên panel phủ lớp tối, làm tròn xuống (§4.4). **44:** chữ trên dải của DescriptionList `inset` (P3): chữ mờ của nhãn 4.48 / 3.64, liên kết 3.48 / 3.79, chữ của Badge 3.03 / 3.30. **45:** chữ trên nền của một hàng có InlineEdit: liên kết trên dải trỏ 3.19 / 3.42; trên dải chớp "đã lưu": chữ mờ 4.29 / 3.10, liên kết 3.33 / 3.09, Badge 2.91 / 2.79. **46:** viền sao trống của Rating (S2, 70% chữ mờ) 2.88 / 2.62. Cả ba đạt ở `prefers-contrast: more` (dải và nền trỏ, nền chớp bị bỏ; viền sao thành chữ mờ đặc) |
| Tương phản: dòng cũ được mở rộng | Icon trắng trên ô màu nhấn của TL3 ở dark là **đúng cặp của dòng 4** (chữ trắng trên gradient nhấn): 2.24 ở điểm màu cuối, không phải ~2,8 như ghi chú mockup; nên điểm Timeline 9 thành phần mở rộng nhãn của dòng 4, không thêm dòng. Cũng mở rộng: dòng 5 (sao đã tô), 6 (chữ mờ), 12 (chữ mờ trên nền trỏ), 29 (chữ nhấn trên bề mặt: liên kết, lời mời "+ Thêm…", chữ mức của Rating), 30 (vòng nét đứt của mục sắp tới), 32 (Badge và chip thay đổi trên nền trỏ) |
| Chip thay đổi trung tính của Stat | `delta = 0` hay `goodDirection: 'none'` vẽ chip như Badge `neutral` (chữ `--flg-text` trên `--flg-control-track`), ngoài mockup: K1 chưa vẽ chip trung tính, và màu mặc định trong CSS của mockup (chữ mờ trên chữ mờ 12%/16%) chỉ đạt 4.35 / 3.38 (§4.3) |
| Token cỡ chữ | `--flg-text-lg` = `1.25rem` (20px, tiêu đề EmptyState `lg`) và `--flg-text-2xl` = `1.75rem` (28px, số của Stat K1). Bỏ trống `xl` cho cỡ 24px (số của K2 không được chọn), để thang không phải đổi tên khi cần thêm. Không đổi token đã duyệt (§4.2) |
| Client và server | `Stat`, `EmptyState` dùng thẳng trong Server Component (không hook). `DescriptionList` và `DescriptionItem` là client (id của nhãn và `labels` đi qua context tới `InlineEdit`), nhưng props tuần tự hoá được nên trang server viết thẳng chúng. `TimelineItem` là phần đánh dấu nằm trong file `'use client'` như `SelectItem`, nên các mục viết ở Server Component vẫn được `Timeline` đọc (§3.1) |
| Stat: dấu của mức thay đổi | Lib viết dấu: "+" và "−" (U+2212, như K1 vẽ; `Intl` viết dấu gạch "-" ở `vi-VN` và `en-US`); `deltaFormat` (tuỳ chọn `Intl` hay hàm) chỉ viết độ lớn. Chữ ẩn ghép `labels.increase(…)`/`decrease(…)` với đúng chuỗi độ lớn đó, nên "+0,4 điểm" đọc là "Tăng 0,4 điểm" (điểm Stat 3; §3.5) |
| Stat: thanh tiến độ | `progress.valueText` là chuỗi (không phải ReactNode như bản quyết định), vì nó là cả chữ hiện lẫn `aria-valuetext`. Progress hôm nay chỉ có `getValueText` là hàm, mà Stat ở Server Component không truyền hàm cho component client được (RSC từ chối hàm làm prop, `check:rsc` không bắt được), nên **Progress thêm `valueText?: string`** (Plan A, thay đổi công khai nhỏ, chỉ thêm; thắng `getValueText`; không có thì như cũ). Thanh không có `progress.label` thì lấy `label` của Stat làm tên khi đó là chuỗi; không thì Progress tự cảnh báo thiếu tên (§6.3) |
| Stat: `size="sm"` và `surface={false}` | Ngoài mockup: `sm` có số 20px, đệm 12px; `surface={false}` bỏ kính và đệm, Stat bấm được khi đó chỉ gạch chân nhãn khi trỏ (§4.3) |
| `Intl` viết tiền rút gọn khác mockup | `vi-VN` với `{ style: 'currency', currency: 'VND', notation: 'compact' }` cho "1,28 T ₫", không phải "1,28 tỷ ₫" của K1. Lib không tự viết số; story K1 truyền `value` là chuỗi như mockup, docs chỉ cả hai cách (§3.5) |
| EmptyState | `headingLevel?: 2 \| 3 \| 4 \| 5 \| 6` (mặc định 3; điểm EmptyState 2); `icon={false}` bỏ icon, như Alert. `row` (N2) xuống dòng nút dưới 560px theo chính EmptyState (container query của N2) |
| DataGrid `empty` | Hàm trả "không có nội dung" (`null`, `undefined`, `false`, `''`, mảng rỗng) thì grid dùng nội dung mặc định của lý do đó (Plan A mở rộng từ `null`/`undefined`, để `cond && <X/>` dùng được). Khi ô trống vẽ nội dung của `empty`, nó là **một chỗ của bàn phím ở cả hai lý do** (ô mặc định giữ quy tắc cũ), theo mẫu ô chi tiết của giai đoạn 6: ↓ từ tiêu đề tới nó, Enter/F2 vào các control của nó, Tab đi vòng, Esc/F2 ra (§6.3). Ô trống mặc định không đổi pixel nào |
| Rating: phím và nhãn | Nhóm radio gốc như SegmentedControl. Bỏ chấm bằng phím: Space trên sao đang chọn (là "bấm lại", như chuột), vì một radio "chưa chấm" ẩn như MUI sẽ làm `required` luôn đạt. `valueLabels` theo từng sao (`valueLabels[ceil(value) − 1]`). Thêm `labels.readOnly(value, max)` ("Rated 4.3 out of 5") và `labels.noValue` cho chế độ chỉ đọc. Giá trị lệch bước được làm tròn tới bước gần nhất (`devWarn`). `icon` riêng được tô bằng màu nhấn đặc (một ReactNode không làm mặt nạ cho gradient được). `readOnly` có `name` thì có input ẩn (§6.3) |
| DescriptionList: bố cục | `span` là boolean (chiếm cả hàng): đường kẻ của P1 chỉ xác định được với mục cả hàng (điểm DescriptionList 8). Một cột dưới 480px (như Stepper); `columns={3}` thành hai cột từ 480 tới 719px. Cột nhãn 112px (P1) ở mọi nơi, kể cả khi có InlineEdit (mockup E vẽ 104px trong thẻ 436px) |
| DescriptionList: ẩn đường kẻ hàng đầu | Cùng điểm ảnh với cách của người vẽ (`margin-top: -2px; clip-path`), nhưng làm bằng `border-top: 0; padding-top: 8px` trên các mục của hàng đầu: `clip-path` cắt dải trỏ, vòng focus và lời báo của InlineEdit ở mép (mockup E đã phải bỏ nó: `.mk-p1:not(.mk-iedl)`). Hệ quả: hàng đầu có InlineEdit cao hơn mockup E 2px ít hơn (§4.3) |
| DescriptionList: liên kết | Liên kết trong giá trị (`a[href]` không có lớp) lấy hình `.mk-link` của P1/P3 (chữ nhấn, gạch chân 40%), qua `:where()` để lớp của ứng dụng thắng |
| InlineEdit: nhãn | Một khoá `labels.hint(keys)` nhận hai phím đã vẽ bằng Kbd (`Enter` hay `mod+Enter` của textarea, và `Esc`) thay cho `hint` + `hintMultiline` của bản quyết định, vì phím là Kbd chứ không là chữ |
| InlineEdit: trình sửa | Props của hàm render thêm `aria-describedby` (gợi ý hay lời báo) và `size: 'sm'` (điểm DescriptionList 10). So "không đổi" bằng `Object.is`, `Date` theo thời điểm, mảng thì so từng phần tử (TagInput). Rời khỏi với giá trị sai `validate`: ở lại chế độ sửa, hiện lời báo, không lưu (như ô của grid). Vào sửa đặt con trỏ ở cuối chữ. `disabled` cùng tác dụng với `readOnly` (không làm mờ giá trị). Textarea cao **84px** (E2 `.mk-fta`; con số 80px của bản quyết định là E3) |
| InlineEdit: rời khỏi và phím | "Rời khỏi" là `focusout` mà `relatedTarget` không nằm trong gốc InlineEdit theo DOM: popup của trình sửa (Select, DatePicker) nằm trong gốc dù hiện ở top layer, nên không tính; CSS dùng `:is(:focus-within, :has(:focus))` như ô sửa của grid. Quy tắc Enter/Esc của trình sửa chuyển từ `data-grid/hooks/edit-keys.ts` sang `src/internal/editor-keys.ts`, grid và InlineEdit dùng chung (§3.7). Nút sửa hiện khi có `:focus` (không chỉ `:focus-visible`) và không bao giờ bị "✓ Saved" che: khi nút đang hiện, chữ đứng trước nút; chỉ khi nút đang ẩn lúc nghỉ thì chữ thay chỗ nút (hình E2 (j), ảnh chuẩn lưu bằng cách rời ô) (§3.7, §4.3) |
| Timeline: thời gian | Thêm `now?: string` (như `today` của Calendar) cho story, ảnh chuẩn và trang server. Không có `timeZone`, trước khi biết múi của máy giờ được viết theo độ lệch ghi trong chính chuỗi (`+07:00`), không bỏ trống như DateTimePicker (Timeline chỉ hiển thị) (§3.4) |
| Timeline: chữ ngày của `Intl` | Mục sắp tới viết `{ weekday: 'long', day: '2-digit', month: '2-digit' }` của `Intl` rồi `labels.dateTimeSeparator` (" · ") rồi giờ: `vi-VN` ra "Thứ Hai, 16/11 · 14:30" (có dấu phẩy), mockup vẽ "Thứ Hai 16/11 · 14:30". Lib theo `Intl`, như "Tháng 9" của MonthPicker; không có năm (§3.4) |
| Timeline: cấu trúc | DOM theo từng variant (như Stepper chỉ render phần của variant): `gutter` có ô giờ trước mốc; `rail` có thêm bản sao của giờ ở đầu dòng phụ, chỉ hiện dưới 480px (TL1 (d)); `cards` sắp lại bằng lưới, tiêu đề luôn đứng trước dòng phụ trong DOM. Mốc luôn `aria-hidden` (tiêu đề phải nói điều mốc nói). Không có `icon` thì mốc là một chấm 6px. Một ngưỡng hẹp 480px cho cả ba (§3.10, §4.3) |
| Timeline: `gutter` | Dải nền khi trỏ (điểm Timeline 6) bị bỏ ở `prefers-contrast: more` như hover của List. `timeFormat="datetime"` viết hai dòng trong cột giờ (giờ trên, ngày dưới), như mục sắp tới của TL2 |
| Task 0 của Plan A | Ba sửa nhỏ còn lại của giai đoạn 7: kiểu `Date` của dòng mới ở chế độ batch, 1px của ô lọc khoảng trên Firefox Linux (chỉ khi không đổi ảnh chuẩn nào), chú thích "as specific" cũ trong `preferences.css` (§2) |
| Trang "Examples/Record page" | Không có mockup của trang ghép. Đây là công thức docs chỉ ghép khối đã duyệt và component có sẵn, không phải giao diện mới của lib. Plan C đăng một trang quyết định có ảnh chụp bản CRM, HRM và điện thoại cho chủ dự án xem **trước khi** tạo ảnh chuẩn của chúng, và sửa bố cục theo nhận xét (§8) |
| Phát hành | Mỗi plan export component của nó khi xong (A: `Stat`, `EmptyState`, `Rating`; B: `DescriptionList`, `DescriptionItem`, `InlineEdit`; C: `Timeline`, `TimelineItem`); một changeset `minor` cho `0.7.0` ở plan C. Chủ dự án vẫn là người publish |

---

## 2. Phạm vi và chia plan

| Plan | Nội dung | Phụ thuộc |
|---|---|---|
| **A** | Task 0 (món còn lại của giai đoạn 7). Token `--flg-text-lg`, `--flg-text-2xl`, `--flg-rating-empty`; icon `InboxIcon`, `StarIcon`. Prop `valueText` của **Progress**. **Stat** (K1), **EmptyState** (N1, N2) cùng prop **`empty` của DataGrid**, **Rating** (S2) | — |
| **B** | Primitive `editor-keys.ts` (dời từ grid), `use-focus-leave.ts`. **DescriptionList** và **DescriptionItem** (P1, P3), **InlineEdit** (E2, cả trên P3) | A |
| **C** | Primitive `relative-time.ts`, `use-now.ts`, phần mới của `zone.ts`. **Timeline** và **TimelineItem** (TL1, TL2, TL3). Trang **Examples/Record page** (CRM và HRM; không có mockup: một trang quyết định có ảnh chụp cho chủ dự án xem trước khi tạo ảnh chuẩn, §8), docs chung, fixtures, changeset `minor` → `0.7.0` | A, B |

- **Các plan chạy lần lượt** A → B → C, mỗi plan một PR theo quy trình giai đoạn 5–7 (bản nháp trong draft worktree, Opus viết plan, chủ dự án xem plan, thực thi, review từng task, review cả nhánh, sửa, PR, chủ dự án review, merge). B cần A vì cả hai cùng viết `values.ts`, `preferences.css`, `scripts/lib/contrast.ts`, `scripts/contrast-exceptions.ts`, `icons.tsx` và các danh sách kiểm tra gói. C cần A và B vì trang Record page ghép mọi khối.
- **Mỗi plan tự mang đủ phần của mình,** như giai đoạn 2–7:
  - Stories: mỗi phương án (mỗi `variant`) một hay nhiều story vẽ lại đúng các trạng thái của mockup (§7), cộng các story hành vi gắn `no-visual`.
  - Test các lớp ở §7, ảnh chuẩn visual (workflow `visual-update.yml`).
  - Trang MDX của component.
  - Danh sách `check:use-client`, `check:dist-css` (lớp mới trong `core.css`; lớp `flg-data-grid*` mới trong `data-grid.css`), các ca của `check:rsc`.
  - Check tương phản mới, nhãn của các dòng §4.9 được mở rộng và các dòng mới (§4.4) trong `scripts/lib/contrast.ts` và `scripts/contrast-exceptions.ts`.
  - Export từ `src/index.ts` và test của nó (`src/index.test.ts`).
  - Ghi lại ngưỡng `size-limit` (`pnpm size:record`).
- **Task 0 của Plan A** (bản quyết định "Món còn lại", ba mục cuối; như Task 0 của giai đoạn 6 Plan G):
  1. **Dòng mới ở chế độ batch đổi `Date` thành chuỗi:** dòng mới mà `initNewRow` cho một `Date`, bị xoá trong một lần sửa rồi đặt lại ở lần sau, mất kiểu vì `rowOf` trả `change.data` gộp dần của lần thêm. Sửa để giá trị ghi lại cùng loại với giá trị ban đầu của `initNewRow`, như mọi ô `datetime` khác (spec giai đoạn 7 §6.3). Test đỏ trước, rồi xanh.
  2. **Firefox Linux cắt 1px "01/11 – 14/11" ở cột 150px** (chữ rộng 83px, ô 82px). Chỉ sửa nếu cách sửa không đổi ảnh chuẩn nào của Chromium và WebKit (ví dụ một quy tắc chỉ cho ô chỉ đọc của ô lọc khoảng); nếu không có cách như vậy thì để nguyên và ghi vào mô tả PR, vì nới ô là quyết định giao diện.
  3. **Chú thích "as specific" cũ** trong `preferences.css` (quanh dòng 1129) viết lại cho đúng quy tắc hiện tại; không đổi CSS.
- **Thay đổi ở code cũ** (không đổi hành vi, ảnh chuẩn cũ giữ nguyên), chi tiết ở §5:
  - Plan A: `src/styles/theme/values.ts` (ba token); `src/internal/icons.tsx` (`InboxIcon`, `StarIcon`); `progress/Progress.tsx` (prop `valueText`, chỉ thêm; §6.3); `data-grid/` (`types.ts`, `parts/EmptyRow.tsx`, bàn phím của ô trống, `use-release-controls` chạy khi ô trống vẽ nội dung của `empty`); `data-grid.css` (`.flg-data-grid-empty-content[data-custom]`); `src/styles/index.css` (`stat.css`, `empty-state.css`, `rating.css`); `preferences.css`.
  - Plan B: `data-grid/hooks/edit-keys.ts` (lấy `savesOnEnter` và luật Esc từ `src/internal/editor-keys.ts`, cùng hành vi); `src/styles/index.css` (`description-list.css`, `inline-edit.css`); `preferences.css`.
  - Plan C: `src/internal/zone.ts` (`writtenOffset`, `wallClockAtOffset`); `src/styles/index.css` (`timeline.css`); `preferences.css`; `src/docs/` (Record page, Accessibility, Theming); fixtures; `.changeset/`.
- **Không đổi:** `Card`, `List`, `Stepper`, `Badge`, `Avatar`, `Skeleton`, `Field`, `Input`, `Textarea`, `Select`, `Kbd`, `RadioGroup`, `SegmentedControl`, `Button`, `IconButton` (các component mới dùng chúng hay dùng lại lớp CSS của chúng). `Progress` chỉ được thêm prop `valueText` (Plan A; §6.3); khi không dùng prop đó, hành vi và hình y như cũ.

**Ngoài phạm vi** (bản quyết định §1–§6 và các điểm Claude chốt; có thể làm ở giai đoạn sau):

- **Stat:** lưới thẻ (CSS grid của ứng dụng, docs có công thức); tự tính `delta` từ `trend`; biểu đồ có trục, tooltip của sparkline.
- **EmptyState:** hình minh hoạ lớn; tông khác `neutral` và `danger`.
- **Rating:** chấm theo phần mười khi nhập; chữ số "4,3" và số lượt (ứng dụng viết cạnh bên, điểm Rating 1).
- **DescriptionList:** mục trải một phần hàng (`span` 2 trên 3 cột); sắp xếp, nhóm.
- **InlineEdit:** sửa cả bản ghi một lần (công thức "Sửa cả khối" bằng form + Field ở docs); lịch sử thay đổi; khoá lạc quan và xung đột nhiều người; nút ✓/✗ (E1 không được chọn).
- **Timeline:** dòng thời gian ngang hay xen trái/phải; ô soạn ghi chú, nút lọc loại, tải thêm và cuộn vô hạn (công thức Record page ghép SegmentedControl, Textarea, Button); ảo hoá; nhãn nhóm dính thật khi cuộn (điểm Timeline 5); "tháng này" cho nhóm theo tháng.
- **RTL.**

---

## 3. Kiến trúc

### 3.1 Client và server

| Component | Phân loại | Lý do |
|---|---|---|
| `Stat` | Server-safe (`stat/Stat.tsx`, không `'use client'`) | Không hook. Định dạng số bằng `Intl` (bộ đệm `numberFormat` của `intl.ts`), sparkline là SVG tĩnh, Skeleton server-safe. Progress (client, `'use client'` ở `progress/Progress.tsx`) được render như một con, chỉ với props tuần tự hoá được: `valueText` chuỗi, không bao giờ `getValueText` (Claude chốt, §6.3). `renderLink` và hàm `deltaFormat` chạy ngay trên server khi Stat nằm trong Server Component, như `renderLink` của List |
| `EmptyState` | Server-safe (`empty-state/EmptyState.tsx`) | Chỉ là markup |
| `Rating` | Client (`rating/Rating.tsx`) | Trạng thái giá trị, xem trước khi trỏ, radio gốc, reset form |
| `DescriptionList`, `DescriptionItem` | Client (`description-list/DescriptionList.tsx`) | `DescriptionItem` cấp id cho `<dt>` (`useId`) và đưa nó cùng `labels` của list xuống `InlineEdit` qua context; context chỉ có ở client (Claude chốt). Props là ReactNode, chuỗi, số và boolean, nên một trang server viết thẳng `<DescriptionList><DescriptionItem label="Email">…</DescriptionItem></DescriptionList>` |
| `InlineEdit` | Client (`inline-edit/InlineEdit.tsx`) | Trạng thái sửa, lưu bất đồng bộ, focus; `onSave` là hàm nên InlineEdit luôn nằm trong một client component của ứng dụng |
| `Timeline`, `TimelineItem` | Client (`timeline/Timeline.tsx`; `TimelineItem` là phần đánh dấu `markPart` trong cùng file) | Đọc "bây giờ" và múi của máy sau khi mount, id của nhãn nhóm (`useId`). `TimelineItem` nằm trong file `'use client'`, nên khi một Server Component viết các mục, RSC chuyển chúng thành tham chiếu client và `collectChildren` đọc được (qua `resolveLazy`), đúng như `SelectItem` và `NavItem` (Claude chốt; tránh quy tắc "viết các `Step` trong component render `Stepper`" của spec giai đoạn 4 §3.1) |
| DataGrid `empty` | Client (như grid) | — |

- **Prop là hàm** (`onSelect` của Stat, `onSave`, `validate`, `display`, `editor` hàm của InlineEdit, `onValueChange` của Rating) chỉ có trong client component. `renderLink` và `deltaFormat` của Stat thì khác: Stat là server-safe, nên trong Server Component các hàm này chạy trên server.
- **`check:use-client`** thêm `Rating.tsx`, `DescriptionList.tsx`, `InlineEdit.tsx`, `Timeline.tsx`. `Stat.tsx`, `EmptyState.tsx`, `relative-time.ts`, `timeline-groups.ts`, `stat-format.ts` không có `'use client'`.
- **`check:rsc`** thêm: `Stat` (số có `format`, `delta`, `trend`, `href` với `renderLink`, `loading`, `progress` có `valueText` trả về tham chiếu client `Progress` với props tuần tự hoá được), `Progress` với `valueText` viết thẳng trong Server Component, `EmptyState` cả hai variant và `headingLevel`; các component client là tham chiếu client của chúng (`Rating`, `DescriptionList`, `DescriptionItem`, `InlineEdit`, `Timeline`, `TimelineItem`).

### 3.2 Variant

- Như spec giai đoạn 4 §3.2: `variant` nằm trên phần tử gốc và thành `data-variant`; phần con (`DescriptionItem`, `TimelineItem`) không nhận `variant`, CSS chọn giao diện qua gốc. Mỗi component một file CSS chứa mọi variant.

  | Component | `variant` (mặc định in đậm) | Phương án |
  |---|---|---|
  | Timeline | **`'rail'`** · `'gutter'` · `'cards'` | TL1, TL2, TL3 |
  | DescriptionList | **`'divided'`** · `'inset'` | P1, P3 |
  | EmptyState | **`'disc'`** · `'row'` | N1, N2 |

- Mặc định là phương án đầu và được đề xuất trên trang chọn (TL1, P1, N1). Stat, InlineEdit và Rating không có `variant`.
- Lib chỉ render phần của variant đang dùng (như Stepper): ô giờ của `gutter`, bản sao giờ ở dòng phụ của `rail` (§6.3).

### 3.3 Đọc các phần con

- **Timeline** đọc các `TimelineItem` từ `children` bằng `collectChildren` (`parts: ['timeline-item']`, qua Fragment và mảng; con khác: `devWarn`, bị bỏ), rồi tự render `<li>` của chúng, như Stepper đọc `Step` (điểm Timeline 8). Nhờ đọc trước, Timeline biết: nhóm của từng mục (§3.4), có mục nào có `end` không (khi có, mọi mục chừa chỗ cho `end` để giờ thẳng cột), và variant để render đúng phần. `TimelineItem` render ở ngoài Timeline thì không ra gì và `devWarn`, như `Step`.
- **DescriptionList không đọc con.** `DescriptionItem` là component thật; nó tự lấy `labels` từ context của list và cấp context `{ labelId }` cho con của nó. Đường kẻ và cột của P1 chỉ dùng CSS (bộ chọn anh em, container query), nên list không cần biết vị trí của từng mục.

### 3.4 Thời gian của Timeline

**Giá trị `time`** (của `TimelineItem`):

| Dạng | Ví dụ | Đọc bằng |
|---|---|---|
| Ngày | `'2021-03-03'` | `isIsoDate` của `date.ts`; ngày lịch, không phụ thuộc múi |
| Thời điểm có độ lệch | `'2026-11-14T10:42:00+07:00'`, `'2026-11-14T03:42:00Z'` | `parseInstant` của `zone.ts` (spec giai đoạn 7 §3.4) |

Chuỗi khác (kể cả ngày giờ không có độ lệch, vì lý do của spec giai đoạn 7 §3.2): `devWarn` một lời không chứa giá trị, mục coi như không có `time`. `<time dateTime>` luôn mang chuỗi gốc.

**Múi giờ.** `timeZone` hợp lệ (`isTimeZone`) thì dùng; sai thì `devWarn` và như không truyền; không truyền thì múi của máy (`useMachineTimeZone()`), chỉ biết sau khi mount. **Trước khi biết múi** (server và lần render hydrate, chỉ khi không có `timeZone`), giờ và ngày của một thời điểm được viết theo **độ lệch ghi trong chính chuỗi** (`writtenOffset`: `+07:00` → 420 phút, `Z` → 0), nên server và client viết như nhau và đúng với dữ liệu ghi theo múi của người dùng; sau khi mount viết lại theo múi của máy (Claude chốt; khác DateTimePicker để trống ô gõ, vì Timeline chỉ hiển thị). Docs khuyên truyền `timeZone` khi render ở server.

**"Bây giờ"** (`useNow`, §5): `now` (chuỗi thời điểm ISO có độ lệch, Claude chốt, như `today` của Calendar) thì dùng nó và không đọc đồng hồ; không có thì `undefined` trên server và lúc hydrate, rồi `Date.now()` sau khi mount, đọc lại khi trang hiện lại (`visibilitychange`), và mỗi 60 giây khi đang hiện nếu có mục viết `'relative'`. "Hôm nay" của nhóm là `todayIn(zone, now)` (ngày lịch của "bây giờ" trong múi đang dùng).

**Chữ của giờ** (mọi `Intl` đi qua `dateTimeFormat`/`usableLocale` của `intl.ts`; `calendar: 'gregory'`, `numberingSystem: 'latn'`):

| `timeFormat` | Thời điểm | Ngày |
|---|---|---|
| `'time'` (mặc định khi `groupBy="day"`) | `formatTime` của giờ treo tường (`vi-VN` "10:42", `en-US` "10:42 AM") | Với `groupBy="day"`: không có chữ (nhãn nhóm đã nói ngày; Claude chốt). Ứng dụng tự chọn `'time'` khi nhóm theo tháng hay không nhóm: như `'date'`. `<time>` vẫn có `dateTime` và `title` |
| `'date'` | `formatDate` của ngày trong múi ("14/11/2026") | `formatDate` ("03/03/2021", đúng TL1–3 (c)) |
| `'datetime'` (mặc định khi `groupBy` là `'month'` hay `'none'`) | `formatDate` + `labels.dateTimeSeparator` (" · ") + `formatTime`: "14/11/2026 · 10:42". `gutter`: hai dòng, giờ trên, ngày dưới (§4.3) | Như `'date'` |
| `'relative'` | Sau khi biết "bây giờ": `Intl.RelativeTimeFormat(locale)` (dưới đây); trước đó: như `'datetime'` (bản quyết định §6) | Như `'date'` |

- **Tương đối** (`relativeTime(instant, now, locale, days)`, §5): khoảng cách `d = instant − now`. **Dưới một ngày** (`|d| < 24 giờ`): `|d| < 60 giây` → `format(0, 'second')` ("bây giờ", "now"); dưới 60 phút → phút; còn lại → giờ (`numeric: 'auto'`; "5 phút trước", "1 giờ trước"). **Từ 24 giờ**: `days` là số **ngày lịch** từ "hôm nay" tới ngày của mục, **trong múi của Timeline** (cùng `dayOf` và "hôm nay" mà nhóm ngày dùng; chưa có múi thì theo độ lệch ghi trong chuỗi như nhóm), nên chữ luôn khớp với nhãn nhóm (review PR #65: mục 47 giờ trước nằm dưới nhóm 12/11 không còn là "Hôm qua"). `days` là 0 (ngày 25 giờ khi lùi đồng hồ) hay ngược dấu với `d` (hai độ lệch ghi trong chuỗi cách xa nhau, khi chưa có múi) → vẫn là giờ. `|days| < 7` → `format(days, 'day')` với `numeric: 'auto'` ("Hôm qua", "Hôm kia", "3 ngày trước", "Ngày mai"; `en-US` "yesterday", "2 days ago"); `|days| < 30` → tuần `trunc(days / 7)`; `|days| < 365` → tháng `dấu × min(11, trunc(|days| / 30))`; còn lại → năm `trunc(days / 365)`; tuần, tháng, năm dùng `numeric: 'always'` ("1 tuần trước", "3 tuần trước", "1 tháng trước", "1 năm trước", "sau 2 tuần nữa"; không còn "tuần trước", "tháng trước", vì đó là tuần, tháng lịch trước, không phải 7 hay 30 ngày). Mỗi đơn vị lấy phần nguyên về phía 0 (`Math.trunc`), nên 5 phút 59 giây là "5 phút trước". Không có "hôm nay" (không xảy ra khi đã viết chữ tương đối, nhưng hàm vẫn trọn vẹn): đếm số ngày tròn đã trôi qua. Đã thử với Node 24 (ICU 78.2): `vi-VN` "5 phút trước", "Hôm qua", "Hôm kia", "sau 2 giờ nữa", "1 tuần trước", "1 tháng trước", "3 tháng trước"; `en-US` "5 minutes ago", "yesterday", "2 days ago", "1 week ago", "in 2 hours".
- **Mục sắp tới** (`upcoming`) luôn viết ngày và giờ, bất kể `timeFormat` (điểm Timeline 1): `{ weekday: 'long', day: '2-digit', month: '2-digit' }` của `Intl`, rồi `labels.dateTimeSeparator`, rồi `formatTime`: `vi-VN` "Thứ Hai, 16/11 · 14:30", `en-US` "Monday, 11/16 · 2:30 PM". Mục sắp tới chỉ có ngày thì chỉ có phần ngày. Không có năm, vì việc sắp tới thường gần (Claude chốt). Mockup vẽ "Thứ Hai 16/11" không dấu phẩy; lib theo chữ của `Intl` như MonthPicker theo "Tháng 9" (spec giai đoạn 7 §3.3), chủ dự án nên đọc.
- **`title`** của `<time>`: thời điểm: `{ weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' }` + dấu cách + `formatTime` ("Thứ Bảy, 14/11/2026 10:42", đúng mockup); ngày: `formatDate` ("03/03/2021", đúng mockup).

**Nhóm** (`groupBy: 'day' | 'month'`; hàm thuần `groupItems` của `timeline/timeline-groups.ts`):

1. Đi qua các mục theo thứ tự ứng dụng đưa (mới nhất trước hay cũ nhất trước đều được). Khoá của mục: `'upcoming'` nếu `upcoming`; không thì ngày (`'YYYY-MM-DD'`, của thời điểm trong múi đang dùng) hay tháng (`'YYYY-MM'`); mục không có `time` (hay `time` sai dạng) không có khoá.
2. Mục có khoá khác khoá của nhóm đang mở thì mở nhóm mới; mục không có khoá vào nhóm đang mở; mục không có khoá đứng trước mọi nhóm nằm thẳng trong danh sách gốc, trước nhóm đầu (Claude chốt). Cùng một khoá xuất hiện lại sau một khoá khác thì mở nhóm mới (thứ tự là của ứng dụng).
3. **Các mục `upcoming` liền nhau** thành một nhóm nhãn `labels.upcoming` ("Upcoming"), đúng chỗ chúng có trong thứ tự (điểm Timeline 1).
4. **Nhãn nhóm ngày:** sau khi biết "bây giờ", hôm nay → `labels.today` ("Today"), hôm qua → `labels.yesterday` ("Yesterday"), ngày mai → `labels.tomorrow` ("Tomorrow"); ngày khác, và mọi ngày trước khi biết "bây giờ", → `formatDate` ("05/11/2026", đúng mockup). **Nhãn nhóm tháng:** `formatMonthYear` ("tháng 11 năm 2026", "November 2026").
5. `groupBy="none"`: không có nhóm; mục `upcoming` vẫn vẽ và đọc là sắp tới.

### 3.5 Định dạng số của Stat (`stat/stat-format.ts`)

- **Giá trị:** `value` là số hữu hạn → `numberFormat(locale, format).format(value)`; số không hữu hạn → `devWarn`, hiện `labels.noValue` ("—"); `null`/`undefined` → `labels.noValue`; chuỗi hay ReactNode khác → hiện nguyên. Đã thử khi viết spec (Node 24): `vi-VN` `{ style: 'currency', currency: 'VND', notation: 'compact', maximumFractionDigits: 2 }` → "1,28 T ₫"; `en-US` → "₫1.28B"; `{ notation: 'compact', compactDisplay: 'long' }` không có tiền tệ → "1,28 tỷ". K1 vẽ "1,28 tỷ ₫": ứng dụng muốn đúng chữ đó thì truyền chuỗi, hay `format` rút gọn dài cùng `suffix` (docs chỉ cả hai).
- **Mức thay đổi** (`delta`, số hữu hạn; không hữu hạn → `devWarn`, không có chip):
  - **Độ lớn:** `deltaFormat` là hàm → `deltaFormat(|delta|, locale)`; là tuỳ chọn `Intl` → `numberFormat(locale, options).format(|delta|)`; không có → tỉ lệ: `{ style: 'percent', maximumFractionDigits: 1 }` ("12,5%", "12.5%").
  - **Dấu do lib viết** (Claude chốt): `delta > 0` → "+" trước độ lớn, `delta < 0` → "−" (U+2212), `delta = 0` → không dấu. K1 vẽ "−3" và "+0,4 điểm"; `Intl` viết "-3" (U+002D) ở `vi-VN` và `en-US` nên lib không dùng dấu của `Intl`.
  - **Chữ ẩn:** `labels.increase(amount)` ("Up 12.5%"), `labels.decrease(amount)`, `labels.unchanged` ("No change"), với `amount` đúng là chuỗi độ lớn (điểm Stat 3).
  - **Tốt hay xấu** (`data-trend` trên gốc và trên chip): `goodDirection` `'up'` (mặc định): tăng tốt, giảm xấu; `'down'`: ngược lại; `'none'`: trung tính; `delta = 0`: trung tính. Mũi tên: lên khi `delta > 0`, xuống khi `< 0`, không có khi `0`.
- **Sparkline** (`trendPoints(trend)`): các số hữu hạn của `trend` (số khác: `devWarn`, bị bỏ); ít hơn 2 số thì không vẽ. Điểm thứ `i` của `n`: `x = i × 100 / (n − 1)`, `y = 29 − (v − min) / (max − min) × 26` (khung `0 0 100 32`, cách mép trên và dưới 3, đúng các điểm của K1 từ `0,29` tới `100,3`); `max = min` thì `y = 16`. Số viết tối đa hai chữ số lẻ.

### 3.6 Form, Field và reset

| Component | Gửi form | Field |
|---|---|---|
| `Rating` (nhập) | Các radio gốc cùng `name` (sinh bằng `useId` khi không có), `value` là `"4"` hay `"3.5"`; chưa chấm thì không gửi gì. `form` và `required` gắn vào mọi radio. `disabled` làm mọi radio `disabled` | `markAsFieldGroup` như SegmentedControl: nhãn của Field đặt tên nhóm qua `aria-labelledby`; mô tả và lỗi qua `aria-describedby` của nhóm; `invalid`, `required`, `disabled` từ `useFieldProps` |
| `Rating` (`readOnly`) | Có `name` thì một `<input type="hidden">` mang giá trị (rỗng khi `null`), như một input chỉ đọc vẫn được gửi (Claude chốt) | Không phải control của Field (là `role="img"`) |
| `InlineEdit` | Không gửi form: mỗi lần lưu là `onSave` | Không phải control của Field; tên lấy từ `DescriptionItem` (§6.3) |

- **Reset form** (Rating): `useFormReset` trả uncontrolled về `defaultValue` (hay chưa chấm) và viết lại `checked` của các radio cho Rating controlled, đúng như SegmentedControl; bỏ xem trước.

### 3.7 Focus và phím của InlineEdit

**Máy trạng thái** (`inline-edit/inline-edit-state.ts`, reducer thuần để test riêng):

| Trạng thái | Vào khi | Ra khi |
|---|---|---|
| `idle` | Đầu tiên; sau huỷ; sau lưu xong | Bấm nút sửa, bấm vùng giá trị (§6.3) → `editing` với bản nháp = `value` |
| `editing` | — | Lưu (Enter, Ctrl/⌘+Enter của textarea, `commit()`, rời khỏi) → `validate` sai: ở lại, lỗi `validate`; không đổi: `idle`, không gọi `onSave`; đổi: gọi `onSave` → `Promise` thì `saving`, không thì `idle` + đã lưu. Huỷ (Esc, `cancel()`) → `idle` |
| `saving` | `onSave` trả `Promise` | Hoàn tất → `idle` + đã lưu; bị từ chối (hay `onSave` throw) → `editing`, giữ bản nháp, lời báo `error.message` (khi là `Error` có `message` khác rỗng) hay `labels.saveFailed` |

- **So "không đổi":** `Object.is`; hai `Date` thì cùng thời điểm (`getTime()`, như DataGrid so); hai mảng thì cùng độ dài và từng phần tử so như thế (Claude chốt, cho TagInput; `Date` thêm sau review PR #64). Đối tượng khác so theo tham chiếu, tài liệu nói rõ; không thêm prop `isEqual`.
- `validate(next)` trả chuỗi khác rỗng là lỗi; `undefined` hay `''` là hợp lệ. Chỉ chạy khi lưu (không mỗi phím, như spec giai đoạn 7 §3.5); lời báo giữ tới lần lưu kế tiếp hay huỷ.
- **Giá trị đổi từ bên ngoài** khi đang sửa: bản nháp giữ nguyên (không xử lý xung đột, ngoài phạm vi). Đang `saving` thì Esc, Enter và rời khỏi không làm gì.
- `readOnly` hay `disabled` thành `true` khi đang sửa: bản nháp bị bỏ, về `idle` (Claude chốt).

**Phím** (bắt ở gốc InlineEdit, pha nổi bọt; bỏ qua khi `defaultPrevented` hay đang gõ IME, như mọi phím của lib). Quy tắc dùng chung với chế độ `cell` của DataGrid, dời vào `src/internal/editor-keys.ts` (Plan B, grid không đổi hành vi):

- **`savesOnEnter(target, root)`**: Enter không lưu khi nó đến từ Textarea, từ phần tử nằm trong một `[aria-expanded="true"]` mà `root` chứa (popup của trình sửa đang mở: Enter là chọn mục của popup, điểm DescriptionList 3; một phần tử mở rộng bao ngoài cả trình sửa, như mục của cây hay hàng mở rộng, không tính — review PR #64), hay từ một nút không phải trigger combobox (ngày của lịch, nút ± của NumberInput). InlineEdit lưu bằng Enter trần khi `savesOnEnter` đúng; trình sửa `'textarea'` lưu bằng Ctrl+Enter hay ⌘+Enter (`ctrlKey || metaKey`, mọi nền).
- **`escapeIsEditors(target, root)`**: Esc thuộc về trình sửa khi `target` nằm trong một `[aria-expanded="true"]` mà `root` chứa (như `savesOnEnter`) hay trong `root` đang có một popup mở (`:popover-open`, `dialog[open]`); Esc kế tiếp mới huỷ (như ô sửa của grid, spec giai đoạn 6 §6.3). Huỷ thì focus về nút sửa.

**Rời khỏi** (`useFocusLeave(rootRef, onLeave)`, §5): `focusout` mà `relatedTarget` không nằm trong gốc theo DOM là rời khỏi. Popup của Select, DatePicker, Combobox nằm trong gốc theo DOM (lib không portal popup) dù hiện ở top layer, nên chọn trong popup không phải rời khỏi (điểm DescriptionList 3, bản quyết định §5). `relatedTarget` là `null`: chờ một task; nếu cửa sổ mất focus (`!document.hasFocus()`) thì không phải rời khỏi (người dùng quay lại chỗ đang gõ, như spec giai đoạn 7 §3.5), nếu `document.activeElement` vẫn nằm trong gốc thì không, còn lại là rời khỏi (bấm vào chỗ không nhận focus ngoài InlineEdit). Nếu `focusout` do một lần bấm (`pointerdown`/`mousedown`, pha capture, trên document) trong gốc gây ra thì không phải rời khỏi khi nó không có đích hay có đích là **tổ tiên của gốc** (WebKit không focus nút vừa bấm mà chuyển focus lên tổ tiên nhận focus được, như panel của Tabs hay Dialog); một task sau, nếu focus vẫn chưa ở đâu (`body`) hay vẫn ở tổ tiên đó, hook trao focus cho phần tử đầu tiên trong gốc nhận được focus trong: control của `<label>` vừa bấm (`label.control`, không `disabled`; WebKit không focus nó khi bấm nhãn, như khi bấm chính radio), control vừa bấm (`closest(CONTROL_SELECTOR + ', [tabindex]')`, danh sách của `controls.ts`), phần tử vừa mất focus; không phần tử nào nhận được thì là rời khỏi. Đích nào khác nằm ngoài gốc vẫn là rời khỏi ngay, có bấm hay không: popup của thư viện khác portal ra ngoài gốc, mở khi bấm và nhận focus (như Radix), giữ được focus; popup nhận focus trong task chờ (sau khi focus không đi đâu) cũng vậy: là rời khỏi, focus không bị kéo về (review PR #65). Rời khỏi thì lưu như Enter; giá trị sai `validate` thì ở lại `editing` với lời báo, focus không bị kéo về (Claude chốt). **CSS** không dựa vào `:focus-within` cho trạng thái "đang có focus" (không đi qua top layer ở Chromium và WebKit, spec giai đoạn 7, `data-grid.css`): mọi quy tắc như vậy viết `:is(:focus-within, :has(:focus))`.

**Focus:**

- Vào sửa: trình sửa có `autoFocus`; sau commit, nếu focus chưa nằm trong vùng sửa, InlineEdit focus phần tử focus được đầu tiên của nó (trình sửa của ứng dụng không hỗ trợ `autoFocus`). Ô chữ và textarea đặt con trỏ ở cuối chữ (như Enter/F2 của grid).
- Lưu xong hay huỷ: focus về nút sửa, **chỉ khi** focus đang nằm trong InlineEdit hay đã rơi về `<body>` vì trình sửa bị khoá (lưu do rời khỏi thì không kéo focus về).
- Lưu thất bại: focus về trình sửa (`readOnly` của lúc lưu đã bỏ).

**Thông báo:** một vùng live lịch sự riêng (`useAnnounce`) đọc `labels.saved` khi lưu xong và lời báo khi lưu thất bại (điểm DescriptionList 4). Lỗi `validate` sau một phím không đọc qua vùng live: trình sửa giữ focus và có `aria-invalid` cùng `aria-describedby` trỏ vào lời báo, như Input trong Field. Lỗi `validate` khi rời khỏi thì vùng live đọc lời báo: focus đã ở chỗ khác, trình sửa vẫn mở mà không ai nói (review PR #64).

**Nút sửa trong giây "đã lưu"** (Claude chốt): lưu bằng Enter đưa focus về nút sửa (trên), nên "✓ Saved" không được che nút đó. Nút sửa **không bao giờ ẩn** khi nó có focus, khi hàng dưới con trỏ hay khi `(hover: none)` (§4.3). Trong khoảng 1 giây sau khi lưu:

- Nút đang hiện (có focus, trỏ, cảm ứng): "✓ Saved" đứng **ngay trước** nút (phía đầu dòng), nút giữ chỗ và vòng focus của nó.
- Nút đang ẩn lúc nghỉ (`opacity: 0`, không focus, không trỏ, có hover): "✓ Saved" **thay chỗ** nút ở cuối hàng. Đây là hình E2 (j), tức trường hợp lưu do rời khỏi (focus đã đi nơi khác).

Vùng live đọc "Saved" trong cả hai trường hợp.

### 3.8 HTML từ server và hydrate

| Điều | Cách làm |
|---|---|
| Stat, EmptyState | HTML đủ từ server; chữ số theo `locale`, giống nhau trên server và client trừ khi bản ICU khác (§10) |
| Rating | Radio gốc từ server với `checked` của `value`/`defaultValue`; xem trước khi trỏ chỉ có sau khi hydrate |
| DescriptionList, InlineEdit | HTML đủ từ server ở trạng thái `idle`; id từ `useId` khớp khi hydrate. Gợi ý phím của textarea dùng `<Kbd keys="mod">` (Ctrl trên server, ⌘ sau khi mount trên Apple, spec giai đoạn 6 §3.3) |
| Timeline có `now` và `timeZone` | Chữ đủ từ server, kể cả "Hôm nay", "Hôm qua" và giờ tương đối |
| Timeline không có `now` | Server và lần hydrate: nhãn nhóm là ngày ("14/11/2026"), giờ tương đối là giờ tuyệt đối; sau khi mount mới có "Hôm nay"/"5 phút trước" (bản quyết định §6) |
| Timeline không có `timeZone` | Server và lần hydrate: giờ theo độ lệch ghi trong chuỗi (§3.4); sau khi mount theo múi của máy, nhóm có thể đổi nếu múi khác |
| DataGrid `empty` | Như ô trống cũ: ô trống render từ server khi `data` rỗng |

### 3.9 Chuyển động và giảm chuyển động

| Phần | Chuyển động | Khi `prefers-reduced-motion: reduce` |
|---|---|---|
| Stat bấm được khi trỏ | Nhấc 1px, bóng đậm hơn, nền trỏ, trong `--flg-duration-fast` (K1 `.mk-st` `transition`) | Token thời lượng về `0ms`: đổi ngay |
| Sao của Rating khi trỏ | Phóng 1.15 trong `--flg-duration-fast` (S2 `.mk-star`) | Đổi ngay (token) |
| InlineEdit "đã lưu" | Dải màu thành công và "✓ Saved" hiện ngay, giữ 1000 ms, rồi mờ dần trong `--flg-duration-normal` và biến mất (E2 (j); điểm DescriptionList 2) | Không có dải chớp (quy tắc viết tay trong khối `prefers-reduced-motion` của `preferences.css`); "✓ Saved" hiện 1000 ms rồi ẩn ngay (token) |
| Nút sửa hiện khi trỏ | `opacity`, không chuyển (E2); "✓ Saved" đổi chỗ (cuối hàng hay trước nút, §4.3) cũng không chuyển | — |
| Skeleton của Stat đang tải, Spinner của InlineEdit đang lưu | Của Skeleton `pulse` và Spinner | Quy tắc có sẵn (spec giai đoạn 4 §3.3) |

Khối `prefers-reduced-motion` của `preferences.css` thêm đúng một quy tắc (bỏ dải chớp của InlineEdit).

### 3.10 Container query và ngưỡng hẹp

| Component | Container | Ngưỡng | Đổi gì |
|---|---|---|---|
| `Timeline` (mọi variant) | Gốc `<ol>`: `container: flg-timeline / inline-size` | `width < 480px` (TL1 "dưới ~480 px, như Stepper"; điểm Timeline 4) | `rail`: giờ xuống đầu dòng phụ. `gutter`: cột giờ 50px, khoảng 10px, nhãn nhóm thành hàng riêng. `cards`: khoảng 10px, đệm thẻ `10px 12px 12px` |
| `DescriptionList` | Gốc `<dl>`: `container: flg-description-list / inline-size` | `width < 480px` → một cột; `columns={3}` và `480px ≤ width < 720px` → hai cột (Claude chốt; điểm DescriptionList 6: hai cột ở thẻ 650px, tức `<dl>` 614px, một cột ở 360px, tức 324px) | Mọi mục `grid-column: 1 / -1` ở dạng một cột (một container không tự đổi cột của chính nó được, nên các mục trải cả hàng) |
| `EmptyState` `row` | Gốc: `container-type: inline-size` (chỉ `row`) | `width < 560px` (N2) | Nút xuống dưới chữ |

- Ngưỡng viết theo cú pháp khoảng, cặp `(max-width: 479px)` / `(min-width: 480px)` như Stepper (spec giai đoạn 4 §3.5), và gốc là container có tên để một Timeline hay DescriptionList lồng trong container của người dùng không bị áp nhầm. Gốc container đầy hàng bằng chuỗi từ khoá kéo giãn của Stepper (`width: 100%`, `-webkit-fill-available`, `-moz-available`, `stretch`), vì một container `inline-size` không lấy cỡ từ nội dung (§10).

### 3.11 Cấu trúc file bổ sung

```
src/internal/        editor-keys.ts (B), use-focus-leave.ts (B), relative-time.ts (C), use-now.ts (C),
                     zone.ts (C: writtenOffset, wallClockAtOffset), icons.tsx (A: InboxIcon, StarIcon)
src/components/stat/         Stat.tsx (server-safe), stat-format.ts, index.ts
src/components/empty-state/  EmptyState.tsx (server-safe), index.ts
src/components/rating/       Rating.tsx ('use client'), rating-steps.ts, index.ts
src/components/description-list/
                             DescriptionList.tsx ('use client': DescriptionList, DescriptionItem), index.ts
src/components/inline-edit/  InlineEdit.tsx ('use client'), inline-edit-state.ts, index.ts
src/components/timeline/     Timeline.tsx ('use client': Timeline, TimelineItem), timeline-groups.ts,
                             timeline-time.ts, index.ts
src/components/data-grid/    types.ts, labels.ts, parts/EmptyRow.tsx, hooks/edit-keys.ts, hooks/ (bàn phím ô trống)
src/styles/components/       stat.css (A), empty-state.css (A), rating.css (A), data-grid.css (A),
                             description-list.css (B), inline-edit.css (B), timeline.css (C)
src/docs/                    RecordPageExample.mdx, RecordPageExample.stories.tsx, record-page-example/ (C)
scripts/                     lib/contrast.ts, contrast-exceptions.ts (A, B, C), check-dist-css.ts (A–C)
```

---

## 4. Token và giao diện

### 4.1 Mockup đã duyệt

Các file nằm ở `docs/superpowers/specs/mockups/`; CSS đọc được của từng phương án nằm ở `.superpowers/mockups/pages/*.src.html` (lớp `mk-` của phương án đó; trang đã build có CSS của lib trên dòng đầu), ảnh chụp ở `.superpowers/mockups/shots/` (`tl1.png`, `tl2.png`, `tl3.png`, `p1.png`, `p3.png`, `e2.png`, `k1.png`, `n1.png`, `n2.png`, `s2.png`). Chủ dự án chọn ngày 2026-12-05 ([trang chọn](https://claude.ai/artifact/UX63KkeMGRJQkMw6rTS4DR)).

| File | Câu | Đã chọn | Không chọn (không làm) |
|---|---|---|---|
| `phase-8-timeline.html` | TL | TL1 → `rail` (`mk-t1`), TL2 → `gutter` (`mk-t2`), TL3 → `cards` (`mk-t3`); phần chung `mk-tl` | — |
| `phase-8-fields.html` | P | P1 → `divided` (`mk-p1`), P3 → `inset` (`mk-p3`); phần chung `mk-dl`, `mk-item`, `mk-span`, `mk-empty`, `mk-link` | P2 lưới xếp chồng |
| | E | E2 hiện khi trỏ, chỉ dùng phím (`mk-ie`, `mk-ie-v`, `mk-ie-ed`, `mk-iedl`, `mk-pen`, `mk-pen2`, `mk-band`, `mk-flash`, `mk-hint`, `mk-busy`, `mk-add`, `mk-saved`, `mk-fin`, `mk-fta`, `mk-locked`) | E1 bút chì + nút ✓ ✗, E3 khung ô nhập ẩn |
| `phase-8-stats.html` | K | K1 tối giản (`mk-st`, `[data-choice=k1]`) | K2 ô icon, K3 vùng biểu đồ |
| | N | N1 → `disc`, N2 → `row` (`mk-es`, `mk-es-in`, `[data-choice=n1/n2]`, `mk-grid-empty`) | N3 khung nét đứt |
| | S | S2 sao màu nhấn (`mk-rt`, `mk-star`, `[data-choice=s2]`) | S1 sao vàng, S3 ô điểm |

- **Mọi số liệu ở §4.3** lấy từ CSS `mk-` của đúng phương án đó, hay từ lớp của lib mà mockup dùng (`flg-surface`, `flg-card`, `flg-progress`, `flg-skeleton`, `flg-button`, `flg-input`, `flg-textarea`, `flg-select`, `flg-kbd`, `flg-avatar`, `flg-field-*`, `flg-data-grid-*`). Mockup dùng chung token của lib, nên dark khác light chỉ ở giá trị token.
- **Phần khung của trang mockup** (nhãn `mk-tag`, con trỏ vẽ tay `mk-cursor`, `mk-cur`, khung điện thoại `mk-phone`, các lưới đặt thẻ `mk-krow`, `mk-k2x2`, `mk-pgrid`, `mk-egrid`, bề rộng `mk-w650`, `mk-w360`, `mk-ecard`, lát cắt `mk-slice`, trang "Khách hàng" `mk-page`, tiêu đề `mk-title`) không thuộc component. Nội dung mẫu (Lumen, Công ty TNHH An Phát, Lê Thu Hà, Nguyễn Minh Anh; tệp đính kèm `mk-tl-file`; động từ chữ thường `mk-tl-verb`; người kèm Avatar `mk-person`; số và lượt đánh giá `mk-rt-num`, `mk-rt-count`) là nội dung của người dùng, dựng lại trong story và trang Record page.
- **InlineEdit trên P3** không có mockup riêng; nó theo E2 với các thay đổi của điểm DescriptionList 9 (§4.3).

### 4.2 Token mới

**Token cỡ chữ** (base, mọi theme; điểm Stat 1). Thang hiện có dừng ở `--flg-text-md` 15.5px:

| Token | Giá trị | Dùng ở |
|---|---|---|
| `--flg-text-lg` | `1.25rem` (20px) | Tiêu đề EmptyState `lg` (N1, N2 `.mk-es[data-size=lg] .mk-es-title`); số của Stat `sm` (ngoài mockup) |
| `--flg-text-2xl` | `1.75rem` (28px) | Số của Stat (K1 `.mk-st-val`) |

Tên `xl` để trống cho 24px (số của K2, không được chọn), để thang không phải đổi tên khi cần (Claude chốt). Trang Theming tự có hai token qua bảng token.

**Token dẫn xuất,** để script tương phản đo đúng thứ CSS dùng (cách của `--flg-stepper-ring`, spec giai đoạn 4 §4.2):

| Token | Mặc định | `prefers-contrast: more` | Dùng ở |
|---|---|---|---|
| `--flg-rating-empty` | `color-mix(in srgb, var(--flg-text-muted) 70%, transparent)` (S2 `--mk-empty`; điểm Rating 3) | `var(--flg-text-muted)` | Viền sao trống của Rating |

**Màu mới không thành token** (trang trí hay đo bằng `withOpacity` trong script, như dải nhóm của grid):

| Màu | Giá trị | Dùng ở |
|---|---|---|
| Dải của P3 | `color-mix(in srgb, var(--flg-control-track) 60%, transparent)` (P3 `--mk-band`) | Nền mỗi mục của DescriptionList `inset` |
| Chip thay đổi | `color-mix(in srgb, <màu tốt/xấu> var(--flg-status-bg-alpha), transparent)` (K1 `.mk-dl`) | Chip của Stat, như Badge trạng thái |
| Dải chớp "đã lưu" | `color-mix(in srgb, var(--flg-success) var(--flg-status-bg-alpha), transparent)` (E2 `.mk-flash`) | InlineEdit vừa lưu |
| Vòng của đĩa N1 lỗi | `color-mix(in srgb, var(--flg-danger) 14%, transparent)` (N1) | EmptyState `disc` `tone="danger"` |
| Bóng của sao đã tô | `drop-shadow(0 2px 4px color-mix(in srgb, var(--flg-accent-solid) 45%, transparent))` (S2) | Rating |
| Đường ray | `color-mix(in srgb, var(--flg-text-muted) 45%, transparent)` (`mk-tl` `--mk-line`; là "đường mờ" của Stepper, spec giai đoạn 4 §4.2) | Ray của Timeline, đoạn nối thẻ của `cards` |

**Quy tắc hiệu năng** (bổ sung danh sách `backdrop-filter` của spec giai đoạn 2 §4.2): mỗi thẻ của Timeline `cards` và đĩa của EmptyState `disc`. Docs khuyên `cards` cho dòng thời gian vừa phải (như List `cards`, spec giai đoạn 4 §10).

### 4.3 Kích thước và giao diện từng phần

Trong mục này "kính" là các khai báo của `.flg-surface` (nền tint, viền gradient 1px, `backdrop-filter`); "màu tông" của một mục là `--flg-accent-solid`/`--flg-accent-text` (accent), `--flg-success`, `--flg-warning`, `--flg-danger` theo `tone`.

#### Stat (K1)

- **Thẻ** (`.flg-stat.flg-surface`; K1 `.mk-st`, `[data-choice=k1] .mk-st`): kính của Surface (bo `--flg-radius-lg`, `--flg-glass-shadow`); `position: relative; isolation: isolate`; cột dọc, khoảng cách 8px; `box-sizing: border-box; min-width: 0`; đệm 16px; chữ `--flg-text`, `--flg-font-sans`; `transition` của `box-shadow` và `translate` trong `--flg-duration-fast` `--flg-ease`. Thẻ rộng bằng ô lưới của ứng dụng (K1 (a) bốn thẻ ở ≈1300px, (d) 2 × 2 ở 650px).
- **Đầu** (`.mk-st-head`): hàng, căn giữa dọc, khoảng cách 6px, `min-width: 0`, màu `--flg-text-muted`. Icon (`.mk-st-ico`) 16px, không co. Nhãn (`.mk-st-label`): `--flg-text-sm` đậm `--flg-weight-medium`, `line-height: 1.3`, màu `--flg-text-muted`, một dòng, dài thì "…".
- **Hàng số** (`.mk-st-mid`): hàng, `align-items: flex-end`, hai đầu, khoảng cách 12px, cao tối thiểu 32px.
  - Số (`.mk-st-val`): `--flg-text-2xl` (28px), đậm `--flg-weight-semibold`, `line-height: 1.15`, `letter-spacing: -.01em`, chữ số đều, không xuống dòng, màu `--flg-text`.
  - `suffix` (`.mk-st-of`), trong cùng phần tử sau một dấu cách: `--flg-text-md` đậm `--flg-weight-medium`, `letter-spacing: 0`, màu `--flg-text-muted` ("9 / 12 ngày").
  - Sparkline (`.mk-spark`): SVG `viewBox="0 0 100 32" preserveAspectRatio="none"`, 84 × 30px, không co, cách đáy 3px, `overflow: visible`; `<polyline>` không tô, nét 2 màu của xu hướng, đầu và góc tròn, `vector-effect: non-scaling-stroke`. Màu: tốt `--flg-success`, xấu `--flg-danger`, trung tính hay không có `delta` `--flg-accent-solid` (K1 `[data-tone=good/bad]`; điểm Stat 6).
- **Chân** (`.mk-st-foot`): hàng được xuống dòng, căn giữa dọc, khoảng cách `4px 8px`, cao tối thiểu 22px.
  - **Chip thay đổi** (`.mk-dl` + K1): `inline-flex`, không co, căn giữa, khoảng cách 3px, đệm `3px 8px 3px 6px`, bo `--flg-radius-full`, nền màu chip (§4.2), chữ màu tốt/xấu `--flg-text-xs` đậm `--flg-weight-semibold` `line-height: 1.3` chữ số đều không xuống dòng; `ArrowIcon` 12px, nét 2.6. **Trung tính** (ngoài mockup; Claude chốt): như Badge `neutral`: nền `--flg-control-track`, chữ `--flg-text`; không có mũi tên khi `delta = 0`.
  - So sánh (`.mk-st-cmp`): `--flg-text-xs`, `line-height: 1.4`, màu `--flg-text-muted`, `min-width: 0`.
  - **Thanh tiến độ** (K1 thẻ "Ngày phép còn lại"): `Progress` `thin` `md`, `showValue`, chiếm hết chân (`flex: 1`); nhãn `--flg-text-xs` màu `--flg-text-muted`, chữ giá trị `--flg-text-xs`, hàng đầu cao tối thiểu 16px (K1 `.mk-st .flg-progress-*`). Có cả `delta` lẫn `progress` (ngoài mockup): thanh xuống một hàng riêng sau chân.
- **Bấm được** (`href`/`onSelect`; `data-interactive`): liên kết kéo giãn của ListItem (nhãn là `<a>`/`<button>`, `::after` phủ cả thẻ, bo theo thẻ; spec giai đoạn 4 §4.3 List); cả thẻ `cursor: pointer`.
  - Trỏ (K1 (b) thẻ 1, `@media (hover: hover)`): `translate: 0 -1px`; `box-shadow: var(--flg-glass-shadow), var(--flg-list-card-shadow-hover)`; lớp `::before` (phủ kín, `z-index: -1`, bo theo thẻ, không nhận con trỏ) nền `--flg-list-card-hover-bg` (K1 `.mk-st.mk-hover`), như List `cards`.
  - Focus (K1 (b) thẻ 2): thẻ `z-index: 1`, `outline: 2px solid var(--flg-focus-outline-color); outline-offset: 2px; box-shadow: var(--flg-focus-ring)` khi nhãn khớp `:focus-visible` (K1 `.mk-st.mk-focus`); nhãn tự bỏ `outline`.
- **Đang tải** (K1 (c) thẻ 3): nhãn và icon giữ nguyên; hàng số là `Skeleton` `rect` rộng 58%, cao 32px; chân là một `Skeleton` `text` rộng 72%; sparkline và thanh không vẽ (điểm Stat 4); gốc `aria-busy="true"`.
- **`size="sm"`** (ngoài mockup; Claude chốt): đệm 12px, khoảng cách 6px, số `--flg-text-lg` `line-height: 1.2`, hàng số cao tối thiểu 26px, sparkline 64 × 24px cách đáy 2px, icon 14px.
- **`surface={false}`** (ngoài mockup): không có lớp `flg-surface` (không kính, viền, bo, bóng) và đệm 0, như List `surface={false}`; bấm được thì khi trỏ chỉ gạch chân nhãn, không nhấc, không nền; vòng focus như trên, bo `--flg-radius-md`.

#### EmptyState (N1 `disc`, N2 `row`)

**Phần chung** (`.mk-es`, `.mk-es-in`, `.mk-es-text`, `.mk-es-title`, `.mk-es-desc`, `.mk-es-actions`):

- Gốc `.flg-empty-state`: `box-sizing: border-box; min-width: 0`, chữ `--flg-text`, `--flg-font-sans`, `--flg-weight-regular`. Bên trong `.flg-empty-state-inner` mang bố cục (gốc là container của `row`, và một container không tự đổi bố cục của chính nó).
- Chữ: cột, khoảng cách 4px (`lg` 6px), `min-width: 0`. Tiêu đề: margin 0, `--flg-text-md` đậm `--flg-weight-semibold` `line-height: 1.3` (`sm` `--flg-text-sm`, `lg` `--flg-text-lg`). Mô tả: margin 0, `--flg-text-sm` `line-height: 1.45` màu `--flg-text-muted` (`sm` `--flg-text-xs`, `lg` `--flg-text-md`).
- Nút: hàng được xuống dòng, khoảng cách 8px. Nút là Button của ứng dụng (`md` trong thẻ, `sm` trong grid, như mockup).

**`disc`** (N1, mặc định): mọi thứ căn giữa.

| | `sm` | `md` | `lg` |
|---|---|---|---|
| Bên trong: đệm / khoảng cách | `20px 16px` / 4px | `28px 24px` / 6px | `40px 24px` / 6px |
| Đĩa / vòng / cách tiêu đề | 40px / 5px / 8px | 56px / 7px / 10px | 76px / 10px / 14px |
| Icon | 18px | 24px | 32px |
| Mô tả rộng tối đa | 340px | 340px | 440px |
| Nút cách chữ | 8px | 12px | 16px |

- Đĩa (`[data-choice=n1] .mk-es-ico`): tròn, viền 1px trong suốt, nền `linear-gradient(var(--flg-glass-tint), var(--flg-glass-tint))` trên `--flg-glass-border` (padding-box / border-box), `backdrop-filter: var(--flg-glass-filter)`, `box-shadow: 0 0 0 <vòng> var(--flg-control-track), var(--flg-glass-shadow)`, icon màu `--flg-text-muted`. `tone="danger"`: vòng `color-mix(in srgb, var(--flg-danger) 14%, transparent)`, icon `--flg-danger`.

**`row`** (N2): căn trái; lưới `auto minmax(0, 1fr) auto` (ô icon, chữ, nút), căn giữa dọc.

| | `sm` | `md` | `lg` |
|---|---|---|---|
| Đệm / khoảng cách (dọc ngang) | `14px 16px` / `4px 12px` | `8px 0` / `6px 14px` | `28px 4px` / `8px 18px` |
| Ô icon / bo / icon | 32px / `--flg-radius-md` / 16px | 40px / `--flg-radius-md` / 20px, cách trên 1px | 56px / `--flg-radius-lg` / 28px |

- Ô icon: nền `--flg-control-track`, icon `--flg-text-muted`; `tone="danger"`: nền `color-mix(in srgb, var(--flg-danger) var(--flg-status-bg-alpha), transparent)`, icon `--flg-danger`. Chữ khoảng cách 2px; mô tả rộng tối đa 520px.
- Hẹp (`@container (width < 560px)`, N2 (a), (d)): lưới `auto minmax(0, 1fr)`, căn trên; nút ở cột 2, cách chữ 8px.

#### DataGrid `empty` (N1 (b), N2 (b))

- Có `empty`: `div.flg-data-grid-empty-content` mang `data-custom`, giữ hộp dính và bề rộng nhìn thấy của ô trống (spec giai đoạn 6 §4.3), nhưng `padding: 0`, `font-weight: var(--flg-weight-regular)`, `text-align: start` (mockup `.flg-data-grid-empty-content.mk-grid-empty`; điểm EmptyState 3). Không có icon phễu, chữ hay nút của grid. Nội dung (EmptyState `sm` trong mockup) mang đệm của chính nó.
- Không có `empty`: DOM và CSS y như cũ; mọi ảnh chuẩn cũ giữ nguyên.

#### Rating (S2)

- **Gốc** (`.mk-rt`): `display: flex`, căn giữa dọc, khoảng cách 10px (giữa hàng sao và chữ mức), `width: fit-content`, cao tối thiểu 28px (`sm` 22px, `lg` 36px), `--flg-font-sans`. Cỡ sao `--s`: `md` 22px, `sm` 16px, `lg` 30px (S2 (i)).
- **Hàng sao** (`.mk-rt-items`): hàng, căn giữa, không khoảng cách.
- **Ô sao** (`.mk-star`): lưới căn giữa, không co, `box-sizing: border-box`, `calc(var(--s) + 6px)` vuông (28 / 22 / 36px), bo `--flg-radius-md`, `cursor: pointer`, `transition: transform var(--flg-duration-fast) var(--flg-ease)`.
  - Hình sao: SVG `s × s`, `overflow: visible`, đường `StarIcon` (§4.6) không phải nét của icon chung: tô `--flg-control-bg` (S2: "sao trống là kính"), viền nét 1.6 `--flg-rating-empty`, góc nối tròn.
  - Phần tô (`::after`, `inset: 3px`): nền `--flg-accent-gradient`, mặt nạ là chính hình sao (CSS `mask` với SVG dữ liệu của S2 `--mk-star-mask`, `center / contain`), cắt bằng `clip-path: inset(0 calc((1 − var(--flg-rating-fill)) * 100%) 0 0)`; `--flg-rating-fill` của mỗi sao là phần đã tô 0–1 (S2 `--p`).
  - Sao có phần tô (`--flg-rating-fill > 0`): `filter: drop-shadow(0 2px 4px color-mix(in srgb, var(--flg-accent-solid) 45%, transparent))` (S2).
  - Sao dưới con trỏ (S2 (c)): `transform: scale(1.15)`.
  - Focus bàn phím (S2 (d), radio của sao khớp `:focus-visible`): ô sao `z-index: 1`, `outline: 2px solid var(--flg-focus-outline-color); outline-offset: 1px; box-shadow: var(--flg-focus-ring), inset 0 0 0 1.5px var(--flg-accent-solid)`.
- **Chữ mức** (`.mk-rt-lbl` + S2): `--flg-text-sm` đậm `--flg-weight-semibold`, màu `--flg-accent-text`, cả ba cỡ (ngoài mockup cho `sm`, `lg`). Có `valueLabels` thì mọi chữ mức nằm chồng trong một ô (`.flg-rating-word`), chữ không hiện vẫn giữ chỗ (`visibility: hidden`), nên Rating luôn rộng bằng chữ dài nhất và sao không dịch khi chữ đổi; đặt giữa một hộp, sao sẽ dịch dưới con trỏ nếu không giữ chỗ (Claude chốt sau khi CI WebKit bắt được, 2026-12-06).
- **Lỗi** (`data-invalid`, S2 (h)): viền sao trống `--flg-danger`; trạng thái lỗi do chữ lỗi của Field mang (điểm Rating 3).
- **Tắt** (S2 (g)): cả gốc `opacity: .5`, `cursor: not-allowed`. **Chỉ đọc** (S2 (f)): `cursor: default`, không phóng khi trỏ.
- **`icon` riêng** (ngoài mockup; Claude chốt): icon vẽ hai lần trong ô sao: lớp trống `color: var(--flg-rating-empty)`, lớp tô `color: var(--flg-accent-solid)` cắt như trên. Icon nên vẽ bằng `currentColor`.
- **Radio ẩn:** mỗi radio phủ phần ô sao của nó (`position: absolute`, cả ô; nửa trái / nửa phải khi `precision={0.5}`), `opacity: 0`, margin 0, `cursor: inherit`, như input của SegmentedControl.

#### DescriptionList `divided` (P1, mặc định)

**Phần chung** (`.mk-dl`): `<dl>` margin 0, lưới `repeat(columns, minmax(0, 1fr))`, chữ `--flg-text`, `--flg-text-sm`, `line-height: 1.5`. Nhãn `<dt>` màu `--flg-text-muted`; giá trị `<dd>`: margin 0, `min-width: 0`, `overflow-wrap: anywhere`, `position: relative`. Mục `min-width: 0`; `span` (`.mk-span`) `grid-column: 1 / -1`. Giá trị rỗng (`.mk-empty`): `labels.empty` ("—") màu `--flg-text-muted`. Liên kết trong giá trị (`:where(a[href]:not([class]))`, `.mk-link`): màu `--flg-accent-text`, gạch chân `text-decoration-color: color-mix(in srgb, currentColor 40%, transparent)`, `text-underline-offset: 2px`. Gốc `isolation: isolate` (dải `::before` của InlineEdit nằm trên nền của thẻ chứa cả khi không có `backdrop-filter`, như List `cards`).

**`divided`** (`.mk-p1`):

- Cột cách nhau 24px. Mỗi mục: viền trên 1px `--flg-control-border`, đệm `9px 0`.
- `layout="horizontal"` (mặc định, P1 (a)): mục là lưới `112px minmax(0, 1fr)`, khoảng cách cột 12px.
- `layout="vertical"` (P1 (c)): mục là cột, khoảng cách 2px; nhãn kiểu nhãn của Field: `--flg-text-xs` đậm `--flg-weight-medium` `line-height: 1.3`; vẫn có đường kẻ.
- **Hàng đầu không có đường kẻ** (Claude chốt; điểm DescriptionList 8): các mục của hàng đầu (mục đầu; ở dạng nhiều cột thêm các mục liền sau tới đủ số cột đang hiện, dừng ở mục `span`) có `border-top: 0; padding-top: 8px`. Cùng điểm ảnh với `margin-top: -2px; clip-path: inset(2px 0 0 0)` của mockup (nội dung hàng đầu ở 8px, cả khối ngắn đi 2px), mà không cắt gì.
- **Đường kẻ dưới mục `span` dài cả hàng** (điểm DescriptionList 8): mục `span` không phải mục cuối vẽ `border-bottom` 1px `--flg-control-border`; các mục của hàng ngay sau nó (mục liền sau; ở dạng nhiều cột thêm mục thứ 2 và thứ 3 liền sau tới đủ số cột đang hiện, dừng ở mục `span`) có `border-top-width: 0`. Số cột đang hiện đổi theo container query (§3.10), nên các bộ chọn anh em này viết trong từng khoảng.
- Một cột (dưới 480px, P1 (b)): mọi mục trải cả hàng; quy tắc trên chạy với một cột.

#### DescriptionList `inset` (P3)

- Cột cách nhau 6px, hàng cách nhau 4px. Mỗi mục: đệm `8px 12px`, bo `--flg-radius-md`, nền dải của P3 (§4.2). Không có đường kẻ.
- `layout="horizontal"` (mặc định, P3 (a)): mục là hàng, căn trên, hai đầu, khoảng cách 16px; nhãn không co và rộng nhiều nhất nửa mục (`max-width: 50%`; nhãn dài hơn thì xuống dòng, để giá trị phần còn lại — review PR #64); giá trị căn cuối (`text-align: end`), đậm `--flg-weight-medium`.
- `layout="vertical"` (P3 (c)): mục là cột, khoảng cách 2px; nhãn kiểu nhãn của Field (`--flg-text-xs` đậm `--flg-weight-medium` `line-height: 1.3`); giá trị đậm `--flg-weight-medium`.
- `prefers-contrast: more` (Claude chốt; §4.4): dải mất nền, thay bằng viền trong 1px `--flg-control-border` (`box-shadow: inset 0 0 0 1px`), như Table `striped` có đường kẻ thay sọc.

**`size="sm"`** (cả hai variant, ngoài mockup): chữ `--flg-text-xs`; `divided` đệm `6px 0`, cột nhãn 96px; `inset` đệm `6px 10px`.

#### InlineEdit (E2), trên `divided` (P1)

- **Khung** (`.mk-ie`): hàng, căn trên, khoảng cách 8px (đang sửa 4px), cao tối thiểu 28px. Giá trị (`.mk-ie-v`): chiếm phần còn lại, `min-width: 0`, đệm `4.625px 0`, `line-height: 18.75px` (cao đúng 28px).
- **Hàng có InlineEdit** trong DescriptionList `divided` (`.flg-description-item:has(> dd > .flg-inline-edit)`; E `.mk-iedl`): đệm `4px 0` thay `9px 0`, nhãn `line-height: 28px`, để hàng nghỉ và hàng đang sửa cao bằng nhau (điểm DescriptionList 10). Hàng đầu: `padding-top: 3px` theo quy tắc hàng đầu ở trên (mockup E vẽ đường kẻ trong suốt và đệm 4px, nên ảnh chuẩn lệch mockup E 2px ở hàng đầu; Claude chốt). Cột nhãn 112px của P1 (mockup E vẽ 104px; Claude chốt).
- **Nút sửa** (`.mk-pen`, `.mk-pen2`): `IconButton` `ghost` `sm` (28px) với `PencilIcon` 14px, không co, màu `--flg-text-muted`; trỏ lên nút (`.mk-pen.mk-hov`): nền `--flg-control-track`, màu `--flg-text`. Nghỉ: `opacity: 0` (vẫn trong thứ tự Tab và cây truy cập, không bao giờ `visibility`/`display`, như nút Sửa của grid); hiện (`opacity: 1`) khi hàng dưới con trỏ, khi nút có focus, và luôn hiện trong `@media (hover: none)` (điểm DescriptionList 7). Hiện theo `:focus`, không chỉ `:focus-visible` (Claude chốt): focus được trả về nút sau khi lưu, kể cả khi lần sửa bắt đầu và kết thúc bằng chuột (chọn mục của Select), lúc đó `:focus-visible` không khớp mà nút vẫn đang giữ focus. Vòng focus chung (`.mk-focus`, E2 (c)) vẫn chỉ ở `:focus-visible`.
- **Dải trỏ** (E2 (b), `.mk-band::before`): khi hàng sửa được dưới con trỏ (`@media (hover: hover)`), `::before` của hàng (mục của DescriptionList; InlineEdit đứng riêng thì chính gốc của nó) phủ `inset: 2px -8px`, `z-index: -1`, bo `--flg-radius-md`, nền `--flg-control-track`. Không có ở hàng chỉ đọc (E2 (i)) và khi đang sửa. `prefers-contrast: more`: không có dải (như List).
- **Lời mời** khi sửa được và rỗng (E2 (h), `.mk-add`): `inline-flex`, căn giữa, khoảng cách 4px, màu `--flg-accent-text`, đậm `--flg-weight-medium`, `cursor: pointer`; `PlusIcon` 14px rồi `placeholder` ("+ Thêm ngày sinh nhật"; điểm DescriptionList 1). Không có `placeholder`: "—" (`labels.empty`) như chỉ đọc.
- **Vùng giá trị** của InlineEdit sửa được: `cursor: pointer` (liên kết bên trong giữ con trỏ của nó).
- **Đang sửa** (`.mk-ie-ed`): cột chiếm hết bề rộng, khoảng cách 5px.
  - Trình sửa `'text'`: `Input` `sm` (28px, E2 (d)); có focus: vòng focus chung và viền `--flg-accent-solid` (`.mk-fin`, đúng Input). Lỗi `validate`: `data-invalid`, viền `--flg-danger`, `aria-invalid`.
  - Trình sửa `'textarea'` (E2 (g), `.mk-fta`): `Textarea`, `display: block`, cao 84px (cả tối thiểu), `resize: none`, cùng vòng focus và viền nhấn.
  - Gợi ý (`.mk-hint`, lớp `flg-field-description`): hàng được xuống dòng, căn giữa, khoảng cách 4px, `--flg-text-xs` `line-height: 1.45` màu `--flg-text-muted`; các Kbd trong đó cao 18px, chữ 10px (`.mk-hint .flg-kbd`). Textarea: `<Kbd keys="mod" />` và `<Kbd>Enter</Kbd>` là hai ô (E2 (g) vẽ "Ctrl" "Enter" hai ô).
  - Lỗi `validate` (E2 (d)): `p.flg-field-error` **thay chỗ** gợi ý. Lưu thất bại (E2 (g)): lời báo rồi gợi ý dưới nó (người dùng thử lại bằng phím).
  - Đang lưu (E2 (f), `.mk-locked`, `.mk-busy`): ô chữ `readOnly`, chữ màu `--flg-text-muted`, `cursor: progress`; dòng gợi ý thành `Spinner` `sm` rồi `labels.saving` ("Saving…"), khoảng cách 6px.
  - Popup của trình sửa (E2 (e)): của chính trình sửa (listbox Select `sm`), ở top layer.
- **Vừa lưu** (E2 (j)): dải của hàng (như dải trỏ, `::before` `inset: 2px -8px`) nền màu chớp (§4.2); "✓ Saved" (`.mk-saved`): `inline-flex`, không co, căn giữa, khoảng cách 4px, cao 28px, màu `--flg-success`, `--flg-text-xs` đậm `--flg-weight-medium`, `CheckIcon` 14px; `aria-hidden` (vùng live đọc `labels.saved`). Thời gian và mờ dần: §3.9. `prefers-contrast: more`: không có dải chớp.
  - **Chỗ của "✓ Saved"** (§3.7; Claude chốt): trong DOM nó đứng ngay trước nút sửa. Khi nút đang ẩn lúc nghỉ, trong giây đã lưu nút ra khỏi luồng (`position: absolute` ở cuối hàng, vẫn `opacity: 0`, vẫn trong thứ tự Tab), nên "✓ Saved" nằm ở cuối hàng đúng chỗ của nút như E2 (j), và giá trị hẹp lại đúng như mockup. Khi nút đang hiện (có focus, hàng dưới con trỏ, `(hover: none)`), nút ở trong luồng và "✓ Saved" đứng trước nó, cách 8px (khoảng cách của khung). Không chuyển động khi đổi giữa hai chỗ.

#### InlineEdit trên `inset` (P3; điểm DescriptionList 9; ngoài mockup)

- Hàng có InlineEdit: đệm `4px 12px` (thay `8px 12px`, cùng lý do cao bằng nhau), nhãn `line-height: 28px`; `<dd>` chiếm phần còn lại; ở `horizontal` giá trị và lời mời căn cuối, nút sửa sau giá trị.
- Dải trỏ: **chính dải của mục đậm lên** thành `--flg-control-track` (như hover của List `inset`), không có `::before`. Vừa lưu: dải của mục thành màu chớp. Đang sửa: dải giữ nền P3.

#### Timeline `rail` (TL1, mặc định)

**Phần chung của Timeline** (`mk-tl`): `<ol>` margin 0, đệm 0, không dấu đầu dòng, chữ `--flg-text`, `--flg-font-sans`, `--flg-text-sm`, `line-height: 1.45`; mục `position: relative`. `<time>` không xuống dòng, chữ số đều. Tiêu đề: `min-width: 0`, đậm `--flg-weight-medium`, `line-height: 18px`, màu `--flg-text`; `strong` trong tiêu đề đậm `--flg-weight-semibold`. Dòng phụ (`meta`): `min-width: 0`, `--flg-text-xs`, `line-height: 17px`, màu `--flg-text-muted`, cách trên 1px. Nội dung (`children`): rộng tối đa 680px, cách trên 6px, `line-height: 1.5`, `p` margin 0. Mục sắp tới: tiêu đề đậm `--flg-weight-regular`, màu `--flg-text-muted`. Ô `end`: không co, rộng tối thiểu 22px, căn cuối; `IconButton` `sm` trong đó margin `-5px -6px -5px 0`; khi có ít nhất một mục có `end`, mọi mục có ô `end` (rỗng ở mục không có), nên giờ thẳng cột (điểm Timeline 8). Mốc là Avatar thì Timeline đặt `--flg-avatar-size` bằng cỡ mốc của variant (điểm Timeline 7) và mốc không có nền riêng. Không có `icon`: một chấm tròn 6px `currentColor` giữa mốc (ngoài mockup; Claude chốt). Đường ray: 2px, bo 2px, màu đường ray (§4.2).

`rail` (`mk-t1`), cỡ mốc `m` = 24px (`sm` 22px):

- **Mục** (`.mk-t1-item`): lưới `m minmax(0, 1fr)`, khoảng cách cột 12px (`sm` 10px), đệm dưới 18px (`sm` 12px), mục cuối của cả danh sách 0.
- **Mốc** (`.mk-t1-mark`): tròn `m`, nền `--flg-control-track`, icon 13px (`sm` 12px) màu `--flg-text-muted`. Tông (`[data-tone]`): accent nền `--flg-accent-subtle` icon `--flg-accent-text`; success, warning nền `color-mix(<màu> var(--flg-status-bg-alpha), transparent)` icon cùng màu; danger theo cùng mẫu (ngoài mockup). Sắp tới: không nền, viền 1.5px nét đứt `--flg-stepper-ring`.
- **Thân** (`.mk-t1-main`): `min-width: 0`, đệm trên `(m − 18px) / 2` (3px; `sm` 2px). Đầu (`.mk-t1-head`): hàng, căn trên, khoảng cách 16px; tiêu đề `flex: 1`; giờ `--flg-text-xs` `line-height: 18px` màu `--flg-text-muted`, rồi ô `end`.
- **Ray:** tâm ở `m / 2 − 1` (11px; `sm` 10px). Đoạn của mỗi mục trừ mục cuối của danh sách: từ `m + 4px` dưới đỉnh mục tới 4px trên đáy mục; mục đứng ngay trước một nhãn nhóm: tới đáy mục, bo `2px 2px 0 0`.
- **Nhãn nhóm** (`.mk-t1-group`): đệm `12px 0 10px` (nhóm đầu 0 phía trên), `--flg-text-2xs` đậm `--flg-weight-semibold`, `letter-spacing: .06em`, `line-height: 14px`, chữ hoa, màu `--flg-text-muted`; trừ nhóm đầu, ray đi tiếp 6px vào đầu nhãn (bo `0 0 2px 2px`) rồi dừng, nên ray hở quanh nhãn như mockup.
- **Hẹp** (dưới 480px, TL1 (d)): giờ ở đầu bị ẩn (`display: none`); bản sao của giờ ở đầu dòng phụ hiện, màu của dòng phụ, theo sau là " · " khi dòng phụ có chữ (mục không có `meta` thì dòng phụ chỉ có giờ).

#### Timeline `gutter` (TL2)

`mk-t2`: cột giờ `g` = 96px (`sm` 72px, hẹp 50px), cỡ mốc `m` = 28px (`sm` 24px), khoảng cách `gap` = 14px (`sm` 12px, hẹp 10px).

- **Mục** (`.mk-t2-item`): lưới `g m minmax(0, 1fr)`, khoảng cách cột `gap`, đệm dưới 18px (`sm` 12px), mục cuối 0.
- **Ô giờ** (`.mk-t2-time`): đệm trên `(m − 18px) / 2`, căn phải, `--flg-text-xs` đậm `--flg-weight-medium` `line-height: 18px` màu `--flg-text`. `<time>` là cột căn cuối, được xuống dòng. Hai dòng (mục sắp tới, `'datetime'`): giờ, rồi ngày `--flg-text-2xs` `--flg-weight-regular` `line-height: 14px` `--flg-text-muted` (`.mk-t2-day`). Mục sắp tới: ô giờ `--flg-weight-regular` màu `--flg-text-muted`.
- **Mốc** (`.mk-t2-mark`): tròn `m`, viền 1.5px `--flg-stepper-ring`, nền `--flg-control-bg`, icon 14px (`sm` 12px) `--flg-text-muted`. Tông: viền 2px màu tông, icon màu tông (accent: viền `--flg-accent-solid`, icon `--flg-accent-text`). Sắp tới: viền nét đứt, không nền.
- **Thân** (`.mk-t2-main`): đệm trên `(m − 18px) / 2`; đầu là hàng căn trên, khoảng cách 12px (tiêu đề, ô `end`).
- **Ray:** tâm ở `g + gap + m / 2 − 1` (123px ở `md`). Đoạn của mục như `rail` (từ `m + 4px` tới 4px trên đáy; trước nhãn nhóm tới đáy).
- **Hàng nhãn nhóm** (`.mk-t2-group`): cùng lưới ba cột, căn giữa dọc, đệm `6px 0 16px` (nhóm đầu 0 phía trên). Nhãn ở cột giờ, căn phải, `--flg-text-xs` đậm `--flg-weight-semibold` `line-height: 18px` `--flg-text`; ở cột mốc một nút tròn 10px viền 2px `--flg-stepper-ring` (`.mk-t2-node`); ở cột nội dung một vạch 1px `--flg-control-border` (`.mk-t2-rule`). Ray: 6px vào đầu hàng (trừ nhóm đầu), rồi từ `6px + 18px` (nhóm đầu 18px) tới 4px trên đáy hàng, nên ray đi qua nút.
- **Dải trỏ** (TL2 (b); điểm Timeline 6, ngoại lệ có chủ ý so với List): `@media (hover: hover)`, mọi mục: `::before` `z-index: -1`, phủ `-6px -10px (đệm dưới − 6px) -10px`, bo `--flg-radius-md`, nền `--flg-control-track`. Gốc `isolation: isolate`. `prefers-contrast: more`: không có dải (Claude chốt).
- **Hẹp** (dưới 480px, TL2 (d)): `g` 50px (72px khi gốc có `data-dates`, tức khi một giờ có thể là một ngày đủ, vì một ngày đủ không vừa 50px: `timeFormat` là `'date'`, `'datetime'` hay `'relative'` (luôn luôn: `'relative'` viết ngày trước khi đọc đồng hồ và cho mục chỉ có ngày, nên cột không nhảy sau hydrate), hay có mục không `upcoming` chỉ có ngày mà có chữ (mục chỉ có ngày dưới `'time'` khi không nhóm theo ngày); dòng thứ của mục sắp tới không tính, review PR #65), `gap` 10px; hàng nhãn nhóm thành lưới `auto minmax(0, 1fr)`, khoảng cách 10px, đệm `2px 0 14px` (nhóm đầu 0): nhãn căn trái rồi vạch; không có nút, ray không đi qua hàng nhãn, đoạn của mục trước nhãn dừng 4px trên đáy, bo 2px.

#### Timeline `cards` (TL3)

`mk-t3`: cỡ ô mốc `m` = 32px (`sm` 26px), khoảng cách `gap` = 14px (`sm` 12px, hẹp 10px). Timeline không có kính ngoài ở variant nào (điểm Timeline 5): TL3 đặt thẳng trên trang.

- **Mục** (`.mk-t3-item`): lưới `m minmax(0, 1fr)`, khoảng cách cột `gap`, đệm dưới 10px (`sm` 8px), mục cuối 0.
- **Ô mốc** (`.mk-t3-tile`; Avatar cũng vậy): cách trên 3px, `m` vuông, bo `--flg-radius-md`, nền `--flg-glass-tint-solid`, `box-shadow: inset 0 0 0 1px var(--flg-control-border), var(--flg-list-card-shadow)`, icon 16px (`sm` 13px) `--flg-text-muted`. Accent: nền `--flg-accent-gradient`, `box-shadow: var(--flg-glow)`, icon `--flg-on-accent`. Success, warning: nền màu tông, không bóng, icon `--flg-on-status`. Danger (ngoài mockup): nền `--flg-danger-fill`, icon `--flg-on-danger`. Sắp tới: không nền, không bóng, viền 1.5px nét đứt `--flg-stepper-ring`; icon (hay chấm) lấy màu của cùng tông trên mốc sắp tới của `rail` và `gutter` (cũng không nền): accent `--flg-accent-text`, success `--flg-success`, warning `--flg-warning`, danger `--flg-danger`, neutral `--flg-text-muted`. Màu đi cùng nền tông (trắng, hay gần đen ở dark) sẽ làm ô trống trơn khi không có nền, còn đổi `variant` thì không được mất tông (tông mang nghĩa, như hạn chót `danger`); các cặp màu này đã có trên mốc sắp tới của `rail` và `gutter` trên kính trần, nên không thêm cặp tương phản mới (review PR #65).
- **Thẻ** (`.mk-t3-card`): kính của Surface, bo `--flg-radius-md`, bóng `--flg-list-card-shadow` (thay `--flg-glass-shadow`), đệm `10px 14px 12px` (`sm` `8px 12px 9px`, hẹp `10px 12px 12px`), `min-width: 0`. Đoạn nối (`::before`): từ ray tới thẻ, `left: calc(-1px − gap)`, `top: calc(m / 2 + 2px)`, rộng `gap`, cao 2px, màu đường ray. Thẻ sắp tới: viền 1.5px nét đứt `--flg-stepper-ring`, nền là noise và tint của kính không có viền gradient, không bóng.
- **Trong thẻ** (lưới; DOM luôn là tiêu đề, giờ, `end`, dòng phụ, nội dung): có `meta` thì hàng đầu là dòng phụ (`line-height: 18px`) rồi giờ rồi `end`, tiêu đề xuống dòng sau, cách trên 2px; không có `meta` thì hàng đầu là tiêu đề, giờ, `end`. Hàng đầu căn trên, khoảng cách 12px; giờ `--flg-text-xs` `line-height: 18px` `--flg-text-muted`.
- **Ray:** tâm ở `m / 2 − 1` (15px); đoạn của mục từ `m + 7px` tới 4px trên đáy; trước nhãn nhóm tới đáy.
- **Nhãn nhóm** (`.mk-t3-group`, `.mk-t3-pill`): hàng đệm `6px 0 12px` (nhóm đầu 0); ray đi sau viên (từ đỉnh, nhóm đầu từ 11px, tới 4px trên đáy). Viên: `position: relative`, `inline-flex`, căn giữa, cao 22px, đệm `0 10px`, bo `--flg-radius-full`, nền `--flg-glass-tint-solid`, `box-shadow: inset 0 0 0 1px var(--flg-control-border), var(--flg-list-card-shadow)`, `--flg-text-xs` đậm `--flg-weight-semibold` `line-height: 1` `--flg-text`. Không dính khi cuộn (điểm Timeline 5).
- Thẻ không đổi khi trỏ (TL3 (b)).

### 4.4 Tương phản (bổ sung cho §4.9 của spec 0+1)

`scripts/check-contrast.ts` đo thêm các cặp sau, trên kính thường và trên panel phủ lớp tối (spec giai đoạn 2 §4.4), lấy số thấp nhất trên mọi nền tham chiếu và mọi điểm màu của viền kính. Các số dưới đây Claude đã đo khi viết spec bằng chính các hàm của `scripts/lib/contrast.ts` (`parseColor`, `composite`, `contrastRatio`, `paintStops`, `colorsIn`, `tokensFor`, `resolveToken`) trên token của `src/styles/theme/values.ts`, làm tròn xuống (script ở thư mục nháp của phiên viết spec). Nền phụ được dựng như CSS vẽ: dải P3 là `--flg-control-track` 60% trên bề mặt, dải chớp là `--flg-success` với `--flg-status-bg-alpha` trên bề mặt, nền trỏ là `--flg-control-track` (List `inset`) trên bề mặt; Badge đủ năm kiểu như `badgesOnRows`.

**Cặp mới** ("+" là `prefers-contrast: more`):

| Check | Plan | Cặp | Ngưỡng | Light | Dark | Light + | Dark + |
|---|---|---|---|---|---|---|---|
| `rating-empty-star` | A | Viền sao trống `--flg-rating-empty` so với bề mặt và so với phần kính trong sao (`--flg-control-bg`) | 3 | **2.88** | **2.62** | 7.65 | 9.13 |
| `description-band-text-muted` | B | Nhãn `--flg-text-muted` trên dải của `inset` | 4.5 | **4.48** | **3.64** | 7.65 | 10.43 |
| `description-band-link` | B | Liên kết `--flg-accent-text` trên dải của `inset` | 4.5 | **3.48** | **3.79** | 5.95 | 9.29 |
| `description-band-badge` | B | Chữ của Badge (năm kiểu) trên dải của `inset` | 4.5 | **3.03** | **3.30** | 4.94 | 7.31 |
| `inline-edit-hover-link` | B | Liên kết trên dải trỏ của hàng có InlineEdit (`--flg-control-track`) | 4.5 | **3.19** | **3.42** | 5.95 | 9.29 |
| `inline-edit-saved-text-muted` | B | Nhãn `--flg-text-muted` trên dải chớp "đã lưu" | 4.5 | **4.29** | **3.10** | 7.65 | 10.43 |
| `inline-edit-saved-link` | B | Liên kết trên dải chớp | 4.5 | **3.33** | **3.09** | 5.95 | 9.29 |
| `inline-edit-saved-badge` | B | Chữ của Badge trên dải chớp | 4.5 | **2.91** | **2.79** | 4.94 | 7.31 |
| `timeline-mark-icon` | C | Icon trên mốc của nó, thấp nhất qua mọi tông của `rail` và `gutter` và các ô `neutral`, `success`, `warning` của `cards` (ô `accent` của `cards` là dòng 4) | 3 | 3.40 | 3.36 | 4.94 | 7.31 |
| `timeline-group-pill` | C | Chữ `--flg-text` của viên nhãn nhóm `cards` trên `--flg-glass-tint-solid` | 4.5 | 14.61 | 13.77 | 14.94 | 14.23 |

Số in đậm là dưới ngưỡng ở theme mặc định, thành ba dòng mới của §4.9 (dưới). Ở cột "+", dải của `inset`, dải trỏ và dải chớp đã bị bỏ (§4.3, §4.5), nên cặp được đo trên chính bề mặt.

**Cặp đã đo, đạt** (không thêm check): chip thay đổi của Stat tốt/xấu là đúng cặp Badge `success`/`danger` (4.54 / 4.55 và 4.51 / 4.57), chip trung tính là Badge `neutral`; "✓ Saved" trên dải chớp là cặp Badge `success`; chữ `--flg-text` trên dải P3 (8.75 / 5.81) và trên dải chớp (8.37 / 4.73); chữ trên nền trỏ của Stat ở light (`--flg-control-bg`: chữ mờ 7.44, chip 6.51); viền sao lỗi `--flg-danger` 5.42 / 6.45; icon trên ô `success`/`warning` của `cards` (8.37 / 14.72, như `indicator-count-text`).

**Cặp đã có trong §4.9, được mở rộng** (cùng cặp màu, nên cùng số đo; không thêm check, chỉ sửa nhãn trong `contrast-exceptions.ts`):

| Dòng §4.9 | Vị trí mới | Light / Dark | "+" |
|---|---|---|---|
| 2 (vòng focus) | Stat bấm được; nút sửa của InlineEdit; sao có focus của Rating | như dòng 2 | như dòng 2 |
| 4 (chữ và dấu trắng trên gradient nhấn) | Icon `--flg-on-accent` trên ô mốc `accent` của Timeline `cards` (điểm Timeline 9: đo được 2.24 ở điểm màu cuối, không phải ~2,8 của ghi chú mockup) | đạt (4.74) / 3.63 và 2.24 | 6.28 / 8.15 |
| 5 (màu nhấn của trạng thái đã chọn so với bề mặt) | Sao đã tô của Rating (`--flg-accent-gradient`) | đạt (3.04) / 2.26 | 6.07 / 7.42 |
| 6 (`--flg-text-muted` trên bề mặt) | Stat: nhãn, `suffix`, so sánh, nhãn của thanh tiến độ; mô tả của EmptyState; nhãn và "—" của DescriptionList; gợi ý và "Saving…" của InlineEdit; giờ, dòng phụ, nhãn nhóm `rail`, dòng ngày `gutter`, tiêu đề mục sắp tới của Timeline | 5.08 / 4.10 | 7.65 / 10.43 |
| 12 (`--flg-text-muted` trên `--flg-control-track`) | Nhãn của hàng có InlineEdit dưới con trỏ (dải E2; dải P3 đậm lên); nhãn, `suffix`, so sánh của Stat bấm được dưới con trỏ (chỉ dark: nền trỏ ở light là `--flg-control-bg`); dòng ngày và dòng phụ của mục `gutter` dưới con trỏ | 4.10 / 3.36 | như dòng 12 |
| 29 (`--flg-accent-text` trên bề mặt) | Liên kết trong giá trị của DescriptionList; lời mời "+ …" của InlineEdit; chữ mức của Rating | 3.95 / 4.44 | 5.95 / 9.29 |
| 30 (vòng `--flg-stepper-ring` so với bề mặt) | Viền nét đứt của mốc sắp tới (`rail`, `gutter`), của ô mốc và thẻ sắp tới (`cards`) | 2.63 / 2.63 | 7.65 / 10.43 |
| 32 (Badge trên nền trỏ `--flg-control-track`) | Badge trong giá trị của hàng có InlineEdit dưới con trỏ; Badge trong mục `gutter` dưới con trỏ; chip thay đổi của Stat bấm được dưới con trỏ (chỉ dark, 3.68; chip trung tính là Badge `neutral` trên cùng nền) | 2.80 / 3.03 | — (nền trỏ bị bỏ) |
| 37 (chữ của Kbd) | Kbd trong gợi ý của InlineEdit | như dòng 37 | như dòng 37 |

**Dòng mới của §4.9** (cần chủ dự án duyệt; tiếp số sau dòng 43):

| Dòng | Mô tả (nhãn trong `contrast-exceptions.ts`) | Check | Light | Dark | Tiêu chí |
|---|---|---|---|---|---|
| **44** | Chữ trên dải của mỗi mục của DescriptionList `inset` (`--flg-control-track` 60%): chữ mờ của nhãn, liên kết của giá trị, chữ của Badge trong giá trị | `description-band-text-muted`, `description-band-link`, `description-band-badge` | 4.48, 3.48, 3.03 | 3.64, 3.79, 3.30 | 1.4.3 |
| **45** | Chữ trên nền của một hàng có InlineEdit: liên kết trên dải trỏ; trên dải chớp "đã lưu" (`--flg-success` với `--flg-status-bg-alpha`, khoảng 1 giây): chữ mờ của nhãn, liên kết, chữ của Badge | `inline-edit-hover-link`, `inline-edit-saved-text-muted`, `inline-edit-saved-link`, `inline-edit-saved-badge` | 3.19, 4.29, 3.33, 2.91 | 3.42, 3.10, 3.09, 2.79 | 1.4.3 |
| **46** | Viền của sao trống của Rating (`--flg-text-muted` 70%) so với bề mặt và so với phần kính trong sao | `rating-empty-star` | 2.88 | 2.62 | 1.4.11 |

- Dòng 44: bản quyết định ghi chữ mờ trên dải "~6:1"; đo trên mọi nền tham chiếu ra 4.48 / 3.64. Dòng 46: bản quyết định chọn 70% vì 60% "chỉ ~2,8:1"; đo được 60% là 2.42 / 2.46 và 70% là 2.88 / 2.62, vẫn dưới 3:1 (điểm Rating 3). Ba dòng giữ đúng mockup ở theme mặc định, như mọi dòng của §4.9.
- Theo tiền lệ dòng 32–34 (Badge trên hàng của Table), Badge trong giá trị là nội dung của ứng dụng mà khối của lib đặt trên nền của nó, nên được đo.

**`prefers-contrast: more`:** mọi cặp mới và mọi vị trí mở rộng đạt với token của chế độ này (cột "+"), nhờ ba quy tắc: dải của `inset` thành viền 1px `--flg-control-border` (giữ dải thì Badge `accent` chỉ còn 4.36 light), dải trỏ và dải chớp của InlineEdit bị bỏ (dải chớp giữ thì Badge 4.14 light; như hover của List, spec giai đoạn 4 §4.3), và `--flg-rating-empty` thành `--flg-text-muted` đặc. Nền trỏ của Stat và dải trỏ của `gutter` cũng bị bỏ ở chế độ này, như List `cards` (Stat vẫn nhấc lên và đậm bóng).

**Không đo:** sparkline (`aria-hidden`; ý nghĩa ở chip và chữ so sánh, điểm Stat 6, bản quyết định §1); icon và đĩa, ô icon của EmptyState (`aria-hidden`, trang trí: tiêu đề nói điều đó); đường ray, đoạn nối, nút và vạch của nhãn nhóm `gutter`, đường kẻ của `divided` (trang trí, như đường nối của Stepper); màu tông của mốc Timeline (nhấn mạnh; loại hoạt động nằm ở tiêu đề và icon, icon được đo ở `timeline-mark-icon`); nền trỏ, dải trỏ (phản hồi khi trỏ, không phải chỉ báo trạng thái); chữ mờ của trình sửa đang khoá khi lưu (control không hoạt động lúc đó, WCAG 1.4.3 miễn; Claude chốt, đo được 7.44 / 3.71); Rating tắt; Skeleton.

### 4.5 Forced colors

Mọi phần mới có quy tắc riêng trong `preferences.css`, trừ chỗ dùng lại nguyên lớp có sẵn. Icon dùng `currentColor`, màu đặt trên phần tử bọc ngoài (spec giai đoạn 2 §4.5). Thanh, nút, Input, Textarea, Select, Kbd, Badge, Avatar, Progress, Skeleton, Spinner trong các component mới theo quy tắc có sẵn của chúng.

- **Stat:** thẻ theo `.flg-surface` (`Canvas`, viền `CanvasText`); nền trỏ bị bỏ; vòng focus quy tắc chung (`outline` `Highlight`). Chip: nền bị bỏ, viền 1px `CanvasText`, chữ và mũi tên `CanvasText` (tốt/xấu vẫn có mũi tên và chữ ẩn, không chỉ bằng màu). Sparkline: `stroke: CanvasText`.
- **EmptyState:** đĩa `disc` và ô icon `row` mất nền và vòng, có viền 1px `CanvasText`, icon `CanvasText`; tông lỗi nằm ở chữ.
- **DataGrid `empty`:** ô theo quy tắc có sẵn của ô trống.
- **Rating:** viền sao trống `CanvasText`, phần kính trong sao `Canvas`; phần tô `forced-color-adjust: none; background: Highlight` (cắt như thường), bóng bị bỏ; lỗi giữ viền `CanvasText` (chữ lỗi mang trạng thái); tắt: viền và phần tô `GrayText`; sao có focus: `outline` `Highlight`, viền trong 1.5px bị bỏ cùng `box-shadow`. Chữ mức `CanvasText`. `icon` riêng: lớp trống `CanvasText` (tắt: `GrayText`) với `opacity: 0.5`, lớp tô `Highlight` (tắt: `GrayText`), vì icon đặc không có viền để phân biệt sao trống, và chỉ màu (`CanvasText` cạnh `Highlight`) có thể quá gần (Claude chốt sau khi xem ảnh chuẩn).
- **DescriptionList:** đường kẻ của `divided` thành `CanvasText` (màu viền bị ép); dải của `inset` mất nền, thêm viền 1px `CanvasText` như ở `prefers-contrast: more`; liên kết `LinkText` (của trình duyệt).
- **InlineEdit:** dải trỏ và dải chớp bị bỏ; nút sửa theo Button `ghost`; lời mời `ButtonText`; "✓ Saved" `CanvasText`; trình sửa theo Input, Textarea.
- **Timeline:** ray và đoạn nối là nền của pseudo-element, bị ép thành `Canvas`, nên `forced-color-adjust: none; background: GrayText`; mốc `rail` và ô `cards` mất nền, viền 1px `CanvasText`, icon `CanvasText`; vòng của `gutter`, nút và vạch của nhãn nhóm `CanvasText`; nét đứt của mục sắp tới giữ nét đứt (không chỉ bằng màu, còn chữ ẩn); thẻ `cards` theo `.flg-surface`; viên nhãn nhóm `Canvas` với viền 1px `CanvasText`; dải trỏ `gutter` bị bỏ.

### 4.6 Icon

Icon dùng chung ở `src/internal/icons.tsx`; đường vẽ lấy từ mockup:

- Plan A: **`InboxIcon`** (`M22 12h-6l-2 3h-4l-2-3H2` và `M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z`, nét 2, N1/N2): icon mặc định của EmptyState. **`StarIcon`** (`M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z`, S2): không dùng `strokeIcon`, vì Rating đặt tô và nét bằng CSS; cùng đường đó là mặt nạ (SVG dữ liệu) của phần tô. `ArrowIcon` `up`/`down` có sẵn (chip của Stat, 12px). `FunnelXIcon` có sẵn (ví dụ `noMatches`).
- Plan B: `PencilIcon`, `PlusIcon`, `CheckIcon` có sẵn (nút sửa, lời mời, "✓ Saved").
- Plan C: không có icon mới (mốc mặc định là chấm CSS). Icon theo loại hoạt động (điện thoại, thư, lịch…) là của ứng dụng; story và Record page lấy từ `.storybook/icons`.

---

## 5. Primitives nội bộ mới

| File | Export | Nhiệm vụ |
|---|---|---|
| `editor-keys.ts` (B) | `inOpenControl(target, root)`, `savesOnEnter(target, root)`, `escapeIsEditors(target, root)` | Quy tắc Enter và Esc của một trình sửa (§3.7). `savesOnEnter(target, root)` lấy từ `data-grid/hooks/edit-keys.ts`, nhưng nhận gốc của trình sửa và chỉ bỏ qua control đang mở nằm trong gốc (`inOpenControl`; review PR #64, sửa 2); `escapeIsEditors` gom kiểm tra `[aria-expanded="true"]` và popup đang mở trong ô của `cellKeys`/`grid-keys.ts`. Grid import lại, test của grid chạy không sửa |
| `use-focus-leave.ts` (B) | `useFocusLeave(rootRef, onLeave, enabled)` | "Rời khỏi" của §3.7: `focusout` với `relatedTarget` ngoài gốc theo DOM; `relatedTarget` `null` thì xét sau một task (`document.hasFocus()`, `document.activeElement`); `focusout` do một lần bấm trong gốc gây ra thì không phải rời khỏi khi không đích hay có đích là tổ tiên của gốc (tổ tiên nhận focus được như panel của Tabs), và sau một task, nếu focus vẫn ở `body` hay tổ tiên đó, hook trao focus cho control của nhãn vừa bấm, hay control vừa bấm (`CONTROL_SELECTOR` của `controls.ts`), hay phần tử vừa mất focus (cái đầu tiên nhận được focus); đích khác ngoài gốc (popup portal ra ngoài) là rời khỏi ngay, có bấm hay không |
| `relative-time.ts` (C) | `relativeTime(instant, now, locale, days?)`, `relativeUnit(ms, days?)` | Đơn vị và số của §3.4: dưới 24 giờ theo thời gian đã trôi qua, từ 24 giờ theo `days` (số ngày lịch tới ngày của mục trong múi của Timeline, do `timeWords` của `timeline-time.ts` tính từ "hôm nay" mà `Timeline.tsx` đưa vào; không có thì số ngày tròn đã trôi qua). Qua `Intl.RelativeTimeFormat` (bộ đệm theo locale và `numeric` trong `intl.ts`: `relativeTimeFormat(locale, numeric = 'auto')`; giây, phút, giờ, ngày `'auto'`, tuần, tháng, năm `'always'`) |
| `use-now.ts` (C) | `useNow({ given, tick })` → `number \| undefined` | "Bây giờ" của §3.4: `given` (ms) thì trả nó; không thì `undefined` tới khi mount, rồi `Date.now()`, đọc lại khi `visibilitychange` sang hiện, và mỗi 60 giây khi trang đang hiện nếu `tick` |
| `zone.ts` (C, bổ sung) | `writtenOffset(text)` → phút \| `null`, `wallClockAtOffset(instant, minutes)` | Độ lệch ghi trong chuỗi ISO và giờ treo tường theo độ lệch đó (giờ của Timeline trước khi biết múi, §3.4) |
| `icons.tsx` (A) | `InboxIcon`, `StarIcon` | §4.6 |

**Helper riêng của component** (trong thư mục của component, hàm thuần trừ chỗ ghi): `stat/stat-format.ts` (`formatStatValue`, `formatDelta` → `{ sign, amount, trend, arrow }`, `trendPoints`; §3.5); `rating/rating-steps.ts` (`ratingSteps(max, precision)`, `snapToStep(value, max, precision)`, `fillOf(value, index)`, `valueAtPointer(offsetX, width, index, precision)`); `inline-edit/inline-edit-state.ts` (reducer của §3.7, `sameValue(a, b)`); `timeline/timeline-groups.ts` (`groupItems(items, { groupBy, dayOf, monthOf })`, §3.4); `timeline/timeline-time.ts` (`readTime(text)`, `dayOf(time, zone)`, `timeWords(time, options)` trả `{ text, clock, day }` cho cả chữ thường lẫn chữ của mục sắp tới, `timeTitle(time, zone, locale)`, `dayLabel(day, today, labels, locale)`, `defaultTimeFormat(groupBy)`).

**Thay đổi ở component và primitive có sẵn** (mỗi cái có test và docs của nó):

- **`DataGrid`** (A): prop `empty` (§6.3); `EmptyRow` render nội dung của ứng dụng trong `div.flg-data-grid-empty-content[data-custom]`; ô trống là chỗ của bàn phím khi grid vẽ nội dung của ứng dụng cho lý do đó, hay khi nó vốn đã là chỗ (lý do `noMatches`): `emptyCell = placeholder === 'empty' && (filtering || customEmpty)`, với `customEmpty` là "nội dung của lý do hiện tại đến từ `empty`" (ReactNode có nội dung, hay hàm trả thứ có nội dung mà không throw; "có nội dung" là `hasContent`), đúng §6.3. Hàm trả rỗng cho `noData` thì ô `noData` giữ quy tắc cũ (không phải chỗ). Ô mang `data-custom` không có `data-home` nên theo mẫu ô có nhiều control; `useReleaseControls` chạy cả khi `customEmpty` (control trong nội dung được thả khỏi thứ tự Tab như control của ô `cell`). Không có `empty`: DOM, phím và ảnh chuẩn y như cũ.
- **`Progress`** (A): prop `valueText?: string` (§6.3), chỉ thêm.
- **`data-grid/hooks/edit-keys.ts`** (B): dùng `editor-keys.ts`, không đổi hành vi.
- **`zone.ts`** (C), **`icons.tsx`** (A), **`intl.ts`** (C: `relativeTimeFormat`), **`values.ts`** (A: ba token).
- **Không đổi:** mọi component liệt kê ở §2.

**Primitives của giai đoạn 1–7 được dùng lại:** `collectChildren`, `markPart`, `childKeys` (Timeline); `useControllableState` (Rating); `useFormReset`, `useFieldProps`, `markAsFieldGroup`, `FieldContext` (Rating); `useAnnounce` (InlineEdit); `useRequireName` (Rating, InlineEdit); `useId`, `mergeRefs`, `dataAttr`, `hasContent`, `withDefaults`, `devWarn`, `joinIds`; `numberFormat`, `dateTimeFormat`, `usableLocale` (`intl.ts`); `formatDate`, `formatMonthYear`, `isIsoDate`, `addDays` (`date.ts`); `formatTime` (`time.ts`); `parseInstant`, `isTimeZone`, `wallClockOf`, `todayIn` (`zone.ts`); `useMachineTimeZone`; `useApplePlatform` (qua Kbd); `getFocusables` (`focus.ts`).

**Cảnh báo dev mới** (lời không chứa giá trị, để `devWarn` gộp được các lần lặp):

- Chung: giá trị lạ của `variant`, `size`, `layout`, `groupBy`, `timeFormat`, `tone`, `goodDirection` (dùng mặc định).
- Stat: `value` là số không hữu hạn; `delta` không hữu hạn (không có chip); `trend` có phần tử không phải số hữu hạn (bị bỏ) hay ít hơn hai số (không vẽ); `progress.value` không hữu hạn (không vẽ thanh); có cả `href` lẫn `onSelect` (`href` thắng); `href`/`onSelect` mà không có `label` có chữ; `renderLink` không có `href`.
- Progress: có cả `valueText` lẫn `getValueText` (`valueText` thắng).
- EmptyState: `headingLevel` ngoài 2–6 (dùng 3).
- DataGrid: `empty` là hàm mà throw (bắt, cảnh báo một lần, dùng nội dung mặc định).
- Rating: `max` không phải số nguyên ≥ 1 (dùng 5); `precision` khác 1 và 0.5 (dùng 1); `value`/`defaultValue` không hữu hạn (như `null`), ngoài `[0, max]` (kẹp; `0` là chưa chấm, không cảnh báo) hay lệch bước (làm tròn tới bước gần nhất); `valueLabels` khác độ dài `max`; thiếu tên (không có nhãn Field, `aria-label`, `aria-labelledby`; `useRequireName`); `readOnly` cùng `onValueChange` (không bao giờ gọi).
- DescriptionList: `columns` khác 1, 2, 3 (dùng 1); `DescriptionItem` ngoài `DescriptionList` (`<dt>` ngoài `<dl>` là HTML sai; vẫn render).
- InlineEdit: thiếu tên (không trong `DescriptionItem`, không `aria-label`/`aria-labelledby`); `editor` `'text'`/`'textarea'` mà `value` không phải chuỗi (hiện `String(value)`, lưu chuỗi); `editor` lạ (dùng `'text'`); `onSave` không phải hàm.
- Timeline: con không phải `TimelineItem` (bị bỏ); `TimelineItem` ngoài `Timeline`; `time` không phải ngày `YYYY-MM-DD` hay thời điểm ISO có độ lệch (như không có `time`); `timeZone` không phải múi `Intl` biết; `now` không phải thời điểm ISO có độ lệch (như không có).

---

## 6. Component giai đoạn 8

### 6.1 Quy ước API chung (bổ sung cho §6.1 của các spec trước)

- **`ref`** trỏ vào phần tử gốc (`div` của Stat, EmptyState, Rating, InlineEdit; `<dl>` của DescriptionList; `div` của DescriptionItem; `<ol>` của Timeline). `TimelineItem` là phần đánh dấu, không có `ref` (như `Step`). `className`, `style` và prop HTML còn lại vào phần tử gốc; `className`, `style` của `TimelineItem` vào `<li>` của nó.
- **`labels`** từng phần, gộp với mặc định tiếng Anh (`withDefaults`); khoá chèn giá trị là hàm. Mỗi component export kiểu nhãn và kiểu props của nó, và kiểu `variant` (`TimelineVariant`, `DescriptionListVariant`, `EmptyStateVariant`), `TimelineTone`, `StatProgress`, `StatLinkProps`, `InlineEditEditorProps`, `DataGridEmptyReason`.
- **`tone`** dùng từ vựng của Badge (`neutral | accent | success | warning | danger`), mặc định `neutral`; EmptyState chỉ `neutral | danger` (điểm EmptyState 1). Badge giữ `variant` như cũ.
- **`size`**: Stat `'sm' | 'md'`, EmptyState `'sm' | 'md' | 'lg'`, Rating `'sm' | 'md' | 'lg'`, DescriptionList `'sm' | 'md'`, Timeline `'sm' | 'md'`; mặc định `'md'`. **`locale`** mặc định `'en-US'` (Stat, Timeline).

### 6.2 Phân loại client và server

Như §3.1.

### 6.3 Đặc tả từng component

**`Stat`** (Plan A)

```ts
interface StatLabels {
  /** Chữ ẩn của mức tăng, `amount` là độ lớn đã viết. Mặc định `(amount) => \`Up ${amount}\``. */
  increase: (amount: string) => string;
  /** Mặc định `(amount) => \`Down ${amount}\``. */
  decrease: (amount: string) => string;
  /** Mặc định "No change". */
  unchanged: string;
  /** Khi không có giá trị. Mặc định "—". */
  noValue: string;
}
interface StatProgress {
  value: number;
  /** Mặc định 100, như Progress. */
  max?: number;
  /** Chữ bên trái ("Đã dùng 3 ngày"); cũng là tên của thanh. */
  label?: ReactNode;
  /** Chữ bên phải và `aria-valuetext` ("còn 75%"), qua `valueText` của Progress. Mặc định phần trăm theo `locale`. */
  valueText?: string;
}
type StatLinkProps = AnchorHTMLAttributes<HTMLAnchorElement> & {
  href: string; className: string; children: ReactNode;
};
type StatProps = Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'onSelect'> & {
  label: ReactNode;
  /** Số thì được viết bằng `Intl.NumberFormat(locale, format)`; chuỗi hay ReactNode hiện nguyên. */
  value: ReactNode;
  format?: Intl.NumberFormatOptions;
  locale?: string;
  /** Chữ nhỏ sau số ("/ 12 ngày"). */
  suffix?: ReactNode;
  delta?: number;
  deltaFormat?: Intl.NumberFormatOptions | ((delta: number, locale: string) => string);
  goodDirection?: 'up' | 'down' | 'none';
  /** "so với tháng 10". */
  comparison?: ReactNode;
  icon?: ReactNode;
  trend?: readonly number[];
  progress?: StatProgress;
  loading?: boolean;
  href?: string;
  renderLink?: (props: StatLinkProps) => ReactElement;
  onSelect?: (event: MouseEvent<HTMLButtonElement>) => void;
  surface?: boolean;
  size?: 'sm' | 'md';
  labels?: Partial<StatLabels>;
};
```

- **Mặc định:** `locale="en-US"`, `goodDirection="up"`, `loading={false}`, `surface={true}`, `size="md"`, `labels={ increase: (a) => \`Up ${a}\`, decrease: (a) => \`Down ${a}\`, unchanged: "No change", noValue: "—" }`. `deltaFormat` mặc định là tỉ lệ (§3.5): `delta={0.125}` là "+12,5%" (`vi-VN`); "+0,4 điểm" là `deltaFormat={(d, l) => \`${new Intl.NumberFormat(l).format(d)} điểm\`}`.
- **Cấu trúc (K1):**

  ```html
  <div class="flg-stat flg-surface" data-size="md" data-trend="good" data-interactive aria-busy>
    <div class="flg-stat-head">
      <span class="flg-stat-icon" aria-hidden="true">…</span>          <!-- khi có icon -->
      <a class="flg-stat-label" href="/revenue">Doanh thu tháng 11</a>  <!-- <button> khi onSelect, <span> khi không bấm được -->
    </div>
    <div class="flg-stat-mid">
      <span class="flg-stat-value">1,28 tỷ ₫<span class="flg-stat-suffix"> / 12 ngày</span></span>
      <svg class="flg-stat-trend" viewBox="0 0 100 32" preserveAspectRatio="none" aria-hidden="true">
        <polyline points="0,29 14.29,24.67 …" />
      </svg>
    </div>
    <div class="flg-stat-foot">
      <span class="flg-stat-delta" data-trend="good">
        <svg aria-hidden="true">↑</svg><span aria-hidden="true">+12,5%</span>
        <span class="flg-visually-hidden">Tăng 12,5%</span>
      </span>
      <span class="flg-stat-comparison">so với tháng 10</span>
    </div>
    <div class="flg-progress" role="progressbar" …>…</div>             <!-- trong chân khi không có delta -->
  </div>
  ```

  - Phần nào không có thì không render (`hasContent`). Không có `delta` thì không có chip; chân chỉ có so sánh và/hoặc thanh.
  - `surface={false}`: không có lớp `flg-surface`, gốc mang `data-surface="false"`.
- **Đọc lên:** nhãn, số (cùng `suffix`), chữ ẩn của thay đổi ("Tăng 12,5%"), so sánh, rồi thanh tiến độ (`role="progressbar"` của Progress, tên là `progress.label`, `aria-valuetext` là `valueText` hay phần trăm). Sparkline `aria-hidden` (bản quyết định §1). Thanh không có `progress.label`: tên là `label` của Stat khi đó là chuỗi (`aria-label`); không thì Progress tự cảnh báo thiếu tên (Claude chốt).
- **Bấm được:** `href` → nhãn là `<a href>` (hay `renderLink(props)`, như List); `onSelect` → `<button type="button">`; liên kết kéo giãn phủ cả thẻ, tên của liên kết là nhãn (điểm Stat 5). Thẻ không chứa control nào khác (Progress không bấm được), nên không cần lớp trên liên kết như ô `end` của List.
- **Đang tải** (`loading`): §4.3; `delta`, `trend`, `progress` bị bỏ qua khi đang tải; vẫn bấm được nếu có `href`.
- **Lưới thẻ** là CSS grid của ứng dụng (bản quyết định §1); docs có công thức bốn cột → hai cột → một cột bằng container query của ứng dụng (K1 (a), (d)).
- **Thanh tiến độ:** Stat render `<Progress variant="thin" size="md" showValue value max label locale valueText />` từ `progress` (cùng `locale` của Stat, nên phần trăm mặc định theo đúng ngôn ngữ của thẻ), và `aria-label` = `label` của Stat khi không có `progress.label` và `label` là chuỗi. Không bao giờ truyền `getValueText`: Stat chạy được trong Server Component, nơi một hàm không đi qua ranh giới client được.

**`Progress`** (Plan A, thêm một prop; Claude chốt)

Progress là component client (`'use client'`). Hôm nay chữ của giá trị chỉ đặt được bằng `getValueText: (value, max) => string`, một hàm, nên một Server Component (kể cả Stat ở server) không đặt được nó. Thêm:

```ts
type ProgressProps = /* như cũ */ & {
  /** Chữ của giá trị, cho chữ hiện (`showValue`) và cho trình đọc màn hình (`aria-valuetext`), như "còn 75%". Thắng `getValueText`. */
  valueText?: string;
};
```

- **Thứ tự:** `valueText` (chuỗi khác rỗng) → `getValueText(value, max)` → phần trăm làm tròn xuống theo `locale` (mặc định `'en-US'`). Không có `valueText` thì Progress y như hôm nay (chữ, `aria-valuetext`, DOM, ảnh chuẩn).
- Như chữ của `getValueText`: chữ trạng thái vẫn được nối vào `aria-valuetext` (`"còn 75%, Error"`); thanh không xác định (`value` `null`) bỏ qua `valueText` (không có chữ giá trị, `aria-valuetext` không đặt).
- `devWarn` khi có cả `valueText` lẫn `getValueText` (`valueText` thắng).
- **Kèm theo trong Plan A:** test component (thứ tự trên, trạng thái, thanh không xác định, `renderToString`), test kiểu, một ca `check:rsc` (Progress có `valueText` trong Server Component), một dòng trong `Progress.mdx` ("Chữ của giá trị": `valueText` cho trang server, `getValueText` khi cần tính từ giá trị).

**`EmptyState`** (Plan A)

```ts
type EmptyStateVariant = 'disc' | 'row';
type EmptyStateProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  title: ReactNode;
  description?: ReactNode;
  /** Mặc định InboxIcon; `false` (hay null) bỏ icon. */
  icon?: ReactNode | false;
  /** Button của ứng dụng. */
  actions?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'neutral' | 'danger';
  variant?: EmptyStateVariant;
  /** Cấp của tiêu đề. Mặc định 3; 4 khi nằm trong Card có CardTitle. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
};
```

- **Mặc định:** `size="md"`, `tone="neutral"`, `variant="disc"`, `headingLevel={3}`.
- **Cấu trúc (N1, N2):**

  ```html
  <div class="flg-empty-state" data-variant="disc" data-size="md" data-tone="neutral">
    <div class="flg-empty-state-inner">
      <span class="flg-empty-state-icon" aria-hidden="true"><svg>…</svg></span>
      <div class="flg-empty-state-text">
        <h3 class="flg-empty-state-title">Chưa có hoạt động nào</h3>
        <p class="flg-empty-state-description">Ghi chú, cuộc gọi và email…</p>
      </div>
      <div class="flg-empty-state-actions">…</div>
    </div>
  </div>
  ```

- Không có `role` và không phải vùng live (như Alert, spec giai đoạn 4 §3.4): EmptyState hiện lúc tải trang hay sau một lần lọc thì ứng dụng báo qua vùng live của nó; DataGrid tự báo số dòng như trước.
- Tiêu đề là heading thật: một trang dùng EmptyState làm cả trang (`lg`) giữ `h3` hay `h2`; trong Card có `CardTitle` (`h3`) thì `headingLevel={4}` (điểm EmptyState 2). Không có `asChild` (Claude chốt): cấp là thứ duy nhất cần đổi.
- `tone="danger"` (lỗi tải): chỉ đổi màu icon và vòng; chữ nói lỗi. Không đặt `role="alert"` (ứng dụng chọn, như Alert).

**`DataGrid`: prop `empty`** (Plan A)

```ts
type DataGridEmptyReason = 'noData' | 'noMatches';
// thêm vào DataGridProps
empty?: ReactNode | ((reason: DataGridEmptyReason, clear: () => void) => ReactNode);
```

- `reason` là `'noMatches'` khi grid trống vì bộ lọc (`isFiltering`, cả chế độ server), không thì `'noData'`. `clear` là việc của nút "Xoá bộ lọc" có sẵn: bỏ tìm kiếm và mọi điều kiện (`onFilterChange`, như `clearFilter()` của handle).
- Một ReactNode có nội dung thay ô trống ở cả hai lý do. Hàm trả, hay `empty` là, thứ không có nội dung (`null`, `undefined`, `false`, `''`, mảng rỗng: `hasContent` sai) thì lý do đó dùng nội dung mặc định của grid (Claude chốt; mở rộng từ `null`/`undefined` khi viết Plan A, để `empty={(r) => r === 'noData' && <EmptyState…/>}` dùng được; `empty={(r) => r === 'noData' ? <EmptyState…/> : undefined}` giữ ô "trống do lọc" có sẵn). Hàm throw: `devWarn` một lần, nội dung mặc định.
- **Hình:** §4.3. **Bàn phím** (Claude chốt): khi nội dung là của ứng dụng, ô trống là chỗ duy nhất của bàn phím trong thân ở cả hai lý do, theo mẫu ô có nhiều control và ô chi tiết của spec giai đoạn 6 §3.6: ↓ từ hàng tiêu đề (hay hàng lọc) tới ô, focus nằm trên ô (trình đọc màn hình đọc tiêu đề và mô tả của EmptyState); Enter hay F2 vào control đầu, Tab/Shift+Tab đi vòng các control của ô, Esc hay F2 về ô; bấm chuột vào một nút trong ô làm ô thành chỗ hoạt động và nút giữ focus. Control trong nội dung được grid thả khỏi thứ tự Tab (`useReleaseControls`), nên grid vẫn có một điểm Tab. Ô mặc định (không có `empty`, hay hàm trả rỗng) giữ đúng quy tắc cũ (`noData` không phải chỗ; `noMatches` có `data-home` và nút là điểm Tab).
- **Docs** (`DataGrid.mdx`, mục mới "Empty state"): EmptyState `sm` trong grid, `headingLevel` theo trang, nút gọi `clear`.

**`Rating`** (Plan A)

```ts
interface RatingLabels {
  /** Tên của radio mức `n`; `valueLabel` là chữ của mức đó khi có. */
  value: (n: number, max: number, valueLabel?: string) => string;
  /** Tên của Rating chỉ đọc. */
  readOnly: (value: number, max: number) => string;
  /** Tên của Rating chỉ đọc chưa có giá trị. */
  noValue: string;
}
type RatingProps = Omit<HTMLAttributes<HTMLDivElement>, 'defaultValue' | 'onChange'> & {
  value?: number | null;
  defaultValue?: number;
  onValueChange?: (value: number | null) => void;
  max?: number;
  /** Bước khi nhập. */
  precision?: 1 | 0.5;
  readOnly?: boolean;
  disabled?: boolean;
  /** Bấm lại đúng giá trị đang chọn thì về `null`. */
  allowClear?: boolean;
  /** Chữ của từng sao ("Tệ" … "Rất tốt"), hiện cạnh sao khi trỏ hay đã chọn. */
  valueLabels?: readonly string[];
  /** Hình thay ngôi sao, vẽ bằng `currentColor`. */
  icon?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  name?: string;
  form?: string;
  required?: boolean;
  invalid?: boolean;
  labels?: Partial<RatingLabels>;
};
```

- **Mặc định:** `max={5}`, `precision={1}`, `allowClear={true}`, `size="md"`, `labels={ value: (n, max, word) => word ? \`${n} out of ${max} stars, ${word}\` : \`${n} out of ${max} stars\`, readOnly: (v, max) => \`Rated ${v} out of ${max}\`, noValue: "Not rated" }`. Số trong nhãn là số JavaScript; bản dịch tự viết dấu thập phân (`(v, m) => \`Được đánh giá ${String(v).replace('.', ',')} trên ${m}\``).
- **Giá trị:** controlled/uncontrolled như spec giai đoạn 3 §3.3 (`value={null}` là controlled chưa chấm). Khi nhập, giá trị là bội của `precision` trong `[precision, max]`; giá trị khác được làm tròn tới bước gần nhất hay kẹp vào `[0, max]`, có `devWarn` (Claude chốt). **`0`, hay giá trị làm tròn thành `0`, là chưa chấm như `null`**, ở cả nhập lẫn chỉ đọc (`labels.noValue`, input ẩn rỗng), và đúng `0` thì không cảnh báo (Claude chốt khi viết Plan A, 2026-12-05: ứng dụng hay lưu `0` cho "chưa chấm", và kẹp `0` thành một sao sẽ hiện một mức không ai chọn). `onValueChange` chỉ khi người dùng đổi.
- **Cấu trúc nhập (S2):**

  ```html
  <div class="flg-rating" role="radiogroup" data-size="md" data-invalid data-disabled
       aria-labelledby aria-describedby aria-required>
    <span class="flg-rating-stars">
      <span class="flg-rating-star" style="--flg-rating-fill: 1" data-hovered>
        <svg class="flg-rating-shape" aria-hidden="true">…</svg>
        <input type="radio" class="flg-rating-input" name value="4" form required
               aria-label="4 out of 5 stars, Good" />          <!-- hai input mỗi sao khi precision 0.5 -->
      </span>
      …
    </span>
    <span class="flg-rating-label" aria-hidden="true">Good</span>   <!-- khi có chữ mức để hiện -->
  </div>
  ```

- **Chỉ đọc (S2 (f)):** `<div class="flg-rating" role="img" aria-label="Rated 4.3 out of 5" data-readonly>` với các sao (không radio), mỗi sao tô một phần (`fillOf`: 4.3 → bốn sao đầy, sao thứ năm 30%); `null` thì `labels.noValue`; có `name` thì một input ẩn mang giá trị (§3.6). Số "4,3" và "(128 đánh giá)" do ứng dụng viết cạnh bên (điểm Rating 1; docs có ví dụ).
- **Chuột:** trỏ trên một sao (hay nửa sao khi `precision={0.5}`, theo vị trí ngang của con trỏ trong sao) thì **xem trước** theo kiểu MUI: các sao tô tới mức đang trỏ thay mức đã chọn, chữ mức theo con trỏ, sao dưới con trỏ phóng 1.15; rời hàng sao thì về mức đã chọn (điểm Rating 2). Bấm chọn mức đó (radio gốc). Bấm lại đúng mức đang chọn khi `allowClear` thì về `null`. Chạm (`pointerType` `touch`) không xem trước.
- **Phím** (radio gốc, như RadioGroup; bản quyết định §3): Tab vào mức đã chọn (chưa chấm thì vào radio đầu); ←/↓ và →/↑ đổi mức theo bước và chọn luôn (vòng quanh ở hai đầu, như radio gốc); Space trên mức chưa chọn thì chọn. **Space trên mức đang chọn** khi `allowClear` thì về `null` (Claude chốt: "bấm lại" bằng phím; một radio "chưa chấm" ẩn như MUI làm `required` luôn đạt, vì một nhóm radio có radio nào được chọn là đạt). Focus ở lại radio đó.
- **Đọc lên:** nhóm có tên của Field (hay `aria-label`); mỗi radio đọc "4 out of 5 stars, Good, radio button, checked, 4 of 5"; chữ mức nhìn thấy `aria-hidden` vì đã nằm trong tên radio. Lỗi: `aria-describedby` tới lời báo của Field, không có viền lỗi rõ ở dark (điểm Rating 3).
- **`valueLabels`:** theo từng sao: chữ của giá trị `v` là `valueLabels[ceil(v) − 1]` (3,5 → chữ của sao 4; Claude chốt). Độ dài khác `max`: `devWarn`, phần thiếu không có chữ.
- **Form, Field, reset:** §3.6. **`disabled`:** radio `disabled`, không xem trước.

**`DescriptionList`** và **`DescriptionItem`** (Plan B)

```ts
type DescriptionListVariant = 'divided' | 'inset';
interface DescriptionListLabels {
  /** Giá trị rỗng. Mặc định "—". */
  empty: string;
}
type DescriptionListProps = HTMLAttributes<HTMLDListElement> & {
  variant?: DescriptionListVariant;
  /** Nhãn bên trái hay ở trên. */
  layout?: 'horizontal' | 'vertical';
  /** Về một cột khi DescriptionList hẹp hơn 480px. */
  columns?: 1 | 2 | 3;
  size?: 'sm' | 'md';
  labels?: Partial<DescriptionListLabels>;
};
type DescriptionItemProps = Omit<HTMLAttributes<HTMLDivElement>, 'children'> & {
  label: ReactNode;
  /** Giá trị. Rỗng thì `labels.empty`. */
  children?: ReactNode;
  /** Chiếm cả hàng (địa chỉ, ghi chú). */
  span?: boolean;
};
```

- **Mặc định:** `variant="divided"`, `layout="horizontal"` (mặc định của cả P1 và P3, mockup (a)), `columns={1}`, `size="md"`, `labels={ empty: "—" }`.
- **Cấu trúc (P1, P3):**

  ```html
  <dl class="flg-description-list" data-variant="divided" data-layout="horizontal" data-columns="2" data-size="md">
    <div class="flg-description-item">
      <dt class="flg-description-label" id=":r3:">Email</dt>
      <dd class="flg-description-value"><a href="mailto:thuha@lumen.vn">thuha@lumen.vn</a></dd>
    </div>
    <div class="flg-description-item" data-span>
      <dt class="flg-description-label" id=":r4:">Ghi chú</dt>
      <dd class="flg-description-value"><span class="flg-description-empty">—</span></dd>
    </div>
  </dl>
  ```

  - `<dl>` thật (bản quyết định §4); mỗi cặp bọc trong `<div>` (HTML cho phép), để lưới đặt cặp chứ không đặt từng `dt`/`dd`.
  - `DescriptionItem` cấp context `{ labelId }` cho con (InlineEdit lấy tên từ đó) và đọc `labels` của list qua context; ngoài list thì dùng mặc định và `devWarn`.
- **Đọc lên:** trình đọc màn hình đọc danh sách mô tả: "Email, thuha@lumen.vn". Giá trị rỗng đọc "—" (ứng dụng muốn đọc "Chưa có" thì đặt `labels.empty`).
- **Bố cục:** §3.10, §4.3. `span` trên một cột không có tác dụng thêm.

**`InlineEdit`** (Plan B)

```ts
interface InlineEditLabels {
  /** Chữ đứng trước tên trong tên của nút sửa ("Edit Email"). Mặc định "Edit". */
  edit: string;
  /** Gợi ý phím; `save` là Kbd của Enter (textarea: Ctrl/⌘ + Enter), `cancel` là Kbd của Esc. */
  hint: (keys: { save: ReactNode; cancel: ReactNode }) => ReactNode;
  /** Mặc định "Saving…". */
  saving: string;
  /** Mặc định "Saved". */
  saved: string;
  /** Lời báo khi lưu thất bại mà lỗi không có message. Mặc định "Couldn't save. Try again." */
  saveFailed: string;
  /** Giá trị rỗng khi không sửa được hay không có `placeholder`. Mặc định "—". */
  empty: string;
}
interface InlineEditEditorProps<T> {
  value: T;
  onValueChange: (value: T) => void;
  /** Lưu: không đối số thì lưu bản nháp; có đối số thì đặt bản nháp rồi lưu (chọn trong Select). */
  commit: (value?: T) => void;
  cancel: () => void;
  invalid: boolean;
  disabled: boolean;
  autoFocus: true;
  size: 'sm';
  /** Tên luôn đến qua id (mục, prop, hay span ẩn chứa `aria-label` của InlineEdit); không có khi InlineEdit không tên (đã cảnh báo). */
  'aria-labelledby'?: string;
  'aria-describedby': string;
}
type InlineEditProps<T = string> = Omit<
  HTMLAttributes<HTMLDivElement>,
  'children' | 'defaultValue' | 'onChange' | 'placeholder'
> & {
  value: T;
  onSave: (next: T) => void | Promise<void>;
  validate?: (next: T) => string | undefined;
  display?: (value: T) => ReactNode;
  /** Lời mời khi rỗng và sửa được ("Thêm email"); chuỗi thì cũng là placeholder của ô chữ. */
  placeholder?: ReactNode;
  editor?: 'text' | 'textarea' | ((props: InlineEditEditorProps<T>) => ReactNode);
  readOnly?: boolean;
  disabled?: boolean;
  labels?: Partial<InlineEditLabels>;
};
```

- **Mặc định:** `editor="text"`, `display` là `String(value)` (mảng nối bằng ", "; Claude chốt), `labels={ edit: "Edit", hint: ({ save, cancel }) => <>{save} to save · {cancel} to cancel</>, saving: "Saving…", saved: "Saved", saveFailed: "Couldn't save. Try again.", empty: "—" }`. Kiểu generic qua ép kiểu của `forwardRef`, như DataGrid.
- **Rỗng** là `null`, `undefined`, `''` hay mảng rỗng.
- **Tên:** `aria-labelledby` của prop, không thì `labelId` của `DescriptionItem` chứa nó, không thì `aria-label` (InlineEdit viết chữ đó vào một `<span hidden id>` cho nút sửa và trình sửa hàm render trỏ tới; ô chữ và textarea của lib nhận thẳng `aria-label` đó, vì ô chỉ có tên từ chữ ẩn là lỗi `label-title-only` của axe; final review F3, 2026-12-07). Nút sửa: `aria-labelledby="<id của labels.edit> <id của tên>"`, đọc "Edit Email" (bản quyết định §5: "Sửa {nhãn}"); trình sửa: `aria-labelledby` của tên (trừ ô chữ và textarea của lib khi tên là `aria-label`).
- **Cấu trúc nghỉ (E2 (a)):**

  ```html
  <div class="flg-inline-edit" data-state="idle" data-editable data-empty data-saved>
    <span hidden id=":rA:">Edit</span>
    <div class="flg-inline-edit-value">
      <a href="mailto:minhanh@anphat.vn">minhanh@anphat.vn</a>        <!-- display(value) -->
      <!-- rỗng: <span class="flg-inline-edit-invite"><svg>+</svg>Thêm ngày sinh nhật</span> hay "—" -->
    </div>
    <span class="flg-inline-edit-saved" aria-hidden="true"><svg>✓</svg>Saved</span>  <!-- ~1 giây sau khi lưu; trước nút (§4.3) -->
    <button type="button" class="flg-button flg-inline-edit-button" data-variant="ghost" data-size="sm"
            data-icon-only aria-labelledby=":rA: :r3:"><svg>✎</svg></button>  <!-- không có khi readOnly/disabled -->
    <div class="flg-visually-hidden" aria-live="polite" aria-atomic="true"></div>
  </div>
  ```

- **Cấu trúc đang sửa (E2 (d), (f), (g)):** `div.flg-inline-edit-editor` chứa trình sửa (`Input`/`Textarea` của lib `sm`, hay kết quả của hàm render), rồi `p.flg-field-error` (khi có lời báo, `id`), rồi `p.flg-field-description.flg-inline-edit-hint` (`id`; khi đang lưu: Spinner và `labels.saving`). `aria-describedby` của trình sửa: lời báo (khi có) và gợi ý, rồi `aria-describedby` của ứng dụng.
- **Vào sửa** (bản quyết định §5): bấm nút sửa (luôn trong thứ tự Tab); bấm vùng giá trị, trừ khi lần bấm rơi vào một phần tử tương tác bên trong (`a`, `button`, `input`, `select`, `textarea`, `label`, `[tabindex]`) hay để lại một vùng chữ được bôi đen (kéo chọn chữ không vào sửa; Claude chốt). Nháy đúp vào sửa ở lần bấm đầu, trước khi kịp chọn một từ: không chờ xem có lần bấm thứ hai (chờ thì mọi lần bấm vào sửa chậm đi và mất phím gõ ngay sau đó; khoảng nháy đúp của hệ điều hành không đọc được); tài liệu bảo chọn chữ bằng cách kéo (review PR #64). Focus vào trình sửa (§3.7).
- **Lưu, huỷ, rời khỏi, trạng thái đang lưu, lưu thất bại:** §3.7. `aria-invalid="true"` chỉ với lỗi `validate`; lưu thất bại không đặt `aria-invalid` (điểm DescriptionList 4).
- **Hàm render** (điểm DescriptionList 3): `editor={({ value, commit, ...props }) => <Select {...props} value={value} onValueChange={commit}>…</Select>}` lưu ngay khi chọn; `DatePicker` cũng vậy (`onValueChange={commit}`); `NumberInput`, `Combobox`, `TagInput` dùng `onValueChange` và lưu bằng Enter hay rời khỏi. Đang lưu: `disabled: true` (trình sửa của lib bị tắt; focus rơi về `<body>` được trả về nút sửa khi xong, §3.7). Ô chữ và textarea của lib dùng `readOnly` khi đang lưu, nên giữ focus.
- **Đọc lên:** nghỉ: giá trị như chữ thường, rồi nút "Edit Email, button". Đang sửa: "Email, edit text, minhanh@anphat, Enter to save, Esc to cancel"; lỗi `validate`: "invalid entry" và lời báo (khi rời khỏi: vùng live đọc lời báo). Lưu xong: vùng live đọc "Saved" (bản quyết định §5). Lưu thất bại: vùng live đọc lời báo, trình sửa có focus và mô tả trỏ tới lời báo.
- **Công thức "Sửa cả khối"** (bản quyết định §5) ở docs: một `form` với `Field` cho mỗi trường và nút Lưu/Huỷ, khi cần duyệt cả bản ghi.

**`Timeline`** và **`TimelineItem`** (Plan C)

```ts
type TimelineVariant = 'rail' | 'gutter' | 'cards';
type TimelineTone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger';
interface TimelineLabels {
  /** Nhãn nhóm. Mặc định "Today", "Yesterday", "Tomorrow", "Upcoming". */
  today: string;
  yesterday: string;
  tomorrow: string;
  upcoming: string;
  /** Chữ ẩn đọc trước tiêu đề của mục sắp tới. Mặc định "Upcoming:". */
  upcomingItem: string;
  /** Giữa ngày và giờ. Mặc định " · ". */
  dateTimeSeparator: string;
}
type TimelineProps = Omit<HTMLAttributes<HTMLOListElement>, 'children'> & {
  variant?: TimelineVariant;
  groupBy?: 'none' | 'day' | 'month';
  timeFormat?: 'time' | 'date' | 'datetime' | 'relative';
  locale?: string;
  /** Múi IANA; không có thì múi của máy, đọc sau khi mount. */
  timeZone?: string;
  /** "Bây giờ", thời điểm ISO có độ lệch; không có thì đồng hồ, đọc sau khi mount. */
  now?: string;
  size?: 'sm' | 'md';
  labels?: Partial<TimelineLabels>;
  /** Các TimelineItem. */
  children: ReactNode;
};
type TimelineItemProps = {
  title: ReactNode;
  /** Ngày `YYYY-MM-DD` hay thời điểm ISO có độ lệch. */
  time?: string;
  /** Icon hay Avatar làm mốc; mặc định một chấm. */
  icon?: ReactNode;
  tone?: TimelineTone;
  /** Dòng phụ: người làm, "qua Email". */
  meta?: ReactNode;
  /** Nội dung: ghi chú, đoạn email, tệp đính kèm. */
  children?: ReactNode;
  /** Chỗ cho nút "…". */
  end?: ReactNode;
  /** Việc đã lên lịch, chưa diễn ra. */
  upcoming?: boolean;
  className?: string;
  style?: CSSProperties;
};
```

- **Mặc định:** `variant="rail"`, `groupBy="none"` (Claude chốt: không tự chèn nhãn), `timeFormat` `'time'` khi `groupBy="day"` và `'datetime'` khi `groupBy` là `'month'` hay `'none'` (bản quyết định §6: nhãn nhóm theo tháng không nói ngày, nên giờ trần không đủ), `locale="en-US"`, `size="md"`, `labels` như trên, `tone="neutral"`.
- **Cấu trúc (`rail`, có nhóm; gốc mang `data-dates` (rỗng) khi một giờ có thể là một ngày đủ: `timeFormat` là `'date'`, `'datetime'` hay `'relative'`, hay có mục không `upcoming` chỉ có ngày mà có chữ, để CSS của `gutter` hẹp mở cột giờ, §4.3; review PR #65 thay `data-time-format` bằng nó):**

  ```html
  <ol class="flg-timeline" role="list" data-variant="rail" data-size="md" data-has-end>
    <li class="flg-timeline-group" data-upcoming>
      <div class="flg-timeline-group-label" id=":r7:-0">Upcoming</div>
      <ol class="flg-timeline-items" role="list" aria-labelledby=":r7:-0">
        <li class="flg-timeline-item" data-tone="neutral" data-upcoming>
          <span class="flg-timeline-mark" aria-hidden="true"><svg>…</svg></span>
          <div class="flg-timeline-content">
            <div class="flg-timeline-head">
              <span class="flg-timeline-title">
                <span class="flg-visually-hidden">Upcoming: </span>Hẹn gặp Công ty TNHH An Phát
              </span>
              <time class="flg-timeline-time" dateTime="2026-11-16T14:30:00+07:00"
                    title="Thứ Hai, 16/11/2026 14:30">Thứ Hai, 16/11 · 14:30</time>
              <span class="flg-timeline-end"></span>           <!-- mọi mục, khi có mục nào có end -->
            </div>
            <div class="flg-timeline-meta">
              <span class="flg-timeline-meta-time"><time …>…</time> · </span>  <!-- chỉ rail; hiện dưới 480px -->
              Trần Quốc Bảo · Tại văn phòng An Phát
            </div>
            <div class="flg-timeline-body">…children</div>
          </div>
        </li>
      </ol>
    </li>
  </ol>
  ```

  - **`gutter`:** mục bắt đầu bằng `div.flg-timeline-when` chứa `<time>` (một hay hai dòng, §4.3), không có `<time>` trong đầu và không có bản sao ở dòng phụ; nhãn nhóm là `div.flg-timeline-group-head` với nhãn (có `id`), `span.flg-timeline-group-node` và `span.flg-timeline-group-rule` (`aria-hidden`).
  - **`cards`:** `div.flg-timeline-content` mang thêm lớp kính (`flg-timeline-card`); nhãn nhóm là viên `span.flg-timeline-group-label`. Thứ tự DOM vẫn là tiêu đề, giờ, `end`, dòng phụ, nội dung (lưới sắp lại, §4.3), nên trình đọc màn hình đọc tiêu đề trước.
  - Không nhóm: các `li.flg-timeline-item` nằm thẳng trong gốc. Mục không có `time` trước nhóm đầu cũng nằm thẳng trong gốc (§3.4).
- **Cấu trúc nhóm** (điểm Timeline 3): không dùng heading; mỗi nhóm là một `<li>` chứa nhãn và một `<ol>` lồng có `aria-labelledby` trỏ vào nhãn. Trình đọc màn hình đọc "list, 4 items", rồi "Today, list, 2 items". Các `<ol>` có `role="list"` như Stepper.
- **Mục sắp tới:** chữ ẩn `labels.upcomingItem` và một dấu cách trước tiêu đề (điểm Timeline 2); hình theo variant (§4.3); giờ luôn có ngày (§3.4).
- **Mốc:** `aria-hidden` (Claude chốt): tiêu đề phải nói điều icon nói ("Email: …", "Lê Thu Hà thêm ghi chú"); docs nói rõ. Avatar được Timeline đặt cỡ theo variant (24/28/32px, `sm` 22/24/26px; điểm Timeline 7).
- **Không có phím, không bấm được**: chỉ control trong `end` và nội dung nhận Tab (TL1–3 (b)).
- **`now`, `timeZone`, nhóm và chữ giờ:** §3.4; HTML từ server: §3.8.

---

## 7. Kiểm thử

Các lớp 1–6 của spec 0+1 §7 và phần bổ sung của spec giai đoạn 2–7 §7 giữ nguyên, thêm phần sau.

| # | Lớp | Bổ sung ở giai đoạn 8 |
|---|---|---|
| 1 | Unit (jsdom, React 19 và 18.3) | **`stat-format.ts`** ở `vi-VN` và `en-US`: tiền rút gọn (`1 280 000 000` VND → "1,28 T ₫" / "₫1.28B"), phần trăm, `notation: 'compact', compactDisplay: 'long'` ("1,28 tỷ"); mức thay đổi `0.125` → "+12,5%" / "+12.5%", `-3` với `{}` → "−3" (U+2212), `0` → "0%" không dấu và `labels.unchanged`; hàm `deltaFormat` nhận độ lớn và `locale`; chữ ẩn dùng đúng chuỗi độ lớn; tốt/xấu cho `goodDirection` × dấu; `trendPoints` ra đúng các điểm của K1, chuỗi phẳng (`y = 16`), phần tử `NaN` bị bỏ, ít hơn hai số. **`rating-steps.ts`:** bước của `max` 5 và 10 với `precision` 1 và 0.5, `snapToStep` (làm tròn, kẹp), `fillOf` (4.3 → 1, 1, 1, 1, 0.3), `valueAtPointer` hai nửa sao. **`inline-edit-state.ts`:** mọi chuyển của §3.7: không đổi thì không gọi `onSave`; `validate` sai; `Promise` hoàn tất và bị từ chối (có và không có `message`); `onSave` throw; đang lưu bỏ qua Esc, Enter, rời khỏi; `readOnly` khi đang sửa; `sameValue` với mảng. **`editor-keys.ts`:** test dời từ grid chạy không sửa, cộng `escapeIsEditors`. **`timeline-groups.ts`:** nhóm theo ngày mới nhất trước và cũ nhất trước; nhóm "Upcoming" ở đầu khi mới nhất trước, ở cuối khi cũ nhất trước; mục không có `time` ở đầu (vào gốc) và ở giữa (vào nhóm đang mở); cùng khoá không liền nhau thành hai nhóm; ranh giới ngày trong một múi: `2026-11-13T16:59:59Z` và `2026-11-13T17:00:00Z` ở `Asia/Ho_Chi_Minh` là 13/11 và 14/11, ngày đổi giờ 2026-11-01 ở `America/New_York`; nhóm theo tháng; nhãn Hôm nay/Hôm qua/Ngày mai với "bây giờ" lúc 23:59 và 00:00 giờ địa phương; trước khi biết "bây giờ" là ngày. **`relative-time.ts`:** các ngưỡng (59 giây, 60 giây, 59 phút 59 giây, 23 giờ, 6 ngày, 7 ngày, 29 ngày, 30 ngày, 364 ngày, 365 ngày), quá khứ và tương lai, `Math.trunc`, chữ `vi-VN` ("5 phút trước", "Hôm qua", "sau 2 giờ nữa") và `en-US`. **`timeline-time.ts`:** mỗi `timeFormat` × ngày/thời điểm × `vi-VN`/`en-US`/`de-DE`; mặc định theo `groupBy` (`'time'` chỉ với `'day'`, `'datetime'` với `'month'` và `'none'`); `'time'` của mục chỉ có ngày khi không nhóm theo ngày; chữ mục sắp tới "Thứ Hai, 16/11 · 14:30"; `title`; viết theo độ lệch ghi trong chuỗi khi chưa có múi (`+07:00` → 10:42, `Z` → giờ UTC); `writtenOffset`. **`use-now`:** `undefined` trên server và lúc hydrate, rồi đồng hồ; `now` cố định; nhịp 60 giây chỉ khi có `'relative'`; `visibilitychange`. **Component:** controlled/uncontrolled, mọi `devWarn` của §5, `renderToString` của mỗi component (Timeline có và không có `now`/`timeZone`), hydrate không lệch (`hydrateRoot`). **Rating:** chuột, Space bỏ chấm, form (`FormData` "4", "3.5", không có gì), reset (controlled và uncontrolled), Field (nhãn, mô tả, lỗi, `required`, `disabled`), chỉ đọc (`role="img"`, tên, input ẩn). **DataGrid `empty`:** ReactNode và hàm ở hai lý do, hàm trả rỗng, hàm throw, `clear()`, chỗ của bàn phím; mọi test cũ của ô trống chạy không sửa. **Progress `valueText`:** chữ hiện và `aria-valuetext`, thắng `getValueText` (cùng `devWarn`), nối chữ trạng thái, bị bỏ qua khi không xác định, không có thì chữ cũ (test cũ chạy không sửa), `renderToString`; Stat truyền `valueText` và `locale` xuống. **InlineEdit:** vào sửa (nút, vùng giá trị, không khi bấm liên kết hay bôi đen chữ), Enter, Ctrl/⌘+Enter, Esc (popup mở thì Esc đầu là của popup), rời khỏi (vào popup trong gốc không tính; `relatedTarget` `null` với `hasFocus()` sai không tính), focus về nút sửa, vùng live, `aria-invalid` và `aria-describedby`, tên từ `DescriptionItem`, props của hàm render. **Timeline:** đọc mục qua Fragment, mảng và tham chiếu lazy; chừa ô `end`; DOM theo variant; ARIA của nhóm |
| 2 | Trình duyệt thật (Chromium, Firefox, WebKit) | Stat: liên kết kéo giãn (bấm bất kỳ đâu trên thẻ), `renderLink`, hover và focus. Rating: xem trước theo nửa sao, phím, Space bỏ chấm, gửi form. EmptyState `row` ở 559 và 560px. DataGrid `empty`: ↓ tới ô, Enter vào nút, Tab vòng, Esc ra. DescriptionList: một cột ở 479px, hai ở 480px, ba ở 720px (`columns={3}`), đường kẻ của `divided` (viền đo bằng `getComputedStyle`) với mục `span` ở đầu, giữa, cuối và ở hai, ba, một cột. InlineEdit: mọi phím của §3.7 với ô chữ, textarea, Select (Enter chọn mục rồi lưu), DatePicker (chọn ngày lưu), focus vào popup ở top layer không phải rời khỏi, bấm ra ngoài lưu, lưu bất đồng bộ, lưu thất bại, focus về nút sửa, `(hover: none)` (nút luôn hiện, "✓ Saved" đứng trước nó), giây "đã lưu" (nút có focus hay dưới con trỏ không bao giờ bị che; lưu do rời khỏi thì "✓ Saved" ở chỗ của nút), giảm chuyển động (không có dải chớp). Timeline: ngưỡng 479/480px, giờ thẳng cột khi một mục có `end` (toạ độ ngang của các `<time>` bằng nhau), dải trỏ của `gutter`, nhịp của giờ tương đối với đồng hồ giả |
| 3 | Accessibility (axe) | Chạy sau play function. Đặc biệt: `aria-allowed-attr` và `aria-required-children` (radiogroup, `role="img"`, các `<ol>` lồng), `definition-list` và `dlitem` (cặp bọc trong `<div>`), `heading-order` (EmptyState), `nested-interactive` (Stat bấm được), `label` và `aria-input-field-name` (trình sửa đặt tên qua `aria-labelledby`), `aria-hidden-focus` (mốc, chip) |
| 4 | Tương phản | Các check mới ở §4.4, cả chế độ mặc định lẫn `prefers-contrast: more`; nhãn mới của các dòng được mở rộng; ba dòng 44–46 trong `contrast-exceptions.ts` |
| 5 | Visual regression | Mỗi phương án đã chọn một hay nhiều story vẽ lại đúng các trạng thái của mockup, ở 4 chế độ × light/dark (danh sách bên dưới). Ảnh chuẩn cũ của DataGrid (ô trống mặc định) không đổi |
| 6 | Screen reader (thủ công) | NVDA (Chrome, Firefox) và VoiceOver (macOS, iOS): chữ ẩn của mức thay đổi; Rating đọc tên mức và bỏ chấm bằng Space; InlineEdit đọc "Edit Email", gợi ý, "Saved", lời báo thất bại; Timeline đọc "Today, list"; DescriptionList đọc cặp nhãn – giá trị; tiêu đề của EmptyState; ô trống của grid. Mục chưa làm ghi rõ **"chưa kiểm tra"** |

**Story giao diện** (nội dung của mockup, `vi-VN`, `labels` tiếng Việt như mockup; Timeline `now="2026-11-14T12:00:00+07:00"` và `timeZone="Asia/Ho_Chi_Minh"` (hôm nay Thứ Bảy 14/11/2026); hover qua `data-visual-hover`, focus bàn phím và popup mở qua play function; popup ở top layer không làm sân khấu cao thêm, nên story có popup mở giữ chỗ bằng chiều cao tối thiểu của khung và assert nó):

- **Plan A** (9 × 8 = 72 ảnh): `StatRow` (K1 (a), rộng 1280px; "1,28 tỷ ₫" truyền là chuỗi như mockup, "+0,4 điểm" bằng hàm `deltaFormat`, "Tỷ lệ nghỉ việc" `goodDirection="down"`), `StatStates` (K1 (b), (c)), `StatCompact` (K1 (d), (e)), `StatOptions` (ngoài mockup: `size="sm"`, `surface={false}` trong Card, chip trung tính, có cả `delta` và `progress`), `EmptyStateDisc` (N1 (a), (c), (d)), `EmptyStateRow` (N2 (a), (c), (d)), `DataGridEmpty` (N1 (b) và N2 (b): grid "Deal đang mở", hàng lọc "Bình Minh", `empty` là hàm; cũng vào phép kiểm tương đương của CSS tách như mọi story DataGrid), `RatingStates` (S2 (a)–(h)), `RatingSizes` (S2 (i), cộng `icon` riêng ngoài mockup).
- **Plan B** (9 × 8 = 72): `DescriptionListDivided` (P1 (a), (c) ở thẻ 650px, (b) ở thẻ 360px), `DescriptionListInset` (P3 (a), (b), (c)), `DescriptionListOptions` (ngoài mockup: `columns={3}` ở 700px, `size="sm"`, `span` ở giữa), `InlineEditRest` (E2 (a), (h), (i)), `InlineEditHoverFocus` (E2 (b), (c)), `InlineEditEditing` (E2 (d), (f) với `onSave` không bao giờ xong, (g)), `InlineEditSelect` (E2 (e)), `InlineEditSaved` (E2 (j)), `InlineEditInset` (ngoài mockup: trên P3, trỏ, đang sửa, vừa lưu).
  - Ảnh E2 (j) phải rơi vào khoảng 1 giây của dải chớp: play lưu **bằng cách rời ô** (focus ra một phần tử ngoài InlineEdit), để nút sửa ở trạng thái nghỉ và "✓ Saved" thay chỗ nó như mockup (§3.7, §4.3), rồi harness chụp với đồng hồ của trang dừng lại (`page.clock` của Playwright, qua một tag của harness như `visual-after-play` của giai đoạn 7). Plan B chốt cách làm; ảnh phải ổn định qua ba lần chạy CI.
  - Story `no-visual` `InlineEditSavedKeyboard`: sửa, Enter; assert focus ở nút sửa, nút hiện (`opacity` 1), "✓ Saved" hiện và đứng trước nút (toạ độ ngang nhỏ hơn, không chồng lên nhau), vùng live có `labels.saved`. Cũng thế sau khi chọn mục của Select bằng chuột (nút có `:focus` mà không `:focus-visible`).
- **Plan C** (13 × 8 = 104): `TimelineRail` (TL1 (a), 1280px), `TimelineRailStates` (TL1 (b), (c)), `TimelineRailNarrow` (TL1 (d), Card 360px), cùng ba story cho `gutter` (TL2) và `cards` (TL3), `TimelineOptions` (ngoài mockup: `groupBy="month"`, `'relative'`, mốc chấm mặc định, tông `danger`, `gutter` không nhóm với `'datetime'` hai dòng, mục sắp tới tông `accent` có icon ở `cards`), `RecordPageCrm`, `RecordPageHrm` (1280px), `RecordPagePhone` (`viewport-390x844`); ảnh chuẩn của ba story Record page chỉ được tạo sau khi chủ dự án xem trang quyết định của chúng (§8).
- Ảnh chuẩn mới: khoảng 248 ảnh qua ba plan.

**Kiểm tra bổ sung:**

- **Test kiểu:** `Stat` `value` là `ReactNode`, `deltaFormat` nhận cả tuỳ chọn lẫn hàm, `progress.valueText` là chuỗi; `Progress` `valueText` là chuỗi; `Rating` `value` là `number | null`, `precision` chỉ 1 và 0.5; `InlineEdit` suy ra `T` từ `value` và hàm render nhận `InlineEditEditorProps<T>`; `Timeline` `variant`, `groupBy`, `timeFormat` chỉ nhận giá trị đã liệt kê; `EmptyState` `headingLevel` chỉ 2–6; `DataGrid` `empty` nhận ReactNode và hàm `(reason, clear)`; `DescriptionItem` `span` là boolean; các kiểu props là object thường.
- **Gói phát hành:** `check:use-client` và `check:rsc` theo §3.1; `check:dist-css` thêm vào `core.css`: `flg-stat`, `flg-stat-head`, `flg-stat-icon`, `flg-stat-label`, `flg-stat-mid`, `flg-stat-value`, `flg-stat-suffix`, `flg-stat-trend`, `flg-stat-foot`, `flg-stat-delta`, `flg-stat-comparison`, `flg-empty-state`, `flg-empty-state-inner`, `flg-empty-state-icon`, `flg-empty-state-text`, `flg-empty-state-title`, `flg-empty-state-description`, `flg-empty-state-actions`, `flg-rating`, `flg-rating-stars`, `flg-rating-star`, `flg-rating-shape`, `flg-rating-input`, `flg-rating-label`, `flg-description-list`, `flg-description-item`, `flg-description-label`, `flg-description-value`, `flg-description-empty`, `flg-inline-edit`, `flg-inline-edit-value`, `flg-inline-edit-button`, `flg-inline-edit-invite`, `flg-inline-edit-empty`, `flg-inline-edit-editor`, `flg-inline-edit-hint`, `flg-inline-edit-saved`, `flg-timeline`, `flg-timeline-group`, `flg-timeline-group-label`, `flg-timeline-group-head`, `flg-timeline-group-node`, `flg-timeline-group-rule`, `flg-timeline-items`, `flg-timeline-item`, `flg-timeline-when`, `flg-timeline-mark`, `flg-timeline-content`, `flg-timeline-card`, `flg-timeline-head`, `flg-timeline-title`, `flg-timeline-time`, `flg-timeline-end`, `flg-timeline-meta`, `flg-timeline-meta-time`, `flg-timeline-body`; quy tắc `.flg-data-grid-empty-content[data-custom]` nằm trong `data-grid.css`.
- **`src/index.test.ts`:** mỗi plan thêm các export của nó. **Test của theme CSS** nhận ba token mới (`--flg-text-lg`, `--flg-text-2xl`, `--flg-rating-empty` cùng giá trị `prefers-contrast: more` của nó).
- **Fixtures** (Plan C), mỗi app một trang riêng `/record` (Next.js: route; Vite: entry `record.html`), để trang hiện có không đổi:
  - `next-app`: `app/record/page.tsx` là Server Component, render thẳng một hàng `Stat` (một thẻ có `renderLink` với `next/link`, một thẻ có hàm `deltaFormat`), `EmptyState`, `DescriptionList` với các `DescriptionItem`, `Timeline` có `now` và `timeZone` với các `TimelineItem` **viết ngay trong Server Component**, một `Timeline` không có `now`, `Rating` chỉ đọc; client component `record-client.tsx` có `InlineEdit` trong một `DescriptionItem` (lưu qua server action trong `actions.ts`), `Rating` trong một `<form>` mà nút gửi in ra `FormData`, và `DataGrid` có `empty` là hàm.
  - `vite-app`: cùng bộ trong client.
  - Kịch bản (Playwright với `timezoneId: 'Asia/Ho_Chi_Minh'`): HTML từ server có chữ của Stat, `<dl>` với cặp nhãn – giá trị, nhãn nhóm "Hôm nay" của Timeline có `now` và chữ của mục viết ở server (Timeline đọc được tham chiếu client), nhãn nhóm là ngày ở Timeline không có `now` rồi thành "Hôm nay" sau khi hydrate; hydrate không có cảnh báo; gửi form ra `score=4`, reset về rỗng; sửa một InlineEdit, Enter, giá trị mới hiện và vùng live có "Đã lưu"; lọc grid tới không còn dòng thì EmptyState của ứng dụng hiện và nút của nó xoá bộ lọc.

---

## 8. Docs và phát hành

- **Mỗi component mới có một trang MDX,** cùng khuôn với các giai đoạn trước (cách dùng, bảng props, ví dụ, ghi chú accessibility, "nên / không nên"):
  - `Stat.mdx` (A): giá trị số và `format`, `locale`; `delta`, `deltaFormat` (tuỳ chọn và hàm "điểm"), `goodDirection` (tỷ lệ nghỉ việc tăng là xấu); `trend`; `progress`; `loading`; thẻ bấm được (`href`, `renderLink`, `onSelect`); `surface={false}` trong Card; công thức lưới thẻ bốn → hai → một cột bằng container query của ứng dụng; "1,28 tỷ ₫" và chữ rút gọn của `Intl` ("1,28 T ₫").
  - `EmptyState.mdx` (A): hai variant, ba cỡ, `tone="danger"` cho lỗi tải và thử lại, `headingLevel` trong Card, thông báo cho trình đọc màn hình là việc của ứng dụng.
  - `Rating.mdx` (A): nhập và chỉ đọc, `precision={0.5}`, `valueLabels`, bỏ chấm (chuột và Space), Field và form, "4,3 (128 đánh giá)" do ứng dụng viết cạnh, `labels` tiếng Việt.
  - `DataGrid.mdx` (A): mục mới "Empty state" (§6.3).
  - `Progress.mdx` (A): một dòng về `valueText` (chuỗi, dùng được ở trang server; `getValueText` khi cần tính từ giá trị) và bảng props.
  - `DescriptionList.mdx` (B, cả `DescriptionItem`): hai variant, `layout`, `columns` và một cột khi hẹp, `span`, giá trị rỗng, liên kết trong giá trị.
  - `InlineEdit.mdx` (B): lưu từng trường, `onSave` bất đồng bộ và lỗi, `validate`, `display`, `placeholder`, trình sửa `'textarea'`, hàm render với Select, DatePicker, NumberInput, Combobox, TagInput; phím; trong `DescriptionItem` và trong tiêu đề Card (`aria-label`); công thức **"Sửa cả khối"** (form + Field, khi cần duyệt cả bản ghi).
  - `Timeline.mdx` (C): ba variant, `groupBy`, mục sắp tới, `timeFormat` và giờ tương đối, `timeZone` và `now` khi render ở server (không có thì nhãn "Hôm nay" và giờ tương đối có sau khi hydrate), tiêu đề phải nói điều mốc nói, ô `end` cho menu "…", `cards` cho dòng thời gian vừa phải.
- **Trang "Examples/Record page"** (C; bản quyết định §7; như "Examples/App shell" của giai đoạn 5): `src/docs/RecordPageExample.mdx`, `RecordPageExample.stories.tsx` và `record-page-example/`. Hai bản, `locale="vi-VN"` và `labels` tiếng Việt:
  - **CRM, khách hàng "Công ty TNHH An Phát":** đầu trang dựng từ component có sẵn (Avatar `lg`, tên là heading, Badge giai đoạn, Button hành động; không component mới); hàng Stat (doanh thu, deal đang mở, …); `Tabs` Tổng quan / Hoạt động / Tài liệu. Tổng quan: Card "Thông tin liên hệ" với `DescriptionList` `divided` có `InlineEdit` (email và điện thoại là liên kết, giai đoạn bằng Select, chủ sở hữu chỉ đọc, ngày sinh nhật bằng DatePicker với lời mời, ghi chú bằng textarea), Card "Đánh giá" với `Rating` nhập (chấm điểm lead) và chỉ đọc (4,3 cùng "(128 đánh giá)"). Hoạt động: `SegmentedControl` lọc loại (Tất cả / Cuộc gọi / Email / Ghi chú), ô thêm ghi chú (`Textarea` + `Button`), `Timeline` `rail` nhóm theo ngày với menu "…" trong `end`. Tài liệu: `EmptyState` với nút tải lên.
  - **HRM, nhân viên "Lê Thu Hà":** Stat "Ngày phép còn lại" với `progress`; `DescriptionList` `inset` "Thông tin nhân sự" có `InlineEdit`; `Timeline` `gutter` `size="sm"` `timeFormat="date"` "Quá trình công tác"; `Rating` "Đánh giá năm"; `EmptyState` trong tab trống.
  - Ghi chú: một `h1` mỗi trang; `headingLevel` của EmptyState trong Card; tiêu đề của mục Timeline; story ở màn rộng và điện thoại.
  - **Bố cục chưa có mockup** (Claude chốt): không mockup nào vẽ trang ghép. Trang Record page là một công thức docs chỉ ghép các khối đã duyệt và component có sẵn, không phải một giao diện mới của lib (không thêm lớp, token hay CSS của lib; bố cục là CSS của chính trang ví dụ). Trước khi tạo ảnh chuẩn của `RecordPageCrm`, `RecordPageHrm`, `RecordPagePhone`, Plan C đăng một trang quyết định có ảnh chụp ba story đó (light và dark) cho chủ dự án xem, như các trang chọn của giai đoạn trước, và sửa bố cục theo nhận xét của chủ dự án; ảnh chuẩn chỉ được tạo sau đó.
- **Getting started:** mục "Show data" có sẵn thêm một dòng trỏ tới "Examples/Record page".
- **Accessibility:** bảng §4.9 tự dựng từ `scripts/contrast-exceptions.ts`, nên có ba dòng mới 44–46 và nhãn mới của các dòng được mở rộng (§4.4). Ghi chú: Stat đọc mức thay đổi bằng chữ; Rating là nhóm radio gốc, chỉ đọc là hình có tên; InlineEdit có nút sửa luôn trong thứ tự Tab; Timeline là danh sách lồng không có heading; DataGrid `empty` là một chỗ của bàn phím.
- **Theming:** bảng token tự có `--flg-text-lg`, `--flg-text-2xl` và `--flg-rating-empty`; một câu về thang chữ (`xl` để trống).
- **`size-limit`:** mỗi plan ghi lại "JS (all exports)", "CSS (styles.css)", "CSS (core.css)"; Plan A thêm "JS (DataGrid)" và "CSS (data-grid.css)" (prop `empty`). Mô tả PR nêu số tăng của mỗi plan.
- **Phát hành:**
  - Một changeset `minor` cho `0.7.0` (C): `.changeset/phase-8-record-page.md`, liệt kê `Stat`, `EmptyState`, `Rating`, `DescriptionList`, `DescriptionItem`, `InlineEdit`, `Timeline`, `TimelineItem` cùng các kiểu, prop `empty` của `DataGrid`, prop `valueText` của `Progress`, ba token mới. Không có thay đổi phá vỡ.
  - **Việc của chủ dự án không đổi** (spec 0+1 §8.3): chủ dự án là người publish.

---

## 9. Tiêu chí hoàn thành giai đoạn 8

1. Stat, EmptyState, Rating, DescriptionList, DescriptionItem, InlineEdit, Timeline, TimelineItem, prop `empty` của DataGrid và prop `valueText` của Progress qua các lớp 1–5 ở §7. Lớp 6 đã làm, hoặc được ghi rõ "chưa kiểm tra" cho từng mục.
2. DataGrid không có `empty` và chế độ `cell` của grid sau khi dời `editor-keys.ts`: mọi test hiện có xanh không sửa hành vi, ảnh chuẩn không đổi.
3. Toàn bộ kiểm tra bổ sung ở §7 xanh trong CI, kể cả phép kiểm tương đương của CSS tách.
4. Fixture Vite và fixture Next.js chạy đủ kịch bản ở §7 từ tarball.
5. Mọi cặp tương phản mới đã đạt, hoặc là dòng có sẵn của §4.9 với nhãn đã mở rộng, hoặc là dòng 44–46 **đã được chủ dự án duyệt**.
6. Trang MDX của sáu component, mục "Empty state" của `DataGrid.mdx` và trang "Examples/Record page" (CRM và HRM) có trên docs.
7. Task 0 xong (hay mục Firefox được ghi vào PR nếu không có cách sửa giữ ảnh chuẩn).
8. Changeset `0.7.0` đã sẵn sàng. Việc publish là quyết định của chủ dự án.

---

## 10. Rủi ro và cách xử lý

| Rủi ro | Cách xử lý |
|---|---|
| "Rời khỏi" của InlineEdit sai với trình sửa có popup portal ra ngoài gốc (thư viện khác của ứng dụng) | Popup của lib không portal, nên Select, DatePicker, Combobox, TagInput đúng; test lớp 2 ở ba engine. Docs ghi giới hạn; nếu cần, một thuộc tính đánh dấu "thuộc trình sửa" ở giai đoạn sau, không đổi API hiện có |
| Lưu bất đồng bộ chạy đua: InlineEdit bị gỡ hay `value` đổi trong lúc lưu | Kết quả của một lần lưu bị bỏ qua khi InlineEdit đã gỡ; lần lưu mới chỉ bắt đầu khi lần trước xong (đang lưu khoá trình sửa); `value` đổi lúc lưu được hiện khi về `idle` |
| Bộ chọn anh em của đường kẻ P1 (hàng đầu, mục `span`) sai ở một tổ hợp cột | Test lớp 2 đo viền của từng mục với `span` ở đầu, giữa, cuối và với một, hai, ba cột; story `DescriptionListOptions` có ảnh chuẩn |
| `Intl` khác nhau giữa Node, trình duyệt và bản ICU ("1,28 T ₫", dấu phẩy sau thứ, chữ tương đối) | Test lớp 1 ghim chữ của Node; test lớp 2 chạy trên ba engine; story K1 truyền chuỗi; HTML từ server lệch do ICU khác: docs khuyên Node có ICU đầy đủ (như giai đoạn 6, 7); fixture Next.js kiểm console sạch |
| Timeline không có `now` hay `timeZone` đổi chữ sau khi hydrate (nhãn nhóm, giờ, có khi cả nhóm) | Đúng bản quyết định §6; docs khuyên truyền `timeZone` (và `now` khi cần chữ cố định) khi render ở server; HTML trước khi hydrate vẫn đúng giờ ghi trong dữ liệu |
| Container query (`inline-size`) làm Timeline, DescriptionList hay EmptyState `row` co về 0 trong một cha co theo nội dung | Gốc đầy hàng bằng chuỗi từ khoá kéo giãn của Stepper (spec giai đoạn 4 §3.5); story `no-visual` đo trong hàng flex; docs nhắc |
| Nhiều thẻ kính (`cards`, đĩa `disc`) làm cuộn chậm | Danh sách `backdrop-filter` (§4.2); docs khuyên `rail` hay `gutter` cho dòng thời gian dài; chế độ `solid` bỏ `backdrop-filter` |
| Ảnh "đã lưu" của E2 (j) phụ thuộc thời gian | Đồng hồ của trang dừng khi chụp (§7); test lớp 2 kiểm thời gian 1000 ms bằng đồng hồ giả |
| Bỏ chấm bằng Space trên sao đang chọn khó đoán | Docs ghi rõ; trình đọc màn hình đọc "not checked" sau khi bỏ; chuột bấm lại cũng bỏ; `allowClear={false}` tắt |
| `TimelineItem` bọc trong component riêng của ứng dụng không được đọc | `devWarn` "con không phải TimelineItem", như `SelectItem`; docs chỉ viết mục trực tiếp (map trả `TimelineItem`) |
| Một bản phát hành khác (ví dụ một bản vá) được cắt trước khi Plan C merge, trong khi changeset duy nhất của giai đoạn nằm ở Plan C (như giai đoạn 7: Plan A–C merge không có changeset) | Bản đó phải mang một mục changeset `minor` cho các component và prop đã export ở các plan đã merge, nếu không chúng ra npm mà không có dòng nào trong CHANGELOG (và sai bậc phiên bản). Changeset của Plan C khi đó chỉ liệt kê phần còn lại; số phiên bản theo changesets |
| Ba dòng tương phản mới không được duyệt | Mỗi dòng có cách sửa ở theme mặc định nhưng đổi pixel của mockup (dải P3 đậm hơn, bỏ dải chớp, viền sao đặc); chỉ làm khi chủ dự án chọn, như quy tắc "mockup đã duyệt là ràng buộc" |

