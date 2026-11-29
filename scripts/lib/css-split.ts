import browserslist from 'browserslist';
import { browserslistToTargets, bundle, transform } from 'lightningcss';
import type { Rule, Selector, SelectorList, Targets } from 'lightningcss';

/**
 * The library's stylesheet, `styles.css`, and two smaller ones derived from it (spec "CSS entry
 * points"): `core.css`, everything but the separate components, and one file per separate component,
 * loaded after the core. The sources are not split: the rules of a separate component sit in its own
 * file and, for the preferences, among the rules of the others, and `styles.css` keeps its order.
 */

/** The cascade layers of the library, in the order every stylesheet declares them. */
export const LAYER_ORDER: readonly string[] = [
  'flg.tokens',
  'flg.theme',
  'flg.base',
  'flg.components',
  'flg.preferences',
];

/** A component whose CSS ships in a file of its own: the rules that only its classes select. */
export interface SeparateCss {
  /** The file in `dist`, and the path the package exports it at. */
  file: string;
  /** Its classes: this name, or this name and a dash. */
  prefix: string;
}

/** The components with a CSS file of their own. A specialised component adds a line here. */
export const SEPARATE: readonly SeparateCss[] = [
  { file: 'data-grid.css', prefix: 'flg-data-grid' },
];

export interface SplitCss {
  /** Everything no separate component takes. */
  core: string;
  /** The CSS of each separate component, by its file. */
  separate: Record<string, string>;
}

const LAYER_STATEMENT = `@layer ${LAYER_ORDER.join(',')};`;

/**
 * The rules a wrapper holds (`@media`, `@supports`, a block of `@layer`, `@container`,
 * `@starting-style`), or `undefined` for a rule that holds none. A wrapper goes wherever a rule it
 * holds goes.
 */
function heldRules(rule: Rule): readonly unknown[] | undefined {
  switch (rule.type) {
    case 'media':
    case 'supports':
    case 'layer-block':
    case 'container':
    case 'starting-style':
      return rule.value.rules;
    default:
      return undefined;
  }
}

/**
 * Whether the selector names the prefix in one of its own compounds. A class inside the argument of a
 * pseudo-class does not count: `:not(.flg-data-grid-row)` selects what is not the grid.
 */
function namesPrefix(selector: Selector, prefix: string): boolean {
  return selector.some(
    (component) =>
      component.type === 'class' &&
      (component.name === prefix || component.name.startsWith(`${prefix}-`)),
  );
}

/** The separate component that takes a rule: the first whose prefix every selector of it names. */
function ownerOf(
  selectors: SelectorList,
  separate: readonly SeparateCss[],
): SeparateCss | undefined {
  return separate.find((entry) =>
    selectors.every((selector) => namesPrefix(selector, entry.prefix)),
  );
}

/** Drops the wrappers left with no rules, again and again, since a wrapper may hold only empty ones. */
function dropEmptyWrappers(css: string, targets: Targets | undefined): string {
  for (let text = css; ;) {
    const next = transform({
      filename: 'split.css',
      code: Buffer.from(text),
      minify: true,
      targets,
      visitor: {
        Rule(rule) {
          return heldRules(rule)?.length === 0 ? [] : undefined;
        },
      },
    }).code.toString();
    if (next === text) return next;
    text = next;
  }
}

/**
 * Splits a stylesheet into the core and a file per separate component. A style rule goes to the first
 * component whose prefix each of its selectors names; every other rule (a mixed list, `@keyframes`,
 * the tokens on `:root`) stays in the core. Each separate file starts with the order of the layers, so
 * it keeps them in order even when it is loaded alone or first.
 */
export function splitCss(
  css: string,
  options: { separate?: readonly SeparateCss[]; targets?: Targets } = {},
): SplitCss {
  const { separate = SEPARATE, targets } = options;
  const keep = (owner: SeparateCss | undefined) =>
    dropEmptyWrappers(
      transform({
        filename: 'split.css',
        code: Buffer.from(css),
        minify: true,
        targets,
        visitor: {
          Rule(rule) {
            if (rule.type === 'style') {
              return ownerOf(rule.value.selectors, separate) === owner ? undefined : [];
            }
            if (owner === undefined || heldRules(rule) !== undefined) return undefined;
            return [];
          },
        },
      }).code.toString(),
      targets,
    );
  return {
    core: keep(undefined),
    separate: Object.fromEntries(
      separate.map((entry) => [entry.file, `${LAYER_STATEMENT}${keep(entry)}`]),
    ),
  };
}

/** The number of style rules in a stylesheet. */
export function countStyleRules(css: string): number {
  let count = 0;
  transform({
    filename: 'count.css',
    code: Buffer.from(css),
    visitor: {
      Rule: {
        style() {
          count += 1;
          return undefined;
        },
      },
    },
  });
  return count;
}

/**
 * Bundles the library's stylesheet as `dist/styles.css` has always been, and splits it. `warnings`
 * are those of the bundle.
 */
export function buildCss(
  entry = 'src/styles/index.css',
): SplitCss & { full: string; warnings: string[] } {
  const targets = browserslistToTargets(browserslist());
  const { code, warnings } = bundle({ filename: entry, minify: true, targets });
  const full = code.toString();
  return {
    full,
    ...splitCss(full, { targets }),
    warnings: warnings.map((warning) => warning.message),
  };
}
