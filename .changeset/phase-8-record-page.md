---
'h2d-glass-ui': minor
---

Phase 8 of the roadmap: the blocks of a record page.

- Stat: a number with a label, a change told in words and by an arrow (`delta`, `deltaFormat`, `goodDirection`), a comparison, a sparkline (`trend`), a progress bar, a loading state, and a card that can be a link or a button. It renders in a Server Component.
- EmptyState: a title, a description and actions for a place with nothing in it, as a glass disc (`variant="disc"`) or a compact row (`variant="row"`), in three sizes and two tones, with a heading level of your choice. It renders in a Server Component.
- Rating: stars that are native radios, with a preview under the pointer, half stars (`precision={0.5}`), a word for each level, Space on the chosen star to clear it, forms and Field, and a read-only image for an average such as 4.3.
- DescriptionList and DescriptionItem: a real `<dl>` of labels and values, with rules (`divided`) or bands (`inset`), and one to three columns that become one on a narrow list.
- InlineEdit: a value that becomes a field when it is pressed. Enter saves, Esc cancels, leaving saves; `onSave` may return a promise; `validate`; a textarea, or an editor of your own (Select, DatePicker, NumberInput, Combobox, TagInput). "Saved" shows for a second and is read out.
- Timeline and TimelineItem: activities on a rail (`rail`), beside a column of times (`gutter`) or as cards (`cards`); grouped by day or month with "Today" and "Yesterday", an upcoming group, times in the locale and zone you give or relative ("5 minutes ago"), and a place for a menu on each item. A Server Component can write the items.
- DataGrid: `empty`, your own content for a grid with no rows or none that match its filters, which the keyboard reaches.
- Progress: `valueText`, a value text that a Server Component can pass.
- Tokens: `--flg-text-lg` (1.25rem), `--flg-text-2xl` (1.75rem) and `--flg-rating-empty`.
- Docs: the page Examples/Record page, a customer of a CRM and an employee of an HRM built from these blocks.

Two fixes:

- In the batch mode of a DataGrid, a value of a new row that is cleared in one edit and set again in a later one keeps the type `initNewRow` gave it (a `Date` stays a `Date`).
- Enter in a cell editor of a DataGrid placed inside an element marked `aria-expanded="true"`, such as an open tree item, saves the edit again.

No change breaks existing code.
