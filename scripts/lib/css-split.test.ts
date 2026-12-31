import { transform } from 'lightningcss';
import type { Rule } from 'lightningcss';
import { describe, expect, it } from 'vitest';
import {
  buildCss,
  countStyleRules,
  orderRisks,
  separateFileChecks,
  splitCss,
  stylesheetOrderRisks,
} from './css-split';

const LAYERS = '@layer flg.tokens,flg.theme,flg.base,flg.components,flg.preferences;';

/** Splits CSS written inside the components layer, as most of the stylesheet is. */
const split = (body: string, wrap = true) => {
  const { core, separate } = splitCss(wrap ? `@layer flg.components{${body}}` : body);
  return { core, dg: separate['data-grid.css']! };
};

/** What a separate file holds after its opening statement of the layer order. */
const afterLayers = (css: string) => css.slice(LAYERS.length);

describe('splitCss', () => {
  it('moves a rule whose every selector names the prefix', () => {
    const { core, dg } = split('.flg-data-grid-row{color:red}.flg-table-row{color:blue}');
    expect(dg).toContain('.flg-data-grid-row');
    expect(core).toContain('.flg-table-row');
    expect(core).not.toContain('.flg-data-grid-row');
  });

  it('keeps a list that mixes the prefix with other selectors in core', () => {
    const { core, dg } = split('.flg-data-grid-row,.flg-select{color:red}');
    expect(core).toContain('.flg-select');
    expect(dg).not.toContain('.flg-select');
  });

  it('keeps a rule that names the prefix only inside :not() in core', () => {
    const { core, dg } = split('.flg-table-row:not(.flg-data-grid-row){color:red}');
    expect(core).toContain(':not(.flg-data-grid-row)');
    expect(dg).not.toContain('flg-table-row');
  });

  it('keeps a rule that names the prefix only inside :has() in core', () => {
    const { core, dg } = split('.flg-card:has(.flg-data-grid){padding:0}');
    expect(core).toContain('.flg-card:has(.flg-data-grid)');
    expect(dg).not.toContain('flg-card');
  });

  it('moves a rule whose ancestor names the prefix', () => {
    const { core, dg } = split('.flg-data-grid .flg-table-cell{color:red}');
    expect(dg).toContain('.flg-data-grid .flg-table-cell');
    expect(core).not.toContain('flg-table-cell');
  });

  it('leaves keyframes and tokens in core', () => {
    const { core, dg } = split(
      '@keyframes flg-data-grid-pulse{to{opacity:0}}@layer flg.tokens{:root{--flg-data-grid-pin-bg:#fff}}',
      false,
    );
    expect(core).toContain('@keyframes flg-data-grid-pulse');
    expect(core).toContain('--flg-data-grid-pin-bg');
    expect(afterLayers(dg)).not.toContain('@keyframes');
    expect(afterLayers(dg)).not.toContain(':root');
  });

  it('keeps the wrappers of a moved rule and drops the ones left empty', () => {
    const { core, dg } = split(
      '@layer flg.preferences{@media (forced-colors:active){.flg-data-grid-row{color:red}}}',
      false,
    );
    expect(dg).toContain('forced-colors');
    expect(dg).toContain('.flg-data-grid-row');
    expect(core).not.toContain('forced-colors');
    expect(core).not.toContain('{}');
    expect(dg).not.toContain('{}');
  });

  it('moves a rule that names the prefix in every argument of :is() or :where()', () => {
    const { core, dg } = split(
      ':is(.flg-data-grid-detail,.flg-data-grid-form) .flg-field{color:red}:where(.flg-data-grid-row){color:blue}',
    );
    expect(dg).toContain('.flg-data-grid-detail');
    expect(dg).toContain(':where(.flg-data-grid-row)');
    expect(core).not.toContain('flg-data-grid');
  });

  it('keeps an :is() with an argument that does not name the prefix in core', () => {
    const { core, dg } = split(':is(.flg-data-grid-row,.flg-table-row) .flg-cell{color:red}');
    expect(core).toContain('.flg-table-row');
    expect(afterLayers(dg)).toBe('');
  });

  it('starts a separate file with the layer order', () => {
    const { dg } = split('.flg-data-grid-row{color:red}');
    expect(dg.startsWith(LAYERS)).toBe(true);
  });
});

/**
 * Every selector of a stylesheet with its declarations and the wrappers around it, one entry each: a
 * rule the minifier merged with another, or split from one, gives the same entries.
 */
function styleEntries(css: string): string[] {
  const entries: string[] = [];
  const wrappers: string[] = [];
  const held = (rule: Rule) =>
    ['media', 'supports', 'layer-block', 'container', 'starting-style'].includes(rule.type);
  transform({
    filename: 'entries.css',
    code: Buffer.from(css),
    visitor: {
      Rule(rule) {
        if (rule.type === 'style') {
          const declarations = JSON.stringify(rule.value.declarations);
          for (const selector of rule.value.selectors) {
            entries.push(`${wrappers.join(' > ')} | ${JSON.stringify(selector)} | ${declarations}`);
          }
        } else if (held(rule)) {
          const { value } = rule as { value: { rules: unknown; loc: unknown } };
          wrappers.push(
            `${rule.type} ${JSON.stringify({ ...value, rules: undefined, loc: undefined })}`,
          );
        }
        return undefined;
      },
      RuleExit(rule) {
        if (held(rule)) wrappers.pop();
        return undefined;
      },
    },
  });
  return entries.sort();
}

describe('buildCss', () => {
  it('gives every selector of styles.css the same declarations in core or data-grid', () => {
    const { full, core, separate } = buildCss();
    const dg = separate['data-grid.css']!;
    expect([...styleEntries(core), ...styleEntries(dg)].sort()).toEqual(styleEntries(full));
  });

  it('derives core and data-grid from the real stylesheet', () => {
    const { core, separate } = buildCss();
    const dg = separate['data-grid.css']!;
    // The tokens of the grid (`--flg-data-grid-pin-bg`) stay in core; no selector of the grid does.
    expect(core.match(/\.flg-data-grid\b[\w-]*/g) ?? []).toEqual([]);
    expect(countStyleRules(dg)).toBeGreaterThan(300);
    expect(splitCss(core).separate['data-grid.css']).toBe(LAYERS);
    expect(core).not.toContain('{}');
  });

  // The pages decide about the other risks (tests/visual/css-split.visual.ts). A rule for elements of
  // any kind meets every rule of the grid there is, so its place is before those in styles.css.
  it('puts no core rule for any element at all after a rule of the grid that sets the same', () => {
    expect(stylesheetOrderRisks().filter(({ core }) => !/[.#\w]/.test(core))).toEqual([]);
  });
});

describe('separateFileChecks', () => {
  /** The labels of the checks a separate file fails. */
  const failing = (css: string, core = '', classes = ['flg-data-grid-row']) =>
    separateFileChecks(css, core, classes)
      .filter(([, ok]) => !ok)
      .map(([label]) => label);

  it('passes a file with a theme-scoped rule of the component', () => {
    const css = `${LAYERS}@layer flg.components{:root[data-flg-theme=dark] .flg-data-grid-row{color:red}}`;
    expect(failing(css)).toEqual([]);
  });

  it('fails a file with a rule on the root element', () => {
    const css = `${LAYERS}@layer flg.tokens{:root{--flg-data-grid-pin-bg:#fff}}.flg-data-grid-row{color:red}`;
    expect(failing(css)).toEqual([
      'no rule on the root element (tokens and themes are in core.css)',
    ]);
  });

  it('finds a class whose only rule is in core.css', () => {
    const css = `${LAYERS}.flg-data-grid-row{color:red}`;
    const core = '.flg-table-sort,.flg-data-grid-head-button{color:ButtonText}';
    expect(failing(css, core, ['flg-data-grid-row', 'flg-data-grid-head-button'])).toEqual([]);
  });

  it('fails a class that neither file has a rule for', () => {
    const css = `${LAYERS}.flg-data-grid-row{color:red}`;
    expect(failing(css, '', ['flg-data-grid-pager'])).toEqual(['ships .flg-data-grid-pager']);
  });

  it('fails a file that does not start with the layer order', () => {
    expect(failing('.flg-data-grid-row{color:red}')).toEqual([
      'starts with the order of the flg layers',
    ]);
  });
});

describe('orderRisks', () => {
  /** The risks of CSS written inside the components layer. */
  const risks = (body: string) => orderRisks(`@layer flg.components{${body}}`);

  it('finds a later core selector of the same layer and specificity setting the same property', () => {
    expect(
      risks(
        '.flg-data-grid-row:hover{background:red}.flg-table-row:focus-visible{background:blue}',
      ),
    ).toEqual([{ property: 'background', moved: '.flg-data-grid-row', core: '.flg-table-row' }]);
  });

  it('ignores a core selector that comes first', () => {
    expect(risks('.flg-table-row:hover{color:blue}.flg-data-grid-row:hover{color:red}')).toEqual(
      [],
    );
  });

  it('ignores a core selector of another layer', () => {
    expect(
      orderRisks(
        '@layer flg.components{.flg-data-grid-row{color:red}}@layer flg.preferences{.flg-table-row{color:blue}}',
      ),
    ).toEqual([]);
  });

  it('ignores a core selector of another specificity', () => {
    expect(risks('.flg-data-grid-row{color:red}.flg-table .flg-table-row{color:blue}')).toEqual([]);
  });

  it('ignores an important declaration against a normal one', () => {
    expect(risks('.flg-data-grid-row{color:red!important}.flg-table-row{color:blue}')).toEqual([]);
  });

  it('takes a shorthand and its longhand for the same property', () => {
    expect(
      risks('.flg-data-grid-row{background-color:red}.flg-table-row{background:blue}'),
    ).toEqual([
      { property: 'background-color', moved: '.flg-data-grid-row', core: '.flg-table-row' },
    ]);
  });

  it('keeps an :is() of a selector, with arguments a page can match', () => {
    expect(
      risks(
        '.flg-data-grid-row[data-drag][data-over]{opacity:.5}:is(.flg-popover,.flg-tooltip[data-side])[data-state=closed]{opacity:0}',
      ),
    ).toEqual([
      { property: 'opacity', moved: '.flg-data-grid-row', core: ':is(.flg-popover, .flg-tooltip)' },
    ]);
  });

  it('keeps the types and ids of a selector', () => {
    expect(risks('tr.flg-data-grid-row > #a{color:red}tr.flg-table-row > #b{color:blue}')).toEqual([
      { property: 'color', moved: 'tr.flg-data-grid-row > #a', core: 'tr.flg-table-row > #b' },
    ]);
  });

  it('gives selectors a page can match, without states, attributes or pseudo-elements', () => {
    expect(
      risks(
        '.flg-data-grid [data-pinned] > .flg-data-grid-cell::before{color:red}.flg-table [aria-sort] > .flg-table-cell::before{color:blue}',
      ),
    ).toEqual([
      {
        property: 'color',
        moved: '.flg-data-grid * > .flg-data-grid-cell',
        core: '.flg-table * > .flg-table-cell',
      },
    ]);
  });

  it('ignores a rule on a pseudo-element against a rule on the element', () => {
    // The cell of the grid and the band of a Calendar cell (its ::before) are two boxes.
    expect(
      risks(
        '.flg-data-grid-table :is(td,th)[data-changed]{background:none}.flg-calendar-cell[data-range]::before{background:none}',
      ),
    ).toEqual([]);
    expect(
      risks('.flg-data-grid-cell::before{color:red}.flg-table-cell[data-x]{color:blue}'),
    ).toEqual([]);
  });

  it('ignores a rule on ::before against a rule on ::after', () => {
    expect(
      risks('.flg-data-grid-cell::before{color:red}.flg-table-cell::after{color:blue}'),
    ).toEqual([]);
  });

  it('pairs rules on the same pseudo-element, however it is written', () => {
    expect(
      risks(
        '.flg-data-grid-cell[data-x]:before{background:red}.flg-calendar-cell[data-range]::before{background:blue}',
      ),
    ).toEqual([
      { property: 'background', moved: '.flg-data-grid-cell', core: '.flg-calendar-cell' },
    ]);
    expect(
      risks(
        '.flg-data-grid-filter::placeholder{color:red}.flg-input::-webkit-input-placeholder{color:blue}',
      ),
    ).toEqual([{ property: 'color', moved: '.flg-data-grid-filter', core: '.flg-input' }]);
  });
});
