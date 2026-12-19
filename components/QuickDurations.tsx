"use client";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Minus, Plus, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import { useData } from "@/stores/data";
import { useTimer } from "@/stores/timer";
import type { Settings } from "@/lib/types";

const PRESETS = [
  { label: "25 / 5", focus_min: 25, short_min: 5, long_min: 15 },
  { label: "50 / 10", focus_min: 50, short_min: 10, long_min: 20 },
  { label: "90 / 20", focus_min: 90, short_min: 20, long_min: 30 },
];
const ROWS: { key: "focus_min" | "short_min" | "long_min"; label: string; max: number }[] = [
  { key: "focus_min", label: "Focus", max: 180 },
  { key: "short_min", label: "Short break", max: 60 },
  { key: "long_min", label: "Long break", max: 90 },
];

export function QuickDurations() {
  const { settings, updateSettings } = useData();
  const t = useTimer();
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", esc);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", esc); };
  }, [open]);

  const apply = (patch: Partial<Settings>) => {
    const next = { ...settings, ...patch };
    void updateSettings(patch);
    // Only re-time the clock if it isn't mid-session.
    if (t.status === "idle") t.reset(next);
  };
  const step = (key: (typeof ROWS)[number]["key"], d: number, max: number) =>
    apply({ [key]: Math.min(max, Math.max(1, settings[key] + d)) } as Partial<Settings>);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} title="Edit timer lengths" aria-expanded={open}
        className="flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-card2 text-muted hover:text-fg cursor-pointer">
        <SlidersHorizontal size={16} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }}
            className="card absolute right-0 top-12 z-30 w-72 !bg-card-solid !p-4 shadow-xl">
            <div className="mb-3 flex gap-2">
              {PRESETS.map((p) => {
                const active = p.focus_min === settings.focus_min && p.short_min === settings.short_min && p.long_min === settings.long_min;
                return (
                  <button key={p.label} onClick={() => apply({ focus_min: p.focus_min, short_min: p.short_min, long_min: p.long_min })}
                    className={`flex-1 rounded-lg border px-2 py-1.5 text-xs cursor-pointer ${active ? "border-transparent text-white" : "border-line text-muted hover:text-fg"}`}
                    style={active ? { background: "linear-gradient(135deg, var(--mode), var(--mode-2))" } : undefined}>
                    {p.label}
                  </button>
                );
              })}
            </div>
            <div className="space-y-2">
              {ROWS.map((r) => (
                <div key={r.key} className="flex items-center justify-between">
                  <span className="text-sm">{r.label}</span>
                  <div className="flex items-center gap-1">
                    <button onClick={() => step(r.key, -5, r.max)} className="btn-ghost h-7 w-7 !p-0" aria-label={`Less ${r.label}`}><Minus size={13} /></button>
                    <input type="number" min={1} max={r.max} value={settings[r.key]}
                      onChange={(e) => { const v = Number(e.target.value); if (v >= 1 && v <= r.max) apply({ [r.key]: v } as Partial<Settings>); }}
                      className="input !h-7 !w-14 !px-1 text-center text-sm" />
                    <button onClick={() => step(r.key, 5, r.max)} className="btn-ghost h-7 w-7 !p-0" aria-label={`More ${r.label}`}><Plus size={13} /></button>
                    <span className="w-6 text-xs text-muted">min</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="mt-3 text-xs text-muted">
              {t.status === "idle" ? "Applies right away." : "Applies from the next session."}{" "}
              <Link href="/settings" className="underline hover:text-fg">More settings</Link>
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
