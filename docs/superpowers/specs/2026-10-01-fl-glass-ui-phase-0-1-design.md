# fl-glass-ui — Thiết kế giai đoạn 0 + 1

- **Ngày:** 2026-10-01
- **Trạng thái:** Chờ duyệt
- **Phạm vi spec này:** Giai đoạn 0 (nền móng) và giai đoạn 1 (control cơ bản). Các giai đoạn 2–4 có spec riêng khi tới lượt.

---

## 1. Bối cảnh và mục tiêu

`fl-glass-ui` là thư viện UI **open-source** cho **React + TypeScript**, phong cách **glassmorphism**, publish lên npm. Mục tiêu dài hạn là phủ đủ các control phổ biến (~40 component) qua 5 giai đoạn.

Vì là open-source, các yêu cầu sau là bắt buộc chứ không phải "nice to have":

- API ổn định, có versioning và changelog.
- **Hành vi accessibility đạt WCAG 2.2 AA**: semantic HTML, bàn phím, focus nhìn thấy được, ARIA, screen reader.
- **Màu sắc của theme mặc định tuân thủ tuyệt đối mockup đã duyệt.** Những điểm mà mockup chưa đạt WCAG AA về tương phản được liệt kê công khai (§4.9). Các điểm này được khắc phục khi người dùng bật `prefers-contrast: more` (§4.6).
- Bundle nhỏ, tree-shake được, chạy được với React Server Components (Next.js App Router).
- Có docs và trang demo công khai.

### Quyết định đã chốt

| Chủ đề | Quyết định |
|---|---|
| Framework | React + TypeScript |
| Hành vi & accessibility | **Tự viết**, không dùng thư viện headless (React Aria, Radix, Base UI) |
| Dependency | Cho phép tiện ích nhỏ không phải UI: `clsx` (giai đoạn 1), `@floating-ui/dom` (từ giai đoạn 2) |
| Styling | CSS thuần + CSS custom properties, phát hành dưới dạng file CSS |
| Phong cách | Light = **Acrylic tăng cường (C+)**, Dark = **Neon dịu (D1)**: một design system, hai mode, chung cấu trúc và họ màu nhấn |
| Mockup và WCAG | Khi giá trị trong mockup xung đột với ngưỡng tương phản WCAG, **theme mặc định giữ đúng mockup**. Tương phản AA được bảo đảm ở chế độ `prefers-contrast: more` |
| Tên package | `fl-glass-ui` (đã kiểm tra trống trên npm, kể cả các biến thể bỏ dấu câu) |
| Tổ chức repo | **Một package** + Storybook làm playground và docs công khai |
| Hosting | GitHub (Actions + Pages) |
| Giấy phép | MIT |

---

## 2. Lộ trình và phạm vi

| Giai đoạn | Nội dung |
|---|---|
| **0 — Nền móng** | Token & theme, `Surface`, primitives nội bộ, hạ tầng build/test/docs/release |
| **1 — Control cơ bản** | Button, IconButton, Field, Input, Textarea, Checkbox, RadioGroup + Radio, Switch, Card (+ phần con), Badge, Avatar, Divider, Spinner |
| 2 — Overlay & điều hướng | Dialog, Drawer, Popover, Tooltip, DropdownMenu, Select, Tabs, Accordion, Toast, Breadcrumb, Pagination |
| 3 — Input nâng cao | Combobox, Slider, NumberInput, SegmentedControl, TagInput, FileUpload, Calendar, DatePicker |
| 4 — Hiển thị dữ liệu & phản hồi | Table, Alert, Progress, Skeleton, Stepper, List |

**Ngoài phạm vi spec này:** mọi component của giai đoạn 2–4; Portal, focus trap, dismiss, roving tabindex, định vị popup, scroll lock, typeahead; hệ thống i18n; prop `size` cho Checkbox/Radio/Switch; Textarea tự giãn theo nội dung; trang docs/marketing riêng ngoài Storybook; package cho framework khác React.

---

## 3. Kiến trúc và đóng gói

### 3.1 Cấu trúc repo

Root của repo chính là package `fl-glass-ui`.

```
/
├─ src/
│  ├─ styles/                 # CSS thuần, tách khỏi TS để sau này tách package dễ
│  │  ├─ index.css            # khai báo thứ tự @layer, rồi @import toàn bộ → dist/styles.css
│  │  ├─ theme/
│  │  │  └─ values.ts        # NGUỒN DUY NHẤT của mọi token: token nền, theo theme, theo chế độ (§4.4)
│  │  ├─ generated/           # theme.css + simulate.css sinh từ values.ts (gitignore)
│  │  ├─ preferences.css      # forced-colors (phần không biểu diễn được bằng token)
│  │  ├─ utilities.css        # .flg-visually-hidden, focus ring dùng chung
│  │  ├─ surface.css
│  │  └─ components/          # button.css, input.css, checkbox.css, ...
│  ├─ internal/               # primitives nội bộ — KHÔNG export
│  ├─ components/
│  │  └─ <name>/              # <Name>.tsx, index.ts, <Name>.stories.tsx,
│  │                          # <Name>.test.tsx, <Name>.test-d.ts (nếu có)
│  ├─ docs/                   # trang MDX của Storybook (không phát hành)
│  └─ index.ts                # entry công khai duy nhất
├─ scripts/                   # contrast check, use-client check, ...
├─ tests/visual/             # visual regression (Playwright) + ảnh chuẩn
├─ fixtures/
│  ├─ vite-app/               # app kiểm thử cài từ tarball
│  └─ next-app/               # Next.js App Router, cài từ tarball
├─ .storybook/
├─ .github/workflows/
└─ docs/superpowers/specs/
```

### 3.2 Build

- **JS/TS:** build bằng **tsdown** → ESM, giữ nguyên cấu trúc module (`dist/components/button/Button.js`, …) để bundler của người dùng tree-shake được, kèm `.d.ts`.
- **`"use client"`:** chỉ các file component có hook, context hoặc event handler nội bộ mới mang directive (danh sách ở §6.2). Nếu tsdown không giữ directive khi build, thêm bước post-build chèn directive vào đầu đúng các file đó. Script kiểm tra ở §7 là tiêu chí nghiệm thu, cách làm nào cũng được miễn qua script.
- **CSS:** `src/styles/index.css` được build bằng **Lightning CSS** → `dist/styles.css`: gộp `@import`, minify, tự thêm `-webkit-backdrop-filter`, target theo browserslist ở §3.4. Code TS **không** import CSS.

### 3.3 `package.json` (các trường liên quan)

```json
{
  "name": "fl-glass-ui",
  "type": "module",
  "sideEffects": ["**/*.css"],
  "exports": {
    ".": { "types": "./dist/index.d.ts", "import": "./dist/index.js" },
    "./styles.css": "./dist/styles.css",
    "./package.json": "./package.json"
  },
  "files": ["dist"],
  "peerDependencies": {
    "react": "^18.3.0 || ^19.0.0",
    "react-dom": "^18.3.0 || ^19.0.0"
  },
  "dependencies": { "clsx": "^2.1.0" },
  "license": "MIT"
}
```

Chỉ phát hành ESM. Node từ 20.19 trở lên đã `require()` được ESM, nên người dùng CommonJS trên Node hiện đại vẫn dùng được.

### 3.4 Môi trường hỗ trợ

- **React** 18.3+ và 19. Component dùng `forwardRef` để chạy trên cả hai.
- **Trình duyệt** (browserslist): `last 2 Chrome versions, last 2 Edge versions, last 2 Firefox versions, last 2 Safari versions, Safari >= 16.4, iOS >= 16.4`.
  Mọi tính năng CSS được dùng (`backdrop-filter`, `:has()`, `@layer`, `:focus-visible`, `color-mix()`) đều có trên tập này. Mốc Safari nâng từ 16 lên **16.4** vì `color-mix()` (dùng cho nền của màu trạng thái) chỉ có từ 16.2, và 16.4 là bản ổn định đầu tiên đủ mọi tính năng trên.
- **Dev:** Node 24 LTS, pnpm 10, TypeScript bản ổn định mới nhất với `strict: true`.

### 3.5 Quy ước CSS

- **Tiền tố:** class `flg-*`, CSS variable `--flg-*`.
- **Biến thể:** dùng data-attribute: `data-variant`, `data-size`, `data-orientation`, `data-loading`, `data-invalid`, `data-disabled`.
- **Trạng thái của input gốc:** đọc bằng pseudo-class qua `:has()` (ví dụ `.flg-checkbox:has(> input:checked)`), không đồng bộ ra data-attribute.
- **Layer:** toàn bộ CSS nằm trong `@layer flg` với các layer con theo thứ tự `flg.tokens, flg.theme, flg.base, flg.components, flg.preferences`. CSS không nằm trong layer của người dùng luôn thắng, không cần `!important`.

---

## 4. Token và theme

### 4.1 Hai tầng token

- **Token nền** (cũng khai báo trong `theme/values.ts`, sinh vào layer `flg.tokens`): giống nhau ở mọi theme.
- **Token ngữ nghĩa** (khai báo trong `theme/values.ts`, sinh ra `generated/theme.css`): thay đổi theo theme. Đây là bề mặt tùy biến công khai. Người dùng vẫn ghi đè bằng CSS thuần như bình thường.

### 4.2 Token nền

Giá trị lấy từ mockup đã duyệt. Mockup được lưu trong repo làm **nguồn chuẩn về giao diện**:

- `docs/superpowers/specs/mockups/theme-pairing-v3.html`: Cặp 2 ("Sinh động", gồm light C+ và dark D1) là bản đã duyệt.
- `docs/superpowers/specs/mockups/a11y-adjustments.html`: cột "Mockup đã duyệt" cho thấy các trạng thái tắt (checkbox chưa chọn, radio, switch tắt) dựng từ token của mockup.
- `docs/superpowers/specs/mockups/plan-2-components.html` (duyệt ngày 2026-10-01): giao diện các component không có trong mockup gốc: Button ghost/danger và các size, IconButton, loading/disabled, Badge trạng thái, Avatar, Divider, Spinner, bố cục Card. Nút danger theo phương án B (token nền riêng `--flg-danger-fill`, chữ trắng ở cả hai theme).

Mở hai file này trong trình duyệt để xem. Cột "Nguồn" ở bảng dưới ghi rõ giá trị nào **không có trong mockup** và được suy ra.

| Nhóm | Token | Giá trị | Nguồn |
|---|---|---|---|
| Bo góc | `--flg-radius-xs` / `-md` / `-lg` / `-full` | 4px / 8px / 12px / 9999px | Mockup: ô checkbox / control / panel / badge |
| Khoảng cách | `--flg-space-1` … `-10` | thang 4px: 1=4, 2=8, 3=12, 4=16, 5=20, 6=24, 8=32, 10=40 | Ngoài mockup, dùng cho bố cục chung. Kích thước riêng của component theo bảng §4.2.1 |
| Font | `--flg-font-sans` | `system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif` | Mockup dùng `system-ui` |
| Cỡ chữ | `--flg-text-2xs` / `-xs` / `-sm` / `-md` | 10.5px / 11.5px / 12.5px / 15.5px | Mockup: badge / label và mô tả / chữ trong control và button / tiêu đề card |
| Độ đậm | `--flg-weight-regular` / `-medium` / `-semibold` | 400 / 500 / 600 | Mockup: chữ thường / label / tiêu đề, button, badge |
| Chiều cao control | `--flg-control-h-sm` / `-md` / `-lg` | 28px / 34px / 40px | `md` theo mockup. `sm` và `lg` là suy ra |
| Chuyển động | `--flg-duration-fast` / `-normal`, `--flg-ease`, `--flg-spinner-duration` | 120ms / 200ms, `cubic-bezier(.2, 0, 0, 1)`, 800ms | Ngoài mockup (mockup là ảnh tĩnh) |

#### 4.2.1 Kích thước component theo mockup

| Thành phần | Kích thước |
|---|---|
| Surface | bo `--flg-radius-lg`, không có padding |
| Card | như Surface, thêm padding 18px và khoảng cách 13px giữa các phần |
| Field | khoảng cách giữa label và control 5px |
| Input (`md`) | cao 34px, padding ngang 11px, bo 8px, chữ 12.5px |
| Button (`md`) | cao 34px, padding ngang 16px, bo 8px, chữ 12.5px / 600, khoảng cách giữa các nút 8px |
| Checkbox | ô 16×16px, bo 4px, dấu check 11px, cách nhãn 8px |
| Switch | track 36×20px, thumb 14px cách mép 3px |
| Badge | chữ 10.5px / 600, padding 3px 8px, bo `--flg-radius-full` |
| Radio | Mockup không vẽ. Suy ra từ token của mockup: ô tròn 16px, viền như checkbox, chấm trong cách viền 3px |

Các trạng thái mà mockup không vẽ (checkbox chưa chọn, radio, switch tắt) đều dùng **token của mockup**, như cột "Mockup đã duyệt" trên màn hình so sánh accessibility: viền `--flg-control-border`, track `--flg-control-track`, thumb trắng.

### 4.3 Token ngữ nghĩa

Giá trị **đúng như mockup**. Các token đánh dấu *(ngoài mockup)* là những chỗ mockup không thể hiện.

| Token | Light (C+) | Dark (D1) |
|---|---|---|
| `--flg-glass-tint` | `rgba(250,251,255,.70)` | `rgba(22,26,44,.62)` |
| `--flg-glass-tint-solid` *(ngoài mockup, cho fallback)* | `rgba(250,251,255,.94)` | `rgba(22,26,44,.94)` |
| `--flg-glass-blur` | `30px` | `24px` |
| `--flg-glass-saturate` | `120%` | `130%` |
| `--flg-glass-border` | `linear-gradient(135deg, rgba(68,102,242,.55), rgba(60,180,235,.35) 50%, rgba(255,255,255,.95))` | `linear-gradient(135deg, rgba(120,140,255,.45), rgba(80,200,255,.25), rgba(255,255,255,.06))` |
| `--flg-glass-noise` | SVG `feTurbulence` dạng data URI, opacity `.05` (đúng như mockup) | `none` (mockup dark không có vân nhiễu) |
| `--flg-glass-shadow` | `0 2px 4px rgba(0,0,0,.04), 0 12px 34px rgba(60,95,210,.18)` | `0 12px 40px rgba(0,0,0,.45)` |
| `--flg-text` | `#1f2433` | `#e6e9f5` |
| `--flg-text-muted` | `#4a5164` | `rgba(230,233,245,.68)` |
| `--flg-accent-start` | `#4466f2` | `#5b7cff` |
| `--flg-accent-end` | `#1676b0` | `#46b8f0` |
| `--flg-accent-gradient` | `linear-gradient(135deg, var(--flg-accent-start), var(--flg-accent-end))` | (giống light) |
| `--flg-accent-solid` (viền input khi focus, viền radio đã chọn) | `#4466f2` | `rgba(110,150,255,.75)` |
| `--flg-accent-text` (chữ Badge `accent`) | `#2f55d8` | `#a9bcff` |
| `--flg-accent-subtle` (nền Badge `accent`) | `linear-gradient(135deg, rgba(68,102,242,.14), rgba(22,118,176,.14))` | `rgba(110,140,255,.16)` |
| `--flg-on-accent` | `#ffffff` | `#ffffff` |
| `--flg-glow` (nút primary) | `0 4px 14px rgba(68,102,242,.35)` | `0 0 12px rgba(80,150,255,.28)` |
| `--flg-focus-ring` | `0 0 0 3px rgba(68,102,242,.18), 0 0 12px rgba(60,180,235,.28)` | `0 0 0 3px rgba(110,150,255,.18), 0 0 10px rgba(110,150,255,.18)` |
| `--flg-control-bg` | `rgba(255,255,255,.85)` | `rgba(255,255,255,.05)` |
| `--flg-control-bg-secondary` | `rgba(255,255,255,.70)` | `rgba(255,255,255,.06)` |
| `--flg-control-border` | `rgba(31,36,51,.14)` | `rgba(255,255,255,.11)` |
| `--flg-control-track` (switch tắt, nền Badge `neutral`) | `rgba(31,36,51,.12)` | `rgba(255,255,255,.10)` |
| `--flg-control-thumb` | `#ffffff` | `#ffffff` |
| `--flg-success` / `-warning` / `-danger` *(ngoài mockup)* | `#115934` / `#734200` / `#92222b` | `#bbf1d7` / `#fae0ad` / `#ffdbdd` |
| `--flg-danger-fill` *(ngoài mockup; nền nút danger, phương án B của mockup Plan 2)* | `#96232c` | `#c2343f` |
| `--flg-on-danger` *(ngoài mockup; chữ trên `--flg-danger-fill`)* | `#ffffff` | `#ffffff` |
| `--flg-status-bg-alpha` *(ngoài mockup)* | `12%` | `16%` |

Nền của màu trạng thái được tính bằng `color-mix(in srgb, var(--flg-success) var(--flg-status-bg-alpha), transparent)`, tương tự cho các màu khác. Màu trạng thái không có trong mockup nên được chọn để đạt tương phản AA.

### 4.4 Cơ chế theme

Token theo theme và theo chế độ được khai báo **một lần** trong `src/styles/theme/values.ts`. `scripts/build-theme.ts` sinh ra `src/styles/generated/theme.css` theo khung dưới đây. Cách này tránh phải chép tay cùng một bộ giá trị dark vào nhiều khối CSS:

```css
:root, [data-flg-theme="light"] { color-scheme: light; /* token light */ }
[data-flg-theme="dark"]          { color-scheme: dark;  /* token dark */ }
@media (prefers-color-scheme: dark) {
  :root:not([data-flg-theme]) { color-scheme: dark; /* token dark */ }
}
/* Token suy ra: khai báo lại trên MỌI gốc theme để var() được tính theo theme của chính phần tử đó */
:root, [data-flg-theme] {
  --flg-glass-filter: blur(var(--flg-glass-blur)) saturate(var(--flg-glass-saturate));
  --flg-accent-gradient: linear-gradient(135deg, var(--flg-accent-start), var(--flg-accent-end));
  --flg-focus-outline-color: transparent;
}
```

Token suy ra phải nằm trên selector `:root, [data-flg-theme]`. Lý do: custom property được kế thừa dưới dạng giá trị **đã tính xong**. Nếu chỉ khai báo trên `:root`, một sidebar `data-flg-theme="dark"` lồng trong trang sáng sẽ kế thừa độ blur và gradient của light.

- Không đặt attribute thì lib theo hệ điều hành.
- Attribute đặt được trên một phần giao diện, ví dụ một sidebar tối trong trang sáng. Token cascade xuống bình thường.
- Tên `data-flg-theme` để tránh đụng `data-theme` của app người dùng. Với next-themes: `attribute="data-flg-theme"`.
- Giai đoạn 1 không có `ThemeProvider` hay hook JS cho theme.

### 4.5 Cách dựng lớp kính (`.flg-surface`)

Dựng **đúng kỹ thuật của mockup**:

```css
.flg-surface {
  border: 1px solid transparent;
  border-radius: var(--flg-radius-lg);
  background-image:
    var(--flg-glass-noise),
    linear-gradient(var(--flg-glass-tint), var(--flg-glass-tint)),
    var(--flg-glass-border);
  background-origin: padding-box, padding-box, border-box;
  background-clip: padding-box, padding-box, border-box;
  backdrop-filter: var(--flg-glass-filter);
  box-shadow: var(--flg-glass-shadow);
}
```

Vì tint bán trong suốt, gradient của viền ánh nhẹ vào lòng panel. Hiệu ứng này có trong mockup đã duyệt nên được giữ nguyên.

**Quy tắc hiệu năng:** chỉ `Surface` và `Card` (về sau thêm overlay) được dùng `backdrop-filter`. Control đặt bên trong chỉ có nền bán trong suốt (`--flg-control-bg`), **không** tự blur.

### 4.6 Fallback và tùy chọn người dùng

Mọi chế độ dưới đây, **trừ `forced-colors`**, chỉ là các khối ghi đè token, sinh từ `values.ts` vào `generated/theme.css` với selector `:root, [data-flg-theme]` (hoặc selector theo theme) và nằm trong layer `flg.preferences`. Riêng `forced-colors` được viết tay trong `preferences.css`, vì cần dùng màu hệ thống thay cho token.

| Điều kiện | Hành vi |
|---|---|
| `@supports not ((backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)))` | `--flg-glass-tint: var(--flg-glass-tint-solid)`, `--flg-glass-filter: none` |
| `@media (prefers-reduced-transparency: reduce)` | Như trên |
| `@media (prefers-contrast: more)` | **Bộ giá trị đạt WCAG AA**, xem bên dưới |
| `@media (forced-colors: active)` | Dùng màu hệ thống (`Canvas`, `CanvasText`, `ButtonText`, `Highlight`, `GrayText`); giữ viền 1px cho mọi control; bỏ background-image |
| `@media (prefers-reduced-motion: reduce)` | `--flg-duration-fast` và `--flg-duration-normal` về `0ms`. `--flg-spinner-duration` từ `800ms` lên `2400ms`: spinner **vẫn quay nhưng chậm hơn** (bỏ hẳn chuyển động thì spinner mất ý nghĩa) |

**Bộ giá trị cho `prefers-contrast: more`** *(ngoài mockup; chỉ có hiệu lực khi người dùng bật tùy chọn tăng tương phản trong hệ điều hành)*:

| Token / hành vi | Light | Dark |
|---|---|---|
| Bề mặt | tint đục `rgb(250,251,255)`, bỏ blur, noise, gradient viền; viền 1px `--flg-text` | tint đục `rgb(22,26,44)`, còn lại giống light |
| `--flg-control-border` | `rgba(31,36,51,.50)` | `rgba(255,255,255,.36)` |
| `--flg-text-muted` | `#4a5164` | `#c4c9da` |
| Focus | `outline: 2px solid #3554d1`, `outline-offset: 2px`, bỏ glow | `outline: 2px solid #8ea6ff`, `outline-offset: 2px`, bỏ glow |
| Màu nhấn (nút primary, checkbox đã chọn, switch bật, chấm radio) | nền đặc `#3554d1`, chữ và dấu check `#ffffff` | nền đặc `#8ea6ff`, chữ và dấu check `#0b1020` |
| `--flg-glow` | `none` | `none` |

Tint ở chế độ này đục hoàn toàn, nên màu bề mặt không phụ thuộc vào thứ nằm phía sau, và script tương phản (§4.8) đo đúng màu đó.

Docs đưa đúng bộ giá trị này thành **đoạn CSS ghi đè token** để ai cần đạt AA ở chế độ mặc định có thể dán vào và dùng ngay.

### 4.7 Focus ring

Áp dụng cho mọi control khi `:focus-visible`, **đúng như mockup**:

```css
outline: 2px solid var(--flg-focus-outline-color);  /* mặc định transparent: vô hình, nhưng hiện ra ở forced-colors */
outline-offset: 2px;
box-shadow: var(--flg-focus-ring);
```

- `Input` và `Textarea`: phần tử bọc ngoài đổi `border-color` sang `--flg-accent-solid` và nhận `--flg-focus-ring`, qua `:has(> input:focus-visible)` (mockup). Khi control đang lỗi (`data-invalid`), viền giữ màu `--flg-danger` để lỗi vẫn hiện trong lúc người dùng sửa, nên dấu hiệu focus khi đó chỉ còn `--flg-focus-ring` (chủ dự án chốt ngày 2026-10-02; xem §4.9 điểm 2).
- `Checkbox`, `Radio`, `Switch`: ring đặt lên phần hình ảnh (ô, chấm tròn, track), qua `:has(> input:focus-visible)`.
- `outline` trong suốt không làm thay đổi giao diện. Nó chỉ có tác dụng ở `forced-colors`, nơi `box-shadow` bị trình duyệt bỏ đi; thiếu nó thì focus sẽ biến mất hoàn toàn trong chế độ High Contrast của Windows.

### 4.8 Nền tham chiếu cho kiểm tra tương phản

Mỗi theme có một bộ nền tham chiếu. Script dựng bề mặt đúng như `.flg-surface` (§4.5): gradient viền `--flg-glass-border` được vẽ dưới toàn bộ khung (`background-clip: border-box`), lớp tint phủ lên trên. Màu chữ được kiểm tra trên **lớp tint phủ lên gradient viền, trên từng nền**. Gradient viền được thử lần lượt theo từng điểm màu, lấy điểm cho kết quả xấu nhất. Để chọn trường hợp xấu nhất, script bỏ qua blur và noise, coi nền như một màu đặc.

- **Light:** `#ffffff`, `#c3cfe2`, `#8a8a8a`, `#7ea6ff`, `#ff5fa2`
- **Dark:** `#000000`, `#0f1220`, `#3a3a3a`, `#4a5bdc`, `#2fa8d8`

Bộ nền này cũng được dùng trong toolbar Storybook và được ghi trong docs.

### 4.9 Các điểm chưa đạt WCAG AA (đã biết, công khai)

Đây là hệ quả của quyết định giữ đúng mockup. Số liệu đo trên giá trị mockup với các nền ở §4.8, lấy giá trị **thấp nhất**. Từ giai đoạn 2, mỗi cặp được đo cả trên kính thường lẫn trên panel của Dialog/Drawer, nằm trên nền đã phủ lớp tối (spec giai đoạn 2, §4.4):

| # | Điểm | Light | Dark | Ngưỡng | Tiêu chí WCAG |
|---|---|---|---|---|---|
| 1 | Viền control (input, khung của TimePicker (giai đoạn 7, Plan A), khung của DateTimePicker (giai đoạn 7, Plan B), khung của DateRangePicker và viền chip khoảng có sẵn của nó (giai đoạn 7, Plan C), khung của MonthPicker (giai đoạn 7, Plan C), ô checkbox, radio, switch tắt, và Input, Select của hàng lọc ở DataGrid, cùng khung ô tìm của popover lọc ở header (phát hiện khi lập Plan D)) so với nền | 1.28:1 | 1.31:1 | 3:1 | 1.4.11 |
| 2 | Focus ring của Button, IconButton, Checkbox, Radio, Switch, và của Input/Textarea đang lỗi (viền giữ màu danger khi focus), và nút của bước Stepper, và hàng của List, và nút sắp xếp cùng khung cuộn của Table, và nút sắp xếp, nút ⋮ của menu cột, nút phễu của lọc ở header (phát hiện khi lập Plan D), nút chọn cột, nút xuất CSV (phát hiện khi lập Plan G), nút của thanh phân trang, nút toán tử của ô lọc (phát hiện khi lập Plan D), nút "Clear filter" của grid trống do lọc, nút "Clear filter" và công tắc của thanh bộ lọc (phát hiện khi lập Plan D), nút của chip trong thanh nhóm, nút mở chi tiết và tay nắm của dòng (giai đoạn 6, Plan E), nút Sửa, Xoá, Hoàn tác, ✓ và ✕ của cột thao tác cùng nút "Bỏ thay đổi" và "Lưu thay đổi" của thanh lưu, mà vòng focus của chúng còn được đo trên nền của thanh (giai đoạn 6, Plan F; phát hiện khi review cuối Plan F) và ô chọn của cột chọn dòng ở DataGrid, và liên kết của AppShellBrand cùng skip link của AppShell, và mục cùng nút nhóm của Nav, và nút xoá của SearchField, và nút của UserMenu, và vòng focus trên dòng bàn phím của cột giờ ở DateTimePicker (giai đoạn 7, Plan B), và vòng focus trên dòng bàn phím của cột khoảng có sẵn ở DateRangePicker khi cột có focus bàn phím, và trên chip khoảng có sẵn của nó, và trên ô tháng của MonthPicker (giai đoạn 7, Plan C) | 1.20:1 / 1.18:1 | 1.23:1 / 1.19:1 | 3:1 | 1.4.11 |
| 3 | Viền Input/Textarea khi focus (control không lỗi), và khung của ô DataGrid đang giữ focus trong một trình sửa (giai đoạn 6, Plan F), và vạch nhấn 2px dưới ô của DateRangePicker mà lần bấm lịch tới đặt (giai đoạn 7, Plan C), trên màu `--flg-control-bg` | đạt (4.45:1) | 2.06:1 | 3:1 | 1.4.11 |
| 4 | Chữ trắng trên nút primary và dấu check trắng trên màu nhấn; phím `Kbd` trên nút primary (giai đoạn 6, cùng chữ trắng); chữ trắng của ô tháng đang chọn ở MonthPicker (giai đoạn 7, Plan C) | đạt (4.74:1) | 3.63:1 ở đầu `#5b7cff`, 2.24:1 ở đầu `#46b8f0` | 4.5:1 (chữ), 3:1 (dấu check) | 1.4.3, 1.4.11 |
| 5 | Màu nhấn của trạng thái đã chọn (checkbox, chấm radio, switch bật) và vạch dưới tab `underline` đang chọn, so với nền; thanh của bước đã xong (Stepper `bars`); ô tháng đang chọn của MonthPicker, so với nền bề mặt (giai đoạn 7, Plan C) | đạt (3.04:1) | 2.26:1 | 3:1 | 1.4.11 |
| 6 | `--flg-text-muted` trên nền tham chiếu sáng nhất, và chữ `--flg-text-muted` của option Combobox khi đang lọc cùng dòng trạng thái, và chữ hàng thứ của Calendar, chữ hàng thứ của cả hai tháng ở Calendar hai tháng (giai đoạn 7, Plan C), chữ AM/PM của giờ trong danh sách của TimePicker (giai đoạn 7, Plan A), chữ AM/PM của giờ trong cột giờ ở DateTimePicker (giai đoạn 7, Plan B), và giá trị của Progress `thin`; ở Stepper: số, tên và mô tả của bước chưa tới, mô tả của mọi bước, dòng "Step N" của bước chưa tới; ở List: mô tả và chữ ở ô cuối của hàng; ở Table `striped` và `minimal`: tiêu đề cột và icon của cột chưa sắp; ở AppShell: chữ của footer; ở DataGrid: số đếm của thanh phân trang, dòng gợi ý của form (phát hiện khi lập Plan F), icon ổ khoá trong popover chọn cột, dòng "(Blanks)" của danh sách ở lọc ở header (phát hiện khi lập Plan D); ở Nav: tiêu đề mục, tiêu đề flyout của nhóm ở rail và số đếm trần của `bar`; ở UserMenu: dòng phụ ở đầu menu; ở bảng thông báo (công thức): thời gian của thông báo | đạt (5.08:1) | 4.10:1 (nền `#2fa8d8`) | 4.5:1 | 1.4.3 |
| 7 | Chữ `--flg-accent-text` trên nền `--flg-accent-subtle`: Badge `accent`, tab `pill` đang chọn, trang hiện tại của Pagination; tiêu đề bước hiện tại của Stepper `compact`, tiêu đề hàng hiện tại của List, chữ và icon của mục đang chọn Nav `pill`; chữ và dấu ✓ của khoảng có sẵn đang chọn ở DateRangePicker, trong cột và trên chip (giai đoạn 7, Plan C) | 3.40:1 (trên lớp phủ) | 3.76:1 | 4.5:1 | 1.4.3 |
| 8 | Nền `--flg-accent-subtle` so với nền panel hoặc bề mặt: item menu (hoặc option của Select) đang được trỏ, dòng bàn phím của danh sách giờ ở TimePicker (giai đoạn 7, Plan A), dòng bàn phím của cột giờ ở DateTimePicker (giai đoạn 7, Plan B), dòng bàn phím của cột khoảng có sẵn ở DateRangePicker, nền của khoảng có sẵn đang chọn và của chip đang chọn (giai đoạn 7, Plan C), tab `pill` đang chọn, trang hiện tại của Pagination; viên thuốc của bước hiện tại (Stepper `compact`), nền hàng hiện tại của List, nền mục đang chọn của Nav `pill` | 1.15:1 | 1.18:1 | 3:1 | 1.4.11 |
| 9 | Icon, phím tắt và chevron (`--flg-text-muted`) trên item menu (hoặc option của Select) đang được trỏ, kể cả icon ở cuối mục của `ThemeMenuGroup`; chữ AM/PM trên dòng bàn phím của danh sách giờ ở TimePicker (giai đoạn 7, Plan A), chữ AM/PM trên dòng bàn phím của cột giờ ở DateTimePicker (giai đoạn 7, Plan B); dòng gợi ý của vùng thả FileUpload khi đang kéo; mô tả của bước hiện tại trong viên thuốc (Stepper `compact`), mô tả và chữ ở ô cuối của hàng hiện tại List; chữ mờ trên hàng đã chọn của Table và DataGrid | 4.37:1 | 3.60:1 | 4.5:1 (phím tắt), 3:1 (icon) | 1.4.3, 1.4.11 |
| 10 | Chữ `--flg-danger` trên item `danger` đang được trỏ (nền danger 16%); tiêu đề và mô tả của bước lỗi trong viên thuốc (Stepper `compact`) | 4.24:1 | đạt (4.57:1) | 4.5:1 | 1.4.3 |
| 11 | Ô checkbox đã chọn (màu nhấn) trên option đang được trỏ của Select chọn nhiều, so với nền `--flg-accent-subtle` của hàng | 2.61:1 | 1.91:1 | 3:1 | 1.4.11 |
| 12 | Chữ `--flg-text-muted` của tab `segmented` trên rãnh `--flg-control-track`; mô tả của hàng List bấm được, và mô tả của bước Stepper bấm được, và chữ mờ trên hàng của Table và DataGrid, khi hover (`inset`, `plain`; `cards` ở dark), và chữ AM/PM trên dòng đang rê chuột của danh sách giờ ở TimePicker (giai đoạn 7, Plan A), và chữ AM/PM trên dòng đang rê chuột của cột giờ ở DateTimePicker (giai đoạn 7, Plan B), và số đếm trần của Nav `bar` khi hover | 4.10:1 | 3.36:1 | 4.5:1 | 1.4.3 |
| 13 | Tab `segmented` đang chọn (nền `--flg-control-bg`) so với rãnh | 1.24:1 | 1.12:1 | 3:1 | 1.4.11 |
| 14 | Icon và vạch của toast `info` (`--flg-accent-solid`) so với nền; viền 2px của dấu tròn bước hiện tại (Stepper `circles`); viền 1.5px của hàng hiện tại (List `cards`); vạch 3px của mục đang chọn ở rail (Nav `bar`); chấm chưa đọc trong bảng thông báo (công thức); đường dẫn 2px của `DataGrid` khi đổi độ rộng cột và vạch thả 3px khi kéo đổi thứ tự cột và dòng (giai đoạn 6, Plan C và Plan E); viền khay của thanh nhóm và vạch 3px chỉ chỗ thả khi tiêu đề hay chip kéo qua (giai đoạn 6, Plan E); viền chip khoảng có sẵn đang chọn ở DateRangePicker (giai đoạn 7, Plan C); viền trong 1px của ô tháng hiện tại ở MonthPicker (giai đoạn 7, Plan C) | đạt (3.04:1) | 2.29:1 | 3:1 | 1.4.11 |
| 15 | Chấm vạch chia của Slider (`--flg-slider-tick`, 70% `--flg-text-muted`) so với nền | 2.88:1 | 2.82:1 | 3:1 | 1.4.11 |
| 16 | Rãnh của Slider và của Progress (`--flg-control-track`) so với nền; thanh của bước chưa tới (Stepper `bars`) | 1.23:1 | 1.30:1 | 3:1 | 1.4.11 |
| 17 | Núm của Slider (`--flg-control-thumb`) so với rãnh và với phần đã chọn | 1.29:1 | 2.24:1 | 3:1 | 1.4.11 |
| 18 | Số của ngày thuộc tháng khác trong Calendar (`--flg-text-muted`, `opacity: .5`) trên bề mặt | 2.04:1 | 2.14:1 | 4.5:1 | 1.4.3 |
| 19 | Viền đứt nét của vùng thả FileUpload (`--flg-dropzone-border`, 45% `--flg-text-muted`) so với nền | 1.89:1 | 1.99:1 | 3:1 | 1.4.11 |
| 20 | Chữ `--flg-accent-text` của nút chọn tệp trên nền vùng thả `--flg-control-bg-secondary`; số thứ tự cấp sắp xếp ở tiêu đề của DataGrid `lined`; nút "Clear filter" của thanh bộ lọc của DataGrid (phát hiện khi lập Plan D) | đạt (5.42:1) | 3.79:1 | 4.5:1 | 1.4.3 |
| 21 | Cỡ tệp (`--flg-text-muted`) trên nền dòng tệp `--flg-control-bg` của FileUpload; mô tả của Alert `plain` | đạt (7.44:1) | 3.71:1 | 4.5:1 | 1.4.3 |
| 22 | Dòng gợi ý (`--flg-text-muted`) trên nền vùng thả `--flg-control-bg-secondary` của FileUpload; mô tả của Alert `stripe`; tiêu đề cột của Table `lined` và của DataGrid `lined`; chữ "và" (`labels.and`) của thanh bộ lọc của DataGrid (phát hiện khi lập Plan D); nhãn "Group by" (`labels.groupBy`) và dòng gợi ý của thanh nhóm của DataGrid (giai đoạn 6, Plan E) | đạt (6.98:1) | 3.64:1 | 4.5:1 | 1.4.3 |
| 23 | Icon và vạch `info` (`--flg-accent-solid`) của Alert so với nền của Alert | đạt (4.18:1 `stripe`, 3.60:1 `tinted`, 3.62:1 `plain`) | 2.02:1 `stripe`, 1.84:1 `tinted`, 1.88:1 `plain` | 3:1 | 1.4.11 |
| 24 | Tiêu đề của Alert `tinted` (màu trạng thái; `--flg-accent-text` cho `info`) trên nền nhuộm | đạt (4.68:1) | 3.37:1 | 4.5:1 | 1.4.3 |
| 25 | Mô tả `--flg-text` của Alert `tinted` trên nền nhuộm | đạt (11.14:1) | 4.16:1 | 4.5:1 | 1.4.3 |
| 26 | Chữ `--flg-accent-text` trên `--flg-control-bg`: tiêu đề Alert `plain` `info`; số của bước hiện tại, Stepper `circles` và `compact` | đạt (5.78:1 Alert, 5.67:1 Stepper) | 3.90:1 Alert, 3.33:1 Stepper | 4.5:1 | 1.4.3 |
| 27 | Phần đã chạy của Progress `thin` và `inline` (các điểm của `--flg-accent-gradient`, `--flg-success`, `--flg-danger`) so với rãnh `--flg-control-track`; nửa đã chạy của thanh bước hiện tại (Stepper `bars`) | 2.45:1 | 1.74:1 | 3:1 | 1.4.11 |
| 28 | Phần đã chạy của Progress `glow`, kể cả lớp ánh sáng trắng 24% ở nửa trên, so với rãnh | 1.62:1 | 1.74:1 | 3:1 | 1.4.11 |
| 29 | Chữ `--flg-accent-text` trên bề mặt: giá trị của Progress `glow`; dòng "Step N" của bước xong và bước hiện tại (Stepper `bars`); nhãn của nhóm chứa trang hiện tại (Nav `pill`); nút "Mark all as read" của bảng thông báo (công thức) | 3.95:1 | 4.44:1 | 4.5:1 | 1.4.3 |
| 30 | Vòng của bước chưa tới (`--flg-stepper-ring`, 65% `--flg-text-muted`) so với nền: Stepper `circles` và `compact` | 2.63:1 | 2.63:1 | 3:1 | 1.4.11 |
| 31 | Vạch `--flg-accent-solid` trên nền nhấn nhạt `--flg-selected-bg`: viền 2px của dấu tròn bước hiện tại, Stepper `compact`; vạch 3px của hàng hiện tại, List `inset` | 2.61:1 | 2.01:1 | 3:1 | 1.4.11 |
| 32 | Chữ của Badge trên hàng đang hover (`--flg-control-track`): Table và DataGrid (cả ba variant); Badge ở ô cuối của hàng List bấm được; số đếm `Badge` của mục Nav `pill` | 2.80:1 `accent` (trạng thái 3.69:1) | 3.03:1 `accent` (trạng thái 3.67:1, `neutral` 4.15:1) | 4.5:1 | 1.4.3 |
| 33 | Chữ trên hàng lẻ của Table `striped` (`--flg-control-track` pha 50%): chữ mờ `--flg-text-muted`; chữ của Badge (cả DataGrid `striped`) | đạt (4.57:1) chữ mờ; Badge 3.09:1 `accent` (trạng thái 4.09:1) | chữ mờ 3.71:1; Badge 3.37:1 `accent` (trạng thái 4.08:1) | 4.5:1 | 1.4.3 |
| 34 | Chữ của Badge trên hàng đã chọn của Table và DataGrid (`--flg-accent-subtle`) | 2.97:1 `accent` (trạng thái 3.91:1) | 3.27:1 `accent` (trạng thái 3.98:1) | 4.5:1 | 1.4.3 |
| 35 | Vạch 3px `--flg-accent-solid` của mục đang chọn, Nav `bar` (N2), trên nền nhuộm 18% `--flg-accent-solid` của mục | 2.52:1 | 2.03:1 | 3:1 | 1.4.11 |
| 36 | Chữ `--flg-text-muted` của phím gợi ý (`⌘K`) trên nền `--flg-control-bg-secondary`: trong ô SearchField, trong tooltip của SearchField thu gọn | đạt (7.15:1) | 3.31:1 (ô), 3.76:1 (tooltip) | 4.5:1 | 1.4.3 |
| 37 | Chữ `--flg-text-muted` của `Kbd` trên nền `--flg-control-bg-secondary`: trong câu chữ, trong menu, trên mục menu đang được trỏ, trên nút `secondary`, trong tooltip; trên mục `danger` đang có focus chữ mang màu của mục (phát hiện khi review cuối Plan A; chủ dự án chọn phương án B ngày 2026-11-13) | đạt (6.71:1) | 3.23:1 | 4.5:1 | 1.4.3 |
| 38 | Khung 2px `--flg-accent-solid` của ô có focus trong `DataGrid` so với ô: trên kính, trên dòng hover (`--flg-control-track`) và trên dòng đã chọn (`--flg-accent-subtle`); tiêu đề cột có focus cùng khung (giai đoạn 6, Plan B) | 2.45:1 | 1.86:1 | 3:1 | 1.4.11 |
| 39 | Vạch mảnh giữa các tiêu đề cột của `DataGrid`, nơi kéo để đổi độ rộng (`--flg-column-resize-line`, 60% `--flg-text-muted`), và vạch 3px `--flg-accent-solid` mà con trỏ biến nó thành, so với nền tiêu đề đặc của header dính (giai đoạn 6, Plan C; phát hiện khi lập Plan C: số 2.78 và 2.02 đã duyệt đo trên tiêu đề kính của mockup, còn tiêu đề của grid luôn đặc) | 2.89:1 | đạt (3.27:1) | 3:1 | 1.4.11 |
| 40 | Chữ `--flg-text-muted` của hàng nhóm `DataGrid` (tên cột, số dòng, "Total:" của tổng nhóm và "(continued)") trên dải của nó (`--flg-control-track` pha 75% ở cấp 1, 35% từ cấp 2; giai đoạn 6, Plan E, mockup R1); giá trị của nhóm là `--flg-text` đậm và đạt | 4.33:1 | 3.53:1 | 4.5:1 | 1.4.3 |
| 41 | Khung nét đứt 1.5px `--flg-accent-solid` của ô đã sửa trong `DataGrid` ở chế độ `batch`, so với nền accent 12% mà ô đó có (giai đoạn 6, Plan F, mockup E2) | 2.69:1 | 2.11:1 | 3:1 | 1.4.11 |
| 42 | Chữ trên nền accent 12% của dòng mới và ô đã sửa trong `DataGrid`: chữ "+ (new)" của dòng mới (`--flg-accent-text` và `--flg-text-muted`: 3.49:1 light, 3.78:1 dark) và chữ của Badge (năm kiểu: 3.04:1 light, 3.44:1 dark); ghi số thấp nhất (giai đoạn 6, Plan F, mockup E2) | 3.04:1 | 3.44:1 | 4.5:1 | 1.4.3 |
| 43 | Dòng chờ xoá của `DataGrid`, đã gạch ngang: chữ `--flg-text-muted` (3.97:1 light, 3.16:1 dark) và chữ của Badge (2.71:1 light, 2.83:1 dark) trên `--flg-highlight-danger-bg`; ghi số thấp nhất (giai đoạn 6, Plan F, mockup E2) | 2.71:1 | 2.83:1 | 4.5:1 | 1.4.3 |

Các số được **làm tròn xuống** 2 chữ số thập phân, và là đúng các giá trị mà script tương phản ghi nhận làm mốc. Điểm 7 được phát hiện khi chạy thử script trong lúc lập kế hoạch. Điểm 8–10 là item đang được trỏ theo mockup menu A (giai đoạn 2, Plan B). Điểm 11 là ô checkbox theo mockup M1 (giai đoạn 2, Plan C), được đo từ khi review Plan C. Điểm 14 là icon `info` của toast theo mockup toast S2 (giai đoạn 2, Plan E1). Điểm 6 còn là chữ mờ của option Combobox đang lọc và dòng trạng thái (giai đoạn 3, Plan B) và chữ hàng thứ của Calendar (giai đoạn 3, Plan C): cùng cặp màu, nên cùng số đo. Điểm 18 là ngày của tháng khác theo mockup K1 (giai đoạn 3, Plan C), nửa độ mờ nên thấp hơn hẳn chữ mờ thường. Điểm 15–17 là chấm vạch, rãnh và núm của Slider theo mockup S3 (giai đoạn 3, Plan A). Điểm 19–22 là viền vùng thả, nút chọn tệp, cỡ tệp và dòng gợi ý của FileUpload theo mockup F1 (giai đoạn 3, Plan D); dòng gợi ý khi đang kéo (chữ mờ trên nền nhấn) cùng cặp màu với điểm 9, nên được ghi ở điểm 9 (phát hiện khi review cuối Plan D). Light của điểm 2 (trước là 1.21:1) và điểm 7 (trước là 3.53:1) giảm khi đo trên lớp phủ. Cũng vì lớp phủ, chủ dự án quyết định ngày 2026-10-06 làm đậm 3% ba màu trạng thái ngoài mockup của light (`success`, `warning`, `danger`), để chữ Badge trạng thái vẫn đạt 4.5:1 trong Dialog.

Điểm 23–26 là Alert theo mockup A1–A3 (giai đoạn 4, Plan A): icon và vạch `info`, tiêu đề và mô tả của `tinted`, tiêu đề của `plain`; mô tả của `plain` và `stripe` cùng cặp màu với điểm 21 và 22 nên được ghi ở đó. Số của điểm 23–26 là thấp nhất trong bốn trạng thái (`info`, `success`, `warning`, `error`).

Điểm 27–29 là Progress theo mockup P1–P3 (giai đoạn 4, Plan A): phần đã chạy so với rãnh (điểm 27 cho `thin` và `inline`, điểm 28 cho `glow` có thêm lớp ánh sáng), và giá trị của `glow` (điểm 29). Số của điểm 27 và 28 là thấp nhất trong các điểm màu của phần đã chạy (gradient nhấn, `success`, `danger`) và trên mọi nền tham chiếu. Giá trị của `thin` là chữ `--flg-text-muted` trên bề mặt, cùng cặp màu với điểm 6, và rãnh của Progress cùng cặp màu với điểm 16, nên được ghi ở đó. Ở `prefers-contrast: more` rãnh có viền và `glow` bỏ ánh sáng, nên cả ba điểm đều đạt.

Điểm 30–31 là Stepper và List theo mockup St1–St3 và L1–L3 (giai đoạn 4, Plan B): vòng của bước chưa tới (điểm 30, `circles` và `compact`) và viền dấu tròn của bước hiện tại trên viên thuốc của `compact`, cùng vạch 3px của hàng hiện tại List `inset` trên nền hàng (điểm 31, cùng cặp màu nên cùng số đo). Số của bước hiện tại (`--flg-accent-text` trên `--flg-control-bg`, và trên dấu tròn trong viên thuốc) cùng cặp màu với điểm 26 nên được ghi ở đó; dấu ✓ của bước đã xong đạt (3.40 light, 3.59 dark), nên không phải ngoại lệ. Các vị trí khác của Stepper cùng cặp màu với các điểm 2, 5, 6, 7, 8, 9, 10, 14, 16, 27 và 29, nên được ghi ở đó. Ở `prefers-contrast: more` vòng thành màu đặc, thanh chưa tới có viền và viên thuốc của bước hiện tại là màu nhấn đặc, nên cả hai điểm đều đạt. Các vị trí khác của List cùng cặp màu với các điểm 2 (vòng focus vẽ trên hàng), 6 (mô tả và chữ ở ô cuối), 7 và 8 (tiêu đề và nền của hàng hiện tại), 9 (mô tả và chữ ở ô cuối của hàng hiện tại), 12 (mô tả của hàng bấm được khi hover) và 14 (viền 1.5px của `cards`), nên được ghi ở đó. Ở `prefers-contrast: more` hàng hiện tại là màu nhấn đặc, mọi chữ trong hàng và vạch của `inset` lấy `--flg-selected-text`, và hàng không đổi nền khi hover, nên điểm 31 đạt.

Điểm 32–34 là chữ trên nền hàng của Table theo mockup T1–T3 (giai đoạn 4, Plan C), thêm khi đọc soát spec giai đoạn 4: Badge trên hàng đang hover (điểm 32, cả ba variant, kèm Badge ở ô cuối của hàng List bấm được, cùng nền `--flg-control-track`), chữ trên hàng lẻ của `striped` (điểm 33: chữ mờ và Badge) và Badge trên hàng đã chọn (điểm 34). Số là thấp nhất trong năm variant Badge, mỗi cái trên nền của chính nó đặt lên nền hàng; Badge `accent` thấp nhất vì nó là lớp nhuộm nhấn thứ hai. Chữ `--flg-text` trên cả ba nền hàng đạt (8.01:1 light, 5.23:1 dark), nên không phải ngoại lệ. Các vị trí khác của Table cùng cặp màu với các điểm 2 (vòng focus của nút sắp xếp và khung cuộn), 6 (tiêu đề cột `striped` và `minimal`, icon cột chưa sắp), 9 (chữ mờ trên hàng đã chọn), 12 (chữ mờ trên hàng đang hover) và 22 (tiêu đề cột `lined`); icon của cột đang sắp (`--flg-accent-text` trên bề mặt) là cặp của điểm 29, là icon nên ngưỡng 3:1 và đạt. Ở `prefers-contrast: more` hàng đã chọn có khung 2px thay cho nền nhuộm, `striped` có đường kẻ thay cho sọc và hàng không đổi nền khi hover, nên mọi chữ trong hàng nằm trên bề mặt và cả ba điểm đều đạt.

Điểm 2 và 6 còn có các vị trí của AppShell (giai đoạn 5, Plan A): vòng focus của liên kết `AppShellBrand` và của skip link (điểm 2), chữ của footer (điểm 6, `--flg-text-muted` trên kính; liên kết trong footer dùng `--flg-text`). Cùng cặp màu nên cùng số đo, không thêm dòng (spec giai đoạn 5 §4.4).

Điểm 2 và 6 còn có các vị trí của giai đoạn 5, Plan C: vòng focus của nút xoá của SearchField và của nút `UserMenu` (điểm 2, cùng vòng focus chung; hai vòng hover và "đang mở" của U1 là `box-shadow` mang trạng thái mà menu và `aria-expanded` đã nói, nên không đo), dòng phụ ở đầu menu của `UserMenu` (điểm 6, `--flg-text-muted` trên kính của menu). Cùng cặp màu nên cùng số đo, không thêm dòng (spec giai đoạn 5 §4.4).

Điểm 9 còn có icon ở cuối mục của `ThemeMenuGroup` khi mục đang được trỏ (giai đoạn 5, Plan C): `--flg-highlight-icon`, tức `--flg-text-muted` ở theme mặc định, trên nền `--flg-highlight-bg`, cùng cặp màu với icon của mọi item menu, nên cùng số đo và cùng ngưỡng 3:1, không thêm dòng (spec giai đoạn 5 §4.4). Ở `prefers-contrast: more` `--flg-highlight-icon` là `--flg-highlight-text`; ở `forced-colors` icon lấy màu chữ của mục (§4.5).

Điểm 6, 14 và 29 còn có các vị trí của công thức bảng thông báo (giai đoạn 5, Plan C; docs, không phải component): thời gian của thông báo (điểm 6, `--flg-text-muted` trên kính của bảng, như mô tả của `List`), chấm chưa đọc 8px `--flg-accent-solid` (điểm 14: 3.04:1 light và 2.29:1 dark so với nền, dưới 3:1 ở dark) và nút "Mark all as read" (điểm 29, `--flg-accent-text` trên kính). Cùng cặp màu nên cùng số đo, không thêm dòng (spec giai đoạn 5 §4.4). Chấm chưa đọc không phải dấu hiệu duy nhất: hàng chưa đọc còn có tiêu đề đậm hơn và chữ "Unread: " ẩn khỏi mắt, và chấm bị ẩn khỏi công nghệ hỗ trợ (`aria-hidden`); đó là bối cảnh khi duyệt, không miễn tiêu chí.

Điểm 35 là vạch của mục đang chọn Nav `bar` theo mockup N2 (giai đoạn 5, Plan B): vạch `--flg-accent-solid` rộng 3px trên nền nhuộm `color-mix` 18% của chính màu đó, nên thấp ở cả hai theme; mục đó còn có chữ đậm và `aria-current="page"`, nên vạch không phải dấu hiệu duy nhất. Chữ `--flg-text` của mục (và số đếm của nó) đạt (8.24:1 light, 5.82:1 dark, thấp nhất của hai điểm 18% và 3% của nền) và icon `--flg-accent-text` đạt (3.28:1, 3.80:1), nên không phải ngoại lệ. Các vị trí khác của Nav cùng cặp màu với các điểm 2 (vòng focus của mục và nút nhóm), 6 (tiêu đề mục, số đếm trần của `bar`), 7 và 8 (chữ, icon và nền của mục đang chọn `pill`), 12 (số đếm trần của `bar` khi hover), 29 (nhãn của nhóm chứa trang hiện tại, `pill`) và 32 (`Badge` đếm của `pill` khi hover, dark 4.15:1 `neutral`), nên được ghi ở đó. Ở `prefers-contrast: more` cả ba cặp mới đều đạt (4.65:1, 11.44:1 và 4.55:1 ở light; 5.30:1, 10.17:1 và 6.64:1 ở dark).

Điểm 36 là chữ của phím gợi ý (`⌘K`) trong ô SearchField theo mockup H2 và H3 (giai đoạn 5, Plan C): `--flg-text-muted` trên nền `--flg-control-bg-secondary` của phím, nằm trên nền ô (`--flg-control-bg`) hoặc trên kính của tooltip của nút thu gọn. Ở dark là 3.31:1 trong ô và 3.76:1 trong tooltip, nên ghi 3.31:1 (số thấp hơn); light đạt cả hai (7.15:1). Phím gợi ý là chữ phụ ẩn khỏi công nghệ hỗ trợ (`aria-hidden`), và phím tắt được nói qua `aria-keyshortcuts` trên ô và trên nút thu gọn, nên không có thông tin nào chỉ nằm ở chữ đó; hai điều này không miễn tiêu chí, chỉ là bối cảnh khi duyệt. Ở `prefers-contrast: more` đạt (7.83:1 light, 7.63:1 dark).

Điểm 37 là chữ của `Kbd` theo mockup K1 (giai đoạn 6, Plan A): cùng nền `--flg-control-bg-secondary` và chữ `--flg-text-muted` như phím gợi ý của điểm 36, nhưng ở nhiều chỗ hơn, nên số là thấp nhất của sáu chỗ. Ở dark là 3.64:1 trên kính (câu chữ, menu), 3.31:1 trên nút `secondary` (nền `--flg-control-bg`), 3.76:1 trong tooltip và 3.23:1 trên mục menu đang được trỏ (`--flg-highlight-bg`, vì ô giữ nguyên ở đó); light đạt ở cả sáu chỗ (thấp nhất 6.71:1). Chỗ thứ sáu là mục `danger` đang có focus: ô giữ nền, chữ lấy màu của mục (`--flg-highlight-danger-text`) như icon và phím tắt chữ của mục, trên nền rửa `--flg-highlight-danger-bg`: 6.98:1 light, 3.99:1 dark (giữ chữ mờ thì dark chỉ 2.85:1), cao hơn 3.23:1 nên số của điểm không đổi (phát hiện khi review cuối Plan A; chủ dự án chọn phương án B ngày 2026-11-13). Phím tắt của `Kbd` còn được nói bằng chữ ẩn ("Command plus K", "Control plus K"), và nút có phím tắt thật đặt `aria-keyshortcuts`; đó là bối cảnh khi duyệt, không miễn tiêu chí. `Kbd` trên nút `primary` và `danger` mang màu chữ của nút, nên cùng cặp màu với điểm 4. Ở `prefers-contrast: more` mục menu đang được trỏ là màu nhấn đặc và ô mất nền, lấy `--flg-highlight-text`, nên đạt (6.28:1 light, 7.63:1 dark); mục `danger` đang có focus là `--flg-danger-fill` đặc với chữ `--flg-on-danger`, cùng cặp với check `on-danger` (8.15:1 light, 5.44:1 dark), nên số thấp nhất ở dark là 5.44:1 (phát hiện khi review cuối Plan A).

Điểm 38 là khung focus của ô `DataGrid` theo mockup G1 (giai đoạn 6, Plan B): khung vuông 2px `--flg-accent-solid` vẽ bằng bóng trong của ô, so với nền của chính ô, thấp nhất của ba nền (kính, dòng hover `--flg-control-track`, dòng đã chọn `--flg-accent-subtle`; check `grid-cell-focus`): 2.45:1 light và 1.86:1 dark, thấp hơn 3:1 ở cả hai. Khung không phải dấu hiệu duy nhất mà là dấu hiệu chính, nên đây là ngoại lệ thật; ngoài khung, ô có focus còn là ô duy nhất mang `tabindex="0"` và là nơi con trỏ focus của trình duyệt đứng, nhưng điều đó không miễn tiêu chí, chỉ là bối cảnh khi duyệt. Vòng focus chung của thư viện (điểm 2) còn thấp hơn khung này. Ở `prefers-contrast: more` đạt (6.07:1 light, 7.42:1 dark): khung dùng `--flg-accent-solid` của chế độ đó và `outline` 2px `--flg-focus-outline-color` vẽ vào trong; ở forced colors khung bóng bị bỏ và outline là `CanvasText`. Cùng khung dùng cho tiêu đề cột có focus. Vạch đổi độ rộng cột của plan C là điểm 39 (các dòng được đánh số theo thứ tự plan).

Điểm 39 là vạch giữa các tiêu đề cột `DataGrid` theo mockup C1 (giai đoạn 6, Plan C): vạch mảnh 1×14px luôn có (`--flg-column-resize-line`, 60% `--flg-text-muted`) và vạch 3px `--flg-accent-solid` khi hover hay kéo, so với nền tiêu đề, thấp nhất của hai (check `grid-resize-line`): 2.89:1 light, thấp hơn 3:1, và 3.27:1 dark, đạt (phát hiện khi lập Plan C: các số 2.78:1 và 2.02:1 đã duyệt được đo trên tiêu đề kính của mockup; tiêu đề của grid luôn là header dính, nên check đo vạch trên nền đặc `--flg-data-grid-pin-bg` với nền tiêu đề (`lined`: trong suốt; `striped`, `minimal`: `--flg-control-bg-secondary`) đặt lên trên, như grid vẽ, và dark rời danh sách ngoại lệ). Vạch không phải dấu hiệu duy nhất: tay nắm có con trỏ `col-resize`, đường bàn phím `Alt+Shift+←/→` và mục "Tự vừa độ rộng" của menu cột, nhưng điều đó không miễn tiêu chí, chỉ là bối cảnh khi duyệt. Đường dẫn 2px (`--flg-accent-solid`) khi đang kéo cùng cặp màu với điểm 14, nên được ghi ở điểm 14. Ở `prefers-contrast: more` đạt (6.07:1 light, 6.31:1 dark): `--flg-column-resize-line` thành `--flg-text-muted` đặc; ở forced colors vạch là `CanvasText`, hover và kéo là `Highlight`.

Điểm 40 là chữ mờ của hàng nhóm `DataGrid` theo mockup R1 (giai đoạn 6, Plan E): `--flg-text-muted` (tên cột "Status:", số dòng "(4)", nhãn "Total:" của tổng nhóm và chữ "(continued)" của hàng nhóm nối tiếp trang) trên dải `--flg-control-track` pha 75% ở cấp 1 và 35% từ cấp 2, đặt trên bề mặt; số là thấp nhất của hai dải (check `grid-group-text-muted`): 4.33:1 light và 3.53:1 dark, thấp hơn 4.5:1 ở cả hai. Chevron cùng màu là icon nên ngưỡng 3:1 và đạt. Chữ giá trị của nhóm là `--flg-text` đậm và đạt (check `grid-group-text`: 8.47:1 light và 5.59:1 dark, thấp nhất của hai dải). Bối cảnh khi duyệt (không miễn tiêu chí): hàng nhóm còn có chevron, chữ đậm của giá trị và `aria-level`, `aria-expanded`, `aria-setsize`, `aria-posinset`, nên không có thông tin nào chỉ nằm ở chữ mờ. Ở `prefers-contrast: more` dải giữ nguyên và chữ mờ đạt (6.44:1 light, 8.46:1 dark), nên điểm 40 chỉ có ở theme mặc định. (phát hiện khi review cuối Plan E: câu của điểm này chỉ kể hai chữ mờ, mà hàng nhóm còn có "Total:" và "(continued)", cùng màu, cùng dải)

Điểm 41–43 là các dấu của chế độ `batch` của `DataGrid` theo mockup E2 (giai đoạn 6, Plan F), đo bằng các check `grid-changed-frame`, `grid-new-row-text`, `grid-wash-badge`, `grid-deleted-text` và `grid-deleted-badge`. Điểm 41 là khung nét đứt của ô đã sửa trên nền accent 12% của chính ô (2.69:1 light, 2.11:1 dark): ô đó còn có chữ ẩn "changed" sau giá trị, nên khung không phải dấu hiệu duy nhất. Điểm 42 là chữ trên cùng nền accent 12% của dòng mới và ô đã sửa: chữ của Badge là thấp nhất (3.04:1 light, 3.44:1 dark), trên "+" và chữ `--flg-accent-text` của dòng mới và "(new)" `--flg-text-muted` (3.49:1, 3.78:1); dòng mới còn có dấu "+" và chữ "(new)" nên không chỉ có màu nền. Điểm 43 là dòng chờ xoá: chữ mờ (3.97:1, 3.16:1) và chữ của Badge (2.71:1, 2.83:1) trên `--flg-highlight-danger-bg`; dòng đó còn bị gạch ngang, có nút Hoàn tác và chữ ẩn "marked for deletion". Cả bảy số đạt ở `prefers-contrast: more` (nền accent 12% và nền đỏ bị bỏ). Thanh lưu (`grid-savebar`: chữ `--flg-text` 8.54:1 light, 5.76:1 dark; `grid-savebar-icon`: `PencilIcon` `--flg-accent-text` 3.40:1, 3.76:1, ngưỡng 3:1) đạt nên không có dòng; nút của thanh lưu cùng vòng focus của điểm 2 (phát hiện khi lập Plan F: check của thanh lưu tách làm hai, chữ 4.5:1 và icon 3:1, vì một check chỉ có một ngưỡng).

Điểm 2, 6, 9, 12, 20, 22, 32, 33 và 34 còn có các vị trí của `DataGrid` (giai đoạn 6, Plan B), cùng cặp màu với chỗ đã ghi nên số không đổi: vòng focus của nút sắp xếp, của nút trên thanh phân trang và của ô chọn dòng (điểm 2), số đếm của thanh phân trang (điểm 6, `--flg-text-muted` trên kính của Card), chữ mờ trên dòng đã chọn và dòng hover (điểm 9 và 12), số thứ tự cấp sắp xếp (điểm 20, `--flg-accent-text` trên nền tiêu đề của `lined`), tiêu đề cột của `lined` (điểm 22), và chữ của Badge trên dòng hover, dòng sọc và dòng đã chọn (điểm 32, 33 và 34). Không có phép đo mới: `pnpm check:contrast` vẫn đo bằng các cặp của Table.

Điểm 2 còn có nút ⋮ của menu cột trên tiêu đề `DataGrid` (giai đoạn 6, Plan C): vòng focus chung của thư viện, cùng cặp màu nên cùng số đo. Chính icon ⋮ (`--flg-text-muted` trên nền đặc của header dính) đạt, 7.65:1 light và 6.41:1 dark (check `grid-head-icon`, ngưỡng 3), nên không có điểm mới.

Điểm 2 còn có nút "Clear filter" của `DataGrid` trống do lọc (giai đoạn 6, Plan D, mockup F1 "Trống do lọc"): vòng focus chung của `Button`, cùng cặp màu nên cùng số đo, không thêm dòng. Icon `FunnelXIcon` (`--flg-text-muted` trên vòng `--flg-control-track`) đạt 4.10:1 light và 3.36:1 dark, 6.07 và 7.81 khi `prefers-contrast: more` (check `grid-empty-icon`, ngưỡng 3), nên không có điểm mới; icon `aria-hidden`, chữ "No rows match the filter" cạnh nó là chữ `--flg-text`.

Điểm 1 và 2 còn có hàng lọc của `DataGrid` (giai đoạn 6, Plan D, mockup F1 "Hàng lọc"; phát hiện khi lập Plan D): viền của `Input` và `Select` cỡ `sm` trong ô (điểm 1, cùng viền control chung) và vòng focus của nút toán tử (điểm 2, cùng vòng focus chung), cùng cặp màu nên cùng số đo. Chính glyph của nút toán tử (`--flg-text-muted` trên `--flg-control-bg`, và `--flg-accent-text` trên `--flg-accent-subtle` khi cột đang lọc) đạt 4.81:1 light và 3.37:1 dark, 5.07 và 6.37 khi `prefers-contrast: more` (check `grid-filter-operator`, ngưỡng 3), nên không có điểm mới.

Điểm 2, 20 và 22 còn có thanh bộ lọc của `DataGrid` (giai đoạn 6, Plan D, mockup F1 "Thanh bộ lọc"; phát hiện khi lập Plan D): vòng focus của nút "Clear filter" và của công tắc "Apply filter" (điểm 2, cùng vòng focus chung của `Button` và `Switch`), chữ `--flg-accent-text` của nút "Clear filter" (điểm 20) và chữ "và" `--flg-text-muted` giữa các điều kiện (điểm 22), cả hai trên nền `--flg-control-bg-secondary` của thanh, cùng cặp màu nên cùng số đo (5.42:1 và 3.79:1 dark; 6.98:1 và 3.64:1 dark), không thêm dòng. Icon phễu của thanh (`--flg-accent-text`, `aria-hidden`) chỉ trang trí; chữ điều kiện là `--flg-text`.

Điểm 2 và 6 còn có các vị trí của popover chọn cột `DataGrid` (giai đoạn 6, Plan C, mockup C1 e): vòng focus của nút chọn cột (điểm 2, cùng vòng focus chung của `IconButton`) và icon ổ khoá `LockIcon` cạnh ô của cột `allowHiding: false` (điểm 6, `--flg-text-muted` trên kính của popover, như chữ phụ của menu). Cùng cặp màu nên cùng số đo, không thêm dòng; ô `Checkbox` trong popover là điểm 2 và 5 đã có. Icon ổ khoá `aria-hidden`: ô đã tắt và có mô tả ẩn "Always shown", nên không thông tin nào chỉ nằm ở icon.

Cả ba mươi chín điểm đều đạt ở chế độ `prefers-contrast: more` (§4.6). Trang Accessibility trong docs đăng nguyên bảng này kèm đoạn CSS ghi đè token đạt AA.

---

## 5. Primitives nội bộ (`src/internal/`)

**Nguyên tắc native-first:** ở đâu HTML có phần tử gốc, lib dùng phần tử đó và phủ giao diện kính lên. Input gốc được giữ trong DOM: vẫn nhận focus và click, được phủ trùng lên phần hình ảnh với `opacity: 0`. Nhờ vậy lib có sẵn điều hướng phím mũi tên cho radio, việc gửi form, `required`, validation gốc, và tương thích react-hook-form.

| File | Export | Nhiệm vụ |
|---|---|---|
| `field-context.tsx` | `FieldContext`, `useFieldProps(props)` | Field cung cấp `controlId`, `labelId`, `descriptionId`, `errorId`, `invalid`, `required`, `disabled`, `labelMode` (`"for"` hoặc `"group"`, xem `Field` ở §6.3). `useFieldProps` gộp các giá trị này với props của control: `id`, `aria-describedby` (description trước, error sau, rồi tới id người dùng truyền vào: hai bên được nối lại, không thay nhau), `aria-invalid`, `required`, `disabled`. Với các prop còn lại, prop truyền trực tiếp vào control được ưu tiên hơn giá trị từ context. |
| `slot.tsx` | `Slot` | Dùng cho `asChild`. Nhận đúng một React element con và gộp vào nó: props (props của con ưu tiên), `className` (nối bằng `clsx`), `style` (gộp, của con ưu tiên), event handler (qua `composeEventHandlers`), ref (qua `mergeRefs`). Nếu con không phải một element hợp lệ duy nhất thì in cảnh báo dev và render `null`. |
| `compose-event-handlers.ts` | `composeEventHandlers(user, internal)` | Gọi handler của người dùng trước. Nếu `event.defaultPrevented` thì không gọi handler nội bộ. |
| `merge-refs.ts` | `mergeRefs(...refs)` | Hỗ trợ callback ref và object ref. |
| `data-attr.ts` | `dataAttr(bool)` | Trả `""` khi true, `undefined` khi false. |
| `warn.ts` | `devWarn(message)` | `console.warn("[fl-glass-ui] " + message)`, chỉ chạy khi `process.env.NODE_ENV !== "production"`, mỗi thông điệp in một lần. |

**Thay đổi so với lúc trao đổi:** `useControllableState` **bị bỏ khỏi giai đoạn 1**. Theo native-first, Checkbox, Switch và Radio chỉ chuyển `checked` hoặc `defaultChecked` xuống input gốc, và CSS đọc trạng thái qua `:has()`. Không còn chỗ nào cần state nội bộ. React tự cảnh báo khi một input gốc đổi giữa controlled và uncontrolled. Hook này sẽ quay lại ở giai đoạn 2, khi có component không dựa trên input gốc (Tabs, Select…).

**Cách báo lỗi:** lib không throw khi người dùng dùng sai. Lib cảnh báo qua `devWarn`. Các cảnh báo trong giai đoạn 1:

- `IconButton` thiếu cả `aria-label` lẫn `aria-labelledby` (cho người dùng JS không có TypeScript).
- `Slot` nhận con không hợp lệ.
- `Radio` nằm ngoài `RadioGroup`.
- `RadioGroup` nằm trong `Field` nhưng không phải con trực tiếp (Field không nhận ra nó là nhóm, xem §6.3).
- Một control nằm sâu hơn con trực tiếp của `Field` mà có `id` riêng, nên nhãn của Field không trỏ vào nó được.
- Một `Field` có nhiều hơn một control trực tiếp bên trong (Field chỉ gắn nhãn cho một control).
- `Avatar` có `src` nhưng thiếu `alt`.

---

## 6. Component giai đoạn 1

### 6.1 Quy ước API chung

- Mọi component dùng `forwardRef`. Ref trỏ tới **phần tử DOM chính**; với control dựa trên input, đó là `<input>`/`<textarea>` gốc. Ngoại lệ là các phần chỉ làm marker và render `null`, như `SelectItem`, `SelectGroup` và `SelectSeparator`: chúng không có phần tử DOM nào để trỏ tới (ghi lại khi lập Plan D của giai đoạn 2).
- Với control dựa trên input: `className` và `style` gắn vào **phần tử bọc ngoài**; mọi prop còn lại chuyển xuống **input gốc**.
- Giữ nguyên sự kiện gốc (`onChange(e)`) và thêm phiên bản tiện dụng (`onCheckedChange(checked: boolean)`, `onValueChange(value: string)`). Khi có cả hai, cả hai đều được gọi, `onChange` trước; nếu `onChange` gọi `preventDefault()` (việc bật/tắt bị huỷ) thì phiên bản tiện dụng không được gọi.
- Export phẳng (`Card`, `CardHeader`, …), không dùng kiểu `Card.Header`, vì dấu chấm không chạy qua ranh giới client của RSC.
- Mọi chữ mặc định do lib cung cấp đều bằng tiếng Anh và ghi đè được qua prop.
- Mỗi component export kiểu props của nó (`ButtonProps`, …).

### 6.2 Phân loại client và server

- **Client** (`"use client"`): `Button`, `IconButton`, `Field`, `Input`, `Textarea`, `Checkbox`, `RadioGroup`, `Radio`, `Switch`, `Avatar`.
- **Server-safe** (không có directive): `Surface`, `Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`, `Badge`, `Divider`, `Spinner`.

### 6.3 Đặc tả từng component

**`Surface`**: `HTMLAttributes<HTMLDivElement> & { asChild?: boolean }`
Render `<div class="flg-surface">`. Class `.flg-surface` dùng được độc lập, không cần React.

**`Card`, `CardHeader`, `CardTitle`, `CardDescription`, `CardContent`, `CardFooter`**
- `Card` là `Surface` có thêm padding và bố cục cột, nhận `asChild`.
- `CardTitle` mặc định render `<h3>` và nhận `asChild` để đổi cấp heading.
- `CardDescription` là `<p>`.
- Các phần còn lại là `<div>`.

**`Button`**: `ButtonHTMLAttributes & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" | "lg"; loading?: boolean; asChild?: boolean }`
- Mặc định `variant="primary"`, `size="md"`, **`type="button"`**.
- `primary` dùng `--flg-accent-gradient`, `--flg-on-accent` và `--flg-glow`. `secondary` dùng `--flg-control-bg-secondary` và `--flg-control-border`. `ghost` không có nền. `danger` dùng `--flg-danger-fill` và `--flg-on-danger` (`--flg-danger` vẫn là màu chữ của Badge và thông báo lỗi).
- **`loading`:** đặt `aria-busy="true"` và `aria-disabled="true"`, chặn click và phím Enter (kể cả việc submit form), và giữ focus. Spinner hiện trước children với `aria-hidden`, đúng như mockup Plan 2; nút rộng thêm đúng bằng icon và khoảng cách. Lib không đặt `disabled` gốc trong trường hợp này.
- **`disabled` khi không dùng `asChild`:** dùng `disabled` gốc.
- **`asChild` + `disabled` hoặc `loading`:** dùng `aria-disabled="true"`, chặn click qua `preventDefault`, và đặt `tabIndex={-1}` khi `disabled`.

**`IconButton`**: cùng props với `Button` (kể cả `loading` và `asChild`), thêm ràng buộc kiểu:

```ts
type IconButtonProps = Omit<ButtonProps, "aria-label" | "aria-labelledby"> &
  ({ "aria-label": string } | { "aria-labelledby": string });
```

Nút hình vuông, kích thước bằng `--flg-control-h-*`. Khi `loading`, spinner thay cho icon. Ở runtime, cảnh báo dev nếu cả hai attribute đều rỗng.

**`Field`**: `{ label?: ReactNode; description?: ReactNode; error?: ReactNode; required?: boolean; disabled?: boolean; id?: string; className?: string; children: ReactNode }`

```html
<div class="flg-field" data-invalid data-disabled>
  <label id="{labelId}" for="{controlId}">Label <span aria-hidden="true">*</span></label>
  {children}
  <p id="{descriptionId}" class="flg-field-description">…</p>
  <p id="{errorId}" class="flg-field-error">…</p>
</div>
```

- `error` có giá trị (truthy) tương đương `invalid`.
- Dấu `*` của `required` có `aria-hidden`. Thông tin "bắt buộc" đến screen reader qua `required` gốc trên control.
- `label` không bắt buộc. Khi bọc `Checkbox` hoặc `Switch`, nhãn thường là children của chính control, còn `Field` chỉ cung cấp description và error.
- `id` của Field trở thành `controlId` (không gắn lên `div`). Nếu control nằm trực tiếp trong Field (kể cả qua một Fragment) có `id` riêng thì id đó được dùng làm `controlId`, để nhãn vẫn trỏ đúng vào control. Nếu không có, id được sinh bằng `useId`.
- **Nhãn cho nhóm control:** `<label for>` chỉ hợp lệ với phần tử nhận nhãn được (input, textarea…), không hợp lệ với `div role="radiogroup"`. Vì vậy, khi con trực tiếp của Field là `RadioGroup` (nhận ra qua một static marker trên component), kể cả khi nó nằm trong một Fragment, Field đặt `labelMode="group"` và render nhãn dạng `<span id="{labelId}" class="flg-field-label">`. `RadioGroup` khi đó lấy tên accessible qua `aria-labelledby`. Mọi trường hợp khác dùng `labelMode="for"` với `<label for>`. Nếu `RadioGroup` thấy `labelMode="for"` (nghĩa là nó bị bọc thêm một lớp nên Field không nhận ra), nó in cảnh báo dev. Khi đó RadioGroup không nhận `controlId` và `labelId` của Field (nhãn của Field đang trỏ vào control khác), nhưng vẫn nhận `aria-describedby`, `aria-invalid`, `required` và `disabled`.

**`Input`**: `Omit<InputHTMLAttributes, "size"> & { size?: "sm" | "md" | "lg"; invalid?: boolean; startContent?: ReactNode; endContent?: ReactNode }`
- Render `<div class="flg-input" data-size data-invalid data-disabled>{startContent}<input/>{endContent}</div>`.
- Bấm vào vùng bọc ngoài (không phải input) sẽ focus input.
- Nhận giá trị từ `useFieldProps`. `invalid` truyền trực tiếp thắng giá trị từ context.

**`Textarea`**: `TextareaHTMLAttributes & { invalid?: boolean }`
Mặc định `resize: vertical`, nhận giá trị từ `useFieldProps`.

**`Checkbox`**: `Omit<InputHTMLAttributes, "type"> & { indeterminate?: boolean; invalid?: boolean; onCheckedChange?: (checked: boolean) => void }`

```html
<label class="flg-checkbox">
  <input type="checkbox" class="flg-checkbox-input" />
  <span class="flg-checkbox-box" aria-hidden="true"><svg><!-- check / dash --></svg></span>
  <span class="flg-checkbox-label">{children}</span>
</label>
```

- `indeterminate` được gán vào `input.indeterminate` trong effect, và được gán lại ngay sau mỗi lần người dùng bấm. Phần bọc ngoài có thêm `data-indeterminate` theo prop, nên CSS (đọc cả `:has(> input:indeterminate)` lẫn `[data-indeterminate]`) hiện dấu gạch ngay từ HTML render ở server.

**`RadioGroup`**: `{ name?: string; value?: string | null; defaultValue?: string; onValueChange?: (value: string) => void; orientation?: "vertical" | "horizontal"; required?: boolean; disabled?: boolean; invalid?: boolean; children; className; style; ... }`
- Render `<div role="radiogroup" data-orientation aria-labelledby aria-describedby aria-invalid aria-required>`, lấy giá trị từ `useFieldProps` khi nằm trong Field. Element này nhận `id = controlId`.
- `name` tự sinh bằng `useId` nếu người dùng không truyền.
- `orientation` chỉ ảnh hưởng bố cục (`data-orientation`), không đặt `aria-orientation`.
- Truyền qua context: `name`, `value`, `defaultValue`, `onValueChange`, `required`, `disabled`. Mỗi `Radio` đặt `required` và `disabled` gốc lên input của nó, để validation gốc và việc gửi form hoạt động đúng. RadioGroup đặt lại `FieldContext` thành rỗng cho phần bên trong, nên một control lồng trong Radio (ví dụ ô "Khác: …") không kế thừa id, `required` hay mô tả của Field.

**`Radio`**: `Omit<InputHTMLAttributes, "type" | "name"> & { value: string }`
- Render `<label class="flg-radio"><input type="radio"/><span class="flg-radio-dot" aria-hidden="true"/><span>{children}</span></label>`.
- **Controlled** (group có `value`, kể cả `null`): `checked = value === group.value`. `null` nghĩa là không có lựa chọn nào.
- **Uncontrolled:** `defaultChecked = value === group.defaultValue`.

**`Switch`**: `Omit<InputHTMLAttributes, "type"> & { invalid?: boolean; onCheckedChange?: (checked: boolean) => void }`
Render `<label class="flg-switch"><input type="checkbox" role="switch"/><span class="flg-switch-track" aria-hidden="true"><span class="flg-switch-thumb"/></span><span>{children}</span></label>`.

**`Badge`**: `HTMLAttributes<HTMLSpanElement> & { variant?: "neutral" | "accent" | "success" | "warning" | "danger" }`
- Mặc định `neutral`.
- `accent` dùng nền `--flg-accent-subtle` và chữ `--flg-accent-text` (đúng mockup).
- `success`, `warning`, `danger` dùng nền là màu trạng thái trộn với `--flg-status-bg-alpha` (§4.3), chữ là màu trạng thái đặc.
- `neutral` dùng nền `--flg-control-track` và chữ `--flg-text` (dùng `--flg-text-muted` thì không đạt 4.5:1 ở dark).

**`Avatar`**: `HTMLAttributes<HTMLSpanElement> & { src?: string; alt?: string; fallback?: ReactNode; size?: "sm" | "md" | "lg" }`
- Có ba trạng thái `loading | loaded | error`.
- Ảnh bị ẩn cho tới khi `onLoad`. Trước đó, và khi `error`, hiển thị `fallback`. Nếu không có `fallback` thì hiển thị icon người mặc định.
- Khi đang hiển thị fallback **và có `alt`**, phần tử gốc mang `role="img"` và `aria-label={alt}`. Không có `alt` thì avatar là trang trí, và không mang role nào: một `role="img"` không có tên là lỗi accessibility.
- Ảnh đã tải xong trước khi React gắn sự kiện (ảnh trong cache, hoặc khi hydrate từ SSR) vẫn phải được nhận ra là đã tải, bằng cách kiểm tra `img.complete` và `naturalWidth` sau khi mount.

**`Divider`**: `{ orientation?: "horizontal" | "vertical"; decorative?: boolean; className; style }`
- Ngang: `<hr class="flg-divider">`.
- Dọc: `<div role="separator" aria-orientation="vertical">`.
- `decorative`: thêm `role="none"` (bản ngang) hoặc `aria-hidden="true"` (bản dọc).

**`Spinner`**: `HTMLAttributes<HTMLSpanElement> & { size?: "sm" | "md" | "lg"; label?: string }`
- Render `<span role="status" class="flg-spinner"><svg aria-hidden="true"/><span class="flg-visually-hidden">{label}</span></span>`, với `label` mặc định là `"Loading"`.
- `Button` dùng một biến thể nội bộ không có `role="status"` và có `aria-hidden`.

---

## 7. Kiểm thử

| # | Lớp | Công cụ | Nội dung | Điều kiện fail |
|---|---|---|---|---|
| 1 | Unit | Vitest + jsdom + Testing Library | Primitives (Slot gộp props/ref/handler, thứ tự handler, `useFieldProps`), aria được nối đúng, controlled/uncontrolled, cảnh báo dev | Bất kỳ test nào fail |
| 2 | Trình duyệt thật | Storybook addon Vitest + Playwright trên **Chromium, Firefox, WebKit** | Mỗi story là một test. Kiểm tra Tab order, Space/Enter, phím mũi tên trong RadioGroup, focus ring khi điều hướng bằng bàn phím, `FormData` khi submit, `Button` không submit form theo mặc định, `loading` chặn click | Bất kỳ test nào fail |
| 3 | Accessibility | axe-core qua addon a11y với `test: "error"` | Mọi story × light/dark. Tương phản màu do lớp 4 phụ trách: nếu rule `color-contrast` của axe báo đúng một điểm đã ghi ở §4.9, rule đó chỉ được tắt cho đúng phần tử đó trong story, kèm comment trỏ tới số thứ tự ở §4.9 | Bất kỳ vi phạm nào khác |
| 4 | Tương phản | `scripts/check-contrast.ts`: import trực tiếp `src/styles/theme/values.ts` (cùng nguồn sinh ra CSS), tính độ tương phản trên tint phủ lên nền tham chiếu ở §4.8 | Chữ (`text`, `text-muted`, màu trạng thái, chữ Badge trên nền Badge, `on-accent` trên cả hai đầu gradient, `on-danger` trên `danger-fill`) so với 4.5:1. Viền control, focus, màu nhấn của trạng thái đã chọn so với 3:1. Chạy cho cả chế độ mặc định lẫn chế độ `prefers-contrast: more` | (a) Ở chế độ mặc định: một cặp **không** thuộc §4.9 dưới ngưỡng, hoặc một cặp thuộc §4.9 **tệ hơn** số đã ghi. (b) Ở chế độ `prefers-contrast: more`: **bất kỳ** cặp nào dưới ngưỡng, không có ngoại lệ |
| 5 | Visual regression | Playwright `toHaveScreenshot`, **chỉ Chromium**, Docker image Playwright cố định phiên bản, chạy trên Storybook đã build tĩnh | Mỗi story × light/dark × {bình thường, `solid` (đại diện cho cả "không blur" lẫn `reduced-transparency`, vì hai chế độ sinh ra cùng một bộ token), `contrast-more`, `forced-colors`}. `contrast-more` và `forced-colors` dùng giả lập media thật của Playwright (`emulateMedia`). `solid` dùng attribute giả lập ở §8.1, vì Playwright không giả lập được `@supports` hay `prefers-reduced-transparency` | Sai khác vượt `maxDiffPixelRatio: 0.01` |
| 6 | Screen reader (thủ công) | NVDA + Firefox/Chrome trên Windows; VoiceOver + Safari trên macOS | Checklist cho từng component trong PR template | Mục chưa làm được ghi rõ **"chưa kiểm tra"**, không đánh dấu là đạt |

- Ảnh chuẩn của lớp 5 được commit vào repo. Cập nhật bằng `pnpm test:visual:update`, chạy trong cùng Docker image.
- Lớp 5 chỉ chạy Chromium vì cách vẽ `backdrop-filter` phụ thuộc GPU và hệ điều hành. Tương tác trên Firefox và WebKit đã được lớp 2 kiểm tra.

**Kiểm tra bổ sung trong CI:**

- **Test kiểu** (`*.test-d.ts`, Vitest typecheck): `<IconButton>` thiếu tên accessible phải **không compile được**. Các union `variant` và `size` từ chối giá trị lạ.
- **Gói phát hành:** `pnpm pack`, rồi chạy `publint` và `@arethetypeswrong/cli` trên đúng tarball đó.
- **`scripts/check-use-client.ts`:** mọi file JS của component client (§6.2) bắt đầu bằng `"use client"`. Không file nào của component server có directive này.
- **`size-limit`:** ngưỡng ghi lại ở lần build xanh đầu tiên (JS toàn bộ và `styles.css`, đều đo min+gzip). CI fail khi tăng quá 10% mà ngưỡng chưa được chủ động cập nhật.
- **Fixtures:** `fixtures/vite-app` và `fixtures/next-app` cài từ tarball, build thành công, render đủ 14 mục ở §6.3 không lỗi hay cảnh báo trên console. `next-app` render các component server-safe trực tiếp trong Server Component.
- **Lint:** ESLint flat config với `eslint-plugin-jsx-a11y` và `eslint-plugin-react-hooks`, kèm Prettier và `tsc --noEmit`.

---

## 8. Docs và phát hành

### 8.1 Storybook

- Dùng framework `@storybook/react-vite`, bản ổn định mới nhất có addon Vitest và addon a11y.
- **Trang hướng dẫn:**
  - *Getting started*: cài, `import "fl-glass-ui/styles.css"`, theme.
  - *Theming*: bảng token đầy đủ, ví dụ ghi đè, `data-flg-theme`, next-themes.
  - *Accessibility*: fallback, nền tham chiếu, trách nhiệm của người dùng khi đặt kính trên nền rối. Đăng nguyên bảng §4.9 và **đoạn CSS ghi đè token đạt AA** (§4.6), đặt ở vị trí dễ thấy.
- **Mỗi component có một trang MDX:** cách dùng, bảng props (autodocs từ type TS), ví dụ, ghi chú accessibility, mục "nên / không nên".
- **Toolbar** có ba nút chuyển: theme light/dark; nền tham chiếu (§4.8); giả lập fallback (`solid`, `contrast-more`). Phần giả lập dùng attribute `data-flg-simulate` cùng file `generated/simulate.css`. File này được sinh từ cùng `values.ts`, chỉ Storybook import, và **không** được phát hành.
- Deploy lên **GitHub Pages** khi merge vào `main`.

### 8.2 Phiên bản

- Quản lý phiên bản và changelog bằng **Changesets**.
- Lib ở **0.x** trong suốt giai đoạn 0–4. Xong giai đoạn 1 là `0.1.0`; mỗi giai đoạn sau tăng một bản minor.
- Ở 0.x, thay đổi phá API được phép nhưng phải ghi rõ trong changelog.
- `1.0.0` do chủ dự án quyết định, sớm nhất sau giai đoạn 2.

### 8.3 CI/CD (GitHub Actions)

| Workflow | Kích hoạt | Việc |
|---|---|---|
| `ci.yml` | PR và push vào `main` | Lint, typecheck, test kiểu, các lớp 1–5 ở §7, build, kiểm tra gói, `use-client`, `size-limit`, fixtures |
| `release.yml` | push vào `main` | Changesets mở hoặc cập nhật PR "Version Packages". Khi PR đó được merge thì publish lên npm qua **trusted publishing (OIDC) có provenance**, không lưu npm token |
| `docs.yml` | push vào `main` | Build Storybook rồi deploy lên Pages |

**Chủ dự án tự làm**, AI không làm thay: tạo tài khoản npm, bật 2FA, cấu hình trusted publisher cho `fl-glass-ui`, bật GitHub Pages, và lần publish đầu tiên.

### 8.4 File chuẩn của repo

`README.md` (cài đặt, quick start, link docs), `LICENSE` (MIT), `CONTRIBUTING.md` (cài môi trường dev, các lệnh test, cập nhật ảnh chuẩn visual, checklist screen reader), `.github/pull_request_template.md`, `.gitignore` (bao gồm `.superpowers/`).

---

## 9. Tiêu chí hoàn thành giai đoạn 0 + 1

1. Cả 14 mục ở §6.3 đều qua các lớp 1–5 ở §7. Cách đếm: `Card` cùng 5 phần con tính là một mục, `RadioGroup` và `Radio` tính là một mục. Lớp 6 đã làm, hoặc được ghi rõ "chưa kiểm tra" cho từng mục.
2. Toàn bộ kiểm tra bổ sung ở §7 xanh trong CI.
3. Fixture Vite và fixture Next.js (App Router) build và render đủ 14 mục từ tarball.
4. Storybook đã deploy và truy cập được trên GitHub Pages.
5. Changeset cho `0.1.0` đã sẵn sàng. Việc publish là quyết định của chủ dự án.

---

## 10. Rủi ro và cách xử lý

| Rủi ro | Cách xử lý |
|---|---|
| Theme mặc định chưa đạt WCAG AA về tương phản ở 7 điểm (§4.9). Tổ chức bắt buộc phải đạt AA (khu vực công, sản phẩm chịu European Accessibility Act) có thể không dùng được lib với cấu hình mặc định | Công khai bảng §4.9; chế độ `prefers-contrast: more` đạt AA; docs có sẵn đoạn CSS ghi đè token đạt AA. Lớp 4 chặn mọi suy giảm thêm |
| Thay đổi về sau vô tình làm lệch khỏi mockup | Visual regression (lớp 5) so với ảnh chuẩn. Mọi thay đổi giá trị token mặc định phải được chủ dự án duyệt |
| tsdown không giữ `"use client"` | Bước post-build chèn directive (§3.2), có script kiểm tra |
| Visual regression chập chờn do cách vẽ `backdrop-filter` | Chỉ Chromium, Docker cố định phiên bản, ngưỡng sai khác cho phép |
| `backdrop-filter` gây giật trên máy yếu | Quy tắc "chỉ lớp bề mặt mới blur" (§4.5); docs khuyến cáo không lồng nhiều Surface |
| Chỉ phát hành ESM làm khó người dùng Jest/CJS cũ | Ghi rõ trong README. Node ≥ 20.19 `require()` được ESM. Xem xét lại nếu có issue thực tế |
| Không có máy Mac để kiểm tra VoiceOver | Ghi "chưa kiểm tra" thay vì đánh dấu đạt (§7, lớp 6) |
