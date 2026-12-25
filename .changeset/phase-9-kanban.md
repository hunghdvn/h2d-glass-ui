---
'h2d-glass-ui': minor
---

Phase 9 of the roadmap: a Kanban board.

- Kanban, KanbanColumn and KanbanCard: columns of cards, read from the children, with the data kept by your app. A column has a coloured dot, a count with a `limit` that warns, a `summary`, buttons of your own, a foot, an empty and a loading state, and can collapse to a strip. A card has a title that is a link (`href`, `renderLink`) or a button (`onSelect`), a line under it with a `badge`, a row of facts, an `end` for an Avatar, and can be `current` or `locked`. A read-only board renders in a Server Component; the arrow keys move between the cards, and a narrow board snaps one column to the middle.
- Moving cards: with `onCardMove`, a card moves by a drag (a mouse anywhere on the card, a finger or a pen by its handle), by Control+Shift with an arrow key (Command on a Mac), or by a move menu (Shift+F10, the ContextMenu key or the handle). `onCardMove` is called once, with the place by index and by the keys of the new neighbours (`to.after`, `to.before`) for a filtered or paged column. `canMove` refuses a column, with a reason that is drawn and said; `order="sorted"` leaves the order to you. The focus follows the card, a live region says each move, and every drag has a key way and a menu way.
- Types: `KanbanProps`, `KanbanColumnProps`, `KanbanCardProps`, `KanbanLabels`, `KanbanKey`, `KanbanCardMove`, `KanbanCanMove`, `KanbanOrder`, `KanbanTone` and `KanbanCardLinkProps`.
- Docs: the page Examples/Pipeline, a sales pipeline of a CRM and a hiring pipeline of an HRM built on the board. The Record page example keeps the focus when its last activity is deleted.

One fix: a real finger drags the movable `Dialog` by its title, and a DataGrid row by its handle, again; since 0.5.0 a drag of either by a real finger ended as soon as it began. The Slider, the column drag and resize of the DataGrid and its group chips share that code, so a finger that presses an element inside what they drag works there too.

No change breaks existing code.
