import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// The curve of `--flg-ease-spring` passes its end, so only what may do that runs on it: a place and
// a size. An `opacity` may not. Chromium draws one above 1 as 1, and Firefox as colours that are
// not there (spec phase 10 §3.1): its computed value is 1 in both, so no story sees it. It has
// `--flg-ease-spring-fade`. The check is on the stylesheets; that of the scripts is in
// `tests/fake-animations.ts`.

const STYLES = resolve(process.cwd(), 'src/styles');
/** What may pass its end. */
const MOVES = new Set(['translate', 'scale', 'rotate', 'transform', 'clip-path', 'width']);

/** The values of a list: split at the commas that are outside all parentheses. */
function partsOf(list: string): string[] {
  const parts = [''];
  let depth = 0;
  for (const letter of list) {
    if (letter === '(') depth += 1;
    if (letter === ')') depth -= 1;
    if (letter === ',' && depth === 0) parts.push('');
    else parts[parts.length - 1] += letter;
  }
  return parts.map((part) => part.trim());
}

/** A stylesheet without its comments. */
const plainOf = (css: string) => css.replace(/\/\*[\s\S]*?\*\//g, '');
const declarationsOf = (plain: string) =>
  [...plain.matchAll(/([\w-]+)\s*:\s*([^;{}]+)[;}]/g)].map(([, name, value]) => ({
    name: name!,
    value: value!.replace(/\s+/g, ' ').trim(),
  }));

/**
 * What a value has to be read with: the variables that are the spring, as the one that the panels
 * give their curve in, and what each `@keyframes` changes. Both may be in another stylesheet than
 * what uses them, so the stylesheets are read together.
 */
function knownOf(css: string) {
  const plain = plainOf(css);
  const declarations = declarationsOf(plain);
  const springs = new Set(['--flg-ease-spring']);
  const isOnSpring = (value: string) =>
    [...value.matchAll(/var\(\s*(--[\w-]+)/g)].some(([, name]) => springs.has(name!));
  for (let known = 0; known !== springs.size;) {
    known = springs.size;
    for (const { name, value } of declarations) {
      if (name.startsWith('--') && isOnSpring(value)) springs.add(name);
    }
  }
  const keyframes = new Map(
    [...plain.matchAll(/@keyframes\s+([\w-]+)\s*\{((?:[^{}]*\{[^{}]*\})*)/g)].map(
      ([, name, body]) => [
        name!,
        [...body!.matchAll(/([\w-]+)\s*:/g)].map(([, property]) => property!),
      ],
    ),
  );
  return { isOnSpring, keyframes };
}

/** What runs on the spring in a stylesheet and may not pass its end, as it is written there. */
function fadesOnSpring(css: string, { isOnSpring, keyframes } = knownOf(css)): string[] {
  return declarationsOf(plainOf(css))
    .filter(({ name }) => /^(-webkit-)?(transition|animation)/.test(name))
    .flatMap(({ name, value }) =>
      partsOf(value)
        .filter(isOnSpring)
        .filter((part) => {
          const words = part.split(' ');
          const changed = name.endsWith('transition')
            ? [words[0]!]
            : words.flatMap((word) => keyframes.get(word) ?? []);
          // Nothing is known of what a curve is for that is written apart from it.
          return changed.length === 0 || changed.some((property) => !MOVES.has(property));
        })
        .map((part) => `${name}: ${part}`),
    );
}

describe('what runs on the spring', () => {
  it('finds a fade wherever it is written', () => {
    const spring = '1s var(--flg-ease-spring)';
    const faded = '@keyframes in { from { opacity: 0; translate: 0 9px; } }';
    for (const [css, found] of [
      [`.a { transition: scale ${spring}, opacity ${spring}; }`, `transition: opacity ${spring}`],
      [`.a { transition: ${spring}; }`, `transition: ${spring}`],
      [`.a { -webkit-transition: opacity ${spring}; }`, `-webkit-transition: opacity ${spring}`],
      [`.a { transition-timing-function: var(--flg-ease-spring); }`, /^transition-timing/],
      [`.a { animation: in ${spring}; } ${faded}`, `animation: in ${spring}`],
      [
        `.a { --b: var(--flg-ease-spring); --c: var(--b); animation: in 1s var(--c); } ${faded}`,
        'animation: in 1s var(--c)',
      ],
    ] as const) {
      expect(fadesOnSpring(css), css).toEqual([
        typeof found === 'string' ? found : expect.stringMatching(found),
      ]);
    }
    expect(
      fadesOnSpring(
        `.a { transition: opacity 1s var(--flg-ease-spring-fade), scale ${spring};
          animation: up ${spring}; } @keyframes up { from { translate: 0 9px; } }`,
      ),
    ).toEqual([]);
  });

  it('follows a variable and a `@keyframes` into another stylesheet', () => {
    const known = knownOf(`.b { --b: var(--flg-ease-spring); }
      @keyframes in { from { opacity: 0; } } @keyframes up { from { translate: 0 9px; } }`);
    const sheet = `.a { transition: opacity 1s var(--b); }
      .c { animation: up 1s var(--b), in 1s var(--b); }`;
    expect(fadesOnSpring(sheet, known)).toEqual([
      'transition: opacity 1s var(--b)',
      'animation: in 1s var(--b)',
    ]);
  });

  it('is a place or a size, in every stylesheet', () => {
    const files = readdirSync(STYLES, { recursive: true, encoding: 'utf8' })
      .map((name) => join(STYLES, name))
      .filter((path) => path.endsWith('.css'));
    const all = files.map((path) => readFileSync(path, 'utf8'));
    expect(all.filter((css) => css.includes('var(--flg-ease-spring)')).length).toBeGreaterThan(5);
    const known = knownOf(all.join('\n'));
    expect(
      files.flatMap((path, at) =>
        fadesOnSpring(all[at]!, known).map(
          (one) => `${relative(STYLES, path).replaceAll('\\', '/')}: ${one}`,
        ),
      ),
    ).toEqual([]);
  });
});
