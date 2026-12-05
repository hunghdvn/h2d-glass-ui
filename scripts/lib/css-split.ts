import browserslist from 'browserslist';
import { browserslistToTargets, bundle, transform } from 'lightningcss';
import type { Declaration, Rule, Selector, SelectorList, Targets, Visitor } from 'lightningcss';

/**
 * The library's stylesheet, `styles.css`, and two smaller ones derived from it (spec "CSS entry
 * points"): `core.css`, everything but the separate components, and one file per separate component,
 * loaded after the core. The sources are not split: the rules of a separate component sit in its own
 * file and, for the preferences, among the rules of the others, and `styles.css` keeps its order.
 *
 * Each file comes out of one pass of Lightning CSS over the sources, as `styles.css` does: the rules
 * are sorted out as they are read, before the minifier merges neighbouring rules (it would put a rule
 * of the grid into a list of the core) and before the declarations are lowered for the browsers
 * (lowering them a second time adds fallbacks and moves them).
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

/** The statement a separate file opens with. */
export const LAYER_STATEMENT = `@layer ${LAYER_ORDER.join(',')};`;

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
 * Whether the selector names the prefix in one of its own compounds: as a class, or as an `:is()` or
 * `:where()` each argument of which names it, since they match the element itself. A class inside
 * another pseudo-class does not count: `:not(.flg-data-grid-row)` selects what is not the grid, and
 * `:has(.flg-data-grid)` what holds one.
 */
function namesPrefix(selector: Selector, prefix: string): boolean {
  return selector.some((component) => {
    if (component.type === 'class') {
      return component.name === prefix || component.name.startsWith(`${prefix}-`);
    }
    return (
      component.type === 'pseudo-class' &&
      (component.kind === 'is' || component.kind === 'where') &&
      component.selectors.every((argument) => namesPrefix(argument, prefix))
    );
  });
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

/**
 * Keeps the rules of one file as Lightning CSS reads them. A style rule goes to the first component whose
 * prefix each of its selectors names (`owner`), or to the core (`undefined`); every other rule (a mixed
 * list, `@keyframes`, the tokens on `:root`) stays in the core. A wrapper is kept where a rule it holds
 * goes, and dropped on the way out when it holds none (a rule taken out leaves an `ignored` behind).
 */
function keepRules(
  owner: SeparateCss | undefined,
  separate: readonly SeparateCss[],
): Visitor<never> {
  return {
    Rule(rule) {
      if (rule.type === 'style') {
        return ownerOf(rule.value.selectors, separate) === owner ? undefined : [];
      }
      if (owner === undefined || heldRules(rule) !== undefined) return undefined;
      return [];
    },
    RuleExit(rule) {
      const held = heldRules(rule);
      return held?.every((child) => (child as Rule).type === 'ignored') ? [] : undefined;
    },
  };
}

/** The files of a split, each made by `run` with the visitor that keeps its rules. */
function splitWith(
  separate: readonly SeparateCss[],
  run: (visitor: Visitor<never>) => string,
): SplitCss {
  return {
    core: run(keepRules(undefined, separate)),
    separate: Object.fromEntries(
      separate.map((entry) => [entry.file, `${LAYER_STATEMENT}${run(keepRules(entry, separate))}`]),
    ),
  };
}

/**
 * Splits a stylesheet into the core and a file per separate component, each minified (and lowered for
 * `targets`) once. Each separate file starts with the order of the layers, so it keeps them in order
 * even when it is loaded alone or first.
 */
export function splitCss(
  css: string,
  options: { separate?: readonly SeparateCss[]; targets?: Targets } = {},
): SplitCss {
  const { separate = SEPARATE, targets } = options;
  return splitWith(separate, (visitor) =>
    transform({
      filename: 'split.css',
      code: Buffer.from(css),
      minify: true,
      targets,
      visitor,
    }).code.toString(),
  );
}

/** Whether the stylesheet has a rule for the class. */
export const shipsClass = (css: string, name: string) =>
  new RegExp(`\\.${name}(?![\\w-])`).test(css);

/**
 * Whether a style rule of the stylesheet selects the root element itself (`:root`, `:root[…]`), as the
 * tokens and the themes do; `:root[data-flg-theme=dark] .flg-data-grid-row` selects a row.
 */
function hasRuleOnRoot(css: string): boolean {
  let found = false;
  transform({
    filename: 'root.css',
    code: Buffer.from(css),
    visitor: {
      Rule: {
        style(rule) {
          found ||= rule.value.selectors.some(
            (selector) =>
              selector.every((component) => component.type !== 'combinator') &&
              selector.some(
                (component) => component.type === 'pseudo-class' && component.kind === 'root',
              ),
          );
          return undefined;
        },
      },
    },
  });
  return found;
}

/**
 * What a built separate file must be, as labelled checks: `css` is the file, `core` is core.css and
 * `classes` are the component's classes. A class may have its rules in core.css alone, in a list that
 * mixes it with the core's classes.
 */
export function separateFileChecks(
  css: string,
  core: string,
  classes: readonly string[],
): Array<[string, boolean]> {
  return [
    ['starts with the order of the flg layers', css.startsWith(LAYER_STATEMENT)],
    ['no unresolved @import', !css.includes('@import')],
    ['no rule on the root element (tokens and themes are in core.css)', !hasRuleOnRoot(css)],
    ['no @keyframes (they are in core.css)', !css.includes('@keyframes')],
    ...classes.map((name): [string, boolean] => [
      `ships .${name}`,
      shipsClass(css, name) || shipsClass(core, name),
    ]),
  ];
}

/**
 * A selector of a separate component that a later selector of the core could override in styles.css:
 * same layer, same specificity, a property both set with the same importance. Loaded from the split
 * files, the component's rule comes after every rule of the core and wins instead, wherever both
 * match one element. Both rules style the same box: the element, or the same pseudo-element of it (a
 * rule on `::before` and one on the element, or on `::after`, style two boxes, and their order
 * decides nothing). The selectors are given as a page can match them, with classes, types and
 * combinators only (no state, attribute or pseudo-element), so that a test of the rendered pages can
 * look for an element both match, whatever state it is in.
 */
export interface OrderRisk {
  /** The property, as the separate component's rule names it. */
  property: string;
  moved: string;
  core: string;
}

type Specificity = [number, number, number];

const compareSpecificity = (a: Specificity, b: Specificity) =>
  a[0] - b[0] || a[1] - b[1] || a[2] - b[2];

function specificity(selector: Selector): Specificity {
  const total: Specificity = [0, 0, 0];
  const add = ([a, b, c]: Specificity) => {
    total[0] += a;
    total[1] += b;
    total[2] += c;
  };
  for (const component of selector) {
    if (component.type === 'id') add([1, 0, 0]);
    else if (component.type === 'class' || component.type === 'attribute') add([0, 1, 0]);
    else if (component.type === 'type' || component.type === 'pseudo-element') add([0, 0, 1]);
    else if (component.type === 'pseudo-class') {
      if (component.kind === 'where') continue;
      if (component.kind === 'is' || component.kind === 'not' || component.kind === 'has') {
        // The most specific argument counts.
        add(
          component.selectors
            .map(specificity)
            .reduce((most, next) => (compareSpecificity(next, most) > 0 ? next : most), [0, 0, 0]),
        );
      } else add([0, 1, 0]);
    }
  }
  return total;
}

const COMBINATORS: Partial<Record<string, string>> = {
  descendant: ' ',
  child: ' > ',
  'next-sibling': ' + ',
  'later-sibling': ' ~ ',
};

/**
 * The selector with only its classes, types, ids, combinators and the `:is()` and `:where()` of these:
 * what an element is, not its state. It matches every element the selector matches, and maybe more.
 */
function matchable(selector: Selector): string {
  let text = '';
  let compound = '';
  for (const component of selector) {
    if (component.type === 'combinator') {
      const combinator = COMBINATORS[component.value];
      if (combinator === undefined) continue;
      text += `${compound || '*'}${combinator}`;
      compound = '';
    } else if (component.type === 'class') compound += `.${component.name}`;
    else if (component.type === 'id') compound += `#${component.name}`;
    else if (component.type === 'type') compound = `${component.name}${compound}`;
    else if (
      component.type === 'pseudo-class' &&
      (component.kind === 'is' || component.kind === 'where')
    ) {
      compound += `:is(${component.selectors.map(matchable).join(', ')})`;
    }
  }
  return `${text}${compound || '*'}`;
}

/**
 * The box of its element a selector styles: `''` for the element itself, else its pseudo-elements, a
 * vendor prefix aside (`::-webkit-input-placeholder` is the box of `::placeholder`). A rule on one box
 * never overrides a rule on another, whatever their order.
 */
function boxOf(selector: Selector): string {
  return selector
    .filter((component) => component.type === 'pseudo-element')
    .map((component) => JSON.stringify({ ...component, vendorPrefix: undefined }))
    .join('');
}

function propertyName(declaration: Declaration): string {
  if (declaration.property === 'custom') return declaration.value.name;
  if (declaration.property === 'unparsed') return declaration.value.propertyId.property;
  return declaration.property;
}

/** Whether two properties set the same thing: the same name, or a shorthand and one of its parts. */
const sameProperty = (a: string, b: string) =>
  a === b || (!a.startsWith('--') && (a.startsWith(`${b}-`) || b.startsWith(`${a}-`)));

/** The order risks of a stylesheet in source order (not minified: the minifier merges rules). */
export function orderRisks(css: string, separate: readonly SeparateCss[] = SEPARATE): OrderRisk[] {
  interface Entry {
    /** The rule's place in the stylesheet; the selectors of one rule share it. */
    at: number;
    layer: string;
    moved: boolean;
    specificity: string;
    matchable: string;
    box: string;
    normal: string[];
    important: string[];
  }
  const entries: Entry[] = [];
  const layers: string[] = [];
  let at = 0;
  transform({
    filename: 'order.css',
    code: Buffer.from(css),
    visitor: {
      Rule(rule) {
        if (rule.type === 'layer-block') layers.push(JSON.stringify(rule.value.name));
        if (rule.type === 'style') {
          at += 1;
          const { declarations, importantDeclarations } = rule.value.declarations;
          const moved = ownerOf(rule.value.selectors, separate) !== undefined;
          for (const selector of rule.value.selectors) {
            entries.push({
              at,
              layer: layers.join(' > '),
              moved,
              specificity: specificity(selector).join(),
              matchable: matchable(selector),
              box: boxOf(selector),
              normal: (declarations ?? []).map(propertyName),
              important: (importantDeclarations ?? []).map(propertyName),
            });
          }
        }
        return undefined;
      },
      RuleExit(rule) {
        if (rule.type === 'layer-block') layers.pop();
        return undefined;
      },
    },
  });
  const risks = new Map<string, OrderRisk>();
  for (const moved of entries.filter((entry) => entry.moved)) {
    for (const core of entries) {
      if (core.moved || core.at <= moved.at || core.layer !== moved.layer) continue;
      if (core.specificity !== moved.specificity || core.box !== moved.box) continue;
      for (const [mine, theirs] of [
        [moved.normal, core.normal],
        [moved.important, core.important],
      ] as const) {
        for (const property of mine) {
          if (!theirs.some((other) => sameProperty(property, other))) continue;
          const risk = { property, moved: moved.matchable, core: core.matchable };
          risks.set(JSON.stringify(risk), risk);
        }
      }
    }
  }
  return [...risks.values()];
}

/**
 * The order risks of the library's stylesheet, bundled with the options of styles.css but not
 * minified, so that each rule is where its source puts it.
 */
export function stylesheetOrderRisks(entry = 'src/styles/index.css'): OrderRisk[] {
  const targets = browserslistToTargets(browserslist());
  return orderRisks(bundle({ filename: entry, targets }).code.toString());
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
 * Bundles the library's stylesheet as `dist/styles.css` has always been, then once more for each file
 * of the split, with the same options and the rules sorted out as they are read. `warnings` are those
 * of the bundle.
 */
export function buildCss(
  entry = 'src/styles/index.css',
): SplitCss & { full: string; warnings: string[] } {
  const targets = browserslistToTargets(browserslist());
  const { code, warnings } = bundle({ filename: entry, minify: true, targets });
  return {
    full: code.toString(),
    ...splitWith(SEPARATE, (visitor) =>
      bundle({ filename: entry, minify: true, targets, visitor }).code.toString(),
    ),
    warnings: warnings.map((warning) => warning.message),
  };
}
