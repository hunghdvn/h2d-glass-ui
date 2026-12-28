import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// `data-flg-motion-always` on <html> ignores `prefers-reduced-motion` (spec phase 10 §3.2). The tokens do that in the
// generated theme; a rule written by hand under the same media query has to ask for the attribute itself, or it
// would still stop its part of a page that opted out. The check is on the stylesheets, as `forced-colors.test.ts`
// reads them.

const STYLES = resolve(process.cwd(), 'src/styles');
// Also in a combined query, such as `(hover: hover) and (prefers-reduced-motion: reduce)`.
const QUERY = /@media[^{};]*\(\s*prefers-reduced-motion\s*:\s*reduce\s*\)[^{};]*\{/g;

/** The bodies of the reduced motion blocks of a stylesheet without comments, up to the brace that closes each. */
function blocksOf(css: string): string[] {
  const blocks: string[] = [];
  for (const query of css.matchAll(QUERY)) {
    const open = query.index + query[0].length - 1;
    let depth = 1;
    let end = open + 1;
    for (; depth > 0 && end < css.length; end += 1) {
      if (css[end] === '{') depth += 1;
      if (css[end] === '}') depth -= 1;
    }
    blocks.push(css.slice(open + 1, end - 1));
  }
  return blocks;
}

/** The selectors of a list: split at the commas that are outside all parentheses, nested ones included. */
function selectorsOf(list: string): string[] {
  const selectors: string[] = [];
  let depth = 0;
  let from = 0;
  for (let at = 0; at < list.length; at += 1) {
    if (list[at] === '(') depth += 1;
    if (list[at] === ')') depth -= 1;
    if (list[at] === ',' && depth === 0) {
      selectors.push(list.slice(from, at));
      from = at + 1;
    }
  }
  return [...selectors, list.slice(from)].map((one) =>
    one
      .replace(/\s+/g, ' ')
      .replace(/\( | \)/g, (found) => found.trim())
      .trim(),
  );
}

/** Every selector of every rule in those blocks, as `file: selector`. */
function reducedMotionSelectors(): string[] {
  const files = readdirSync(STYLES, { recursive: true, encoding: 'utf8' })
    .map((name) => join(STYLES, name))
    .filter((path) => path.endsWith('.css'))
    .map((path) => ({ path, name: relative(STYLES, path).replaceAll('\\', '/') }))
    .filter(({ name }) => !name.startsWith('generated/'));
  return files.flatMap(({ path, name }) => {
    const plain = readFileSync(path, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    return blocksOf(plain).flatMap((body) =>
      [...body.matchAll(/([^{}]+)\{[^{}]*\}/g)].flatMap((rule) =>
        selectorsOf(rule[1]!).map((selector) => `${name}: ${selector}`),
      ),
    );
  });
}

describe('the hand-written rules of reduced motion', () => {
  it('lets data-flg-motion-always turn off every hand-written rule of reduced motion', () => {
    const selectors = reducedMotionSelectors();
    expect(selectors.length).toBeGreaterThanOrEqual(9);
    // The attribute written as "false", as React writes it, counts as absent.
    const stopped =
      ": :where(:root:is(:not([data-flg-motion-always]), [data-flg-motion-always='false'])";
    expect(selectors.filter((one) => !one.includes(stopped))).toEqual([]);
  });
});
