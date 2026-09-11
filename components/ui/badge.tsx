import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef } from 'react';

import { cn } from '@/lib/utils';

export const badgeVariants = cva(
  'inline-flex items-center gap-1.5 rounded-full border font-medium whitespace-nowrap',
  {
    variants: {
      variant: {
        default: 'border-border bg-surface-sunken text-muted',
        accent: 'border-accent/35 bg-accent-soft text-accent-strong',
        outline: 'border-border-strong bg-transparent text-muted',
        success: 'border-success/30 bg-success-soft text-success',
        warning: 'border-warning/30 bg-warning-soft text-warning',
        danger: 'border-danger/30 bg-danger-soft text-danger-strong',
        solid: 'border-transparent bg-primary text-primary-foreground',
      },
      size: {
        sm: 'h-5 px-2 text-[0.6875rem] tracking-[0.04em]',
        md: 'h-6 px-2.5 text-small',
        lg: 'h-7 px-3 text-small',
      },
    },
    defaultVariants: { variant: 'default', size: 'sm' },
  },
);

export interface BadgeProps
  extends React.HTMLAttributes<HTMLSpanElement>,
    VariantProps<typeof badgeVariants> {}

export const Badge = forwardRef<HTMLSpanElement, BadgeProps>(function Badge(
  { className, variant, size, ...props },
  ref,
) {
  return (
    <span ref={ref} className={cn(badgeVariants({ variant, size }), className)} {...props} />
  );
});
