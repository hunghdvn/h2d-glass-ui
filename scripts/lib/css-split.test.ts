import { describe, expect, it } from 'vitest';
import { buildCss, countStyleRules, splitCss } from './css-split';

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

  it('starts a separate file with the layer order', () => {
    const { dg } = split('.flg-data-grid-row{color:red}');
    expect(dg.startsWith(LAYERS)).toBe(true);
  });
});

describe('buildCss', () => {
  it('derives core and data-grid from the real stylesheet without losing a rule', () => {
    const { full, core, separate } = buildCss();
    const dg = separate['data-grid.css']!;
    expect(countStyleRules(full)).toBe(countStyleRules(core) + countStyleRules(dg));
    expect(countStyleRules(dg)).toBeGreaterThan(300);
    expect(splitCss(core).separate['data-grid.css']).toBe(LAYERS);
    expect(core).not.toContain('{}');
  });
});
