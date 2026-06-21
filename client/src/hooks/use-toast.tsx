import { useState, useCallback, createContext, useContext, type ReactNode } from "react";

type ToastVariant = "default" | "destructive";

type Toast = {
  id: number;
  title: string;
  description?: string;
  variant?: ToastVariant;
};

type ToastContextType = {
  toasts: Toast[];
  toast: (t: { title: string; description?: string; variant?: ToastVariant }) => void;
  dismiss: (id: number) => void;
};

const ToastContext = createContext<ToastContextType | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  const toast = useCallback((t: { title: string; description?: string; variant?: ToastVariant }) => {
    const id = Date.now();
    setToasts(prev => [...prev, { ...t, id }]);
    setTimeout(() => setToasts(prev => prev.filter(x => x.id !== id)), 4000);
  }, []);

  const dismiss = useCallback((id: number) => {
    setToasts(prev => prev.filter(x => x.id !== id));
  }, []);

  return (
    <ToastContext.Provider value={{ toasts, toast, dismiss }}>
      {children}
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be inside ToastProvider");
  return { toast: ctx.toast };
}

export function Toaster() {
  const ctx = useContext(ToastContext);
  if (!ctx) return null;
  return (
    <div className="fixed bottom-4 left-4 z-50 flex flex-col gap-2">
      {ctx.toasts.map(t => (
        <div
          key={t.id}
          onClick={() => ctx.dismiss(t.id)}
          className={`px-4 py-3 rounded-lg shadow-lg text-sm font-medium cursor-pointer max-w-xs backdrop-blur-md border
            ${t.variant === "destructive"
              ? "bg-red-500/20 border-red-500/40 text-red-300"
              : "bg-primary/20 border-primary/40 text-primary-foreground"}`}
        >
          <p className="font-semibold">{t.title}</p>
          {t.description && <p className="text-xs opacity-80 mt-1">{t.description}</p>}
        </div>
      ))}
    </div>
  );
}
