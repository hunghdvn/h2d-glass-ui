# CSS lõi và CSS riêng của DataGrid: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** gói phát hành thêm `h2d-glass-ui/core.css` và `h2d-glass-ui/data-grid.css`, suy ra từ `styles.css`; `styles.css` không đổi.

**Architecture:** một hàm tách (`scripts/lib/css-split.ts`) nhận CSS đã bundle của `src/styles/index.css`. Nó chia các luật theo selector: luật mà mọi selector đều có class `flg-data-grid*` vào `data-grid.css`, phần còn lại vào `core.css`. `build-css.ts` ghi ba file. Test trong trình duyệt so style đã tính giữa hai cách nạp.

**Tech Stack:** lightningcss 1.33 (`bundle`, `transform` với `visitor`), browserslist, Vitest (project `scripts`), Playwright (`tests/visual`), size-limit 14.

**Spec:** `docs/superpowers/specs/2026-11-28-h2d-glass-ui-css-entry-points-design.md`

## Global Constraints

- `dist/styles.css` giống từng byte với bản build trước thay đổi (sha256 ghi ở Task 2 bước 1).
- Tên entry: `./core.css` → `./dist/core.css`, `./data-grid.css` → `./dist/data-grid.css`.
- Không đổi token, class hay giao diện nào. Không thêm dependency (lightningcss và browserslist đã có).
- Giới hạn size-limit của mục mới = số đo lần đầu × 1.1 làm tròn lên. Giới hạn của ba mục cũ giữ nguyên.
- Changeset `patch`.
- Chữ trong repo (code, comment, docs, commit) viết tiếng Anh; ledger viết tiếng Việt.
- Chạy ở máy:
  - Vitest mỗi lần một project, `--maxWorkers=3`.
  - Không chạy `pnpm test:fixtures` trực tiếp: dùng bản sao đổi cổng sang 5179/4179, xong thì xoá.
  - Không dùng hay kill cổng 5173, 4173, 5174, 4174.
  - `PLAYWRIGHT_BROWSERS_PATH` trỏ vào thư mục `pw` của scratchpad; không cài trình duyệt.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Không push khi chủ dự án chưa nói.

## Review Focus

1. **`data-grid.css` nạp một mình hay trước `core.css`:** thứ tự layer vẫn phải là `flg.tokens, flg.theme, flg.base, flg.components, flg.preferences` (Task 1 test 8, Task 2 `check:dist-css`).
2. **Luật chỉ nhắc tiền tố bên trong `:not()` hay `:has()`** (`.flg-table-row:not(.flg-data-grid-row)`): nó áp cho bảng thường nên phải ở lõi (Task 1 test 3–4; Task 3 phần chỉ có lõi trên story Table).
3. **Danh sách selector trộn tiền tố với selector khác:** ở lõi (Task 1 test 2).
4. **Transition đang chạy hay animation vô hạn che hoặc giả khác biệt** trong test tương đương (Task 3 bước "settle" và lần thử cho fail có chủ đích).
5. **Bundler thật phân giải hai đường dẫn mới:** fixture Vite và kiểm tra `.flg-data-grid-pager`, `.flg-pagination-page` (Task 4); attw và publint (Task 2).

---

### Task 1: Hàm tách CSS

**Files:**

- Create: `scripts/lib/css-split.ts`
- Test: `scripts/lib/css-split.test.ts`

**Interfaces:**

- Produces:
  - `LAYER_ORDER: readonly string[]` = `['flg.tokens', 'flg.theme', 'flg.base', 'flg.components', 'flg.preferences']`
  - `interface SeparateCss { file: string; prefix: string }`
  - `SEPARATE: readonly SeparateCss[]` = `[{ file: 'data-grid.css', prefix: 'flg-data-grid' }]`
  - `interface SplitCss { core: string; separate: Record<string, string> }` (khoá là `SeparateCss.file`)
  - `splitCss(css: string, options?: { separate?: readonly SeparateCss[]; targets?: Targets }): SplitCss`. Mặc định `separate` là `SEPARATE`.
  - `buildCss(entry = 'src/styles/index.css'): SplitCss & { full: string }`. `full` là đúng kết quả `bundle` mà `build-css.ts` hôm nay ghi (cùng `minify: true`, cùng `targets` từ `browserslist()`).
  - `countStyleRules(css: string): number`: số luật kiểu, đếm bằng `transform` với visitor `Rule.style`.

**Quy tắc chia (thuật toán, không suy ra được từ chữ ký):**

- Một luật kiểu thuộc entry E đầu tiên thoả điều kiện: **mọi** selector trong danh sách của nó có, ở một compound của chính selector đó, một class tên `E.prefix` hoặc bắt đầu bằng `` `${E.prefix}-` ``. "Chính selector đó" nghĩa là không tính class nằm trong đối số của pseudo-class (`:not`, `:is`, `:where`, `:has`). Mọi compound nối bằng combinator đều tính, nên `.flg-data-grid .flg-table-cell` thuộc DataGrid.
- Mọi luật khác ở lõi: luật kiểu không thoả, `@keyframes`, `@property`, `@font-face`, và `:root` chứa token.
- Các luật bọc (`@layer` dạng khối, `@media`, `@supports`, `@container`, `@starting-style`) theo luật bên trong chúng sang từng file, giữ thứ tự. Luật bọc không còn luật nào thì bỏ; lặp lại tới khi chữ ra không đổi.
- Mỗi file riêng mở đầu bằng `` `@layer ${LAYER_ORDER.join(',')};` ``.

- [ ] **Step 1: Viết test (một `describe('splitCss')`, `describe('buildCss')`)**

Các đầu vào là CSS ngắn bọc trong `@layer flg.components{...}` trừ khi ghi khác. `dg` là `separate['data-grid.css']`.

1. `moves a rule whose every selector names the prefix`: `.flg-data-grid-row{color:red}.flg-table-row{color:blue}` → `dg` chứa `.flg-data-grid-row`; `core` chứa `.flg-table-row` và không chứa `.flg-data-grid-row`.
2. `keeps a list that mixes the prefix with other selectors in core`: `.flg-data-grid-row,.flg-select{color:red}` → `core` chứa `.flg-select`; `dg` không chứa `.flg-select`.
3. `keeps a rule that names the prefix only inside :not() in core`: `.flg-table-row:not(.flg-data-grid-row){color:red}` → `core` chứa `:not(.flg-data-grid-row)`; `dg` không chứa `flg-table-row`.
4. `keeps a rule that names the prefix only inside :has() in core`: `.flg-card:has(.flg-data-grid){padding:0}` → ở `core`.
5. `moves a rule whose ancestor names the prefix`: `.flg-data-grid .flg-table-cell{color:red}` → ở `dg`.
6. `leaves keyframes and tokens in core`: `@keyframes flg-data-grid-pulse{to{opacity:0}}` và `@layer flg.tokens{:root{--flg-data-grid-pin-bg:#fff}}` → cả hai ở `core`. Ngoài dòng layer, `dg` không chứa `@keyframes` hay `:root`.
7. `keeps the wrappers of a moved rule and drops the ones left empty`: `@layer flg.preferences{@media (forced-colors:active){.flg-data-grid-row{color:red}}}` → `dg` chứa `forced-colors` và `.flg-data-grid-row`; `core` không chứa `forced-colors`; không file nào chứa `{}`.
8. `starts a separate file with the layer order`: `dg.startsWith('@layer flg.tokens,flg.theme,flg.base,flg.components,flg.preferences;')`.
9. `derives core and data-grid from the real stylesheet without losing a rule` (`buildCss()`):
   - `countStyleRules(full)` = `countStyleRules(core)` + `countStyleRules(dg)`.
   - Số luật kiểu của `dg` lớn hơn 300 (spike: 336).
   - Tách `core` lần nữa không chuyển gì: `splitCss(core).separate['data-grid.css']` bằng đúng dòng layer.
   - `core` không chứa `{}`.

- [ ] **Step 2: Chạy, thấy fail**

Run: `pnpm exec vitest run --project scripts --maxWorkers=3 scripts/lib/css-split.test.ts`
Expected: FAIL vì `./css-split` chưa có.

- [ ] **Step 3: Viết `scripts/lib/css-split.ts`**

`splitCss` chạy `transform` hai lần trên `css` (một lần giữ phần lõi, một lần giữ phần của mỗi entry) với visitor `Rule.style` trả `[]` để bỏ luật. Dọn khối rỗng bằng một lần `transform` nữa, lặp tới khi ổn định. Xét class trên AST selector của lightningcss (`type: 'class'`), không bước vào `selectors` của pseudo-class. Không so chữ.

- [ ] **Step 4: Chạy, thấy qua**

Run: như bước 2. Expected: 9 passed.

- [ ] **Step 5: Commit**

```bash
git add scripts/lib/css-split.ts scripts/lib/css-split.test.ts
git commit -m "build(css): split the bundled stylesheet into core and data-grid by selector"
```

### Task 2: Build ba file, entry của gói, kiểm tra

**Files:**

- Modify: `scripts/build-css.ts`, `scripts/check-dist-css.ts`, `package.json` (`exports`, script `check:types`), `.size-limit.json`
- Create: `.changeset/css-entry-points.md`

**Interfaces:**

- Consumes: `buildCss`, `splitCss`, `countStyleRules`, `SEPARATE`, `LAYER_ORDER` (Task 1).
- Produces: `dist/styles.css`, `dist/core.css`, `dist/data-grid.css`.

- [ ] **Step 1: Ghi dấu của `styles.css` hiện tại**

Run: `pnpm build && sha256sum dist/styles.css`. Ghi giá trị vào ledger.

- [ ] **Step 2: `build-css.ts` dùng `buildCss()`**

Ghi `dist/styles.css` (`full`), `dist/core.css`, và `dist/<file>` cho mỗi entry của `SEPARATE`. In cỡ và số luật kiểu (`countStyleRules`) của mỗi file, như dòng `Wrote ...` hiện có.

- [ ] **Step 3: Build, so dấu**

Run: `pnpm build && sha256sum dist/styles.css && ls -l dist/core.css dist/data-grid.css`
Expected: sha256 bằng bước 1, hai file mới tồn tại.

- [ ] **Step 4: `check-dist-css.ts` kiểm cả ba file**

Gom các yêu cầu hiện có thành một hàm theo nội dung file.

- **`styles.css`:** như cũ.
- **`core.css`:**
  - Mọi yêu cầu của `styles.css`, trừ các class trong `SHIPPED_CLASSES` bắt đầu bằng `flg-data-grid`.
  - Thêm yêu cầu: không có luật DataGrid, tức `splitCss(core).separate['data-grid.css']` bằng đúng dòng layer.
- **`data-grid.css`:**
  - Mở đầu bằng dòng layer của `LAYER_ORDER`.
  - Chứa mọi class `flg-data-grid*` của `SHIPPED_CLASSES`.
  - Không có `@import`, `:root` hay `@keyframes`.

Mỗi dòng báo lỗi ghi tên file.

- [ ] **Step 5: Thấy kiểm tra bắt lỗi, rồi qua**

1. Xoá dòng layer đầu `dist/data-grid.css` bằng tay. Run: `pnpm check:dist-css`. Expected: FAIL nêu `data-grid.css`.
2. Run: `pnpm build && pnpm check:dist-css`. Expected: PASS.

- [ ] **Step 6: Entry của gói**

- `exports` thêm `"./core.css": "./dist/core.css"` và `"./data-grid.css": "./dist/data-grid.css"`, sau `"./styles.css"`.
- `check:types`: `--exclude-entrypoints ./styles.css ./core.css ./data-grid.css`.

- [ ] **Step 7: size-limit**

1. `.size-limit.json` thêm ba mục:
   - `"JS (Button)"`: `path` là `dist/index.js`, `import` là `{ Button }`.
   - `"CSS (core.css)"`: `path` là `dist/core.css`, `"rolldown": false`.
   - `"CSS (data-grid.css)"`: `path` là `dist/data-grid.css`, `"rolldown": false`.
2. Lấy số đo bằng `pnpm exec size-limit --json`, đặt `limit` = `Math.ceil(size × 1.1)` B cho ba mục mới.
3. Không chạy `size:record`, vì nó tính lại cả ba mục cũ.

- [ ] **Step 8: Chạy kiểm tra gói**

Run: `pnpm check:package`
Expected: PASS, gồm `check:dist-css`, `check:publint`, `check:types` và `size` với sáu mục.

- [ ] **Step 9: Changeset**

`.changeset/css-entry-points.md`:

```md
---
'h2d-glass-ui': patch
---

Two smaller CSS entry points beside `styles.css`: `h2d-glass-ui/core.css` holds everything but the
DataGrid, and `h2d-glass-ui/data-grid.css`, loaded after it, adds the DataGrid. `styles.css` is
unchanged.
```

- [ ] **Step 10: Commit**

```bash
git add scripts/build-css.ts scripts/check-dist-css.ts package.json .size-limit.json .changeset/css-entry-points.md
git commit -m "build(css): ship core.css and data-grid.css beside styles.css"
```

### Task 3: Test tương đương trong trình duyệt

**Files:**

- Create: `tests/visual/css-split.visual.ts`

**Interfaces:**

- Consumes: `buildCss` (Task 1), gọi một lần ở đầu file (Node), nên job visual không cần `pnpm build`.

**Trang và cặp cách nạp:**

| Trang (theo `storybook-static/index.json`) | So | Theme × chế độ |
|---|---|---|
| Mọi story và trang docs có id bắt đầu `components-datagrid`, và `examples-data-grid--docs` | `full` với `core` + `dg` | light × {normal, contrast-more, forced-colors}; dark × normal |
| Story có id bắt đầu `components-table-`, `components-select-`, `components-dropdownmenu-`, `components-popover-`, `components-datepicker-` | `full` với `core` một mình | light × {normal, forced-colors} |

Chế độ dùng `page.emulateMedia` như `stories.visual.ts`. Theme qua `globals=theme:<theme>` trên URL.

**Các bước trong trang** (hàm chạy bằng `page.evaluate`):

1. Chờ trang xong như `stories.visual.ts` (`flg-stage`, `renderFinished`, ảnh, font). Trang docs thì chờ `.sbdocs-content`.
2. **Thay stylesheet:** mọi stylesheet có luật chứa `flg-` thì `disabled = true`. Chèn các `<style data-css-split>` của cách nạp, theo thứ tự.
3. **Settle:** chờ hai khung. Với mọi `document.getAnimations()`: `CSSTransition` thì `finish()`, còn lại thì `pause()` và `currentTime = 0`.
4. **Chụp:** với mọi phần tử theo thứ tự `querySelectorAll('*')`, cùng `::before` và `::after` của nó, lấy giá trị của `PROPS`. `PROPS` là các tên thuộc tính khai báo trong `full`, kể cả custom property, lọc bằng regex trên khai báo trong Node.
5. **So:** đổi sang cách nạp thứ hai rồi làm lại bước 3 và 4 (cùng trang, không tải lại). Hai lần chụp phải cùng số phần tử và cùng mọi giá trị. Khi khác, assertion nêu tối đa 20 dòng `<đường dẫn phần tử> <thuộc tính>: <A> → <B>`.

- [ ] **Step 1: Viết test theo bảng và các bước trên**

- [ ] **Step 2: Thấy test bắt được khác biệt**

1. Tạm đổi `SEPARATE[0].prefix` thành `'flg-table'`.
2. Run: `pnpm build-storybook && pnpm exec playwright test -c playwright.visual.config.ts tests/visual/css-split.visual.ts -g components-table`
3. Expected: FAIL, có dòng khác biệt trên story Table.
4. Đổi prefix lại.

- [ ] **Step 3: Chạy cả file**

Run: `pnpm exec playwright test -c playwright.visual.config.ts tests/visual/css-split.visual.ts`
Expected: mọi test qua.

- Ghi thời gian chạy vào ledger. Nếu quá 6 phút với số worker mặc định, lượt dark × normal chỉ giữ story có id bắt đầu `components-datagrid--`.
- Nếu có khác biệt thật, dừng lại, ghi khác biệt vào ledger và báo lại. Spec nói luật gây khác biệt ở lại lõi; cách đánh dấu sẽ quyết lúc đó.

- [ ] **Step 4: Commit**

```bash
git add tests/visual/css-split.visual.ts
git commit -m "test(css): core.css with data-grid.css computes like styles.css"
```

### Task 4: Fixture, docs, quy tắc cho component đặc thù

**Files:**

- Modify: `fixtures/vite-app/src/grid-main.tsx:1`, `scripts/test-fixtures.mjs` (`checkGrid`), `README.md` (Quick start), `src/docs/GettingStarted.mdx` (mục "Load the styles once"), `src/components/data-grid/DataGrid.mdx`, `CONTRIBUTING.md`

- [ ] **Step 1: Kiểm tra của fixture trước (test trước)**

Trong `checkGrid`, sau khi thấy grid, thêm hai kiểm tra:

- `getComputedStyle(.flg-data-grid-pager).display === 'flex'` (luật của `data-grid.css`).
- `getComputedStyle(.flg-pagination-page).display === 'inline-flex'` (luật của `core.css`).

Sai thì thêm vào `problems` câu nêu class và giá trị thấy. Hai app (Vite, Next) cùng phải qua.

- [ ] **Step 2: `grid-main.tsx` nạp hai file mới**

Thay `import 'h2d-glass-ui/styles.css';` bằng `import 'h2d-glass-ui/core.css';` rồi `import 'h2d-glass-ui/data-grid.css';`. `main.tsx`, `shell-main.tsx` và Next giữ `styles.css`.

- [ ] **Step 3: Chạy fixture (bản sao đổi cổng)**

1. Chép `scripts/test-fixtures.mjs` thành một bản tạm, đổi 4173 → 4179 và 5173 → 5179.
2. Run: `node <bản tạm>`
3. Expected: hai app qua, kể cả hai kiểm tra mới.
4. Xoá bản tạm.

- [ ] **Step 4: Docs**

- `README.md`, ngay sau khối import của Quick start: một đoạn nói app không dùng DataGrid có thể nạp `h2d-glass-ui/core.css` thay cho `styles.css`, và thêm `h2d-glass-ui/data-grid.css` sau nó khi dùng DataGrid.
- `GettingStarted.mdx`, mục "Load the styles once": cùng ý, kèm khối code ba dòng như bản xem trước chủ dự án đã chọn, và cỡ gzip đo ở Task 2 (khoảng). Viết bằng danh sách, không bảng.
- `DataGrid.mdx`: một câu chỉ tới `data-grid.css`.
- `CONTRIBUTING.md`, mục mới `## Specialised components and CSS entry points`:
  - Component cần thư viện ngoài nặng thì làm gói riêng.
  - Component đặc thù không cần thư viện ngoài thì vào gói chính, có file CSS riêng bằng một dòng trong `SEPARATE` (`scripts/lib/css-split.ts`), một mục size-limit và các class của nó trong `check-dist-css.ts`.

- [ ] **Step 5: Kiểm docs**

Run: `pnpm build-storybook && pnpm check:docs-tables && pnpm exec playwright test -c playwright.visual.config.ts tests/visual/docs.visual.ts`
Expected: qua; trang docs không cuộn ngang.

- [ ] **Step 6: Commit**

```bash
git add fixtures/vite-app/src/grid-main.tsx scripts/test-fixtures.mjs README.md src/docs/GettingStarted.mdx src/components/data-grid/DataGrid.mdx CONTRIBUTING.md
git commit -m "docs(css): core.css and data-grid.css, and where a specialised component goes"
```

### Kiểm tra cuối (trước khi hỏi push)

Run, từng lệnh, đều phải qua:

1. `pnpm lint`
2. `pnpm format:check`
3. `pnpm typecheck`
4. `pnpm exec vitest run --project scripts --maxWorkers=3`
5. `pnpm build && pnpm check:package`
6. `sha256sum dist/styles.css` bằng Task 2 bước 1.

Ghi kết quả vào ledger `.superpowers/after-phase-6/packaging/progress.md` (checkout chính), rồi hỏi chủ dự án trước khi push.
