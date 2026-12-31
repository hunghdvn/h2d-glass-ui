// A block that React shows and hides with `hidden` folds and unfolds by its height (spec phase 10
// §3.5). It stays in the DOM, so all this needs is to take `hidden` off for as long as it folds.
import { useCallback, useRef } from 'react';
import type { RefObject } from 'react';
import { isVisible } from './focus';
import { ended, msOf, play } from './motion';
import { useIsoLayoutEffect } from './use-iso-layout-effect';

/** What makes room for a block: its height, and the edges that `[data-folding]` moves (nav.css). */
const EDGES = ['marginTop', 'paddingTop', 'marginBottom', 'paddingBottom'] as const;

/** The room that a block takes now. Its height is that of the border box, as the CSS makes it. */
function roomOf(block: HTMLElement): Keyframe {
  const style = getComputedStyle(block);
  const room: Keyframe = { height: `${block.offsetHeight}px` };
  for (const edge of EDGES) room[edge] = style[edge];
  return room;
}
const NO_ROOM: Keyframe = {
  height: '0px',
  ...Object.fromEntries(EDGES.map((edge) => [edge, '0px'])),
};

/**
 * Folds and unfolds the block when `open` changes. `open` says whether React shows it, so the block
 * has `hidden={!open}`, whatever `enabled` is. What it shows first, and what changes while it is
 * not `enabled`, is there at once.
 *
 * While it folds it is `inert`: it can be seen, and neither used nor read, as if it were hidden
 * already. `data-folding` is on it both ways, for the CSS that cuts off what has no room yet.
 */
export function useFold(ref: RefObject<HTMLElement | null>, open: boolean, enabled: boolean): void {
  /** What the last commit said. */
  const last = useRef<{ open: boolean; enabled: boolean } | null>(null);
  const running = useRef<{ block: HTMLElement; animation: Animation | null } | null>(null);

  /** Leaves the block as React has it. */
  const end = useCallback(() => {
    if (!running.current) return;
    const { block, animation } = running.current;
    running.current = null;
    animation?.cancel();
    block.removeAttribute('data-folding');
    block.removeAttribute('inert');
    block.toggleAttribute('hidden', !last.current?.open);
  }, []);

  useIsoLayoutEffect(() => {
    const before = last.current;
    last.current = { open, enabled };
    const block = ref.current;
    if (!enabled || !block) {
      end();
      return;
    }
    if (!before?.enabled || before.open === open) return;
    // Reduced motion: nothing is measured, and nothing is added. The same where nobody sees it, as in
    // a sheet that is closed: it has no height there to fold to, and would jump if the sheet opened.
    if (
      msOf(getComputedStyle(block).getPropertyValue('--flg-duration-normal')) === 0 ||
      !isVisible(block.parentElement!)
    ) {
      end();
      return;
    }
    const turned = running.current?.animation;
    block.removeAttribute('hidden');
    block.toggleAttribute('inert', !open);
    block.setAttribute('data-folding', '');
    // One that has not ended yet goes back from where it is seen.
    const seen = turned && roomOf(block);
    turned?.cancel();
    const from = seen ?? (open ? NO_ROOM : roomOf(block));
    const to = open ? roomOf(block) : NO_ROOM;
    const animation = play(block, [from, to], { easing: 'ease' });
    const fold = { block, animation };
    running.current = fold;
    if (!animation) {
      end();
      return;
    }
    void ended([animation]).then(() => {
      if (running.current === fold) end();
    });
  }, [ref, open, enabled, end]);

  // When it is unmounted, or hidden for a while by an `<Activity>`, which shows it again later.
  useIsoLayoutEffect(
    () => () => {
      end();
      last.current = null;
    },
    [end],
  );
}
