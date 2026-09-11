'use client';

import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X } from 'lucide-react';
import { forwardRef } from 'react';

import { cn } from '@/lib/utils';

export const Dialog = DialogPrimitive.Root;
export const DialogTrigger = DialogPrimitive.Trigger;
export const DialogClose = DialogPrimitive.Close;
export const DialogPortal = DialogPrimitive.Portal;

export const DialogOverlay = forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Overlay>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Overlay>
>(function DialogOverlay({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Overlay
      ref={ref}
      className={cn(
        'fixed inset-0 z-[70] bg-overlay backdrop-blur-[2px]',
        'data-[state=open]:animate-ruya-fade-in data-[state=closed]:animate-ruya-fade-out',
        className,
      )}
      {...props}
    />
  );
});

const sideClasses = {
  center: cn(
    'start-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 rtl:translate-x-1/2',
    'w-[calc(100vw-2rem)] max-w-lg rounded-ruya-lg',
    'data-[state=open]:animate-ruya-scale-in data-[state=closed]:animate-ruya-fade-out',
    'max-h-[calc(100dvh-2.5rem)] overflow-y-auto',
  ),
  bottom: cn(
    'inset-x-0 bottom-0 w-full rounded-t-ruya-xl border-b-0',
    'pb-[max(1.25rem,env(safe-area-inset-bottom))]',
    'data-[state=open]:animate-ruya-sheet-in data-[state=closed]:animate-ruya-sheet-out',
    'max-h-[92dvh] overflow-y-auto',
    'sm:start-1/2 sm:bottom-auto sm:top-1/2 sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-ruya-lg rtl:sm:translate-x-1/2',
  ),
} as const;

export interface DialogContentProps
  extends React.ComponentPropsWithoutRef<typeof DialogPrimitive.Content> {
  /** `center` is a standard modal; `bottom` is a mobile bottom sheet. */
  placement?: keyof typeof sideClasses;
  showClose?: boolean;
}

export const DialogContent = forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Content>,
  DialogContentProps
>(function DialogContent(
  { className, children, placement = 'center', showClose = true, ...props },
  ref,
) {
  return (
    <DialogPortal>
      <DialogOverlay />
      <DialogPrimitive.Content
        ref={ref}
        className={cn(
          'fixed z-[71] border border-border bg-surface-elevated p-5 shadow-ruya-lg outline-none',
          sideClasses[placement],
          className,
        )}
        {...props}
      >
        {children}
        {showClose ? (
          <DialogPrimitive.Close
            className={cn(
              'absolute end-3 top-3 flex size-8 items-center justify-center rounded-full text-subtle',
              'transition-colors hover:bg-surface-sunken hover:text-foreground',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            )}
            aria-label="Close"
          >
            <X className="size-4" />
          </DialogPrimitive.Close>
        ) : null}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
});

export const DialogHeader = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function DialogHeader({ className, ...props }, ref) {
    return <div ref={ref} className={cn('mb-4 flex flex-col gap-1.5 pe-8', className)} {...props} />;
  },
);

export const DialogFooter = forwardRef<HTMLDivElement, React.HTMLAttributes<HTMLDivElement>>(
  function DialogFooter({ className, ...props }, ref) {
    return (
      <div
        ref={ref}
        className={cn('mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end', className)}
        {...props}
      />
    );
  },
);

export const DialogTitle = forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Title>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Title>
>(function DialogTitle({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Title
      ref={ref}
      className={cn('ruya-serif text-heading text-foreground', className)}
      {...props}
    />
  );
});

export const DialogDescription = forwardRef<
  React.ComponentRef<typeof DialogPrimitive.Description>,
  React.ComponentPropsWithoutRef<typeof DialogPrimitive.Description>
>(function DialogDescription({ className, ...props }, ref) {
  return (
    <DialogPrimitive.Description
      ref={ref}
      className={cn('text-small text-muted', className)}
      {...props}
    />
  );
});
