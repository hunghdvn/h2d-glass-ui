import { mkdirSync, writeFileSync } from 'node:fs';
import { buildCss, countStyleRules } from './lib/css-split';

// dist/styles.css is the whole stylesheet, as it always was. core.css and one file per separate
// component (scripts/lib/css-split.ts) are derived from it: an app that does not use the DataGrid
// loads core.css alone, and one that does adds data-grid.css after it.
const { full, core, separate, warnings } = buildCss();
for (const warning of warnings) console.warn(`lightningcss: ${warning}`);
mkdirSync('dist', { recursive: true });
const files: Array<[string, string]> = [
  ['styles.css', full],
  ['core.css', core],
  ...Object.entries(separate),
];
for (const [file, css] of files) {
  writeFileSync(`dist/${file}`, css);
  console.log(
    `Wrote dist/${file} (${Buffer.byteLength(css)} bytes, ${countStyleRules(css)} style rules)`,
  );
}
