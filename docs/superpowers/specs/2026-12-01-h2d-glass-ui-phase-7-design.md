# h2d-glass-ui — Thiết kế giai đoạn 7 (Ngày và giờ: TimePicker, DateTimePicker, DateRangePicker, MonthPicker)

> Liên kết tới các spec trước giữ tên file cũ (`fl-glass-ui`), để các plan đã thực thi vẫn trỏ đúng.

- **Ngày:** 2026-12-01
- **Trạng thái:** Đã duyệt (2026-12-01)
- **Phạm vi spec này:** Giai đoạn 7: bốn component mới `TimePicker`, `DateTimePicker`, `DateRangePicker`, `MonthPicker`; prop `numberOfMonths` của `Calendar`; hàm `dateRangePresets`; trong `DataGrid`: kiểu cột `time`, trình sửa mặc định của cột `datetime`, lọc `between` mới của ngày, giờ và ngày giờ; bản phát hành `0.6.0`.
- **Spec trước:** [`2026-10-01-fl-glass-ui-phase-0-1-design.md`](2026-10-01-fl-glass-ui-phase-0-1-design.md) ("spec 0+1"), [`2026-10-05-fl-glass-ui-phase-2-design.md`](2026-10-05-fl-glass-ui-phase-2-design.md) ("spec giai đoạn 2"), [`2026-11-02-fl-glass-ui-phase-3-design.md`](2026-11-02-fl-glass-ui-phase-3-design.md) ("spec giai đoạn 3"), [`2026-11-06-h2d-glass-ui-phase-4-design.md`](2026-11-06-h2d-glass-ui-phase-4-design.md) ("spec giai đoạn 4"), [`2026-11-10-h2d-glass-ui-phase-5-design.md`](2026-11-10-h2d-glass-ui-phase-5-design.md) ("spec giai đoạn 5"), [`2026-11-13-h2d-glass-ui-phase-6-design.md`](2026-11-13-h2d-glass-ui-phase-6-design.md) ("spec giai đoạn 6") và [`2026-11-28-h2d-glass-ui-css-entry-points-design.md`](2026-11-28-h2d-glass-ui-css-entry-points-design.md) ("spec CSS lõi"). Mọi quy ước ở bảy spec đó vẫn áp dụng, trừ chỗ spec này ghi rõ là thay thế.

---

## 1. Bối cảnh và mục tiêu

Giai đoạn 6 đã phát hành thành `0.5.0`, và CSS đã tách thành `core.css` và `data-grid.css` (PR #53, `main` ở `e846053`). Ngày 2026-12-01 chủ dự án nói mục đích: "Tôi tính dựng full 1 cái CRM", rồi "1 cái HRM", và "Tôi nói mục đích thôi. Còn làm cái gì trước cũng được". Claude chốt lộ trình giai đoạn 7–11 (`.superpowers/spec/decisions.md`); giai đoạn 7 là ngày và giờ, vì cả CRM (lịch hẹn, việc cần làm) và HRM (nghỉ phép, chấm công, ca, kỳ lương) đều cần, và đây đúng là phần spec giai đoạn 3 §2 để lại: chọn giờ, ngày kèm giờ, `DateRangePicker` hai ô nhập, múi giờ.

Các ràng buộc của giai đoạn 1–6 giữ nguyên, spec này không nhắc lại:

- Mốc trình duyệt Safari/iOS 17.4 (spec giai đoạn 2 §3.1).
- Dependency lúc chạy chỉ có `clsx` và `@floating-ui/dom` (spec 0+1 §1, spec giai đoạn 2 §3.2). Giai đoạn 7 không thêm thư viện ngày giờ nào (không date-fns, Luxon, polyfill Temporal): mọi phép tính múi giờ dùng `Intl.DateTimeFormat` (§3.4).
- Giá trị ngày giờ là chuỗi, không bao giờ `Date` (spec giai đoạn 3 §3.3); lịch Gregory và chữ số Latin ở dạng gõ, "hôm nay" chỉ đọc sau khi mount (spec giai đoạn 3 §3.4).
- Theme mặc định đúng tuyệt đối mockup đã duyệt; tương phản AA bảo đảm ở các chế độ người dùng bật (spec 0+1 §1, §4.6, §4.9).
- Quy tắc React Server Components (spec 0+1 §6.2, spec giai đoạn 2 §3.6, spec giai đoạn 3 §3.7, spec giai đoạn 4 §3.1, spec giai đoạn 5 §3.1).
- Dùng sai thì `devWarn`, không bao giờ throw (spec 0+1 §5).
- Chữ mặc định bằng tiếng Anh, ghi đè qua prop `labels`; khoá cần chèn giá trị là hàm (spec giai đoạn 3 §6.1).
- Form và Field: input ẩn, `useFormReset`, `useControlError` (spec giai đoạn 3 §3.1, §3.2).
- Forced colors (spec 0+1 §4.6, spec giai đoạn 2 §4.5) và giảm chuyển động (spec 0+1 §4.6, spec giai đoạn 4 §3.3).
- **Không hỗ trợ viết từ phải sang trái** (chủ dự án, 2026-11-09): hai tháng, mũi tên giữa hai ô ngày, cột giờ bên phải lịch đều theo hướng vật lý.
- CSS mới nằm trong `core.css`, trừ phần trong grid (tên lớp bắt đầu bằng `flg-data-grid`, vào `data-grid.css`; spec CSS lõi).

**Ai quyết định gì.** Chủ dự án nói mục đích và để Claude chọn, nên mọi quyết định về phạm vi, hành vi và API là của Claude ("Claude chốt"), ghi ở `.superpowers/spec/decisions.md` và chi tiết hoá ở đây. Giao diện do chủ dự án chọn qua mockup ngày 2026-12-01: "ok" với đề xuất **T1 D1 R1 M1 G1**, mỗi câu một phương án, nên giai đoạn này **không có prop giao diện mới**. Trong spec này, "bản quyết định §N" là mục N của phần phạm vi giai đoạn 7 trong file đó, và "điểm N" là điểm N của phần "Claude chốt sau mockup". Chỗ ghi "(Claude chốt)" mà không có trong bản quyết định là chỗ chủ dự án nên đọc kỹ; chúng được gom ở bảng dưới.

### Các điểm Claude chốt chủ dự án nên đọc

| Chủ đề | Quyết định |
|---|---|
| **Tương phản: không có dòng mới** | Mọi cặp dưới ngưỡng ở theme mặc định của T1 D1 R1 M1 G1 là cặp đã có trong §4.9 (dòng 1, 3, 4, 5, 6, 7, 8, 9, 12, 14), nên chỉ mở rộng nhãn của các dòng đó (§4.4). Vạch nhấn của R1 là dòng 3 (dark 2.06); chữ và ✓ của khoảng có sẵn đang chọn là dòng 7 (3.40 / 3.76); chữ AM/PM trên dòng đang được trỏ là dòng 9 (4.37 / 3.60). Một check mới (`date-preset-chip`) đều đạt. Chữ AM/PM của dòng đang được trỏ lấy màu `--flg-highlight-icon` như phím tắt của menu: theme mặc định không đổi pixel nào, ở `prefers-contrast: more` nó thành màu chữ của dòng (`--flg-highlight-text`) |
| Giờ mùa hè | Giờ không tồn tại được dời tới sau khoảng nhảy đúng bằng độ dài khoảng nhảy (02:30 ngày 2026-03-08 ở New York thành 03:30), giờ xuất hiện hai lần lấy lần đầu, đúng `disambiguation: 'compatible'` của Temporal. Tính bằng `formatToParts` và hai độ lệch quanh thời điểm, đã thử với New York, Berlin, Hồ Chí Minh, nửa đêm không tồn tại ở Santiago và giờ đổi 30 phút ở Lord Howe (§3.4) |
| TimePicker: phím và nút | Mẫu combobox như `Combobox`: ngoài Alt+↓, phím ↓/↑ khi đóng cũng mở danh sách. Nút đồng hồ **không** nằm trong thứ tự Tab (`tabindex="-1"`), khác nút lịch của DatePicker, vì ô gõ đã là combobox mở được bằng phím và trình đọc màn hình đọc "combo box, collapsed". Gõ khi danh sách mở thì bỏ dòng bàn phím, nên Enter đọc chữ vừa gõ chứ không chọn dòng cũ (§6.3) |
| TimePicker: gốc của bước | Các giờ trong danh sách đếm từ `min` (không có `min` thì từ 00:00), như gốc bước của `<input type="time">`. `min` sau `max` (khoảng qua nửa đêm) không được hỗ trợ: `devWarn`, cả hai bị bỏ qua (§6.3) |
| Cột giờ của D1 | Theo T1: dòng là option của Select (✓, dòng bàn phím tô nền, rê chuột chỉ tô xám); cột là listbox nhận focus (một điểm Tab sau lưới ngày), nên dòng bàn phím mang thêm vòng focus khi cột có focus bàn phím, đúng như D1 vẽ. Cột rộng tối thiểu 84px và nở ra theo chữ (`en-US` "12:30 PM"). Giờ nằm trong khoảng nhảy của ngày đang chọn bị bỏ khỏi cột (§4.3, §6.3) |
| Màn hẹp ngoài mockup | D1 dưới 640px: cột giờ xuống dưới lịch, cao năm dòng. R1 từ 640px tới 767px: hai tháng như đã quyết, nhưng khoảng có sẵn thành hàng chip phía trên (cột 128px bên trái chỉ vừa từ 768px; popup rộng 703px). Dưới 640px là hình điện thoại của R1 (§4.3) |
| Khoảng dở của DateRangePicker | Một ô có ngày, ô kia trống: không gọi `onValueChange`; khi focus rời cả control, ô trống nhận lời báo `labels.incompleteRange` ("Enter both dates") như một ngày không đọc được (giữ chữ, `aria-invalid`, chặn gửi form). Xoá cả hai ô thì giá trị thành `null` và `onValueChange(null)` được gọi, như DatePicker xoá chữ (§6.3) |
| Calendar hai tháng | Ngày của tháng bên cạnh bị ẩn ở cả hai lưới và không mang dải; dải chạm mép tháng giữa hàng thì bo tròn như ở mép hàng. Cửa sổ hai tháng chỉ dời khi ngày có focus ra khỏi nó, dời ít nhất có thể. Cả hai tiêu đề tháng vẫn là vùng live (§3.6) |
| MonthPicker: chữ của ô tháng | Tên tháng ngắn "đứng riêng" của `Intl` (`{ month: 'short' }`). Ở `vi-VN` cả Chromium, Firefox và WebKit đều viết "Tháng 9"; mockup M1 vẽ "Thg 9", là dạng không engine nào viết khi tên tháng đứng riêng. Lib không tự viết tên tháng, nên ô tháng theo `Intl`; ô 72px chứa vừa "Tháng 12" (§4.3). **Chủ dự án đã duyệt** (2026-12-01, chọn "Tháng 9" như trình duyệt sau khi xem ảnh hai cách) |
| MonthPicker: dạng gõ | Lấy từ dạng gõ ngày của locale (bỏ phần ngày): `11/2026` (`vi-VN`, `en-US`), `2026-11` (`sv-SE`), `11.2026` (`de-DE`), vì `Intl` viết tháng và năm của `vi-VN` thành "tháng 11, 2026" (§3.3) |
| DataGrid: `filtering.datePresets` | Grid không có prop `filtering`; khoảng có sẵn chỉ dùng ở ô lọc của hàng lọc, nên nó là `filterRow={{ datePresets }}` (`filterRow?: boolean \| { datePresets?: false \| readonly DateRangePreset[] }`), theo tiền lệ `searchPanel?: boolean \| { placeholder }` (§6.3 DataGrid) |
| DataGrid: lọc `between` ở header | Bản quyết định ghi "ở cả hàng lọc và popup lọc ở header", nhưng lọc ở header là danh sách giá trị, không có `between`. `between` có ở ô của hàng lọc và popover của nó, nên chỉ chỗ đó đổi: ngày và ngày giờ dùng widget G1, giờ dùng hai TimePicker trong popover "From/To" có sẵn (§6.3 DataGrid) |
| Widget khoảng ngày của grid (G1) | Không có nút OK/Huỷ (G1 vẽ thế): ngày gõ ở ô Từ/Đến áp dụng khi Enter (rồi đóng) hay khi rời ô (popup vẫn mở); lần bấm lịch thứ hai và một khoảng có sẵn áp dụng rồi đóng; hai đầu ngược thì đổi chỗ như DateRangePicker. Mở ra focus ở ô "Từ". Trước khi mount, chữ ngắn luôn có năm 2 chữ số (năm của hôm nay chỉ biết sau khi mount). "Hôm nay" của khoảng có sẵn ở cột `datetime` là hôm nay trong múi cột đó hiện (§6.3 DataGrid) |
| Cột `time` | So và sắp theo số giây từ nửa đêm (cùng thứ tự với so chuỗi, nhưng `'08:30'` bằng `'08:30:00'`). Có thêm tổng `min`/`max` và quy tắc `range` của kiểm tra dữ liệu, như cột ngày (đi qua engine như mọi kiểu). Giây hiện khi giá trị được viết có giây (§6.3 DataGrid) |
| Cột `datetime` sửa được | DateTimePicker sửa trong **múi mà cột đang hiện** (`format.timeZone` của cột, không có thì `timeZone` của grid), cùng quy tắc với lọc theo ngày của cột đó từ Plan D giai đoạn 6; bản quyết định chỉ nói `timeZone` của grid. Cột `datetime` có trình sửa mặc định là một thay đổi hành vi: changeset ghi rõ, `allowEditing: false` giữ như cũ (§6.3, §8) |
| Code cũ được dời, không đổi hành vi | Phần ô gõ của DatePicker thành `use-typed-entry.ts`; `parseDateTime` và `dayInZone` của grid chuyển sang `zone.ts`; `Calendar.tsx` tách thành `CalendarView` (nội bộ, có lối vào "đã có ngày đầu") và `Calendar` (công khai). Test hiện có và ảnh chuẩn cũ là chốt chặn (§5) |
| Phát hành | Mỗi plan export component của nó khi xong (A: `TimePicker`; B: `DateTimePicker`; C: `DateRangePicker`, `MonthPicker`, `dateRangePresets`); một changeset `minor` cho `0.6.0` ở plan D. Chủ dự án vẫn là người publish |

---

## 2. Phạm vi và chia plan

| Plan | Nội dung | Phụ thuộc |
|---|---|---|
| **A** | Primitive: `time.ts`, `use-typed-entry.ts` (tách từ DatePicker, DatePicker dùng nó), icon `ClockIcon`. **TimePicker** (T1) | — |
| **B** | Primitive: `zone.ts` (cùng `parseInstant`, `dayInZone` dời từ engine của grid), `use-time-zone.ts`. **DateTimePicker** (D1) với cột giờ dùng chung phần danh sách của A | A |
| **C** | **Calendar `numberOfMonths`** và `CalendarView` nội bộ; **DateRangePicker** (R1) và `dateRangePresets`; **MonthPicker** (M1); phần mới của `date.ts` (tháng, quý) | A |
| **D** | DataGrid: kiểu cột `time` qua engine, hàng lọc, trình sửa; cột `datetime` sửa được bằng DateTimePicker; lọc `between` mới (widget G1 cho ngày và ngày giờ, hai TimePicker cho giờ); `filterRow.datePresets`; nhãn mới. Docs chung, fixtures, changeset `minor` → `0.6.0` | B, C |

- **Các plan chạy lần lượt** A → B → C → D, mỗi plan một PR theo đúng quy trình giai đoạn 5–6 (bản nháp trong draft worktree, Opus viết plan, chủ dự án xem plan, thực thi, review từng task, review cả nhánh, sửa, PR, chủ dự án review, merge). B cần A (ô gõ dùng chung, danh sách giờ, `time.ts`). C chỉ cần A (ô gõ dùng chung), nên C có thể đi trước B nếu chủ dự án muốn; thứ tự mặc định giữ A → B → C để DateTimePicker có trước. D cần B (DateTimePicker làm trình sửa) và C (`CalendarView` hai tháng, phần của DateRangePicker, `dateRangePresets`).
- **Mỗi plan tự mang đủ phần của mình,** như giai đoạn 2–6:
  - Stories: mỗi phương án giao diện một story vẽ lại đúng các trạng thái của mockup (§7), cộng các story hành vi gắn `no-visual`.
  - Test các lớp ở §7, ảnh chuẩn visual (workflow `visual-update.yml`).
  - Trang MDX của component.
  - Danh sách `check:use-client`, `check:dist-css` (lớp mới trong `core.css`, lớp `flg-data-grid*` mới trong `data-grid.css`), các ca của `check:rsc`.
  - Check tương phản và nhãn của các dòng §4.9 được mở rộng (§4.4) trong `scripts/contrast-exceptions.ts`.
  - Export từ `src/index.ts` và test của nó (`src/index.test.ts`).
  - Ghi lại ngưỡng `size-limit` (`pnpm size:record`).
- **Thay đổi ở code cũ** (không đổi hành vi, ảnh chuẩn cũ giữ nguyên), chi tiết ở §5:
  - Plan A: `date-picker/DatePicker.tsx` (phần ô gõ chuyển sang `src/internal/use-typed-entry.ts`; DOM, hành vi và mọi test của DatePicker giữ nguyên, ảnh chuẩn của DatePicker không được đổi); `src/internal/icons.tsx` (`ClockIcon`); `src/styles/index.css` (nạp `time-picker.css`); `src/styles/preferences.css` (forced colors, contrast more của danh sách giờ).
  - Plan B: `data-grid/engine/values.ts` (import `parseInstant`, `dayInZone` từ `src/internal/zone.ts`; test của chúng chuyển theo, không đổi hành vi); `src/styles/index.css` (`date-time-picker.css`); `preferences.css` (cột giờ).
  - Plan C: `calendar/Calendar.tsx` (`numberOfMonths`; tách `CalendarView`), `calendar.css`; `src/internal/date.ts` (hàm tháng, quý, §5); `src/internal/date-props.ts` (`checkedRange`); `scripts/lib/contrast.ts` (`date-preset-chip`); `src/styles/index.css` (`date-range-picker.css`, `month-picker.css`); `preferences.css` (vạch nhấn, khoảng có sẵn, chip).
  - Plan D: các file của `data-grid/` (§3.10); `data-grid.css`, `preferences.css`; `src/docs/` (Getting started, Accessibility); fixtures; `.changeset/`.
- **Không đổi:** `DatePicker` (ngoài việc dời code ở A), `Select`, `Combobox` (TimePicker dùng lại lớp CSS của listbox Select, không dùng component), `Input`, `Field`, `Divider`, `IconButton`.

**Ngoài phạm vi** (theo bản quyết định §8, cộng các điểm Claude chốt; có thể làm ở giai đoạn sau):

- Chọn múi giờ (UI); lặp lại (hằng tuần…); khoảng giờ và thời lượng (hai TimePicker làm được); chọn tuần, chọn năm riêng; đọc ngôn ngữ tự nhiên ("ngày mai"); lịch tuần/ngày (giai đoạn 10); lịch không phải Dương lịch; chữ số không Latin ở dạng gõ; RTL.
- Giây trong popup của TimePicker và DateTimePicker (chỉ gõ được, khi `precision="second"`).
- Khoảng giờ qua nửa đêm (`min` sau `max`) của TimePicker.
- Khoảng ngày kèm giờ (DateRangePicker chỉ chọn ngày); Calendar hơn hai tháng.
- Lọc ở header theo khoảng; tổng `sum`/`avg` của cột `time`.

---

## 3. Kiến trúc

### 3.1 Client và server

| Component / module | Phân loại | Lý do |
|---|---|---|
| `TimePicker` | Client (`time-picker/TimePicker.tsx`) | Trạng thái, popover, phím, input ẩn |
| `DateTimePicker` | Client (`date-time-picker/DateTimePicker.tsx`) | Như trên; đọc múi giờ của máy sau khi mount |
| `DateRangePicker` | Client (`date-range-picker/DateRangePicker.tsx`) | Như trên; đọc "hôm nay" và độ rộng màn hình sau khi mount |
| `MonthPicker` | Client (`month-picker/MonthPicker.tsx`) | Như trên |
| `Calendar`, `CalendarView` (nội bộ) | Client (như trước) | — |
| `dateRangePresets` | Server-safe (`date-range-picker/presets.ts`, hàm thuần, không `'use client'`) | Gọi được ở mọi nơi; nhưng nó trả object có hàm (`value` là hàm của "hôm nay"), nên kết quả **không** vượt được ranh giới server→client |
| `time.ts`, `zone.ts`, phần mới của `date.ts` | Hàm thuần, không React | Test được riêng; không export ra ngoài gói |

- **Trong Server Component.** Props của bốn component là chuỗi, số, boolean và mảng chuỗi, trừ các hàm (`onValueChange`, `onOpenChange`, `isTimeUnavailable`, `isDateUnavailable`, `isMonthUnavailable`) và `presets` có `value` là hàm. Một trang server viết thẳng `<TimePicker name="start" defaultValue="08:30" />` hay `<DateRangePicker startName="from" endName="to" presets={[{ label: 'Q4', value: ['2026-10-01', '2026-12-31'] }]} />` được; có hàm hay `dateRangePresets()` thì bọc trong một client component nhỏ (docs, §8).
- **`check:use-client`** thêm bốn file component trên. `presets.ts`, `time.ts`, `zone.ts` không có `'use client'`.
- **`check:rsc`** thêm: mỗi component render từ một cây server với props tuần tự hoá được, ra đúng HTML của §3.8 (DateTimePicker có và không có `timeZone`); `dateRangePresets` import được từ gói gốc trong một module server.

### 3.2 Giá trị là chuỗi

| Component | Giá trị (`value`, `onValueChange`) | Nhận vào (`value`, `defaultValue`) | Viết ra | `min`, `max` |
|---|---|---|---|---|
| `TimePicker` | `string \| null`, giờ treo tường không múi giờ, như `<input type="time">` | `'HH:mm'` hoặc `'HH:mm:ss'`, giờ 00–23 hai chữ số (`isIsoTime`) | `'HH:mm'`; `'HH:mm:ss'` khi `precision="second"` | Cùng dạng |
| `DateTimePicker` | `string \| null`, một thời điểm | Mọi ISO 8601 có độ lệch (`Z` hoặc `±hh:mm`; giây và phần lẻ tuỳ có), như cột `datetime` của DataGrid (`parseInstant`, §3.4) | `Date.prototype.toISOString` (`'2026-11-14T07:30:00.000Z'`); giây và mili giây là 0 khi `precision="minute"` | Thời điểm, cùng dạng nhận |
| `DateRangePicker` | `CalendarRange \| null` (`['2026-11-01', '2026-11-30']`), đầu ≤ cuối | Hai ngày `YYYY-MM-DD` | Hai ngày | Ngày |
| `MonthPicker` | `string \| null`, `'YYYY-MM'` | `'YYYY-MM'` (`isIsoMonth`) | `'YYYY-MM'` | Tháng |

- Như spec giai đoạn 3 §3.3: `onValueChange` chỉ khi người dùng đổi; `value={null}` là controlled rỗng, `undefined` là uncontrolled; giá trị sai dạng thì `devWarn` (một lời, không chứa giá trị) và bị bỏ qua, như `null`.
- **DateTimePicker:** chuỗi không có độ lệch (`'2026-11-14T14:30'`) bị từ chối, vì JavaScript đọc nó theo múi của máy và server ở UTC sẽ viết giờ khác trình duyệt ở Hà Nội (cùng lý do với cột `datetime`, spec giai đoạn 6 §3.5). Giá trị có giây khác 0 mà `precision="minute"`: chữ không hiện giây, giá trị giữ nguyên tới khi người dùng đổi (chữ trùng chữ của giá trị thì không bị xét, spec giai đoạn 3 §6.3).
- **DateRangePicker:** `onValueChange` chỉ khi đủ hai đầu (bản quyết định), và khi người dùng xoá cả hai ô (`null`, §6.3). Giá trị có đầu sau cuối: `devWarn`, bỏ qua.
- **TimePicker:** giá trị có giây mà `precision="minute"` được nhận và giữ như trên.

### 3.3 Đọc và viết giờ, tháng

Mọi chữ được viết bằng `Intl.DateTimeFormat` với `calendar: 'gregory'`, `numberingSystem: 'latn'` và `timeZone: 'UTC'` trên một ngày cố định (giờ không có múi giờ), qua bộ nhớ đệm `dateTimeFormat` của `intl.ts` và `usableLocale` (locale lạ: `devWarn`, dùng `'en-US'`).

**Chu kỳ giờ** (`hourCycleOf(locale, given)`): `hourCycle` truyền vào (`'h12'` hay `'h23'`) thắng; không có thì lấy `resolvedOptions().hourCycle` của `{ hour: 'numeric' }` ở locale đó, `h11` gộp vào `h12`, `h24` vào `h23`. Đo ở cả ba engine: `vi-VN`, `en-GB`, `de-DE`, `ja-JP` là `h23`; `en-US`, `ko-KR` là `h12`.

**Viết giờ** (`formatTime`): `{ hour: h23 ? '2-digit' : 'numeric', minute: '2-digit', second: precision === 'second' ? '2-digit' : undefined, hourCycle }`. Ra `14:30`, `08:30` (`vi-VN`, đúng T1), `2:30 PM`, `8:30 AM` (`en-US`, đúng T1), `午後2:30` (`ja-JP` với `h12`), `14 h 30` (`fr-CA`). Dòng của danh sách cần hai phần riêng (giờ:phút, và buổi), nên `timeParts` trả `{ clock, period, periodFirst }` từ cùng `formatToParts` (`ko-KR` viết buổi trước: "PM 2:30").

**Mẫu gõ** (`timePattern`): chữ của 00:00 (hay 00:00:00) theo locale và chu kỳ, các dãy chữ số lần lượt thay bằng `hh`, `mm`, `ss`: `hh:mm` (`vi-VN`, đúng placeholder T1), `hh:mm AM` (`en-US`), `hh h mm` (`fr-CA`). Placeholder của DateTimePicker là `datePattern` + khoảng trắng + `timePattern` (`dd/mm/yyyy hh:mm`, đúng D1).

**Đọc giờ** (`parseTime(text, locale, { precision })`), mọi dạng bản quyết định liệt kê và dạng mà `formatTime` viết ở mọi locale:

1. Bỏ khoảng trắng hai đầu, hạ chữ thường theo locale. Chữ rỗng là ô trống (người gọi xử lý: giá trị `null`).
2. **Buổi:** tìm ở đầu hoặc cuối chữ (có hay không khoảng trắng kề) một chữ buổi: hai chữ `dayPeriod` của chính locale (từ `formatToParts` của 01:00 và 13:00 với `h12`: "am"/"pm", "sa"/"ch", "午前"/"午後", "fm"/"em"), hoặc ở mọi locale `am`, `pm`, `a.m.`, `p.m.`, `a`, `p`. Bỏ nó đi.
3. **Phần số** phải là một trong hai:
   - Chỉ chữ số: 1–2 chữ số là giờ (`9`, `14`, `2`), 3–4 là giờ và phút (`930`, `1430`), 6 là giờ, phút, giây (`143015`).
   - Các nhóm số, mỗi chỗ ngăn là đúng một trong `:`, `.`, `h` (có hay không khoảng trắng hai bên, như "14 h 30") hoặc khoảng trắng; nhóm giờ 1–2 chữ số, nhóm phút và giây đúng 2 chữ số; giờ kèm `h` ở cuối (`14h`) cũng được.
4. **Giờ:** không có buổi thì 0–23 ở mọi locale (`2:30` là 02:30 cả ở `en-US`; `9` là 09:00). Có buổi thì 1–12; 12 giờ sáng là 00, 12 giờ chiều là 12, buổi chiều cộng 12.
5. Phút và giây 0–59; thiếu phút là `00`.
6. **Giây:** `precision="second"` giữ giây (thiếu là `00`); `"minute"` bỏ giây đi, không làm tròn (`14:30:59` → `14:30`), để dán một giờ ISO có giây vẫn đọc được (Claude chốt).
7. Còn lại mọi chữ khác (`25:00`, `24:00`, `14:60`, `13 pm`, `0 am`, `14:5`, `12345`, chữ cái lạ) là không đọc được: `null`.

**Tháng** (phần mới của `date.ts`, Plan C):

- **Dạng gõ** (`formatMonth(month, locale)`): lấy `formatToParts` của dạng gõ ngày (`formatDate` mặc định, spec giai đoạn 3 §5) của ngày 1 tháng đó, bỏ phần ngày và một chữ ngăn kề nó (chữ sau nó; chữ trước nó khi ngày là phần số cuối): `11/2026` (`vi-VN`, `en-US`), `2026-11` (`sv-SE`), `11.2026` (`de-DE`), `2026/11` (`ja-JP`). Không dùng `{ month: '2-digit', year: 'numeric' }` của `Intl`, vì `vi-VN` viết nó thành "tháng 11, 2026" (Claude chốt).
- **Mẫu gõ** (`monthPattern`): cùng cách, `mm` và `yyyy` (`mm/yyyy`, đúng placeholder M1).
- **Đọc** (`parseMonth`): đúng hai nhóm chữ số, dấu ngăn nào cũng được, thứ tự tháng–năm theo dạng gõ của locale; năm 4 chữ số hay 2 chữ số (thành `20xx`, như `parseDate`); tháng 1–12.
- **Tên trong lưới** (`monthShortName`): `{ month: 'short' }` (tên "đứng riêng"): "Tháng 9" (`vi-VN`, cả ba engine), "Sep" (`en-US`), "9月" (`ja-JP`). **Tên đọc** là `formatMonthYear` có sẵn: "tháng 9 năm 2026", đúng M1.

### 3.4 Thời điểm và múi giờ (`zone.ts`)

Chỉ dùng `Intl.DateTimeFormat#formatToParts` (bản quyết định §6). Mọi bộ định dạng đi qua bộ nhớ đệm `dateTimeFormat` (một cái cho mỗi múi), với `hourCycle: 'h23'` (không có "24:00"), `calendar: 'gregory'`, `numberingSystem: 'latn'` và đủ năm, tháng, ngày, giờ, phút, giây dạng số.

- **Giờ treo tường của một thời điểm** (`wallClockOf(instant, zone)` → `{ date: 'YYYY-MM-DD', time: 'HH:mm:ss' }`): đọc các phần của `formatToParts`. Độ lệch tại thời điểm đó là `offsetAt(instant, zone)` = (giờ treo tường đó coi như UTC) − `instant`.
- **Thời điểm của một giờ treo tường** (`instantOf(date, time, zone)`), với `W` là giờ treo tường coi như UTC:
  1. `before = offsetAt(W − 1 ngày)`, `after = offsetAt(W + 1 ngày)`: độ lệch trước và sau mọi lần đổi giờ gần `W` (mọi múi IANA đổi giờ nhiều nhất một lần trong hai ngày).
  2. Ứng viên `W − before` và `W − after`; giữ những ứng viên mà `wallClockOf` trả đúng `W`.
  3. Hai ứng viên (giờ xuất hiện hai lần): lấy cái sớm hơn. Một: lấy nó. Không có (giờ nằm trong khoảng nhảy): `W − before`, tức dời tới sau đúng bằng độ dài khoảng nhảy, như `disambiguation: 'compatible'` của Temporal.
  4. Claude đã chạy thuật toán này khi viết spec: New York 2026-03-08 02:30 → `07:30Z` (03:30 EDT); New York 2026-11-01 01:30 → `05:30Z` (EDT, lần đầu); Berlin 2026-03-29 02:30 → `01:30Z` (03:30 CEST); Berlin 2026-10-25 02:30 → `00:30Z` (CEST, lần đầu); Hồ Chí Minh 2026-11-14 14:30 → `07:30Z`; Santiago 2026-09-06 00:00 (nửa đêm không tồn tại) → `04:00Z` (01:00); Lord Howe 2026-10-04 02:15 (đổi 30 phút) → `2026-10-03T15:45Z` (02:45).
- **Múi hợp lệ** (`isTimeZone(zone)`): `Intl.DateTimeFormat` nhận nó (bắt `RangeError`).
- **Múi của máy** (`machineTimeZone()`): `new Intl.DateTimeFormat().resolvedOptions().timeZone`, chỉ gọi ở client. Hook `useMachineTimeZone()` (`use-time-zone.ts`) là `useSyncExternalStore(noSubscription, machineTimeZone, () => undefined)`, đúng mẫu `useApplePlatform` (spec giai đoạn 5 §5): `undefined` trên server và trong lần render hydrate, múi thật sau đó.
- **Hôm nay trong một múi** (`todayIn(zone)`): `wallClockOf(Date.now(), zone).date`, chỉ sau khi mount.
- **Đọc thời điểm** (`parseInstant(text)`): chính `parseDateTime` của `data-grid/engine/values.ts` (biểu thức ISO 8601 có độ lệch, cắt phần lẻ về mili giây), dời sang đây ở Plan B; `dayInZone` của grid cũng dời sang và viết lại bằng `wallClockOf` (cùng kết quả). Năm ngoài 1–9999 không đọc (như `date.ts`).

### 3.5 Ô gõ dùng chung (`use-typed-entry.ts`)

Phần ô gõ của DatePicker (spec giai đoạn 3 §6.3 "Gõ ngày") được dời nguyên vào `useTypedEntry<T>(options)` ở Plan A; DatePicker gọi nó, không đổi DOM, hành vi hay pixel nào, và toàn bộ test hiện có của DatePicker (đơn vị, trình duyệt, ảnh chuẩn) là chốt chặn (bản quyết định §6). Hook giữ:

- **Chữ của ô:** viết lại từ giá trị (`textOf(value)`) trong layout effect khi một khoá đổi (`syncKey`: giá trị, locale, và với DateTimePicker múi giờ, chu kỳ giờ, độ chính xác).
- **Đọc chữ** (`read(text)` → `{ value } | { fault }`) khi rời ô và khi Enter; chữ trùng chữ của giá trị đang giữ thì không xét; chữ rỗng là `null`.
- **So bằng** (`equals?(a, b)`, mặc định `Object.is`): hai giá trị là một với người dùng (`08:30` và `08:30:00`). Giá trị gõ hay chọn bằng giá trị đang giữ thì giữ nguyên giá trị đang giữ: không gọi `onValueChange`, input ẩn giữ chuỗi cũ, chữ viết lại theo `textOf(value)`.
- **Lỗi** `'invalid' | 'unavailable'` (DateRangePicker thêm `'incomplete'`) với lời lấy từ `messages`; `aria-invalid`, `setCustomValidity`; lời báo qua `useControlError` trong Field, hay `p.flg-field-error` của chính component ngoài Field; đọc qua vùng live riêng (`useAnnounce`). Lời báo mất khi chữ được chốt thành giá trị hợp lệ hay rỗng, khi chọn trong popup, khi component cha đổi `value`, khi reset; không mất khi gõ từng phím.
- **Xét lại khi giới hạn đổi** (`limitsKey`: `min`, `max`, hàm khoá…) trong lúc đang có lỗi; chỉ khi kết quả khác lời đang giữ mới có việc xảy ra.
- **Enter:** chốt, ghi input ẩn ngay trong keydown (Firefox gửi form trước khi React render) qua `writeHidden(value)`, rồi một task sau trả input ẩn về giá trị thật; chữ không đọc được thì `preventDefault` (không gửi form).
- **Controlled từ chối:** một task sau, chữ về chữ của giá trị đang giữ; chữ gõ tiếp trong lúc đó được giữ.
- **Reset form** (`useFormReset`): về `defaultValue`, bỏ lỗi.
- **Rời ô thật:** focus không còn trong ô gõ, nút hay popup; mất focus vì cửa sổ khác lấy focus (`!relatedTarget && !document.hasFocus()`) và cú nhấn nút trên Safari (nhấn nút không focus nút) không tính.

Component giữ phần của nó: popup và nội dung, cách mở, chỗ focus sau khi chọn. DateRangePicker gọi hook hai lần (mỗi ô một lần) với một `commit` chung (§6.3).

### 3.6 Calendar hai tháng và ngày đầu đang chờ

`Calendar.tsx` tách thành `CalendarView` (nội bộ, export từ file nhưng không từ `calendar/index.ts` hay `src/index.ts`) và `Calendar` (công khai, là `CalendarView` không có các prop nội bộ). Prop nội bộ:

| Prop | Kiểu | Ai dùng |
|---|---|---|
| `pending` | `{ date: string; restart: boolean } \| null` (controlled khi có) | DateRangePicker, widget G1: ngày đầu đang chờ. `restart: true` khi nó đến từ giá trị (mở từ ô ngày cuối): lần bấm trước nó bắt đầu khoảng mới thay vì đổi chỗ (Claude chốt sau mockup, điểm 7) |
| `onPendingChange` | `(pending) => void` | Như trên: vạch nhấn dưới ô biết lần bấm tới đặt đầu nào |
| `isLocked` | `(date: string, pendingStart: string \| null) => boolean` | Khoá ngày theo ngày đầu đang chờ: `minDays`, `maxDays`, khoảng chứa ngày không chọn được (§6.3 DateRangePicker). Ngày bị khoá vẽ và đọc như ngày không chọn được |

**Hai tháng** (`numberOfMonths={2}`, prop công khai):

- Hai khối tháng cạnh nhau (§4.3); `month` (cùng `defaultMonth`, `onMonthChange`) là tháng **bên trái**. Tháng hiện ra theo quy tắc của spec giai đoạn 3 §6.3 cho tháng bên trái (với khoảng: tháng của ngày đầu; chưa có giá trị thì tháng của hôm nay, đúng điểm 8), rồi kẹp để tháng bên phải không quá tháng của `max` và tháng bên trái không trước tháng của `min` (khi `min` và `max` cùng tháng, tháng bên phải nằm ngoài khoảng, mọi ngày của nó bị khoá).
- **Nút:** tháng trước ở tháng đầu, tháng sau ở tháng cuối; mỗi lần bấm dời cả hai một tháng. `aria-disabled` như trước (nút trước khi tháng trái là tháng của `min`, nút sau khi tháng phải là tháng của `max`).
- **Roving tabindex chung:** đúng một ngày của cả hai lưới có `tabindex="0"`. Phím mũi tên, Home/End, PageUp/PageDown, Shift+PageUp/PageDown chạy như một tháng, qua ranh giới tháng tự nhiên (bản quyết định §3). Ngày có focus vẫn trong cửa sổ thì cửa sổ đứng yên; ra ngoài thì cửa sổ dời ít nhất có thể: đi lùi thì tháng của nó thành tháng trái, đi tới thì thành tháng phải (Claude chốt).
- **Ngày của tháng bên cạnh** bị ẩn ở cả hai lưới (`visibility: hidden`, giữ chỗ để hàng không đổi cao; điểm 8) và không mang `data-range`, `data-preview`. Dải chạm mép tháng giữa hàng được bo tròn như ở mép hàng (spec giai đoạn 3 §4.3), vì mép tháng cũng là mép nhìn thấy của dải (Claude chốt, ngoài mockup: R1 chỉ vẽ khoảng trong một tháng).
- **Dải xem trước** (con trỏ, phím) kéo qua cả hai tháng.
- Mỗi lưới `aria-labelledby` tiêu đề của nó; hai tiêu đề vẫn `aria-live="polite"`, nên khi đổi tháng trình đọc màn hình đọc cả hai tên tháng.
- `numberOfMonths` khác 1 và 2: `devWarn` ("<Calendar> numberOfMonths is 1 or 2; 1 is used."), dùng 1. Một tháng: DOM, hành vi và ảnh chuẩn y như cũ.

### 3.7 Form, Field và reset

| Component | Input ẩn (`type="hidden"`) | `required` gắn vào | Ghi chú |
|---|---|---|---|
| `TimePicker` | Một, `name`, giá trị `HH:mm` / `HH:mm:ss` | Ô gõ | `form` gắn vào ô gõ và input ẩn, như DatePicker |
| `DateTimePicker` | Một, `name`, thời điểm ISO UTC | Ô gõ | Như trên; input ẩn có giá trị cả khi ô gõ còn rỗng vì chưa biết múi (§3.8) |
| `DateRangePicker` | Hai, `startName` và `endName`, ngày ISO | Cả hai ô gõ | `form` gắn vào bốn input. Khoảng dở bị chặn bằng lời báo `incompleteRange` (§6.3) |
| `MonthPicker` | Một, `name`, `YYYY-MM` | Ô gõ | Như TimePicker |

- `disabled` làm input ẩn `disabled` (không gửi), như spec giai đoạn 3 §3.1. Reset form: về `defaultValue` (hay rỗng), bỏ lỗi, popup đóng, ngày đầu đang chờ bị bỏ.
- **Field:** `<label for>` trỏ vào ô gõ (DateRangePicker: ô ngày đầu); `markAsFieldControl`; lời báo qua `useControlError`; mô tả của Field gắn vào mọi ô gõ (`aria-describedby`). Hai ô của DateRangePicker có tên ghép (§6.3).

### 3.8 HTML từ server và hydrate

| Điều | Cách làm |
|---|---|
| TimePicker, MonthPicker | Chữ của giá trị theo `locale` (và chu kỳ giờ), giống nhau trên server và client trừ khi bản ICU khác nhau (§10). Danh sách giờ, lưới tháng chỉ render khi mở (spec giai đoạn 3 §3.5) |
| DateTimePicker có `timeZone` | Chữ đủ từ server |
| DateTimePicker không có `timeZone` | Server và lần render hydrate: ô gõ rỗng (placeholder hiện), input ẩn có giá trị (bản quyết định §2); sau khi mount, múi của máy được đọc (`useMachineTimeZone`) và chữ hiện. Docs khuyên truyền `timeZone` khi render ở server |
| DateRangePicker | Chữ của hai ô từ server. Khoảng có sẵn, độ rộng màn hình (`useMediaQuery`) và "hôm nay" chỉ dùng trong popup, popup chỉ mở sau khi mount |
| Calendar hai tháng | Như một tháng: không có `month`, `today` và giá trị thì lưới rỗng tới khi hydrate (spec giai đoạn 3 §6.4); story và ảnh chuẩn luôn truyền `today` |
| DataGrid: cột `time` | Chữ theo `locale` của grid, không phụ thuộc múi giờ |
| DataGrid: ô lọc khoảng (G1) | Chữ ngắn có năm 2 chữ số trên server và lúc hydrate; sau khi mount bỏ năm khi cả hai đầu ở năm của hôm nay (năm của hôm nay chỉ biết lúc đó; Claude chốt) |

### 3.9 Chuyển động và giảm chuyển động

| Phần | Chuyển động | Khi `prefers-reduced-motion: reduce` |
|---|---|---|
| Danh sách giờ (T1) | Như listbox của Select | Như Select |
| Popup D1, R1, M1, popup khoảng của grid | Như popup DatePicker (`opacity`, `translate` trong `--flg-duration-normal`) | Token thời lượng về `0ms`, như DatePicker |
| Cuộn danh sách tới dòng đã chọn khi mở, cuộn hàng chip tới chip đang chọn | Đặt thẳng `scrollTop` / `scrollIntoView({ behavior: 'auto' })`, không cuộn mượt | — |
| Đổi tháng, đổi năm, dời cửa sổ hai tháng | Ngay | — |

Không có animation mới, nên khối `prefers-reduced-motion` của `preferences.css` không thêm gì.

### 3.10 Cấu trúc file bổ sung

```
src/internal/        time.ts (A), use-typed-entry.ts (A), zone.ts (B), use-time-zone.ts (B),
                     date.ts (C: tháng, quý), date-props.ts (A: checkedTime; B: checkedInstant;
                     C: checkedRange), icons.tsx (A: ClockIcon)
src/components/time-picker/
                     TimePicker.tsx ('use client'), time-list.tsx (danh sách giờ, dùng lại ở B), index.ts
src/components/date-time-picker/
                     DateTimePicker.tsx ('use client'), index.ts
src/components/calendar/
                     Calendar.tsx (Calendar và CalendarView nội bộ; numberOfMonths)
src/components/date-range-picker/
                     DateRangePicker.tsx ('use client'), presets.ts (server-safe),
                     range-parts.tsx (khung hai ô, cột khoảng có sẵn, hàng chip; dùng lại ở D), index.ts
src/components/month-picker/
                     MonthPicker.tsx ('use client'), month-grid.tsx, index.ts
src/components/data-grid/
                     types.ts, labels.ts, engine/ (values, columns, operators, filter, sort, group,
                     summary, validate, csv, edit, editor-values), parts/ (FilterCell, BetweenFilter,
                     BetweenEditor, DateRangeFilter (mới), editors/CellEditor, EditFields)
src/styles/components/
                     time-picker.css (A), date-time-picker.css (B), calendar.css (C),
                     date-range-picker.css (C), month-picker.css (C), data-grid.css (D)
scripts/             lib/contrast.ts và contrast-exceptions.ts (A, C), check-dist-css.ts (A–D)
```

---

## 4. Token và giao diện

### 4.1 Mockup đã duyệt

Các file nằm ở `docs/superpowers/specs/mockups/`; CSS đọc được của từng phương án nằm ở `.superpowers/mockups/pages/*.src.html` (lớp `mk-` của phương án đó), ảnh chụp ở `.superpowers/mockups/shots/` (`t1.png`, `d1.png`, `r1.png`, `m1.png`, `g1.png`). Chủ dự án chọn ngày 2026-12-01 ([trang chọn](https://claude.ai/artifact/NMwcXboLMtAjaAijt8Eoig)).

| File | Câu | Đã chọn | Không chọn (không làm) |
|---|---|---|---|
| `phase-7-time.html` | T | T1 danh sách như Select (`mk-lb`, `mk-hm`, `mk-ap`, `mk-off`, `mk-hov`) | T2 hai cột giờ \| phút, T3 lưới ô giờ theo buổi |
| | D | D1 lịch và cột giờ cạnh nhau (`mk-p1`, `mk-tl`, `mk-tlh`, `mk-tlb`, `mk-row`) | D2 hai phần trong một khung, D3 lịch trên, hàng giờ dưới |
| `phase-7-range.html` | R | R1 một khung, khoảng có sẵn bên trái (`mk-r1f`, `mk-on`, `mk-prow`, `mk-pl`, `mk-po`, `mk-months`, `mk-pcol`, `mk-scroll`, `mk-chip`) | R2 hai ô DatePicker riêng, hàng chip trên lịch; R3 khung gọn cho thanh lọc, chân popup ghi độ dài |
| | M | M1 ô bầu dục 3 × 4 kiểu K1 (`mk-m1c`, `mk-mg`, `mk-mf`) | M2 ô vuông bo góc 4 × 3, tên đầy đủ; M3 cột năm bên trái, tháng bên phải |
| `phase-7-grid.html` | G | G1 chữ ngắn trong ô (`mk-g1`, `mk-ro`, `mk-tnum`, `mk-rp-field`) | G2 chip trong ô, G3 hai ô xếp chồng |

- **Mọi số liệu ở §4.3** lấy từ CSS `mk-` của đúng phương án đó, hoặc từ lớp của lib mà mockup dùng (`flg-menu`, `flg-select-option`, `flg-date-picker-popup`, `flg-calendar`…). Mockup dùng chung token của lib, nên dark khác light chỉ ở giá trị token.
- **Phần chung giữa các câu:** cột giờ của D1 và danh sách giờ trong grid theo T1 (bản quyết định: "cột giờ theo T1"; G1: "danh sách giờ và ô giờ theo câu T1 (ở đây vẽ trung tính)"). Popup khoảng ngày của grid theo R1 (G1: "hình của popup khoảng theo câu R1"), kể cả hai tháng ẩn ngày tháng bên cạnh và tiêu đề căn giữa (điểm 8: mockup G vẽ khác, R1 thắng). Ô sửa ngày giờ trong grid theo D1.
- **Phần khung của trang mockup** (nhãn `mk-tag`, chú thích, con trỏ vẽ tay `mk-cur`, `mk-ptr`, `mk-cursor`, thanh cuộn vẽ tay `mk-thumb`, khung điện thoại `mk-phone`, bề rộng của field trên sân khấu: `mk-fw` 200px, `mk-dw` 250px, `mk-r1f` 264px, `mk-mf` 196px) không thuộc component: field rộng bằng chỗ chứa nó, như DatePicker. Nội dung mẫu (bảng chấm công của Lumen, "Nghỉ phép", "Doanh số", "Kỳ lương") là nội dung của người dùng, dựng lại trong story và docs.

### 4.2 Token mới

Không có. Mọi phần mới dùng token có sẵn (`--flg-selected-bg`, `--flg-selected-text`, `--flg-highlight-*`, `--flg-control-*`, `--flg-accent-*`, `--flg-focus-*`, `--flg-text*`); Theming không đổi.

### 4.3 Kích thước và giao diện từng phần

#### TimePicker (T1)

- **Khung:** đúng khung của DatePicker (`.flg-date-picker` > `.flg-input` cỡ `sm`/`md`/`lg`), nút đồng hồ là `.flg-date-picker-button` (24 × 24px, bo `--flg-radius-xs`, icon 16px `--flg-text-muted`) với `ClockIcon`; khi mở, khung có viền nhấn và vòng focus như DatePicker mở. Chữ trong ô dùng chữ số đều (`font-variant-numeric: tabular-nums`, T1 `.mk-tn`). Placeholder `timePattern` (`hh:mm`).
- **Danh sách:** listbox của Select (`.flg-surface.flg-menu.flg-select-listbox`, bo `--flg-radius-md`, chữ `--flg-text-sm`), rộng bằng khung (T1 `.mk-lb` 200px = field 200px), cao tối đa **312px** (T1 `.mk-lb`; Select là 320px), cách khung 6px (T1 `.mk-pop`), đệm trong 4px (T1 `.mk-sc`). Thanh cuộn mảnh: `scrollbar-width: thin`, màu `color-mix(in srgb, var(--flg-text-muted) 45%, transparent)` trên nền trong suốt (T1 `.mk-thumb`: 4px, 45%), như dải tab cuộn của giai đoạn 2. Mở ra đã cuộn để dòng bàn phím (giờ đã chọn hay giờ gần nhất) nằm giữa danh sách (T1: "08:30 nằm giữa"), kẹp ở hai đầu.
- **Dòng:** option của Select (`.flg-menu-item.flg-select-option`: cao 30px, đệm `0 8px`, khoảng cách 8px, bo `calc(var(--flg-radius-md) - 4px)`), cột icon 16px với `CheckIcon` 15px ở giờ đã chọn (`aria-selected`), chữ số đều.
  - Dòng bàn phím (`data-highlighted`): nền `--flg-highlight-bg`, chữ `--flg-highlight-text` (của menu).
  - Rê chuột: chỉ nền `--flg-control-track` (T1 `.mk-hov`), không dời dòng bàn phím; chỉ trong `@media (hover: hover)`, không trên dòng bàn phím hay dòng bị khoá.
  - Dòng bị khoá (`isTimeUnavailable`, `aria-disabled`): chữ `--flg-text-muted`, `opacity: .45`, gạch ngang, `cursor: not-allowed` (T1 `.mk-off`, như ngày không chọn được của Calendar), thay cho `opacity: .5` của mục menu bị tắt.
- **`en-US` (T1 (d)):** phần giờ:phút trong một khối `min-width: 31px`, căn phải (T1 `.mk-hm`), khối rộng bằng "00:00" trong font đang dùng và tối thiểu 31px, nên các đồng hồ thẳng hàng ở mọi font (phát hiện khi chạy CI Plan A), buổi cách 5px, chữ `--flg-text-muted` (T1 `.mk-ap`); trên dòng bàn phím buổi lấy `--flg-highlight-icon` (như `.flg-menu-shortcut`; bằng `--flg-text-muted` ở theme mặc định, nên không đổi pixel nào; §4.4). Locale viết buổi trước (`ko-KR`) thì khoảng 5px nằm sau buổi.
- **Lỗi** (T1 (e)): như DatePicker (`data-invalid`, viền `--flg-danger`, lời báo dưới khung).

#### DateTimePicker (D1)

- **Khung:** như DatePicker, nút là `.flg-date-picker-button` với `CalendarIcon` (D1 dùng đúng icon lịch). Placeholder `dd/mm/yyyy hh:mm`.
- **Popup:** `.flg-surface.flg-date-picker-popup` (đệm 12px, bo `--flg-radius-md`, cách khung 6px) với `display: flex; gap: 12px`, `width: auto` (D1 `.mk-p1`): `Calendar` 252px | `Divider` dọc (1px `--flg-control-border`, cao bằng popup) | cột giờ. Ở `vi-VN` popup rộng 12 + 252 + 12 + 1 + 12 + 84 + 12 + 2 = 387px (D1: "~390px").
- **Cột giờ** (D1 `.mk-tl`): `flex-direction: column`, rộng tối thiểu **84px**, nở theo chữ dài nhất (`width: max-content`; `en-US` cần khoảng 110px cho "12:30 PM").
  - Tiêu đề (`labels.time`, "Time"; D1 `.mk-tlh`): cao 34px, cách danh sách 4px (bằng header của Calendar), đệm trái 12px, `--flg-weight-semibold` `--flg-text-sm`, căn giữa dọc.
  - Danh sách (D1 `.mk-tlb`): cao **242px** (bằng hàng thứ và sáu hàng ngày của lưới: 26 + 6 × 36), cuộn dọc, thanh cuộn mảnh như T1, đệm 4px như listbox T1.
  - Dòng: **theo T1** (ở trên): cao 30px, ✓ ở giờ đã chọn, dòng bàn phím nền `--flg-highlight-bg`, rê chuột `--flg-control-track`, dòng bị khoá như T1. D1 vẽ "trung tính" (nền `--flg-selected-bg` cho giờ đã chọn); bản quyết định chọn hình T1 cho nó.
  - Khi danh sách có focus bàn phím (`:focus-visible`), dòng bàn phím mang thêm vòng focus chung (`outline: 2px solid var(--flg-focus-outline-color); outline-offset: 2px; box-shadow: var(--flg-focus-ring)`, D1 `.mk-fv`; đệm 4px của danh sách đủ chỗ cho nó). Bản thân danh sách không có vòng focus.
- **Màn hẹp** (dưới 640px, ngoài mockup; Claude chốt): popup 278px như DatePicker, `flex-direction: column`, `Divider` ngang; cột giờ rộng 100% (252px), danh sách cao 158px (năm dòng và đệm 4px).
- **Lỗi** (D1 (c)): như DatePicker.

#### Calendar hai tháng (R1)

- `.flg-calendar[data-months='2']` rộng `auto`; bên trong `.flg-calendar-months` là `display: flex; gap: 20px` (R1 `.mk-months`) với hai `.flg-calendar-month`, mỗi cái 252px: tổng 524px.
- **Tiêu đề** căn giữa (`text-align: center`): tháng đầu có nút tháng trước **trước** tiêu đề và tiêu đề `padding-right: 28px`; tháng cuối có tiêu đề `padding-left: 28px` rồi nút tháng sau (R1 `.mk-months > .flg-calendar:first-child/last-child .flg-calendar-title`), để chữ nằm giữa lưới. Nút, cỡ chữ, hàng thứ, ô ngày như Calendar.
- **Ngày của tháng bên cạnh:** `visibility: hidden` (R1 `.mk-months .flg-calendar-day[data-outside]`).
- Một tháng: không đổi gì.

#### DateRangePicker (R1)

- **Khung:** `.flg-date-picker.flg-date-range-picker` > `.flg-input` (khoảng cách 8px như Input). Bên trong: ô ngày đầu, mũi tên, ô ngày cuối, nút lịch.
  - Hai ô gõ `flex: none`, rộng **80px** ở `md` (R1 `.mk-r1f > .flg-input > input`), **72px** ở `sm` (G1 `.mk-rp-field > input:first-child`, cùng chữ ở cỡ `sm`), 96px ở `lg` (ngoài mockup: theo tỉ lệ cỡ chữ, Claude chốt); chữ số đều.
  - Mũi tên: `.flg-input-adornment` với `ArrowIcon` hướng phải 14px (R1 `.mk-arrow`), `aria-hidden`.
  - Nút lịch: `.flg-date-picker-button` với `CalendarIcon`, `margin-left: auto` (R1 `.mk-r1f > .flg-input > .flg-date-picker-button`).
  - **Vạch nhấn** dưới ô mà lần bấm lịch tới sẽ đặt: `box-shadow: inset 0 -2px 0 var(--flg-accent-solid)` (R1 `.mk-on`), qua `data-next` trên ô đó (quy tắc ở §6.3).
- **Popup rộng** (từ 768px; R1 (c), (d), (f)): `.flg-surface.flg-date-picker-popup` với `width: max-content; max-width: none` (R1 `.mk-wide`), `display: flex; gap: 12px; align-items: stretch` (R1 `.mk-prow`): cột khoảng có sẵn | `Divider` dọc | Calendar hai tháng. Rộng 12 + 128 + 12 + 1 + 12 + 524 + 12 + 2 = 703px. Không có `presets` thì không có cột và vạch: 550px.
  - **Cột khoảng có sẵn** (R1 `.mk-pl`): `flex-direction: column; gap: 2px`, rộng 128px, `flex: none`. Mục (R1 `.mk-po`): `.flg-menu-item` cao 29px, chữ `--flg-text-sm` màu `--flg-text`, cột icon 16px (`.flg-menu-item-icon`) với `CheckIcon` khi đang chọn. Mục đang chọn (`aria-selected="true"`): nền `--flg-selected-bg`, chữ `--flg-selected-text`, `--flg-weight-semibold`, icon `color: inherit`. Dòng bàn phím (`data-highlighted`): như menu (`--flg-highlight-bg`, `--flg-highlight-text`), cộng vòng focus khi cột có focus bàn phím, như cột giờ của D1. Mục bị khoá: `aria-disabled`, như mục menu bị tắt (`opacity: .5`).
- **Popup vừa** (640–767px, ngoài mockup; Claude chốt): hai tháng như trên, khoảng có sẵn là hàng chip phía trên (như điện thoại), popup rộng 550px.
- **Popup điện thoại** (dưới 640px; R1 (e)): popup 278px như DatePicker, `flex-direction: column; gap: 12px` (R1 `.mk-pcol`); một tháng, giữ ngày tháng bên cạnh như Calendar (R1 (e) vẽ thế).
  - **Hàng chip** (R1 `.mk-scroll`, `.mk-chips`): tràn ra hai mép đệm của popup (`margin: 0 -12px; padding: 0 12px`), một hàng không xuống dòng (`display: flex; gap: 6px`), cuộn ngang (`overflow-x: auto`, ẩn thanh cuộn), mờ dần ở mép bằng `mask-image: linear-gradient(90deg, transparent 0, #000 26px, #000 calc(100% - 30px), transparent 100%)` (R1); mép không còn gì để cuộn thì không mờ (`data-at-start`, `data-at-end`, như `.flg-tabs-list[data-overflow]`).
  - **Chip** (R1 `.mk-chip`): `inline-flex`, căn giữa dọc, khoảng cách 4px, cao 26px, đệm `0 10px`, viền 1px `--flg-control-border`, bo `--flg-radius-full`, nền `--flg-control-bg-secondary`, chữ `--flg-text` `--flg-weight-medium` `--flg-text-xs`, không xuống dòng. Đang chọn (`aria-pressed="true"`): đệm trái 8px, viền `--flg-accent-solid`, nền `--flg-selected-bg`, chữ `--flg-selected-text` `--flg-weight-semibold`, `CheckIcon` 13px trước chữ. Bị khoá: `aria-disabled`, `opacity: .5`.
- **Focus bàn phím** trên ô gõ (R1 (f), `.mk-kf`): vòng focus chung và viền `--flg-accent-solid` của khung, như Input.

#### MonthPicker (M1)

- **Khung:** như DatePicker, nút `.flg-date-picker-button` với `CalendarIcon`; placeholder `monthPattern` (`mm/yyyy`).
- **Popup:** `.flg-date-picker-popup` 278px (M1: "đúng cỡ D1"). Bên trong `.flg-calendar.flg-month-calendar` 252px.
  - Header như Calendar (cao 34px, cách lưới 4px): năm bên trái (`.flg-calendar-title`, `--flg-weight-semibold` `--flg-text-sm`), hai IconButton `ghost` `sm` (nút năm trước, năm sau) với chevron 16px.
  - Lưới (`.flg-calendar-grid.flg-month-grid`): không có hàng thứ; 4 hàng × 3 ô, ô cao **42px**, rộng tự chia (84px) (M1 `.mk-m1c .mk-mg .flg-calendar-cell`).
  - Ô tháng (`.flg-calendar-day` trong ô): **72 × 34px**, căn giữa (`margin: 0 auto`), bo `--flg-radius-full` của ô ngày (M1 `.mk-m1c .mk-mg .flg-calendar-day`), chữ `--flg-text-sm`. Mọi trạng thái là của ô ngày Calendar K1: rê chuột `--flg-control-track`; tháng hiện tại (`data-today`) viền trong 1px `--flg-accent-solid`; tháng đã chọn (`data-chosen`) nền `--flg-accent-gradient`, chữ `--flg-on-accent` đậm; tháng không chọn được mờ và gạch ngang; vòng focus chung.

#### DataGrid (G1)

- **Ô lọc "trong khoảng" của cột `date` và `datetime`** (G1 A): khung DatePicker cỡ `sm` (`.flg-date-picker[data-size='sm']`) trong ô của hàng lọc F1 (đệm ô `6px 5px` như cũ): nút toán tử (`OperatorButton`, `startContent`, như mọi ô lọc), một ô chỉ đọc, nút lịch.
  - Ô chỉ đọc (G1 `.mk-ro`): `cursor: pointer`, chữ số đều, `text-overflow: ellipsis` (cột 150px cắt "01/12/25 – 14…"). Chữ ngắn của §6.3, chữ chờ `labels.between` ("From – to").
  - Nút lịch: nút lịch của ô lọc ngày ở F1 (20 × 20px, icon 14px, lề phải −4px; spec giai đoạn 6 §4.3 F1).
  - Focus bàn phím (G1 "Focus bàn phím", `.mk-focus`): vòng focus chung và viền `--flg-accent-solid` của khung.
- **Popup khoảng ngày của grid:** đúng popup rộng/vừa/điện thoại của DateRangePicker ở trên (R1: cột khoảng có sẵn 128px với ✓, hai tháng cách 20px, tiêu đề căn giữa, ẩn ngày tháng bên cạnh), mở dưới ô (lệch 6px, căn đầu). Khác R1 một chỗ: cột của lịch có **ô Từ/Đến ở trên** (G1 `.mk-rp-main`: `flex-direction: column; gap: 10px`): khung `.flg-input` cỡ `sm` rộng 236px, khoảng cách 6px (G1 `.mk-rp-field`), ô đầu 72px, mũi tên 14px, chữ số đều.
- **Ô lọc giờ** (G1 A "Giờ vào > 08:00"): TimePicker `sm` với nút toán tử; chữ viết từ phải (`text-align: end`, chữ số đều; G1 `.mk-tnum > input`), khung giữ đệm phải 9px (G1 `.mk-tnum`).
- **Cột `time`:** căn phải, chữ số đều (điểm 10, G1 (d)), như cột số.
- **Trình sửa** (G1 B, dòng 45px của E2): TimePicker cho cột `time` (chữ viết từ phải), DateTimePicker cho cột `datetime`, cỡ `md` (cỡ `sm` khi `density="compact"`, như mọi trình sửa của giai đoạn 6). Popup của DateTimePicker là D1 với cột giờ T1 (G1 vẽ cột 68px với dòng 29px "trung tính"; D1 và T1 thắng). Trong form và popup sửa (EF1): TimePicker rộng tối đa 200px, DateTimePicker tối đa 250px (bề rộng field trên sân khấu của T1 `.mk-fw` và D1 `.mk-dw`; Claude chốt), như NumberInput 180px và DatePicker 240px của giai đoạn 6.

### 4.4 Tương phản (bổ sung cho §4.9 của spec 0+1)

`scripts/check-contrast.ts` đo thêm các cặp sau, trên kính thường và trên panel phủ lớp tối (spec giai đoạn 2 §4.4), lấy số thấp nhất trên mọi nền tham chiếu và mọi điểm màu của viền kính. Các số dưới đây Claude đã đo khi viết spec bằng chính các hàm của `scripts/lib/contrast.ts` (`parseColor`, `composite`, `contrastRatio`, `paintStops`, `tokensFor`, `resolveToken`, `colorsIn`) trên token của `src/styles/theme/values.ts`, làm tròn xuống.

**Cặp mới** ("+" là `prefers-contrast: more`):

| Check | Plan | Cặp | Ngưỡng | Light | Dark | Light + | Dark + |
|---|---|---|---|---|---|---|---|
| `date-preset-chip` | C | Chữ `--flg-text` của chip khoảng có sẵn trên `--flg-control-bg-secondary` | 4.5 | 13.63 | 5.81 | 15.30 | 12.09 |

Mọi cặp khác của T1 D1 R1 M1 G1 là cặp màu đã đo: hoặc đạt ở check có sẵn (chữ `--flg-text` trên bề mặt 9.93 / 6.80; chữ của dòng đang được trỏ `highlight-text` 8.54 / 5.76; icon đồng hồ, mũi tên trên `--flg-control-bg` như `date-picker-icon` 7.44 / 3.71, ngưỡng 3), hoặc là dòng có sẵn của §4.9:

**Cặp đã có trong §4.9, được mở rộng** (cùng cặp màu, nên cùng số đo; không thêm check, chỉ sửa nhãn trong `contrast-exceptions.ts`):

| Dòng §4.9 | Vị trí mới | Light / Dark | "+" |
|---|---|---|---|
| 1 (viền control) | Khung của TimePicker, DateTimePicker, DateRangePicker, MonthPicker; viền chip khoảng có sẵn | 1.28 / 1.31 | 3.10 / 3.23 |
| 2 (vòng focus) | Nút đồng hồ; dòng bàn phím của cột giờ D1 và cột khoảng có sẵn khi có focus bàn phím; chip; ô tháng | như dòng 2 | như dòng 2 |
| 3 (viền focus của Input, dark 2.06) | Vạch nhấn 2px `--flg-accent-solid` dưới ô ngày mà lần bấm tới đặt (R1) | đạt (4.45) / 2.06 | 6.25 / 6.50 |
| 4 (chữ trắng trên gradient nhấn) | Tháng đã chọn của MonthPicker | đạt (4.74) / 3.63 và 2.24 | 6.28 / 8.15 |
| 5 (màu nhấn của trạng thái đã chọn) | Ô tháng đã chọn so với bề mặt | đạt (3.04) / 2.26 | 6.07 / 7.42 |
| 6 (`--flg-text-muted` trên bề mặt) | Chữ AM/PM của danh sách giờ; tiêu đề hàng thứ của tháng thứ hai | 5.08 / 4.10 | 7.65 / 10.43 |
| 7 (`--flg-accent-text` trên `--flg-accent-subtle`) | Chữ và ✓ của khoảng có sẵn đang chọn (cột R1 và chip đang chọn), cùng cặp `--flg-selected-text` trên `--flg-selected-bg` | 3.40 / 3.76 | 6.28 / 8.15 |
| 8 (`--flg-accent-subtle` so với bề mặt) | Dòng bàn phím của danh sách giờ và cột khoảng có sẵn; nền của khoảng có sẵn đang chọn và chip đang chọn | 1.15 / 1.18 | 6.07 / 7.42 |
| 9 (chữ mờ trên item đang được trỏ) | Chữ AM/PM trên dòng bàn phím của danh sách giờ | 4.37 / 3.60 | 6.28 / 8.15 (qua `--flg-highlight-icon`) |
| 12 (`--flg-text-muted` trên `--flg-control-track`) | Chữ AM/PM trên dòng đang rê chuột | 4.10 / 3.36 | 6.07 / 7.81 |
| 14 (`--flg-accent-solid` so với bề mặt, dark 2.29) | Viền chip đang chọn; viền trong 1px của tháng hiện tại (MonthPicker) | đạt (3.04) / 2.29 | 6.07 / 7.42 |

**Dòng mới của §4.9:** không có.

**Không đo:** giờ, tháng và ngày bị khoá (thành phần không hoạt động, WCAG 1.4.3 và 1.4.11 miễn; như ngày không chọn được của giai đoạn 3); nền rê chuột `--flg-control-track` của dòng giờ (phản hồi khi rê chuột, không phải chỉ báo trạng thái); `Divider` giữa lịch và cột giờ, giữa cột khoảng có sẵn và lịch (trang trí); mép mờ của hàng chip (trang trí).

**`prefers-contrast: more`:** mọi cặp mới và mọi vị trí mở rộng ở trên đều đạt với token có sẵn của chế độ này (cột "+"), trừ một chỗ được sửa bằng quy tắc: chữ AM/PM trên dòng bàn phím. Giữ `--flg-text-muted` thì nó chỉ còn 1.25 / 1.40 trên nền nhấn đặc của chế độ này; vì vậy ở **mọi** chế độ nó lấy `--flg-highlight-icon` (bằng `--flg-text-muted` ở theme mặc định, bằng `--flg-highlight-text` ở chế độ này), đúng như phím tắt của menu. Chip đang chọn ở chế độ này: nền đặc của `--flg-selected-bg` làm viền `--flg-accent-solid` trùng màu nền (1:1), nhưng chính nền đó so với bề mặt là 6.07 / 7.42, nên không cần quy tắc riêng.

### 4.5 Forced colors

Mọi phần mới có quy tắc riêng trong `preferences.css`, trừ chỗ dùng lại nguyên lớp có sẵn. Icon dùng `currentColor`, màu đặt trên phần tử bọc ngoài (spec giai đoạn 2 §4.5).

- **Nút đồng hồ, nút lịch của các component mới:** quy tắc có sẵn của `.flg-date-picker-button` (`ButtonText`, `GrayText` khi khung bị tắt).
- **Danh sách giờ (T1, cột giờ D1):** quy tắc có sẵn của listbox Select và mục menu: bề mặt viền `CanvasText`; dòng bàn phím `Highlight` / `HighlightText` (`forced-color-adjust: none`), ✓ của nó `HighlightText`; ✓ ở dòng khác `CanvasText`. Thêm: chữ AM/PM `color: inherit` (`CanvasText`, hay `HighlightText` trên dòng bàn phím); dòng bị khoá `GrayText`, `opacity: 1`, vẫn gạch ngang (không chỉ bằng màu); nền rê chuột bị bỏ; dòng bàn phím có vòng focus (D1) giữ `outline-color: CanvasText`, vì vòng nằm ngoài dòng `Highlight`, trên `Canvas` (như ngày đã chọn có focus của Calendar).
- **Divider dọc, ngang trong popup:** quy tắc có sẵn của `.flg-divider` (`CanvasText`).
- **Vạch nhấn của R1:** `box-shadow` bị bỏ ở chế độ này, nên ô `data-next` vẽ vạch bằng `border-bottom: 2px solid Highlight` (ô gõ không có viền riêng, nên vạch này không đụng viền nào).
- **Cột khoảng có sẵn:** dòng bàn phím như mục menu (`Highlight` / `HighlightText`); mục đang chọn mất nền nhạt nhưng giữ ✓ (không chỉ bằng màu); mục bị khoá `GrayText`.
- **Chip:** viền `ButtonText`, chữ `ButtonText`; chip đang chọn `forced-color-adjust: none; background: Highlight; color: HighlightText; border-color: Highlight`, giữ ✓; chip bị khoá viền và chữ `GrayText`.
- **Calendar hai tháng:** quy tắc có sẵn của Calendar (ngày đã chọn `Highlight`, dải viền 1px `Highlight`, hôm nay viền `CanvasText`, ngày không chọn được `GrayText`); ngày tháng bên cạnh đã ẩn.
- **MonthPicker:** ô tháng dùng lớp của ô ngày Calendar (`.flg-calendar-cell[data-chosen] > .flg-calendar-day`, `[data-today]::after`, `[aria-disabled]`), nên nhận đúng quy tắc của Calendar, không thêm gì.
- **DataGrid:** ô lọc khoảng và ô lọc giờ theo quy tắc của Input, DatePicker và nút toán tử (giai đoạn 6); popup khoảng ngày như DateRangePicker.

### 4.6 Icon

Icon dùng chung ở `src/internal/icons.tsx` (nét 2, `strokeIcon`); đường vẽ lấy từ mockup:

- Plan A: **`ClockIcon`** (`circle` 12,12 r 10 và `M12 6v6l4 2`, T1): nút của TimePicker. `CheckIcon` có sẵn (✓ của dòng).
- Plan B: `CalendarIcon` có sẵn (nút của DateTimePicker, D1).
- Plan C: `ArrowIcon` hướng `right` có sẵn (mũi tên giữa hai ô, R1, 14px); `ChevronIcon` có sẵn (nút năm của M1); `CheckIcon` (khoảng có sẵn, chip 13px).
- Plan D: không có icon mới (`OperatorIcon`, `CalendarIcon`, `ClockIcon` có sẵn).

---

## 5. Primitives nội bộ mới

| File | Export | Nhiệm vụ |
|---|---|---|
| `time.ts` (A) | `isIsoTime(value)`, `timeToSeconds(time)`, `secondsToTime(seconds, precision)`, `compareTime(a, b)`, `canonicalTime(time)`, `hourCycleOf(locale, given?)`, `formatTime(time, locale, { hourCycle, precision })`, `timeParts(...)` → `{ clock, period, periodFirst }`, `timePattern(locale, { hourCycle, precision })`, `parseTime(text, locale, { precision })`, `timeSlots({ step, min, max })`, `nearestSlot(slots, time)`, `TimeLimits`, `isTimeUnavailableIn(time, limits)` | Quy tắc §3.3, hàm thuần. `canonicalTime` bỏ `:00` của giây (`'08:30:00'` → `'08:30'`), là khoá lọc và nhóm của cột `time`. `timeSlots` liệt kê `min + k × step` (gốc 00:00 khi không có `min`) tới hết ngày, trong `[min, max]` (cả hai đầu). `nearestSlot` trả chỉ số của giờ gần nhất, bằng nhau thì giờ sớm hơn (điểm 1) |
| `use-typed-entry.ts` (A) | `useTypedEntry<T>(options)` → `{ text, inputProps, fault, message, commit, judge, readPending() → T \| null, clearFault }` | Ô gõ dùng chung, §3.5 |
| `zone.ts` (B) | `isTimeZone(zone)`, `machineTimeZone()`, `wallClockOf(instant, zone)`, `offsetAt(instant, zone)`, `instantOf(date, time, zone)`, `todayIn(zone)`, `parseInstant(text)`, `dayInZone(instant, zone)`, `toIsoInstant(ms)` | Thời điểm và múi giờ, §3.4. `toIsoInstant` là `toISOString`, `null` ngoài năm 1–9999 |
| `use-time-zone.ts` (B) | `useMachineTimeZone()` | `useSyncExternalStore(noSubscription, machineTimeZone, () => undefined)` (§3.4) |
| `date.ts` (C, bổ sung) | `formatMonth`, `monthPattern`, `parseMonth`, `monthShortName`, `addMonthsToMonth(month, n)`, `compareMonth`, `startOfMonth(date)`, `endOfMonth(date)`, `startOfQuarter(date)`, `endOfQuarter(date)`, `startOfYear(date)`, `endOfYear(date)`, `daysBetween(a, b)` (đếm cả hai đầu) | Quy tắc tháng ở §3.3; các hàm kỳ cho `dateRangePresets`; `daysBetween` cho `minDays`/`maxDays` |
| `date-props.ts` (bổ sung) | `checkedTime` (A), `checkedInstant` (B), `checkedRange` (C) | Như `checkedIso`: `devWarn` một lời không chứa giá trị rồi trả `undefined`. `checkedLimits` dùng lại cho mọi cặp `min`/`max` |

**Helper riêng của component** (trong thư mục của component): `time-picker/time-list.tsx` (danh sách giờ: dòng, ✓, dòng bàn phím, cuộn tới dòng, `aria-activedescendant`; TimePicker dùng với focus ở ô gõ, DateTimePicker dùng với focus ở chính danh sách); `date-range-picker/range-parts.tsx` (khung hai ô, cột khoảng có sẵn, hàng chip, quy tắc khoá khoảng có sẵn; DateRangePicker và widget G1 dùng chung); `date-range-picker/presets.ts`; `month-picker/month-grid.tsx`.

**Thay đổi ở component và primitive có sẵn** (mỗi cái có test và docs của nó):

- **`DatePicker`** (A): phần ô gõ dời sang `useTypedEntry`. Không đổi API, DOM, CSS hay hành vi; mọi test hiện có của nó chạy không sửa (trừ đường import nếu có), ảnh chuẩn không đổi.
- **`Calendar`** (C): `numberOfMonths`; `CalendarView` nội bộ (§3.6). Một tháng: không đổi gì.
- **`data-grid/engine/values.ts`** (B): `parseDateTime` và `dayInZone` chuyển sang `zone.ts`, không đổi hành vi; test của chúng chuyển theo.
- **`icons.tsx`** (A): `ClockIcon`.
- **Không đổi:** `Select`, `Combobox` (TimePicker chỉ dùng lại lớp CSS của listbox và option), `Input`, `Field`, `Divider`, `IconButton`, `Popover`.

**Primitives của giai đoạn 1–6 được dùng lại:** `useControllableState` (giá trị, `open`, tháng), `usePopoverState`, `usePopover`, `useFloating` (lệch 6px, lật, dời; danh sách giờ `matchWidth`), `useTriggerPress` (nút mở), `useFormReset`, `useControlError`, `useFieldProps`, `markAsFieldControl`, `useAnnounce`, `useMediaQuery` (640px, 768px), `useIsoLayoutEffect`, `intl.ts` (`dateTimeFormat`, `usableLocale`), `date.ts` (`formatDate`, `parseDate`, `datePattern`, `todayIso`, `addDays`, `startOfWeek`, `endOfWeek`, `isUnavailable`…), `roving.ts` (`hasModifier`, `isComposing`).

**Cảnh báo dev mới** (lời không chứa giá trị, để `devWarn` gộp được các lần lặp):

- Giá trị, `defaultValue`, `min`, `max` sai dạng của từng component (`checkedTime`, `checkedInstant`, `checkedIso`, `checkedRange`): bị bỏ qua. Ví dụ: "<TimePicker> value is not a time written HH:mm or HH:mm:ss; it is ignored.", "<DateTimePicker> value is not an ISO 8601 date-time with an offset (Z or +hh:mm); it is ignored.", "<DateRangePicker> value is not two dates written YYYY-MM-DD, the first not after the second; it is ignored."
- `min` sau `max` (`checkedLimits`): cả hai bị bỏ qua; với TimePicker lời nói thêm rằng khoảng qua nửa đêm không được hỗ trợ.
- TimePicker, DateTimePicker: `step` không phải số nguyên từ 1 tới 1440 ("… step is a whole number of minutes from 1 to 1440; 30 is used."); `hourCycle`, `precision` lạ (dùng mặc định).
- DateTimePicker: `timeZone` không phải múi `Intl` biết ("<DateTimePicker> timeZone is not a time zone Intl knows; the zone of the device is used.").
- DateRangePicker: `minDays`, `maxDays` không phải số nguyên ≥ 1, hay `minDays > maxDays` (bỏ qua); một khoảng có sẵn có `value` sai dạng hay hàm trả sai dạng, hay hàm throw (mục đó bị bỏ khỏi danh sách, một lời cho mỗi lần mở). `presets` viết thẳng trong JSX không cảnh báo: danh sách chỉ được tính khi popup mở.
- Calendar: `numberOfMonths` khác 1 và 2 (§3.6).
- MonthPicker: như DatePicker.
- DataGrid: giá trị của cột `time` sai dạng ("<DataGrid> a time column has a value that is not a time written HH:mm or HH:mm:ss; it is shown blank.", như `REFUSED` của các kiểu khác); `filterRow.datePresets` không phải `false` hay mảng (dùng bộ mặc định).

---

## 6. Component giai đoạn 7

### 6.1 Quy ước API chung (bổ sung cho §6.1 của các spec trước)

- **`ref`:** trỏ vào ô gõ (như DatePicker); DateRangePicker: ô ngày đầu. `className`, `style` vào phần tử gốc `.flg-date-picker…`; `id`, `aria-*`, `autoFocus` và các prop HTML còn lại của input vào ô gõ (DateRangePicker: ô ngày đầu, trừ `aria-describedby` vào cả hai).
- **Bộ ba controlled** cho giá trị (`value` / `defaultValue` / `onValueChange`) và cho popup (`open` / `defaultOpen` / `onOpenChange`), như DatePicker.
- **`labels`** từng phần, gộp với mặc định tiếng Anh (`withDefaults`); mỗi component export kiểu nhãn của nó (`TimePickerLabels`, `DateTimePickerLabels`, `DateRangePickerLabels`, `MonthPickerLabels`, `DateRangePresetLabels`).
- **Mỗi component export kiểu props của nó** và các kiểu giá trị (`TimePickerProps`, `DateTimePickerProps`, `DateRangePickerProps`, `DateRangePreset`, `MonthPickerProps`); `CalendarRange` có sẵn từ Calendar.
- **`size`** `'sm' | 'md' | 'lg'`, mặc định `'md'`, như Input. **`locale`** mặc định `'en-US'`; **`weekStartsOn`** mặc định `0` (spec giai đoạn 3 §3.4).

### 6.2 Phân loại client và server

Như §3.1.

### 6.3 Đặc tả từng component

**`Calendar`** (Plan C, bổ sung)

```ts
// thêm vào CalendarProps (cả hai dạng single và range)
numberOfMonths?: 1 | 2; // mặc định 1
```

- Quy tắc ở §3.6, hình ở §4.3. `month` là tháng bên trái. Với `numberOfMonths={2}` ở dạng `single`, mọi quy tắc trên vẫn đúng (chỉ không có dải).
- **Docs:** `Calendar.mdx` thêm mục "Two months" (khi nào dùng, tháng bên trái, phím qua ranh giới tháng, ngày tháng bên cạnh bị ẩn).

**`TimePicker`** (Plan A)

```ts
interface TimePickerLabels {
  /** Tên của nút đồng hồ. Mặc định "Choose time". */
  openList?: string;
  /** Tên của danh sách giờ. Mặc định "Choose time". */
  list?: string;
  /** Mặc định "Invalid time". */
  invalidTime?: string;
  /** Mặc định "This time is not available". */
  unavailableTime?: string;
}

type TimePickerProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'size' | 'min' | 'max' | 'step'
> & {
  value?: string | null;
  defaultValue?: string;
  onValueChange?: (value: string | null) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  min?: string;
  max?: string;
  /** Số phút giữa các giờ trong danh sách. Mặc định 30. */
  step?: number;
  isTimeUnavailable?: (time: string) => boolean;
  hourCycle?: 'h12' | 'h23';
  precision?: 'minute' | 'second';
  locale?: string;
  size?: 'sm' | 'md' | 'lg';
  startContent?: ReactNode;
  invalid?: boolean;
  labels?: TimePickerLabels;
};
```

- **Mặc định:** `step={30}`, `precision="minute"`, `hourCycle` theo locale (§3.3), `locale="en-US"`, `size="md"`, `placeholder={timePattern(...)}`.
- **Cấu trúc (T1):**

  ```html
  <div class="flg-date-picker flg-time-picker" data-size data-invalid data-disabled>
    <div class="flg-input">
      <span class="flg-input-adornment">…</span>          <!-- startContent, khi có -->
      <input type="text" role="combobox" aria-autocomplete="none" aria-expanded="false"
             aria-controls aria-activedescendant placeholder="hh:mm" autocomplete="off" />
      <button type="button" class="flg-date-picker-button" tabindex="-1" aria-label="Choose time"
              aria-haspopup="listbox" aria-expanded aria-controls>…</button>
    </div>
    <input type="hidden" name value="14:30" />
    <div popover="auto" role="listbox" id aria-label="Choose time"
         class="flg-surface flg-menu flg-select-listbox flg-time-list">   <!-- chỉ khi mở -->
      <div role="option" id aria-selected="true"
           class="flg-menu-item flg-select-option flg-time-option" data-highlighted>
        <span class="flg-menu-item-icon">✓</span>
        <span class="flg-time-option-clock">8:30</span><span class="flg-time-option-period">AM</span>
      </div>
    </div>
    <p class="flg-field-error">…</p>   <!-- chỉ khi nằm ngoài Field và có lời báo lỗi -->
    <div class="flg-visually-hidden" aria-live="polite" aria-atomic="true"></div>
  </div>
  ```

  - Nút đồng hồ `tabindex="-1"` và huỷ `mousedown` (focus ở lại ô gõ), vì ô gõ là combobox mở được bằng phím (Claude chốt; khác nút lịch của DatePicker, spec giai đoạn 3 §6.3).
  - Danh sách huỷ `mousedown` (focus ở lại ô gõ), như listbox của Select.
  - Ở locale `h23` không có `span.flg-time-option-period`.
- **Danh sách:** các giờ của `timeSlots({ step, min, max })` (điểm 2: giờ ngoài `[min, max]` không có trong danh sách); giờ mà `isTimeUnavailable` khoá vẫn hiện, `aria-disabled="true"`. Với `precision="second"` dòng vẫn là giờ:phút (giây chỉ gõ được), chọn một dòng cho giây `00`.
- **Mở:** nút đồng hồ (`useTriggerPress`), hay trong ô gõ ↓, ↑ hoặc Alt+↓ (như Combobox). Chữ gõ dở được đọc trước, không bị xét (như DatePicker). Dòng bàn phím khi mở: giờ của giá trị nếu có trong danh sách; giá trị lệch bước (08:31) thì không dòng nào có ✓, dòng bàn phím là `nearestSlot` (điểm 1); không có giá trị thì ↓ đặt nó ở dòng đầu, ↑ ở dòng cuối, Alt+↓ và nút không đặt dòng nào. Danh sách cuộn để dòng bàn phím (hay dòng ✓) nằm giữa.
- **Phím khi mở** (focus ở ô gõ; điểm 3):

  | Phím | Việc |
  |---|---|
  | `↓` `↑` | Dời dòng bàn phím một dòng (dừng ở hai đầu), cuộn nó vào tầm nhìn; `aria-activedescendant` theo nó |
  | `Home` `End` | Dòng đầu / dòng cuối |
  | `Enter` | Có dòng bàn phím không bị khoá: chọn nó, đóng. Không có dòng bàn phím: đọc chữ như Enter khi đóng, rồi đóng. Dòng bị khoá: không làm gì |
  | `Esc` | Trình duyệt đóng danh sách; chữ giữ nguyên |
  | `Alt+↑` | Đóng, giữ chữ |
  | `Tab` | Đóng; focus đi tiếp và chữ được đọc như khi rời ô |
  | Gõ chữ | Bỏ dòng bàn phím (không còn `aria-activedescendant`), để Enter đọc chữ vừa gõ chứ không chọn dòng cũ (Claude chốt) |

- **Chuột:** bấm một dòng không bị khoá thì chọn và đóng; rê chuột chỉ tô xám (§4.3), không dời dòng bàn phím (điểm 3, khác Select).
- **Chọn:** giá trị là giờ của dòng; chữ được viết lại; lời báo mất; `onValueChange` khi khác giá trị cũ.
- **Gõ** (hook §3.5, đọc bằng `parseTime`): ô trống là `null`; đọc được, trong `[min, max]` và không bị `isTimeUnavailable` khoá thì thành giá trị (giờ lệch bước được, điểm 1); đọc không được: `labels.invalidTime`; đọc được mà ngoài `[min, max]` hay bị khoá: `labels.unavailableTime`. Mọi quy tắc khác (Enter, từ chối của component cha, xét lại khi `min`/`max`/`isTimeUnavailable` đổi, reset) như DatePicker.
- **Trình đọc màn hình:** ô gõ đọc "combo box, collapsed/expanded" và chữ; dòng được trỏ đọc qua `aria-activedescendant` bằng chữ của dòng ("8:30 AM", "selected" khi có ✓, "unavailable/dimmed" khi bị khoá).
- **`readOnly`:** ô gõ chỉ đọc, nút `aria-disabled`, phím và nút không mở danh sách. **`disabled`:** ô gõ và nút `disabled`, input ẩn `disabled`.
- **Form, Field:** §3.7.

**`DateTimePicker`** (Plan B)

```ts
interface DateTimePickerLabels extends CalendarLabels {
  /** Tên của nút. Mặc định "Choose date and time". */
  openPicker?: string;
  /** Tên của popup. Mặc định "Choose date and time". */
  dialog?: string;
  /** Tiêu đề và tên của cột giờ. Mặc định "Time". */
  time?: string;
  /** Mặc định "Invalid date". */
  invalidDate?: string;
  /** Mặc định "This date is not available". */
  unavailableDate?: string;
}

type DateTimePickerProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'size' | 'min' | 'max' | 'step'
> & {
  value?: string | null;
  defaultValue?: string;
  onValueChange?: (value: string | null) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  /** Thời điểm sớm nhất và muộn nhất, ISO 8601 có độ lệch. */
  min?: string;
  max?: string;
  /** Hỏi theo ngày lịch trong `timeZone`. */
  isDateUnavailable?: (date: string) => boolean;
  /** Múi IANA; không có thì múi của máy, đọc sau khi mount. */
  timeZone?: string;
  step?: number;
  hourCycle?: 'h12' | 'h23';
  precision?: 'minute' | 'second';
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  locale?: string;
  /** Hôm nay, `YYYY-MM-DD` trong `timeZone`. */
  today?: string;
  size?: 'sm' | 'md' | 'lg';
  startContent?: ReactNode;
  invalid?: boolean;
  labels?: DateTimePickerLabels;
};
```

- **Mặc định:** như TimePicker và DatePicker; `placeholder` `datePattern + ' ' + timePattern` (`dd/mm/yyyy hh:mm`).
- **Múi giờ:** `timeZone` hợp lệ thì dùng; sai thì `devWarn` và như không truyền; không truyền thì `useMachineTimeZone()`. Mọi chữ, lịch, "hôm nay", `isDateUnavailable` đều theo múi đó (bản quyết định §2). Ô gõ không hiện múi (điểm 4; ứng dụng muốn hiện thì dùng `startContent` hay mô tả của Field).
- **Cấu trúc (D1):**

  ```html
  <div class="flg-date-picker flg-date-time-picker" data-size data-invalid data-disabled>
    <div class="flg-input">
      <input type="text" placeholder="dd/mm/yyyy hh:mm" autocomplete="off" />
      <button type="button" class="flg-date-picker-button" aria-label="Choose date and time"
              aria-haspopup="dialog" aria-expanded aria-controls>…</button>
    </div>
    <input type="hidden" name value="2026-11-14T07:30:00.000Z" />
    <div popover="auto" role="dialog" aria-label="Choose date and time"
         class="flg-surface flg-date-picker-popup flg-date-time-picker-popup">  <!-- chỉ khi mở -->
      <div class="flg-calendar">…</div>
      <div class="flg-divider" data-orientation="vertical" aria-hidden="true"></div>
      <div class="flg-time-column">
        <div class="flg-time-column-title" id>Time</div>
        <div role="listbox" tabindex="0" aria-labelledby aria-activedescendant class="flg-time-list">…</div>
      </div>
    </div>
    <p class="flg-field-error">…</p>
    <div class="flg-visually-hidden" aria-live="polite" aria-atomic="true"></div>
  </div>
  ```

  Nút nằm trong thứ tự Tab, như DatePicker (popup là dialog).
- **Gõ** (hook §3.5): dạng gõ của ngày (`parseDate`) rồi dạng gõ của giờ (`parseTime`): chữ được cắt sau nhóm số thứ ba của ngày, phần còn lại là giờ; không có phần giờ thì `00:00` (bản quyết định §2). Ngày và giờ đọc được thì thành thời điểm bằng `instantOf(date, time, timeZone)` (giờ mùa hè như §3.4: gõ "08/03/2026 02:30" ở `America/New_York` thành 03:30 và chữ được viết lại thành 03:30). Không đọc được: `labels.invalidDate`; thời điểm ngoài `[min, max]` hay ngày bị `isDateUnavailable` khoá: `labels.unavailableDate`. Chữ của giá trị là `formatDate` + khoảng trắng + `formatTime` của `wallClockOf(value, timeZone)` (`14/11/2026 14:30`).
- **Mở:** nút (`useTriggerPress`) hay Alt+↓ trong ô gõ, như DatePicker; chữ gõ dở được đọc trước. Lịch mở ở tháng của giá trị, chưa có thì của hôm nay (điểm 12); focus vào ngày focus được của lưới (quy tắc roving của Calendar).
- **Trong popup** (điểm 4):
  - **Bấm (hay Enter, Space) một ngày:** giá trị đổi ngay: ngày đó cùng giờ đang có (chưa có giờ thì 00:00) trong `timeZone`. Nếu thời điểm đó ra ngoài `[min, max]` (ngày của `min` với giờ trước `min`), giờ được dời tới giờ gần nhất trong khoảng (Claude chốt). Popup vẫn mở, focus sang cột giờ.
  - **Cột giờ:** các giờ của `timeSlots({ step })` (gốc 00:00) cho ngày đang chọn (chưa có thì hôm nay), bỏ giờ có thời điểm ngoài `[min, max]` và giờ nằm trong khoảng nhảy của ngày đó (giờ treo tường không tồn tại); giờ xuất hiện hai lần chỉ có một dòng (lần đầu) (Claude chốt). ✓ ở giờ của giá trị; giá trị lệch bước thì dòng bàn phím ở giờ gần nhất, như TimePicker.
  - **Phím trong cột giờ** (focus ở chính danh sách, `aria-activedescendant`): ↑/↓, Home/End như TimePicker; Enter hay Space chọn dòng bàn phím; Esc đóng popup.
  - **Bấm (hay Enter) một giờ:** giá trị là ngày đang chọn (chưa có thì hôm nay trong `timeZone`) với giờ đó; popup đóng, focus về ô gõ.
  - **Tab:** lưới ngày → cột giờ (thứ tự DOM; hai nút tháng đứng trước lưới). Focus rời popup thì popup đóng, như DatePicker.
- **Trình đọc màn hình:** ô gõ đọc như một chuỗi (D1); cột giờ là listbox có tên `labels.time`.
- **HTML từ server:** §3.8. Trước khi biết múi, nút và Alt+↓ không mở popup (chỉ xảy ra trước khi hydrate).
- **`readOnly`, `disabled`, form, Field:** như DatePicker (§3.7).

**`DateRangePicker`** (Plan C)

```ts
interface DateRangePickerLabels extends CalendarLabels {
  /** Tên của nút lịch. Mặc định "Choose dates". */
  openCalendar?: string;
  /** Tên của popup. Mặc định "Choose dates". */
  dialog?: string;
  /** Nhãn ẩn của ô ngày đầu. Mặc định "Start date". */
  start?: string;
  /** Nhãn ẩn của ô ngày cuối. Mặc định "End date". */
  end?: string;
  /** Tên của danh sách khoảng có sẵn. Mặc định "Presets". */
  presets?: string;
  /** Mặc định "Invalid date". */
  invalidDate?: string;
  /** Mặc định "This date is not available". */
  unavailableDate?: string;
  /** Lời báo của khoảng dở. Mặc định "Enter both dates". */
  incompleteRange?: string;
}

interface DateRangePreset {
  label: string;
  value: CalendarRange | ((today: string, options: { weekStartsOn: number }) => CalendarRange);
}

type DateRangePickerProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'size' | 'min' | 'max' | 'name'
> & {
  value?: CalendarRange | null;
  defaultValue?: CalendarRange;
  onValueChange?: (value: CalendarRange | null) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  min?: string;
  max?: string;
  isDateUnavailable?: (date: string) => boolean;
  /** Cho khoảng chứa ngày không chọn được (ngày lễ giữa kỳ nghỉ). Mặc định false. */
  allowsUnavailableInRange?: boolean;
  /** Độ dài nhỏ nhất và lớn nhất, đếm cả hai đầu. */
  minDays?: number;
  maxDays?: number;
  presets?: readonly DateRangePreset[];
  weekStartsOn?: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  locale?: string;
  today?: string;
  startName?: string;
  endName?: string;
  size?: 'sm' | 'md' | 'lg';
  invalid?: boolean;
  labels?: DateRangePickerLabels;
};
```

- **Mặc định:** không có khoảng có sẵn (cột chỉ hiện khi `presets` có phần tử), `allowsUnavailableInRange={false}`, `placeholder={datePattern(locale)}` cho cả hai ô. Không có `startContent` (R1 không vẽ; widget của grid là nội bộ).
- **Cấu trúc (R1):**

  ```html
  <div class="flg-date-picker flg-date-range-picker" data-size data-invalid data-disabled>
    <div class="flg-input">
      <input type="text" class="flg-date-range-input" data-end="start" aria-labelledby="… s" data-next />
      <span class="flg-input-adornment flg-date-range-arrow" aria-hidden="true">→</span>
      <input type="text" class="flg-date-range-input" data-end="end" aria-labelledby="… e" />
      <button type="button" class="flg-date-picker-button" aria-label="Choose dates"
              aria-haspopup="dialog" aria-expanded aria-controls>…</button>
    </div>
    <span id="s" class="flg-visually-hidden">Start date</span>
    <span id="e" class="flg-visually-hidden">End date</span>
    <input type="hidden" name="(startName)" value="2026-11-01" />
    <input type="hidden" name="(endName)" value="2026-11-30" />
    <div popover="auto" role="dialog" aria-label="Choose dates"
         class="flg-surface flg-date-picker-popup flg-date-range-popup" data-layout="wide|medium|phone">
      <div role="listbox" tabindex="0" aria-label="Presets" aria-activedescendant
           class="flg-date-range-presets">                       <!-- rộng; vừa và điện thoại: -->
        <div role="option" aria-selected aria-disabled class="flg-menu-item flg-date-range-preset">…</div>
      </div>                     <!-- <div role="group" aria-label="Presets" class="flg-date-range-chips">
                                        <button type="button" aria-pressed class="flg-date-range-chip"> -->
      <div class="flg-divider" data-orientation="vertical" aria-hidden="true"></div>
      <div class="flg-calendar" data-months="2">…</div>
    </div>
    <p class="flg-field-error">…</p>
    <div class="flg-visually-hidden" aria-live="polite" aria-atomic="true"></div>
  </div>
  ```

  - **Tên của hai ô:** tên của cả control (nhãn của Field, hay `aria-labelledby` ứng dụng truyền) cộng nhãn ẩn của đầu đó, ghép bằng `aria-labelledby` ("Nghỉ phép Start date"); `aria-label` của ứng dụng được viết vào một span ẩn thứ ba để ghép như thế. Không có tên nào khác thì mỗi ô chỉ có nhãn ẩn của nó (R1: trình đọc màn hình đọc "Ngày bắt đầu", "Ngày kết thúc").
  - Tab: ô đầu → ô cuối → nút lịch (R1).
- **Gõ** (hai hook §3.5, mỗi ô một cái, đọc bằng `parseDate`), sau khi một ô được đọc khi rời nó hay Enter:
  - Ô đọc không được, hay ngày ngoài `[min, max]` hoặc bị `isDateUnavailable` khoá: lời báo của ô đó (`invalidDate`, `unavailableDate`), như DatePicker.
  - Cả hai ô có ngày: ngày cuối trước ngày đầu thì hai ô đổi chỗ (chữ và ngày) khi rời ô (bản quyết định §3). Khoảng chứa ngày bị khoá (trừ khi `allowsUnavailableInRange`) hay vi phạm `minDays`/`maxDays`: lời báo `unavailableDate` trên ô vừa rời, như lịch khoá các ngày đó sau khi chọn ngày đầu. Còn lại: giá trị thành `[đầu, cuối]`, `onValueChange` khi khác.
  - Cả hai ô trống: giá trị `null`, `onValueChange(null)` khi trước đó có giá trị (Claude chốt, như DatePicker xoá chữ).
  - Một ô trống, ô kia có ngày (khoảng dở): giá trị không đổi. Khi focus rời cả control (hai ô, nút, popup), ô trống nhận lời báo `incompleteRange` (`aria-invalid`, `setCustomValidity`, chặn gửi form) (Claude chốt).
  - Enter trong một ô: đọc ô đó; khoảng đủ và hợp lệ thì chốt và ghi hai input ẩn ngay (§3.5); không thì không gửi form.
  - Mỗi lúc chỉ hiện một lời báo dưới khung: của ô đầu nếu nó có, không thì của ô cuối; mỗi ô có `aria-invalid` và `setCustomValidity` của riêng nó.
- **Mở:** nút lịch (`useTriggerPress`), hay Alt+↓ trong một trong hai ô; chữ gõ dở của cả hai ô được đọc trước, không bị xét. Lịch hai tháng từ 640px (một tháng dưới đó; §4.3 cho ba bố cục), tháng trái là tháng của ngày đầu, chưa có thì của hôm nay (điểm 8).
- **Bấm lịch đặt đầu nào** (điểm 7), qua `pending` của `CalendarView`:
  - Mở từ ô ngày đầu hay từ nút: như Calendar: lần bấm thứ nhất đặt ngày đầu đang chờ, lần thứ hai kết thúc (bấm trước ngày đầu thì hai đầu đổi chỗ).
  - Mở từ ô ngày cuối khi đã có ngày đầu: bắt đầu với `pending = { date: ngày đầu, restart: true }`; lần bấm thứ nhất đặt ngày cuối (ngày ≥ ngày đầu); bấm trước ngày đầu thì đó là ngày đầu đang chờ của một khoảng mới.
  - Focus khi mở: ngày của đầu sắp đặt (mở từ ô cuối: ngày cuối, chưa có thì ngày đầu; còn lại: ngày đầu), không có thì hôm nay.
- **Vạch nhấn** (`data-next`) dưới ô mà lần bấm lịch tới sẽ đặt: khi popup mở, ô cuối nếu có ngày đầu đang chờ, không thì ô đầu; khi popup đóng, chỉ trên ô đang có focus: ô đầu đặt đầu, ô cuối đặt cuối nếu đã có ngày đầu (không thì ô đầu); không ô nào có focus thì không có vạch (R1 (a)–(f); Claude chốt cho lúc đóng).
- **Khoá theo ngày đầu đang chờ** (`isLocked`): khi có ngày đầu đang chờ `S`, ngày `d` bị khoá nếu khoảng giữa `S` và `d` ngắn hơn `minDays` hay dài hơn `maxDays` (cả hai phía của `S`, điểm 6; với `restart: true` thì chỉ phía sau `S`, vì bấm phía trước là khoảng mới), hay chứa một ngày bị `isDateUnavailable` khoá mà không có `allowsUnavailableInRange`. Ngày bị khoá vẽ và đọc như ngày không chọn được (R1 (d): `maxDays={14}` sau khi bấm 17/11).
- **Chọn xong** (lần bấm thứ hai, hay Enter/Space trên ngày đó): giá trị đổi, popup đóng, focus về ô đã mở popup (mở từ nút: ô ngày đầu). Esc khi có ngày đầu đang chờ do người dùng bấm trong lần mở này: bỏ nó, popup vẫn mở (quy tắc của Calendar); còn lại: trình duyệt đóng popup.
- **Khoảng có sẵn:**
  - Tính khi popup mở, với "hôm nay" (`today`, không có thì hôm nay của máy) và `weekStartsOn`; mục có `value` sai dạng hay hàm throw bị bỏ (`devWarn`).
  - Đánh dấu chọn khi trùng đúng giá trị (cả hai đầu; điểm 5).
  - Bị khoá (`aria-disabled`, không làm gì khi bấm) khi một đầu ngoài `[min, max]` hay bị khoá, khi chứa ngày bị khoá mà không có `allowsUnavailableInRange`, hay khi vi phạm `minDays`/`maxDays` (điểm 5).
  - Bấm (hay Enter/Space) một mục không bị khoá: giá trị là khoảng đó, popup đóng, focus về ô đã mở popup.
  - **Cột (rộng):** listbox một điểm Tab, `aria-activedescendant`; ↑/↓, Home/End dời dòng bàn phím (qua cả mục bị khoá, như ngày bị khoá của Calendar), Enter/Space áp dụng. Thứ tự Tab trong popup: cột khoảng có sẵn → nút tháng trước → lưới → nút tháng sau.
  - **Hàng chip (vừa, điện thoại):** mỗi chip là một nút `aria-pressed` (một điểm Tab mỗi chip, Claude chốt: hàng chip ngắn, dùng nút thật cho đơn giản); khi mở, hàng cuộn để chip đang chọn vào tầm nhìn.
- **`readOnly`, `disabled`:** như DatePicker, áp cho cả hai ô. **Form, Field:** §3.7.

**`dateRangePresets`** (Plan C, `date-range-picker/presets.ts`)

```ts
interface DateRangePresetLabels {
  today?: string;        // "Today"
  yesterday?: string;    // "Yesterday"
  last7Days?: string;    // "Last 7 days"
  last30Days?: string;   // "Last 30 days"
  thisWeek?: string;     // "This week"
  thisMonth?: string;    // "This month"
  lastMonth?: string;    // "Last month"
  thisQuarter?: string;  // "This quarter"
  thisYear?: string;     // "This year"
}
function dateRangePresets(labels?: DateRangePresetLabels): DateRangePreset[];
```

Chín mục, theo thứ tự trên, mỗi mục là một hàm của `(today, { weekStartsOn })`, mỗi mục là cả kỳ (điểm 5). Với hôm nay Thứ Bảy 2026-11-14 và `weekStartsOn: 1`:

| Mục | Khoảng | Ví dụ |
|---|---|---|
| Today | hôm nay → hôm nay | 14/11 – 14/11 |
| Yesterday | hôm qua → hôm qua | 13/11 – 13/11 |
| Last 7 days | hôm nay − 6 → hôm nay | 08/11 – 14/11 |
| Last 30 days | hôm nay − 29 → hôm nay | 16/10 – 14/11 |
| This week | đầu tuần → cuối tuần chứa hôm nay (`startOfWeek`, `endOfWeek`) | 09/11 – 15/11 |
| This month | ngày 1 → ngày cuối của tháng này | 01/11 – 30/11 |
| Last month | trọn tháng trước | 01/10 – 31/10 |
| This quarter | trọn quý chứa hôm nay | 01/10 – 31/12 |
| This year | 01/01 → 31/12 năm nay | 01/01 – 31/12 |

Hàm thuần, server-safe; kết quả chứa hàm nên chỉ truyền được cho DateRangePicker từ một client component (§3.1). Docs có ví dụ chữ tiếng Việt.

**`MonthPicker`** (Plan C)

```ts
interface MonthPickerLabels {
  /** Tên của nút. Mặc định "Choose month". */
  openPicker?: string;
  /** Tên của popup. Mặc định "Choose month". */
  dialog?: string;
  /** Mặc định "Previous year". */
  previousYear?: string;
  /** Mặc định "Next year". */
  nextYear?: string;
  /** Mặc định "Invalid month". */
  invalidMonth?: string;
  /** Mặc định "This month is not available". */
  unavailableMonth?: string;
}

type MonthPickerProps = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'value' | 'defaultValue' | 'size' | 'min' | 'max'
> & {
  value?: string | null;
  defaultValue?: string;
  onValueChange?: (value: string | null) => void;
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  min?: string;
  max?: string;
  isMonthUnavailable?: (month: string) => boolean;
  locale?: string;
  /** Hôm nay, `YYYY-MM-DD`; tháng của nó là tháng hiện tại. */
  today?: string;
  size?: 'sm' | 'md' | 'lg';
  startContent?: ReactNode;
  invalid?: boolean;
  labels?: MonthPickerLabels;
};
```

- **Mặc định:** `placeholder={monthPattern(locale)}`, còn lại như DatePicker.
- **Cấu trúc (M1):** khung và input ẩn như DatePicker (lớp `flg-month-picker` thêm vào gốc); popup `div[popover][role="dialog"].flg-surface.flg-date-picker-popup` chứa:

  ```html
  <div class="flg-calendar flg-month-calendar">
    <div class="flg-calendar-header">
      <div class="flg-calendar-title" id aria-live="polite">2026</div>
      <button … aria-label="Previous year" aria-disabled>‹</button>
      <button … aria-label="Next year" aria-disabled>›</button>
    </div>
    <table role="grid" aria-labelledby class="flg-calendar-grid flg-month-grid">
      <tbody><tr>
        <td role="gridcell" class="flg-calendar-cell" aria-selected data-chosen>
          <button type="button" class="flg-calendar-day" data-month="2026-09" tabindex="0"
                  aria-label="tháng 9 năm 2026" aria-current="date" aria-disabled>Tháng 9</button>
        </td>…
      </tr></tbody>
    </table>
  </div>
  ```

- **Gõ** (hook §3.5, `parseMonth`): đọc không được: `labels.invalidMonth`; ngoài `[min, max]` hay bị `isMonthUnavailable` khoá: `labels.unavailableMonth`.
- **Mở:** nút hay Alt+↓, như DatePicker. Năm hiện ra là năm của giá trị, chưa có thì năm nay (điểm 12); focus vào tháng của giá trị, không thì tháng hiện tại, không thì tháng 1, kẹp vào `[min, max]`.
- **Phím trong lưới** (roving tabindex; điểm 11):

  | Phím | Việc |
  |---|---|
  | `←` `→` | Tháng trước / sau (qua ranh giới năm thì đổi năm) |
  | `↑` `↓` | Lùi / tới 3 tháng (một hàng) |
  | `Home` `End` | Đầu / cuối hàng |
  | `PageUp` `PageDown` | Cùng tháng, năm trước / năm sau |
  | `Enter` `Space` | Chọn tháng (không bị khoá): giá trị đổi, popup đóng, focus về ô gõ |
  | `Esc` | Trình duyệt đóng popup |

  Focus kẹp vào `[min, max]` như Calendar.
- **Nút năm:** dời một năm; `aria-disabled` khi cả năm trước trước `min` / cả năm sau sau `max` (M1: nút năm sau mờ ở 2026 vì cả 2027 quá giới hạn; điểm 11).
- **Trạng thái ô:** tháng hiện tại `aria-current="date"`, `data-today`; tháng của giá trị `aria-selected`, `data-chosen`; tháng ngoài `[min, max]` hay bị khoá `aria-disabled`. Tên đọc là `formatMonthYear` ("tháng 9 năm 2026"), chữ của ô là `monthShortName` (§3.3).
- **`readOnly`, `disabled`, form, Field:** như DatePicker.

**`DataGrid`** (Plan D, bổ sung)

```ts
type DataGridDataType = 'string' | 'number' | 'date' | 'datetime' | 'time' | 'boolean';

// DataGridProps
filterRow?: boolean | { datePresets?: false | readonly DateRangePreset[] };

// DataGridLabels, thêm
filterRangeName: (caption: string, from: string | null, to: string | null) => string;
controls: {
  // …các khoá có sẵn
  chooseTime: string;      // "Choose time"
  invalidTime: string;     // "Invalid time"
  unavailableTime: string; // "This time is not available"
  chooseDateTime: string;  // "Choose date and time"
  time: string;            // "Time"
  chooseDates: string;     // "Choose dates"
  presets: string;         // "Presets"
};
```

**Cột `time`** (bản quyết định §5; điểm 10):

| Phần | Cách làm |
|---|---|
| Đọc (`read` của `values.ts`) | Chuỗi `isIsoTime` (`'HH:mm'`, `'HH:mm:ss'`) thành số giây từ nửa đêm; giá trị khác là trống, kèm `REFUSED.time` (§5). Không nhận `Date` hay số: giờ không có ngày |
| So và sắp | Theo số giây (`toComparable`), cùng thứ tự với so chuỗi `HH:mm:ss` như bản quyết định, nhưng `'08:30'` và `'08:30:00'` bằng nhau (Claude chốt). Trống ở cuối như mọi kiểu |
| Khoá lọc, khoá nhóm, `keyText` | `canonicalTime` (`'08:30'`, `'08:30:15'`): so chuỗi trên dạng này đúng thứ tự, và JSON của trạng thái lọc giữ chuỗi giờ |
| Hiện (`formatValue`) | Theo `locale` của grid và chu kỳ giờ của nó (`2:30 PM` / `14:30`); giây hiện khi giá trị được viết có giây (Claude chốt). `format` của cột là `Intl.DateTimeFormatOptions`, luôn được viết trên UTC (giờ không có múi; `timeZone` trong `format` bị bỏ qua) |
| Căn | `end` mặc định, chữ số đều, như cột số (điểm 10) |
| Toán tử | `ORDERED` (`=`, `<>`, `<`, `>`, `<=`, `>=`, `between`), như ngày |
| Hàng lọc | TimePicker `sm` với nút toán tử (`startContent`), chữ viết từ phải (§4.3); giờ chọn hay gõ được áp dụng như ô lọc ngày (chọn trong danh sách: ngay; gõ: khi Enter và khi rời ô; lời báo khi gõ sai như ô lọc ngày) |
| `between` | Ô "Trong khoảng" có sẵn (`BetweenFilter`: ô chỉ đọc "08:00 – 17:00", "≥ 08:00") mở popover có sẵn của grid với hai `Field` "From", "To", mỗi cái một TimePicker `sm` thay cho DatePicker, cùng Huỷ / OK như giai đoạn 6. Từ sau Đến là khoảng qua nửa đêm, áp dụng như đã gõ: `['22:00', '06:00']` giữ các giờ từ 22:00 hay tới 06:00 (chủ dự án chốt khi review PR #59, 2026-12-05; trước đó: hai đầu ngược đổi chỗ khi OK) |
| Lọc ở header | Danh sách giá trị khác nhau như mọi kiểu: khoá `canonicalTime`, chữ đã định dạng, sắp theo giờ |
| Tìm kiếm | Trên chữ đã định dạng, như mọi cột |
| Nhóm | Khoá `canonicalTime`, chữ đã định dạng, thứ tự theo giờ |
| Tổng | `count` như mọi kiểu; `min`, `max` theo giờ, chữ theo cách cột viết (Claude chốt, như cột ngày); `sum`, `avg` như với cột ngày |
| Kiểm tra dữ liệu | `range` nhận `min`/`max` là chuỗi giờ, so theo giây; lời báo viết hai đầu như ô viết (Claude chốt) |
| CSV | `'formatted'`: chữ của ô; `'raw'`: chuỗi gốc của giá trị (bản quyết định) |
| Trình sửa | TimePicker (`editorKind` `'time'`), chữ viết từ phải; `precision="second"` khi giá trị cũ có giây, và giá trị ghi lại giữ dạng có giây; ô trống thành `'HH:mm'` (Claude chốt). `sameValue` so theo giây |

**Cột `datetime` sửa được mặc định** (bản quyết định §5):

- `canEdit` bỏ quy tắc "cột `datetime` cần `editor` của ứng dụng"; `editorKind` trả `'datetime'`; `CellEditor` vẽ DateTimePicker (`size` `sm` hay `md` như mọi trình sửa, nhãn từ `controlLabelsOf(...).dateTime`, `locale` của grid, `hourCycle` theo locale, `step` 30).
- **Múi của trình sửa** là múi mà cột đang hiện: `format.timeZone` của cột nếu có, không thì `timeZone` của grid (`dayZone` của `columns.ts`), cùng múi với chữ trong ô và với lọc theo ngày của cột (Claude chốt; bản quyết định ghi `timeZone` của grid, vốn là cùng một múi khi cột không tự đặt múi).
- **Giá trị ghi lại cùng loại với giá trị cũ** (`fromEditorValue`): cũ là `Date` → `new Date(ms)`; cũ là số → số mili giây; cũ là chuỗi → chuỗi ISO `toISOString` (cả khi chuỗi cũ viết `+07:00`); ô trống → chuỗi ISO (bản quyết định). `toEditorValue` đưa DateTimePicker chuỗi ISO của thời điểm cũ. Giá trị có giây khác 0 giữ nguyên nếu người dùng không đổi chữ.
- Trình sửa của ứng dụng (`editor`) vẫn thắng như mọi cột. Ứng dụng muốn cột `datetime` chỉ đọc như trước thì đặt `allowEditing: false` (changeset và `DataGrid.mdx` ghi rõ, §8).

**Lọc `between` của ngày và ngày giờ (G1)** (bản quyết định §5, điểm 9):

- **Chỉ ở hàng lọc** (Claude chốt): lọc ở header là danh sách giá trị và không có `between`, nên "popup lọc ở header" của bản quyết định không có chỗ để đổi. Cột `number` giữ ô và popover "From/To" của giai đoạn 6; cột `time` dùng popover đó với TimePicker (ở trên).
- **Ô** (`parts/DateRangeFilter.tsx`, thay `BetweenFilter` cho `date` và `datetime`): khung DatePicker `sm` gồm nút toán tử, ô chỉ đọc `role="combobox"` (`aria-haspopup="dialog"`, `aria-expanded`, `aria-controls`), nút lịch (§4.3).
  - **Chữ ngắn** (`shortRangeText` của `engine/filter.ts`): mỗi đầu là ngày và tháng hai chữ số theo locale (`{ day: '2-digit', month: '2-digit' }`, Gregory, chữ số Latin: "01/11"); khi một đầu có ngày không ở năm của hôm nay thì cả hai đầu thêm năm hai chữ số (`year: '2-digit'`: "01/12/25 – 14/01/26"); trước khi mount luôn có năm (§3.8). Hai đầu nối bằng `labels.range` ("01/11 – 14/11"); một đầu trống: "01/11 –" hay "– 14/11" (điểm 9). Hẹp thì cắt "…" bằng CSS.
  - **Tên** của ô chỉ đọc: `labels.filterRangeName(caption, from, to)` với mỗi đầu viết đủ (`{ day: 'numeric', month: 'long', year: 'numeric' }`: "1 tháng 11, 2026"), mặc định `Filter ${caption}, ${from} to ${to}`, `Filter ${caption}, from ${from}`, `Filter ${caption}, until ${to}`; chưa lọc thì `labels.filterCell(caption)` (G1: trình đọc màn hình đọc "Lọc Ngày, 1 tháng 11 2026 đến 14 tháng 11 2026").
  - **Một điểm Tab:** trong chế độ widget của ô lọc (spec giai đoạn 6 §3.6), nút toán tử và trường khoảng là hai điểm dừng; nút lịch `tabindex="-1"`, `aria-hidden="true"`, huỷ `mousedown` (chỉ cho chuột, vì ô chỉ đọc đã mở được popup), nên cả trường khoảng là một điểm Tab (điểm 9). Bấm ô hay nút lịch, hoặc Enter hay Alt+↓ trên ô, mở popup; bấm lần nữa khi đang mở thì đóng (`useTriggerPress`).
- **Popup** (một `div[popover="auto"][role="dialog"]` của chính ô, tên `labels.filterCell(caption)`, chỉ render khi mở): bố cục và hình của DateRangePicker (§4.3, `range-parts.tsx`), cộng ô Từ/Đến (nhãn `labels.from`, `labels.to`; placeholder `datePattern`) ở đầu cột lịch. Không có OK/Huỷ (G1 vẽ thế); mọi thay đổi áp dụng ngay vào `filter.columns` (Claude chốt):
  - Mở ra: focus ở ô "Từ" (G1: "hai ô gõ Từ / Đến nằm ở đầu popup"; Claude chốt). Lịch ở tháng của đầu "Từ", chưa có thì của hôm nay.
  - Gõ trong ô Từ/Đến: đọc như DateRangePicker; Enter áp dụng rồi đóng, rời ô áp dụng và popup vẫn mở; ngày đọc không được hay hai đầu ngược như DateRangePicker (lời báo trong ô, đổi chỗ). **Một đầu trống được** (như `between` của giai đoạn 6): không có lời báo khoảng dở; cả hai trống thì bỏ điều kiện.
  - Lịch: như DateRangePicker (lần bấm thứ nhất đặt ngày đầu đang chờ, lần thứ hai áp dụng rồi đóng); lần bấm thứ nhất cũng viết ngày vào ô "Từ" nhưng chưa áp dụng.
  - Khoảng có sẵn: áp dụng rồi đóng; đánh dấu khi trùng đúng điều kiện đang có.
  - Esc, bấm ra ngoài: đóng, giữ những gì đã áp dụng; focus về ô chỉ đọc. Tab ra khỏi popup: đóng.
  - Giá trị lọc vẫn là `[from, to]` ngày ISO, đầu trống là `null` (spec giai đoạn 6 §6.3); cột `datetime` lọc theo ngày trong múi cột đó hiện, như trước.
- **`filterRow.datePresets`** (Claude chốt, thay cho `filtering.datePresets`): `filterRow={true}` hay object không có `datePresets` dùng `dateRangePresets()` (chữ tiếng Anh); `datePresets: false` tắt cột khoảng có sẵn; một mảng thay bộ mặc định (ví dụ `dateRangePresets({ today: 'Hôm nay', … })`). "Hôm nay" của khoảng có sẵn: hôm nay của máy cho cột `date`, `todayIn(múi của cột)` cho cột `datetime` (Claude chốt). Các khoảng có sẵn không có giới hạn `min`/`max` nên không bị khoá.
- **Thanh bộ lọc** (`filterPanel`) và chữ của điều kiện viết khoảng đầy đủ như trước (`rangeText`).

**Nhãn** (`labels.ts`): `filterRangeName` (khoá cấp một) và bảy khoá của `controls`; `controlLabelsOf` thêm `time` (cho TimePicker: `openList` và `list` = `chooseTime`, `invalidTime`, `unavailableTime`), `dateTime` (cho DateTimePicker: `openPicker` và `dialog` = `chooseDateTime`, `time`, `invalidDate`, `unavailableDate`, hai nút tháng) và `dateRange` (cho widget G1: `openCalendar` và `dialog` = `chooseDates`, `presets`, lời báo ngày, hai nút tháng; tên của ô Từ/Đến là `labels.from`, `labels.to` có sẵn). `DataGrid.controls-words.test.tsx` kiểm chữ mặc định của các khoá mới bằng chữ mặc định của chính các control đó, như các khoá cũ.

---

## 7. Kiểm thử

Các lớp 1–6 của spec 0+1 §7 và phần bổ sung của spec giai đoạn 2–6 §7 giữ nguyên, thêm phần sau.

| # | Lớp | Bổ sung ở giai đoạn 7 |
|---|---|---|
| 1 | Unit (jsdom, React 19 và 18.3) | **`time.ts`, kiểm cạn:** `parseTime` với mọi dạng của bản quyết định (`14:30`, `1430`, `14h30`, `14h`, `2:30 pm`, `2:30p`, `2p`, `9` = 09:00) và thêm `930`, `14.30`, `14 h 30` (`fr-CA`), `12 am` = 00:00, `12pm` = 12:00, `2:30 CH` (`vi-VN` với `h12`), `午後2:30` (`ja-JP`), `PM 2:30` (`ko-KR`), dấu cách hẹp U+202F trước buổi, `14:30:15` và `143015` ở hai độ chính xác; từ chối `25:00`, `24:00`, `14:60`, `13 pm`, `0 am`, `14:5`, `12345`, `abc`. `formatTime`, `timePattern`, `hourCycleOf` ở `vi-VN`, `en-US`, `en-GB`, `de-DE`, `ja-JP`, `ko-KR`, `fr-CA`, `sv-SE`, cả hai chu kỳ và hai độ chính xác; khứ hồi `parseTime(formatTime(t)) = t` cho mọi phút trong ngày ở từng locale. `timeSlots` (bước 30, 45, 1; gốc `min`; `max` tính cả đầu), `nearestSlot` (bằng nhau lấy giờ sớm hơn, trước giờ đầu, sau giờ cuối), `canonicalTime`. **`zone.ts`:** khoảng nhảy và giờ lặp ở `America/New_York` (2026-03-08 02:30, 2026-11-01 01:30) và `Europe/Berlin` (2026-03-29 02:30, 2026-10-25 02:30), `Asia/Ho_Chi_Minh` (không đổi giờ), nửa đêm không tồn tại ở `America/Santiago` (2026-09-06), đổi 30 phút ở `Australia/Lord_Howe` (2026-10-04 02:15 → 02:45; 2026-04-05 01:45 → lần đầu), `UTC`; khứ hồi `instantOf(wallClockOf(i))` mỗi giờ của 2026 ở ba múi đó (trừ giờ lặp, ra lần đầu); `parseInstant` (`Z`, `+07:00`, `-05:00`, phần lẻ 1–9 chữ số, không độ lệch bị từ chối, ngày sai); `isTimeZone`. **`date.ts`:** `formatMonth`, `monthPattern`, `parseMonth` ở `vi-VN`, `en-US`, `sv-SE`, `de-DE`, `ja-JP`; các hàm kỳ, `daysBetween`. **`dateRangePresets`:** chín mục với `weekStartsOn` 0 và 1, với hôm nay 2026-11-14, 2026-01-01, 2026-03-31, 2024-02-29, 2026-12-31 (qua tháng, quý, năm, năm nhuận). **Hook:** mọi test hiện có của DatePicker chạy không sửa; test riêng của `useTypedEntry`. **Component:** controlled/uncontrolled, mọi `devWarn` của §5, form (FormData, reset, `disabled`), Field (nhãn, mô tả, lời báo), `renderToString` của mỗi component (DateTimePicker có và không có `timeZone`). **Calendar:** hai tháng (phím qua ranh giới, cửa sổ dời, kẹp `min`/`max`, ngày bên cạnh không có dải), `pending` và `isLocked`. **Grid engine:** cột `time` qua `read`, so, lọc (mọi toán tử), sắp, nhóm, tổng, `range`, CSV hai chế độ, `editorKind`, `fromEditorValue` của `datetime` với ba loại giá trị cũ; `shortRangeText` (cùng năm, khác năm, một đầu trống) |
| 2 | Trình duyệt thật (Chromium, Firefox, WebKit) | TimePicker: mọi phím của bảng §6.3, rê chuột không dời dòng bàn phím, cuộn tới dòng khi mở, Enter rồi form gửi đúng giờ. DateTimePicker: bấm ngày giữ giờ và focus sang cột giờ, Tab lưới → cột giờ, bấm giờ đóng; gõ "08/03/2026 02:30" với `timeZone="America/New_York"` ra 03:30; không có `timeZone` thì chữ hiện sau khi mount (trình duyệt chạy với `timezoneId` cố định). DateRangePicker: hai ô, đổi chỗ khi rời ô, khoảng dở chặn form, ba bố cục theo bề rộng (390, 700, 1280px), mở từ ô cuối, `maxDays` khoá hai phía, khoảng có sẵn bằng phím. MonthPicker: mọi phím của bảng §6.3, nút năm. Calendar hai tháng: phím qua ranh giới. Grid: ô lọc khoảng (một điểm Tab trong chế độ widget, Enter và Alt+↓ mở, gõ Từ/Đến, khoảng có sẵn), ô lọc giờ, trình sửa giờ và ngày giờ ở chế độ `row` và `cell` (Esc đóng popup trước rồi mới huỷ sửa) |
| 3 | Accessibility (axe) | Chạy sau play function, ở trạng thái mở. Đặc biệt: `aria-allowed-attr` (`aria-activedescendant` trên combobox và trên listbox có focus), `aria-required-children` (listbox, grid của MonthPicker), `aria-input-field-name` (hai ô của DateRangePicker), `aria-dialog-name`, `nested-interactive`, `aria-hidden-focus` (nút lịch `tabindex="-1"` trong ô lọc G1) |
| 4 | Tương phản | Cặp mới ở §4.4 (`date-preset-chip`), cả chế độ mặc định lẫn `prefers-contrast: more`; nhãn mới của các dòng được mở rộng |
| 5 | Visual regression | Mỗi phương án đã chọn một hay nhiều story vẽ lại đúng các trạng thái của mockup, ở 4 chế độ × light/dark (danh sách bên dưới). Ảnh chuẩn của DatePicker và Calendar một tháng không đổi |
| 6 | Screen reader (thủ công) | NVDA (Chrome, Firefox) và VoiceOver (macOS, iOS): TimePicker đọc "combo box" và dòng được trỏ; DateTimePicker đọc ô gõ như một chuỗi, cột giờ là listbox tên "Time"; DateRangePicker đọc "Start date", "End date" cùng nhãn của Field; MonthPicker đọc "tháng 9 năm 2026"; ô lọc G1 đọc tên đủ của khoảng. Mục chưa làm ghi rõ **"chưa kiểm tra"** |

**Story giao diện** (dựng lại nội dung mẫu của mockup, `vi-VN` và `today="2026-11-14"` như mockup, trừ chỗ ghi; hover qua `data-visual-hover`, focus bàn phím và popup mở qua play function):

- **Plan A** (4 × 8 = 32 ảnh): `TimeFields` (T1 (a) trống, đã điền, (e) lỗi "25:70"), `TimeListOpen` (T1 (c): `min="06:00"`, `max="22:00"`, ✓ 08:30, rê chuột ở 10:00, dòng bàn phím 09:00), `TimeListOpenEnUS` (T1 (d)), `TimeListUnavailable` (ngoài mockup: dòng bị `isTimeUnavailable` khoá, giá trị lệch bước 08:31 không có ✓, dòng bàn phím ở 08:30). Story hành vi `no-visual`: phím, các dạng gõ, form và reset, Field, `readOnly`.
- **Plan B** (4 × 8 = 32): `DateTimeFields` (D1 (a), (c) lỗi 31/11), `DateTimeOpen` (D1 (b): đã chọn 17/11, hôm nay 14/11, ✓ 14:30, focus bàn phím ở 15:00 trong cột giờ; `timeZone="Asia/Ho_Chi_Minh"`), `DateTimeOpenEnUS` (ngoài mockup: cột giờ nở cho "12:30 PM"), `DateTimeOpenPhone` (ngoài mockup: `viewport-390x844`). `no-visual`: giờ mùa hè, không có `timeZone`, Tab trong popup.
- **Plan C** (10 × 8 = 80): `CalendarTwoMonths` (ngoài mockup: khoảng 20/11–05/12 qua ranh giới tháng), `RangeFields` (R1 (a), (b) "Nghỉ phép"), `RangeOpenPresets` (R1 (c), 1280 × 720, "Tháng này" đang chọn), `RangeMaxDays` (R1 (d): đã bấm 17/11, rê chuột ở 21/11, `maxDays={14}`), `RangeEndFocus` (R1 (f)), `RangeMedium` (ngoài mockup: 700px, hàng chip trên hai tháng), `RangePhone` (R1 (e): 360px nếu harness cho, không thì `viewport-390x844`), `MonthFields` (M1 (a)), `MonthOpen` (M1 (b): focus 09/2026, đã chọn 10/2026, tháng hiện tại 11/2026, `max="2026-11"`), `MonthPrevYear` (M1 (c)).
- **Plan D** (4 × 8 = 32): `GridDateTimeFilters` (G1 A: bảng chấm công, Ngày "trong khoảng" 01/11–14/11 với popup mở, Giờ vào "> 08:00"), `GridRangeCellStates` (G1 (d): chưa lọc, đang lọc, focus bàn phím, hai đầu khác năm), `GridDateTimeEdit` (G1 B: dòng đang sửa, DateTimePicker mở, focus ở 08:30), `GridTimeBetween` (ngoài mockup: popover From/To với hai TimePicker). Các story này cũng vào phép kiểm tương đương của CSS tách (spec CSS lõi) như mọi story DataGrid.
- Ảnh chuẩn mới: khoảng 176 ảnh qua bốn plan.
- **Đồng hồ cố định** (Plan D; Claude chốt): grid không có prop `today`, mà chữ ngắn G1 và khoảng có sẵn của grid đọc năm và ngày hôm nay, nên story của grid dùng một helper `.storybook/clock.ts` đặt `Date.now()` và `new Date()` không đối số về 2026-11-14 trong `beforeEach` của story rồi gỡ khi xong (cùng cách `.storybook/platform.ts` của giai đoạn 6). Component ngoài grid nhận `today` qua prop.

**Kiểm tra bổ sung:**

- **Test kiểu:** `TimePicker` `value` là `string | null`; `DateRangePicker` `value` là `CalendarRange | null`, `presets` nhận cả khoảng và hàm; `Calendar` `numberOfMonths` chỉ nhận 1 và 2; `DataGridDataType` có `'time'`; `filterRow` nhận `boolean` và object; các kiểu props là object thường.
- **Gói phát hành:** `check:use-client` và `check:rsc` theo §3.1; `check:dist-css` thêm vào `core.css`: `flg-time-picker`, `flg-time-list`, `flg-time-option`, `flg-time-option-clock`, `flg-time-option-period`, `flg-date-time-picker`, `flg-date-time-picker-popup`, `flg-time-column`, `flg-time-column-title`, `flg-calendar-months`, `flg-calendar-month`, `flg-date-range-picker`, `flg-date-range-input`, `flg-date-range-arrow`, `flg-date-range-popup`, `flg-date-range-presets`, `flg-date-range-preset`, `flg-date-range-chips`, `flg-date-range-chip`, `flg-month-picker`, `flg-month-calendar`, `flg-month-grid`; vào `data-grid.css`: các lớp `flg-data-grid-*` mới của ô lọc khoảng và ô lọc giờ (plan D đặt tên).
- **`src/index.test.ts`:** mỗi plan thêm các export của nó.
- **Fixtures** (Plan D), mỗi app một trang riêng `/dates` (Next.js: route; Vite: entry `dates.html`), để trang hiện có không đổi:
  - `next-app`: `app/dates/page.tsx` là Server Component, render thẳng `TimePicker` (`defaultValue="08:30"`), `DateTimePicker` có `timeZone="Asia/Ho_Chi_Minh"` và một cái không có `timeZone`, `MonthPicker`; `DateRangePicker` với `dateRangePresets()` nằm trong client component `range-field.tsx`; tất cả trong một `<form>` mà nút gửi in ra `FormData`. Trang `/grid` có thêm cột `time`, cột `datetime` sửa được và hàng lọc có khoảng ngày.
  - `vite-app`: cùng bộ trong client.
  - Kịch bản (Playwright với `timezoneId: 'Asia/Ho_Chi_Minh'`): HTML từ server có chữ "08:30" và "14/11/2026 14:30"; DateTimePicker không có `timeZone` có ô gõ rỗng và input ẩn có giá trị trong HTML, rồi có chữ sau khi hydrate; hydrate không có cảnh báo; gửi form ra đúng `HH:mm`, ISO UTC, hai ngày, `YYYY-MM`; grid: chọn "Last 7 days" ở ô lọc thì số dòng đổi, sửa một ô `datetime` thì `data` có chuỗi ISO mới.

---

## 8. Docs và phát hành

- **Mỗi component mới có một trang MDX,** cùng khuôn với các giai đoạn trước (cách dùng, bảng props, ví dụ, ghi chú accessibility, "nên / không nên"):
  - `TimePicker.mdx` (A): giờ treo tường không múi, các dạng gõ, `step` (gõ tay không bị ép), `min`/`max`, `isTimeUnavailable`, `hourCycle`, `precision`, phím.
  - `DateTimePicker.mdx` (B): giá trị ISO UTC và dạng nhận vào; `timeZone` và lời khuyên truyền nó khi render ở server (không có thì ô gõ rỗng tới khi hydrate); giờ mùa hè (ví dụ New York); `min`/`max` là thời điểm; hiện múi bằng `startContent` hay mô tả của Field.
  - `DateRangePicker.mdx` (C): hai ô và nhãn ẩn, đổi chỗ, khoảng dở; `presets` và `dateRangePresets` (ví dụ chữ tiếng Việt; vì có hàm, đặt trong client component); `minDays`/`maxDays` (đơn nghỉ phép), `allowsUnavailableInRange` (ngày lễ); `startName`/`endName`.
  - `MonthPicker.mdx` (C): kỳ lương, dạng gõ theo locale, `isMonthUnavailable`, phím.
  - `Calendar.mdx` (C): mục "Two months".
  - `DataGrid.mdx` (D): cột `time`; cột `datetime` sửa được mặc định (múi của cột, loại giá trị ghi lại, `allowEditing: false` để giữ như cũ); lọc khoảng ngày và `filterRow.datePresets`.
- **Getting started**, mục mới **"Dates and times"** (D): giá trị là chuỗi, component nào cho loại giá trị nào, múi giờ và render ở server, dạng gõ theo locale.
- **Accessibility:** bảng §4.9 tự dựng từ `scripts/contrast-exceptions.ts`, nên có nhãn mới của các dòng được mở rộng (§4.4); không có dòng mới. Ghi chú: TimePicker là combobox, DateTimePicker là dialog có lưới và listbox, DateRangePicker có nhãn ẩn của hai đầu, ô tháng đọc tên đầy đủ, ô lọc khoảng của grid đọc khoảng đầy đủ.
- **Theming:** không đổi (không có token mới).
- **`size-limit`:** mỗi plan ghi lại "JS (all exports)", "CSS (styles.css)", "CSS (core.css)"; Plan D thêm "JS (DataGrid)" và "CSS (data-grid.css)". Mô tả PR nêu số tăng của mỗi plan.
- **Phát hành:**
  - Một changeset `minor` cho `0.6.0` (D): `.changeset/phase-7-date-time.md`, liệt kê `TimePicker`, `DateTimePicker`, `DateRangePicker`, `MonthPicker`, `dateRangePresets` và các kiểu, `Calendar numberOfMonths`, và ở `DataGrid`: kiểu cột `time`, lọc khoảng ngày, `filterRow.datePresets`, nhãn mới, cùng **một thay đổi hành vi**: cột `datetime` sửa được mặc định khi bật `editing` (`allowEditing: false` để giữ như cũ).
  - **Việc của chủ dự án không đổi** (spec 0+1 §8.3): chủ dự án là người publish.

---

## 9. Tiêu chí hoàn thành giai đoạn 7

1. TimePicker, DateTimePicker, DateRangePicker, MonthPicker, `Calendar numberOfMonths` và phần DataGrid qua các lớp 1–5 ở §7. Lớp 6 đã làm, hoặc được ghi rõ "chưa kiểm tra" cho từng mục.
2. DatePicker sau khi tách hook: mọi test hiện có xanh không sửa hành vi, ảnh chuẩn không đổi.
3. Toàn bộ kiểm tra bổ sung ở §7 xanh trong CI, kể cả phép kiểm tương đương của CSS tách.
4. Fixture Vite và fixture Next.js chạy đủ kịch bản ở §7 từ tarball.
5. Mọi cặp tương phản mới đã đạt, hoặc là dòng có sẵn của §4.9 với nhãn đã mở rộng; không có dòng mới cần duyệt.
6. Trang MDX của bốn component, mục "Two months" của Calendar, các mục mới của `DataGrid.mdx` và mục "Dates and times" của Getting started có trên docs.
7. Changeset `0.6.0` đã sẵn sàng. Việc publish là quyết định của chủ dự án.

---

## 10. Rủi ro và cách xử lý

| Rủi ro | Cách xử lý |
|---|---|
| Thuật toán giờ mùa hè sai ở múi lạ (đổi 30 phút như Lord Howe, đổi giờ lịch sử, hai lần đổi trong hai ngày) | Thuật toán chỉ giả định mỗi múi đổi giờ nhiều nhất một lần trong hai ngày, đúng với mọi múi IANA hiện hành; test với New York, Berlin, Hồ Chí Minh, Santiago và `Australia/Lord_Howe` (đổi 30 phút; Claude đã chạy khi viết spec: 02:15 ngày 2026-10-04 thành 02:45) ở lớp 1. Nếu một múi sai: so ứng viên trong ±2 ngày, không đổi API |
| `Intl` khác nhau giữa Node và trình duyệt, hay giữa các engine (dấu cách hẹp U+202F trước "PM" ở ICU mới, chữ buổi, tên tháng ngắn) | `parseTime` coi mọi khoảng trắng Unicode (kể cả U+202F) là khoảng trắng; chữ buổi đọc từ chính `Intl` của locale; test lớp 2 chạy trên cả ba engine. HTML từ server lệch chữ do ICU khác: docs khuyên Node có ICU đầy đủ (như giai đoạn 6); fixture Next.js kiểm console sạch |
| DateTimePicker không có `timeZone` hiện ô rỗng một lúc sau khi tải | Đúng bản quyết định; docs khuyên truyền `timeZone` khi render ở server; input ẩn vẫn có giá trị, nên form không mất gì |
| Tách hook làm DatePicker đổi hành vi | Tách là task đầu của Plan A, trước TimePicker; mọi test hiện có của DatePicker (đơn vị, trình duyệt, ảnh chuẩn) là chốt chặn, không được sửa để cho xanh |
| Popup hai tháng không vừa màn hình vừa | Ba bố cục theo bề rộng (§4.3), `max-width` của popup và `shift` của Floating UI; test lớp 2 ở 390, 700, 1280px |
| Ảnh chuẩn phụ thuộc ngày chạy | Mọi story truyền `today`; story của grid dùng đồng hồ cố định (§7) |
| `aria-activedescendant` trên listbox nhận focus (cột giờ D1, cột khoảng có sẵn) được đọc khác nhau giữa các trình đọc màn hình | Mẫu APG listbox; lớp 6 trên NVDA và VoiceOver; nếu VoiceOver không đọc: chuyển sang roving tabindex trên các dòng, không đổi API hay hình |
| `step` rất nhỏ (1 phút) làm danh sách 1440 dòng | Chạy được (dòng đơn giản, chỉ render khi mở); docs khuyên `step` ≥ 5 |
| Cột `datetime` sửa được mặc định làm đổi hành vi của ứng dụng đang dùng `editing` | Changeset và `DataGrid.mdx` ghi rõ; `allowEditing: false` giữ như cũ; giá trị ghi lại cùng loại với giá trị cũ nên dữ liệu của ứng dụng không đổi kiểu |
| Mockup M1 vẽ "Thg 9" mà `Intl` viết "Tháng 9" | Chủ dự án đã chọn chữ của `Intl` (2026-12-01); ảnh chuẩn là ảnh của `Intl`, không có nhãn tên tháng |
