import { forwardRef } from 'react';

import { cn } from '@/lib/utils';

const baseField = cn(
  'w-full border border-border bg-surface text-foreground shadow-ruya-xs',
  'transition-[border-color,box-shadow,background-color] duration-200 ease-ruya-soft',
  'placeholder:text-subtle',
  'hover:border-border-strong',
  'focus:border-accent focus:outline-none focus:ring-4 focus:ring-accent/15',
  'disabled:cursor-not-allowed disabled:bg-surface-sunken disabled:text-subtle disabled:opacity-70',
  'aria-[invalid=true]:border-danger aria-[invalid=true]:focus:ring-danger/15',
);

export const Input = forwardRef<HTMLInputElement, React.InputHTMLAttributes<HTMLInputElement>>(
  function Input({ className, type = 'text', ...props }, ref) {
    return (
      <input
        ref={ref}
        type={type}
        className={cn(baseField, 'h-11 rounded-ruya px-3.5 text-body', className)}
        {...props}
      />
    );
  },
);

export const Textarea = forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement>
>(function Textarea({ className, rows = 4, ...props }, ref) {
  return (
    <textarea
      ref={ref}
      rows={rows}
      className={cn(baseField, 'resize-y rounded-ruya px-3.5 py-3 text-body leading-relaxed', className)}
      {...props}
    />
  );
});

export const Select = forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement>
>(function Select({ className, children, ...props }, ref) {
  return (
    <select
      ref={ref}
      className={cn(
        baseField,
        'h-11 cursor-pointer appearance-none rounded-ruya bg-[length:1rem] bg-[position:right_0.9rem_center] bg-no-repeat px-3.5 pe-10 text-body',
        "bg-[url(\"data:image/svg+xml;charset=utf-8,%3Csvg xmlns='http://www.w3.org/2000/svg' width='16' height='16' viewBox='0 0 24 24' fill='none' stroke='%23888' stroke-width='2' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='m6 9 6 6 6-6'/%3E%3C/svg%3E\")]",
        className,
      )}
      {...props}
    >
      {children}
    </select>
  );
});

export { baseField };
