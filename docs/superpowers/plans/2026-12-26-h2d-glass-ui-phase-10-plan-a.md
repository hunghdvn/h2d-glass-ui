# h2d-glass-ui giai đoạn 10, Plan A: token chuyển động, hai thuộc tính, phản hồi tại chỗ và phần mở của overlay: kế hoạch thực hiện

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Thư viện có hai mức chuyển động (Mềm mặc định, Sống động), một công tắc bỏ qua cài đặt tắt hiệu ứng của máy, phản hồi tại chỗ cho Button, Checkbox, Radio, Switch, Rating, Progress, Nav, và phần mở có hướng cho mọi overlay.

**Architecture:** Mọi thông số là token CSS theo `data-flg-motion`; CSS là nơi duy nhất quyết định có chuyển động hay không. Phần nào CSS làm được thì là transition hay keyframe đọc biến; phần nào chỉ được chạy khi người dùng vừa chọn thì là Web Animations qua `src/internal/motion.ts`, đọc token bằng `getComputedStyle` và im lặng khi thời lượng là 0. Hình lúc đứng yên không đổi.

**Tech Stack:** React 19.3 (peer `^18.3.0 || ^19.0.0`), TypeScript 6.0, CSS trong cascade layer, Vitest 5 (jsdom; Storybook 10.6.1 browser mode với Playwright 1.63), Lightning CSS, size-limit 14.1.

**Spec:** `docs/superpowers/specs/2026-12-26-h2d-glass-ui-phase-10-design.md` (chủ dự án duyệt 2026-12-26). Plan A làm §3.1, §3.2, cột "Mở" của bảng §3.3, §3.7 trừ Stat và `flg-motion-enter`, phần docs và toolbar tương ứng của §6. Mockup: `docs/superpowers/specs/mockups/phase-10-motion.html`.

## Claude chốt khi viết plan

Các điểm kỹ thuật tìm ra khi thử trên ba engine; đã ghi vào spec, không đổi những gì chủ dự án thấy:

1. Vùng bấm của nút đang co: `::before` phóng ngược thay cho phủ rộng 5% (phủ rộng làm lóe thanh cuộn).
2. Ô nổi mở bằng keyframe đọc biến, không bằng `@starting-style` (menu bị lật lên trên sẽ trượt ngược hướng).
3. Menu tạm không hiện thanh cuộn trong lúc các mục trượt vào.
4. `useFloating` đặt menu theo hình của nút lúc đứng yên.
5. Nav nảy khi `aria-current` đổi thành `page` sau lần hiện đầu, không phải khi click.
6. Chevron của NavGroup và Accordion xoay cùng lúc mở gập, nên để Plan B.

## Global Constraints

- Worktree `D:/Repositories/h2d-phase-10-spec`, nhánh `feat/phase-10-plan-a` từ `main` `75a69726`. Ledger tiếng Việt ở `D:/Repositories/glassmorphism-ui/.superpowers/phase-10/p10a/progress.md`.
- Dependency lúc chạy chỉ `clsx`, `@floating-ui/dom`; không thêm dependency, kể cả dev; không cài gì.
- **Không ảnh chuẩn nào được đổi.** Story mới đều có tag `no-visual`. Không ghi ảnh chuẩn ở máy, không chạy vitest với `-u`.
- **Không đổi hành vi:** focus, bàn phím, `onOpenChange`, thứ tự DOM, tên đọc. Không component mới, không prop mới, không export mới từ `src/index.ts`.
- Chế độ giảm chuyển động giống hệt `0.8.0`, trừ khi `<html>` có `data-flg-motion-always`.
- Không bao giờ chạy `backdrop-filter`. JavaScript không bao giờ gọi `matchMedia` cho việc này.
- Không nảy: màu, độ mờ, Drawer, sheet của AppShell. Chúng giữ `--flg-ease`.
- Mốc trình duyệt Safari 17.4. Không hỗ trợ viết từ phải sang trái.
- Chữ trong repo tiếng Anh, chú thích gói ở 100 cột; MDX gói tay ở 100 cột; ledger tiếng Việt.
- Test có sẵn không bị nới. Một story đo hình trong lúc overlay còn đang mở thì thêm `await settled(panel)` (`.storybook/real-input.ts`) trước phép đo; không đổi con số nó mong đợi.
- Story mới không so mốc giờ: đặt `--flg-duration-normal: 10s` trên khung bao, `pause()` animation, đặt `currentTime`, đọc `getComputedStyle`.
- Unit: `pnpm vitest run --project unit --maxWorkers=3 <đường dẫn>`, rồi `--project unit-react18` với `src/components`, `src/internal`. Script: `pnpm vitest run --project scripts --maxWorkers=3`.
- Story: một thư mục hay file, một project, một trình duyệt mỗi lần: `PLAYWRIGHT_BROWSERS_PATH=C:/Users/admin/AppData/Local/Temp/claude/f7ae018debc06066/a0e052cd-7307-407e-ba32-27de6e0436db/scratchpad/pw pnpm vitest run --project storybook-light --browser=chromium <đường dẫn>`, rồi `firefox`, `webkit`. "Ba engine" = ba lần đó. Không chạy cả bộ trong một lệnh.
- Không dùng hay kill cổng 5173, 4173, 5174, 4174. Không chạy `pnpm test:fixtures`.
- Commit kết thúc bằng `Co-Authored-By: Claude Opus 5.6 <noreply@anthropic.com>`. Không push, không PR, không changeset (Plan C viết).

## Review Focus

Các tình huống dễ làm người dùng gặp lỗi nhất; mỗi dòng có test ở task sở hữu nó:

1. Menu mở sát đáy cửa sổ, bị lật lên trên: phải bung từ phía nút lên, không trượt ngược (Task 4).
2. Bấm vào mép nút: vẫn là một click, và khung cuộn quanh nút không lóe thanh cuộn (Task 3).
3. Menu mở từ nút vừa bấm: không nhích sang bên khi nút phồng lại (Task 3).
4. Đóng rồi mở lại menu thật nhanh: không mục nào kẹt ở trạng thái mờ, menu dài vẫn cuộn được (Task 5).
5. Khu `data-flg-motion="lively"` nằm trong trang đang giảm chuyển động: vẫn đứng yên (Task 1).

---

### Chuẩn bị

- [ ] `pnpm build && pnpm build-storybook`; chép `storybook-static` sang `D:/Repositories/glassmorphism-ui/.superpowers/phase-10/p10a/storybook-before/` (dùng ở "Bước của controller"); `pnpm exec size-limit --json > D:/Repositories/glassmorphism-ui/.superpowers/phase-10/p10a/size-before.json`.
- [ ] Ghi `git rev-parse HEAD` vào ledger.

### Task 1: Token, hai thuộc tính, chế độ giảm chuyển động

**Files:**
- Create: `src/styles/theme/spring.ts`, `src/styles/reduced-motion.test.ts`, `src/docs/Motion.stories.tsx`
- Modify: `src/styles/theme/values.ts`, `scripts/lib/theme-css.ts`, `src/styles/preferences.css` (khối `@media (prefers-reduced-motion: reduce)` ở cuối), `src/docs/Theming.mdx`, `src/docs/Accessibility.mdx`, `src/docs/GettingStarted.mdx` (câu về giảm chuyển động)
- Test: `scripts/lib/theme-css.test.ts`

**Interfaces:**
- Produces:
  - `spring(damping: number): string` trong `spring.ts`: `linear(…)` 33 điểm.
  - `type MotionLevel = 'soft' | 'lively'`; `motion: Readonly<Record<MotionLevel, TokenMap>>` trong `values.ts`. `baseTokens` không còn `duration-fast`, `duration-normal`, `ease`.
  - `SEL.soft`, `SEL.lively`, `SEL.reducedMotion` trong `theme-css.ts`.
  - Token CSS: `--flg-duration-fast|normal|exit|count`, `--flg-stagger`, `--flg-ease`, `--flg-ease-spring`, `--flg-ease-exit`, `--flg-motion-shift`, `--flg-motion-scale`, `--flg-press-scale`.

- [ ] **Step 1: Viết test đỏ** trong `scripts/lib/theme-css.test.ts`:

```ts
describe('motion', () => {
  it('pins the values of the approved mockup', () => {
    expect(values.motion.soft).toEqual({
      'duration-fast': '160ms',
      'duration-normal': '300ms',
      'duration-exit': '180ms',
      'duration-count': '550ms',
      stagger: '26ms',
      ease: 'cubic-bezier(0.2, 0, 0, 1)',
      'ease-spring': spring(0.76),
      'ease-exit': 'cubic-bezier(0.4, 0, 1, 1)',
      'motion-shift': '14px',
      'motion-scale': '0.92',
      'press-scale': '0.965',
    });
    // The two curves that are the same in both levels are inherited from the root.
    expect(values.motion.lively).toEqual({
      'duration-fast': '240ms',
      'duration-normal': '520ms',
      'duration-exit': '240ms',
      'duration-count': '1100ms',
      stagger: '65ms',
      'ease-spring': spring(0.48),
      'motion-shift': '30px',
      'motion-scale': '0.8',
      'press-scale': '0.92',
    });
  });

  it('writes soft on the root and each level on any element', () => {
    expect(blockBody(css, SEL.soft, '@layer flg.tokens')).toContain('--flg-duration-normal: 300ms;');
    expect(blockBody(css, SEL.lively, '@layer flg.tokens')).toContain(
      '--flg-duration-normal: 520ms;',
    );
    expect(SEL.soft).toBe(':root, [data-flg-motion="soft"]');
    expect(SEL.lively).toBe('[data-flg-motion="lively"]');
  });

  it('stops every level under prefers-reduced-motion, unless the page opts out', () => {
    expect(SEL.reducedMotion).toBe(
      ':root:not([data-flg-motion-always]), :root:not([data-flg-motion-always]) [data-flg-motion]',
    );
    const body = blockBody(css, SEL.reducedMotion, '@media (prefers-reduced-motion: reduce)');
    for (const line of [
      '--flg-duration-fast: 0ms;',
      '--flg-duration-normal: 0ms;',
      '--flg-duration-exit: 0ms;',
      '--flg-duration-count: 0ms;',
      '--flg-stagger: 0ms;',
      '--flg-motion-shift: 0px;',
      '--flg-motion-scale: 1;',
      '--flg-press-scale: 1;',
      '--flg-spinner-duration: 2400ms;',
    ]) {
      expect(body).toContain(line);
    }
  });
});

describe('spring', () => {
  const points = (css: string) => css.slice('linear('.length, -1).split(', ').map(Number);
  it.each([
    [0.76, 1.025],
    [0.48, 1.179],
  ])('damping %s starts at 0, passes 1 up to %s and lands at 1', (damping, peak) => {
    const list = points(spring(damping));
    expect(list).toHaveLength(33);
    expect(list[0]).toBe(0);
    expect(list[32]).toBe(1);
    expect(Math.max(...list)).toBeCloseTo(peak, 3);
  });
});
```

Thay test cũ "removes motion under prefers-reduced-motion…" bằng test thứ ba (nó đọc khối `:root {` không còn).

`src/styles/reduced-motion.test.ts` (project `unit`): đọc mọi file `src/styles/**/*.css` ngoài `generated/`; với mỗi khối `@media (prefers-reduced-motion: reduce)` (tìm dấu `}` đóng bằng cách đếm ngoặc, bỏ chú thích), tách từng rule rồi từng selector ngăn bởi dấu phẩy ngoài ngoặc:

```ts
it('lets data-flg-motion-always turn off every hand-written rule of reduced motion', () => {
  const selectors = reducedMotionSelectors(); // string[] of `file: selector`
  expect(selectors.length).toBeGreaterThanOrEqual(9);
  expect(selectors.filter((one) => !one.includes(': :where(:root:not([data-flg-motion-always])'))).toEqual([]);
});
```

- [ ] **Step 2: Chạy, thấy đỏ:** `pnpm vitest run --project scripts --maxWorkers=3 scripts/lib/theme-css.test.ts` và `pnpm vitest run --project unit --maxWorkers=3 src/styles/reduced-motion.test.ts`. Expected: FAIL (`spring` không có; danh sách selector không rỗng).

- [ ] **Step 3: Viết `spring`** đúng công thức của mockup (`a = 5.5`, thời gian chuẩn hoá 0..1):

```ts
const DECAY = 5.5;
export function spring(damping: number): string {
  const speed = (DECAY / damping) * Math.sqrt(1 - damping * damping);
  const at = (t: number) =>
    1 - Math.exp(-DECAY * t) * (Math.cos(speed * t) + (DECAY / speed) * Math.sin(speed * t));
  const points = Array.from({ length: 32 }, (_, index) => at(index / 32).toFixed(3));
  return `linear(${[...points, '1'].join(', ')})`;
}
```

- [ ] **Step 4: Token và bộ sinh.** `values.ts` nhận `motion` và `reducedMotion` mới (chú thích: "MOCKUP LOCK" áp dụng cho `motion`); `theme-css.ts` thêm `motion` vào `ThemeValues`, sinh hai khối ngay sau `:root` của `baseTokens` trong `@layer flg.tokens`, và khối giảm chuyển động dùng `SEL.reducedMotion`.

- [ ] **Step 5: `preferences.css`:** mọi selector trong khối giảm chuyển động bắt đầu bằng `:where(:root:not([data-flg-motion-always]))` rồi tới selector cũ; riêng `:where(.flg-kanban-card[data-moved][data-current])::before` thành `:where(:root:not([data-flg-motion-always]) .flg-kanban-card[data-moved][data-current])::before` (độ ưu tiên giữ nguyên). Chú thích đầu khối thêm một câu vì sao có điều kiện này.

- [ ] **Step 6: Chạy lại** hai lệnh của Step 2 và cả project `scripts` (`css-split`, `app-shell-css` đọc cùng CSS). Expected: PASS.

- [ ] **Step 7: Story** `src/docs/Motion.stories.tsx`, `title: 'Foundation/Motion'`, `tags: ['no-visual']`:
  - `Levels`: ba khung `data-testid="none|lively|soft-in-lively"`; đọc `--flg-duration-normal` và `--flg-press-scale` bằng `getComputedStyle`: `300ms`/`0.965`, `520ms`/`0.92`, `300ms`/`0.965`.
  - `AlwaysOn` (Chromium, qua `cdp()` như `InlineEdit.stories.tsx`; engine khác `console.info` rồi thôi): một `Progress` không giá trị và một khung `data-flg-motion="lively"`. Bật `prefers-reduced-motion: reduce`: cả hai khung `0ms`, `fill.getAnimations()` rỗng. Đặt `data-flg-motion-always` lên `document.documentElement`: `300ms`, khung lively `520ms`, `fill.getAnimations()` có một. Khối `finally` gỡ thuộc tính và bỏ giả lập.

- [ ] **Step 8: Docs.** `Theming.mdx`: mục mới `## Motion` trước "Reduced motion", gồm câu mở đầu, ví dụ `<html data-flg-motion="lively" data-flg-motion-always>`, bảng hai thuộc tính, `<TokenTable columns={{ soft: motion.soft, lively: motion.lively, reduced: reducedMotion }} />` (một câu: hai đường cong bị bỏ trống ở `lively` thì như `soft`), câu khuyên để `data-flg-motion-always` là lựa chọn của từng người dùng vì có người chóng mặt, và cách giữ thời lượng của `0.8.0`:

```css
@media (prefers-reduced-motion: no-preference) {
  :root,
  [data-flg-motion] {
    --flg-duration-fast: 120ms;
    --flg-duration-normal: 200ms;
  }
}
```

  kèm lý do có `@media`: khai báo ngoài layer thắng cả khối giảm chuyển động. Mục "Reduced motion" bỏ bảng riêng, trỏ lên bảng trên. `Accessibility.mdx`, `GettingStarted.mdx`: thêm một câu về `data-flg-motion-always`.

- [ ] **Step 9: Chạy** `pnpm gen:theme && pnpm typecheck && pnpm lint && pnpm format:check`, story `src/docs/Motion.stories.tsx` ở ba engine, `src/components/progress`, `src/components/skeleton`, `src/components/inline-edit`, `src/components/kanban/KanbanDragging.stories.tsx` ở Chromium (các story `reduced-motion`). Expected: PASS.

- [ ] **Step 10: Commit** `feat(theme): add two levels of motion and an opt-out of reduced motion`

### Task 2: Phản hồi của Checkbox, Radio, Switch, Rating, Progress, Nav

**Files:**
- Create: `src/internal/motion.ts`, `src/internal/motion.test.ts`
- Modify: `src/components/kanban/kanban-drag-dom.ts` (nhập `msOf`), `src/components/checkbox/Checkbox.tsx`, `src/components/rating/Rating.tsx`, `src/components/nav/Nav.tsx`, `src/styles/components/{checkbox,radio,switch,rating,progress,nav}.css`
- Test: `Checkbox.stories.tsx`, `RadioGroup.stories.tsx`, `Rating.stories.tsx`, `Progress.stories.tsx`, `Nav.stories.tsx`, `Nav.test.tsx`

**Interfaces:**
- Consumes: token của Task 1.
- Produces, trong `src/internal/motion.ts`:

```ts
/** A duration of the theme in milliseconds: `ms` or `s`; 0 for anything else. */
export function msOf(value: string): number;
/**
 * Runs `frames` on `el` over `--flg-duration-normal` of `el`. Null, and nothing runs, when that is
 * 0ms (reduced motion), or when the engine has no Web Animations or cannot read the easing.
 */
export function play(
  el: Element,
  frames: Keyframe[],
  options: { easing: 'spring' | 'ease-out'; delay?: number },
): Animation | null;
/** A mark the user has just made (a check, a star) swells once. */
export function pop(el: Element | null): void;
/** What has just become the current one of its kind grows from the size of a pressed button. */
export function growIn(el: Element | null): void;
```

  `play` dùng `fill: 'backwards'`; `'spring'` đọc `--flg-ease-spring` của `el`. Khung hình viết bằng biến CSS, không đọc số: `pop` là `scale` `1` → `calc(1 + 5 * (1 - var(--flg-press-scale)))` → `1` với `ease-out`; `growIn` là `var(--flg-press-scale)` → `1` với `spring` (đã thử `var()` và `calc()` trong Web Animations ở ba engine).

- [ ] **Step 1: Unit test đỏ** `motion.test.ts` (jsdom không có `animate`: gắn `Element.prototype.animate = vi.fn()` trong `beforeEach`, gỡ trong `afterEach`; token đặt bằng `el.style.setProperty`):

```ts
it.each([['300ms', 300], ['0.3s', 300], [' 0ms', 0], ['', 0], ['-5ms', 0], ['12px', 0]])('msOf(%j) is %d', …);
it('does nothing at 0ms', () => { …'--flg-duration-normal': '0ms'…; expect(play(el, FRAMES, { easing: 'spring' })).toBeNull(); expect(animate).not.toHaveBeenCalled(); });
it('does nothing without Web Animations', () => { delete Element.prototype.animate…; expect(() => pop(el)).not.toThrow(); });
it('gives up on an easing the engine cannot read', () => { animate.mockImplementation(() => { throw new TypeError(); }); expect(play(el, FRAMES, { easing: 'spring' })).toBeNull(); });
it('reads the duration and the spring of the element', () => { pop/growIn…; expect(animate).toHaveBeenCalledWith(expect.any(Array), { duration: 300, delay: 0, easing: 'linear(0, 1)', fill: 'backwards' }); });
```

- [ ] **Step 2: Chạy, thấy đỏ,** viết `motion.ts` (dời `msOf` nguyên văn từ `kanban-drag-dom.ts`, nơi đó nhập lại), chạy lại `src/internal/motion.test.ts src/components/kanban`. Expected: PASS ở `unit` và `unit-react18`.

- [ ] **Step 3: Checkbox.** CSS: hai `svg` cùng ô (`grid-area: 1 / 1`), không còn `display: none`; lúc chưa chọn `visibility: hidden`. Dấu ✓: `stroke-dasharray: 12`, `stroke-dashoffset: 12` → `0`; vạch lưng chừng: `scale: 0 1` → không đặt. Cả hai: transition của thuộc tính đó `var(--flg-duration-normal) ease-out`, kèm `visibility var(--flg-duration-normal)`. JS: `handleChange` gọi `pop(box)` khi `event.target.checked` là `true`.
  Story `ChecksWithAPop` (`no-visual`, khung `--flg-duration-normal: 10s`): lúc hiện ra với `defaultChecked`, `box.getAnimations({ subtree: true })` rỗng; click một ô chưa chọn: trên `box` có một animation không phải `CSSTransition`; đặt `updateTiming({ easing: 'linear' })`, `currentTime = 5000` thì `scale` đọc được gần `1.175` (sai số 0.005); bỏ chọn: không có animation nào trên `box`; đổi `checked` từ ngoài bằng một nút khác: không có.

- [ ] **Step 4: Radio.** `::after` luôn có ở mọi `.flg-radio-dot`, `scale: 0`, transition `scale var(--flg-duration-normal) var(--flg-ease-spring)`; khi chọn `scale: none`. Các rule forced colors giữ nguyên. Story có sẵn của `radio-group` phải qua; thêm vào một story `no-visual` phép đo: radio không chọn có `::after` `scale` là `0`, radio chọn là `none`.

- [ ] **Step 5: Switch, Rating, Progress.** `.flg-switch-thumb` và `.flg-rating-star` đổi nhịp sang `--flg-ease-spring`; `.flg-progress-fill` đổi nhịp và nhận `max-width: 100%`. Rating: `onChange` của radio gọi `choose(step)` rồi `pop(event.currentTarget.closest('.flg-rating-star'))`; xoá mức chọn thì không. Story `Progress` mới `StaysInItsTrack` (`no-visual`, `variant="glow"`, `data-flg-motion="lively"`, 10s): đổi `value` 40 → 100, đặt `currentTime` 4000 (lò xo đang vượt) thì `fill` không rộng hơn `track`.

- [ ] **Step 6: Nav.** `.flg-nav-item` thêm `transition: background-color, color` với `--flg-duration-fast` và `--flg-ease`. `NavItem` giữ ref riêng (`mergeRefs`), và trong `useIsoLayoutEffect` gọi `growIn(own.current)` khi `aria-current` của lần commit này là `'page'` mà lần commit trước thì không; lần hiện đầu không chạy. Unit test (`Nav.test.tsx`, React 18 và 19, có `StrictMode`): `animate` không được gọi khi mount với `active`; được gọi đúng một lần trên link vừa thành `active` khi `rerender`, không gọi trên link vừa mất.

- [ ] **Step 7: Chạy** unit của sáu component; story của `checkbox`, `radio-group`, `switch`, `rating`, `progress`, `nav`, `table`, `app-shell` ở ba engine; `pnpm typecheck && pnpm lint && pnpm format:check`. Expected: PASS.

- [ ] **Step 8: Commit** `feat: draw the marks of checkboxes and radios, and answer a choice with a pop`

### Task 3: Nút co khi nhấn, menu đứng yên theo nút

**Files:**
- Modify: `src/styles/components/button.css`, `src/internal/use-floating.ts`
- Test: `src/internal/use-floating.test.tsx`, `src/components/button/Button.stories.tsx`, `src/components/dropdown-menu/DropdownMenu.stories.tsx`

**Interfaces:**
- Consumes: `--flg-press-scale`, `--flg-ease-spring`.
- Produces: `useFloating` không đổi chữ ký; với phần tử `.flg-button` nó đưa cho Floating UI một `VirtualElement` có `contextElement` là chính nút.

- [ ] **Step 1: Story đỏ** trong `Button.stories.tsx`, `PressedAtTheEdge` (`no-visual`, con trỏ thật qua `realUserEventFor`): một nút rộng 344px nằm khít trong khung `overflow: auto` rộng 344px, `data-flg-motion="lively"`. `real.click(button, { position: { x: 1, y: 20 }, delay: 350 })`, rồi ở `x: 343`, `y: 0.6` (giữa nút), `y` sát đáy: mỗi lần `onClick` tăng một; trong lúc giữ, mỗi khung hình `clientWidth` và `clientHeight` của khung không đổi. Một nút `disabled` và một nút `loading`: `scale` khi giữ là `none`.

- [ ] **Step 2: Unit test đỏ** trong `use-floating.test.tsx`: nút có lớp `flg-button`, `getComputedStyle(nút).scale` là `0.5`, `getBoundingClientRect` trả `{ x: 100, y: 50, width: 50, height: 20 }` (đang co một nửa); đặt `bottom`/`start`, `offset: 4`: đặt `document.documentElement.clientWidth` và `clientHeight` là `1000` để `flip` và `shift` không can thiệp; `left` là `75px`, `top` là `84px` (hình lúc nghỉ: x 75, y 40, rộng 100, cao 40). Cùng số đó mà không có lớp `flg-button`: `left` `100px`, `top` `74px`.

- [ ] **Step 3: CSS của nút:**

```css
.flg-button {
  /* thêm vào danh sách transition sẵn có */
  scale var(--flg-duration-fast) var(--flg-ease-spring);
}
/* An <input> has no ::before to keep its edges under the pointer, so it does not shrink. */
.flg-button:not(:disabled, [aria-disabled='true'], input):active {
  scale: var(--flg-press-scale);
}
/* A press near the edge of a button that shrinks would be let go outside it, and be no click. This
   box grows as the button shrinks, so the two together stay the size of the button at rest; a box
   that is only larger would give the scroll box around the button a scrollbar for a moment. */
.flg-button:not(:disabled, [aria-disabled='true'], input):active::before {
  content: '';
  position: absolute;
  inset: -1px;
  scale: calc(1 / var(--flg-press-scale));
  transition: scale var(--flg-duration-fast) var(--flg-ease-spring);
}
@starting-style {
  .flg-button:not(:disabled, [aria-disabled='true'], input):active::before {
    scale: 1;
  }
}
```

- [ ] **Step 4: `useFloating`:** trong `start()`, `ref` là `Element` khớp `.flg-button` thì dùng một `VirtualElement` cho `computePosition` và `autoUpdate`, có `contextElement: ref` và `getBoundingClientRect` chia hình đo được cho `scale` đang tính của nó, giữ nguyên tâm; `scale` là `none` hay không đọc được thì trả hình đo được. `animationsAround(ref)` vẫn nhận phần tử thật.

- [ ] **Step 5: Story** trong `DropdownMenu.stories.tsx`, `StaysPutAsItsButtonRises` (`no-visual`, con trỏ thật, `data-flg-motion="lively"`): click nút với `delay: 350`; từ lúc menu hiện, ghi `menu.style.left` mỗi khung hình trong 600 ms: chỉ một giá trị sau lần đặt đầu.

- [ ] **Step 6: Chạy** unit `src/internal` (18 và 19); story `button`, `icon-button`, `dropdown-menu`, `popover`, `user-menu`, `search-field`, `pagination`, `calendar` ở ba engine. Expected: PASS.

- [ ] **Step 7: Commit** `feat(button): shrink a pressed button without losing presses at its edges`

### Task 4: Ô nổi bung ra từ phía nút

**Files:**
- Modify: `src/styles/components/floating.css`; bỏ `transition` của `opacity`/`translate` trong `menu.css`, `popover.css`, `date-picker.css`, `tooltip.css`
- Test: `src/docs/Motion.stories.tsx`

**Interfaces:**
- Consumes: `data-side`, `data-align` do `useFloating` ghi; token của Task 1.
- Produces: keyframe `flg-float-fade`, `flg-float-in`; biến nội bộ `--flg-float-x`, `--flg-float-y`, `--flg-float-shift`, `--flg-float-scale`, `--flg-float-origin-x`, `--flg-float-origin-y`. Áp cho `.flg-popover`, `.flg-menu`, `.flg-date-picker-popup`, `.flg-tooltip` (mọi overlay nổi của thư viện dùng một trong bốn lớp này, kể cả TimePicker, popup lọc của DataGrid, flyout của Nav).

- [ ] **Step 1: Story đỏ** trong `Motion.stories.tsx`:
  - `OpensFromItsTrigger`: khung `--flg-duration-normal: 10s`; bốn `DropdownMenu` (`side` bottom/right/left, và một cái đặt sát đáy cửa sổ để bị lật), mỗi cái ở cả hai mức. Mở, chờ `data-side`, dừng mọi animation của panel ở `currentTime = 0`, đọc:

| `data-side` | `data-align` | `translate` (Mềm / Sống động) | `transform-origin` |
|---|---|---|---|
| bottom | start | `0px -7px` / `0px -15px` | trái, trên |
| top (bị lật) | start | `0px 7px` / `0px 15px` | trái, dưới |
| right | start | `-7px` / `-15px` | trái, trên |
| left | start | `7px` / `15px` | phải, trên |

    `scale` `0.92` / `0.8`, `opacity` `0`. Mức Sống động đặt `currentTime = 4000`: `opacity` không quá `1`, `scale` lớn hơn `1` (nảy).
  - `TooltipOnlyFades`: Tooltip ở mức Sống động: `scale` `1`, dịch `4px` như hôm nay.

- [ ] **Step 2: Viết lại `floating.css`** (thay cả khối `@starting-style`): bốn lớp đặt lại **mọi** biến nội bộ về mặc định (biến CSS được thừa kế, menu con nằm trong menu cha), Tooltip đặt `--flg-float-shift: 4px` và `--flg-float-scale: 1`, các lớp khác `calc(0.5 * var(--flg-motion-shift))` và `var(--flg-motion-scale)`; `data-side` đặt hướng và một trục của gốc, `data-align` đặt trục kia; `:popover-open` chạy hai keyframe:

```css
animation:
  flg-float-fade var(--flg-duration-normal) var(--flg-ease) backwards,
  flg-float-in var(--flg-duration-normal) var(--flg-ease-spring) backwards;
```

  Chú thích nêu vì sao không dùng `@starting-style` (spec §3.9: hướng chốt trước khi Floating UI lật).

- [ ] **Step 3: Chạy** story `src/docs/Motion.stories.tsx`, `dropdown-menu`, `context-menu`, `popover`, `tooltip`, `select`, `combobox`, `date-picker`, `date-range-picker`, `date-time-picker`, `month-picker`, `time-picker`, `nav`, `inline-edit`, `data-grid/DataGridFiltering.stories.tsx` ở ba engine. Story đo hình khi ô còn đang bung thì thêm `settled`. Expected: PASS.

- [ ] **Step 4: Commit** `feat: open menus, popovers and pickers from the side of their trigger`

### Task 5: Mục trong menu vào lần lượt

**Files:**
- Modify: `src/internal/motion.ts`, `src/styles/components/menu.css`, `src/components/menu/MenuPanel.tsx`, `src/components/select/Select.tsx`, `src/components/combobox/Combobox.tsx`, `src/components/time-picker/TimePicker.tsx`
- Test: `src/internal/motion.test.ts`, `src/docs/Motion.stories.tsx`

**Interfaces:**
- Consumes: `play` (Task 2), `onPlaced` của `useFloating` (gọi một lần mỗi lần mở, sau khi danh sách đã cuộn tới mục đang chọn).
- Produces: `staggerIn(panel: HTMLElement | null): void` trong `motion.ts`: tối đa 8 phần tử `.flg-menu-item` đầu tiên đang nằm trong vùng thấy của `panel`, có `closest('.flg-menu') === panel`; mục thứ `i` chạy `[{ opacity: 0, translate: '0 var(--flg-motion-shift)' }, { opacity: 1, translate: '0 0' }]`, nhịp `spring`, trễ `i × 0.7 × --flg-stagger`. Không làm gì khi `--flg-stagger` là 0.

- [ ] **Step 1: Unit test đỏ:** 12 mục, chỉ 8 mục có `animate` được gọi; độ trễ `[0, 18.2, 36.4, …]` với `26ms`; mục của menu con (nằm trong `.flg-menu` khác) không được gọi; `--flg-stagger: 0ms` thì không gọi lần nào và panel không có `data-staggering`. jsdom không có bố cục: test gán `offsetTop`, `offsetHeight`, `clientHeight`, `scrollHeight` cho panel và các mục (30px một mục, panel 320px).

- [ ] **Step 2: Viết `staggerIn`.** Thấy hay không tính bằng `offsetTop`, `offsetHeight`, `scrollTop`, `clientHeight` (không bằng hình chữ nhật đo được, vì panel đang bị thu nhỏ); dừng duyệt khi đủ 8 hay khi qua đáy vùng thấy. Nếu panel chưa cuộn được (`scrollHeight <= clientHeight` trước khi chạy) thì trong lúc chạy nó có `data-staggering`, gỡ khi mọi animation của **lần gọi đó** xong hay bị huỷ, trừ khi một lần mở sau đã bắt đầu (so bằng một `WeakMap<Element, symbol>`); CSS: `.flg-menu[data-staggering] { overflow-y: hidden; }`. Panel vốn đã cuộn được thì không có thuộc tính này và cuộn như thường. Chú thích: các mục bắt đầu ở dưới chỗ của mình nên làm panel dài ra và lóe thanh cuộn.

- [ ] **Step 3: Gọi** ở cuối `onPlaced` của bốn nơi, sau phần cuộn. Không gọi khi danh sách của Combobox đổi vì gõ chữ.

- [ ] **Step 4: Story** trong `Motion.stories.tsx` (`--flg-duration-normal: 10s`):
  - `MenuItemsFollow`: menu 10 mục: 8 mục đầu có một animation với `getComputedTiming().delay` tăng dần, hai mục sau không có; `offsetWidth - clientWidth` của panel bằng lúc đứng yên.
  - `LongSelectFollowsFromTheChosenOne`: Select 60 mục, chọn mục 40: mục 40 nằm trong vùng thấy, mục 1 không có animation, tám mục có animation đều nằm trong vùng thấy.
  - `FilteringDoesNotReplay`: Combobox: mở bằng phím ↓, `finish()` mọi animation, gõ một chữ: không mục nào có animation đang chạy.
  - `ReopenedAtOnce` (thời lượng thật, `data-flg-motion="lively"`): mở, đóng bằng Esc, mở lại trong cùng một khung hình; `await settled(menu)`; mọi mục `opacity` `1`, không còn `data-staggering`.

- [ ] **Step 5: Chạy** unit của `motion.test.ts`, `menu`, `select`, `combobox`, `time-picker` (18 và 19); story như Task 4 Step 3 với các thư mục menu, select, combobox, time-picker ở ba engine. Expected: PASS.

- [ ] **Step 6: Commit** `feat: let the items of a menu follow one another as it opens`

### Task 6: Dialog và Toast mở theo mức

**Files:**
- Modify: `src/styles/components/dialog.css`, `src/styles/components/toast.css`, `src/components/drawer/Drawer.stories.tsx` (chú thích "200ms default" → "300ms default")
- Test: `src/docs/Motion.stories.tsx`

**Interfaces:**
- Consumes: token của Task 1. Produces: không có gì cho task sau; Plan B dùng lại đúng các giá trị đầu này làm đích khi đóng.

- [ ] **Step 1: Story đỏ** (`--flg-duration-normal: 10s`, hai mức), dừng ở `currentTime = 0`:
  - `DialogRises`: Dialog thường và Dialog `movable`: `transform` của `.flg-dialog-panel` là `matrix(0.92, 0, 0, 0.92, 0, 21)` / `matrix(0.8, 0, 0, 0.8, 0, 45)`, `opacity` `0`; `translate` và `scale` của Dialog `movable` không có animation nào.
  - `DrawerDoesNotBounce`: `getTiming().easing` của transition `transform` của Drawer là `cubic-bezier(0.2, 0, 0, 1)`.
  - `ToastSlidesFromItsEdge`: vùng `bottom-right`: `translate` `0px 28px` / `0px 60px`, `scale` `0.92` / `0.8`; vùng `top-center`: `0px -28px` / `0px -60px`.

- [ ] **Step 2: CSS.** Dialog: `@starting-style` của panel `opacity: 0; transform: translateY(calc(1.5 * var(--flg-motion-shift))) scale(var(--flg-motion-scale))`; transition `transform` (cả hai rule, thường và `[data-movable]`) đổi sang `--flg-ease-spring`, `opacity` và `::backdrop` giữ `--flg-ease`. Toast: `@starting-style` `translate: 0 calc(2 * var(--flg-motion-shift))` (âm ở vùng `top`), `scale: var(--flg-motion-scale)`; `transition` thêm `scale`, và `translate`, `scale` dùng `--flg-ease-spring`. Sửa câu "there is no exit animation yet" chỉ khi nó sai (Plan B mới thêm phần đóng, nên giữ).

- [ ] **Step 3: Chạy** story `Motion.stories.tsx`, `dialog`, `drawer`, `toast`, `app-shell`, `data-grid/DataGridEditing.stories.tsx`, `kanban/KanbanMoving.stories.tsx` ở ba engine. Expected: PASS.

- [ ] **Step 4: Commit** `feat: raise dialogs and toasts by the level of motion`

### Task 7: Công tắc trên thanh công cụ, quét lại mọi story, số đo

**Files:**
- Modify: `.storybook/preview.tsx`, `.size-limit.json`, docs của component có câu về chuyển động đã sai, các story còn đo sớm

- [ ] **Step 1: Toolbar "Motion"** trong `preview.tsx`: `globalTypes.motion`, `initialGlobals.motion: 'system'`, ba mục: `system` ("As the device asks"), `soft` ("Always on: soft"), `lively` ("Always on: lively"). Một decorator ghi lên `document.documentElement`: `system` gỡ `data-flg-motion` và `data-flg-motion-always`; hai mục kia đặt `data-flg-motion-always=""` và `data-flg-motion`. Chú thích: thuộc tính thứ hai chỉ có nghĩa ở `<html>`, nên không đặt lên khung `.flg-stage`. Decorator chỉ ghi khi giá trị đổi, để không gỡ thuộc tính mà `AlwaysOn` tự đặt giữa hai lần vẽ.

- [ ] **Step 2: Quét.** Mỗi thư mục story chưa chạy ở Task 1–6 (`accordion`, `alert`, `avatar`, `badge`, `breadcrumb`, `card`, `description-list`, `divider`, `empty-state`, `field`, `file-upload`, `indicator`, `input`, `kbd`, `list`, `number-input`, `segmented-control`, `slider`, `spinner`, `stat`, `stepper`, `surface`, `tabs`, `tag-input`, `textarea`, `theme-switch`, `timeline`, sáu file `data-grid`, bốn file `kanban`, `src/docs`) ở Chromium; `data-grid`, `kanban`, `tabs`, `list`, `src/docs` thêm Firefox và WebKit. Rồi mọi thư mục có overlay một lần `storybook-dark` Chromium. Story đỏ vì đo sớm: `settled`. Story đỏ vì lý do khác: tìm nguyên nhân gốc trong lib, không sửa story.

- [ ] **Step 3: Docs của component:** `grep -rn "120ms\|200ms\|duration-\|transition\|motion" src --include=*.mdx`; sửa câu đã sai. Không thêm mục mới (trang Motion thuộc Plan C).

- [ ] **Step 4: Số đo:** `pnpm build && pnpm size:record`; so với `size-before.json`, ghi số tăng vào ledger. "JS (Button)" không được tăng (phần của nút chỉ là CSS); tăng quá 1 200 B ở `styles.css` hay 900 B ở "JS (all exports)" thì dừng và tìm lý do.

- [ ] **Step 5: Commit** `chore(storybook): add a Motion switch to the toolbar`, `test: wait for overlays to open before measuring them`, `chore: record size limits`

### Kiểm tra cuối

1. `pnpm lint && pnpm format:check && pnpm typecheck`
2. `pnpm vitest run --project unit --maxWorkers=3`, rồi `unit-react18`, rồi `scripts`.
3. `pnpm build && pnpm check:package && pnpm check:contrast && pnpm build-storybook && pnpm check:docs-tables`
4. `git diff --stat "$(git merge-base HEAD main)" -- tests/visual/__screenshots__ src/index.ts package.json` rỗng.
5. `grep -rn "matchMedia" src --include=*.ts --include=*.tsx | grep -v "stories\|test"` không có dòng nào nói về `reduced-motion`.

### Bước của controller

1. **Hình lúc đứng yên:** một kịch bản ở `.superpowers/phase-10/p10a/` (không vào repo) chụp mọi story có ảnh chuẩn từ `storybook-before` và từ bản mới, cùng máy, Chromium, light và dark, `animations: 'disabled'`, rồi so từng byte. Mỗi ảnh khác nhau là một lỗi phải giải thích trước khi hỏi push, vì job visual của CI sẽ đỏ đúng ở đó.
2. **Xem chuyển động thật:** quay khung hình của menu, Dialog, Toast, nút, Checkbox ở hai mức từ bản mới, đặt cạnh khung hình của mockup; lệch thông số thì sửa.
3. Hỏi chủ dự án có push và mở PR không. Mô tả PR nêu: hai token cũ đổi giá trị, các điểm "Claude chốt", số size-limit, những gì chưa kiểm (Safari 17.4 thật, Remote Desktop), và cách tự xem bằng mục Motion trên thanh công cụ.
