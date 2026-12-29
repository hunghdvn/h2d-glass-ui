import { act, render } from '@testing-library/react';
import { StrictMode, useRef } from 'react';
import type { CSSProperties } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fakeAnimations } from '../../tests/fake-animations';
import * as motion from './motion';
import { useFold } from './use-fold';

interface BlockProps {
  open: boolean;
  enabled?: boolean;
  duration?: string;
}

function Block({ open, enabled = true, duration = '300ms' }: BlockProps) {
  const ref = useRef<HTMLDivElement>(null);
  useFold(ref, open, enabled);
  return (
    <div
      ref={ref}
      className="block"
      hidden={!open}
      style={{ '--flg-duration-normal': duration, '--flg-ease': 'ease-in' } as CSSProperties}
    >
      links
    </div>
  );
}

const FULL = 110;
let web: ReturnType<typeof fakeAnimations>;
/** How tall the block is while an animation runs on it. */
let seen: number;
let measured: ReturnType<typeof vi.spyOn>;
/** Whether what the block is in is drawn, and how often that was asked. */
let drawn: ReturnType<typeof vi.fn<() => boolean>>;

beforeEach(() => {
  web = fakeAnimations();
  seen = 0;
  // jsdom lays nothing out: a block is as tall as its animation makes it, and else as its content.
  measured = vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(function (
    this: HTMLElement,
  ) {
    if (this.hidden) return 0;
    const running = web.animations.at(-1);
    return running && running.cancel.mock.calls.length === 0 ? seen : FULL;
  });
  drawn = vi.fn(() => true);
  // A block that is still `hidden` is not drawn itself.
  HTMLElement.prototype.checkVisibility = function (this: HTMLElement) {
    return drawn() && !this.closest('[hidden]');
  };
  // What the stylesheet does with the attribute (nav.css).
  document.head.innerHTML =
    '<style>.block{margin-top:2px}.block[data-folding]{margin-top:-6px;padding-top:8px}</style>';
});
afterEach(() => {
  web.remove();
  Reflect.deleteProperty(HTMLElement.prototype, 'checkVisibility');
  document.head.replaceChildren();
  vi.restoreAllMocks();
});

const block = () => document.querySelector<HTMLElement>('.block')!;
/** The first and the last keyframe of an animation. */
const framesOf = (index: number) => web.animate.mock.calls[index]![0];
const finish = (index: number) =>
  act(async () => {
    web.animations[index]!.finish();
    await Promise.resolve();
  });
/** The block is as React leaves it, with nothing added. */
const expectAtRest = (hidden: boolean) => {
  expect(block().getAttributeNames().sort()).toEqual(
    hidden ? ['class', 'hidden', 'style'] : ['class', 'style'],
  );
};

describe('useFold', () => {
  it.each([true, false])('does not run when it appears (open: %s)', (open) => {
    render(
      <StrictMode>
        <Block open={open} />
      </StrictMode>,
    );
    expect(web.animate).not.toHaveBeenCalled();
    expectAtRest(!open);
  });

  it('unfolds from nothing to the height of its content, and is let go of at the end', async () => {
    const view = render(<Block open={false} />);
    view.rerender(<Block open />);
    expect(framesOf(0)).toEqual([
      expect.objectContaining({ height: '0px', marginTop: '0px', paddingTop: '0px' }),
      expect.objectContaining({ height: `${FULL}px`, marginTop: '-6px', paddingTop: '8px' }),
    ]);
    expect(web.animate.mock.calls[0]![1]).toMatchObject({ duration: 300, easing: 'ease-in' });
    // The links can be used at once.
    expect(block()).toHaveAttribute('data-folding');
    expect(block()).not.toHaveAttribute('inert');
    expect(block()).not.toHaveAttribute('hidden');
    await finish(0);
    expectAtRest(false);
  });

  it('is seen while it folds, but cannot be used, and is hidden at the end', async () => {
    const view = render(<Block open />);
    view.rerender(<Block open={false} />);
    expect(framesOf(0)).toEqual([
      expect.objectContaining({ height: `${FULL}px`, marginTop: '-6px', paddingTop: '8px' }),
      expect.objectContaining({ height: '0px', marginTop: '0px', paddingTop: '0px' }),
    ]);
    expect(block()).not.toHaveAttribute('hidden');
    expect(block()).toHaveAttribute('data-folding');
    expect(block()).toHaveAttribute('inert');
    // Another render of the same does not end it.
    view.rerender(<Block open={false} />);
    expect(block()).not.toHaveAttribute('hidden');
    expect(web.animate).toHaveBeenCalledOnce();
    await finish(0);
    expectAtRest(true);
  });

  it('turns round from the height it has', async () => {
    const view = render(<Block open />);
    view.rerender(<Block open={false} />);
    seen = 64;
    view.rerender(<Block open />);
    expect(framesOf(1).map((frame) => frame.height)).toEqual(['64px', `${FULL}px`]);
    expect(web.animations[0]!.cancel).toHaveBeenCalled();
    expect(block()).not.toHaveAttribute('inert');
    expect(block()).not.toHaveAttribute('hidden');

    seen = 90;
    view.rerender(<Block open={false} />);
    expect(framesOf(2).map((frame) => frame.height)).toEqual(['90px', '0px']);
    expect(block()).toHaveAttribute('inert');
    // The ones it took over from ended with that, and this one goes on.
    await act(() => Promise.resolve());
    expect(block()).toHaveAttribute('data-folding');
    await finish(2);
    expectAtRest(true);
  });

  it('is hidden and shown as React says when nothing plays', () => {
    vi.spyOn(motion, 'play').mockReturnValue(null);
    const view = render(<Block open />);
    view.rerender(<Block open={false} />);
    expectAtRest(true);
    view.rerender(<Block open />);
    expectAtRest(false);
  });

  it('adds nothing and measures nothing at 0ms', () => {
    const view = render(<Block open duration="0ms" />);
    const changed = vi.spyOn(Element.prototype, 'setAttribute');
    view.rerender(<Block open={false} duration="0ms" />);
    view.rerender(<Block open duration="0ms" />);
    expect(changed).not.toHaveBeenCalledWith('data-folding', expect.anything());
    expect(web.animate).not.toHaveBeenCalled();
    expect(measured).not.toHaveBeenCalled();
    expect(drawn).not.toHaveBeenCalled();
    expectAtRest(false);
  });

  it('folds nothing that is not drawn: it has no height there', () => {
    drawn.mockReturnValue(false);
    const view = render(<Block open={false} />);
    view.rerender(<Block open />);
    expect(web.animate).not.toHaveBeenCalled();
    expect(measured).not.toHaveBeenCalled();
    expectAtRest(false);
    view.rerender(<Block open={false} />);
    expect(web.animate).not.toHaveBeenCalled();
    expectAtRest(true);
  });

  it('ends at once when it turns round where it is not drawn any more', () => {
    const view = render(<Block open />);
    view.rerender(<Block open={false} />);
    drawn.mockReturnValue(false);
    view.rerender(<Block open />);
    expect(web.animations[0]!.cancel).toHaveBeenCalled();
    expect(web.animate).toHaveBeenCalledOnce();
    expectAtRest(false);
  });

  it.each([
    ['folds', false],
    ['unfolds', true],
  ])('ends at once when it is turned off while it %s', (_, open) => {
    const view = render(<Block open={!open} />);
    view.rerender(<Block open={open} />);
    // The rail: the block is a closed flyout from here on.
    view.rerender(<Block open={false} enabled={false} />);
    expect(web.animations[0]!.cancel).toHaveBeenCalled();
    expectAtRest(true);
    // Turned on again it shows what it has to, and that is no fold either.
    view.rerender(<Block open />);
    expect(web.animate).toHaveBeenCalledOnce();
    expectAtRest(false);
  });

  it.each([
    ['folds', false],
    ['unfolds', true],
  ])('leaves nothing behind when it is unmounted while it %s', (_, open) => {
    const view = render(<Block open={!open} />);
    view.rerender(<Block open={open} />);
    const gone = block();
    view.unmount();
    expect(web.animations[0]!.cancel).toHaveBeenCalled();
    expect(gone.getAttributeNames()).not.toContain('data-folding');
    expect(gone.getAttributeNames()).not.toContain('inert');
    expect(gone.hidden).toBe(!open);
  });
});
