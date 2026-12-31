import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Suspense, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from 'vitest';
import { renderDiscardable } from '../../../tests/discarded-render';
import { fakeAnimations } from '../../../tests/fake-animations';
import { WARN_PREFIX, resetDevWarnings } from '../../internal/warn';
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from './Accordion';
import type { AccordionProps } from './Accordion';

function Faq(props: AccordionProps) {
  return (
    <Accordion {...props}>
      <AccordionItem value="trial">
        <AccordionTrigger>Is there a free trial?</AccordionTrigger>
        <AccordionContent>Yes, 14 days.</AccordionContent>
      </AccordionItem>
      <AccordionItem value="plans">
        <AccordionTrigger>Can I change plans?</AccordionTrigger>
        <AccordionContent>At any time.</AccordionContent>
      </AccordionItem>
      <AccordionItem value="legacy" disabled>
        <AccordionTrigger>Legacy plans</AccordionTrigger>
        <AccordionContent>No longer sold.</AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

const item = (title: string) => screen.getByText(title).closest('details') as HTMLDetailsElement;
const toggle = (title: string) => fireEvent.click(screen.getByText(title));

describe('Accordion', () => {
  beforeEach(() => resetDevWarnings());
  afterEach(() => vi.restoreAllMocks());

  it('renders the open items on the server, and groups a single Accordion by name', () => {
    const doc = new DOMParser().parseFromString(
      renderToString(<Faq defaultValue="plans" />),
      'text/html',
    );
    const items = Array.from(doc.querySelectorAll('details'));
    expect(items.map((details) => details.hasAttribute('open'))).toEqual([false, true, false]);
    const names = new Set(items.map((details) => details.getAttribute('name')));
    expect(names.size).toBe(1);
    expect([...names][0]).toBeTruthy();
    const multiple = new DOMParser().parseFromString(
      renderToString(<Faq type="multiple" defaultValue={['trial', 'plans']} />),
      'text/html',
    );
    const open = Array.from(multiple.querySelectorAll('details[open]'));
    expect(open).toHaveLength(2);
    expect(multiple.querySelector('details[name]')).toBeNull();
  });

  it('reports the item that opens, and null once it closes again', async () => {
    const onValueChange = vi.fn();
    render(<Faq onValueChange={onValueChange} />);
    toggle('Can I change plans?');
    await waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith('plans'));
    expect(item('Can I change plans?').open).toBe(true);
    toggle('Can I change plans?');
    await waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith(null));
    expect(onValueChange).toHaveBeenCalledTimes(2);
  });

  it('reports every open item of a multiple Accordion, in order', async () => {
    const onValueChange = vi.fn();
    render(<Faq type="multiple" defaultValue={['plans']} onValueChange={onValueChange} />);
    toggle('Is there a free trial?');
    await waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith(['trial', 'plans']));
    toggle('Can I change plans?');
    await waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith(['trial']));
  });

  it('puts an item back when a controlled parent refuses the change', async () => {
    const onValueChange = vi.fn();
    render(<Faq value="trial" onValueChange={onValueChange} />);
    toggle('Can I change plans?');
    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith('plans'));
    await waitFor(() => expect(item('Can I change plans?').open).toBe(false));
    expect(item('Is there a free trial?').open).toBe(true);
  });

  it('opens nothing on a click until a controlled parent commits the change', async () => {
    const onValueChange = vi.fn();
    function Late() {
      const [value, setValue] = useState<string | null>('trial');
      return (
        <Faq
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setTimeout(() => setValue(next), 30);
          }}
        />
      );
    }
    render(<Late />);
    toggle('Can I change plans?');
    // The click only asked: the items stay as they are until the parent says otherwise.
    expect(item('Can I change plans?').open).toBe(false);
    await new Promise((resolve) => setTimeout(resolve, 10));
    expect(item('Can I change plans?').open).toBe(false);
    expect(item('Is there a free trial?').open).toBe(true);
    await waitFor(() => expect(item('Can I change plans?').open).toBe(true));
    expect(item('Is there a free trial?').open).toBe(false);
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith('plans');
  });

  it('puts back an item the browser opened, when a controlled parent refuses it', async () => {
    const onValueChange = vi.fn();
    render(<Faq value="trial" onValueChange={onValueChange} />);
    // As find-in-page does: the browser opens the item that holds a match.
    item('Can I change plans?').open = true;
    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith('plans'));
    await waitFor(() => expect(item('Can I change plans?').open).toBe(false));
    expect(item('Is there a free trial?').open).toBe(true);
  });

  it('reports once for the two toggles of one change, before React renders', async () => {
    const onValueChange = vi.fn();
    function Parent() {
      const [value, setValue] = useState<string | null>('trial');
      return (
        <Faq
          value={value}
          onValueChange={(next) => {
            onValueChange(next);
            setValue(next);
          }}
        />
      );
    }
    render(<Parent />);
    const trial = item('Is there a free trial?');
    const plans = item('Can I change plans?');
    // The browser opens one item of the name group and closes the other (find-in-page): two
    // toggle events. React 18 can render after both, so the second still sees the old value.
    plans.open = true;
    trial.open = false;
    plans.dispatchEvent(new Event('toggle'));
    trial.dispatchEvent(new Event('toggle'));
    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith('plans'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(onValueChange).toHaveBeenCalledOnce();
    expect(plans.open).toBe(true);
  });

  it('puts the items of a multiple Accordion back when a controlled parent refuses', async () => {
    const onValueChange = vi.fn();
    render(<Faq type="multiple" value={['trial']} onValueChange={onValueChange} />);
    item('Is there a free trial?').open = false;
    await waitFor(() => expect(onValueChange).toHaveBeenCalledWith([]));
    await waitFor(() => expect(item('Is there a free trial?').open).toBe(true));
    expect(onValueChange).toHaveBeenCalledOnce();
  });

  it('opens what a controlled parent asks for', () => {
    const { rerender } = render(<Faq value="trial" onValueChange={() => {}} />);
    rerender(<Faq value="plans" onValueChange={() => {}} />);
    expect(item('Can I change plans?').open).toBe(true);
    expect(item('Is there a free trial?').open).toBe(false);
    rerender(<Faq value={null} onValueChange={() => {}} />);
    expect(item('Can I change plans?').open).toBe(false);
  });

  it('leaves the items of an Accordion nested in one of its items to that Accordion', async () => {
    const outer = vi.fn();
    const inner = vi.fn();
    render(
      <Accordion defaultValue="billing" onValueChange={outer}>
        <AccordionItem value="billing">
          <AccordionTrigger>Billing</AccordionTrigger>
          <AccordionContent>
            <Accordion onValueChange={inner}>
              <AccordionItem value="invoices">
                <AccordionTrigger>Invoices</AccordionTrigger>
                <AccordionContent>Monthly.</AccordionContent>
              </AccordionItem>
            </Accordion>
          </AccordionContent>
        </AccordionItem>
        <AccordionItem value="plans">
          <AccordionTrigger>Plans</AccordionTrigger>
          <AccordionContent>Three.</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    toggle('Invoices');
    await waitFor(() => expect(inner).toHaveBeenLastCalledWith('invoices'));
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(outer).not.toHaveBeenCalled();
    expect(item('Billing').open).toBe(true);
    toggle('Plans');
    await waitFor(() => expect(outer).toHaveBeenLastCalledWith('plans'));
    expect(inner).toHaveBeenCalledTimes(1);
  });

  it('leaves a click on a control inside the trigger to that control', async () => {
    const onValueChange = vi.fn();
    render(
      <Accordion onValueChange={onValueChange}>
        <AccordionItem value="plans">
          <AccordionTrigger>
            Can I change plans? <input type="checkbox" aria-label="Pin" />
          </AccordionTrigger>
          <AccordionContent>At any time.</AccordionContent>
        </AccordionItem>
      </Accordion>,
    );
    const pin = screen.getByRole('checkbox', { name: 'Pin' });
    fireEvent.click(pin);
    // As with a native <details>: the checkbox is ticked, and the item stays as it was.
    expect(pin).toBeChecked();
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(pin.closest('details')?.open).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps a disabled item as it is', async () => {
    const onValueChange = vi.fn();
    render(<Faq onValueChange={onValueChange} />);
    const trigger = screen.getByText('Legacy plans');
    expect(trigger).toHaveAttribute('aria-disabled', 'true');
    toggle('Legacy plans');
    await new Promise((resolve) => setTimeout(resolve, 20));
    expect(item('Legacy plans').open).toBe(false);
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('keeps an item the user opened before hydration, and reports it', async () => {
    const onValueChange = vi.fn();
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Faq />);
    document.body.append(container);
    const details = container.querySelectorAll('details')[1] as HTMLDetailsElement;
    details.open = true;
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    let root: ReturnType<typeof hydrateRoot> | undefined;
    // Cleaned up even when an assertion fails, or the next tests find this FAQ twice.
    onTestFinished(() => {
      act(() => root?.unmount());
      container.remove();
    });
    await act(async () => {
      root = hydrateRoot(container, <Faq onValueChange={onValueChange} />);
    });
    expect(onValueChange).toHaveBeenCalledWith('plans');
    expect(details.open).toBe(true);
    expect(error).not.toHaveBeenCalled();
  });

  it('reads only the items that have hydrated, so a value never holds undefined', async () => {
    // Item X sits in a Suspense boundary whose content suspends on the client: its <details> is in
    // the DOM, open, while React has not hydrated it yet.
    let hydrated = true;
    let release = () => {};
    const pending = new Promise<void>((resolve) => {
      release = resolve;
    });
    function Gate({ children }: { children: ReactNode }) {
      if (!hydrated) throw pending;
      return children;
    }
    function Streamed(props: { onValueChange?: (value: string[]) => void }) {
      return (
        <Accordion type="multiple" defaultValue={['x']} {...props}>
          <AccordionItem value="a">
            <AccordionTrigger>Item A</AccordionTrigger>
            <AccordionContent>A body.</AccordionContent>
          </AccordionItem>
          <Suspense fallback={null}>
            <Gate>
              <AccordionItem value="x">
                <AccordionTrigger>Item X</AccordionTrigger>
                <AccordionContent>X body.</AccordionContent>
              </AccordionItem>
            </Gate>
          </Suspense>
        </Accordion>
      );
    }
    const onValueChange = vi.fn();
    const container = document.createElement('div');
    container.innerHTML = renderToString(<Streamed />);
    document.body.append(container);
    hydrated = false;
    let root: ReturnType<typeof hydrateRoot> | undefined;
    onTestFinished(() => {
      act(() => root?.unmount());
      container.remove();
    });
    await act(async () => {
      root = hydrateRoot(container, <Streamed onValueChange={onValueChange} />);
    });
    expect(onValueChange).not.toHaveBeenCalled();
    expect(item('Item X').open).toBe(true);
    await act(async () => {
      hydrated = true;
      release();
      await pending;
    });
    toggle('Item A');
    await waitFor(() => expect(onValueChange).toHaveBeenLastCalledWith(['a', 'x']));
    for (const [value] of onValueChange.mock.calls) expect(value).not.toContain(undefined);
  });

  it('warns when a part is rendered outside its parent', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    render(
      <AccordionItem value="lost">
        <AccordionTrigger>Lost</AccordionTrigger>
      </AccordionItem>,
    );
    expect(warn).toHaveBeenCalledWith(
      WARN_PREFIX + ' <AccordionItem> must be rendered inside an <Accordion>.',
    );
    render(<AccordionTrigger>Alone</AccordionTrigger>);
    expect(warn).toHaveBeenCalledWith(
      WARN_PREFIX + ' <AccordionTrigger> must be rendered inside an <AccordionItem>.',
    );
  });

  describe('a value whose item is not rendered yet', () => {
    function Late(props: AccordionProps & { show: boolean }) {
      const { show, ...rest } = props;
      return (
        <Accordion {...rest}>
          {show && (
            <AccordionItem value="a">
              <AccordionTrigger>Item A</AccordionTrigger>
              <AccordionContent>A body.</AccordionContent>
            </AccordionItem>
          )}
          <AccordionItem value="c">
            <AccordionTrigger>Item C</AccordionTrigger>
            <AccordionContent>C body.</AccordionContent>
          </AccordionItem>
        </Accordion>
      );
    }
    const wait = () => new Promise((resolve) => setTimeout(resolve, 20));

    it('keeps an uncontrolled defaultValue until the item renders', async () => {
      const onValueChange = vi.fn();
      const { rerender } = render(
        <Late type="single" defaultValue="a" onValueChange={onValueChange} show={false} />,
      );
      await wait();
      rerender(<Late type="single" defaultValue="a" onValueChange={onValueChange} show />);
      await wait();
      expect(onValueChange).not.toHaveBeenCalled();
      expect(item('Item A').open).toBe(true);
    });

    it('does not report a controlled value whose item is not rendered yet', async () => {
      const onValueChange = vi.fn();
      const { rerender } = render(
        <Late type="single" value="a" onValueChange={onValueChange} show={false} />,
      );
      await wait();
      rerender(<Late type="single" value="a" onValueChange={onValueChange} show />);
      await wait();
      expect(onValueChange).not.toHaveBeenCalled();
      expect(item('Item A').open).toBe(true);
    });

    it('keeps the absent values of a multiple Accordion when another item toggles', async () => {
      const onValueChange = vi.fn();
      render(
        <Late
          type="multiple"
          defaultValue={['a', 'b']}
          onValueChange={onValueChange}
          show={false}
        />,
      );
      toggle('Item C');
      await waitFor(() => expect(onValueChange).toHaveBeenCalled());
      const next = onValueChange.mock.calls.at(-1)?.[0] as string[];
      expect([...next].sort()).toEqual(['a', 'b', 'c']);
    });
  });

  it('asks for the change from the value of the last commit, not of a render React threw away', () => {
    const onValueChange = vi.fn();
    const view = renderDiscardable((discarded) => (
      <Faq value={discarded ? 'plans' : 'trial'} onValueChange={onValueChange} />
    ));
    view.discard();
    // On screen 'trial' is open, so the click closes it. Judged by the discarded 'plans', it would
    // have opened it, and reported 'trial' again.
    toggle('Is there a free trial?');
    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(null);
  });

  // Firefox and Safari do not run a height to `auto`, so the item gets one in pixels meanwhile.
  describe('the height of an item that opens and closes', () => {
    const HEIGHT = '--flg-accordion-height';
    const FULL = 80;
    /** How tall the content is drawn on its way, and undefined once it has arrived. */
    let seen: number | undefined;
    /** Each length the item was given, and each time it lost it. */
    let lengths: (string | null)[];
    let measured: ReturnType<typeof vi.fn<(this: Element) => DOMRect>>;
    /** The clock of each item that moves, in the order they set off. */
    let web: ReturnType<typeof fakeAnimations>;
    /** How far a trigger is drawn from the top of its item. */
    let triggerTop: number;

    /** An engine with, or without, `::details-content` and `interpolate-size`. */
    const engine = (features: { content: boolean; toAuto: boolean }) =>
      vi.stubGlobal('CSS', {
        supports: (query: string) =>
          query === 'selector(::details-content)' ? features.content : features.toAuto,
      });
    // jsdom lays nothing out: a trigger is 40px tall, and what is under it as tall as CSS makes it.
    const heightOf = (details: HTMLDetailsElement) => {
      if (seen !== undefined && !details.hasAttribute('data-measuring')) return seen;
      if (!details.open) return 0;
      const length = details.style.getPropertyValue(HEIGHT);
      return length === '' ? FULL : Number.parseFloat(length);
    };
    beforeEach(() => {
      vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
      engine({ content: true, toAuto: false });
      seen = undefined;
      lengths = [];
      triggerTop = 0;
      web = fakeAnimations();
      measured = vi.fn<(this: Element) => DOMRect>(function () {
        const details = this.closest('details');
        if (!details) return new DOMRect();
        if (this !== details) return new DOMRect(0, triggerTop, 300, 40);
        return new DOMRect(0, 0, 300, 40 + heightOf(details));
      });
      vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(measured);
      vi.spyOn(HTMLElement.prototype, 'offsetWidth', 'get').mockReturnValue(300);
      vi.spyOn(CSSStyleDeclaration.prototype, 'setProperty').mockImplementation(function (
        this: CSSStyleDeclaration,
        name: string,
        value: string | null,
      ) {
        if (name === HEIGHT) lengths.push(value);
        setProperty.call(this, name, value);
      });
    });
    const { setProperty } = CSSStyleDeclaration.prototype;
    afterEach(() => {
      web.remove();
      vi.useRealTimers();
      vi.unstubAllGlobals();
    });
    /** The document's clock has come to the end of the item that set off as number `index`. */
    const runOut = (index: number) =>
      act(async () => {
        web.animations[index]!.finish();
        await Promise.resolve();
      });

    const TITLE = 'Is there a free trial?';
    const trial = () => item(TITLE);
    const contentOf = (details: Element) => details.querySelector('.flg-accordion-content')!;
    /** The item is as it would be without any of this. */
    const expectNothingLeft = (details: HTMLElement) => {
      expect(details).not.toHaveAttribute('data-measuring');
      expect(details).not.toHaveAttribute('data-folding');
      expect(contentOf(details)).not.toHaveAttribute('inert');
      expect(details.style.getPropertyValue(HEIGHT)).toBe('');
    };
    const themed = (props: AccordionProps, duration = '300ms') => (
      <div style={{ '--flg-duration-normal': duration } as CSSProperties}>
        <Faq {...props} />
      </div>
    );

    it('goes from nothing to the height of the content, and follows it after that', async () => {
      render(themed({}));
      toggle(TITLE);
      expect(trial().open).toBe(true);
      expect(lengths).toEqual(['0px', '0px', `${FULL}px`]);
      expect(trial().style.getPropertyValue(HEIGHT)).toBe(`${FULL}px`);
      expect(trial()).not.toHaveAttribute('data-measuring');
      expect(contentOf(trial())).not.toHaveAttribute('inert');
      // Nothing moves on it: it only takes the time that the transition takes.
      expect(web.animate).toHaveBeenCalledExactlyOnceWith([], expect.anything());
      expect(web.animate.mock.contexts[0]).toBe(trial());
      expect(web.animate.mock.calls[0]![1]).toMatchObject({ duration: 300 });
      // However long that is for a page that is slow to draw.
      vi.advanceTimersByTime(5000);
      expect(trial().style.getPropertyValue(HEIGHT)).toBe(`${FULL}px`);
      await runOut(0);
      expectNothingLeft(trial());
      expect(vi.getTimerCount()).toBe(0);
    });

    // In a row of a grid the box of an item is as tall as its neighbour, whatever it holds itself.
    it.each([
      ['opened', undefined],
      ['closed', 'trial'],
    ])('lets go of one that has %s in a box that is not its own size', async (_, defaultValue) => {
      render(themed({ defaultValue }));
      toggle(TITLE);
      seen = 330;
      await runOut(0);
      expectNothingLeft(trial());
      const reads = measured.mock.calls.length;
      vi.advanceTimersByTime(5000);
      expect(measured).toHaveBeenCalledTimes(reads);
      expect(vi.getTimerCount()).toBe(0);
    });

    // WebKit stops drawing the content the moment the item closes, unless the CSS tells it not to.
    it('closes from the height it has, and shows its content until it is closed', async () => {
      render(themed({ defaultValue: 'trial' }));
      seen = FULL;
      toggle(TITLE);
      expect(trial().open).toBe(false);
      expect(lengths).toEqual([`${FULL}px`]);
      expect(trial().style.getPropertyValue(HEIGHT)).toBe('');
      expect(trial()).toHaveAttribute('data-folding');
      // It is seen, and is not to be used any more.
      expect(contentOf(trial())).toHaveAttribute('inert');
      expect(screen.getByText(TITLE).closest('summary')).not.toHaveAttribute('inert');
      vi.advanceTimersByTime(5000);
      expect(trial()).toHaveAttribute('data-folding');
      expect(contentOf(trial())).toHaveAttribute('inert');
      await runOut(0);
      expectNothingLeft(trial());
      expect(vi.getTimerCount()).toBe(0);
    });

    it('leaves alone what the app has made inert', async () => {
      render(themed({ defaultValue: 'trial' }));
      contentOf(trial()).setAttribute('inert', '');
      toggle(TITLE);
      await runOut(0);
      expect(trial()).not.toHaveAttribute('data-folding');
      expect(contentOf(trial())).toHaveAttribute('inert');
    });

    it('turns round from the height it is seen at', async () => {
      render(themed({}));
      toggle(TITLE);
      seen = 30;
      toggle(TITLE);
      expect(lengths.at(-1)).toBe('30px');
      expect(trial().style.getPropertyValue(HEIGHT)).toBe('');
      expect(web.animations[0]!.cancel).toHaveBeenCalled();
      seen = 18;
      lengths = [];
      toggle(TITLE);
      expect(lengths).toEqual(['18px', '18px', `${FULL}px`]);
      expect(trial()).not.toHaveAttribute('data-folding');
      expect(contentOf(trial())).not.toHaveAttribute('inert');
      expect(web.animations[1]!.cancel).toHaveBeenCalled();
      // The clocks that were stopped have ended with that, and this one still runs.
      await act(() => Promise.resolve());
      expect(trial().style.getPropertyValue(HEIGHT)).toBe(`${FULL}px`);
      await runOut(2);
      expectNothingLeft(trial());
    });

    it.each([
      ['is told not to move', '0ms', 300],
      ['is not drawn', '300ms', 0],
    ])('leaves nothing of an earlier motion when it turns and %s', (_, duration, width) => {
      const view = render(themed({}));
      const set = (value: string | null, of?: string) => view.rerender(themed({ value }, of));
      for (const value of [null, 'trial']) {
        set(value);
        set(value === null ? 'trial' : null);
        expect(web.animations.at(-1)!.cancel).not.toHaveBeenCalled();
        const usual = measured.getMockImplementation()!;
        if (width === 0) measured.mockImplementation(() => new DOMRect());
        set(value, duration);
        measured.mockImplementation(usual);
        expect(web.animations.at(-1)!.cancel).toHaveBeenCalled();
        expectNothingLeft(trial());
      }
    });

    it('closes one item of a single Accordion while the other opens', async () => {
      render(themed({ defaultValue: 'plans' }));
      toggle(TITLE);
      expect(lengths).toEqual(['0px', `${FULL}px`, '0px', `${FULL}px`]);
      const plans = item('Can I change plans?');
      expect(plans.open).toBe(false);
      expect(plans).toHaveAttribute('data-folding');
      await runOut(0);
      await runOut(1);
      expectNothingLeft(plans);
      expectNothingLeft(trial());
    });

    // The browser starts a transition when it next works out the layout. Left to the next frame,
    // the one that opens is a frame behind the one that closes, and what is below them dips.
    it('sets both off in the same task', () => {
      render(themed({ defaultValue: 'plans' }));
      let readsBefore = 0;
      const write = vi.mocked(CSSStyleDeclaration.prototype.setProperty).getMockImplementation()!;
      vi.mocked(CSSStyleDeclaration.prototype.setProperty).mockImplementation(function (
        this: CSSStyleDeclaration,
        ...length
      ) {
        write.apply(this, length);
        readsBefore = measured.mock.calls.length;
      });
      toggle(TITLE);
      expect(lengths.at(-1)).toBe(`${FULL}px`);
      expect(measured.mock.calls.length).toBeGreaterThan(readsBefore);
    });

    it('leaves an item alone that the browser has opened already', async () => {
      const onValueChange = vi.fn();
      render(themed({ onValueChange }));
      await act(async () => {
        trial().open = true;
        await vi.advanceTimersByTimeAsync(0);
      });
      await vi.waitFor(() => expect(onValueChange).toHaveBeenCalledWith('trial'));
      expect(trial().open).toBe(true);
      expectNothingLeft(trial());
    });

    it('does not count what the app puts around the content', () => {
      document.head.innerHTML = `<style>
        details { border: solid; border-width: 4px 0 3px; padding: 6px 0 5px }
        summary { margin: 7px 0 2px }
      </style>`;
      onTestFinished(() => document.head.replaceChildren());
      triggerTop = 17;
      render(themed({ defaultValue: 'trial' }));
      toggle(TITLE);
      expect(lengths).toEqual([`${FULL - 27}px`]);
    });

    // The margin of a trigger that nothing keeps apart from the top of the item is outside of it.
    it('does not take off a margin that is not in the item', () => {
      document.head.innerHTML = '<style>summary { margin-top: 7px }</style>';
      onTestFinished(() => document.head.replaceChildren());
      render(themed({ defaultValue: 'trial' }));
      toggle(TITLE);
      expect(lengths).toEqual([`${FULL}px`]);
    });

    it('closes from the height it has under a trigger that is stuck', () => {
      triggerTop = 50;
      render(themed({ defaultValue: 'trial' }));
      toggle(TITLE);
      expect(lengths).toEqual([`${FULL}px`]);
    });

    it('moves 8 items of one commit at most, and measures no other', () => {
      const all = Array.from({ length: 12 }, (_, at) => `v${at}`);
      const many = (value: string[]) => (
        <div style={{ '--flg-duration-normal': '300ms' } as CSSProperties}>
          <Accordion type="multiple" value={value}>
            {all.map((name) => (
              <AccordionItem key={name} value={name}>
                <AccordionTrigger>{name}</AccordionTrigger>
                <AccordionContent>What there is in {name}.</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        </div>
      );
      const view = render(many([]));
      const items = Array.from(view.container.querySelectorAll('details'));
      for (const value of [all, [], all]) {
        measured.mockClear();
        web.animate.mockClear();
        view.rerender(many(value));
        expect(items.every((one) => one.open === value.length > 0)).toBe(true);
        expect(web.animate.mock.contexts).toEqual(items.slice(0, 8));
        const read = new Set(measured.mock.contexts.map((one) => one.closest('details')));
        expect([...read]).toEqual(items.slice(0, 8));
      }
    });

    it.each([
      ['opens', undefined],
      ['closes', 'trial'],
    ])('takes everything with it when it is unmounted while it %s', (_, defaultValue) => {
      const view = render(themed({ defaultValue }));
      toggle(TITLE);
      const details = trial();
      view.unmount();
      expectNothingLeft(details);
      expect(web.animations[0]!.cancel).toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    });

    it.each([
      ['with interpolate-size, where CSS does it', { content: true, toAuto: true }],
      ['without ::details-content', { content: false, toAuto: false }],
    ])('does nothing in an engine %s', (_, features) => {
      engine(features);
      render(themed({}));
      toggle(TITLE);
      toggle(TITLE);
      expect(lengths).toEqual([]);
      expect(measured).not.toHaveBeenCalled();
    });

    it('does nothing at 0ms', () => {
      render(themed({}, '0ms'));
      toggle(TITLE);
      toggle(TITLE);
      expect(lengths).toEqual([]);
      expect(measured).not.toHaveBeenCalled();
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});
