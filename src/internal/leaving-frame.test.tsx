import { act, render } from '@testing-library/react';
import { StrictMode, useRef } from 'react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { dropCopy, keepCopy, showCopy, takeCopy } from './leaving';
import { Leaving } from './leaving-frame';

vi.mock('./leaving', () => ({
  takeCopy: vi.fn(),
  showCopy: vi.fn(),
  keepCopy: vi.fn(),
  dropCopy: vi.fn(),
}));

/** Every call, in order: what it was, and what the panel said at that moment. */
let calls: string[];
/** The panels that have a copy: taken, and not dropped. */
let taken: Set<HTMLElement>;

// As the real ones: a copy is of a panel on the page, and only one that is taken can be shown.
beforeEach(() => {
  calls = [];
  taken = new Set();
  vi.mocked(takeCopy).mockImplementation((real) => {
    calls.push(`take ${real.textContent}`);
    if (real.isConnected) taken.add(real);
    return real.isConnected;
  });
  vi.mocked(showCopy).mockImplementation((real) => {
    if (taken.has(real)) calls.push('show');
  });
  vi.mocked(dropCopy).mockImplementation((real) => {
    taken.delete(real);
  });
});
afterEach(() => vi.clearAllMocks());

function Panel({ open, text = 'content' }: { open: boolean; text?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  return (
    <Leaving of={ref} open={open}>
      <div ref={ref}>{open ? text : null}</div>
    </Leaving>
  );
}

it('copies before React changes the panel, and shows the copy in the same commit', () => {
  const view = render(<Panel open />);
  view.rerender(<Panel open={false} />);
  expect(calls).toEqual(['take content', 'show']);
  expect(view.container.textContent).toBe('');
});

it('shows the copy of a panel that goes with the update that closes it', () => {
  const ref = { current: null as HTMLDivElement | null };
  const panel = (open: boolean) => (
    <Leaving of={ref} open={open}>
      {open ? <div ref={ref}>content</div> : null}
    </Leaving>
  );
  const view = render(panel(true));
  view.rerender(panel(false));
  expect(calls).toEqual(['take content', 'show']);
});

it('copies a panel that is unmounted while open, and shows it after the commit', async () => {
  const view = render(
    <section>
      <Panel open />
    </section>,
  );
  const panel = view.container.querySelector('div');
  act(() => {
    view.rerender(<></>);
    expect(vi.mocked(showCopy)).not.toHaveBeenCalled();
  });
  await Promise.resolve();
  expect(calls).toEqual(['take content', 'show']);
  expect(vi.mocked(showCopy)).toHaveBeenCalledWith(panel);
});

it('shows nothing when StrictMode mounts, unmounts and mounts again', async () => {
  render(
    <StrictMode>
      <Panel open />
    </StrictMode>,
  );
  await Promise.resolve();
  expect(calls).toEqual(['take content']);
  expect(taken.size).toBe(0);
});

it('does nothing for an update that keeps it open, or opens it', () => {
  const view = render(<Panel open={false} />);
  view.rerender(<Panel open />);
  view.rerender(<Panel open text="other" />);
  view.rerender(<Panel open={false} />);
  view.rerender(<Panel open={false} text="other" />);
  expect(calls).toEqual(['take other', 'show']);
});

it("leaves a copy that the browser's own close took to that close", async () => {
  vi.mocked(takeCopy).mockReturnValue(false);
  const view = render(<Panel open />);
  view.rerender(<Panel open={false} />);
  view.unmount();
  await Promise.resolve();
  expect(vi.mocked(takeCopy)).toHaveBeenCalledTimes(2);
  expect(vi.mocked(showCopy)).not.toHaveBeenCalled();
});

it('puts a copy back that the page has already, once what goes with the panel has gone', async () => {
  // The browser closed the panel, and the app takes it out for that, with what is around it.
  vi.mocked(takeCopy).mockReturnValue(false);
  const seen: string[] = [];
  vi.mocked(keepCopy).mockImplementation((real) => {
    seen.push(`keep: ${real.isConnected}`);
    return true;
  });
  vi.mocked(showCopy).mockImplementation((real) => {
    seen.push(`show: ${real.isConnected}`);
  });
  const view = render(
    <section>
      <Panel open />
    </section>,
  );
  act(() => {
    view.rerender(<></>);
    expect(seen).not.toContain('show: false');
  });
  await Promise.resolve();
  expect(seen).toEqual(['keep: true', 'show: false']);
});
