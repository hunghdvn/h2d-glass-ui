import { clsx } from 'clsx';
import { forwardRef } from 'react';
import type { HTMLAttributes, ReactNode } from 'react';
import { dataAttr } from '../../internal/data-attr';
import { hasContent } from '../../internal/has-content';
import { InboxIcon } from '../../internal/icons';
import { devWarn } from '../../internal/warn';

export type EmptyStateVariant = 'disc' | 'row';

export type EmptyStateProps = Omit<HTMLAttributes<HTMLDivElement>, 'title'> & {
  title: ReactNode;
  description?: ReactNode;
  /** Default an inbox; `false` or `null` leaves the icon out. */
  icon?: ReactNode | false;
  /** The app's own buttons. */
  actions?: ReactNode;
  size?: 'sm' | 'md' | 'lg';
  tone?: 'neutral' | 'danger';
  variant?: EmptyStateVariant;
  /** The level of the title. Default 3; 4 inside a Card that has a `CardTitle`. */
  headingLevel?: 2 | 3 | 4 | 5 | 6;
};

const HEADINGS = { 2: 'h2', 3: 'h3', 4: 'h4', 5: 'h5', 6: 'h6' } as const;

/**
 * What a block says when it has nothing to show: an icon, a title, a line of why and the buttons
 * that fix it. Not a live region, so the app says it when it appears after something the user did.
 * No hook, so a Server Component writes it.
 */
export const EmptyState = forwardRef<HTMLDivElement, EmptyStateProps>(function EmptyState(
  {
    title,
    description,
    icon = <InboxIcon />,
    actions,
    size: sizeProp = 'md',
    tone: toneProp = 'neutral',
    variant: variantProp = 'disc',
    headingLevel: levelProp = 3,
    className,
    ...props
  },
  ref,
) {
  const variant = variantProp === 'disc' || variantProp === 'row' ? variantProp : 'disc';
  if (variant !== variantProp) devWarn("<EmptyState> variant is 'disc' or 'row'; 'disc' is used.");
  const size = sizeProp === 'sm' || sizeProp === 'md' || sizeProp === 'lg' ? sizeProp : 'md';
  if (size !== sizeProp) devWarn("<EmptyState> size is 'sm', 'md' or 'lg'; 'md' is used.");
  const tone = toneProp === 'neutral' || toneProp === 'danger' ? toneProp : 'neutral';
  if (tone !== toneProp) devWarn("<EmptyState> tone is 'neutral' or 'danger'; 'neutral' is used.");
  const level = Object.hasOwn(HEADINGS, levelProp) ? levelProp : 3;
  if (level !== levelProp) {
    devWarn('<EmptyState> headingLevel is a whole number from 2 to 6; 3 is used.');
  }
  const Heading = HEADINGS[level];

  return (
    <div
      ref={ref}
      className={clsx('flg-empty-state', className)}
      data-variant={variant}
      data-size={size}
      data-tone={tone}
      data-no-icon={dataAttr(!hasContent(icon))}
      {...props}
    >
      <div className="flg-empty-state-inner">
        {hasContent(icon) ? (
          <span className="flg-empty-state-icon" aria-hidden="true">
            {icon}
          </span>
        ) : null}
        <div className="flg-empty-state-text">
          <Heading className="flg-empty-state-title">{title}</Heading>
          {hasContent(description) ? (
            <p className="flg-empty-state-description">{description}</p>
          ) : null}
        </div>
        {hasContent(actions) ? <div className="flg-empty-state-actions">{actions}</div> : null}
      </div>
    </div>
  );
});
