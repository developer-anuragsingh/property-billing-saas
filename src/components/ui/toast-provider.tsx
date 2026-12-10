"use client";

import {
  createContext,
  useCallback,
  useContext,
  useState,
  type ReactNode,
} from "react";
import { AnimatePresence, m } from "motion/react";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { SPRING_PILL } from "@/components/motion/motion-provider";

type ToastVariant = "success" | "error" | "info";

interface ToastItem {
  id: number;
  message: string;
  variant: ToastVariant;
}

interface ToastContextValue {
  toast: (message: string, variant?: ToastVariant) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const dismiss = useCallback((id: number) => {
    setItems((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback(
    (message: string, variant: ToastVariant = "success") => {
      const id = Date.now() + Math.floor(Math.random() * 10000);
      setItems((prev) => [...prev.slice(-3), { id, message, variant }]);
      setTimeout(() => {
        dismiss(id);
      }, 3200);
    },
    [dismiss]
  );

  return (
    <ToastContext.Provider value={{ toast }}>
      {children}
      <div
        aria-live="polite"
        className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none px-4 sm:px-0"
      >
        <AnimatePresence initial={false}>
          {items.map((item) => (
            <m.div
              key={item.id}
              layout
              initial={{ opacity: 0, y: 18, scale: 0.94 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 10, scale: 0.94 }}
              transition={SPRING_PILL}
              className={`pointer-events-auto flex items-center gap-2.5 rounded-full py-2.5 pl-2.5 pr-4 text-xs sm:text-[13px] font-semibold shadow-[var(--cb-shadow-pop)] backdrop-blur-md ${
                item.variant === "error"
                  ? "bg-[var(--cb-down)] text-white"
                  : item.variant === "info"
                    ? "bg-[var(--cb-float)] text-[var(--cb-text)] border border-[var(--cb-line)]"
                    : "bg-[var(--cb-pill)] text-[var(--cb-on-pill)]"
              }`}
            >
              {item.variant === "error" ? (
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-white/20">
                  <AlertCircle className="h-3.5 w-3.5" />
                </span>
              ) : item.variant === "info" ? (
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--cb-primary-soft)] text-[var(--cb-primary-ink)]">
                  <Info className="h-3.5 w-3.5" />
                </span>
              ) : (
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-[var(--cb-mint)] text-[#14202a]">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                </span>
              )}
              <span className="flex-1">{item.message}</span>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
                className="opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </m.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error("useToast must be used inside ToastProvider");
  }
  return ctx;
}
