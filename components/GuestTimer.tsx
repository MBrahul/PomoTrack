"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { Pause, Play, RotateCcw } from "lucide-react";
import { playSound } from "@/lib/sound";

type Mode = "focus" | "short" | "long";
const MIN: Record<Mode, number> = { focus: 25, short: 5, long: 15 };
const LABEL: Record<Mode, string> = { focus: "Focus", short: "Short break", long: "Long break" };
const COLORS: Record<Mode, [string, string]> = {
  focus: ["var(--accent)", "var(--accent-2)"], short: ["var(--short)", "var(--short-2)"], long: ["var(--long)", "var(--long-2)"],
};
const fmt = (ms: number) => {
  const s = Math.ceil(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;
};

/** A no-account Pomodoro timer for the landing page. Timestamp-based so it stays accurate in background tabs. */
export function GuestTimer() {
  const [mode, setMode] = useState<Mode>("focus");
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [remaining, setRemaining] = useState(MIN.focus * 60_000);
  const [done, setDone] = useState(0);
  const [, tick] = useState(0);
  const baseTitle = useRef("");

  const running = endsAt !== null;
  const left = running ? Math.max(0, endsAt - Date.now()) : remaining;
  const total = MIN[mode] * 60_000;

  useEffect(() => {
    baseTitle.current = document.title;
    return () => { document.title = baseTitle.current; };
  }, []);

  useEffect(() => {
    if (!running) return;
    const id = setInterval(() => {
      tick((n) => n + 1);
      const ms = Math.max(0, endsAt! - Date.now());
      document.title = `${fmt(ms)} · ${LABEL[mode]}`;
      if (ms <= 0) {
        playSound("bell", 70);
        const next: Mode = mode === "focus" ? ((done + 1) % 4 === 0 ? "long" : "short") : "focus";
        if (mode === "focus") setDone((d) => d + 1);
        setEndsAt(null);
        setMode(next);
        setRemaining(MIN[next] * 60_000);
        document.title = `${LABEL[next]} next · PomoTrack`;
      }
    }, 250);
    return () => clearInterval(id);
  }, [running, endsAt, mode, done]);

  const switchMode = (m: Mode) => { setMode(m); setEndsAt(null); setRemaining(MIN[m] * 60_000); document.title = baseTitle.current; };
  const toggle = () => {
    if (running) { setRemaining(left); setEndsAt(null); }
    else setEndsAt(Date.now() + remaining);
  };

  const R = 120, C = 2 * Math.PI * R;
  const progress = 1 - left / total;

  return (
    <div className="card relative mx-auto flex w-full max-w-md flex-col items-center gap-5 overflow-hidden !py-7"
      style={{ ["--mode" as string]: COLORS[mode][0], ["--mode-2" as string]: COLORS[mode][1] }}>
      <div className="flex gap-1 rounded-2xl border border-line bg-card2 p-1" role="tablist" aria-label="Timer mode">
        {(Object.keys(MIN) as Mode[]).map((m) => (
          <button key={m} role="tab" aria-selected={mode === m} onClick={() => switchMode(m)}
            className={`relative rounded-xl px-3 py-1.5 text-sm cursor-pointer ${mode === m ? "text-white" : "text-muted hover:text-fg"}`}>
            {mode === m && <motion.span layoutId="guest-mode" className="absolute inset-0 rounded-xl" style={{ background: "linear-gradient(135deg, var(--mode), var(--mode-2))" }} />}
            <span className="relative">{LABEL[m]}</span>
          </button>
        ))}
      </div>
      <div className="relative aspect-square w-full max-w-[270px]">
        <svg viewBox="0 0 280 280" className="h-full w-full -rotate-90" aria-hidden>
          <defs><linearGradient id="gt" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="var(--mode)" /><stop offset="100%" stopColor="var(--mode-2)" /></linearGradient></defs>
          <circle cx="140" cy="140" r={R} fill="none" stroke="var(--line)" strokeWidth="12" />
          <circle cx="140" cy="140" r={R} fill="none" stroke="url(#gt)" strokeWidth="12" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} style={{ transition: "stroke-dashoffset .3s linear" }} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-xs uppercase tracking-widest text-muted">{LABEL[mode]}</span>
          <span className="font-mono text-6xl font-semibold tabular-nums" aria-live="off">{fmt(left)}</span>
          <span className="mt-1 text-xs text-muted">{done} pomodoro{done === 1 ? "" : "s"} done</span>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <button onClick={() => switchMode(mode)} className="btn-ghost h-11 w-11 !rounded-full !p-0" aria-label="Reset"><RotateCcw size={16} /></button>
        <button onClick={toggle} className="btn-primary h-13 w-40 !rounded-full text-base">
          {running ? <><Pause size={18} fill="currentColor" /> Pause</> : <><Play size={18} fill="currentColor" /> Start</>}
        </button>
      </div>
      <p className="text-center text-xs text-muted">
        {done > 0 ? <><Link href="/signup" className="font-medium text-mode hover:underline">Sign up free</Link> to save this session to your stats and streak.</> : "No account needed. Sign up later to save your progress."}
      </p>
    </div>
  );
}
