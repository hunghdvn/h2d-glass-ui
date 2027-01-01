import type { Decorator, Preview } from '@storybook/react-vite';
import { configure } from 'storybook/test';
import '../src/styles/index.css';
import '../src/styles/generated/simulate.css';
import { referenceBackgrounds } from '../src/styles/theme/values';
import './stage.css';
import './docs.css';

// The copy of an overlay that fades (src/internal/leaving.ts) says for a moment what the closed one
// said. A query by text would find it, as nothing hides it from one: a query by role already passes
// it by, since it is `aria-hidden`. `script, style` is the default of the library.
configure({ defaultIgnore: 'script, style, [data-flg-leaving], [data-flg-leaving] *' });

/** The stage a story asks for; anything else is the default stage. */
const stageOf = (stage: unknown) => (stage === 'viewport' || stage === 'page' ? stage : undefined);

const withStage: Decorator = (Story, context) => {
  const theme = context.globals.theme === 'dark' ? 'dark' : 'light';
  const backdrop = String(context.globals.backdrop ?? 'mockup');
  const simulate = context.globals.simulate;
  return (
    <div
      data-testid="flg-stage"
      className="flg-stage"
      data-flg-theme={theme}
      data-flg-simulate={
        simulate === 'solid' || simulate === 'contrast-more' ? simulate : undefined
      }
      data-backdrop={backdrop === 'mockup' ? 'mockup' : 'solid'}
      data-stage={stageOf(context.parameters.stage)}
      style={backdrop === 'mockup' ? undefined : { background: `#${backdrop}` }}
    >
      <Story />
    </div>
  );
};

// The level of motion that was last written to <html>. It goes there and not on the stage, because
// `data-flg-motion-always` has a meaning on <html> alone.
let appliedMotion = 'system';

/**
 * Writes the two attributes of motion when the toolbar changes, and only then: a story that sets one
 * on <html> itself keeps it from one render to the next.
 */
const withMotion: Decorator = (Story, context) => {
  const motion = String(context.globals.motion ?? 'system');
  if (motion !== appliedMotion) {
    appliedMotion = motion;
    const page = document.documentElement;
    if (motion === 'system') {
      page.removeAttribute('data-flg-motion');
      page.removeAttribute('data-flg-motion-always');
    } else {
      page.setAttribute('data-flg-motion', motion);
      page.setAttribute('data-flg-motion-always', '');
    }
  }
  return <Story />;
};

const backdropItems = [
  { value: 'mockup', title: 'Mockup backdrop' },
  ...(['light', 'dark'] as const).flatMap((theme) =>
    referenceBackgrounds[theme].map((hex) => ({
      value: hex.slice(1),
      title: `${theme} reference ${hex}`,
    })),
  ),
];

const preview: Preview = {
  decorators: [withStage, withMotion],
  tags: ['autodocs'],
  globalTypes: {
    theme: {
      description: 'Color theme',
      toolbar: {
        title: 'Theme',
        icon: 'contrast',
        items: [
          { value: 'light', title: 'Light' },
          { value: 'dark', title: 'Dark' },
        ],
        dynamicTitle: true,
      },
    },
    backdrop: {
      description: 'What sits behind the glass',
      toolbar: { title: 'Backdrop', icon: 'photo', items: backdropItems, dynamicTitle: true },
    },
    simulate: {
      description: 'Simulate a fallback mode',
      toolbar: {
        title: 'Simulate',
        icon: 'accessibility',
        items: [
          { value: 'none', title: 'No simulation' },
          { value: 'solid', title: 'Solid (no blur / reduced transparency)' },
          { value: 'contrast-more', title: 'Contrast: more' },
        ],
        dynamicTitle: true,
      },
    },
    motion: {
      description: 'Level of motion, also for a device that asks for less of it',
      toolbar: {
        title: 'Motion',
        icon: 'lightning',
        items: [
          { value: 'system', title: 'As the device asks' },
          { value: 'soft', title: 'Always on: soft' },
          { value: 'lively', title: 'Always on: lively' },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: { theme: 'light', backdrop: 'mockup', simulate: 'none', motion: 'system' },
  parameters: {
    layout: 'fullscreen',
    a11y: {
      test: 'error',
      // Text that fades out is not measured for contrast (spec phase 10 §4): it goes in a moment.
      context: { exclude: ['[data-flg-leaving]'] },
      // Stories render components, not pages, so the page-landmark rule does not apply.
      config: { rules: [{ id: 'region', enabled: false }] },
    },
    options: {
      // The guides come first, so the site opens on Getting started; the other groups keep the
      // order they had.
      storySort: {
        order: [
          'Docs',
          ['Getting started', 'Theming', 'Motion', 'Accessibility'],
          'Components',
          'Foundation',
          'Examples',
        ],
      },
    },
  },
};

export default preview;
