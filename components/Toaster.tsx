"use client";
import { AnimatePresence, motion } from "motion/react";
import { X } from "lucide-react";
import { useToast } from "@/stores/toast";

export function Toaster() {
  const { toasts, dismiss } = useToast();
  return (
    <div className="pointer-events-none fixed right-4 top-20 z-[200] flex w-[340px] max-w-[calc(100vw-2rem)] flex-col gap-2">
      <AnimatePresence initial={false}>
        {toasts.map((t) => (
          <motion.div
            key={t.id} layout
            initial={{ opacity: 0, x: 60, scale: 0.9 }} animate={{ opacity: 1, x: 0, scale: 1 }} exit={{ opacity: 0, x: 60, scale: 0.9 }}
            transition={{ type: "spring", stiffness: 380, damping: 30 }}
            className="card pointer-events-auto relative flex items-start gap-3 overflow-hidden !rounded-2xl !p-3.5"
          >
            {(t.kind === "achievement" || t.kind === "level") && (
              <div className="absolute inset-0 opacity-15" style={{ background: "linear-gradient(120deg, var(--mode), var(--mode-2))" }} />
            )}
            {t.icon && (
              <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} transition={{ delay: 0.1, type: "spring" }}
                className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-card2 text-2xl">{t.icon}</motion.span>
            )}
            <div className="relative min-w-0 flex-1">
              {t.kind === "achievement" && <div className="text-[10px] font-semibold uppercase tracking-widest text-mode">Achievement unlocked</div>}
              {t.kind === "level" && <div className="text-[10px] font-semibold uppercase tracking-widest text-mode">Level up</div>}
              <div className={`font-medium ${t.kind === "error" ? "text-red-500" : ""}`}>{t.title}</div>
              {t.body && <div className="text-sm text-muted">{t.body}</div>}
            </div>
            <button onClick={() => dismiss(t.id)} className="relative text-muted hover:text-fg cursor-pointer"><X size={14} /></button>
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}
