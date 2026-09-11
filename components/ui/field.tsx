'use client';

import * as LabelPrimitive from '@radix-ui/react-label';
import { createContext, forwardRef, useContext, useId } from 'react';

import { cn } from '@/lib/utils';

interface FieldContextValue {
  id: string;
  descriptionId: string;
  errorId: string;
  hasError: boolean;
}

const FieldContext = createContext<FieldContextValue | null>(null);

export function useFieldContext(): FieldContextValue | null {
  return useContext(FieldContext);
}

export interface FieldProps {
  label?: string;
  description?: string;
  error?: string;
  required?: boolean;
  children: React.ReactNode;
  className?: string;
  /** Renders the label and control on one line (settings switches). */
  orientation?: 'vertical' | 'horizontal';
  htmlFor?: string;
}

/**
 * Accessible form field: wires label, description and error to the control via
 * `id` / `aria-describedby` so screen readers announce everything.
 */
export function Field({
  label,
  description,
  error,
  required,
  children,
  className,
  orientation = 'vertical',
  htmlFor,
}: FieldProps) {
  const generatedId = useId();
  const id = htmlFor ?? generatedId;
  const descriptionId = `${id}-description`;
  const errorId = `${id}-error`;
  const hasError = Boolean(error);

  const context: FieldContextValue = { id, descriptionId, errorId, hasError };

  return (
    <FieldContext.Provider value={context}>
      <div
        className={cn(
          orientation === 'vertical' ? 'flex flex-col gap-1.5' : 'flex items-start justify-between gap-4',
          className,
        )}
      >
        {label ? (
          <LabelPrimitive.Root
            htmlFor={id}
            className={cn(
              'text-small font-medium text-foreground',
              orientation === 'horizontal' && 'flex-1',
            )}
          >
            {label}
            {required ? (
              <span className="ms-1 text-danger" aria-hidden="true">
                *
              </span>
            ) : null}
          </LabelPrimitive.Root>
        ) : null}

        <div className={cn(orientation === 'horizontal' && 'shrink-0')}>
          {children}

          {description && !error ? (
            <p id={descriptionId} className="mt-1.5 text-small text-subtle">
              {description}
            </p>
          ) : null}

          {error ? (
            <p id={errorId} role="alert" className="mt-1.5 text-small font-medium text-danger-strong">
              {error}
            </p>
          ) : null}
        </div>
      </div>
    </FieldContext.Provider>
  );
}

export const Label = forwardRef<
  React.ComponentRef<typeof LabelPrimitive.Root>,
  React.ComponentPropsWithoutRef<typeof LabelPrimitive.Root>
>(function Label({ className, ...props }, ref) {
  return (
    <LabelPrimitive.Root
      ref={ref}
      className={cn(
        'text-small font-medium text-foreground peer-disabled:cursor-not-allowed peer-disabled:opacity-60',
        className,
      )}
      {...props}
    />
  );
});

/**
 * Applies the field's aria wiring to a control.
 * Keeps `Input`/`Textarea` framework-agnostic while remaining accessible.
 */
export function useFieldAria(): {
  id?: string;
  'aria-describedby'?: string;
  'aria-invalid'?: boolean;
  'aria-required'?: boolean;
} {
  const context = useFieldContext();
  if (!context) return {};
  return {
    id: context.id,
    'aria-describedby': context.hasError ? context.errorId : context.descriptionId,
    'aria-invalid': context.hasError || undefined,
  };
}
