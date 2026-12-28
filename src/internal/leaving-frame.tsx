import { Component } from 'react';
import type { ReactNode, RefObject } from 'react';
import { dropCopy, keepCopy, showCopy, takeCopy } from './leaving';

interface LeavingProps {
  /** The panel that opens and closes: one that is somewhere in `children`. */
  of: RefObject<HTMLElement | null>;
  open: boolean;
  children: ReactNode;
}

/**
 * Goes around a panel that opens and closes, and lets a copy of it fade when it closes
 * (`leaving.ts`). The copy has to be taken while the panel still has its content.
 * `getSnapshotBeforeUpdate`, and `componentWillUnmount` for a panel that is unmounted while open,
 * are the only places where React says so before it changes the DOM, and they have no hook: this is
 * a class for no other reason.
 *
 * It is around the panel and not beside it: React tells a component that it goes before it takes
 * out what is in it, while a panel beside this one could have left the page by then.
 */
export class Leaving extends Component<LeavingProps, unknown, HTMLElement | null> {
  /** For a panel that is mounted again at once, as StrictMode does. */
  componentDidMount(): void {
    const { current } = this.props.of;
    if (current) dropCopy(current);
  }

  /** The panel when this update closes it and a copy of it was taken. */
  getSnapshotBeforeUpdate(previous: LeavingProps): HTMLElement | null {
    const { current } = previous.of;
    if (!previous.open || this.props.open || !current) return null;
    return takeCopy(current) ? current : null;
  }

  /**
   * Shows the copy that this update took, and no other. When the browser closes a panel by itself,
   * the copy was taken then and is shown in the next frame. This update may come before that frame,
   * and the browser would still refuse to show it.
   */
  componentDidUpdate(_previous: LeavingProps, _state: unknown, panel: HTMLElement | null): void {
    if (panel) showCopy(panel);
  }

  componentWillUnmount(): void {
    const { current } = this.props.of;
    if (!current) return;
    // Shown once React has taken out all that goes in this commit, so that the copy finds what is
    // left on the page. The copy of a panel that closed a moment ago is there, and may go as well.
    if (takeCopy(current) || keepCopy(current)) queueMicrotask(() => showCopy(current));
  }

  render(): ReactNode {
    return this.props.children;
  }
}
