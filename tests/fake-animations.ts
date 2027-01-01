import { vi } from 'vitest';

/** What the browser would do with one call of `animate`: the test says how far it has come. */
function fakeAnimation() {
  let settle!: () => void;
  let fail!: (reason: Error) => void;
  const finished = new Promise<void>((resolve, reject) => {
    settle = resolve;
    fail = reject;
  });
  // As in a browser: one that is cancelled is no error when nobody waits for it.
  finished.catch(() => undefined);
  const effect = {
    getComputedTiming: vi.fn((): { progress: number | null } => ({ progress: 0 })),
    setKeyframes: vi.fn(),
  };
  return {
    effect,
    finished,
    finish: settle,
    cancel: vi.fn(() => fail(new Error('cancelled'))),
    startTime: null as number | null,
    timeline: { currentTime: 0 },
  };
}

/**
 * Puts Web Animations on every element, which jsdom does not have. `remove` takes them off again.
 */
export function fakeAnimations() {
  const animations: ReturnType<typeof fakeAnimation>[] = [];
  const animate = vi.fn<
    (frames: Keyframe[], options: KeyframeAnimationOptions) => (typeof animations)[number]
  >(() => {
    const animation = fakeAnimation();
    animations.push(animation);
    return animation;
  });
  Element.prototype.animate = animate as unknown as Element['animate'];
  globalThis.KeyframeEffect ??= class {} as unknown as typeof KeyframeEffect;
  return {
    animate,
    animations,
    remove: () => {
      delete (Element.prototype as { animate?: unknown }).animate;
      delete (globalThis as { KeyframeEffect?: unknown }).KeyframeEffect;
    },
  };
}

/** Says where an element is drawn in the window: jsdom lays nothing out. */
export function put(el: HTMLElement, left: number, top: number, width: number, height = 32): void {
  el.getBoundingClientRect = vi.fn(() => new DOMRect(left, top, width, height));
}

/** Two frames: whatever looks at the layout once a frame has done so, and promises have run. */
export async function afterFrames(): Promise<void> {
  for (let frame = 0; frame < 2; frame += 1) {
    await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  }
}
