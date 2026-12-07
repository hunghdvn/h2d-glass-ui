import type { HTMLAttributes, ReactElement, ReactNode } from 'react';
import { describe, expectTypeOf, it, test } from 'vitest';
import { InlineEdit as InlineEditFromRoot } from '../../index';
import type {
  InlineEditEditorProps as RootInlineEditEditorProps,
  InlineEditLabels as RootInlineEditLabels,
  InlineEditProps as RootInlineEditProps,
} from '../../index';
import { InlineEdit } from './InlineEdit';
import type { InlineEditEditorProps, InlineEditLabels, InlineEditProps } from './InlineEdit';

describe('InlineEdit types', () => {
  it('reads the type of the value from value', () => {
    // Called as a function, only to let the compiler infer `T` from `value`.
    const count = InlineEdit({
      value: 3,
      'aria-label': 'Children',
      onSave: (n) => {
        expectTypeOf(n).toEqualTypeOf<number>();
      },
    });
    expectTypeOf(count).toEqualTypeOf<ReactElement | null>();
    InlineEdit({
      value: ['a'],
      onSave: (tags) => {
        expectTypeOf(tags).toEqualTypeOf<string[]>();
      },
    });
    InlineEdit({
      value: 3,
      onSave: () => {},
      validate: (n) => {
        expectTypeOf(n).toEqualTypeOf<number>();
        return undefined;
      },
      display: (n) => {
        expectTypeOf(n).toEqualTypeOf<number>();
        return n;
      },
      editor: (props) => {
        expectTypeOf(props).toEqualTypeOf<InlineEditEditorProps<number>>();
        expectTypeOf(props.commit).toEqualTypeOf<(value?: number) => void>();
        expectTypeOf(props.onValueChange).toEqualTypeOf<(value: number) => void>();
        return null;
      },
    });
  });

  it('types the props of an editor function', () => {
    expectTypeOf<InlineEditEditorProps<number>>().toEqualTypeOf<{
      value: number;
      onValueChange: (value: number) => void;
      commit: (value?: number) => void;
      cancel: () => void;
      invalid: boolean;
      disabled: boolean;
      autoFocus: true;
      size: 'sm';
      'aria-labelledby'?: string;
      'aria-describedby': string;
    }>();
    expectTypeOf<InlineEditEditorProps<number>>().not.toHaveProperty('aria-label');
  });

  it('types the props, a string value by default', () => {
    expectTypeOf<InlineEditProps>().toBeObject();
    expectTypeOf<InlineEditProps['value']>().toEqualTypeOf<string>();
    expectTypeOf<InlineEditProps['onSave']>().toEqualTypeOf<
      (next: string) => void | Promise<void>
    >();
    expectTypeOf<InlineEditProps['placeholder']>().toEqualTypeOf<ReactNode>();
    expectTypeOf<InlineEditProps['labels']>().toEqualTypeOf<
      Partial<InlineEditLabels> | undefined
    >();
    expectTypeOf<InlineEditProps>().toExtend<
      Omit<HTMLAttributes<HTMLDivElement>, 'children' | 'defaultValue' | 'onChange' | 'placeholder'>
    >();
  });

  it('types the labels', () => {
    expectTypeOf<Parameters<InlineEditLabels['hint']>[0]>().toEqualTypeOf<{
      save: ReactNode;
      cancel: ReactNode;
    }>();
    expectTypeOf<ReturnType<InlineEditLabels['hint']>>().toEqualTypeOf<ReactNode>();
    expectTypeOf<InlineEditLabels['edit']>().toEqualTypeOf<string>();
    expectTypeOf<InlineEditLabels['saving']>().toEqualTypeOf<string>();
    expectTypeOf<InlineEditLabels['saved']>().toEqualTypeOf<string>();
    expectTypeOf<InlineEditLabels['saveFailed']>().toEqualTypeOf<string>();
    expectTypeOf<InlineEditLabels['empty']>().toEqualTypeOf<string>();
  });

  it('refuses an onSave of another type, an editor it does not have and a placeholder function', () => {
    // @ts-expect-error onSave takes the type of value
    InlineEdit({ value: 3, onSave: (s: string) => void s });
    // @ts-expect-error editor is 'text', 'textarea' or a function
    const select: InlineEditProps = { value: 'a', onSave: () => {}, editor: 'select' };
    // @ts-expect-error placeholder is a node, not a function
    const invite: InlineEditProps = { value: 'a', onSave: () => {}, placeholder: () => 'Add' };
    void [select, invite];
  });

  test('the package root exports the component and its types', () => {
    expectTypeOf(InlineEdit).toEqualTypeOf(InlineEditFromRoot);
    expectTypeOf<RootInlineEditProps<number>>().toEqualTypeOf<InlineEditProps<number>>();
    expectTypeOf<RootInlineEditLabels>().toEqualTypeOf<InlineEditLabels>();
    expectTypeOf<RootInlineEditEditorProps<string>>().toEqualTypeOf<
      InlineEditEditorProps<string>
    >();
  });
});
