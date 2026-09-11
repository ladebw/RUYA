import { cva, type VariantProps } from 'class-variance-authority';
import { forwardRef } from 'react';

import { cn } from '@/lib/utils';

export const cardVariants = cva('relative', {
  variants: {
    variant: {
      default: 'rounded-ruya-lg border border-border bg-surface shadow-ruya-sm',
      elevated:
        'rounded-ruya-lg border border-border bg-surface-elevated shadow-ruya',
      sunken: 'rounded-ruya-lg border border-border/70 bg-surface-sunken',
      quiet: 'rounded-ruya-lg border border-transparent bg-surface/60',
      plain: 'rounded-ruya-lg border border-transparent bg-transparent',
      interactive:
        'rounded-ruya-lg border border-border bg-surface shadow-ruya-sm transition-all duration-250 ease-ruya-soft hover:-translate-y-0.5 hover:border-border-strong hover:shadow-ruya',
    },
    padding: {
      none: '',
      sm: 'p-3.5',
      md: 'p-4 sm:p-5',
      lg: 'p-5 sm:p-7',
    },
  },
  defaultVariants: { variant: 'default', padding: 'md' },
});

export interface CardProps
  extends React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof cardVariants> {}

export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { className, variant, padding, ...props },
  ref,
) {
  return (
    <div ref={ref} className={cn(cardVariants({ variant, padding }), className)} {...props} />
  );
});

export const CardHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function CardHeader({ className, ...props }, ref) {
    return <div ref={ref} className={cn('flex flex-col gap-1.5', className)} {...props} />;
  },
);

export const CardTitle = forwardRef<HTMLHeadingElement, React.HTMLAttributes<HTMLHeadingElement>>(
  function CardTitle({ className, ...props }, ref) {
    return (
      <h3
        ref={ref}
        className={cn('text-subheading font-medium text-foreground', className)}
        {...props}
      />
    );
  },
);

export const CardDescription = forwardRef<
  HTMLParagraphElement,
  React.HTMLAttributes<HTMLParagraphElement>
>(function CardDescription({ className, ...props }, ref) {
  return <p ref={ref} className={cn('text-small text-muted', className)} {...props} />;
});

export const CardContent = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function CardContent({ className, ...props }, ref) {
    return <div ref={ref} className={cn('text-body text-foreground', className)} {...props} />;
  },
);

export const CardFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function CardFooter({ className, ...props }, ref) {
    return (
      <div ref={ref} className={cn('flex items-center gap-2', className)} {...props} />
    );
  },
);
