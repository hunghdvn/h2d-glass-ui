// Renders server-safe modules from dist/ with React's `react-server` build, the build React Server
// Components use. A module that touches hooks or context there fails here.
// Run with: node --conditions=react-server scripts/rsc-probe.mjs
import { register } from 'node:module';
import { createElement } from 'react';

// The modules of dist/ that are client components are not loaded, as a framework's bundler does not
// load them for a Server Component; each export is a client reference instead.
register('./rsc-client-boundary.mjs', import.meta.url);

const FORWARD_REF = Symbol.for('react.forward_ref');
const FRAGMENT = Symbol.for('react.fragment');

/**
 * `clients` are the client references a server component may return (see rsc-client-boundary.mjs).
 * A Server Component does not run them: it hands React the reference, and the client renders it. The
 * probe does the same, and stops at them.
 */
function renderTree(node, clients = new Set()) {
  if (node === null || node === undefined || typeof node !== 'object') return node;
  if (Array.isArray(node)) return node.map((child) => renderTree(child, clients));
  const { type, props } = node;
  if (clients.has(type)) return node;
  if (typeof type === 'string') {
    return { type, props: { ...props, children: renderTree(props.children, clients) } };
  }
  if (type === FRAGMENT) return renderTree(props.children, clients);
  if (typeof type === 'function') return renderTree(type(props), clients);
  if (type && type.$$typeof === FORWARD_REF) return renderTree(type.render(props, null), clients);
  throw new Error(`Unsupported element type: ${String(type)}`);
}

/** The first node of `tree`, depth first, that `test` accepts; `null` for none. */
function findNode(node, test) {
  if (node === null || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const child of node) {
      const found = findNode(child, test);
      if (found) return found;
    }
    return null;
  }
  if (test(node)) return node;
  return findNode(node.props?.children, test);
}

/**
 * Plan 2 appends the other server-safe components of spec §6.2. A case that returns a client component
 * lists it in `clients` and expects `type: { client: <export name> }`.
 */
const CASES = [
  {
    label: 'Surface',
    file: '../dist/components/surface/Surface.js',
    exportName: 'Surface',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'div', className: 'flg-surface' },
  },
  {
    label: 'Surface asChild',
    file: '../dist/components/surface/Surface.js',
    exportName: 'Surface',
    element: (C) =>
      createElement(C, { asChild: true }, createElement('section', { className: 'own' }, 'x')),
    expect: { type: 'section', className: 'flg-surface own' },
  },
  {
    label: 'Spinner',
    file: '../dist/components/spinner/Spinner.js',
    exportName: 'Spinner',
    element: (C) => createElement(C, null),
    expect: { type: 'span', className: 'flg-spinner' },
  },
  {
    label: 'Badge',
    file: '../dist/components/badge/Badge.js',
    exportName: 'Badge',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'span', className: 'flg-badge' },
  },
  // An Indicator in each form it can take. The mark is rendered by the probe as React would, so a hook
  // in it fails here; the probe checks the wrapper, and the unit tests the mark.
  ...[
    ['with a count', { count: 3 }],
    ['past max', { count: 120, max: 99 }],
    ['as a dot', { dot: true, status: 'danger' }],
    ['with show false', { count: 3, show: false }],
  ].map(([what, props]) => ({
    label: `Indicator ${what}`,
    file: '../dist/components/indicator/Indicator.js',
    exportName: 'Indicator',
    element: (C) => createElement(C, props, createElement('button', { type: 'button' }, 'Bell')),
    expect: { type: 'span', className: 'flg-indicator' },
  })),
  // A Kbd with children is markup. With `keys` it hands the combination to `KbdKeys`, which knows the
  // platform and is a client component: the probe checks that the reference is there, with the props,
  // and does not run it.
  {
    label: 'Kbd with children',
    file: '../dist/components/kbd/Kbd.js',
    exportName: 'Kbd',
    element: (C) => createElement(C, null, 'Esc'),
    expect: { type: 'kbd', className: 'flg-kbd' },
    check: (tree) => {
      if (tree.props.children !== 'Esc') throw new Error('the children are not the text');
    },
  },
  {
    label: 'Kbd with keys hands them to the client component KbdKeys',
    file: '../dist/components/kbd/Kbd.js',
    exportName: 'Kbd',
    clients: [{ file: '../dist/components/kbd/kbd-keys.js', exportName: 'KbdKeys' }],
    element: (C) =>
      createElement(C, { keys: 'mod+k', className: 'mine', labels: { command: 'C' } }),
    expect: { type: { client: 'KbdKeys' }, className: 'mine' },
    check: (tree) => {
      if (tree.props.keys !== 'mod+k') throw new Error(`keys is ${tree.props.keys}`);
      if (tree.props.labels?.command !== 'C') throw new Error('labels did not pass through');
    },
  },
  // The DataGrid is a client component from the package entry. A Server Component hands it its data and
  // the columns that are plain data (a field column); a column with a function could not cross, so none
  // is passed. The probe checks that the entry's export is the client reference and that the props
  // reach it.
  {
    label:
      'DataGrid is a client component: a Server Component that renders it hands it to the client',
    file: '../dist/index.js',
    exportName: 'DataGrid',
    clients: [{ file: '../dist/components/data-grid/DataGrid.js', exportName: 'DataGrid' }],
    element: (C) =>
      createElement(C, {
        data: [{ id: 'a', name: 'Ann' }],
        rowKey: 'id',
        columns: [{ field: 'name', caption: 'Name' }],
        caption: 'People',
      }),
    expect: { type: { client: 'DataGrid' } },
    check: (tree) => {
      if (tree.props.rowKey !== 'id') throw new Error('rowKey did not pass through');
      if (tree.props.data.length !== 1) throw new Error('data did not pass through');
      if (tree.props.columns[0].field !== 'name') throw new Error('columns did not pass through');
      if (tree.props.caption !== 'People') throw new Error('caption did not pass through');
    },
  },
  {
    label:
      'DataGrid takes a time column, weekStartsOn and filterRow presets written as plain ranges from a Server Component',
    file: '../dist/index.js',
    exportName: 'DataGrid',
    clients: [{ file: '../dist/components/data-grid/DataGrid.js', exportName: 'DataGrid' }],
    element: (C) =>
      createElement(C, {
        data: [{ id: 'a', in: '08:30' }],
        rowKey: 'id',
        columns: [{ field: 'in', caption: 'In', dataType: 'time' }],
        weekStartsOn: 1,
        filterRow: { datePresets: [{ label: 'Q4', value: ['2026-10-01', '2026-12-31'] }] },
      }),
    expect: { type: { client: 'DataGrid' } },
    check: (tree) => {
      if (tree.props.columns[0].dataType !== 'time')
        throw new Error('the time column did not pass through');
      if (tree.props.weekStartsOn !== 1) throw new Error('weekStartsOn did not pass through');
      if (tree.props.filterRow.datePresets[0].value[1] !== '2026-12-31')
        throw new Error('the filterRow presets did not pass through');
    },
  },
  // Progress is a client component. valueText is a string, so a Server Component can pass the words of
  // the value; getValueText is a function and could not cross.
  {
    label: 'Progress takes valueText as a string from a Server Component',
    file: '../dist/index.js',
    exportName: 'Progress',
    clients: [{ file: '../dist/components/progress/Progress.js', exportName: 'Progress' }],
    element: (C) =>
      createElement(C, {
        value: 9,
        max: 12,
        showValue: true,
        valueText: 'còn 75%',
        'aria-label': 'Leave',
      }),
    expect: { type: { client: 'Progress' } },
    check: (tree) => {
      if (tree.props.valueText !== 'còn 75%') throw new Error('valueText did not pass through');
    },
  },
  // The TimePicker is a client component from the package entry. Its props are strings, so a Server
  // Component writes it with a name, a default value and a locale; a function prop
  // (isTimeUnavailable) could not cross.
  {
    label:
      'TimePicker is a client component: a Server Component that renders it hands it to the client',
    file: '../dist/index.js',
    exportName: 'TimePicker',
    clients: [{ file: '../dist/components/time-picker/TimePicker.js', exportName: 'TimePicker' }],
    element: (C) => createElement(C, { name: 'start', defaultValue: '08:30', locale: 'vi-VN' }),
    expect: { type: { client: 'TimePicker' } },
    check: (tree) => {
      if (tree.props.name !== 'start') throw new Error('name did not pass through');
      if (tree.props.defaultValue !== '08:30') throw new Error('defaultValue did not pass through');
      if (tree.props.locale !== 'vi-VN') throw new Error('locale did not pass through');
    },
  },
  // The DateTimePicker is a client component from the package entry, written with strings alone. With
  // a timeZone the server writes its text; without one the text waits for the zone of the device, and
  // the props reach the client all the same.
  {
    label:
      'DateTimePicker is a client component: a Server Component that renders it with a timeZone hands it to the client',
    file: '../dist/index.js',
    exportName: 'DateTimePicker',
    clients: [
      {
        file: '../dist/components/date-time-picker/DateTimePicker.js',
        exportName: 'DateTimePicker',
      },
    ],
    element: (C) =>
      createElement(C, {
        name: 'at',
        defaultValue: '2026-11-14T07:30:00.000Z',
        timeZone: 'Asia/Ho_Chi_Minh',
        locale: 'vi-VN',
      }),
    expect: { type: { client: 'DateTimePicker' } },
    check: (tree) => {
      if (tree.props.name !== 'at') throw new Error('name did not pass through');
      if (tree.props.defaultValue !== '2026-11-14T07:30:00.000Z') {
        throw new Error('defaultValue did not pass through');
      }
      if (tree.props.timeZone !== 'Asia/Ho_Chi_Minh') {
        throw new Error('timeZone did not pass through');
      }
      if (tree.props.locale !== 'vi-VN') throw new Error('locale did not pass through');
    },
  },
  {
    label: 'DateTimePicker without a timeZone is a client component too',
    file: '../dist/index.js',
    exportName: 'DateTimePicker',
    clients: [
      {
        file: '../dist/components/date-time-picker/DateTimePicker.js',
        exportName: 'DateTimePicker',
      },
    ],
    element: (C) =>
      createElement(C, { name: 'at', defaultValue: '2026-11-14T07:30:00.000Z', locale: 'vi-VN' }),
    expect: { type: { client: 'DateTimePicker' } },
    check: (tree) => {
      if (tree.props.name !== 'at') throw new Error('name did not pass through');
      if (tree.props.defaultValue !== '2026-11-14T07:30:00.000Z') {
        throw new Error('defaultValue did not pass through');
      }
      if ('timeZone' in tree.props) throw new Error('a timeZone that was not given came through');
    },
  },
  // The DateRangePicker is a client component; dateRangePresets is pure and runs in a server module,
  // and the ranges it works out cross to the client as plain strings.
  {
    label:
      'DateRangePicker is a client component; dateRangePresets runs in a server module, and its ranges cross as plain values',
    file: '../dist/index.js',
    exportName: 'DateRangePicker',
    clients: [
      {
        file: '../dist/components/date-range-picker/DateRangePicker.js',
        exportName: 'DateRangePicker',
      },
    ],
    element: async (C) => {
      const { dateRangePresets } = await import(new URL('../dist/index.js', import.meta.url));
      const presets = dateRangePresets()
        .slice(0, 2)
        .map((p) => ({ label: p.label, value: p.value('2026-11-14', { weekStartsOn: 1 }) }));
      return createElement(C, {
        startName: 'from',
        endName: 'to',
        defaultValue: ['2026-11-01', '2026-11-30'],
        locale: 'vi-VN',
        presets,
      });
    },
    expect: { type: { client: 'DateRangePicker' } },
    check: (tree) => {
      if (tree.props.startName !== 'from') throw new Error('startName did not pass through');
      if (tree.props.endName !== 'to') throw new Error('endName did not pass through');
      if (
        JSON.stringify(tree.props.defaultValue) !== JSON.stringify(['2026-11-01', '2026-11-30'])
      ) {
        throw new Error('defaultValue did not pass through');
      }
      const expected = [
        { label: 'Today', value: ['2026-11-14', '2026-11-14'] },
        { label: 'Yesterday', value: ['2026-11-13', '2026-11-13'] },
      ];
      if (JSON.stringify(tree.props.presets) !== JSON.stringify(expected)) {
        throw new Error('presets did not cross as plain values');
      }
    },
  },
  {
    label:
      'MonthPicker is a client component: a Server Component that renders it hands it to the client',
    file: '../dist/index.js',
    exportName: 'MonthPicker',
    clients: [
      {
        file: '../dist/components/month-picker/MonthPicker.js',
        exportName: 'MonthPicker',
      },
    ],
    element: (C) => createElement(C, { name: 'period', defaultValue: '2026-10', locale: 'vi-VN' }),
    expect: { type: { client: 'MonthPicker' } },
    check: (tree) => {
      if (tree.props.name !== 'period') throw new Error('name did not pass through');
      if (tree.props.defaultValue !== '2026-10')
        throw new Error('defaultValue did not pass through');
      if (tree.props.locale !== 'vi-VN') throw new Error('locale did not pass through');
    },
  },
  {
    label: 'dateRangePresets is server-safe: a server module calls it from the package root',
    file: '../dist/components/surface/Surface.js',
    exportName: 'Surface',
    element: async (C) => {
      const { dateRangePresets } = await import(new URL('../dist/index.js', import.meta.url));
      const labels = dateRangePresets({ thisMonth: 'Tháng này' })
        .map((p) => p.label)
        .join('|');
      return createElement(C, null, labels);
    },
    expect: { type: 'div', className: 'flg-surface' },
    check: (tree) => {
      if (!String(tree.props.children).includes('Tháng này')) {
        throw new Error('the label given to dateRangePresets did not reach the element');
      }
    },
  },
  {
    label: 'Divider',
    file: '../dist/components/divider/Divider.js',
    exportName: 'Divider',
    element: (C) => createElement(C, null),
    expect: { type: 'hr', className: 'flg-divider' },
  },
  {
    label: 'Divider vertical',
    file: '../dist/components/divider/Divider.js',
    exportName: 'Divider',
    element: (C) => createElement(C, { orientation: 'vertical' }),
    expect: { type: 'div', className: 'flg-divider' },
  },
  {
    label: 'Card',
    file: '../dist/components/card/Card.js',
    exportName: 'Card',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'div', className: 'flg-surface flg-card' },
  },
  {
    label: 'CardHeader',
    file: '../dist/components/card/Card.js',
    exportName: 'CardHeader',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'div', className: 'flg-card-header' },
  },
  {
    label: 'CardTitle asChild',
    file: '../dist/components/card/Card.js',
    exportName: 'CardTitle',
    element: (C) => createElement(C, { asChild: true }, createElement('h2', null, 'x')),
    expect: { type: 'h2', className: 'flg-card-title' },
  },
  {
    label: 'CardDescription',
    file: '../dist/components/card/Card.js',
    exportName: 'CardDescription',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'p', className: 'flg-card-description' },
  },
  {
    label: 'CardContent',
    file: '../dist/components/card/Card.js',
    exportName: 'CardContent',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'div', className: 'flg-card-content' },
  },
  {
    label: 'CardFooter',
    file: '../dist/components/card/Card.js',
    exportName: 'CardFooter',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'div', className: 'flg-card-footer' },
  },
  {
    label: 'Breadcrumb with a link, a link asChild and the page',
    file: '../dist/components/breadcrumb/Breadcrumb.js',
    exportName: 'Breadcrumb',
    element: async (C) => {
      const { BreadcrumbLink, BreadcrumbPage } = await import(
        new URL('../dist/components/breadcrumb/Breadcrumb.js', import.meta.url)
      );
      return createElement(
        C,
        null,
        createElement(BreadcrumbLink, { href: '/' }, 'Home'),
        createElement(BreadcrumbLink, { asChild: true }, createElement('a', { href: '/p' }, 'P')),
        createElement(BreadcrumbPage, null, 'Here'),
      );
    },
    expect: { type: 'nav', className: 'flg-breadcrumb' },
  },
  {
    label: 'BreadcrumbLink',
    file: '../dist/components/breadcrumb/Breadcrumb.js',
    exportName: 'BreadcrumbLink',
    element: (C) => createElement(C, { href: '/' }, 'x'),
    expect: { type: 'a', className: 'flg-breadcrumb-link' },
  },
  {
    label: 'BreadcrumbPage',
    file: '../dist/components/breadcrumb/Breadcrumb.js',
    exportName: 'BreadcrumbPage',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'span', className: 'flg-breadcrumb-page' },
  },
  {
    label: 'Alert without onDismiss',
    file: '../dist/components/alert/Alert.js',
    exportName: 'Alert',
    element: (C) => createElement(C, { status: 'warning', variant: 'tinted' }, 'x'),
    expect: { type: 'div', className: 'flg-alert' },
  },
  {
    label: 'AlertTitle asChild',
    file: '../dist/components/alert/Alert.js',
    exportName: 'AlertTitle',
    element: (C) => createElement(C, { asChild: true }, createElement('h2', null, 'x')),
    expect: { type: 'h2', className: 'flg-alert-title' },
  },
  {
    label: 'AlertDescription',
    file: '../dist/components/alert/Alert.js',
    exportName: 'AlertDescription',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'div', className: 'flg-alert-description' },
  },
  {
    label: 'AlertActions',
    file: '../dist/components/alert/Alert.js',
    exportName: 'AlertActions',
    element: (C) => createElement(C, null, 'x'),
    expect: { type: 'div', className: 'flg-alert-actions' },
  },
  // The brand goes into a layout that is a Server Component, so it must render without a hook.
  {
    label: 'AppShellBrand with href',
    file: '../dist/components/app-shell/AppShellBrand.js',
    exportName: 'AppShellBrand',
    element: (C) => createElement(C, { name: 'Lumen', logo: 'L', href: '/' }),
    expect: { type: 'a', className: 'flg-app-shell-brand' },
  },
  {
    label: 'AppShellBrand without href',
    file: '../dist/components/app-shell/AppShellBrand.js',
    exportName: 'AppShellBrand',
    element: (C) => createElement(C, { name: 'Lumen' }),
    expect: { type: 'span', className: 'flg-app-shell-brand' },
  },
  {
    label: 'AppShellBrand asChild',
    file: '../dist/components/app-shell/AppShellBrand.js',
    exportName: 'AppShellBrand',
    element: (C) =>
      createElement(C, { name: 'Lumen', asChild: true }, createElement('a', { href: '/home' })),
    expect: { type: 'a', className: 'flg-app-shell-brand' },
  },
  // The script of the theme goes into the <head> of a layout that is a Server Component. It has no class:
  // the check looks at the tag, the nonce and the source it renders.
  ...[
    ['with the default key', {}, undefined, '("flg-theme")'],
    [
      'with a storageKey and a nonce',
      { storageKey: 'my-key', nonce: 'n0nce' },
      'n0nce',
      '("my-key")',
    ],
  ].map(([what, props, nonce, call]) => ({
    label: `ThemeScript ${what}`,
    file: '../dist/components/theme-switch/ThemeScript.js',
    exportName: 'ThemeScript',
    element: (C) => createElement(C, props),
    expect: { type: 'script', className: undefined },
    check: (tree) => {
      const source = tree.props.dangerouslySetInnerHTML?.__html;
      if (tree.props.nonce !== nonce) throw new Error(`nonce is ${tree.props.nonce}`);
      if (typeof source !== 'string' || !source.endsWith(call)) {
        throw new Error(`the source does not end with ${call}`);
      }
    },
  })),
  ...['rect', 'circle', 'text'].map((shape) => ({
    label: `Skeleton ${shape}`,
    file: '../dist/components/skeleton/Skeleton.js',
    exportName: 'Skeleton',
    element: (C) => createElement(C, { shape, variant: 'shimmer' }),
    expect: { type: 'span', className: 'flg-skeleton' },
  })),
  {
    label: 'SkeletonText',
    file: '../dist/components/skeleton/Skeleton.js',
    exportName: 'SkeletonText',
    element: (C) => createElement(C, { lines: 2 }),
    expect: { type: 'span', className: 'flg-skeleton-text' },
  },
  // A Stepper that only shows (no onValueChange): the Steps are read from its children without being
  // rendered, which is what lets it run in a Server Component.
  ...['circles', 'compact', 'bars'].map((variant) => ({
    label: `Stepper ${variant}, display only`,
    file: '../dist/components/stepper/Stepper.js',
    exportName: 'Stepper',
    element: async (C) => {
      const { Step } = await import(
        new URL('../dist/components/stepper/Stepper.js', import.meta.url)
      );
      return createElement(
        C,
        { value: 1, variant },
        createElement(Step, { title: 'Cart', description: '3 items' }),
        createElement(Step, { title: 'Delivery', status: 'error' }),
        createElement(Step, { title: 'Payment' }),
      );
    },
    expect: { type: 'ol', className: 'flg-stepper' },
  })),
  // A List with a link row and a static row. Its `<ul>` is drawn by the client component `MovingList`,
  // which slides the rows when they change: the probe checks that the reference is there, with the
  // props. The rows inside it are rendered as React would, so a hook or a context in one fails here;
  // `renderLink` runs on the server too.
  {
    label: 'List with a link row and a static row',
    file: '../dist/components/list/List.js',
    exportName: 'List',
    element: async (C) => {
      const { ListItem } = await import(
        new URL('../dist/components/list/List.js', import.meta.url)
      );
      return createElement(
        C,
        null,
        createElement(ListItem, { title: 'Profile', href: '/profile', current: true }),
        createElement(ListItem, { title: 'Ada', description: 'ada@example.com', end: 'Admin' }),
      );
    },
    clients: [{ file: '../dist/internal/moving-list.js', exportName: 'MovingList' }],
    expect: { type: { client: 'MovingList' }, className: 'flg-list flg-surface' },
    check: (tree) => {
      if (tree.props.role !== 'list') throw new Error(`role: ${tree.props.role}`);
      if (tree.props['data-variant'] !== 'inset')
        throw new Error('data-variant did not pass through');
      const rows = renderTree(tree.props.children);
      const types = rows.map((row) => `${row.type}.${row.props.className}`).join(' ');
      if (types !== 'li.flg-list-item li.flg-list-item') throw new Error(`the rows are ${types}`);
      const link = findNode(rows[0], (n) => n.type === 'a');
      if (link?.props.href !== '/profile')
        throw new Error('the link of the first row is not there');
    },
  },
  {
    label: 'List cards with renderLink',
    file: '../dist/components/list/List.js',
    exportName: 'List',
    element: async (C) => {
      const { ListItem } = await import(
        new URL('../dist/components/list/List.js', import.meta.url)
      );
      return createElement(
        C,
        { variant: 'cards', size: 'sm' },
        createElement(ListItem, {
          title: 'Profile',
          href: '/profile',
          renderLink: (props) => createElement('a', { ...props, 'data-router': '' }),
        }),
      );
    },
    clients: [{ file: '../dist/internal/moving-list.js', exportName: 'MovingList' }],
    expect: { type: { client: 'MovingList' }, className: 'flg-list' },
    check: (tree) => {
      const row = renderTree(tree.props.children);
      if (row.type !== 'li') throw new Error(`the row is ${String(row.type)}`);
      const link = findNode(row, (n) => n.type === 'a');
      if (link?.props['data-router'] !== '')
        throw new Error('renderLink did not run on the server');
    },
  },
  // Stat has no hook and no 'use client'. It hands the client StatNumber and Progress plain props:
  // valueText is a string, getValueText never appears. renderLink and a function deltaFormat run here,
  // on the server.
  {
    label:
      'Stat with format, suffix, delta, trend, href with renderLink and a progress with valueText hands StatNumber and Progress plain props',
    file: '../dist/components/stat/Stat.js',
    exportName: 'Stat',
    clients: [
      { file: '../dist/components/stat/StatNumber.js', exportName: 'StatNumber' },
      { file: '../dist/components/progress/Progress.js', exportName: 'Progress' },
    ],
    element: (C) =>
      createElement(C, {
        label: 'Revenue',
        value: 1280000000,
        locale: 'vi-VN',
        format: { style: 'currency', currency: 'VND', notation: 'compact' },
        suffix: '/ 2 tỷ ₫',
        delta: 0.125,
        trend: [1, 3, 2],
        href: '/revenue',
        renderLink: (p) => createElement('a', { ...p, 'data-router': '' }),
        progress: { value: 9, max: 12, valueText: 'còn 75%' },
      }),
    expect: { type: 'div', className: 'flg-stat flg-surface' },
    check: (tree) => {
      const number = findNode(tree, (n) => n.type?.name === 'StatNumber');
      const wanted = {
        value: 1280000000,
        format: { style: 'currency', currency: 'VND', notation: 'compact' },
        locale: 'vi-VN',
        noValue: '\u2014',
        suffix: '/ 2 tỷ ₫',
      };
      if (JSON.stringify(number?.props) !== JSON.stringify(wanted)) {
        throw new Error(`StatNumber was handed ${JSON.stringify(number?.props)}`);
      }
      const bar = findNode(tree, (n) => n.type?.name === 'Progress');
      if (!bar) throw new Error('the client reference of Progress was not returned');
      const p = bar.props;
      if (p.valueText !== 'còn 75%') throw new Error('valueText did not pass through');
      if (p.locale !== 'vi-VN') throw new Error('locale did not pass through');
      if (p['aria-label'] !== 'Revenue') throw new Error('the bar is not named by the label');
      if (p.variant !== 'thin') throw new Error('the bar is not thin');
      if ('getValueText' in p) throw new Error('getValueText was handed to a client component');
      if (!findNode(tree, (n) => n.props?.['data-router'] === '')) {
        throw new Error('renderLink was not used');
      }
      if (!findNode(tree, (n) => n.type === 'polyline')) throw new Error('no trend line');
    },
  },
  {
    label: 'Stat loading keeps the link and shows skeletons',
    file: '../dist/components/stat/Stat.js',
    exportName: 'Stat',
    clients: [
      { file: '../dist/components/stat/StatNumber.js', exportName: 'StatNumber' },
      { file: '../dist/components/progress/Progress.js', exportName: 'Progress' },
    ],
    element: (C) =>
      createElement(C, { label: 'Revenue', value: 1, href: '/revenue', loading: true }),
    expect: { type: 'div', className: 'flg-stat flg-surface' },
    check: (tree) => {
      const shapes = [];
      const collect = (n) => {
        if (n === null || typeof n !== 'object') return;
        if (Array.isArray(n)) return n.forEach(collect);
        if (n.props?.className === 'flg-skeleton') shapes.push(n.props['data-shape']);
        collect(n.props?.children);
      };
      collect(tree);
      if (shapes.join() !== 'rect,text') throw new Error(`skeletons: ${shapes.join() || 'none'}`);
      const link = findNode(tree, (n) => n.type === 'a');
      if (!link || link.props.href !== '/revenue') throw new Error('the link is gone');
      if (findNode(tree, (n) => n.type === 'polyline' || typeof n.type !== 'string')) {
        throw new Error('a line or a client reference while loading');
      }
    },
  },
  // EmptyState has no hook and no 'use client'; both variants are written on the server.
  ...['disc', 'row'].map((variant) => ({
    label: `EmptyState ${variant} with headingLevel 4`,
    file: '../dist/components/empty-state/EmptyState.js',
    exportName: 'EmptyState',
    element: (C) =>
      createElement(C, {
        variant,
        title: 'Nothing yet',
        description: 'd',
        actions: createElement('a', { href: '/new' }, 'New'),
        headingLevel: 4,
      }),
    expect: { type: 'div', className: 'flg-empty-state' },
    check: (tree) => {
      if (!findNode(tree, (node) => node.type === 'h4')) throw new Error('the title is not an h4');
    },
  })),
  {
    label: 'Rating is a client component: a Server Component hands it its props',
    file: '../dist/index.js',
    exportName: 'Rating',
    clients: [{ file: '../dist/components/rating/Rating.js', exportName: 'Rating' }],
    element: (C) => createElement(C, { readOnly: true, value: 4.3, name: 'avg' }),
    expect: { type: { client: 'Rating' } },
    check: (tree) => {
      if (tree.props.value !== 4.3) throw new Error(`value: ${tree.props.value}`);
    },
  },
  {
    label:
      'DescriptionList and DescriptionItem are client components a Server Component writes straight',
    file: '../dist/index.js',
    exportName: 'DescriptionList',
    clients: [
      {
        file: '../dist/components/description-list/DescriptionList.js',
        exportName: 'DescriptionList',
      },
      {
        file: '../dist/components/description-list/DescriptionList.js',
        exportName: 'DescriptionItem',
      },
    ],
    element: async (C) => {
      const { DescriptionItem } = await import(new URL('../dist/index.js', import.meta.url));
      return createElement(
        C,
        { columns: 2 },
        createElement(DescriptionItem, { label: 'Email' }, 'thuha@lumen.vn'),
      );
    },
    expect: { type: { client: 'DescriptionList' } },
    check: (tree) => {
      const item = findNode(
        tree.props.children,
        (n) => n.type?.name === 'DescriptionItem' && n.props.label === 'Email',
      );
      if (!item) throw new Error('the DescriptionItem did not come through as a client reference');
    },
  },
  {
    label: 'InlineEdit is a client component: a Server Component hands it serializable props',
    file: '../dist/index.js',
    exportName: 'InlineEdit',
    clients: [{ file: '../dist/components/inline-edit/InlineEdit.js', exportName: 'InlineEdit' }],
    element: (C) => createElement(C, { value: 'a@b.vn', 'aria-label': 'Email', readOnly: true }),
    expect: { type: { client: 'InlineEdit' } },
    check: (tree) => {
      if (tree.props.value !== 'a@b.vn') throw new Error(`value: ${tree.props.value}`);
    },
  },
  {
    label: 'Timeline and TimelineItem are client components a Server Component writes straight',
    file: '../dist/index.js',
    exportName: 'Timeline',
    clients: [
      { file: '../dist/components/timeline/Timeline.js', exportName: 'Timeline' },
      { file: '../dist/components/timeline/Timeline.js', exportName: 'TimelineItem' },
    ],
    element: async (C) => {
      const { TimelineItem } = await import(new URL('../dist/index.js', import.meta.url));
      return createElement(
        C,
        {
          groupBy: 'day',
          now: '2026-11-14T12:00:00+07:00',
          timeZone: 'Asia/Ho_Chi_Minh',
          locale: 'vi-VN',
        },
        createElement(TimelineItem, { title: 'Cuộc gọi', time: '2026-11-14T09:15:00+07:00' }),
      );
    },
    expect: { type: { client: 'Timeline' } },
    check: (tree) => {
      const item = findNode(
        tree.props.children,
        (n) => n.type?.name === 'TimelineItem' && n.props.time === '2026-11-14T09:15:00+07:00',
      );
      if (!item) throw new Error('the TimelineItem did not come through as a client reference');
      if (tree.props.timeZone !== 'Asia/Ho_Chi_Minh') {
        throw new Error(`timeZone: ${tree.props.timeZone}`);
      }
    },
  },
  {
    label:
      'Kanban, KanbanColumn and KanbanCard are client components a Server Component writes straight, read-only',
    file: '../dist/index.js',
    exportName: 'Kanban',
    clients: [
      { file: '../dist/components/kanban/Kanban.js', exportName: 'Kanban' },
      { file: '../dist/components/kanban/Kanban.js', exportName: 'KanbanColumn' },
      { file: '../dist/components/kanban/Kanban.js', exportName: 'KanbanCard' },
    ],
    element: async (C) => {
      const { KanbanColumn, KanbanCard } = await import(
        new URL('../dist/index.js', import.meta.url)
      );
      return createElement(
        C,
        { 'aria-label': 'Pipeline', locale: 'vi-VN', headingLevel: 2 },
        createElement(
          KanbanColumn,
          {
            value: 'won',
            title: 'Chốt thắng',
            tone: 'success',
            summary: '245 tr ₫',
            collapsible: true,
          },
          createElement(KanbanCard, {
            value: 7,
            title: 'Hệ thống chấm công',
            href: '/deals/7',
            current: true,
            locked: true,
            description: 'Siêu thị Mai Linh',
            meta: createElement('strong', null, '150.000.000 ₫'),
          }),
        ),
        createElement(KanbanColumn, {
          value: 'lost',
          title: 'Chốt thua',
          collapsible: true,
          defaultCollapsed: true,
        }),
      );
    },
    expect: { type: { client: 'Kanban' } },
    check: (tree) => {
      const card = findNode(
        tree.props.children,
        (n) =>
          n.type?.name === 'KanbanCard' &&
          n.props.href === '/deals/7' &&
          n.props.current === true &&
          n.props.locked === true,
      );
      if (!card) throw new Error('the KanbanCard did not come through as a client reference');
      const lost = findNode(
        tree.props.children,
        (n) =>
          n.type?.name === 'KanbanColumn' &&
          n.props.value === 'lost' &&
          n.props.defaultCollapsed === true,
      );
      if (!lost) throw new Error('the KanbanColumn did not come through as a client reference');
      if (tree.props.locale !== 'vi-VN') throw new Error(`locale: ${tree.props.locale}`);
    },
  },
  // The parts of a table that take no hook. The Table itself is a client component, so a table built
  // in a Server Component puts these inside it; they are rendered here as React would, so a hook or
  // a context in any of them fails. A sort without `onSort` is the form a server can write.
  ...[
    ['TableHeader', 'thead', 'flg-table-header'],
    ['TableBody', 'tbody', 'flg-table-body'],
    ['TableFooter', 'tfoot', 'flg-table-footer'],
  ].map(([exportName, type, className]) => ({
    label: exportName,
    file: '../dist/components/table/table-parts.js',
    exportName,
    element: async (C) => {
      const { TableRow } = await import(
        new URL('../dist/components/table/table-parts.js', import.meta.url)
      );
      return createElement(C, null, createElement(TableRow, null));
    },
    expect: { type, className },
  })),
  {
    label: 'TableRow selected',
    file: '../dist/components/table/table-parts.js',
    exportName: 'TableRow',
    element: (C) => createElement(C, { selected: true }),
    expect: { type: 'tr', className: 'flg-table-row' },
  },
  {
    label: 'TableHead with a sort and no onSort',
    file: '../dist/components/table/table-parts.js',
    exportName: 'TableHead',
    element: (C) => createElement(C, { sort: 'descending', align: 'end' }, 'Total'),
    expect: { type: 'th', className: 'flg-table-head' },
  },
  {
    label: 'TableCell',
    file: '../dist/components/table/table-parts.js',
    exportName: 'TableCell',
    element: (C) => createElement(C, { align: 'end' }, 'x'),
    expect: { type: 'td', className: 'flg-table-cell' },
  },
];

let failed = 0;
for (const c of CASES) {
  try {
    const mod = await import(new URL(c.file, import.meta.url));
    const clients = new Map();
    for (const { file, exportName } of c.clients ?? []) {
      clients.set(exportName, (await import(new URL(file, import.meta.url)))[exportName]);
    }
    const tree = renderTree(await c.element(mod[c.exportName]), new Set(clients.values()));
    const expectedType =
      typeof c.expect.type === 'object' ? clients.get(c.expect.type.client) : c.expect.type;
    if (tree.type !== expectedType || tree.props.className !== c.expect.className) {
      throw new Error(
        `expected <${c.expect.type?.client ?? c.expect.type} class="${c.expect.className}">, got <${typeof tree.type === 'string' ? tree.type : 'another component'} class="${tree.props.className}">`,
      );
    }
    c.check?.(tree);
    console.log(`ok   ${c.label}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${c.label}: ${error instanceof Error ? error.message : String(error)}`);
  }
}
if (failed > 0) process.exit(1);
