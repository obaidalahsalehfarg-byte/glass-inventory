"use client";
import { useEffect, useState } from "react";
import { X } from "lucide-react";

export interface ToastItem {
  id: string;
  type: "success" | "error" | "warning" | "info";
  title: string;
  message?: string;
}

const ICONS: Record<string, string> = { success: "✅", error: "🚫", warning: "⚠️", info: "🔔" };
const COLORS: Record<string, { bg: string; border: string; color: string }> = {
  success: { bg: "rgba(52,211,153,0.08)", border: "rgba(52,211,153,0.25)", color: "#34D399" },
  error: { bg: "rgba(248,113,113,0.08)", border: "rgba(248,113,113,0.25)", color: "#F87171" },
  warning: { bg: "rgba(251,191,36,0.08)", border: "rgba(251,191,36,0.25)", color: "#FBBF24" },
  info: { bg: "rgba(56,189,248,0.08)", border: "rgba(56,189,248,0.25)", color: "#38BDF8" },
};

let addToastGlobal: ((toast: Omit<ToastItem, "id">) => void) | null = null;
export function showToast(toast: Omit<ToastItem, "id">) {
  addToastGlobal?.(toast);
}

export default function ToastContainer() {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  useEffect(() => {
    addToastGlobal = (toast) => {
      const id = Math.random().toString(36).slice(2);
      setToasts(prev => [...prev, { ...toast, id }]);
      setTimeout(() => setToasts(prev => prev.filter(t => t.id !== id)), 4000);
    };
    return () => { addToastGlobal = null; };
  }, []);

  const remove = (id: string) => setToasts(prev => prev.filter(t => t.id !== id));

  return (
    <div className="fixed bottom-6 right-6 z-[200] flex flex-col gap-3 max-w-sm">
      <style>{`
        @keyframes toastIn { from { opacity: 0; transform: translateX(100px) scale(0.9); } to { opacity: 1; transform: translateX(0) scale(1); } }
        @keyframes toastOut { from { opacity: 1; } to { opacity: 0; transform: translateX(50px); } }
        .toast-item { animation: toastIn 0.35s cubic-bezier(0.16, 1, 0.3, 1) forwards; }
      `}</style>
      {toasts.map(t => {
        const c = COLORS[t.type];
        return (
          <div key={t.id} className="toast-item rounded-2xl p-4 border backdrop-blur-xl flex items-start gap-3 shadow-2xl"
            style={{ background: c.bg, borderColor: c.border, minWidth: "280px" }}>
            <span className="text-lg flex-shrink-0">{ICONS[t.type]}</span>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold" style={{ color: c.color }}>{t.title}</p>
              {t.message && <p className="text-xs mt-0.5" style={{ color: "rgba(255,255,255,0.5)" }}>{t.message}</p>}
            </div>
            <button onClick={() => remove(t.id)} className="flex-shrink-0 opacity-50 hover:opacity-100">
              <X className="w-4 h-4 text-white" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
