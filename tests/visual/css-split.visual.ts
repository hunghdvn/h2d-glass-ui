import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';
import { existsSync, readFileSync } from 'node:fs';
import { buildCss, stylesheetOrderRisks } from '../../scripts/lib/css-split';
import type { OrderRisk } from '../../scripts/lib/css-split';
import { viewportFromTags } from '../../scripts/lib/viewport-tag';

/**
 * core.css and data-grid.css are derived from styles.css (scripts/lib/css-split.ts): loaded one after
 * the other they must give every element the same computed style that styles.css gives it, though the
 * rules of the DataGrid come after every rule of the core and not among them. And core.css alone must
 * give the components around the grid (the Table it builds on, and those that open popups) what
 * styles.css gives them. Each page loads once; the library's stylesheet is swapped for one way of
 * loading the CSS, then for the other, and the two computed styles of every element (and of its
 * ::before and ::after) are compared. The CSS is split here, as the build splits it, so this job needs
 * no build of the package.
 *
 * A reading sees each element in one state: no pointer, no focus, no drag. So the rules of the grid
 * that a later rule of the core could override in styles.css, and no longer can once they are loaded
 * after it (`orderRisks`, found in the CSS whatever the state), are looked for in the page: no element
 * of a grid page may be matched by both.
 */

interface IndexEntry {
  id: string;
  type: 'story' | 'docs';
  tags?: string[];
}

const INDEX = 'storybook-static/index.json';
if (!existsSync(INDEX)) throw new Error(`${INDEX} is missing. Run "pnpm build-storybook" first.`);
const entries = Object.values(
  (JSON.parse(readFileSync(INDEX, 'utf8')) as { entries: Record<string, IndexEntry> }).entries,
);

const { full, core, separate } = buildCss();
const dataGrid = separate['data-grid.css']!;
const RISKS = stylesheetOrderRisks();

/**
 * The preview's own stylesheets, after the library's as .storybook/preview.tsx imports them. Storybook
 * bundles them with the library's, so they are switched off with it and put back after each way of
 * loading the library: without the stage, the grids would lay out anew and re-render between readings.
 */
const PREVIEW = [
  'src/styles/generated/simulate.css',
  '.storybook/stage.css',
  '.storybook/docs.css',
].map((path) => readFileSync(path, 'utf8'));

/** Every property the stylesheet declares, custom properties too: what the comparison reads. */
const PROPS = [
  ...new Set(Array.from(full.matchAll(/[{;](-{0,2}[a-zA-Z][\w-]*)\s*:/g), (match) => match[1]!)),
];

const GRID = entries.filter(
  (entry) => entry.id.startsWith('components-datagrid') || entry.id === 'examples-data-grid--docs',
);
const SAMPLE = entries.filter(
  (entry) =>
    entry.type === 'story' &&
    [
      'components-table-',
      'components-select-',
      'components-dropdownmenu-',
      'components-popover-',
      'components-datepicker-',
    ].some((prefix) => entry.id.startsWith(prefix)),
);

const MEDIA = {
  normal: undefined,
  'contrast-more': { contrast: 'more' },
  'forced-colors': { forcedColors: 'active' },
} as const;
type Mode = keyof typeof MEDIA;

type Run = ['light' | 'dark', Mode];

/**
 * A page that shows a look: a docs page, which renders every story of its title, or a story with a
 * baseline of its own. The others (`no-visual`) test behaviour on the same grids, so they are read in
 * the light theme only, without a preference: reading each of them in every mode took the file from
 * under 2 minutes to over 5 on 8 workers, for what the looks already cover.
 */
const showsLook = (entry: IndexEntry) =>
  entry.type === 'docs' || !entry.tags?.includes('no-visual');

const PAIRS: Array<{
  pages: IndexEntry[];
  split: string[];
  label: string;
  runs: (entry: IndexEntry) => Run[];
  /** The order risks looked for in each page, in its light and normal run. */
  risks: OrderRisk[];
}> = [
  {
    pages: GRID,
    split: [core, dataGrid],
    label: 'core.css + data-grid.css',
    risks: RISKS,
    runs: (entry) =>
      showsLook(entry)
        ? [
            ['light', 'normal'],
            ['light', 'contrast-more'],
            ['light', 'forced-colors'],
            ['dark', 'normal'],
          ]
        : [['light', 'normal']],
  },
  {
    pages: SAMPLE,
    split: [core],
    label: 'core.css',
    risks: [],
    runs: (entry) =>
      showsLook(entry)
        ? [
            ['light', 'normal'],
            ['light', 'forced-colors'],
          ]
        : [['light', 'normal']],
  },
];

/** The part of Storybook's preview that says where the render of the story is. */
interface StorybookWindow {
  __STORYBOOK_PREVIEW__?: { currentRender?: { phase?: string } };
}

/** Puts these stylesheets in place of the library's (and the stage's), in order. Runs in the page. */
function useSheets(texts: string[]) {
  for (const sheet of Array.from(document.styleSheets)) {
    const owner = sheet.ownerNode as Element | null;
    if (owner?.hasAttribute('data-css-split')) continue;
    let library = false;
    try {
      library = Array.from(sheet.cssRules).some((rule) => rule.cssText.includes('flg-'));
    } catch {
      // A stylesheet of another origin cannot be read; the library's is never one.
    }
    if (library) sheet.disabled = true;
  }
  for (const node of Array.from(document.querySelectorAll('style[data-css-split]'))) node.remove();
  for (const text of texts) {
    const style = document.createElement('style');
    style.setAttribute('data-css-split', '');
    style.textContent = text;
    document.head.append(style);
  }
}

/**
 * Lets the styles settle and holds every animation still: a transition jumps to its end, any other
 * animation stops at its start, so two readings see the same thing. Runs in the page.
 */
async function settle() {
  const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
  await frame();
  await frame();
  for (const animation of document.getAnimations()) {
    if (animation instanceof CSSTransition) animation.finish();
    else {
      animation.pause();
      animation.currentTime = 0;
    }
  }
}

/**
 * Reads the computed style of every element and pseudo-element, but the `<style>` elements this test
 * puts in (one for styles.css, two for the split files, so they would shift every element after them).
 * With `store`, keeps it in the page; without, compares it with the one kept and gives back the first
 * differences. Runs in the page.
 */
function readStyles({ props, store }: { props: string[]; store: boolean }) {
  const kept = window as unknown as { __cssSplit?: string[][] };
  const labels: string[] = [];
  const values: string[][] = [];
  Array.from(document.querySelectorAll('*:not([data-css-split])')).forEach((element, index) => {
    const name = `${index} ${element.tagName.toLowerCase()}${
      typeof element.className === 'string' && element.className.trim()
        ? `.${element.className.trim().split(/\s+/)[0]}`
        : ''
    }`;
    for (const pseudo of [null, '::before', '::after']) {
      const style = getComputedStyle(element, pseudo);
      labels.push(`${name}${pseudo ?? ''}`);
      // A ::before or ::after that is not generated has no box: its `content` alone is read, and a
      // rule that generates it under one way of loading and not the other still shows.
      const absent = pseudo !== null && (style.content === 'none' || style.content === 'normal');
      values.push(
        absent ? [`content: ${style.content}`] : props.map((prop) => style.getPropertyValue(prop)),
      );
    }
  });
  if (store) {
    kept.__cssSplit = values;
    return [];
  }
  const before = kept.__cssSplit ?? [];
  if (before.length !== values.length) {
    return [
      `${before.length} elements and pseudo-elements with styles.css, ${values.length} after`,
    ];
  }
  const differences: string[] = [];
  for (let at = 0; at < values.length && differences.length < 20; at += 1) {
    props.forEach((prop, column) => {
      const was = before[at]![column];
      const now = values[at]![column];
      if (was !== now && differences.length < 20) {
        differences.push(`${labels[at]} ${prop}: ${was} → ${now}`);
      }
    });
  }
  return differences;
}

/** The order risks of which one element of the page matches both selectors. Runs in the page. */
function sharedElements(risks: OrderRisk[]) {
  return risks.flatMap((risk) => {
    const element = Array.from(document.querySelectorAll(risk.core)).find((candidate) =>
      candidate.matches(risk.moved),
    );
    if (!element) return [];
    const tag = `<${element.tagName.toLowerCase()} class="${element.getAttribute('class') ?? ''}">`;
    return [`${risk.property}: ${risk.moved} and ${risk.core}, both on ${tag}`];
  });
}

/** Waits until the number of elements in the page has not changed for `ms`. */
async function heldFor(page: Page, ms: number) {
  await page.evaluate(() => {
    delete (window as unknown as { __cssSplitCount?: number }).__cssSplitCount;
  });
  await page.waitForFunction(
    (hold) => {
      const held = window as unknown as { __cssSplitCount?: number; __cssSplitSince?: number };
      const count = document.querySelectorAll('*').length;
      if (held.__cssSplitCount !== count) {
        held.__cssSplitCount = count;
        held.__cssSplitSince = performance.now();
        return false;
      }
      return performance.now() - (held.__cssSplitSince ?? 0) >= hold;
    },
    ms,
    { polling: 100, timeout: 90_000 },
  );
}

async function open(page: Page, entry: IndexEntry, theme: string) {
  await page.setViewportSize(viewportFromTags(entry.tags));
  await page.goto(`/iframe.html?id=${entry.id}&viewMode=${entry.type}&globals=theme:${theme}`);
  if (entry.type === 'docs') {
    await page.locator('.sbdocs-content').first().waitFor();
    // A docs page goes on rendering its stories well after its text shows (one went from 915 elements
    // to 12 516 between two readings), so it is read once the number of elements has held for 1.5s.
    await heldFor(page, 1500);
  } else {
    await page.getByTestId('flg-stage').waitFor();
    await page.waitForFunction(
      () => (window as StorybookWindow).__STORYBOOK_PREVIEW__?.currentRender?.phase === 'finished',
    );
  }
  await page.waitForFunction(() => Array.from(document.images).every((image) => image.complete));
  await page.evaluate(async () => {
    await document.fonts.ready;
  });
}

for (const pair of PAIRS) {
  for (const entry of pair.pages) {
    for (const [theme, mode] of pair.runs(entry)) {
      // The tag lets CI run these on a runner of their own (.github/workflows/ci.yml).
      const title = `${entry.id} · ${theme} · ${mode} · ${pair.label}`;
      test(title, { tag: '@css-split' }, async ({ page }) => {
        test.setTimeout(entry.type === 'docs' ? 120_000 : 60_000);
        const media = MEDIA[mode];
        if (media) await page.emulateMedia(media);
        await open(page, entry, theme);
        if (theme === 'light' && mode === 'normal') {
          const shared = await page.evaluate(sharedElements, pair.risks);
          expect(shared, 'rules whose order the split changes, on one element').toEqual([]);
        }
        // Each way of loading is followed by the preview's own sheets, and read once the grids have
        // re-rendered to its layout, if they do (a measured width, a virtual window).
        await page.evaluate(useSheets, [full, ...PREVIEW]);
        await heldFor(page, 500);
        await page.evaluate(settle);
        await page.evaluate(readStyles, { props: PROPS, store: true });
        await page.evaluate(useSheets, [...pair.split, ...PREVIEW]);
        await heldFor(page, 500);
        await page.evaluate(settle);
        const differences = await page.evaluate(readStyles, { props: PROPS, store: false });
        expect(differences, `${pair.label} against styles.css`).toEqual([]);
      });
    }
  }
}
