'use client';

import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { Loader2 } from 'lucide-react';
import { forwardRef } from 'react';

import { cn } from '@/lib/utils';

/**
 * RUYA button.
 *
 * `primary` is the near-black (daylight) or muted-gold (night) call to action.
 * Every variant keeps WCAG AA contrast in all four atmospheres.
 */
export const buttonVariants = cva(
  cn(
    'relative inline-flex select-none items-center justify-center gap-2 whitespace-nowrap',
    'font-medium transition-[background-color,border-color,color,box-shadow,transform] duration-200 ease-ruya-soft',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-background',
    'disabled:pointer-events-none disabled:opacity-50',
    'active:translate-y-px',
    '[&_svg]:pointer-events-none [&_svg]:shrink-0',
  ),
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground shadow-ruya-xs hover:bg-primary-hover hover:shadow-ruya-sm',
        secondary:
          'border border-border bg-surface text-foreground shadow-ruya-xs hover:border-border-strong hover:bg-surface-sunken',
        outline:
          'border border-border-strong bg-transparent text-foreground hover:bg-surface-sunken',
        ghost: 'bg-transparent text-muted hover:bg-surface-sunken hover:text-foreground',
        accent:
          'border border-accent/35 bg-accent-soft text-accent-strong hover:border-accent/60',
        danger:
          'bg-danger text-danger-foreground shadow-ruya-xs hover:opacity-90',
        dangerOutline:
          'border border-danger/45 bg-transparent text-danger-strong hover:bg-danger-soft',
        link: 'text-accent-strong underline decoration-accent/40 underline-offset-4 hover:decoration-accent',
      },
      size: {
        sm: 'h-8 rounded-ruya-sm px-3 text-small [&_svg]:size-3.5',
        md: 'h-10 rounded-ruya px-4 text-body [&_svg]:size-4',
        lg: 'h-12 rounded-ruya px-5 text-subheading [&_svg]:size-4.5',
        xl: 'h-14 rounded-ruya-lg px-7 text-subheading [&_svg]:size-5',
        icon: 'size-10 rounded-ruya [&_svg]:size-4',
        iconSm: 'size-8 rounded-ruya-sm [&_svg]:size-3.5',
        iconLg: 'size-12 rounded-ruya-lg [&_svg]:size-5',
      },
      block: {
        true: 'w-full',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
  loading?: boolean;
  /** Label announced while `loading` is true. */
  loadingLabel?: string;
  /**
   * Set on buttons whose children are an icon rather than text.
   *
   * A labelled button showing a spinner beside its word is fine and expected.
   * An icon-only button doing the same renders two glyphs in one small circle,
   * which reads as a rendering fault rather than a state — so on these the
   * spinner replaces the icon instead of joining it.
   */
  iconOnly?: boolean;
}

export const Button = forwardRef<HTMLButtonElement, ButtonProps>(function Button(
  {
    className,
    variant,
    size,
    block,
    asChild = false,
    loading = false,
    loadingLabel = 'Working…',
    iconOnly = false,
    disabled,
    children,
    ...props
  },
  ref,
) {
  const Component = asChild ? Slot : 'button';

  return (
    <Component
      ref={ref}
      className={cn(buttonVariants({ variant, size, block }), className)}
      disabled={asChild ? undefined : disabled || loading}
      aria-busy={loading || undefined}
      data-loading={loading || undefined}
      {...props}
    >
      {loading ? (
        iconOnly ? (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            <span className="sr-only">{loadingLabel}</span>
          </>
        ) : (
          <>
            <Loader2 className="animate-spin" aria-hidden="true" />
            <span className="sr-only">{loadingLabel}</span>
            <span className="inline-flex items-center gap-2" aria-hidden="true">
              {children}
            </span>
          </>
        )
      ) : (
        children
      )}
    </Component>
  );
});
