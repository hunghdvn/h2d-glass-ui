import type { Meta, StoryObj } from '@storybook/react-vite';
import { useState } from 'react';
import type { CSSProperties } from 'react';
import { expect, userEvent, waitFor, within } from 'storybook/test';
import { DemoBrand, DemoContent, DemoNav, DemoStyles } from '../../../.storybook/app-shell-demo';
import { restoreEmulatedMedia } from '../../../.storybook/emulated-media';
import { App, End, Strip, strips } from '../../../.storybook/header-strip';
import { paintedPixels } from '../../../.storybook/painted-pixel';
import { realUserEvent, settled } from '../../../.storybook/real-input';
import type { RealUserEvent } from '../../../.storybook/real-input';
import { withViewport } from '../../../.storybook/viewport';
import { isApplePlatform } from '../../internal/platform';
import { AppShell, AppShellHeader, AppShellMain, AppShellSidebar } from '../app-shell/AppShell';
import { Dialog, DialogClose, DialogContent, DialogTitle, DialogTrigger } from '../dialog/Dialog';
import { Popover, PopoverContent, PopoverTrigger } from '../popover/Popover';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '../tabs/Tabs';
import { SearchField } from './SearchField';
import type { SearchFieldProps } from './SearchField';

const meta = {
  title: 'Components/SearchField',
  component: SearchField,
  args: { 'aria-label': 'Search docs', placeholder: 'Search…' },
} satisfies Meta<typeof SearchField>;

export default meta;
type Story = StoryObj<typeof meta>;

// The mockup (phase-5-header) draws ⌘K, and the baselines are shot on Linux, where the hint would read
// "Ctrl K": the stories fix the text, so what is compared is the look.
const APPLE_KEY: SearchFieldProps['labels'] = { shortcut: () => '⌘K' };

/** The field of H2 in the strip: 280px, 2px off the gap that follows the brand. */
const H2_BOX: CSSProperties = { width: 280, marginLeft: 2 };
/** H3 open: 300px, 6px off the widget that follows. */
const H3_BOX: CSSProperties = { width: 300, margin: '0 6px 0 0' };

/**
 * H2: the field of the library next to the brand, 280px wide. Empty, with the hint of the key; focused,
 * with some text and the button that clears it.
 */
export const SearchFieldDefault: Story = {
  render: (args) => (
    <div style={strips}>
      <Strip caption="Empty, with the placeholder and the hint ⌘K">
        <SearchField {...args} shortcut="mod+k" labels={APPLE_KEY} style={H2_BOX} />
      </Strip>
      <Strip caption="Focus, with some text and the button that clears it">
        <SearchField {...args} defaultValue="report" style={H2_BOX} />
      </Strip>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const inputs = within(canvasElement).getAllByRole('searchbox');
    inputs[1]!.focus();
    await expect(inputs[1]).toHaveFocus();
  },
};

/** H2 on a phone, in a real AppShell: the field shrinks to the room that is left, with no key hint, and the brand keeps its mark only. */
export const SearchFieldDefaultPhone: Story = {
  tags: ['viewport-360x640'],
  parameters: { stage: 'page' },
  render: (args) => (
    <App
      header={
        <>
          <SearchField {...args} shortcut="mod+k" labels={APPLE_KEY} />
          <End />
        </>
      }
    />
  ),
};

/**
 * H3: a button that rests in the place of the field, with the name of the key in its tooltip; open and
 * empty, with the focus in it; open with some text.
 */
export const SearchFieldCollapsible: Story = {
  render: (args) => (
    <div style={{ ...strips, paddingBottom: 30 }}>
      <Strip
        caption="Collapsed, the pointer on the button: the tooltip has the key"
        end={
          <span data-visual-hover="tooltip" style={{ display: 'inline-flex' }}>
            <SearchField {...args} collapsible shortcut="mod+k" labels={APPLE_KEY} />
          </span>
        }
      />
      <Strip
        caption="Open (a click, or the key), empty, with the focus in it"
        end={
          <SearchField {...args} collapsible shortcut="mod+k" labels={APPLE_KEY} style={H3_BOX} />
        }
      />
      <Strip
        caption="Open, with some text and the button that clears it"
        end={<SearchField {...args} collapsible defaultValue="report" style={H3_BOX} />}
      />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const buttons = within(canvasElement).getAllByRole('button', { name: 'Search' });
    // The three fields rest as buttons; the last two are opened. The one with text is opened first:
    // an empty field closes when the focus leaves it, and the focus ends in the empty one.
    await userEvent.click(buttons[2]!);
    await userEvent.click(buttons[1]!);
    const empty = within(canvasElement)
      .getAllByRole('searchbox')
      .find((input) => !(input as HTMLInputElement).value);
    await expect(empty).toHaveFocus();
  },
};

/** H3 on a phone, in a real AppShell: the button rests among the widgets. */
export const SearchFieldCollapsiblePhone: Story = {
  tags: ['viewport-360x640'],
  parameters: { stage: 'page' },
  render: (args) => (
    <App
      header={
        <End>
          <SearchField {...args} collapsible shortcut="mod+k" labels={APPLE_KEY} />
        </End>
      }
    />
  ),
};

/**
 * H3 on a phone, open: the field covers the row of the header, from the button ← to the edge. It has
 * some text, so it stays open when the focus goes.
 */
export const SearchFieldCollapsiblePhoneOpen: Story = {
  tags: ['viewport-360x640'],
  parameters: { stage: 'page' },
  render: SearchFieldCollapsiblePhone.render,
  play: async ({ canvasElement }) => {
    const canvas = within(canvasElement);
    await userEvent.click(canvas.getByRole('button', { name: 'Search' }));
    await userEvent.type(canvas.getByRole('searchbox'), 'report');
    await expect(canvas.getByRole('searchbox')).toHaveFocus();
  },
};

// ---------------------------------------------------------------------------------------------------
// Behaviour, in the real engines. Nothing here is a look: a screenshot cannot say it.

/** The key of the platform for `mod+k`, pressed as a user does. */
const modK = isApplePlatform() ? '{Meta>}k{/Meta}' : '{Control>}k{/Control}';

/**
 * "/" focuses the field from the page and types no "/"; typed in a field it is a letter, in this one
 * too. Esc clears, and Esc on an empty field leaves the page its key. `mod+k` opens a collapsed field,
 * and the next Esc clears it, the one after closes it and puts the focus back on the button. Trusted
 * keys: the Storybook UI has none.
 */
export const ShortcutsAndEsc: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={strips}>
      <SearchField {...args} aria-label="Docs" shortcut="/" />
      <SearchField {...args} aria-label="Collapsible" collapsible shortcut="mod+k" />
      <input aria-label="Other" />
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const canvas = within(canvasElement);
    const docs = canvas.getByRole('searchbox', { name: 'Docs' });
    const other = canvas.getByRole('textbox', { name: 'Other' });

    await real.keyboard('/');
    await expect(docs).toHaveFocus();
    await expect(docs).toHaveValue('');
    await real.keyboard('ab/');
    await expect(docs).toHaveValue('ab/');
    await real.keyboard('{Escape}');
    await expect(docs).toHaveValue('');
    await expect(docs).toHaveFocus();
    // Empty and not collapsible: the key is the page's.
    const seen: boolean[] = [];
    const watch = (event: KeyboardEvent) => seen.push(event.defaultPrevented);
    document.addEventListener('keydown', watch);
    await real.keyboard('{Escape}');
    document.removeEventListener('keydown', watch);
    await expect(seen).toEqual([false]);

    await real.click(other);
    await real.keyboard('/');
    await expect(other).toHaveValue('/');
    await expect(other).toHaveFocus();
    other.blur();

    // Collapsed, its field is out of the page, and so out of the accessibility tree.
    const collapsible = canvas.getByRole('searchbox', { name: 'Collapsible', hidden: true });
    await expect(collapsible).not.toBeVisible();
    await real.keyboard(modK);
    await waitFor(() => expect(collapsible).toHaveFocus());
    await expect(canvas.queryByRole('button', { name: 'Search' })).toBeNull();
    await real.keyboard('xyz');
    await real.keyboard('{Escape}');
    await expect(collapsible).toHaveValue('');
    await expect(collapsible).toBeVisible();
    await real.keyboard('{Escape}');
    const button = await canvas.findByRole('button', { name: 'Search' });
    await expect(button).toHaveFocus();
    await expect(collapsible).not.toBeVisible();
    // The key opens it again, and takes the text back as selected.
    await real.keyboard(modK);
    await waitFor(() => expect(collapsible).toHaveFocus());
  },
};

/** Enter in a field of a `<form role="search">` submits it, with the name and the text, in every engine. */
export const EnterSubmitsTheForm: Story = {
  tags: ['no-visual'],
  render: (args) => {
    function Form() {
      const [sent, setSent] = useState('');
      return (
        <form
          role="search"
          style={{ width: 320 }}
          onSubmit={(event) => {
            event.preventDefault();
            setSent(String(new FormData(event.currentTarget).get('q')));
          }}
        >
          <SearchField {...args} name="q" />
          <output aria-label="Sent">{sent}</output>
        </form>
      );
    }
    return <Form />;
  },
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const canvas = within(canvasElement);
    await real.click(canvas.getByRole('searchbox'));
    await real.keyboard('glass{Enter}');
    await expect(canvas.getByLabelText('Sent')).toHaveTextContent('glass');
  },
};

/**
 * The clear button is in the Tab order after the field and takes the text away with the focus back in
 * the field; a collapsed field closes when it is empty and the page is clicked, and does not close
 * while it has text (WebKit does not focus a button that is clicked, so the focus leaves by a different
 * road there). Real presses and clicks.
 */
export const ClearAndClose: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={{ display: 'grid', gap: 16, width: 360 }}>
      <SearchField {...args} aria-label="Plain" defaultValue="abc" />
      <SearchField {...args} aria-label="Collapsible" collapsible />
      <p data-page="">Somewhere on the page</p>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const canvas = within(canvasElement);
    const plain = canvas.getByRole('searchbox', { name: 'Plain' });
    await real.click(plain);
    await real.keyboard('{Tab}');
    const clear = canvas.getByRole('button', { name: 'Clear search' });
    await expect(clear).toHaveFocus();
    await real.click(clear);
    await expect(plain).toHaveValue('');
    await expect(plain).toHaveFocus();

    const page = canvasElement.querySelector<HTMLElement>('[data-page]')!;
    await real.click(canvas.getByRole('button', { name: 'Search' }));
    const collapsible = canvas.getByRole('searchbox', { name: 'Collapsible' });
    await expect(collapsible).toHaveFocus();
    await real.click(page);
    await waitFor(() => expect(collapsible).not.toBeVisible());
    await real.click(canvas.getByRole('button', { name: 'Search' }));
    await real.keyboard('a');
    await real.click(page);
    await expect(collapsible).toBeVisible();
    await expect(collapsible).toHaveValue('a');
    await real.click(canvas.getByRole('button', { name: 'Clear search' }));
    await expect(collapsible).toHaveValue('');
    await expect(collapsible).toHaveFocus();
  },
};

/**
 * Presses `keys` for real and gives, for each key that went down, whether the page had prevented it.
 * The listener is on the window, so it runs after the field's own on the document. It then prevents
 * the key itself, so the browser does not act on one the field left alone (the quick find of Firefox
 * on "/") while the story goes on.
 */
async function preventedWhilePressing(real: RealUserEvent, keys: string): Promise<boolean[]> {
  const seen: boolean[] = [];
  const watch = (event: KeyboardEvent) => {
    seen.push(event.defaultPrevented);
    event.preventDefault();
  };
  window.addEventListener('keydown', watch);
  try {
    await real.keyboard(keys);
  } finally {
    window.removeEventListener('keydown', watch);
  }
  return seen;
}

/**
 * A field the browser does not focus does not take its key. In a panel of Tabs that is not shown
 * (it stays mounted, with `hidden`), "/" goes on to the page, the focus stays where it was and the
 * collapsible field stays shut, so it does not wait open and empty for its tab. Once its panel is
 * shown, the key takes the user to it.
 */
export const HiddenFieldLeavesTheKey: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <Tabs defaultValue="overview" style={{ width: 420 }}>
      <TabsList aria-label="Project">
        <TabsTrigger value="overview">Overview</TabsTrigger>
        <TabsTrigger value="files">Files</TabsTrigger>
      </TabsList>
      <TabsContent value="overview">Nothing to search here.</TabsContent>
      <TabsContent value="files">
        <SearchField {...args} aria-label="Files" collapsible shortcut="/" />
      </TabsContent>
    </Tabs>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const root = canvasElement.querySelector<HTMLElement>('.flg-search-field')!;
    const before = document.activeElement;
    await expect(await preventedWhilePressing(real, '/')).toEqual([false]);
    await expect(document.activeElement).toBe(before);
    await expect(root).not.toHaveAttribute('data-open');

    await real.click(within(canvasElement).getByRole('tab', { name: 'Files' }));
    await expect(await preventedWhilePressing(real, '/')).toEqual([true]);
    await expect(root).toHaveAttribute('data-open');
    await waitFor(() => expect(root.querySelector('input')).toHaveFocus());
  },
};

/**
 * A field in the sidebar of a phone, while its sheet is closed, is out of the page (`display: none`):
 * "/" goes on to the page and the focus stays where it was. With the sheet open the key takes the
 * user to the field.
 */
export const SidebarFieldUnderAClosedSheet: Story = {
  tags: ['no-visual'],
  parameters: { stage: 'page' },
  render: (args) => (
    <>
      <DemoStyles />
      <AppShell brand={<DemoBrand />}>
        <AppShellHeader>
          <End />
        </AppShellHeader>
        <AppShellSidebar>
          <DemoNav />
          <SearchField {...args} aria-label="Pages" shortcut="/" />
        </AppShellSidebar>
        <AppShellMain>
          <DemoContent />
        </AppShellMain>
      </AppShell>
    </>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    await withViewport(async (viewport) => {
      await viewport.set(360, 640);
      const field = within(canvasElement).getByRole('searchbox', { name: 'Pages', hidden: true });
      const before = document.activeElement;
      await expect(await preventedWhilePressing(real, '/')).toEqual([false]);
      await expect(document.activeElement).toBe(before);

      await real.click(within(canvasElement).getByRole('button', { name: 'Open navigation' }));
      await waitFor(() => expect(field).toBeVisible());
      // The sheet puts the focus on its first element, which takes no text (the field is last).
      await expect(field).not.toHaveFocus();
      await expect(await preventedWhilePressing(real, '/')).toEqual([true]);
      await expect(field).toHaveFocus();
    });
  },
};

/**
 * Under a modal the page is out of reach and the browser focuses nothing in it, whoever opened the
 * modal: a Dialog of the library, or a `<dialog>` that the app opens itself with `showModal()`. The
 * field under it leaves "/" to the page, the focus stays in the modal, and the collapsible field stays
 * shut behind it. Once the modal is closed the key is the field's again.
 */
export const FieldUnderAModalLeavesTheKey: Story = {
  tags: ['no-visual'],
  render: (args) => (
    <div style={{ display: 'grid', gap: 16, justifyItems: 'start', width: 360 }}>
      <SearchField {...args} aria-label="Docs" collapsible shortcut="/" />
      <Dialog>
        <DialogTrigger variant="secondary">Settings</DialogTrigger>
        <DialogContent>
          <DialogTitle>Settings</DialogTitle>
          <DialogClose variant="secondary">Done</DialogClose>
        </DialogContent>
      </Dialog>
      <dialog aria-label="The app's own dialog">
        <form method="dialog">
          <button type="submit">Close</button>
        </form>
      </dialog>
    </div>
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    const canvas = within(canvasElement);
    const root = canvasElement.querySelector<HTMLElement>('.flg-search-field')!;
    const underTheModal = async (modal: HTMLDialogElement) => {
      await waitFor(() => expect(modal.contains(document.activeElement)).toBe(true));
      const before = document.activeElement;
      await expect(await preventedWhilePressing(real, '/')).toEqual([false]);
      await expect(document.activeElement).toBe(before);
      await expect(root).not.toHaveAttribute('data-open');
    };

    await real.click(canvas.getByRole('button', { name: 'Settings' }));
    await underTheModal(canvasElement.querySelector<HTMLDialogElement>('dialog.flg-dialog')!);
    await real.keyboard('{Escape}');
    await waitFor(() => expect(canvas.getByRole('button', { name: 'Settings' })).toHaveFocus());

    const own = canvasElement.querySelector<HTMLDialogElement>('dialog:not(.flg-dialog)')!;
    own.showModal();
    try {
      await underTheModal(own);
    } finally {
      own.close();
    }

    // Closed, the key opens the field.
    await expect(await preventedWhilePressing(real, '/')).toEqual([true]);
    await expect(root).toHaveAttribute('data-open');
    await waitFor(() => expect(root.querySelector('input')).toHaveFocus());
  },
};

const rect = (el: Element) => el.getBoundingClientRect();
const header = (root: ParentNode) => root.querySelector<HTMLElement>('.flg-app-shell-header')!;
const shown = (el: Element) => getComputedStyle(el).display !== 'none';
const hidden = (el: Element) => getComputedStyle(el).visibility === 'hidden';

/**
 * In the header of a real AppShell, at the width of a phone and wider. H2: wide, 280px, brand with
 * its name, hint of the key; below 768px the field takes what is left, the name of the brand is
 * hidden to its mark and there is no hint. H3: wide, the open field is 300px beside the widgets, 6px
 * off the next one; below 768px it covers the row of the header, the rest of it is out of sight, out of
 * the Tab order, and the button ← closes it and keeps the text; the page never scrolls sideways.
 */
export const InTheHeader: Story = {
  tags: ['no-visual'],
  parameters: { stage: 'page' },
  render: (args) => (
    <App
      layout="header"
      header={
        <>
          <SearchField {...args} aria-label="Docs" shortcut="/" />
          <End>
            <SearchField {...args} aria-label="Quick" collapsible shortcut="mod+k" />
          </End>
        </>
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    await withViewport(async (viewport) => {
      const bar = () => header(canvasElement);
      // Found by their attributes, not by role and name: what is out of sight (`display: none`,
      // `visibility: hidden`) has no name in the accessibility tree, and the story is about it.
      const button = (name: string) =>
        bar().querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
      const field = (name: string) =>
        canvasElement.querySelector<HTMLInputElement>(`input[aria-label="${name}"]`)!;
      const docs = () => field('Docs');
      const quick = () => field('Quick');
      const docsKbd = () =>
        docs().closest('.flg-search-field')!.querySelector('.flg-search-field-kbd')!;
      const brandName = () => bar().querySelector<HTMLElement>('.flg-app-shell-brand-name')!;
      const noSideScroll = () =>
        expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
          document.documentElement.clientWidth,
        );

      // Wide: H2 is 280px, the brand is written out, the hint of the key shows.
      await viewport.set(1280, 720);
      const root = docs().closest<HTMLElement>('.flg-search-field')!;
      await expect(rect(root).width).toBeCloseTo(280, 0);
      await expect(rect(brandName()).width).toBeGreaterThan(20);
      await expect(shown(docsKbd().parentElement!)).toBe(true);
      await noSideScroll();
      // H3 opens beside the widgets, 300px wide, 6px and the gap off the next one, and the button ←
      // is not drawn.
      await real.click(button('Search'));
      const quickRoot = quick().closest<HTMLElement>('.flg-search-field')!;
      await expect(quick()).toHaveFocus();
      await expect(rect(quickRoot).width).toBeCloseTo(300, 0);
      await expect(getComputedStyle(quickRoot).position).not.toBe('absolute');
      await expect(shown(button('Close search'))).toBe(false);
      await expect(hidden(button('Theme'))).toBe(false);
      await expect(rect(button('Notifications')).left - rect(quickRoot).right).toBeCloseTo(10, 0);
      quick().blur();
      await waitFor(() => expect(quick()).not.toBeVisible());

      // Narrow: H2 fills the row, the name of the brand is only its mark, no hint of the key.
      await viewport.set(360, 640);
      await expect(rect(brandName()).width).toBeLessThanOrEqual(1);
      // It takes the room that is left: 4px of its margin and the gap of the header off the widgets.
      const end = bar().lastElementChild!;
      await expect(rect(end).left - rect(root).right).toBeCloseTo(8, 0);
      await expect(rect(root).width).toBeGreaterThan(100);
      await expect(shown(docsKbd().parentElement!)).toBe(false);
      await noSideScroll();

      // Narrow, H3 open: it covers the header.
      await real.click(button('Search'));
      await expect(quick()).toHaveFocus();
      const cover = quick().closest<HTMLElement>('.flg-search-field')!;
      await expect(getComputedStyle(cover).position).toBe('absolute');
      // It covers what the header has inside its border: the padding box, which is where an element
      // placed with `inset: 0` is.
      const barBox = rect(bar());
      const inside = [
        barBox.left + bar().clientLeft,
        barBox.top + bar().clientTop,
        barBox.left + bar().clientLeft + bar().clientWidth,
        barBox.top + bar().clientTop + bar().clientHeight,
      ];
      const coverBox = rect(cover);
      await expect(
        [coverBox.left, coverBox.top, coverBox.right, coverBox.bottom].map(Math.round),
      ).toEqual(inside.map(Math.round));
      const back = button('Close search');
      await expect(shown(back)).toBe(true);
      await expect(rect(back).left - barBox.left).toBeCloseTo(10, 0);
      for (const name of ['Notifications', 'Theme', 'Account', 'Open navigation']) {
        await expect(hidden(button(name)), name).toBe(true);
      }
      await expect(hidden(brandName())).toBe(true);
      await expect(hidden(docs())).toBe(true);
      await noSideScroll();

      // The Tab order has the field and its buttons, and nothing of the rest of the header.
      await real.keyboard('x');
      await real.keyboard('{Tab}');
      await expect(button('Clear search')).toHaveFocus();
      await real.keyboard('{Tab}');
      await expect(bar().contains(document.activeElement)).toBe(false);
      await expect(quick()).toHaveValue('x');
      quick().focus();
      await real.keyboard('{Shift>}{Tab}{/Shift}');
      await expect(back).toHaveFocus();

      // ← closes it with the text kept, and the header is back.
      await real.click(back);
      await expect(button('Search')).toHaveFocus();
      await expect(quick()).not.toBeVisible();
      for (const name of ['Notifications', 'Theme', 'Account']) {
        await expect(hidden(button(name)), name).toBe(false);
      }
      await expect(hidden(docs())).toBe(false);
      await real.click(button('Search'));
      await expect(quick()).toHaveValue('x');

      // The width of the window decides, not the state: opened on a phone, it is a field of 300px again.
      await viewport.set(1280, 720);
      await expect(getComputedStyle(cover).position).not.toBe('absolute');
      await expect(rect(cover).width).toBeCloseTo(300, 0);
      await expect(hidden(button('Theme'))).toBe(false);
      await expect(shown(button('Close search'))).toBe(false);
    });
  },
};

/** The box of `el` inside its border, where an element placed with `inset: 0` is, rounded. */
const paddingBox = (el: HTMLElement) => {
  const box = rect(el);
  const left = box.left + el.clientLeft;
  const top = box.top + el.clientTop;
  return [left, top, left + el.clientWidth, top + el.clientHeight].map(Math.round);
};

/**
 * The recipe of the docs on a phone: H2 inside `<form role="search">`, which is then the child of the
 * header. The form takes what is left of the row and the field fills it, so the field stands where a
 * bare field does (`InTheHeader`): 2px of its margin and the gap of the header off the brand, 4px and
 * the gap off the widgets, in the middle of the row. The name of the brand is hidden to its mark. At
 * 360px the natural width of the field is more than the room, so a form sized by its content fills
 * the row too; at 700px, still below 768px, it would not.
 */
export const InAFormOnAPhone: Story = {
  tags: ['no-visual'],
  parameters: { stage: 'page' },
  render: (args) => (
    <App
      header={
        <>
          <form role="search">
            <SearchField {...args} shortcut="mod+k" />
          </form>
          <End />
        </>
      }
    />
  ),
  play: async ({ canvasElement }) => {
    await withViewport(async (viewport) => {
      const bar = header(canvasElement);
      const root = canvasElement.querySelector<HTMLElement>('.flg-search-field')!;
      const brand = bar.querySelector<HTMLElement>('.flg-app-shell-header-brand')!;
      const trigger = bar.querySelector<HTMLElement>('.flg-app-shell-trigger')!;
      const end = bar.lastElementChild!;
      for (const width of [360, 700]) {
        await viewport.set(width, 640);
        await expect(rect(root).left - rect(brand).right, `${width}px`).toBeCloseTo(6, 0);
        await expect(rect(end).left - rect(root).right, `${width}px`).toBeCloseTo(8, 0);
        await expect(rect(root).top).toBeCloseTo(rect(trigger).top, 0);
        await expect(rect(root).height).toBeCloseTo(rect(trigger).height, 0);
        await expect(
          rect(bar.querySelector('.flg-app-shell-brand-name')!).width,
        ).toBeLessThanOrEqual(1);
        await expect(document.documentElement.scrollWidth).toBeLessThanOrEqual(
          document.documentElement.clientWidth,
        );
      }
    });
  },
};

/**
 * H3 inside `<form role="search">` among the widgets, on a phone. Open, it covers the row of the
 * header from the button ← to the edge, as a bare field does. The form that holds it stays in sight,
 * so the search landmark stays in the accessibility tree while the user searches; the rest of the
 * header goes, the widgets beside the form too, out of sight and out of the Tab order.
 */
export const CollapsibleInAFormOnAPhone: Story = {
  tags: ['no-visual'],
  parameters: { stage: 'page' },
  render: (args) => (
    <App
      header={
        <End>
          <form role="search">
            <SearchField {...args} collapsible shortcut="mod+k" />
          </form>
        </End>
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    await withViewport(async (viewport) => {
      await viewport.set(360, 640);
      const bar = header(canvasElement);
      const button = (name: string) =>
        bar.querySelector<HTMLButtonElement>(`button[aria-label="${name}"]`)!;
      const form = canvasElement.querySelector<HTMLFormElement>('form')!;

      await real.click(button('Search'));
      const input = within(canvasElement).getByRole('searchbox');
      await expect(input).toHaveFocus();
      const cover = input.closest<HTMLElement>('.flg-search-field')!;
      await expect(paddingBox(cover)).toEqual(paddingBox(bar));
      await expect(rect(button('Close search')).left - rect(bar).left).toBeCloseTo(10, 0);
      await expect(hidden(form)).toBe(false);
      await expect(within(canvasElement).getByRole('search')).toBe(form);
      for (const name of ['Notifications', 'Theme', 'Account', 'Open navigation']) {
        await expect(hidden(button(name)), name).toBe(true);
      }
      await expect(hidden(bar.querySelector('.flg-app-shell-brand-name')!)).toBe(true);

      // The Tab order has the field and its buttons, and nothing of the rest of the header.
      await real.keyboard('x');
      await real.keyboard('{Tab}');
      await expect(button('Clear search')).toHaveFocus();
      await real.keyboard('{Tab}');
      await expect(bar.contains(document.activeElement)).toBe(false);
    });
  },
};

/**
 * A field in a popover opened from the header is not a field of the header: the popover renders in
 * the DOM of the header, and the rules of the header leave it alone. It fills the popover, as a field
 * does outside a header; on a phone the brand keeps its name, and a collapsible one opens in its place
 * without covering the header.
 */
export const InAPopoverOfTheHeader: Story = {
  tags: ['no-visual'],
  parameters: { stage: 'page' },
  render: (args) => (
    <App
      header={
        <End
          bell={
            <Popover defaultOpen>
              <PopoverTrigger variant="ghost">Project</PopoverTrigger>
              <PopoverContent aria-label="Switch project" style={{ width: 240 }}>
                <SearchField {...args} aria-label="Projects" />
                <SearchField {...args} aria-label="Filter" collapsible />
              </PopoverContent>
            </Popover>
          }
        />
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    await withViewport(async (viewport) => {
      const bar = header(canvasElement);
      const panel = bar.querySelector<HTMLElement>('.flg-popover')!;
      await waitFor(() => expect(panel.matches(':popover-open')).toBe(true));
      // The popover grows as it opens: its field is measured once it is at rest.
      await settled(panel);
      const projects = within(panel).getByRole('searchbox', { name: 'Projects' });
      const root = projects.closest<HTMLElement>('.flg-search-field')!;
      const fills = async () => {
        const inside =
          rect(panel).left + panel.clientLeft + parseFloat(getComputedStyle(panel).paddingLeft);
        await expect(rect(root).left).toBeCloseTo(inside, 0);
        await expect(rect(root).width).toBeCloseTo(
          panel.clientWidth -
            parseFloat(getComputedStyle(panel).paddingLeft) -
            parseFloat(getComputedStyle(panel).paddingRight),
          0,
        );
      };

      await viewport.set(1280, 720);
      await fills();
      await viewport.set(360, 640);
      await fills();
      await expect(rect(bar.querySelector('.flg-app-shell-brand-name')!).width).toBeGreaterThan(20);

      await real.click(within(panel).getByRole('button', { name: 'Search' }));
      const filter = within(panel).getByRole('searchbox', { name: 'Filter' });
      await expect(filter).toHaveFocus();
      await settled(panel);
      const open = filter.closest<HTMLElement>('.flg-search-field')!;
      await expect(getComputedStyle(open).position).not.toBe('absolute');
      // By its attribute: what is not drawn has no name in the accessibility tree.
      await expect(shown(open.querySelector('button[aria-label="Close search"]')!)).toBe(false);
      await expect(hidden(bar.querySelector('.flg-app-shell-trigger')!)).toBe(false);
      await expect(hidden(bar.querySelector('.flg-app-shell-brand-name')!)).toBe(false);
    });
  },
};

/**
 * Every computed property of `el`, by name: what the cascade gave it, all of it but the
 * `--flg-float-*` variables. A popover sets those on itself to say where it landed, and its fields
 * inherit them: the two popovers of the story land on different sides, and no rule of the header,
 * which is what the story guards, has a part in that.
 */
function computedStyleOf(el: Element): Record<string, string> {
  const style = getComputedStyle(el);
  const all: Record<string, string> = {};
  for (let index = 0; index < style.length; index += 1) {
    const name = style.item(index);
    if (name.startsWith('--flg-float-')) continue;
    all[name] = style.getPropertyValue(name);
  }
  return all;
}

/** The names of the properties whose values differ between two computed styles, with the values. */
function differences(a: Record<string, string>, b: Record<string, string>): string[] {
  const names = new Set([...Object.keys(a), ...Object.keys(b)]);
  return [...names]
    .filter((name) => a[name] !== b[name])
    .map((name) => `${name}: ${a[name]} ≠ ${b[name]}`);
}

/**
 * The fields of `HeaderRulesLeavePopoversAlone`: H2 empty (with the hint) and with text, H3 closed, and
 * H3 opened with text and empty (the play opens those two).
 */
const POPOVER_FIELDS = [
  { name: 'H2 empty', props: { shortcut: 'mod+k' } },
  { name: 'H2 text', props: { defaultValue: 'report' } },
  { name: 'H3 closed', props: { collapsible: true, shortcut: 'mod+k' } },
  { name: 'H3 open text', props: { collapsible: true, defaultValue: 'report' } },
  { name: 'H3 open empty', props: { collapsible: true, shortcut: 'mod+k' } },
] as const satisfies ReadonlyArray<{ name: string; props: SearchFieldProps }>;

/**
 * The guard of the rules of the header, one test for all of them. The header's rules are written for
 * its own field, and each one leaves out a field in a popover or a dialog opened from the header,
 * which is in the header's DOM (`:not(:is([popover], dialog) *)`, thirteen times in
 * search-field.css). A new rule that forgets it would style such a field. So the same fields, every
 * state of H2 and H3, are put in a popover of a real `AppShellHeader` and then in a popover outside
 * any header, at the width of a phone and wider, and every computed property of each element of each
 * field, and of the name of the brand, must be the same in both places. A difference fails with the
 * name of the property.
 */
export const HeaderRulesLeavePopoversAlone: Story = {
  tags: ['no-visual'],
  parameters: { stage: 'page' },
  render: (args) => {
    function Page() {
      const [inHeader, setInHeader] = useState(true);
      const popover = (
        <Popover defaultOpen>
          <PopoverTrigger variant="ghost">Project</PopoverTrigger>
          <PopoverContent aria-label="Switch project" style={{ width: 260 }}>
            {POPOVER_FIELDS.map(({ name, props }) => (
              <SearchField key={name} {...args} {...props} aria-label={name} />
            ))}
          </PopoverContent>
        </Popover>
      );
      return (
        <>
          <DemoStyles />
          <AppShell brand={<DemoBrand />} layout="header">
            <AppShellHeader>
              <End bell={inHeader ? popover : undefined} />
            </AppShellHeader>
            <AppShellSidebar>
              <DemoNav />
            </AppShellSidebar>
            <AppShellMain>
              <button type="button" data-move="" onClick={() => setInHeader((value) => !value)}>
                Move the popover
              </button>
              {inHeader ? null : popover}
            </AppShellMain>
          </AppShell>
        </>
      );
    }
    return <Page />;
  },
  play: async ({ canvasElement }) => {
    await withViewport(async (viewport) => {
      const move = canvasElement.querySelector<HTMLButtonElement>('button[data-move]')!;
      /** The computed styles of the fields and of the brand's name, by element. */
      const snapshot = async (where: string) => {
        // The popover of this place, once React has moved it: until then the one of the other place
        // is still open.
        const panel = await waitFor(() => {
          const open = canvasElement.querySelector<HTMLElement>(
            '.flg-popover:popover-open:not([data-flg-leaving])',
          );
          expect(open, where).not.toBeNull();
          expect(header(canvasElement).contains(open), where).toBe(where === 'header');
          return open!;
        });
        // Opened by script, as a click would: the one with text first, since an empty one closes
        // when the focus leaves it, and the focus ends in the empty one.
        for (const name of ['H3 open text', 'H3 open empty']) {
          const root = within(panel)
            .getByRole('searchbox', { name, hidden: true })
            .closest<HTMLElement>('.flg-search-field')!;
          root.querySelector<HTMLButtonElement>('button[aria-label="Search"]')!.click();
          await waitFor(() => expect(root, `${where}: ${name}`).toHaveAttribute('data-open'));
        }
        await settled(panel);
        const styles = new Map<string, Record<string, string>>();
        for (const { name } of POPOVER_FIELDS) {
          const root = within(panel)
            .getByRole('searchbox', { name, hidden: true })
            .closest<HTMLElement>('.flg-search-field')!;
          const elements = [root, ...root.querySelectorAll('*')];
          elements.forEach((el, index) => {
            const label = el.getAttribute('aria-label') ?? el.getAttribute('class') ?? '';
            styles.set(
              `${name} › ${index} ${el.tagName.toLowerCase()} ${label}`,
              computedStyleOf(el),
            );
          });
        }
        const brand = header(canvasElement).querySelector('.flg-app-shell-brand-name')!;
        styles.set('brand name', computedStyleOf(brand));
        return styles;
      };

      for (const [width, height] of [
        [1280, 720],
        [360, 640],
      ] as const) {
        await viewport.set(width, height);
        const inHeader = await snapshot('header');
        move.click();
        const outside = await snapshot('outside');
        move.click();
        await expect([...outside.keys()], `${width}px`).toEqual([...inHeader.keys()]);
        for (const [element, style] of inHeader) {
          await expect(differences(style, outside.get(element)!), `${width}px, ${element}`).toEqual(
            [],
          );
        }
      }
    });
  },
};

/**
 * The ring of the focus, read from the pixels: the frame of the field, the button that clears it and
 * the button ← at the left edge of the header of a phone. Each is drawn, and nothing clips it. The
 * header is photographed before and after the focus, and the pixels where the ring is must differ.
 */
export const FocusRings: Story = {
  tags: ['no-visual'],
  parameters: { stage: 'page' },
  render: (args) => (
    <App
      header={
        <>
          <SearchField {...args} aria-label="Docs" defaultValue="abc" />
          <End>
            <SearchField {...args} aria-label="Quick" collapsible defaultValue="abc" />
          </End>
        </>
      }
    />
  ),
  play: async ({ canvasElement }) => {
    const real = await realUserEvent();
    if (!real) return;
    await withViewport(async (viewport) => {
      const canvas = within(canvasElement);
      const bar = () => header(canvasElement);
      type Side = 'left' | 'top' | 'bottom';
      /** Whether focusing `control` paints something 2.5 to 3.5px outside the edges of `box`, where its 2px outline, offset by 2px, is. */
      const drawsRing = async (control: HTMLElement, box: HTMLElement, sides: Side[]) => {
        const outer = rect(bar());
        const at = () => {
          const edge = rect(box);
          return sides.flatMap((side) =>
            [2.5, 3, 3.5].map((depth): [number, number] => {
              const x = side === 'left' ? edge.left - depth : edge.left + edge.width / 2;
              const y =
                side === 'top'
                  ? edge.top - depth
                  : side === 'bottom'
                    ? edge.bottom + depth
                    : edge.top + edge.height / 2;
              return [x - outer.x, y - outer.y];
            }),
          );
        };
        (document.activeElement as HTMLElement | null)?.blur();
        // The ring fades in and out: the screenshots are taken once it has.
        await settled(bar());
        const before = (await paintedPixels(bar(), at()))!;
        control.focus({ focusVisible: true });
        await expect(control).toHaveFocus();
        await settled(bar());
        const after = (await paintedPixels(bar(), at()))!;
        control.blur();
        return after.some((pixel, point) =>
          pixel.some((channel, index) => Math.abs(channel - before[point]![index]!) > 4),
        );
      };

      await viewport.set(1280, 720);
      const docs = canvas.getByRole('searchbox', { name: 'Docs' });
      await expect(
        await drawsRing(docs, docs.parentElement!, ['left', 'top', 'bottom']),
        'frame',
      ).toBe(true);
      const clear = canvas.getByRole('button', { name: 'Clear search' });
      await expect(await drawsRing(clear, clear, ['left', 'top', 'bottom']), 'clear button').toBe(
        true,
      );

      await viewport.set(360, 640);
      await real.click(canvas.getByRole('button', { name: 'Search' }));
      const back = canvas.getByRole('button', { name: 'Close search' });
      await expect(await drawsRing(back, back, ['left', 'top', 'bottom']), '← button').toBe(true);
    });
  },
};

/**
 * Forced colours (emulated through the protocol, which only Chromium has): the key hint has the border
 * and the text of the system, and the clear button the colour of a button.
 */
export const ForcedColors: Story = {
  tags: ['no-visual'],
  render: (args) => <SearchField {...args} shortcut="/" style={{ width: 300 }} />,
  play: async ({ canvasElement }) => {
    const { cdp, server } = await import('vitest/browser');
    if (server.browser !== 'chromium') return;
    const session = cdp();
    const colorOf = (name: string) => {
      const probe = document.createElement('div');
      probe.style.color = name;
      canvasElement.append(probe);
      const color = getComputedStyle(probe).color;
      probe.remove();
      return color;
    };
    const canvas = within(canvasElement);
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'forced-colors', value: 'active' }],
    });
    try {
      await waitFor(() => expect(matchMedia('(forced-colors: active)').matches).toBe(true));
      const kbd = canvasElement.querySelector<HTMLElement>('.flg-search-field-kbd')!;
      await expect(getComputedStyle(kbd).color).toBe(colorOf('CanvasText'));
      await expect(getComputedStyle(kbd).borderTopColor).toBe(colorOf('CanvasText'));
      await userEvent.type(canvas.getByRole('searchbox'), 'a');
      const clear = await canvas.findByRole('button', { name: 'Clear search' });
      await expect(getComputedStyle(clear).color).toBe(colorOf('ButtonText'));
    } finally {
      await restoreEmulatedMedia(session);
    }
  },
};
