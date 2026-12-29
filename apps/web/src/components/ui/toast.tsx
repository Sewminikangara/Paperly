'use client';

import { createContext, type ReactNode, useCallback, useContext, useRef, useState } from 'react';
import { cn } from '@/lib/cn';

type Toast = { id: number; message: string; tone: 'success' | 'danger' };
const ToastContext = createContext<(message: string, tone?: Toast['tone']) => void>(() => {});

/** Shows a short message that screen readers announce without moving focus. */
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextId = useRef(0);
  const show = useCallback((message: string, tone: Toast['tone'] = 'success') => {
    const id = nextId.current++;
    setToasts((current) => [...current.slice(-2), { id, message, tone }]);
    setTimeout(() => setToasts((current) => current.filter((toast) => toast.id !== id)), 6000);
  }, []);
  return (
    <ToastContext value={show}>
      {children}
      <div
        aria-live="polite"
        className="pointer-events-none fixed inset-x-4 bottom-4 z-60 flex flex-col items-center gap-2"
      >
        {toasts.map((toast) => (
          <p
            key={toast.id}
            className={cn(
              'animate-rise max-w-md rounded-control px-4 py-3 text-sm font-medium shadow-overlay',
              toast.tone === 'danger' ? 'bg-danger text-on-danger' : 'bg-ink text-canvas',
            )}
          >
            {toast.message}
          </p>
        ))}
      </div>
    </ToastContext>
  );
}
