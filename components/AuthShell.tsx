"use client";
import { createClient } from "@/lib/supabase/client";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { BarChart3, Flame, Trophy, Timer } from "lucide-react";
import { Backdrop } from "@/components/Backdrop";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";

const FEATURES = [
  { icon: Timer, text: "Focus sessions with smart breaks" },
  { icon: BarChart3, text: "Detailed stats and a yearly heatmap" },
  { icon: Flame, text: "Daily goals and streaks" },
  { icon: Trophy, text: "Weekly, monthly and yearly leaderboards" },
];

function HeroRing() {
  const R = 110, C = 2 * Math.PI * R;
  return (
    <div className="relative mx-auto h-72 w-72">
      <div className="breathe absolute inset-6 rounded-full" style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--mode) 40%, transparent), transparent 70%)" }} />
      <svg viewBox="0 0 260 260" className="relative h-full w-full -rotate-90">
        <defs>
          <linearGradient id="hg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--mode)" />
            <stop offset="100%" stopColor="var(--mode-2)" />
          </linearGradient>
        </defs>
        <circle cx="130" cy="130" r={R} fill="none" stroke="var(--line)" strokeWidth="12" />
        <motion.circle
          cx="130" cy="130" r={R} fill="none" stroke="url(#hg)" strokeWidth="12" strokeLinecap="round"
          strokeDasharray={C}
          initial={{ strokeDashoffset: C }}
          animate={{ strokeDashoffset: [C, C * 0.28, C * 0.28, C] }}
          transition={{ duration: 6, times: [0, 0.6, 0.85, 1], repeat: Infinity, ease: "easeInOut" }}
        />
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <span className="font-mono text-5xl font-semibold tabular-nums">25:00</span>
        <span className="mt-1 text-sm text-muted">Deep focus</span>
      </div>
    </div>
  );
}

export function AuthShell({ title, subtitle, children, showGoogle = true }: {
  title: string; subtitle?: string; children: React.ReactNode; showGoogle?: boolean;
}) {
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    // signed out: drop the offline snapshot and cached private pages
    localStorage.removeItem("pomotrack:snapshot");
    navigator.serviceWorker?.controller?.postMessage("clear-pages");
  }, []);
  async function google() {
    setLoading(true);
    const next = new URLSearchParams(window.location.search).get("next") ?? "/timer";
    await createClient().auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}` },
    });
  }
  return (
    <main className="relative grid min-h-screen lg:grid-cols-2">
      <Backdrop />
      <div className="absolute right-4 top-4 z-10"><ThemeToggle /></div>

      <section className="hidden flex-col justify-between p-12 lg:flex">
        <div className="flex items-center gap-2.5 text-lg font-semibold"><Logo /> PomoTrack</div>
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.6 }}>
          <HeroRing />
          <h2 className="mt-10 text-4xl font-semibold leading-tight tracking-tight">
            Study in focused sprints.<br /><span className="text-gradient">Watch your progress grow.</span>
          </h2>
          <ul className="mt-8 space-y-3">
            {FEATURES.map(({ icon: Icon, text }, i) => (
              <motion.li key={text} initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.3 + i * 0.08 }} className="flex items-center gap-3 text-muted">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg border border-line bg-card2 text-fg"><Icon size={15} /></span>
                {text}
              </motion.li>
            ))}
          </ul>
        </motion.div>
        <p className="text-xs text-muted">© {new Date().getFullYear()} PomoTrack</p>
      </section>

      <section className="flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0, y: 16, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
          className="card w-full max-w-sm !p-7"
        >
          <div className="mb-7 flex items-center gap-2.5 lg:hidden"><Logo /> <span className="text-lg font-semibold">PomoTrack</span></div>
          <h1 className="text-2xl font-semibold tracking-tight">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-muted">{subtitle}</p>}
          <div className="mt-6 space-y-4">
            {showGoogle && (
              <>
                <button onClick={google} disabled={loading} className="btn-ghost w-full">
                  <svg width="16" height="16" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>
                  {loading ? "Redirecting…" : "Continue with Google"}
                </button>
                <div className="flex items-center gap-3 text-xs text-muted">
                  <div className="h-px flex-1 bg-line" />or<div className="h-px flex-1 bg-line" />
                </div>
              </>
            )}
            {children}
          </div>
        </motion.div>
      </section>
    </main>
  );
}

export function Alert({ kind, children }: { kind: "error" | "ok"; children: React.ReactNode }) {
  return (
    <motion.p
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-xl border px-3 py-2 text-sm ${kind === "error" ? "border-red-500/20 bg-red-500/10 text-red-500 dark:text-red-400" : "border-emerald-500/20 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400"}`}
    >
      {children}
    </motion.p>
  );
}
