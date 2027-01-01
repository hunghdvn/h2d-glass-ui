# h2d-glass-ui — Thiết kế giai đoạn 10 (Chuyển động)

- **Ngày:** 2026-12-26
- **Trạng thái:** Chủ dự án đã duyệt ngày 2026-12-26
- **Phạm vi:** chuyển động cho các component có sẵn, hai mức **Mềm** và **Sống động**, một công tắc luôn bật, một lớp CSS công khai `flg-motion-enter`; không component mới, không prop mới; bản phát hành `0.9.0`.
- **Mockup đã duyệt:** [`mockups/phase-10-motion.html`](mockups/phase-10-motion.html). Hai mức được chọn là `soft` và `lively` trong `STYLES`; mức `light` (Nhẹ) đã bị bỏ, `still` (Đứng yên) là hình của chế độ giảm chuyển động.
- **Spec trước:** giai đoạn 2 (§3.4, §3.5 overlay), giai đoạn 4 (§3.3 giảm chuyển động), giai đoạn 9 (§3.10). Mọi ràng buộc chung của giai đoạn 1–9 giữ nguyên.

---

## 1. Bối cảnh và mục tiêu

Chủ dự án (2026-12-26): "Giờ tôi cần thêm các animation cho các component. Chứ hiện tại component cứng quá. Không có bất kì chuyển động gì". Có hai nguyên nhân:

1. **Họ làm việc qua Remote Desktop.** Windows tắt hiệu ứng trong phiên đó, Chrome báo `prefers-reduced-motion: reduce`, và thư viện đặt mọi thời lượng về 0.
2. **Thư viện thiếu thật.** Đóng overlay không có chuyển động nào (để ngoài phạm vi từ giai đoạn 2). Tabs, SegmentedControl, Checkbox, Radio, NavGroup, các danh sách và các con số đều đổi tức thì.

**Mục tiêu:** mỗi thao tác hay lặp lại trong CRM/HRM cho thấy vật đi từ đâu tới đâu, không làm người dùng phải chờ, và chạy được cả qua Remote Desktop khi ứng dụng muốn vậy.

**Không làm cho bằng được:** không đổi hành vi. Focus, bàn phím, `onOpenChange`, câu đọc của trình đọc màn hình và lúc `open` có hiệu lực giữ y như trước. Chuyển động chỉ là hình.

### Các điểm chủ dự án nên đọc

| Chủ đề | Quyết định |
|---|---|
| Mức mặc định | **Mềm.** Ứng dụng nâng cấp lên `0.9.0` là có ngay, không phải sửa gì. Sống động bật bằng `data-flg-motion="lively"` |
| Hai mức trộn được | Thuộc tính đặt ở `<html>` hay ở một phần tử bất kỳ, nên một ứng dụng có thể để Mềm toàn trang và Sống động ở riêng một khu |
| Người dùng tắt hiệu ứng | Mặc định vẫn được tôn trọng: mọi thứ đứng yên như hôm nay. Muốn luôn chạy thì ứng dụng đặt `data-flg-motion-always` lên `<html>`. Có người chóng mặt vì chuyển động, nên docs khuyên để đây là lựa chọn của từng người dùng trong phần cài đặt |
| Thời lượng rê chuột cũng đổi | Hai token cũ đổi giá trị theo mockup: 120 → 160 ms và 200 → 300 ms, nên màu khi rê chuột ở mọi component chậm hơn một chút |
| Chiều cao khung tab | Trong trang mẫu, khung chứa tab cao thấp dần theo nội dung. Thư viện **không** làm phần này: khung đó là của ứng dụng, và đổi chiều cao kéo theo cả trang bên dưới. Vạch chọn trượt và nội dung trượt vào thì có |
| Số chạy | `Stat` tự chạy số khi `value` là một số (`value={248} suffix="triệu"`). Viết sẵn thành chữ (`value="248 triệu"`) thì đổi ngay như hôm nay |
| Thẻ số liệu nhún | Trong trang mẫu, thẻ "Deal mới" nhún một nhịp khi thêm deal. Thư viện **không** làm: số đã chạy, và thẻ nào đáng nhún là việc của ứng dụng |
| Bảng dữ liệu | Thêm, xoá, kéo một dòng thì các dòng khác trượt. Sắp xếp, lọc, chuyển trang, bảng ảo hoá thì không, vì hàng chục dòng cùng bay chỉ gây rối |

---

## 2. Phạm vi và chia plan

| Plan | Nội dung | Phụ thuộc |
|---|---|---|
| **A** | Token và hai thuộc tính (§3.1, §3.2). Phản hồi tại chỗ: Button, Checkbox, Radio, Switch, Rating, Progress, Nav (§3.7). Phần **mở** của mọi overlay. Công tắc trên thanh công cụ của trang docs | — |
| **B** | **Đóng** overlay và Toast (§3.3). Dấu chọn trượt của Tabs và SegmentedControl, nội dung tab trượt vào (§3.4). NavGroup và Accordion mở gập (§3.5) | A |
| **C** | Danh sách: List, Timeline, DataGrid, Kanban (§3.6). Số chạy trong Stat, `flg-motion-enter`, nội dung thay Skeleton (§3.7). Trang docs "Motion", fixtures, changeset `minor` → `0.9.0` | A, B |

Mỗi plan một PR, tự mang test, stories, docs, ngưỡng `size-limit` của mình, theo quy trình giai đoạn 5–9.

**Ngoài phạm vi:** hiệu ứng chuyển trang; sidebar của AppShell thu thành thanh hẹp (giai đoạn 5 §3.6, chi phí bố cục) và ô tìm kiếm mở ra trên điện thoại; mức "tắt" riêng (`data-flg-motion="off"`); prop chuyển động trên từng component; View Transitions; RTL.

---

## 3. Kiến trúc

### 3.1 Token

Khai trong `src/styles/theme/values.ts`, sinh ra `theme.css`. Giá trị lấy từ mockup.

| Token | Mềm (mặc định) | Sống động | Giảm chuyển động | Dùng cho |
|---|---|---|---|---|
| `--flg-duration-fast` | 160ms (cũ 120) | 240ms | 0ms | Phản hồi nhỏ: màu, bóng, nhấn |
| `--flg-duration-normal` | 300ms (cũ 200) | 520ms | 0ms | Vật di chuyển, mở ra |
| `--flg-duration-exit` | 180ms | 240ms | 0ms | Vật biến mất |
| `--flg-duration-count` | 550ms | 1100ms | 0ms | Số chạy |
| `--flg-stagger` | 26ms | 65ms | 0ms | Độ lệch giữa hai dòng vào liền nhau |
| `--flg-ease` | `cubic-bezier(.2, 0, 0, 1)` (giữ) | như Mềm | giữ | Màu, bóng, chiều cao mở gập, Drawer |
| `--flg-ease-spring` | lò xo, độ tắt .76 | lò xo, độ tắt .48 | giữ | Vị trí và tỉ lệ |
| `--flg-ease-spring-fade` | lò xo đó, mỗi điểm cắt ở 1 | lò xo đó, mỗi điểm cắt ở 1 | giữ | Độ mờ của thứ đang vào: khung đang mở, dòng mới, nội dung mới |
| `--flg-ease-exit` | `cubic-bezier(.4, 0, 1, 1)` | như Mềm | giữ | Vật biến mất |
| `--flg-motion-shift` | 14px | 30px | 0px | Quãng dịch khi vào và ra |
| `--flg-motion-scale` | .92 | .8 | 1 | Tỉ lệ lúc bắt đầu của overlay |
| `--flg-press-scale` | .965 | .92 | 1 | Nút khi nhấn |

- `--flg-ease-spring` là một hàm `linear(…)` 33 điểm. `src/styles/theme/spring.ts` tính nó từ độ tắt bằng công thức `spring()` của mockup, có test ghim điểm đầu, điểm cuối và độ vượt. Mọi engine của mốc Safari 17.4 đều có `linear()`.
- **`--flg-ease-spring-fade` chỉ dành cho `opacity`.** Lò xo vượt quá 1. Trình duyệt nào cũng báo `opacity` trên 1 là 1, và Chromium vẽ đúng như vậy, nhưng Firefox (thấy ở bản 155 chạy không cửa sổ) vẽ ra màu không có thật: trắng, vàng hay hồng trên trang sáng, loé sáng hay xanh lá trên trang tối, trong khoảng 0,1 giây ở mức Mềm. Nên mọi thứ mờ dần vào theo lò xo đều dùng đúng các điểm đó, cắt ở 1. Hình của Chromium như cũ, trừ lúc lò xo vừa đi qua 1: vì cắt từng điểm chứ không cắt đường nối giữa hai điểm, độ mờ thấp hơn tối đa 0,003 (Mềm) hay 0,03 (Sống động), trong một hai khung hình. Trong CSS đó là một animation riêng, vì không engine nào đọc biến trong `animation-timing-function` của một keyframe; trong JavaScript là hai keyframe ở cùng một thời điểm, mỗi cái một đường cong. Hai chỗ chặn `opacity` chạy trên lò xo: `src/styles/spring.test.ts` cho CSS, `tests/fake-animations.ts` cho mọi lệnh `animate` trong unit test. Ứng dụng chỉ đổi `--flg-ease-spring` thì độ mờ vẫn theo đường cong của thư viện.
- **Nơi không nảy:** Drawer (nảy sẽ hở khe ở mép màn hình), chiều cao mở gập, màu, nền mờ của Dialog và Tooltip. Độ mờ của một khung đang mở (menu, ô nổi, Dialog, Toast) đi cùng lò xo với vị trí, cắt ở 1, như trang mẫu: khung đục hẳn khi chạm đỉnh nảy.
- `spinner-duration` không đổi.

### 3.2 Hai thuộc tính

```html
<html data-flg-motion="lively" data-flg-motion-always>
```

| Thuộc tính | Đặt ở | Nghĩa |
|---|---|---|
| `data-flg-motion="soft" \| "lively"` | `<html>` hay phần tử bất kỳ | Mức cho phần tử đó và mọi thứ bên trong. Không có: Mềm |
| `data-flg-motion-always` | chỉ `<html>` | Bỏ qua `prefers-reduced-motion`. Giá trị `"false"` coi như không có, vì React viết `data-…={false}` thành chuỗi đó |

- CSS trong `flg.tokens`: `:root, [data-flg-motion="soft"]` và `[data-flg-motion="lively"]`. Trong `flg.preferences`: dưới `@media (prefers-reduced-motion: reduce)`, `:root:is(:not([data-flg-motion-always]), [data-flg-motion-always='false'])` cùng mọi `[data-flg-motion]` bên trong nhận cột "Giảm chuyển động".
- **Các quy tắc viết tay** trong khối giảm chuyển động của `preferences.css` (Progress, Skeleton, Dialog đang kéo, dải của InlineEdit và Kanban, thẻ nổi) thêm điều kiện `:where(:root:is(:not([data-flg-motion-always]), [data-flg-motion-always='false']))`. `:where()` giữ nguyên độ ưu tiên, nên thứ tự thắng thua với forced colors và tương phản cao không đổi. Một test đọc file và đỏ khi có quy tắc nào trong khối đó thiếu điều kiện.
- **JavaScript không bao giờ hỏi `matchMedia`.** Nó đọc token thời lượng từ `getComputedStyle`, như `launch()` của Kanban đang làm: 0ms nghĩa là không chạy. Nhờ vậy CSS là nơi duy nhất quyết định. Hàm đọc token (`msOf`) dời từ `kanban-drag-dom.ts` sang `src/internal/motion.ts`.
- Không có Provider, không prop, không lưu trữ: chọn mức là việc của ứng dụng, HTML từ server mang sẵn thuộc tính.

### 3.3 Đóng overlay: bản sao mờ đi

**Vấn đề.** Khi đóng, React gỡ nội dung ngay trong lần commit đó, và trình duyệt tự ẩn popover khi bấm ra ngoài. Cách thuần CSS (`transition-behavior: allow-discrete`) cần thuộc tính `overlay` để phần tử ở lại lớp trên cùng, và chỉ Chromium có (đã thử, §3.9). Giữ component thật lại cho đến hết chuyển động thì chạy được, nhưng đổi hành vi: focus về muộn, trang bị khoá lâu hơn, và form mở lại giữa chừng còn dữ liệu cũ.

**Cách làm.** Phần tử thật đóng ngay, y như hôm nay. Trước đó thư viện chụp một **bản sao DOM** của khung, hiện nó ở lớp trên cùng, cho nó mờ đi trong `--flg-duration-exit` rồi gỡ. Kanban đã dùng cách này cho thẻ nổi.

- **Lúc chụp:** `getSnapshotBeforeUpdate` của một class component nội bộ, lúc duy nhất React báo trước khi đổi DOM; và `componentWillUnmount` khi component bị gỡ lúc đang mở (cách viết `{editing && <Dialog open …>}`). Khi trình duyệt tự ẩn (bấm ra ngoài, Esc), chụp ở `beforetoggle` và hiện bản sao trong `requestAnimationFrame` kế tiếp; hiện sớm hơn bị trình duyệt từ chối, chờ `toggle` thì Chromium vẽ một khung hình trống (§3.9). Safari trước 26, Chrome trước 132 và Firefox trước 133 không có `beforetoggle` ở `<dialog>`: Dialog mà trình duyệt tự đóng thì biến mất ngay như ở 0.8.0.
- **Bản sao là gì:** chính phần tử gốc của overlay được sao và thành `popover="manual"`, giữ nguyên lớp, `data-*` và style nội tuyến, nên mọi quy tắc CSS (`:popover-open`, khung `.flg-dialog` với `data-side`) và vị trí do Floating UI ghi vẫn đúng. `<dialog>` được sao thành `<div>` cùng lớp; các quy tắc `.flg-dialog[open]` nhận thêm bản sao. Bề rộng và cao ghim theo `width`/`height` đã tính (`getComputedStyle`), không theo hình chữ nhật đo được, vì hình chữ nhật đang bị thu nhỏ nếu đóng giữa lúc mở, và không theo `offsetWidth`, vì nó làm tròn và có thể làm chữ xuống dòng khác đi.
- **Chỗ đặt:** ngay sau phần tử thật, để giữ theme, mức chuyển động và token mà ứng dụng ghi đè ở phần tử bao. Nếu chỗ đó không còn được vẽ thì lên tổ tiên gần nhất còn được vẽ. Bản sao đang mờ mà bị gỡ theo phần tử bao, hay bị ẩn cùng nó (`<Activity>`, `<Suspense>` đang hiện fallback), thì được đặt lại ở đó và mờ tiếp từ chỗ đang dở.
- **Nhiều overlay đóng cùng lúc** (menu và menu con, Select trong Dialog): chỉ cái ngoài cùng có bản sao.
- **Bản sao vô hại:** `inert`, `aria-hidden="true"`, `data-flg-leaving`, không nhận con trỏ. Gỡ `id`, `name`, `for`, `autofocus`, `tabindex` và các thuộc tính ARIA trỏ tới id. **Gỡ `name` là bắt buộc:** radio được sao mà còn `name` lấy mất dấu chọn của radio thật. Ô nhập trong bản sao nhận `form=""`: bản sao nằm trong một `<form>` của trang mà nhập vào form đó thì một ô `required` trống trong nó chặn nút gửi tới khi mờ xong (đo được ở cả ba engine). **Mọi `[popover]` bên trong, đang đóng** (menu và tooltip vẫn nằm sẵn trong DOM) **hay đang mở, `<dialog>` modal lồng trong đó** (hộp xác nhận), **`<select>` ẩn sau Select** (có đủ mọi lựa chọn, không bao giờ được vẽ) **và `.flg-toast-host` thành vỏ rỗng cùng thẻ**, `<dialog>` thì bỏ cả `open`: bản sao của ô đang mở hay của hộp xác nhận không thể nằm ở lớp trên cùng, nên sẽ vẽ sai chỗ, ngay trong khung. Chúng không bị xoá, để `:last-child` trong khung không đổi; phần bên trong chúng không được sao và không tính vào ngưỡng phần tử. Giữ giá trị đang gõ, dấu chọn và vị trí cuộn.
- **Không chụp** (biến mất ngay như hôm nay) khi: thời lượng là 0, không có Web Animations hay popover, khung có hơn 1500 phần tử, khung không còn được vẽ dù vẫn đang mở (ứng dụng ẩn tab hay trang bao nó trước khi nó đóng: không còn chỗ nào đúng để mờ đi), hoặc bên trong có `iframe`, `video`, `audio`, `object`, `embed` hay custom element (bản sao sẽ tải lại hoặc chạy mã của chúng).
- **Nền mờ của Dialog:** `::backdrop` của chính bản sao, cùng màu và độ mờ, mờ đi cùng lúc. Giới hạn đã biết: toast nằm trên một Dialog bị bản sao của Dialog đó che mờ trong 0,2 giây nó rời đi, khi hộp xác nhận đóng trong một Dialog còn mở, hay khi ứng dụng gỡ hoặc ẩn phần tử bao Dialog lúc bản sao đã hiện (trình duyệt tự đóng Dialog chẳng hạn); ngoài ra toast vẫn nằm trên bản sao.
- **Đóng giữa lúc mở:** bản sao đi tiếp từ chỗ đang vẽ. Mọi thứ đang trượt hay gập bên trong (dấu chọn, NavGroup, mục Accordion) đứng yên trong bản sao ở đúng chỗ đang vẽ. Phần tử trong bản sao là phần tử mới, nên chuyển động vào của chính ứng dụng (keyframe, `@starting-style`) sẽ chạy lại từ đầu; thư viện dừng nó ở chỗ của bản thật. Chỉ thứ quay mãi như Spinner chạy tiếp.
- **Mở lại giữa chừng:** bản sao cũ bị gỡ ngay.
- **Dialog kéo được:** `translate` đang giữ quãng kéo và `scale` đang là độ nhấc, nên mở và đóng chỉ dùng `transform`, như hôm nay.

| Overlay | Mở | Đóng |
|---|---|---|
| Dialog | Mờ dần, tỉ lệ `motion-scale`, từ dưới lên 1.5 × `motion-shift` | Ngược lại |
| Drawer | Trượt từ mép, không nảy | Trượt về mép |
| DropdownMenu, ContextMenu, menu con, Select, Combobox, Popover, TimePicker, các ô chọn ngày, popup lọc của DataGrid, flyout của Nav | Bung từ phía nút (`transform-origin` theo `data-side`, `data-align`), dịch 0.5 × `motion-shift` | Ngược lại |
| Tooltip | Mờ dần, dịch 4px như hôm nay | Chỉ mờ, trong `duration-fast` |
| Toast | Mờ dần, `motion-scale`, trượt vào 2 × `motion-shift` từ mép gần nhất | Trượt ngang 3 × `motion-shift` về phía mép gần nhất (vùng `*-left` sang trái, còn lại sang phải) và mờ; các toast còn lại trượt về chỗ mới (§3.6) sau khi toast đó đã trượt ra hết, như trang mẫu, hoặc ngay lập tức nếu cùng lúc có toast khác vào. Chỉ toast đã rời store mới có bản sao: vùng toast dời vào hay ra khỏi Dialog không làm toast nào bay |

- **Mục trong menu** vào lần lượt, lệch 0.7 × `--flg-stagger`, tối đa 8 mục đầu **đang thấy** (một Select mở ra ở giữa danh sách dài thì là 8 mục đó), chỉ ở lần mở: danh sách của Combobox đang lọc theo chữ gõ thì không chạy lại. Trong lúc mở, bảng còn nhỏ và mục còn nằm thấp hơn chỗ của nó, nên dưới con trỏ có khi là hàng bên cạnh. Người quen tay bấm vào chỗ hàng **sẽ nằm**, nên cú bấm kết thúc chuyển động ngay và chạy hàng nằm dưới con trỏ lúc đã yên; chạm bằng ngón tay và giữ chuột qua lúc mở xong cũng vậy; con trỏ rê tới sớm rồi đứng yên cũng làm sáng đúng hàng đó khi mở xong. Tam giác an toàn của menu con nhắm tới chỗ menu con sẽ nằm, không phải chỗ đang vẽ. Menu chuột phải mở sát con trỏ nên lúc đầu được vẽ lấn lên con trỏ rồi rút lại; đó không phải là con trỏ rời menu, mục đầu vẫn sáng. Con trỏ nằm ngoài chỗ bảng sẽ nằm thì không làm sáng hàng nào, dù lúc đó có hàng đang vẽ dưới nó. Mục trượt từ dưới lên làm menu dài ra tạm thời, nên trong lúc chạy menu không hiện thanh cuộn (đã đo: thanh cuộn 15px lóe lên trong Chromium).
- **Hướng bung theo chỗ đã đặt.** `@starting-style` chốt hướng trước khi Floating UI lật menu lên trên, nên menu bị lật sẽ trượt ngược chiều (đã đo ở cả ba engine; với 4px hôm nay thì không ai thấy). Phần mở của các ô nổi dùng keyframe đọc biến theo `data-side`, đổi hướng kịp trong cùng khung hình.
- **Sidebar trượt của AppShell** không phải dialog hay popover: nó là chính sidebar, không bao giờ bị gỡ. Nó không cần bản sao: `data-closing` giữ sidebar và lớp phủ hiển thị (và `inert`) cho tới khi trượt về mép xong. Mở lại giữa chừng thì nó quay đầu từ chỗ đang đứng. Cửa sổ vừa rộng ra thì bỏ qua bước này.

### 3.4 Dấu chọn trượt

- **Tabs `underline`:** vạch đã là `::after` của tab đang chọn. Khi giá trị đổi, layout effect đo tab cũ và tab mới, rồi chạy `::after` từ chỗ cũ sang chỗ mới (`translate` và bề rộng, hay chiều cao khi `orientation="vertical"`) bằng Web Animations với `pseudoElement`. Không thêm phần tử DOM.
- **Tabs `segmented`, `pill` và SegmentedControl:** nền đang nằm trên chính mục được chọn. Trong lúc trượt, thư viện đặt một phần tử tạm (`aria-hidden`) làm con đầu tiên của khung, chép nền, bóng và bo góc đã tính của mục mới, rồi trượt nó; `data-sliding` trên khung tạm tắt nền của mục mới. Phần tử tạm cắt theo khung: mức Sống động nảy quá tới 18% quãng đường, không cắt thì một khung sát mép phải làm trang tràn ngang (đã đo: 57px). Là con đầu tiên nên nó luôn nằm **dưới** chữ của mọi mục, kể cả mục đang có focus hay bị vô hiệu. Xong thì gỡ cả hai, nên hình lúc đứng yên, forced colors và tương phản cao không đổi một quy tắc nào.
- **TabsContent:** nội dung mới trượt vào 1.6 × `motion-shift` từ phía của tab (sang phải thì từ phải; tab dọc thì theo chiều dọc), mờ dần. `.flg-tabs` nhận `contain: layout` đúng trong lúc chạy, để không lóe thanh cuộn trong một Dialog: phần tràn ra ngoài vẫn được vẽ nhưng không cuộn tới được. Không dùng `overflow: clip`, vì nó cắt vòng focus của tab đầu và bóng của thẻ trong khung nội dung mỗi lần đổi tab. Lần hiện đầu tiên không chạy.
- Mục cũ và mới không cùng một khung, hay một trong hai đang ẩn: không trượt.

### 3.5 Mở gập

Chiều cao không nảy, đúng như trang mẫu (đã đo: mức Sống động cũng dừng đúng ở chiều cao nội dung).

- **NavGroup:** danh sách con vẫn ở trong DOM với `hidden`. Mở: chạy chiều cao từ 0 tới chiều cao đo được. Gập: khối `inert` ngay (trợ năng đúng tức thì) và có `data-folding`; `hidden` trở lại khi chiều cao về 0. Giữ `hidden` trong lúc gập thì ứng dụng dùng Tailwind v4 không thấy phần gập, vì nó đặt `[hidden] { display: none !important }`. Đổi chiều giữa chừng thì đi tiếp từ chiều cao đang thấy. Không dùng keyframe `display`, vì Firefox bỏ qua nó.
- **Accordion:** hôm nay chỉ chạy ở Chromium, nhờ `interpolate-size`. Thêm Firefox và Safari bằng một biến CSS giữ chiều cao đo được trong lúc chạy, trả về `auto` khi xong; Web Animations trên `::details-content` thì Firefox từ chối. Engine không có `::details-content` mở tức thì như hôm nay.
- **Hàng chi tiết của DataGrid:** chỉ mờ dần và trượt vào, không chạy chiều cao (bố cục bảng).

### 3.6 Danh sách

Một công cụ nội bộ `src/internal/list-motion.tsx`, dùng chung cho List, Timeline, DataGrid, Toaster và Kanban. Trước mỗi commit nó ghi chỗ của từng dòng (so với khung gần nhất đã cuộn trong commit đó, kể cả chính danh sách, tính từ mép trên hay dưới của nó, mép nào xê dịch ít hơn; là trang thì so với cửa sổ; không khung nào cuộn thì so với khung danh sách); sau commit nó so lại:

- **Dòng mới:** các dòng khác trượt dạt ra, dòng mới hiện dần tại chỗ và lộ ra từ trên xuống (`clip-path`), nhiều dòng thì lệch nhau `--flg-stagger`.
- **Dòng đổi chỗ:** trượt từ chỗ cũ (`translate`).
- **Dòng bị xoá:** chính phần tử React vừa gỡ (không phải bản chép) trượt ngang 2 × `motion-shift` và mờ, trong 1.3 × `--flg-duration-exit`, và bị cắt dần theo mép của dòng dồn lên. Không cắt thì chữ của hai dòng chồng nhau khoảng 150 ms (đã thử).

**Dòng đang mờ đi** không lên lớp trên cùng: nó nằm trong một bản sao nông của danh sách (để CSS dạng `.flg-list > .flg-list-item` vẫn đúng), đặt tuyệt đối ngay sau danh sách thật. Nếu CSS của ứng dụng (như `space-y` của Tailwind) làm bố cục nhích vì phần tử thêm vào thì nó được đặt ngay trước danh sách; vẫn nhích thì bỏ nó. Nhờ vậy nó bị cắt theo vùng cuộn, nằm dưới một Dialog đang mở, và không làm lệch `:last-child` hay phép đếm dòng của danh sách thật.

**Không chạy khi:** lần hiện đầu tiên; hơn 8 dòng vào hoặc ra cùng lúc (lọc, chuyển trang, tải dữ liệu); danh sách có hơn 200 dòng; cả danh sách bị thay (không dòng nào ở lại); không dòng nào đổi trong phần đang thấy; dòng do ứng dụng tự đặt chỗ (`position: absolute` hay `fixed`, như danh sách ảo hoá); thời lượng là 0. Chỉ dòng đang thấy mới chạy, tối đa 60.

**Cuộn:** trong lúc trượt, mọi khung cuộn bao quanh danh sách và cả trang tắt neo cuộn, chỉ trên Firefox; riêng khung cuộn gần nhất ẩn thanh cuộn dọc khi nội dung vừa khít, trên mọi trình duyệt. Các dòng về chỗ nghỉ ngay sau commit, trước khi component tự cuộn hay đặt focus; chuyển động bắt đầu sau đó, trong cùng khung hình.

| Component | Riêng |
|---|---|
| List | `List` vẫn viết được trong Server Component; thẻ `<ul>` do một component client nội bộ vẽ, nên List của trang server cũng trượt khi dữ liệu được làm mới. HTML không đổi |
| Timeline | Từng nhóm ngày là một danh sách; mục chuyển nhóm coi như xoá rồi thêm |
| DataGrid | Dòng thêm, xoá, và **một** dòng đổi chỗ. Thứ tự của nhiều hơn một dòng đổi thì không. Đổi sắp xếp, bộ lọc, tìm kiếm, nhóm hay trang thì hiện ngay, không trượt. Bảng ảo hoá không bao giờ. Dòng bị xoá biến mất ngay, không có bản sao |
| Kanban | Thẻ dời bằng phím, bằng menu hay do ứng dụng bay từ chỗ cũ sang chỗ mới, tìm theo khoá. Sang cột khác thì bay bằng bản sao ở lớp trên cùng như `launch()`, vì thân cột cắt phần tràn; bản sao bị cắt đúng theo phần đang thấy của cột. Không bay khi bảng nằm dưới một Dialog đang mở hay còn đang mờ đi, hoặc khi trong thẻ có thứ mà bản sao sẽ tải hay chạy lại (`iframe`, `video`, custom element…): thẻ lộ ra ở cột mới. `<canvas>` trong thẻ được vẽ lại vào bản sao ở mỗi khung hình. Hơn 8 thẻ sang cột khác, vào hoặc ra cùng lúc thì cả bảng hiện ngay. Cú bấm chỉ kết thúc thẻ đang bay, thẻ đang trượt thì trượt tiếp. Kéo bằng con trỏ giữ nguyên bộ máy giai đoạn 9. Chỉ thẻ đang thấy, tối đa 60 |

### 3.7 Phần còn lại

- **Button, IconButton:** `scale: var(--flg-press-scale)` khi `:active`, trừ lúc bị vô hiệu hay đang tải. Nút co lại thì cú bấm sát mép rơi ra ngoài và **mất click** (đã tái hiện ở Chromium và Firefox; WebKit của Playwright không mất), nên khi `:active` một `::before` trong suốt nằm trên nút và **phóng to ngược lại** (`scale: calc(1 / var(--flg-press-scale))`, cùng thời lượng và nhịp), giữ vùng bấm đúng bằng nút lúc đứng yên. Phủ rộng cố định 5% cũng giữ được click nhưng làm khung cuộn quanh nút lóe thanh cuộn 15px trong Chromium (đã đo), nên không dùng. `asChild` với `<input>` không có `::before`, nên không co.
- **Vị trí của menu mở từ một nút:** lúc click, nút đang co, nên hình chữ nhật đo được nhỏ hơn thật. `useFloating` đặt theo hình của nút lúc đứng yên, để menu không nhích đi khi nút phồng lại.
- **Checkbox:** dấu ✓ vẽ ra bằng `stroke-dashoffset` trong `duration-normal`, `ease-out`; vạch của trạng thái lưng chừng dài ra từ giữa. **Radio:** chấm lớn dần. Đều bằng transition, nên không chạy lại khi trang tải hay khi khung chứa hiện lại.
- **Nhịp nảy khi người dùng vừa chọn** (Web Animations, không phải keyframe CSS: Checkbox và Rating gọi từ sự kiện, Nav khi `aria-current` đổi sau lần hiện đầu): ô Checkbox và ngôi sao Rating phóng tới `1 + 5 × (1 − press-scale)` rồi về; mục Nav vừa thành trang hiện tại nở từ `press-scale` và đổi màu trong `duration-fast`.
- **Switch, Progress:** dùng lò xo. Phần đầy của Progress có `max-width: 100%`, vì kiểu `glow` không cắt phần tràn.
- **Số chạy trong `Stat`:** khi `value` là số và nó đổi, số chạy từ giá trị đang hiện, chậm dần (`1 − (1 − p)⁴`), trong `--flg-duration-count`, viết bằng chính `format` và `locale` của Stat. Mỗi khung hình làm tròn tới số chữ số thập phân nhiều hơn của giá trị đầu và cuối, tính ở 15 chữ số có nghĩa để bỏ sai số dấu phẩy động (kiểu phần trăm ít nhất hai: theo riêng giá trị cuối thì 2,8% → 50% tụt về 0% ở khung đầu). Trong lúc chạy, số chữ số thập phân được viết ra không đổi, bằng của đầu nào hiện nhiều hơn: 2,8% → 50% đi qua 48,0% rồi dừng ở 50%, nếu không thì dấu % và `suffix` nhích qua nhích lại; riêng `notation` khác `standard` và chữ số có nghĩa thì để nguyên, vì ở đó mỗi độ lớn có số chữ số riêng; `roundingIncrement` cũng để nguyên, vì bước làm tròn tính theo chữ số thập phân cuối (bỏ phần thập phân thì 50 xu thành 50 đô la). Giá trị mới đi cùng một đơn vị hay định dạng khác thì hiện ngay, không chạy, vì chạy thì sẽ đi qua một số chưa từng có (₫ sang $, số thường sang phần trăm, 950 triệu → 1,2 tỷ thành "950 tỷ"): chỉ chạy khi số đang hiện, viết theo `format` và `locale` mới, vẫn đọc y như cũ, và chữ của `suffix` trên trang không đổi (so chữ, không so object; `suffix` xuất hiện hay mất đi cũng là đổi). `suffix` đổi một mình thì lúc đứng yên không có gì chạy, còn đang chạy thì dừng ngay ở số cuối. HTML từ server và lần hiện đầu là số cuối cùng, không chạy từ 0. Trình đọc màn hình chỉ thấy số cuối: phần chạy là `aria-hidden`, số thật ở chữ ẩn. `value` là chữ hay ReactNode thì hiện như hôm nay. `Stat` vẫn viết được trong Server Component; con số do một component client nội bộ vẽ.
- **`flg-motion-enter`** (lớp CSS công khai): phần tử vừa vào trang mờ dần và đi lên `motion-shift`; `style={{ '--flg-motion-index': 2 }}` làm nó vào sau; từ số 8 trở đi thì vào cùng lúc. Đi lên theo lò xo, và mờ dần theo lò xo cắt ở 1 (§3.1), như một khung đang mở. Dùng cho nội dung thay Skeleton và cho các khối của một trang; đặt lên chính mặt kính, không đặt lên phần tử bao nó (kính không có gì để làm mờ trong lúc phần tử bao đang mờ dần), và không đặt lên các dòng của danh sách. DataGrid và cột Kanban tự làm vậy khi `loading` tắt.

### 3.8 Hiệu năng

- Chỉ chạy `translate`, `scale`, `transform` và `opacity`, trừ chiều cao mở gập, bề rộng của dấu chọn, nét của dấu ✓ (`stroke-dashoffset`, §3.7) và phần cắt của dòng vào, ra và của thẻ Kanban đang bay (`clip-path`, §3.6). Không bao giờ chạy `backdrop-filter`.
- Chụp bản sao một Dialog 300 phần tử: ≤ 4 ms trong Chromium, đo và ghi vào PR của Plan B.
- `KanbanPerf500` và phép đo 10.000 hàng của DataGrid giữ nguyên ngân sách; chạy lại ở Plan C.
- Remote Desktop không đo tự động được. Chủ dự án xem bản dựng của mỗi plan trên trang docs trước khi merge.

### 3.9 Đã thử trước khi viết

Ngày 2026-12-26, trên Chromium 153, Firefox 155, WebKit 26.6; mã ở `.superpowers/phase-10/spike/`. Safari 17.4 thật không có máy để thử.

| Câu hỏi | Kết quả |
|---|---|
| React có cho đọc DOM trước khi gỡ nội dung? | Có, ở `getSnapshotBeforeUpdate` và `componentWillUnmount`, React 18.3 và 19.3 |
| `overlay` | Chỉ Chromium |
| Bấm ra ngoài và Esc có để lại khung hình trống? | Hiện bản sao trong `requestAnimationFrame`: 0/8 ở mọi engine. Trong `beforetoggle`: bị từ chối. Chờ `toggle`: 8/8 trống ở Chromium |
| Radio được sao lấy dấu chọn của radio thật? | Có, ở cả ba, khi còn `name` |
| Nút co lại 8% có mất click ở mép? | Có, ở Chromium và Firefox; WebKit của Playwright không mất; `::before` phủ rộng 5% sửa được nhưng gây thanh cuộn lóe lên; `::before` phóng ngược giữ click và không gây thanh cuộn |
| Menu bị Floating UI lật có trượt đúng hướng? | `@starting-style`: ngược hướng ở cả ba. Keyframe với biến: đúng |
| Dấu ✓ vẽ bằng `stroke-dasharray` lúc đứng yên | Giống hệt từng điểm ảnh với dấu ✓ hôm nay, ở 1x và 2x |
| Web Animations trên `::before`, `::backdrop` | Chạy ở cả ba |
| Chiều cao Accordion bằng biến CSS đo được | Mở, gập và tự lớn theo nội dung đúng ở cả ba. Web Animations trên `::details-content`: Firefox từ chối |

---

## 4. Trợ năng

- Chế độ giảm chuyển động: mọi token về 0, tỉ lệ về 1, không bản sao, không trượt. Story gắn `reduced-motion` đã có tiếp tục canh việc này; thêm một story chứng minh `data-flg-motion-always` thắng, và trang docs nói rõ cái giá của nó.
- Focus, thứ tự Tab, vùng live và tên đọc không đổi. Bản sao không bao giờ có mặt trong cây trợ năng.
- Chữ đang mờ đi trong bản sao không đo tương phản, theo tiền lệ của thẻ và hàng đang kéo.
- Forced colors: hình lúc đứng yên không đổi; bản sao mờ dần như thường.

## 5. Kiểm thử

- **Ảnh chuẩn:** hình lúc đứng yên không đổi, nên **không ảnh chuẩn nào được phép đổi**. Ảnh đỏ là lỗi, không phải lý do để tạo lại.
- **Unit** (React 18 và 19): token và hàm lò xo; điều kiện của `preferences.css`; bản sao (gỡ đúng thuộc tính, giữ giá trị, các trường hợp không chụp); công cụ danh sách (vào, ra, đổi chỗ, các ngưỡng); số chạy của Stat (làm tròn, chữ cho trình đọc màn hình, HTML từ server).
- **Stories hành vi** (`no-visual`, ba engine): mỗi hàng của bảng §3.3 mở và đóng ở cả hai mức; đóng rồi mở lại giữa chừng; bấm ra ngoài không để lại khung hình trống; radio giữ dấu chọn; focus về đúng nút ngay khi đóng; dấu chọn trượt dưới chữ, kể cả của mục đang có focus; Dialog có menu và tooltip đóng bên trong không làm chúng lóe lên; toast không bay khi Dialog mở; bấm sát mép nút vẫn là click; danh sách thêm, xoá, đổi chỗ.
- **Test có sẵn:** vài test tìm chữ của một khung vừa đóng sẽ thấy bản sao. Cấu hình `defaultIgnore` của Testing Library bỏ qua `[data-flg-leaving]`, và docs ghi mẹo này cho ứng dụng. Không test nào bị nới.
- **`check:rsc`:** List và Stat trong Server Component vẫn chạy; phần client của chúng là tham chiếu client.

## 6. Docs và phát hành

- Trang docs mới **Motion**: hai mức chạy cạnh nhau, bảng token, hai thuộc tính, cách cho người dùng tự chọn, `flg-motion-enter`, mẹo cho test. Có bản chạy được kể cả khi máy tắt hiệu ứng, do người xem tự bật.
- Thanh công cụ của trang docs có mục **Motion**: theo máy, luôn chạy (Mềm), luôn chạy (Sống động). Chủ dự án dùng mục này để xem qua Remote Desktop.
- Sửa Theming ("Reduced motion"), Accessibility, Getting started và docs của các component đổi.
- Changeset `minor` → `0.9.0`, nói rõ: mặc định đã có chuyển động, hai token cũ đổi giá trị, cách giữ thời lượng cũ.

## 7. Tiêu chí hoàn thành

1. Mỗi thao tác trong trang mẫu có bản tương ứng trong thư viện, đúng thông số của mức đang chọn, trừ hai chỗ đã nói ở §1: chiều cao khung tab và thẻ số liệu nhún.
2. Không ảnh chuẩn nào đổi; mọi check của CI xanh ở ba engine.
3. Chế độ giảm chuyển động giống hệt `0.8.0`.
4. Với `data-flg-motion-always`, chủ dự án thấy chuyển động qua Remote Desktop.

## 8. Rủi ro

| Rủi ro | Xử lý |
|---|---|
| Bấm ra ngoài: có một khung hình không có gì giữa lúc trình duyệt ẩn popover và lúc bản sao hiện | Hiện trong `requestAnimationFrame` (đã thử, §3.3); một story đọc trạng thái ngay trước mỗi lần vẽ ở ba engine và đỏ khi có khung trống |
| Bản sao nằm cạnh phần tử thật làm lệch `:last-child` hay phép đếm con của ứng dụng trong khoảng 0,2 giây | Bản sao không chiếm chỗ trong bố cục. Docs ghi `[data-flg-leaving]` |
| Thời lượng dài hơn làm test phụ thuộc thời gian chập chờn trên máy CI chậm | Chờ theo trạng thái, không theo mili giây; story mới không so sánh mốc giờ |
| `List` và `Stat` thêm một phần client vào trang server | Đo bằng `size-limit` ở Plan C: Stat dưới 2 kB, List dưới 3 kB. Bản thử của Plan C: 1,1 kB và 2,8 kB; mức cũ của List là 2 kB, chủ dự án đồng ý nâng ngày 2027-01-01. Vượt mức thì đổi thành prop bật |
| Mềm vẫn chậm với người nhập liệu nhanh | Đóng luôn có hiệu lực ngay, bản sao không chặn con trỏ, nên thao tác kế tiếp không bao giờ phải chờ |
