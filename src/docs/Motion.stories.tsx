import type { Meta, StoryObj } from '@storybook/react-vite';
import { expect, waitFor } from 'storybook/test';
import { restoreEmulatedMedia } from '../../.storybook/emulated-media';
import { Progress } from '../components/progress/Progress';

// What the two attributes of motion do to the tokens (spec phase 10 §3.2). `no-visual`: nothing here
// is a look, the stories read the values that the components and their scripts read.
const meta = {
  title: 'Foundation/Motion',
  tags: ['no-visual'],
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;

const token = (element: Element, name: string) =>
  getComputedStyle(element).getPropertyValue(`--flg-${name}`).trim();

/** No attribute is `soft`; an attribute decides for its element and all inside it, the nearest first. */
export const Levels: Story = {
  render: () => (
    <div style={{ display: 'flex', gap: 16 }}>
      <div data-testid="none">No attribute</div>
      <div data-testid="lively" data-flg-motion="lively">
        Lively
        <div data-testid="soft-in-lively" data-flg-motion="soft">
          Soft inside lively
        </div>
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    for (const [id, duration, scale] of [
      ['none', '300ms', '0.965'],
      ['lively', '520ms', '0.92'],
      ['soft-in-lively', '300ms', '0.965'],
    ] as const) {
      const frame = canvas.getByTestId(id);
      await expect(token(frame, 'duration-normal')).toBe(duration);
      await expect(token(frame, 'press-scale')).toBe(scale);
    }
  },
};

/**
 * `prefers-reduced-motion: reduce` stops every level and the sliding of an indeterminate Progress;
 * `data-flg-motion-always` on `<html>` brings both back.
 */
export const AlwaysOn: Story = {
  render: () => (
    <div style={{ width: 240 }}>
      <div data-testid="soft">
        <Progress aria-label="Upload" />
      </div>
      <div data-testid="lively" data-flg-motion="lively">
        Lively
      </div>
    </div>
  ),
  play: async ({ canvas }) => {
    const { cdp, server } = await import('vitest/browser');
    if (server.browser !== 'chromium') {
      console.info('AlwaysOn: reduced motion can only be emulated in Chromium.');
      return;
    }
    const soft = canvas.getByTestId('soft');
    const lively = canvas.getByTestId('lively');
    const fill = soft.querySelector('.flg-progress-fill')!;
    const page = document.documentElement;
    const session = cdp();
    await session.send('Emulation.setEmulatedMedia', {
      features: [{ name: 'prefers-reduced-motion', value: 'reduce' }],
    });
    try {
      await waitFor(() =>
        expect(matchMedia('(prefers-reduced-motion: reduce)').matches).toBe(true),
      );
      await expect(token(soft, 'duration-normal')).toBe('0ms');
      await expect(token(lively, 'duration-normal')).toBe('0ms');
      await expect(fill.getAnimations()).toHaveLength(0);

      page.setAttribute('data-flg-motion-always', '');
      await expect(token(soft, 'duration-normal')).toBe('300ms');
      await expect(token(lively, 'duration-normal')).toBe('520ms');
      await expect(fill.getAnimations()).toHaveLength(1);
    } finally {
      page.removeAttribute('data-flg-motion-always');
      await restoreEmulatedMedia(session);
    }
  },
};
