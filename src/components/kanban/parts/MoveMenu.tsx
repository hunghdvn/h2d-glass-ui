import { useMemo } from 'react';
import type { MutableRefObject, ReactElement, ReactNode } from 'react';
import { ArrowIcon, ChevronIcon } from '../../../internal/icons';
import {
  MenuItem,
  MenuLabel,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuShortcut,
} from '../../menu/Menu';
import { MenuTreeContext, RadioMarkContext } from '../../menu/menu-context';
import type { FocusOnOpen } from '../../menu/menu-context';
import { MenuPanel } from '../../menu/MenuPanel';
import type { MenuState } from '../kanban-move';
import type { KanbanLabels } from '../labels';

/** What the move menu asks for: another column, or a step within the card's own. */
export type MoveChoice = { column: number } | { step: -1 | 1 | 'top' | 'bottom' };

type Step = -1 | 1 | 'top' | 'bottom';

// The menu opens on its first item that is on, whichever way it was asked for.
const FIRST: MutableRefObject<FocusOnOpen> = { current: 'first' };

// The icons of the row menu of the DataGrid; the keys of a step, where it has one.
const STEPS: readonly {
  step: Step;
  icon: ReactNode;
  keys: string | null;
  word: 'moveUp' | 'moveDown' | 'moveToTop' | 'moveToBottom';
}[] = [
  { step: -1, icon: <ArrowIcon direction="up" />, keys: 'mod+shift+up', word: 'moveUp' },
  { step: 1, icon: <ArrowIcon direction="down" />, keys: 'mod+shift+down', word: 'moveDown' },
  { step: 'top', icon: <ChevronIcon direction="up" />, keys: null, word: 'moveToTop' },
  { step: 'bottom', icon: <ChevronIcon direction="down" />, keys: null, word: 'moveToBottom' },
];

export interface MoveMenuProps {
  id: string;
  /** The handle of the card, found when the menu opens. */
  reference: () => HTMLElement | null;
  restoreFocusTo: () => HTMLElement | null;
  open: boolean;
  /** The name of the card. */
  name: string;
  /** What the menu lists; `null` while it is closed. */
  state: MenuState | null;
  labels: KanbanLabels;
  onChoose: (choice: MoveChoice) => void;
  onClose: () => void;
}

/**
 * The one move menu of a board (spec §3.6), the menu of the library (`MenuPanel`) as the row menu
 * of the DataGrid composes it. It opens under the handle of its card: the columns of the board,
 * the card's own checked, the ones that refuse it off, the move keys beside the nearest that take
 * it on each side; then the steps within its column, unless the board is sorted. A choice goes to
 * `onChoose`, and the menu closes; the focus goes back to `restoreFocusTo`, read after the commit.
 * Closed, it is drawn empty: so it is in the server's HTML.
 */
export function MoveMenu({
  id,
  reference,
  restoreFocusTo,
  open,
  name,
  state,
  labels,
  onChoose,
  onClose,
}: MoveMenuProps): ReactElement {
  const tree = useMemo(() => ({ closeAll: onClose }), [onClose]);
  const within = state?.within ?? null;
  return (
    <MenuTreeContext.Provider value={tree}>
      <MenuPanel
        className="flg-kanban-menu"
        aria-label={state ? labels.moveCard(name) : undefined}
        open={open}
        report={(next) => {
          if (!next) onClose();
        }}
        contentId={id}
        reference={reference}
        restoreFocusTo={restoreFocusTo}
        focusOnOpen={FIRST}
        side="bottom"
        align="start"
        offset={4}
      >
        {state ? (
          <>
            <RadioMarkContext.Provider value="check">
              <MenuRadioGroup value={String(state.columns.findIndex((column) => column.current))}>
                <MenuLabel>{labels.moveTo}</MenuLabel>
                {state.columns.map((column) => (
                  <MenuRadioItem
                    key={column.index}
                    value={String(column.index)}
                    disabled={column.disabled}
                    onSelect={() => onChoose({ column: column.index })}
                  >
                    {column.name}
                    {column.disabled ? (
                      <MenuShortcut>{labels.refused}</MenuShortcut>
                    ) : column.keys ? (
                      <MenuShortcut keys={column.keys} />
                    ) : null}
                  </MenuRadioItem>
                ))}
              </MenuRadioGroup>
            </RadioMarkContext.Provider>
            {within ? (
              <>
                <MenuSeparator />
                {STEPS.map(({ step, icon, keys, word }) => (
                  <MenuItem
                    key={step}
                    icon={icon}
                    disabled={step === -1 || step === 'top' ? within.first : within.last}
                    onSelect={() => onChoose({ step })}
                  >
                    {labels[word]}
                    {keys ? <MenuShortcut keys={keys} /> : null}
                  </MenuItem>
                ))}
              </>
            ) : null}
          </>
        ) : null}
      </MenuPanel>
    </MenuTreeContext.Provider>
  );
}
