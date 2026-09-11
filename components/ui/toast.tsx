'use client';

import { AlertTriangle, Check, Info, X, XCircle } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';

import { cn } from '@/lib/utils';

export type ToastVariant = 'default' | 'success' | 'error' | 'warning';

export interface ToastInput {
  title: string;
  description?: string;
  variant?: ToastVariant;
  /** Milliseconds before auto-dismiss. `0` keeps it until dismissed. */
  duration?: number;
  action?: { label: string; onClick: () => void };
}

interface ToastRecord extends Required<Omit<ToastInput, 'action'>> {
  id: string;
  action?: ToastInput['action'];
}

interface ToastContextValue {
  toast: (input: ToastInput) => string;
  dismiss: (id: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

const VARIANT_ICONS: Record<ToastVariant, typeof Info> = {
  default: Info,
  success: Check,
  error: XCircle,
  warning: AlertTriangle,
};

let toastCounter = 0;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastRecord[]>([]);
  const timers = useRef(new Map<string, number>());

  const dismiss = useCallback((id: string) => {
    setToasts((current) => current.filter((item) => item.id !== id));
    const timer = timers.current.get(id);
    if (timer !== undefined) {
      window.clearTimeout(timer);
      timers.current.delete(id);
    }
  }, []);

  const toast = useCallback(
    (input: ToastInput) => {
      toastCounter += 1;
      const id = `toast-${toastCounter}`;
      const record: ToastRecord = {
        id,
        title: input.title,
        description: input.description ?? '',
        variant: input.variant ?? 'default',
        duration: input.duration ?? 4800,
        action: input.action,
      };

      setToasts((current) => [...current.slice(-3), record]);

      if (record.duration > 0) {
        const timer = window.setTimeout(() => dismiss(id), record.duration);
        timers.current.set(id, timer);
      }

      return id;
    },
    [dismiss],
  );

  useEffect(() => {
    const pending = timers.current;
    return () => {
      pending.forEach((timer) => window.clearTimeout(timer));
      pending.clear();
    };
  }, []);

  const value = useMemo<ToastContextValue>(() => ({ toast, dismiss }), [toast, dismiss]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        role="status"
        aria-live="polite"
        aria-atomic="false"
        className={cn(
          'pointer-events-none fixed inset-x-0 z-[80] flex flex-col items-center gap-2 px-4',
          'bottom-[calc(5.5rem+env(safe-area-inset-bottom,0px))]',
          'md:inset-x-auto md:bottom-auto md:end-6 md:top-6 md:items-end md:px-0',
        )}
      >
        {toasts.map((item) => {
          const Icon = VARIANT_ICONS[item.variant];
          return (
            <div
              key={item.id}
              className={cn(
                'animate-ruya-rise pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-ruya border p-3.5 shadow-ruya-lg',
                'bg-surface-elevated',
                item.variant === 'error' ? 'border-danger/40' : 'border-border',
              )}
            >
              <span
                className={cn(
                  'mt-0.5 flex size-6 shrink-0 items-center justify-center rounded-full',
                  item.variant === 'success' && 'bg-success-soft text-success',
                  item.variant === 'error' && 'bg-danger-soft text-danger',
                  item.variant === 'warning' && 'bg-warning-soft text-warning',
                  item.variant === 'default' && 'bg-accent-soft text-accent-strong',
                )}
                aria-hidden="true"
              >
                <Icon className="size-3.5" strokeWidth={2.2} />
              </span>

              <div className="min-w-0 flex-1">
                <p className="text-small font-medium text-foreground">{item.title}</p>
                {item.description ? (
                  <p className="mt-0.5 text-small text-muted">{item.description}</p>
                ) : null}
                {item.action ? (
                  <button
                    type="button"
                    onClick={() => {
                      item.action?.onClick();
                      dismiss(item.id);
                    }}
                    className="mt-2 text-small font-medium text-accent-strong underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
                  >
                    {item.action.label}
                  </button>
                ) : null}
              </div>

              <button
                type="button"
                onClick={() => dismiss(item.id)}
                aria-label="Dismiss notification"
                className="-me-1 -mt-1 flex size-7 shrink-0 items-center justify-center rounded-full text-subtle transition-colors hover:bg-surface-sunken hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

/**
 * Access the toast queue. Returns a no-op implementation outside a provider so
 * components stay usable in isolated tests and Storybook-style previews.
 */
export function useToast(): ToastContextValue {
  const context = useContext(ToastContext);
  if (context) return context;
  return {
    toast: () => '',
    dismiss: () => undefined,
  };
}
