// Installs the packed library into each fixture app, builds the app, then loads it in Chromium in
// production and in development mode. Fails on any console error or warning, any library warning
// in the server output, a missing component, or a broken interaction (spec §7, "Fixtures").
// Run `pnpm build` first. Usage: node scripts/test-fixtures.mjs [vite] [next]
import { spawn, spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, renameSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { chromium } from 'playwright';

const ROOT = resolve(import.meta.dirname, '..');
const FIXTURES = join(ROOT, 'fixtures');
// The package name, from package.json: the tarball, its install path and the warning prefix follow it.
const NAME = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8')).name;
const IS_WINDOWS = process.platform === 'win32';

const APPS = {
  vite: {
    dir: 'vite-app',
    steps: [['typecheck'], ['build']],
    // The frame of an application is a second entry. Its links are hashes, so the hash chooses
    // the active item.
    shellPath: '/shell.html#/projects/mobile',
    // The data grid alone, as a third entry.
    gridPath: '/grid.html',
    // The date and time pickers in a form, as a fourth entry.
    datesPath: '/dates.html',
    // The page of a record, as a fifth entry.
    recordPath: '/record.html',
    // The pipeline, a board that moves cards, as a sixth entry.
    pipelinePath: '/pipeline.html',
    // Vite listens on one address of the host it is given. Inside the Playwright container CI uses,
    // `localhost` also names ::1, and Vite listened there while the check below never reached it,
    // so the host is an address. Next.js listens on every interface, so `localhost` is fine there.
    servers: [
      {
        mode: 'production',
        bin: 'node_modules/vite/bin/vite.js',
        args: ['preview', '--host', '127.0.0.1', '--port', '4173', '--strictPort'],
        url: 'http://127.0.0.1:4173/',
      },
      {
        mode: 'development',
        bin: 'node_modules/vite/bin/vite.js',
        args: ['--host', '127.0.0.1', '--port', '5173', '--strictPort'],
        url: 'http://127.0.0.1:5173/',
      },
    ],
  },
  next: {
    dir: 'next-app',
    steps: [['build']],
    // The page is a Server Component: its HTML must already name the RadioGroup with a span label.
    serverRendered: true,
    // The route of the frame; it reads the active item from the path.
    shellPath: '/shell/projects/mobile',
    // The route of the data grid: a Server Component that hands plain data to a Client Component.
    gridPath: '/grid',
    // The route of the date and time pickers: a Server Component with a Client Component form.
    datesPath: '/dates',
    // The route of the record page: a Server Component with a Client Component half.
    recordPath: '/record',
    // The route of the pipeline: a read-only board in a Server Component, one that moves cards in a
    // Client Component.
    pipelinePath: '/pipeline',
    // The route of the list that slides: a Server Component whose data Server Actions change.
    motionPath: '/motion',
    servers: [
      {
        mode: 'production',
        bin: 'node_modules/next/dist/bin/next',
        args: ['start', '-p', '3100'],
        url: 'http://localhost:3100/',
      },
      {
        mode: 'development',
        bin: 'node_modules/next/dist/bin/next',
        args: ['dev', '-p', '3101'],
        url: 'http://localhost:3101/',
      },
    ],
  },
};

/** One element per component, as the page renders it (closed overlays are in the DOM too). */
const COMPONENTS = [
  '.flg-surface',
  '.flg-card',
  '.flg-button:not([data-icon-only])',
  '.flg-button[data-icon-only]',
  '.flg-badge',
  '.flg-avatar',
  '.flg-divider',
  '.flg-spinner',
  '.flg-field',
  '.flg-input',
  '.flg-textarea',
  '.flg-checkbox',
  '.flg-radio-group',
  '.flg-switch',
  'dialog.flg-dialog',
  '.flg-popover',
  '.flg-tooltip',
  '.flg-menu',
  '.flg-context-menu-trigger',
  '.flg-select',
  '.flg-tabs',
  '.flg-accordion',
  '.flg-breadcrumb',
  '.flg-pagination',
  '.flg-toaster',
  '.flg-slider',
  '.flg-number-input',
  '.flg-segmented',
  '.flg-combobox',
  '.flg-tag-input',
  '.flg-file-upload',
  '.flg-calendar',
  '.flg-date-picker',
  '.flg-alert',
  '.flg-progress',
  '.flg-skeleton',
  '.flg-stepper',
  '.flg-list',
  '.flg-table-frame',
];

function run(command, args, cwd) {
  console.log(`$ ${command} ${args.join(' ')}   (${cwd})`);
  const result = spawnSync(command, args, { cwd, stdio: 'inherit', shell: IS_WINDOWS });
  if (result.status !== 0) {
    throw new Error(`${command} ${args.join(' ')} exited with ${result.status}`);
  }
}

function packLibrary() {
  if (!existsSync(join(ROOT, 'dist', 'index.js'))) {
    throw new Error('dist/ is missing: run `pnpm build` first.');
  }
  const isTarball = (file) => file.startsWith(`${NAME}-`) && file.endsWith('.tgz');
  for (const name of readdirSync(FIXTURES).filter(isTarball)) rmSync(join(FIXTURES, name));
  run('pnpm', ['pack', '--pack-destination', 'fixtures'], ROOT);
  const tarball = readdirSync(FIXTURES).find(isTarball);
  if (!tarball) throw new Error('pnpm pack wrote no tarball.');
  renameSync(join(FIXTURES, tarball), join(FIXTURES, `${NAME}.tgz`));
}

function startServer(cwd, server) {
  const child = spawn(process.execPath, [server.bin, ...server.args], {
    cwd,
    detached: !IS_WINDOWS,
    env: { ...process.env, NODE_ENV: undefined, BROWSER: 'none', NEXT_TELEMETRY_DISABLED: '1' },
  });
  let output = '';
  child.stdout.on('data', (chunk) => (output += chunk));
  child.stderr.on('data', (chunk) => (output += chunk));
  return {
    output: () => output,
    stop() {
      try {
        if (IS_WINDOWS) spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F']);
        else process.kill(-child.pid, 'SIGTERM');
      } catch {
        // The server already exited.
      }
    },
  };
}

async function isAnswering(url) {
  try {
    await fetch(url, { signal: AbortSignal.timeout(2000) });
    return true;
  } catch {
    return false;
  }
}

async function fetchWhenReady(url, timeoutMs = 120_000) {
  const deadline = Date.now() + timeoutMs;
  while (Date.now() < deadline) {
    try {
      const response = await fetch(url);
      if (response.ok) return await response.text();
    } catch {
      // Not listening yet.
    }
    await new Promise((resolveWait) => setTimeout(resolveWait, 500));
  }
  throw new Error(`${url} did not answer within ${timeoutMs / 1000}s.`);
}

/** Records what the console and the page say that a clean page would not. */
function listenForProblems(page, problems) {
  page.on('console', (message) => {
    if (message.type() !== 'error' && message.type() !== 'warning') return;
    // The broken-avatar case requests a file that does not exist on purpose.
    if (message.location().url.endsWith('/missing.png')) return;
    // Chromium's GPU driver notes about rendering the glass, not the page's own output.
    if (message.text().includes('GL Driver Message')) return;
    problems.push(`console.${message.type()}: ${message.text()}`);
  });
  page.on('pageerror', (error) => problems.push(`page error: ${error.message}`));
}

async function checkPage(browser, url) {
  const problems = [];
  const page = await browser.newPage();
  listenForProblems(page, problems);
  try {
    await inspect(page, url, problems);
  } catch (error) {
    // Keep what the console said: it usually explains why the page never got ready.
    problems.push(error instanceof Error ? error.message.split('\n')[0] : String(error));
  }
  await page.close();
  return problems;
}

async function inspect(page, url, problems) {
  await page.goto(url);
  await page.locator('[data-hydrated]').waitFor({ timeout: 60_000 });
  await page.waitForLoadState('networkidle');

  for (const selector of COMPONENTS) {
    if ((await page.locator(selector).count()) === 0) problems.push(`missing ${selector}`);
  }
  for (const name of ['Plan', 'Billing period']) {
    if ((await page.getByRole('radiogroup', { name }).count()) !== 1) {
      problems.push(`the "${name}" RadioGroup did not get its name from the Field`);
    }
  }
  const statuses = await page
    .locator('.flg-avatar')
    .evaluateAll((avatars) => avatars.map((avatar) => avatar.getAttribute('data-status')));
  if (statuses.join() !== 'loaded,error,loaded') {
    problems.push(`avatar states are ${statuses.join()}, expected loaded,error,loaded`);
  }

  const all = page.getByRole('checkbox', { name: 'All channels' });
  if (!(await all.evaluate((input) => input.indeterminate))) {
    problems.push('"All channels" is not indeterminate');
  }
  await all.click();
  if (!(await all.isChecked())) problems.push('"All channels" did not check');
  const yearly = page.getByRole('radio', { name: 'Yearly' });
  await yearly.click();
  if (!(await yearly.isChecked())) problems.push('"Yearly" did not get selected');

  // The page of the components has no AppShell, so the library leaves the document as the browser
  // makes it: the 8px margin of the body, and no room kept for a header.
  const document_ = await page.evaluate(() => ({
    margin: getComputedStyle(document.body).marginTop,
    scrollPadding: getComputedStyle(document.documentElement).scrollPaddingTop,
  }));
  if (document_.margin !== '8px') {
    problems.push(`the body of a page without an AppShell has a margin of ${document_.margin}`);
  }
  if (document_.scrollPadding !== 'auto') {
    problems.push(`a page without an AppShell has scroll-padding-top ${document_.scrollPadding}`);
  }

  await checkOverlays(page, problems);
  await checkMenus(page, problems);
  await checkSelects(page, problems);
  await checkNavigation(page, problems);
  await checkInputs(page, problems);
  await checkDataDisplay(page, problems);
}

const hasFocus = (locator) => locator.evaluate((el) => el === document.activeElement);

/** Phase 2: a native modal Dialog, a Drawer, a Popover and a Tooltip open, close and move focus. */
async function checkOverlays(page, problems) {
  const editProfile = page.getByRole('button', { name: 'Edit profile' });
  await editProfile.click();
  const dialog = page.getByRole('dialog', { name: 'Edit profile' });
  await dialog.waitFor();
  if (!(await dialog.evaluate((el) => el.matches(':modal')))) {
    problems.push('the Dialog did not open as a modal');
  }
  if (!(await hasFocus(page.getByRole('textbox', { name: 'Name' })))) {
    problems.push('focus did not move into the Dialog');
  }
  // Plan E1: a toast shown while the Dialog is open moves into it, can be clicked, and leaves the
  // Dialog and what was typed in it as they were.
  const name = dialog.getByRole('textbox', { name: 'Name' });
  await name.fill('Minh Anh');
  await dialog.getByRole('button', { name: 'Notify' }).click();
  const toasts = dialog.getByRole('region', { name: 'Notifications (F8)' });
  await toasts.getByText('Profile saved').waitFor({ timeout: 60_000 });
  await toasts.getByRole('button', { name: 'Dismiss notification' }).click();
  await toasts.getByText('Profile saved').waitFor({ state: 'detached', timeout: 60_000 });
  if (!(await dialog.evaluate((el) => el.open))) problems.push('closing a toast closed the Dialog');
  if ((await name.inputValue()) !== 'Minh Anh') problems.push('the Dialog lost what was typed');
  await page.keyboard.press('Escape');
  await dialog.waitFor({ state: 'hidden' });
  if (!(await hasFocus(editProfile))) problems.push('focus did not return to the Dialog trigger');

  await page.getByRole('button', { name: 'Invoice' }).click();
  const drawer = page.getByRole('dialog', { name: 'Invoice details' });
  await drawer.waitFor();
  await drawer.getByRole('button', { name: 'Close' }).click();
  await drawer.waitFor({ state: 'hidden' });

  await page.getByRole('button', { name: 'Filters' }).click();
  const filters = page.getByRole('dialog', { name: 'Filters' });
  await filters.waitFor();
  if (!(await hasFocus(page.getByRole('switch', { name: 'Only mine' })))) {
    problems.push('focus did not move into the Popover');
  }
  await page.mouse.click(4, 4);
  await filters.waitFor({ state: 'hidden' });

  await page.getByRole('button', { name: 'Help' }).hover();
  await page.getByRole('tooltip', { name: 'Opens the help center' }).waitFor();
}

/** Phase 2, plan B: a DropdownMenu with a submenu, and a ContextMenu, open and move focus. */
async function checkMenus(page, problems) {
  const actions = page.getByRole('button', { name: 'Actions' });
  await actions.focus();
  await page.keyboard.press('Enter');
  const menu = page.getByRole('menu', { name: 'Actions' });
  await menu.waitFor();
  if (!(await hasFocus(page.getByRole('menuitem', { name: 'Rename F2' })))) {
    problems.push('focus did not move to the first item of the DropdownMenu');
  }
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowRight');
  const sub = page.getByRole('menu', { name: 'Move to' });
  await sub.waitFor();
  if (!(await hasFocus(sub.getByRole('menuitem', { name: 'Design' })))) {
    problems.push('focus did not move into the submenu');
  }
  await page.keyboard.press('Escape');
  await sub.waitFor({ state: 'hidden' });
  await page.keyboard.press('Escape');
  await menu.waitFor({ state: 'hidden' });
  if (!(await hasFocus(actions))) problems.push('focus did not return to the DropdownMenu trigger');

  await page.getByText('Right-click report.pdf').click({ button: 'right' });
  const context = page.getByRole('menu', { name: 'report.pdf' });
  await context.waitFor();
  if (!(await hasFocus(context.getByRole('menuitem', { name: 'Open' })))) {
    problems.push('focus did not move to the first item of the ContextMenu');
  }
  await page.keyboard.press('Escape');
  await context.waitFor({ state: 'hidden' });
}

/** Phase 2, plan C: a Select opens from the keyboard, chooses, and is in the form's FormData. */
async function checkSelects(page, problems) {
  const frequency = page.getByRole('combobox', { name: 'Frequency' });
  if (!(await frequency.textContent())?.includes('Weekly')) {
    problems.push('the Select does not show its default value');
  }
  await frequency.focus();
  await page.keyboard.press('ArrowDown');
  const listbox = page.locator('.flg-select-listbox').first();
  await listbox.waitFor();
  if (!(await hasFocus(frequency))) problems.push('focus left the Select trigger when it opened');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await listbox.waitFor({ state: 'hidden' });
  if (!(await frequency.textContent())?.includes('Monthly')) {
    problems.push('choosing an option did not change the Select');
  }
  const data = await page.getByRole('form', { name: 'Schedule' }).evaluate((form) => {
    const formData = new FormData(form);
    return { frequency: formData.get('frequency'), departments: formData.getAll('departments') };
  });
  if (data.frequency !== 'monthly' || data.departments.join() !== 'design') {
    problems.push(`the form data is wrong: ${JSON.stringify(data)}`);
  }
}

/** Phase 2, plan D: Tabs from the keyboard, a single Accordion, Breadcrumb and Pagination. */
async function checkNavigation(page, problems) {
  const crumbs = page.getByRole('navigation', { name: 'Breadcrumb' });
  if ((await crumbs.locator('[aria-current="page"]').textContent()) !== 'Attachments') {
    problems.push('the Breadcrumb does not mark the current page');
  }

  await page.getByRole('tab', { name: 'Overview' }).focus();
  await page.keyboard.press('ArrowRight');
  const members = page.getByRole('tab', { name: 'Members' });
  if (!(await hasFocus(members)) || (await members.getAttribute('aria-selected')) !== 'true') {
    problems.push('the arrow key did not move to and select the next tab');
  }
  if (!(await page.getByRole('tabpanel', { name: 'Members' }).isVisible())) {
    problems.push('the selected tab did not show its panel');
  }

  // A single Accordion: its items share a name, so the browser closes one as another opens.
  const isOpen = (title) =>
    page.getByText(title).evaluate((summary) => summary.closest('details').open);
  await page.getByText('Can I change plans?').click();
  await page.waitForFunction(
    () => document.querySelectorAll('.flg-accordion details[open]').length === 1,
  );
  if (!(await isOpen('Can I change plans?')) || (await isOpen('Is there a free trial?'))) {
    problems.push('opening an Accordion item did not close the other one');
  }

  // The Next fixture gives Pagination links through next/link (Plan E2): a click moves the page and
  // the address without loading the document again, which a value kept on `window` shows.
  const page6 = page.locator('.flg-pagination [aria-label="Page 6"]');
  const isLink = (await page6.evaluate((el) => el.tagName)) === 'A';
  await page.evaluate(() => (window.keptAcrossPageClick = true));
  await page6.click();
  if ((await page6.getAttribute('aria-current')) !== 'page') {
    problems.push('Pagination did not move to the page clicked');
  }
  if (isLink) {
    await page.waitForURL(/[?&]page=6$/);
    if (!(await page.evaluate(() => window.keptAcrossPageClick))) {
      problems.push('a Pagination link click loaded the document again instead of the router');
    }
  }
}

/** Phase 3: the eight inputs take real input, and the form delivers what was set. */
async function checkInputs(page, problems) {
  const form = page.getByRole('form', { name: 'Booking' });
  // Slider: arrow keys move each thumb of the range from 20 to 25 and from 80 to 75.
  const minimum = form.getByRole('slider', { name: 'Minimum' });
  await minimum.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  const maximum = form.getByRole('slider', { name: 'Maximum' });
  await maximum.focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
  // NumberInput: arrow keys step from 2 to 4.
  await form.getByRole('spinbutton', { name: 'Guests' }).focus();
  await page.keyboard.press('ArrowUp');
  await page.keyboard.press('ArrowUp');
  await form.getByRole('radio', { name: 'List' }).click();
  // Combobox: typing filters the list; typing never highlights, so ArrowDown does, and Enter picks it.
  const city = form.getByRole('combobox', { name: 'City' });
  await city.click();
  await page.keyboard.type('Hu');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  // TagInput: Enter turns the typed text into a tag.
  await form.getByRole('textbox', { name: 'Tags' }).click();
  await page.keyboard.type('alpha');
  await page.keyboard.press('Enter');
  await page.keyboard.type('beta');
  await page.keyboard.press('Enter');
  await form.locator('.flg-file-upload input[type="file"]').setInputFiles([
    { name: 'one.txt', mimeType: 'text/plain', buffer: Buffer.from('one') },
    { name: 'two.txt', mimeType: 'text/plain', buffer: Buffer.from('two') },
  ]);
  // DatePicker: the date is typed in the order of its locale (en-US) and committed with Tab (Enter would also submit the form).
  await form.getByRole('textbox', { name: 'Check-in' }).click();
  await page.keyboard.type('11/14/2026');
  await page.keyboard.press('Tab');
  const output = page.getByTestId('submitted');
  if ((await output.textContent()) !== '') problems.push('the form was submitted too early');

  await form.getByRole('button', { name: 'Book' }).click();
  await page.waitForFunction(
    () => document.querySelector('[data-testid="submitted"]')?.textContent,
    undefined,
    { timeout: 30_000 },
  );
  const received = JSON.parse((await output.textContent()) ?? '{}');
  const expected = {
    budget: ['25', '75'],
    guests: ['4'],
    view: ['list'],
    city: ['hue'],
    tags: ['alpha', 'beta'],
    files: ['one.txt', 'two.txt'],
    checkIn: ['2026-11-14'],
  };
  // The Server Action answers a string for the single values, the browser one array for each.
  for (const [key, value] of Object.entries(expected)) {
    const got = [received[key]].flat();
    if (got.join('|') !== value.join('|')) {
      problems.push(
        `the form delivered ${key} = ${JSON.stringify(received[key])}, expected ${JSON.stringify(value)}`,
      );
    }
  }
}

/** Phase 4: the data display. Its parts take real input, and the Table frame follows the page's width. */
async function checkDataDisplay(page, problems) {
  const section = page.getByRole('region', { name: 'Data display' });
  // Every step of the clickable Stepper is there after hydration.
  const stepper = section.getByRole('list', { name: 'Client progress' });
  if ((await stepper.getByRole('listitem').count()) !== 4) {
    problems.push('the clickable Stepper does not have its four steps after hydration');
  }

  // Pressing a done step makes it the current one.
  const details = stepper.getByRole('button', { name: /Details/ });
  await details.click();
  if ((await details.getAttribute('aria-current')) !== 'step') {
    problems.push('pressing a done step did not make it the current step');
  }

  // Pressing a sort button sorts the column: `aria-sort` appears on it and flips on the next press.
  const total = section.getByRole('columnheader', { name: 'Total' });
  await total.getByRole('button').click();
  if ((await total.getAttribute('aria-sort')) !== 'ascending') {
    problems.push('pressing the sort button did not set aria-sort="ascending"');
  }
  await total.getByRole('button').click();
  if ((await total.getAttribute('aria-sort')) !== 'descending') {
    problems.push('pressing the sort button again did not set aria-sort="descending"');
  }

  // A row of a List with onSelect reports its press.
  await section.getByRole('button', { name: 'Open profile' }).click();
  if ((await page.getByTestId('chosen').textContent()) !== 'profile') {
    problems.push('pressing a List row with onSelect did not call it');
  }

  // The frame of a table is a plain box while the table fits and a named region once it does not,
  // and it is judged again when the page changes width.
  const frames = section.locator('.flg-table-frame');
  const regions = () => section.locator('.flg-table-frame[role="region"]').count();
  const frameCount = await frames.count();
  if ((await regions()) !== 0) problems.push('a table frame is a region while its table fits');
  await page.setViewportSize({ width: 200, height: 800 });
  await section
    .locator('.flg-table-frame[role="region"]')
    .first()
    .waitFor({ timeout: 10_000 })
    .catch(() => undefined);
  if ((await regions()) !== frameCount) {
    problems.push('the table frames did not become regions when the page got narrow');
  }
  await page.setViewportSize({ width: 1280, height: 720 });

  // The close button removes the Alert. It goes last: the Alert is above the rest of the client
  // part, and its removal moves them.
  const alert = section.locator('.flg-alert[data-status="warning"]');
  await alert.getByRole('button', { name: 'Dismiss', exact: true }).click();
  if ((await alert.count()) !== 0) problems.push('the close button did not remove the Alert');
}

/** The start tag of the first element in `html` that matches `pattern` (a test of its tag text). */
const startTag = (html, pattern) =>
  [...html.matchAll(/<[a-z][^>]*>/g)].map((match) => match[0]).find((tag) => pattern.test(tag));

/**
 * Phase 5: what the server sends for the frame of an application, before any script has run. The
 * cookie `flg-sidebar` decides whether the sidebar is a rail, so the page is asked with and without.
 */
async function checkShellHtml(origin, path) {
  const problems = [];
  const get = async (cookie) => {
    const response = await fetch(origin + path, { headers: cookie ? { cookie } : {} });
    return response.text();
  };
  const html = await get();

  const skip = startTag(html, /class="(?:[^"]*\s)?flg-app-shell-skip[\s"]/);
  const target = skip?.match(/href="#([^"]+)"/)?.[1];
  if (!target) problems.push('the server HTML has no skip link');
  else if (!startTag(html, new RegExp(`^<main[^>]*\\sid="${target}"`))) {
    problems.push(`the skip link points at #${target}, and no <main> has that id`);
  }

  // The item of the page is marked, and the group that holds it is open: its list is not hidden.
  const current = [...html.matchAll(/<a[^>]*aria-current="page"[^>]*>[\s\S]*?<\/a>/g)];
  if (current.length !== 1 || !current[0][0].includes('Mobile app')) {
    problems.push('the server HTML does not mark "Mobile app", and only it, as the current page');
  }
  // The button of the group is the one of the Nav that controls a panel; the panel is its list. Its
  // class is found among others, as the skip link's is, so a class added to it does not hide it.
  const group =
    startTag(html, /^<button[^>]*class="(?:[^"]*\s)?flg-nav-item[\s"][^>]*aria-controls=/) ?? '';
  const panelId = group.match(/aria-controls="([^"]+)"/)?.[1];
  const panel = panelId && startTag(html, new RegExp(`^<div[^>]*\\sid="${panelId}"`));
  if (!group.includes('aria-expanded="true"') || !panel || /\shidden/.test(panel)) {
    problems.push('the server HTML does not open the group that holds the current page');
  }

  const root = (page) => startTag(page, /class="(?:[^"]*\s)?flg-app-shell[\s"]/) ?? '';
  if (/data-collapsed/.test(root(html))) problems.push('the sidebar is a rail without a cookie');
  const folded = await get('flg-sidebar=collapsed');
  if (!/data-collapsed/.test(root(folded))) {
    problems.push('the server HTML is not a rail when the cookie says collapsed');
  }
  return problems;
}

/**
 * Phase 6: what the server sends for the data grid, before any script has run: the grid is a
 * treegrid (the page groups its rows), named by the caption, sorted, with the first order of the
 * first group and a group row in it.
 */
async function checkGridHtml(origin, path) {
  const problems = [];
  const html = await (await fetch(origin + path)).text();
  const grid = startTag(html, /\srole="treegrid"/);
  if (!grid) problems.push('the server HTML has no role="treegrid"');
  const labelledBy = grid?.match(/aria-labelledby="([^"]+)"/)?.[1];
  if (!labelledBy) problems.push('the grid has no aria-labelledby');
  else if (!new RegExp(`\\sid="${labelledBy}"[^>]*>Orders<`).test(html)) {
    problems.push('the grid is not named by the caption, "Orders"');
  }
  if (!/\saria-sort="/.test(html)) problems.push('the server HTML has no aria-sort');
  // The rows are looked for in the table's body only: Next.js also writes every order the page
  // hands the grid into the HTML, as its RSC payload. Grouped by status and sorted by id, the
  // first page opens with the Cancelled orders, DH-1005 first; DH-1003 is New, on a later page.
  const body = html.slice(html.indexOf('<tbody'), html.indexOf('</tbody>') + 1);
  if (!body.includes('>DH-1005<')) {
    problems.push('the server HTML has no row of DH-1005, the first order of the first page');
  }
  if (body.includes('>DH-1003<')) {
    problems.push('the server HTML draws DH-1003, which is not on the first page');
  }
  if (!/class="[^"]*flg-data-grid-group-row/.test(html)) {
    problems.push('the server HTML has no group row');
  }
  return problems;
}

/** Waits for `predicate` in the page, and says what it waited for when the time runs out. */
const waitUntil = (page, what, predicate, arg) =>
  page
    .waitForFunction(predicate, arg, { timeout: 15_000 })
    .catch(() => Promise.reject(new Error(`timed out waiting for ${what}`)));

/**
 * Waits until no row or card is on its way: where one is can be read after that. It does not see the
 * slides of a list in a `position: fixed` box in which nothing scrolls, as a Popover is: they mark no
 * element.
 */
const waitUntilAtRest = (page) =>
  waitUntil(
    page,
    'the rows to be at rest',
    () => document.querySelector('[data-flg-leaving], [data-flg-sliding]') === null,
  );

/**
 * Phase 6: the data grid in a real browser. It sorts, filters, groups, edits a row and exports the
 * rows, and the console says nothing from the load to the end (the hydration warnings included).
 */
async function checkGrid(browser, url) {
  const problems = [];
  const page = await browser.newPage();
  listenForProblems(page, problems);
  const note = (error) => problems.push(error instanceof Error ? error.message : String(error));
  try {
    await page.goto(url);
    await page.locator('[data-hydrated]').waitFor({ timeout: 60_000 });
    await page.waitForLoadState('networkidle');
    const grid = page.getByRole('treegrid', { name: 'Orders' });
    await grid.waitFor({ timeout: 15_000 });

    // The page has its CSS, from styles.css (Next) or from core.css and data-grid.css (Vite): the
    // pager is laid out by a rule of the DataGrid, its page buttons by rules of the core (an
    // `inline-flex` button in the flex list of the Pagination computes to `flex`; without the core it
    // would be an `inline-block` button in a block list).
    const shown = await page.evaluate(() =>
      ['.flg-data-grid-pager', '.flg-pagination-page'].map((selector) => {
        const element = document.querySelector(selector);
        return element ? getComputedStyle(element).display : 'missing';
      }),
    );
    for (const [selector, wanted, seen] of [
      ['.flg-data-grid-pager', 'flex', shown[0]],
      ['.flg-pagination-page', 'flex', shown[1]],
    ]) {
      if (seen !== wanted) problems.push(`${selector} is display: ${seen}, not ${wanted}`);
    }

    // A press on a heading sorts the column.
    const date = grid.getByRole('columnheader', { name: /^Order date/ });
    if ((await date.getAttribute('aria-sort')) !== null) problems.push('Order date starts sorted');
    await date.getByText('Order date', { exact: true }).click();
    await waitUntil(page, 'aria-sort on Order date', () =>
      [...document.querySelectorAll('th[aria-sort]')].some(
        (head) => head.textContent === 'Order date',
      ),
    ).catch(note);

    // Typing in the filter cell of Customer narrows the rows: the pager says how many are left.
    const pageInfo = () => page.locator('.flg-data-grid-page-info').textContent();
    const before = await pageInfo();
    const customer = page.getByRole('textbox', { name: 'Filter Customer' });
    await customer.fill('Hoa Mai');
    await waitUntil(
      page,
      'the pager to change after the Customer filter',
      (was) => document.querySelector('.flg-data-grid-page-info')?.textContent !== was,
      before,
    ).catch(note);
    await customer.fill('');
    await waitUntil(
      page,
      'the pager to come back after the Customer filter is cleared',
      (was) => document.querySelector('.flg-data-grid-page-info')?.textContent === was,
      before,
    ).catch(note);

    // The menu of a column groups by it: a chip for it joins the one of Status.
    await grid.getByRole('columnheader', { name: /^Channel/ }).hover();
    await page.getByRole('button', { name: 'Channel column menu' }).click();
    await page.getByRole('menuitem', { name: 'Group by this column' }).click();
    await page
      .getByRole('button', { name: 'Ungroup Channel' })
      .waitFor({ timeout: 15_000 })
      .catch(() => problems.push('"Group by this column" did not add a chip for Channel'));

    // Row mode: Edit, a new customer, ✓, and the row shows it.
    const edit = grid.getByRole('button', { name: /^Edit DH-/ }).first();
    const order = ((await edit.getAttribute('aria-label')) ?? '').slice('Edit '.length);
    await grid.getByRole('row').filter({ hasText: order }).first().hover();
    await edit.click();
    // The field of the cell being edited, by its role and its exact name, inside the edited row: the
    // filter of the same column is named "Filter Customer" and sits outside it.
    await grid
      .locator('tr[data-editing]')
      .getByRole('textbox', { name: 'Customer', exact: true })
      .fill('Khách Mới');
    await page.getByRole('button', { name: `Save ${order}` }).click();
    await waitUntil(
      page,
      'the saved customer to show in its row',
      (id) =>
        [...document.querySelectorAll('tr')].some(
          (row) => row.textContent?.includes(id) && row.textContent.includes('Khách Mới'),
        ),
      order,
    ).catch(note);

    // The export button downloads the shown columns, in the file `csvExport` names.
    const download = page.waitForEvent('download', { timeout: 15_000 });
    await page.getByRole('button', { name: 'Export CSV' }).click();
    const file = await download.catch(() => undefined);
    if (!file) problems.push('the export button gave no download');
    else {
      if (file.suggestedFilename() !== 'orders.csv') {
        problems.push(`the download is named ${file.suggestedFilename()}, expected orders.csv`);
      }
      const chunks = [];
      for await (const chunk of await file.createReadStream()) chunks.push(chunk);
      const text = Buffer.concat(chunks).toString('utf8');
      const heading = '\uFEFFOrder,Customer,Order date,Pickup,Updated,Status,Channel,Qty,Total\r\n';
      if (!text.startsWith(heading)) {
        problems.push(`the CSV starts with ${JSON.stringify(text.slice(0, 80))}`);
      }
      if (!text.includes('Khách Mới')) problems.push('the CSV lacks the customer that was saved');
    }
  } catch (error) {
    note(error instanceof Error ? error.message.split('\n')[0] : error);
  }
  await page.close();
  return problems;
}

/**
 * Phase 7: what the server sends for the date and time pickers, before any script has run. The server is in
 * no time zone the page is for: the pickers that name one (`meeting`, in Ho Chi Minh City) write the local
 * time already, and the one that names none (`local`) is blank until the browser says its zone, while the
 * hidden input of each carries the value it will send.
 */
async function checkDatesHtml(origin, path) {
  const problems = [];
  const html = await (await fetch(origin + path)).text();
  // The text of each visible field, by the start tag of the field: the hidden input of a name holds the
  // value too, and would let a field with no text pass.
  for (const [label, text] of [
    ['Start', '08:30'],
    ['Meeting', '14/11/2026 14:30'],
  ]) {
    const tag = startTag(html, new RegExp(`\\saria-label="${label}"`));
    if (!tag) problems.push(`the server HTML has no field named ${label}`);
    else if (!tag.includes(`value="${text}"`)) {
      problems.push(`the ${label} field does not write ${text} in the server HTML`);
    }
  }
  const local = startTag(html, /\saria-label="Local"/);
  if (!local) problems.push('the server HTML has no field named Local');
  else if (!/\svalue=""/.test(local))
    problems.push('the Local field is not blank in the server HTML');
  const hidden = startTag(html, /\sname="local"/);
  if (!hidden?.includes('value="2026-11-14T07:30:00.000Z"')) {
    problems.push('the hidden input named local lacks 2026-11-14T07:30:00.000Z in the server HTML');
  }
  return problems;
}

/**
 * Phase 7: the date and time pickers in a real browser, in Ho Chi Minh City. The picker with no zone
 * writes the browser's once mounted, a form sends what each picker holds, and the console says nothing
 * from the load to the end (the hydration warnings included).
 */
async function checkDates(browser, url) {
  const problems = [];
  const context = await browser.newContext({ timezoneId: 'Asia/Ho_Chi_Minh' });
  const page = await context.newPage();
  listenForProblems(page, problems);
  try {
    await page.goto(url);
    await page.locator('[data-hydrated]').waitFor({ timeout: 60_000 });
    await page.waitForLoadState('networkidle');
    const local = page.locator('input[aria-label="Local"]');
    await waitUntil(
      page,
      'the Local field to write 14/11/2026 14:30',
      () => document.querySelector('input[aria-label="Local"]')?.value === '14/11/2026 14:30',
    ).catch(async (error) =>
      problems.push(`${error.message}, it has ${JSON.stringify(await local.inputValue())}`),
    );
    await page.getByRole('button', { name: 'Send' }).click();
    const sent = await page.locator('[data-form]').evaluate(async (output) => {
      for (let i = 0; i < 50 && !output.textContent; i += 1) {
        await new Promise((done) => setTimeout(done, 100));
      }
      return output.textContent ?? '';
    });
    const lines = sent.split('\n');
    for (const wanted of [
      'start=08:30',
      'meeting=2026-11-14T07:30:00.000Z',
      'local=2026-11-14T07:30:00.000Z',
      'from=2026-11-01',
      'to=2026-11-14',
      'period=2026-10',
    ]) {
      if (!lines.includes(wanted))
        problems.push('the form sent ' + JSON.stringify(sent) + ', lacking ' + wanted);
    }
  } catch (error) {
    problems.push(error instanceof Error ? error.message.split('\n')[0] : String(error));
  }
  await context.close();
  return problems;
}

/**
 * Phase 8: what the server sends for the record page, before any script has run. The Stat, the
 * DescriptionList, the Rating and both Timelines are written in a Server Component: the Timeline reads
 * the items written there, the one with a `now` says "Hôm nay" already, and the one without says the date.
 * The HTML is read as the DOM it parses to, with scripts off, so a check reads an attribute of the element
 * it names, whatever the order the server wrote them in. Each read counts first, so a page that lacks the
 * element reports the problem at once instead of waiting out the locator's timeout.
 */
async function checkRecordHtml(browser, origin, path) {
  const problems = [];
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(origin + path);
    const body = page.locator('body');
    if ((await page.locator('.flg-stat').count()) === 0)
      problems.push('the server HTML has no Stat');
    const text = (await body.count()) > 0 ? await body.innerText() : '';
    for (const wanted of ['1,28 tỷ ₫', '0,4 điểm']) {
      if (!text.includes(wanted)) problems.push(`the server HTML lacks ${wanted}`);
    }
    if ((await page.locator('a[href="/record/revenue"]').count()) === 0)
      problems.push('the server HTML has no link to /record/revenue');
    if ((await page.locator('dl.flg-description-list').count()) === 0)
      problems.push('the server HTML has no DescriptionList');
    const label = page.locator('dt.flg-description-label', { hasText: 'Email' });
    if ((await label.count()) === 0 || !(await label.first().getAttribute('id')))
      problems.push('the server HTML has no label Email with an id');
    // A list holds no script, and its text is read as written: innerText would apply the
    // stylesheet's text-transform to a group label.
    const textOf = async (name) => {
      const list = page.locator(`ol[aria-label="${name}"]`);
      return (await list.count()) === 0 ? undefined : await list.first().textContent();
    };
    const first = await textOf('Hoạt động');
    const second = await textOf('Nhật ký');
    if (first === undefined || second === undefined)
      problems.push('the server HTML lacks a Timeline');
    else {
      for (const wanted of ['Hôm nay', 'Cuộc gọi với Nguyễn Minh Anh']) {
        if (!first.includes(wanted))
          problems.push(`the Timeline Hoạt động lacks ${wanted} in the server HTML`);
      }
      if (!second.includes('14/11/2026'))
        problems.push('the Timeline Nhật ký lacks 14/11/2026 in the server HTML');
      if (second.includes('Hôm nay'))
        problems.push(
          'the Timeline Nhật ký says Hôm nay in the server HTML, with no clock to say it by',
        );
    }
    // The class and the role are on the one element: an Avatar has role="img" as well.
    if ((await page.locator('.flg-rating[role="img"]').count()) === 0)
      problems.push('the server HTML has no Rating image');
  } finally {
    await context.close();
  }
  return problems;
}

/**
 * Phase 8: the record page in a real browser, in Ho Chi Minh City with the clock fixed: the Timeline with
 * no `now` says "Hôm nay" once mounted, a Rating in a form sends its level and a reset clears it, an
 * InlineEdit saves, and a grid with no match says so in its own words and gives the rows back.
 */
async function checkRecord(browser, url) {
  const problems = [];
  const context = await browser.newContext({ timezoneId: 'Asia/Ho_Chi_Minh' });
  const page = await context.newPage();
  await page.clock.setFixedTime(new Date('2026-11-14T05:00:00Z'));
  listenForProblems(page, problems);
  try {
    await page.goto(url);
    await page.locator('[data-hydrated]').waitFor({ timeout: 60_000 });
    await page.waitForLoadState('networkidle');
    await waitUntil(page, 'the first label of Nhật ký to say Hôm nay', () => {
      const label = document.querySelector('ol[aria-label="Nhật ký"] .flg-timeline-group-label');
      return label?.textContent?.includes('Hôm nay') === true;
    });
    const activity = await page.locator('ol[aria-label="Hoạt động"]').textContent();
    if (!activity?.includes('Hôm nay'))
      problems.push('the Timeline Hoạt động does not say Hôm nay');
    const lines = async () => ((await page.locator('[data-form]').textContent()) ?? '').split('\n');
    await page.getByRole('radio', { name: '4 out of 5 stars' }).click({ force: true });
    await page.getByRole('button', { name: 'Send' }).click();
    await waitUntil(page, 'the form to send score=4', () =>
      (document.querySelector('[data-form]')?.textContent ?? '').split('\n').includes('score=4'),
    ).catch(async (error) =>
      problems.push(`${error.message}, it sent ${JSON.stringify(await lines())}`),
    );
    await page.getByRole('button', { name: 'Reset' }).click();
    await page.getByRole('button', { name: 'Send' }).click();
    await waitUntil(page, 'the form to send no score after a reset', () => {
      const entries = (document.querySelector('[data-form]')?.textContent ?? '').split('\n');
      return !entries.some((line) => line.startsWith('score='));
    }).catch(async (error) =>
      problems.push(`${error.message}, it sent ${JSON.stringify(await lines())}`),
    );
    await page.getByRole('button', { name: 'Sửa Email' }).click();
    const field = page.getByRole('textbox', { name: 'Email' });
    await field.fill('thuha@lumen.vn');
    await field.press('Enter');
    await waitUntil(page, 'the Email to read thuha@lumen.vn', () =>
      [...document.querySelectorAll('dd')].some((dd) => dd.textContent?.includes('thuha@lumen.vn')),
    ).catch((error) => problems.push(error.message));
    await waitUntil(page, 'a live region to say Đã lưu', () =>
      [...document.querySelectorAll('[aria-live]')].some((live) =>
        live.textContent?.includes('Đã lưu'),
      ),
    ).catch((error) => problems.push(error.message));
    await page.getByRole('textbox', { name: 'Filter Customer' }).fill('zzz');
    await page
      .getByRole('heading', { name: 'Không có deal nào khớp' })
      .waitFor({ timeout: 10_000 });
    await page.getByRole('button', { name: 'Xoá bộ lọc' }).click();
    await waitUntil(
      page,
      'the three rows to show again',
      () => document.querySelectorAll('tbody tr:not(.flg-data-grid-empty)').length >= 3,
    ).catch((error) => problems.push(error.message));
  } catch (error) {
    problems.push(error instanceof Error ? error.message.split('\n')[0] : String(error));
  }
  await context.close();
  return problems;
}

/**
 * Phase 7: the time and datetime columns of the data grid. The range filter of Order date takes a preset
 * (the clock is fixed at 14 November 2026), and a datetime typed in the grid's zone is written back as the
 * UTC string the row held the kind of.
 */
async function checkGridDates(browser, url) {
  const problems = [];
  const context = await browser.newContext({ timezoneId: 'Asia/Ho_Chi_Minh' });
  const page = await context.newPage();
  listenForProblems(page, problems);
  const note = (error) => problems.push(error instanceof Error ? error.message : String(error));
  try {
    await page.clock.setFixedTime(new Date('2026-11-14T05:00:00Z'));
    await page.goto(url);
    await page.locator('[data-hydrated]').waitFor({ timeout: 60_000 });
    await page.waitForLoadState('networkidle');
    const grid = page.getByRole('treegrid', { name: 'Orders' });
    await grid.waitFor({ timeout: 15_000 });

    // The operator of Order date is Between: its cell becomes the field of a range.
    const pageInfo = () => page.locator('.flg-data-grid-page-info').textContent();
    const before = await pageInfo();
    const cell = grid
      .locator('th, td')
      .filter({ has: page.getByRole('textbox', { name: 'Filter Order date', exact: true }) });
    await cell.getByRole('button', { name: /^Operator: / }).click();
    await page.getByRole('menuitemradio', { name: 'Between' }).click();
    // A press on the field opens the popup of the range, and a preset applies and closes it.
    await page.getByRole('combobox', { name: 'Filter Order date' }).click();
    await page.getByRole('option', { name: 'Last 7 days' }).click();
    await waitUntil(
      page,
      'the pager to change after the preset',
      (was) => document.querySelector('.flg-data-grid-page-info')?.textContent !== was,
      before,
    ).catch(note);
    // The 10th, the last day of the orders, is in the 7 days up to the 14th; the 1st is not.
    const text = (await grid.textContent()) ?? '';
    if (!text.includes('DH-1028')) problems.push('the rows of the last 7 days lack DH-1028');
    if (text.includes('DH-1001')) problems.push('the rows of the last 7 days have DH-1001');

    // Row mode: Edit, a new time of the day in the grid's zone, ✓, and the saved change holds the UTC string.
    const edit = grid.getByRole('button', { name: /^Edit DH-/ }).first();
    const order = ((await edit.getAttribute('aria-label')) ?? '').slice('Edit '.length);
    await grid.getByRole('row').filter({ hasText: order }).first().hover();
    await edit.click();
    await grid
      .locator('tr[data-editing]')
      .getByRole('textbox', { name: 'Updated', exact: true })
      .fill('14/11/2026 09:00');
    await page.getByRole('button', { name: 'Save ' + order }).click();
    await waitUntil(page, 'the saved change to name the new time in UTC', () =>
      document
        .querySelector('[data-last-saved]')
        ?.textContent?.includes('"updated":"2026-11-14T02:00:00.000Z"'),
    ).catch(async () =>
      problems.push(
        'data-last-saved says ' +
          JSON.stringify(await page.locator('[data-last-saved]').textContent()),
      ),
    );
  } catch (error) {
    note(error instanceof Error ? error.message.split('\n')[0] : error);
  }
  await context.close();
  return problems;
}

/**
 * Phase 9: what the server sends for the pipeline, read with scripts off: the read-only board written in
 * the Server Component holds its columns and cards, and the movable board is already marked and has its
 * key help.
 */
async function checkPipelineHtml(browser, origin, path) {
  const problems = [];
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(origin + path);
    const board = page.locator('[aria-label="Pipeline chỉ đọc"]');
    const has = async (locator, what) => {
      if ((await locator.count()) === 0) problems.push(`the server HTML lacks ${what}`);
    };
    for (const name of ['Tiềm năng', 'Chốt thắng', 'Tạm dừng']) {
      await has(board.locator('h3', { hasText: name }), `the column heading ${name}`);
    }
    await has(
      board.locator('button[aria-label="Chốt thua, 2 cards"][aria-expanded="false"]'),
      'the strip "Chốt thua, 2 cards"',
    );
    const prospects = board.locator('section', {
      has: page.locator('h3', { hasText: 'Tiềm năng' }),
    });
    await has(
      prospects.locator('.flg-kanban-count .flg-visually-hidden', { hasText: /^2 cards$/ }),
      'the hidden count "2 cards" of Tiềm năng',
    );
    await has(
      board.locator('a.flg-kanban-card-title[href="/pipeline/deals/p1"]', {
        hasText: 'Phần mềm kế toán',
      }),
      'the link of the deal p1',
    );
    await has(
      board.locator('li[data-current][aria-current="true"]', { hasText: 'Thiết bị văn phòng' }),
      'the current card Thiết bị văn phòng',
    );
    await has(
      board.locator('li', { hasText: 'Hệ thống chấm công' }).getByText('Locked'),
      '"Locked" on the card Hệ thống chấm công',
    );
    await has(board.getByText('Chưa có deal'), '"Chưa có deal"');
    await has(
      page.locator('[aria-label="Pipeline dời được"][data-movable] p.flg-visually-hidden', {
        hasText: 'Control',
      }),
      'the key help of the movable board',
    );
  } catch (error) {
    problems.push(error instanceof Error ? error.message.split('\n')[0] : String(error));
  } finally {
    await context.close();
  }
  return problems;
}

/**
 * Phase 9: the movable board in a real browser. A key moves a card and says so, `canMove` refuses one with
 * its reason, the mouse drags one, the move menu moves one back, and a card's link opens its deal.
 */
async function checkPipeline(browser, url, app) {
  const problems = [];
  const context = await browser.newContext();
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  listenForProblems(page, problems);
  try {
    await page.goto(url);
    await page.locator('[data-hydrated]').waitFor({ timeout: 60_000 });
    await page.waitForLoadState('networkidle');
    const board = page.locator('[aria-label="Pipeline dời được"]');
    const column = (name) =>
      board.locator('section.flg-kanban-column').filter({
        has: page.getByRole('heading', { name, exact: true }),
      });
    const titles = async (name) => column(name).locator('.flg-kanban-card-title').allTextContents();
    const link = (name) => board.getByRole('link', { name, exact: true });
    const says = (sentence) =>
      waitUntil(
        page,
        `the board to say "${sentence}"`,
        (wanted) =>
          [...document.querySelectorAll('[aria-label="Pipeline dời được"] [aria-live]')].some(
            (live) => live.textContent === wanted,
          ),
        sentence,
      );
    /** Waits for the cards of a column to read `expected`, in order. */
    const holds = (name, expected) =>
      waitUntil(
        page,
        `${name} to hold ${JSON.stringify(expected)}`,
        ({ name, expected }) => {
          const section = [
            ...document.querySelectorAll('[aria-label="Pipeline dời được"] section'),
          ].find((el) => el.querySelector('h3')?.textContent === name);
          const cards = [...(section?.querySelectorAll('.flg-kanban-card-title') ?? [])];
          return JSON.stringify(cards.map((card) => card.textContent)) === JSON.stringify(expected);
        },
        { name, expected },
      ).catch(async (error) => {
        throw new Error(`${error.message}, it holds ${JSON.stringify(await titles(name))}`);
      });

    await link('Phần mềm kế toán').focus();
    await page.keyboard.press('Control+Shift+ArrowRight');
    await says('Phần mềm kế toán moved to Đàm phán, position 1 of 2');
    await holds('Đàm phán', ['Phần mềm kế toán', 'Gia hạn hợp đồng 2027']);
    // The focus is on the card's own link: the body's text holds every title, so text alone would pass
    // with the focus lost.
    await waitUntil(page, 'the focus to follow Phần mềm kế toán to its link', () => {
      const focused = document.activeElement;
      return (
        focused?.matches('[aria-label="Pipeline dời được"] a.flg-kanban-card-title') === true &&
        focused.textContent === 'Phần mềm kế toán'
      );
    });

    await link('Gia hạn hợp đồng 2027').focus();
    await page.keyboard.press('Control+Shift+ArrowRight');
    await says("Gia hạn hợp đồng 2027 can't move to Chốt thắng: Cần hợp đồng đã ký");
    await holds('Đàm phán', ['Phần mềm kế toán', 'Gia hạn hợp đồng 2027']);

    await column('Đàm phán').scrollIntoViewIfNeeded();
    // The cards still make room for the one that the key moved.
    await waitUntilAtRest(page);
    const card = await board.locator('li', { hasText: 'Thiết bị văn phòng' }).boundingBox();
    const target = await column('Đàm phán').boundingBox();
    const last = await column('Đàm phán').locator('li.flg-kanban-card').last().boundingBox();
    await page.mouse.move(card.x + card.width / 2, card.y + card.height / 2);
    await page.mouse.down();
    await page.mouse.move(target.x + target.width / 2, last.y + last.height + 20, { steps: 12 });
    await page.mouse.up();
    await holds('Đàm phán', ['Phần mềm kế toán', 'Gia hạn hợp đồng 2027', 'Thiết bị văn phòng']);
    await column('Tiềm năng').getByText('No cards').waitFor();

    await link('Gia hạn hợp đồng 2027').focus();
    await page.keyboard.press('Shift+F10');
    const menu = page.getByRole('menu', { name: 'Move Gia hạn hợp đồng 2027' });
    await menu.getByRole('menuitemradio', { name: /^Tiềm năng/ }).click();
    await holds('Tiềm năng', ['Gia hạn hợp đồng 2027']);

    await link('Phần mềm kế toán').click();
    if (app.serverRendered) {
      await page.waitForURL(/\/pipeline\/deals\/p1$/, { timeout: 60_000 });
      await page.getByRole('heading', { name: 'Deal p1' }).waitFor({ timeout: 60_000 });
    } else {
      await waitUntil(page, 'the hash to be #deal-p1', () => location.hash === '#deal-p1');
    }
  } catch (error) {
    problems.push(error instanceof Error ? error.message.split('\n')[0] : String(error));
  }
  await context.close();
  return problems;
}

/**
 * Phase 10: what the server sends for the page that moves, read with scripts off: the plain list,
 * and the number the Stat ends at, alone and not on its way.
 */
async function checkMotionHtml(browser, origin, path) {
  const problems = [];
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    const page = await context.newPage();
    await page.goto(origin + path);
    const list = page.locator('ul[class="flg-list flg-surface"]');
    if ((await list.count()) !== 1)
      problems.push('the server HTML has no <ul class="flg-list flg-surface">');
    const rows = await list.locator('> li').count();
    if (rows !== 4) problems.push(`the list of the server HTML has ${rows} rows, expected 4`);
    const number = page.locator('.flg-stat-value');
    const text = (await number.count()) === 0 ? undefined : await number.first().textContent();
    if (text !== '4') problems.push(`the Stat of the server HTML reads ${text}, expected 4`);
  } catch (error) {
    problems.push(error instanceof Error ? error.message.split('\n')[0] : String(error));
  } finally {
    await context.close();
  }
  return problems;
}

/**
 * Phase 10: a list of a Server Component slides when a Server Action has the page rendered again.
 * React keeps the elements of the rows that stay, they slide from where they were, the row that
 * goes fades beside the list and is then gone, and the Stat counts to the new number.
 */
async function checkMotion(browser, url) {
  const problems = [];
  const context = await browser.newContext({ reducedMotion: 'no-preference' });
  const page = await context.newPage();
  page.setDefaultTimeout(15_000);
  listenForProblems(page, problems);
  // Notes which rows are told to move and what is put beside the list: both are over in less than
  // half a second, so a check that only looks could come too late on a slow machine.
  await page.addInitScript(() => {
    const seen = { slides: [], shells: [], counts: 0 };
    window.seenMotion = seen;
    const { animate } = Element.prototype;
    Element.prototype.animate = function (keyframes, options) {
      const moved = JSON.stringify(keyframes);
      // A row that comes opens by a clip, from where the row above it is, and does not slide.
      const slides = moved.includes('"translate"') && !moved.includes('"clipPath"');
      if (slides && this.matches('.flg-list > li') && !this.closest('[data-flg-leaving]')) {
        seen.slides.push(this.querySelector('.flg-list-item-title')?.textContent);
      }
      return animate.call(this, keyframes, options);
    };
    new MutationObserver((records) => {
      for (const node of records.flatMap((record) => [...record.addedNodes])) {
        if (!(node instanceof Element)) continue;
        if (node.matches('[data-flg-leaving]')) {
          seen.shells.push(node.querySelector('.flg-list-item-title')?.textContent);
        }
        if (node.matches('.flg-stat-value [aria-hidden="true"]')) seen.counts += 1;
      }
    }).observe(document, { childList: true, subtree: true });
  });
  /** Presses `name`, and compares what the page does until it is at rest with what it should do. */
  const change = async (name, { titles, come = [], slid, left = [] }) => {
    await page.evaluate(() => {
      Object.assign(window.seenMotion, { slides: [], shells: [], counts: 0 });
      window.rowsBefore = [...document.querySelectorAll('.flg-list > li')];
    });
    await page.getByRole('button', { name, exact: true }).click();
    // The text is waited for: while the Stat counts it has two numbers in it.
    await waitUntil(
      page,
      `the Stat to read ${titles.length} after "${name}"`,
      (wanted) => document.querySelector('.flg-stat-value')?.textContent === wanted,
      String(titles.length),
    );
    await waitUntilAtRest(page);
    const now = await page.evaluate(() => {
      const rows = [...document.querySelectorAll('.flg-list > li')];
      const title = (row) => row.querySelector('.flg-list-item-title')?.textContent;
      return {
        titles: rows.map(title),
        // Those of the rows that the page had before which it still has, the same elements.
        kept: rows.filter((row) => window.rowsBefore.includes(row)).map(title),
        ...window.seenMotion,
      };
    });
    const wanted = {
      titles,
      kept: titles.filter((title) => !come.includes(title)),
      slides: slid,
      shells: left,
    };
    for (const [what, expected] of Object.entries(wanted)) {
      const got = JSON.stringify(now[what]);
      if (got !== JSON.stringify(expected)) {
        problems.push(
          `after "${name}" the ${what} are ${got}, expected ${JSON.stringify(expected)}`,
        );
      }
    }
    if (now.counts === 0) problems.push(`the Stat did not count after "${name}"`);
  };
  try {
    await page.goto(url);
    await page.locator('[data-hydrated]').waitFor({ state: 'attached', timeout: 60_000 });
    await page.waitForLoadState('networkidle');
    await change('Xoá Gửi báo giá', {
      titles: ['Gọi cho An Phát', 'Hẹn khảo sát', 'Soạn hợp đồng'],
      slid: ['Hẹn khảo sát', 'Soạn hợp đồng'],
      left: ['Gửi báo giá'],
    });
    await change('Thêm việc', {
      titles: ['Việc mới 5', 'Gọi cho An Phát', 'Hẹn khảo sát', 'Soạn hợp đồng'],
      come: ['Việc mới 5'],
      slid: ['Gọi cho An Phát', 'Hẹn khảo sát', 'Soạn hợp đồng'],
    });
  } catch (error) {
    problems.push(error instanceof Error ? error.message.split('\n')[0] : String(error));
  }
  await context.close();
  return problems;
}

/**
 * Phase 6: a page that does not draw the grid does not carry it. The scripts a production page loads
 * are searched for `flg-data-grid-frame`, a class name the grid writes literally and no `devWarn` or
 * label builds from a template (spec §7). The grid page has it, or the check is broken and says so.
 */
async function checkTreeShaking(browser, origin, app) {
  const marker = 'flg-data-grid-frame';
  const scriptsOf = async (path) => {
    const page = await browser.newPage();
    const bodies = [];
    page.on('response', (response) => {
      if ((response.headers()['content-type'] ?? '').includes('javascript')) {
        bodies.push(response.text().catch(() => ''));
      }
    });
    try {
      await page.goto(origin + path);
      await page.waitForLoadState('networkidle');
      return (await Promise.all(bodies)).join('\n');
    } finally {
      await page.close();
    }
  };
  if (!(await scriptsOf(app.gridPath)).includes(marker)) {
    return [`the check is broken: the scripts of ${app.gridPath} lack ${marker}`];
  }
  if ((await scriptsOf('/')).includes(marker)) {
    return [`the scripts of the main page carry the data grid (${marker})`];
  }
  // The shell page is a second page without the grid: it must not carry it either.
  if ((await scriptsOf(app.shellPath)).includes(marker)) {
    return [`the scripts of the shell page (${app.shellPath}) carry the data grid (${marker})`];
  }
  if ((await scriptsOf(app.pipelinePath)).includes(marker)) {
    return [
      `the scripts of the pipeline page (${app.pipelinePath}) carry the data grid (${marker})`,
    ];
  }
  return [];
}

/** Phase 5: the frame of an application in a real browser, at 1280px and at 390px. */
async function checkShell(browser, url) {
  const problems = [];
  const origin = new URL(url).origin;
  /**
   * A new context of the browser, `options` its size, with `init` run in each page before the page's
   * scripts and `cookie` (`{ name, value }`) set for the fixture; and a page of it at the fixture,
   * hydrated and quiet, whose problems go to the list.
   */
  const open = async (options, { init, cookie } = {}) => {
    const context = await browser.newContext(options);
    if (init) await context.addInitScript(init);
    if (cookie) await context.addCookies([{ ...cookie, url: origin }]);
    const page = await context.newPage();
    listenForProblems(page, problems);
    await page.goto(url);
    await page.locator('[data-hydrated]').waitFor({ timeout: 60_000 });
    await page.waitForLoadState('networkidle');
    return { context, page };
  };
  const wide = { viewport: { width: 1280, height: 720 } };
  const cookieOf = async (context) =>
    (await context.cookies(origin)).find((cookie) => cookie.name === 'flg-sidebar')?.value;
  const documentStyle = (page) =>
    page.evaluate(() => ({
      margin: getComputedStyle(document.body).marginTop,
      scrollPadding: getComputedStyle(document.documentElement).scrollPaddingTop,
      header: document.querySelector('header')?.getBoundingClientRect().height,
    }));

  // 1280px, with Dark stored: the theme is on <html> before React has run anything.
  {
    const { context, page } = await open(wide, {
      init: () => {
        localStorage.setItem('flg-theme', 'dark');
        window.firstTheme = undefined;
        // An init script runs before <html> exists, so it watches the document and its subtree.
        new MutationObserver(() => {
          // The first value the attribute takes, and whether the page had hydrated by then.
          window.firstTheme ??= {
            value: document.documentElement.getAttribute('data-flg-theme'),
            hydrated: document.querySelector('[data-hydrated]') !== null,
          };
        }).observe(document, {
          subtree: true,
          attributes: true,
          attributeFilter: ['data-flg-theme'],
        });
      },
    });
    const first = await page.evaluate(() => window.firstTheme);
    if (first?.value !== 'dark' || first.hydrated) {
      problems.push(
        `<html> did not get data-flg-theme="dark" before hydration: ${JSON.stringify(first)}`,
      );
    }

    // The frame has no margin round it, and the page keeps clear of the header (60px here). The
    // padding is waited for until it is the 60px expected, not merely something other than 56px,
    // which a value on its way could also be; if it never comes, the check below says what it is.
    await page
      .waitForFunction(
        () => getComputedStyle(document.documentElement).scrollPaddingTop === '60px',
        undefined,
        { timeout: 10_000 },
      )
      .catch(() => {});
    const style = await documentStyle(page);
    if (style.margin !== '0px')
      problems.push(`the body of the frame has a margin of ${style.margin}`);
    if (style.header !== 60 || style.scrollPadding !== '60px') {
      problems.push(
        `at 1280px the header is ${style.header}px and scroll-padding-top ${style.scrollPadding}, expected 60px both`,
      );
    }

    // "/" takes the focus to the search field.
    const search = page.getByRole('searchbox', { name: 'Search' });
    await page.keyboard.press('/');
    if (!(await hasFocus(search))) problems.push('"/" did not focus the search field');

    // The ThemeSwitch goes from the stored Dark to System (no attribute) and on to Light.
    const html = page.locator('html');
    const theme = page.getByRole('button', { name: /^Theme/ });
    await theme.click();
    if ((await html.getAttribute('data-flg-theme')) !== null) {
      problems.push('the ThemeSwitch did not take data-flg-theme off <html> for System');
    }
    await theme.click();
    if ((await html.getAttribute('data-flg-theme')) !== 'light') {
      problems.push('the ThemeSwitch did not set data-flg-theme="light" on <html>');
    }

    // The trigger folds the sidebar into a rail and writes the cookie, and back.
    const shell = page.locator('.flg-app-shell');
    await page.getByRole('button', { name: 'Collapse sidebar' }).click();
    if ((await shell.getAttribute('data-collapsed')) === null) {
      problems.push('the trigger did not fold the sidebar into a rail');
    }
    if ((await cookieOf(context)) !== 'collapsed')
      problems.push('folding did not write the cookie');
    await page.getByRole('button', { name: 'Expand sidebar' }).click();
    if ((await shell.getAttribute('data-collapsed')) !== null) {
      problems.push('the trigger did not unfold the rail');
    }
    if ((await cookieOf(context)) !== 'expanded')
      problems.push('unfolding did not write the cookie');
    await context.close();
  }

  // 1280px with the cookie: the rail is there when the page has loaded, and the trigger says so.
  {
    const { context, page } = await open(wide, {
      cookie: { name: 'flg-sidebar', value: 'collapsed' },
    });
    if ((await page.locator('.flg-app-shell[data-collapsed]').count()) !== 1) {
      problems.push('the sidebar is not a rail when the cookie says collapsed');
    }
    await page.getByRole('button', { name: 'Expand sidebar' }).waitFor({ timeout: 10_000 });
    await context.close();
  }

  // 390px: the sidebar is a sheet that the trigger opens, Esc closes, and the focus comes back from.
  {
    const { context, page } = await open({ viewport: { width: 390, height: 844 } });
    const style = await documentStyle(page);
    if (style.margin !== '0px') problems.push(`at 390px the body has a margin of ${style.margin}`);
    if (style.header !== 56 || style.scrollPadding !== '56px') {
      problems.push(
        `at 390px the header is ${style.header}px and scroll-padding-top ${style.scrollPadding}, expected 56px both`,
      );
    }
    const trigger = page.getByRole('button', { name: 'Open navigation' });
    await trigger.click();
    const sheet = page.getByRole('dialog', { name: 'Navigation' });
    await sheet.waitFor({ timeout: 10_000 });
    await page.keyboard.press('Escape');
    await sheet.waitFor({ state: 'hidden', timeout: 10_000 });
    if (!(await hasFocus(trigger))) problems.push('focus did not return to the trigger');
    await context.close();
  }

  // The current page is marked and its group is open in the browser as well.
  {
    const { context, page } = await open(wide);
    const current = page.locator('a[aria-current="page"]');
    if ((await current.count()) !== 1 || !(await current.textContent())?.includes('Mobile app')) {
      problems.push('the navigation does not mark "Mobile app" as the current page');
    }
    if (!(await current.isVisible())) problems.push('the group of the current page is closed');
    await context.close();
  }
  return problems;
}

async function testApp(name, browser) {
  const app = APPS[name];
  const cwd = join(FIXTURES, app.dir);
  rmSync(join(cwd, 'node_modules', NAME), { recursive: true, force: true });
  run('npm', ['install', '--no-package-lock', '--no-audit', '--no-fund'], cwd);
  for (const step of app.steps) run('npm', ['run', ...step], cwd);

  const problems = [];
  for (const server of app.servers) {
    const label = `${name} (${server.mode})`;
    console.log(`\n▶ ${label}: ${server.url}`);
    // Another server on the port would answer in place of the fixture and fail the check obscurely.
    if (await isAnswering(server.url)) throw new Error(`${server.url} is already in use.`);
    const running = startServer(cwd, server);
    try {
      const html = await fetchWhenReady(server.url);
      if (app.serverRendered && !/<span[^>]*class="flg-field-label"[^>]*>Plan</.test(html)) {
        problems.push(`${label}: the server HTML labels the Plan RadioGroup with <label for>`);
      }
      // The Select reads its items without rendering them: the server HTML already shows the chosen
      // option on the trigger and has the native <option>s.
      if (
        app.serverRendered &&
        !(
          /role="combobox"(?:(?!<\/button>)[\s\S])*Weekly/.test(html) &&
          /<option value="weekly" selected/.test(html)
        )
      ) {
        problems.push(
          `${label}: the server HTML lacks the Select's chosen option or native options`,
        );
      }
      // Breadcrumb renders in the Server Component, and the open Accordion item is open in the HTML.
      if (
        app.serverRendered &&
        !(
          /<nav aria-label="Breadcrumb" class="flg-breadcrumb"/.test(html) &&
          /<details(?=[^>]*\bclass="flg-accordion-item")(?=[^>]*\bopen="")/.test(html)
        )
      ) {
        problems.push(`${label}: the server HTML lacks the Breadcrumb or the open Accordion item`);
      }
      // Phase 4: the Server Components of the page render the data display into the HTML, and the
      // Stepper written in a Client Component has every step in it, since it is rendered there too.
      if (app.serverRendered) {
        const client =
          /<ol(?=[^>]*aria-label="Client progress")[\s\S]*?<\/ol>/.exec(html)?.[0] ?? '';
        const found = {
          'role="progressbar"': html.includes('role="progressbar"'),
          '<ol class="flg-stepper"': /<ol[^>]*class="flg-stepper"/.test(html),
          '<table class="flg-table"': html.includes('<table class="flg-table"'),
          'every step of the clickable Stepper': ['Details', 'Review', 'Confirm', 'Finish'].every(
            (title) => client.includes(title),
          ),
        };
        for (const [what, present] of Object.entries(found)) {
          if (!present) problems.push(`${label}: the server HTML lacks ${what}`);
        }
      }
      for (const problem of await checkPage(browser, server.url)) {
        problems.push(`${label}: ${problem}`);
      }
      // Phase 5: the frame of an application, in the HTML of the server and in the browser.
      const origin = new URL(server.url).origin;
      const shell = [
        ...(app.serverRendered ? await checkShellHtml(origin, app.shellPath) : []),
        ...(await checkShell(browser, origin + app.shellPath)),
      ];
      for (const problem of shell) problems.push(`${label} shell: ${problem}`);
      // Phase 6: the data grid, in the server's HTML, in the browser, and out of the main page.
      const gridProblems = [
        ...(app.serverRendered ? await checkGridHtml(origin, app.gridPath) : []),
        ...(await checkGrid(browser, origin + app.gridPath)),
      ];
      for (const problem of gridProblems) problems.push(`${label} grid: ${problem}`);
      // Phase 7: the date and time pickers and the grid's time columns.
      const datesProblems = [
        ...(app.serverRendered ? await checkDatesHtml(origin, app.datesPath) : []),
        ...(await checkDates(browser, origin + app.datesPath)),
        ...(await checkGridDates(browser, origin + app.gridPath)),
      ];
      for (const problem of datesProblems) problems.push(label + ' dates: ' + problem);
      // Phase 8: the record page, in the HTML of the server and in the browser.
      const recordProblems = [
        ...(app.serverRendered ? await checkRecordHtml(browser, origin, app.recordPath) : []),
        ...(await checkRecord(browser, origin + app.recordPath)),
      ];
      for (const problem of recordProblems) problems.push(`${label} record: ${problem}`);
      // Phase 9: the pipeline, a read-only board from the server and a board that moves cards.
      const pipelineProblems = [
        ...(app.serverRendered ? await checkPipelineHtml(browser, origin, app.pipelinePath) : []),
        ...(await checkPipeline(browser, origin + app.pipelinePath, app)),
      ];
      for (const problem of pipelineProblems) problems.push(`${label} pipeline: ${problem}`);
      // Phase 10: a list that slides, in the HTML of the server and in the browser.
      if (app.motionPath) {
        const motionProblems = [
          ...(await checkMotionHtml(browser, origin, app.motionPath)),
          ...(await checkMotion(browser, origin + app.motionPath)),
        ];
        for (const problem of motionProblems) problems.push(`${label} motion: ${problem}`);
      }
      if (server.mode === 'production') {
        for (const problem of await checkTreeShaking(browser, origin, app)) {
          problems.push(`${label} tree-shaking: ${problem}`);
        }
      }
    } catch (error) {
      // Keep the server's own output: it usually explains why it never got ready.
      const tail = running.output().split('\n').slice(-30).join('\n');
      problems.push(`${label}: ${error instanceof Error ? error.message : String(error)}\n${tail}`);
    } finally {
      running.stop();
    }
    for (const line of running.output().split('\n')) {
      if (line.includes(`[${NAME}]`) || /Warning:|Error:/.test(line)) {
        problems.push(`${label} server: ${line.trim()}`);
      }
    }
  }
  return problems;
}

const names = process.argv.slice(2).length > 0 ? process.argv.slice(2) : Object.keys(APPS);
for (const name of names) if (!(name in APPS)) throw new Error(`Unknown fixture "${name}".`);

packLibrary();
const browser = await chromium.launch();
const problems = [];
try {
  for (const name of names) problems.push(...(await testApp(name, browser)));
} finally {
  await browser.close();
}
if (problems.length > 0) {
  console.error(`\n${problems.length} problem(s):\n${problems.map((p) => `  - ${p}`).join('\n')}`);
  process.exit(1);
}
console.log(`\nFixtures OK: ${names.join(', ')}.`);
// A server that ignored SIGTERM must not keep the process alive.
process.exit(0);
