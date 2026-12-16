/**
 * A `beforeEach` for a story: a screen with no hover, for the rules of one component. The media rules
 * of the page whose text holds `className` and that ask for `(hover: none)` turn to `all`, and those
 * that ask for `(hover: hover)` to `not all`; the cleanup turns them back. Touch emulation would say
 * the same through the media queries, but it belongs to the page that the story files after this one
 * share, and turning it off does not bring `(hover: hover)` back on a machine with no mouse (Linux on
 * CI; see the Tabs stories). The rules are searched in every sheet, in `@import`s and in grouping
 * rules.
 *
 * ```ts
 * beforeEach: [withoutHover('flg-inline-edit')],
 * ```
 */
export function withoutHover(className: string): () => () => void {
  return () => {
    const changed: Array<[MediaList, string]> = [];
    const visit = (rules: CSSRuleList) => {
      for (const rule of Array.from(rules)) {
        if (rule instanceof CSSMediaRule && rule.cssText.includes(className)) {
          const text = rule.media.mediaText;
          const none = /\(hover:\s*none\)/.test(text);
          if (none || /\(hover:\s*hover\)/.test(text)) {
            changed.push([rule.media, text]);
            rule.media.mediaText = none ? 'all' : 'not all';
          }
        }
        if (rule instanceof CSSImportRule && rule.styleSheet) visit(rule.styleSheet.cssRules);
        else if ('cssRules' in rule) visit((rule as CSSGroupingRule).cssRules);
      }
    };
    for (const sheet of Array.from(document.styleSheets)) visit(sheet.cssRules);
    return () => {
      for (const [media, text] of changed) media.mediaText = text;
    };
  };
}
