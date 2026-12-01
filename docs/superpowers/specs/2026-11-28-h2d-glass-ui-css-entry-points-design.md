# h2d-glass-ui: CSS lõi và CSS riêng của DataGrid (thiết kế ngắn)

Ngày 2026-11-28, sau `0.5.0`. Một PR nhỏ, làm trước giai đoạn 7.

## Ý định

Chủ dự án hỏi: gói "all in one", sau này thêm component đặc thù thì app nào dùng cũng phải kéo cả phần không dùng; có nên tách gói không.

Claude đo trên `main` (`8f87c36`) bằng cách build vài app mẫu với Vite, React để ngoài (gzip):

| App chỉ dùng | JS lib thêm vào |
|---|---|
| Button | 1.5 KB |
| Button, Input, Field, Select, Checkbox, Dialog | 20.4 KB |
| AppShell, Nav, UserMenu, ThemeSwitch, SearchField | 27.4 KB |
| DataGrid | 112.6 KB |
| Toàn bộ lib | 138.1 KB |

- **JS đã tự bỏ phần không dùng.** Gói build ESM, mỗi module một file (`unbundle`), `sideEffects` chỉ có CSS. App không import DataGrid thì không có mã của nó. Tách thành nhiều gói npm không làm app nhẹ hơn, chỉ thêm việc phát hành.
- **CSS thì kéo cả.** `styles.css` là một file, 26.0 KB gzip, app nào cũng nạp hết. DataGrid chiếm khoảng 5–6 KB trong đó.

Chủ dự án chọn: giữ một gói. Tách CSS thành phần lõi và phần riêng của DataGrid. Component đặc thù về sau cũng có file CSS riêng như vậy. Kèm một kiểm tra trong CI để JS không kéo cả lib.

## Mục tiêu

- App không dùng DataGrid nạp `core.css` (khoảng 20.6 KB gzip) thay cho `styles.css`.
- App dùng DataGrid nạp `core.css` rồi `data-grid.css` (khoảng 6 KB gzip), kết quả y như `styles.css`.
- `styles.css` không đổi một byte nào về kết quả: app hiện có không phải làm gì.
- CI bắt được việc tree-shaking hỏng, ví dụ một import có side effect khiến app chỉ dùng Button kéo cả lib.
- Sau này thêm một component đặc thù có file CSS riêng chỉ cần thêm một dòng.

## Không làm

- Không tách thành nhiều gói npm.
- Không chia CSS theo từng component. Lý do: phải xếp đúng thứ tự giữa ~49 file, và tách `preferences.css` (300 selector, có luật phụ thuộc thứ tự) thành từng phần.
- Không để CSS tự đi theo JS (component tự import CSS). Lý do: phá vỡ app và test chạy lib trong Node không qua bundler.
- Không đổi giao diện, token hay class nào.

## Các cách đã cân nhắc

| Cách | Được | Mất | Kết quả |
|---|---|---|---|
| **A. Lõi + DataGrid riêng** | Nhỏ, an toàn, chỉ một quy tắc thứ tự (DataGrid sau lõi); áp lại được cho component đặc thù sau này | Chỉ bớt phần của DataGrid (~5.4 KB) | **Chủ dự án chọn** |
| B. Mỗi component một file | Bớt nhiều nhất (app chỉ Button còn ~3 KB) | Dự án vài ngày; app phải nạp đủ và đúng thứ tự các file phụ thuộc (DataGrid cần ~15 file); cần test giao diện cho từng cách nạp | Không chọn |
| C. CSS đi theo JS | Tự động, đúng thứ tự | Phá vỡ: Node không bundler lỗi `ERR_UNKNOWN_FILE_EXTENSION` khi import | Không chọn |
| D. Chỉ thêm kiểm tra CI | Không đổi gì cho app | Không bớt CSS | Không chọn |

## Thiết kế

### Hai file được suy ra từ `styles.css`, không chia lại nguồn

Nguồn CSS giữ nguyên (`src/styles/index.css` và các file nó import). Build tạo ba file từ cùng một lần bundle:

- **`dist/styles.css`:** như hôm nay.
- **`dist/data-grid.css`:** chỉ các luật kiểu (style rule) mà mọi selector trong danh sách của nó có một class bắt đầu bằng `flg-data-grid`. Giữ nguyên lớp bọc (`@layer`, `@media`, `@supports`, `@starting-style`) và thứ tự giữa chúng. Không có `@keyframes`, `@property` hay luật nào khác (chúng ở lõi). Mở đầu bằng câu khai báo thứ tự các layer như `styles.css`.
- **`dist/core.css`:** mọi thứ còn lại.

Mọi luật của `styles.css` có đúng một chỗ: hoặc ở `core.css` hoặc ở `data-grid.css`.

Lý do suy ra thay vì chia nguồn: luật tương phản và forced-colors của DataGrid nằm xen ba đoạn trong `preferences.css`. `data-grid.css` (component) ghi đè `table.css` cùng độ đặc hiệu. Chia nguồn sẽ đổi thứ tự trong `styles.css`. Suy ra thì `styles.css` giữ nguyên, và không ai phải nhớ đặt luật mới của DataGrid vào đúng file.

Spike của Claude (lightningcss 1.33, visitor `Rule.style`, script ở `.superpowers/after-phase-6/packaging/spike.cjs`):

- 336 luật chỉ của DataGrid, 1 152 luật khác, 0 danh sách selector trộn.
- `core.css` 20.6 KB gzip; `data-grid.css` 6.4 KB gzip, còn các khối rỗng và `@keyframes` cần dọn.
- Còn `--flg-data-grid-pin-*` (token trong theme) ở lõi: đúng, token thuộc theme.

**Danh sách component tách riêng** là một hằng ở một chỗ, ví dụ `SEPARATE = [{ file: 'data-grid.css', prefix: 'flg-data-grid' }]`. Một danh sách selector trộn (vừa có vừa không có tiền tố) ở lại lõi. Build in ra số luật của mỗi file.

**Thứ tự khi nạp `core.css` rồi `data-grid.css`:** luật của DataGrid đứng sau mọi luật lõi trong cùng layer. Trong `styles.css`, `floating.css` và một phần `preferences.css` đứng sau chúng. Kiểm chứng tương đương (dưới đây) là thứ quyết định cách này đúng. Nếu kiểm chứng thấy một khác biệt, luật gây ra nó ở lại lõi (thêm vào một danh sách ngoại lệ có ghi lý do), không sửa selector.

### Gói

- `package.json` `exports`: thêm `"./core.css": "./dist/core.css"`, `"./data-grid.css": "./dist/data-grid.css"`. `sideEffects` đã có `**/*.css`.
- `check:types` (attw): `--exclude-entrypoints` thêm hai file mới.
- Changeset `patch` (Claude chốt): thêm hai entry CSS, không đổi gì cũ.

### Kiểm tra

- **Tương đương trong trình duyệt:** test Playwright trong `tests/visual` (job visual, Chromium). Trên mỗi story DataGrid (cả trang docs), so `getComputedStyle` của mọi phần tử (kể cả popover mở trên top layer) giữa hai cách nạp: `styles.css`, và `core.css` + `data-grid.css`.
  - Chạy ở sáng và tối, ở mặc định, `prefers-contrast: more`, `forced-colors: active`.
  - Thêm một mẫu story không phải DataGrid (vài component có popup), so `styles.css` với `core.css` một mình.
  - Phải khác 0 chỗ.
  - Hai cách nạp thay stylesheet của lib trong khung Storybook bằng CSS do cùng hàm tách sinh ra, để job visual không cần build gói.
- **`check:dist-css`:**
  - Thứ tự layer đúng ở cả ba file.
  - `core.css` chứa mọi class trong `SHIPPED_CLASSES` trừ class `flg-data-grid*` và không có selector class `flg-data-grid*`.
  - `data-grid.css` chỉ có luật DataGrid.
- **size-limit (`.size-limit.json`):** thêm "JS (Button)" (`import { Button }` từ `dist/index.js`, đây là kiểm tra tree-shaking), "CSS (core.css)", "CSS (data-grid.css)". Giới hạn = số đo lần đầu + 10% như spec §7. Không đổi giới hạn của ba mục cũ: `scripts/record-size-limits.ts` hiện tính lại mọi mục, nên chỉ lấy số của mục mới.
- **Fixtures:** `fixtures/vite-app/src/grid-main.tsx` nạp `core.css` + `data-grid.css` thay cho `styles.css` (hai trang kia và Next giữ `styles.css`), để hai entry mới được một bundler thật phân giải.

### Docs

- `README.md` và `src/docs/GettingStarted.mdx`: mục CSS nói ba cách nạp.
  - `styles.css` vẫn là mặc định.
  - `core.css` cho app không dùng DataGrid.
  - Thêm `data-grid.css`, nạp sau `core.css`, khi dùng DataGrid.

  Kèm cỡ gzip.
- `DataGrid.mdx`: một dòng về `data-grid.css`.
- Quy tắc cho component đặc thù về sau ghi trong `CONTRIBUTING.md`:
  - Component cần thư viện ngoài nặng thì làm gói riêng.
  - Component đặc thù không cần thư viện ngoài thì vào gói chính, có file CSS riêng qua danh sách `SEPARATE`.

## Để lại cho người làm

- Tên và chỗ của hàm tách, ví dụ `scripts/lib/css-split.ts`, dùng chung cho `build-css.ts` và test tương đương.
- Cách dọn khối rỗng (lần chạy thứ hai của lightningcss hay visitor lúc rời khối).
- Cách thay stylesheet trong khung Storybook cho test tương đương.
- Những story không phải DataGrid trong mẫu, và cách liệt kê thuộc tính để so (mọi thuộc tính đã tính, hay bỏ những thuộc tính không bao giờ khác như `transition`).
