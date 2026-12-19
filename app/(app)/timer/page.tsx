"use client";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Backdrop } from "@/components/Backdrop";
import { PipButton } from "@/components/PipTimer";
import { QuickDurations } from "@/components/QuickDurations";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Pause, Play, RotateCcw, SkipForward, Maximize2, Minimize2, CloudRain, Volume2, Target, ListTodo, Waves, Wind, VolumeX } from "lucide-react";
import { useTimer, remainingOf } from "@/stores/timer";
import { useData } from "@/stores/data";
import { endSession } from "@/components/TimerEngine";
import { MODE_LABEL, type Mode } from "@/lib/types";
import { useAmbient } from "@/stores/ambient";
import { noiseLevel } from "@/lib/sound";

const MODE_HINT: Record<Mode, string> = {
  focus: "Time to focus. One thing at a time.",
  short: "Stretch, sip some water, breathe.",
  long: "Great streak! Take a real break.",
};

function Digit({ d }: { d: string }) {
  return (
    <span className="relative inline-block h-[1em] w-[0.62em] overflow-hidden align-top">
      <AnimatePresence initial={false} mode="popLayout">
        <motion.span
          key={d}
          initial={{ y: "-100%", opacity: 0, filter: "blur(4px)" }}
          animate={{ y: "0%", opacity: 1, filter: "blur(0px)" }}
          exit={{ y: "100%", opacity: 0, filter: "blur(4px)" }}
          transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
          className="absolute inset-0 text-center"
        >
          {d}
        </motion.span>
      </AnimatePresence>
    </span>
  );
}

function Clock({ ms }: { ms: number }) {
  const total = Math.ceil(ms / 1000);
  const mm = String(Math.floor(total / 60)).padStart(2, "0");
  const ss = String(total % 60).padStart(2, "0");
  return (
    <div className="font-mono text-[64px] font-semibold leading-none tabular-nums tracking-tight sm:text-[84px]" aria-label={`${mm}:${ss}`}>
      {mm.split("").map((d, i) => <Digit key={`m${i}`} d={d} />)}
      <span className="inline-block w-[0.4em] text-center opacity-60">:</span>
      {ss.split("").map((d, i) => <Digit key={`s${i}`} d={d} />)}
    </div>
  );
}

/** Small live bars showing the ambient sound is actually playing. */
function LevelMeter() {
  const [lvl, setLvl] = useState(0);
  useEffect(() => {
    let raf = 0;
    const tick = () => { setLvl(noiseLevel()); raf = requestAnimationFrame(tick); };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, []);
  return (
    <div className="flex h-4 items-end gap-[3px]" title="Playing" data-level={lvl.toFixed(3)}>
      {Array.from({ length: 16 }).map((_, i) => (
        <span key={i} className="w-1 rounded-full bg-[var(--mode)] transition-[height] duration-75"
          style={{ height: `${Math.max(12, Math.min(100, lvl * 400 * (0.6 + 0.4 * Math.abs(Math.sin(i * 1.7 + lvl * 50)))))}%` }} />
      ))}
    </div>
  );
}

export default function TimerPage() {
  const t = useTimer();
  const { settings, tasks, subjects, todayPomos, profile } = useData();
  const [now, setNow] = useState(() => Date.now());
  const [focusView, setFocusView] = useState(false);
  const { kind: noise, volume: noiseVol, setKind: changeNoise, setVolume: setNoiseVol } = useAmbient();

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 200);
    return () => clearInterval(id);
  }, []);

  const remaining = remainingOf(t, now);
  const progress = Math.min(1, Math.max(0, 1 - remaining / t.plannedMs));
  const running = t.status === "running";
  const openTasks = tasks.filter((x) => x.status === "todo");
  const activeTask = tasks.find((x) => x.id === t.activeTaskId);
  const goal = profile?.daily_goal ?? 8;
  const goalPct = Math.min(1, todayPomos / goal);

  function toggle() {
    if (running) t.pause();
    else {
      if (typeof Notification !== "undefined" && Notification.permission === "default") Notification.requestPermission();
      t.start();
    }
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement).tagName;
      if (tag === "INPUT" || tag === "SELECT" || tag === "TEXTAREA") return;
      if (e.code === "Space") { e.preventDefault(); toggle(); }
      else if (e.key === "s") endSession(false);
      else if (e.key === "r") t.reset(settings);
      else if (e.key === "f") toggleFullscreen();
      else if (e.key === "Escape" && focusView) toggleFullscreen();
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  });

  function toggleFullscreen() {
    if (!focusView) {
      setFocusView(true);
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      setFocusView(false);
      if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
    }
  }
  useEffect(() => {
    // leaving browser fullscreen (Esc) also leaves focus mode
    const h = () => { if (!document.fullscreenElement) setFocusView(false); };
    document.addEventListener("fullscreenchange", h);
    return () => document.removeEventListener("fullscreenchange", h);
  }, []);


  const R = 150, C = 2 * Math.PI * R;
  const angle = progress * 2 * Math.PI - Math.PI / 2;
  const knob = { x: 180 + R * Math.cos(angle), y: 180 + R * Math.sin(angle) };

  const ring = (
    <div className={`relative mx-auto aspect-square w-full ${focusView ? "" : "max-w-[380px]"}`}>
      <motion.div
        className="absolute inset-[12%] rounded-full"
        style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--mode) 38%, transparent), transparent 70%)" }}
        animate={running ? { scale: [1, 1.08, 1], opacity: [0.6, 1, 0.6] } : { scale: 1, opacity: 0.45 }}
        transition={running ? { duration: 4, repeat: Infinity, ease: "easeInOut" } : { duration: 0.5 }}
      />
      <svg viewBox="0 0 360 360" className="relative h-full w-full">
        <defs>
          <linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="var(--mode)" />
            <stop offset="100%" stopColor="var(--mode-2)" />
          </linearGradient>
          <filter id="glow" x="-20%" y="-20%" width="140%" height="140%">
            <feGaussianBlur stdDeviation="6" result="b" />
            <feMerge><feMergeNode in="b" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>
        {/* tick marks */}
        {Array.from({ length: 60 }).map((_, i) => {
          const a = (i / 60) * 2 * Math.PI;
          const r1 = 170, r2 = i % 5 === 0 ? 162 : 166;
          return <line key={i} x1={180 + r1 * Math.sin(a)} y1={180 - r1 * Math.cos(a)} x2={180 + r2 * Math.sin(a)} y2={180 - r2 * Math.cos(a)} stroke="var(--line-strong)" strokeWidth={i % 5 === 0 ? 2 : 1} strokeLinecap="round" />;
        })}
        <circle cx="180" cy="180" r={R} fill="none" stroke="var(--line)" strokeWidth="14" />
        <circle
          cx="180" cy="180" r={R} fill="none" stroke="url(#ringGrad)" strokeWidth="14" strokeLinecap="round"
          strokeDasharray={C} strokeDashoffset={C * (1 - progress)} transform="rotate(-90 180 180)" filter="url(#glow)"
          style={{ transition: "stroke-dashoffset 0.3s linear" }}
        />
        {progress > 0.002 && <circle cx={knob.x} cy={knob.y} r="9" fill="var(--card-solid)" stroke="url(#ringGrad)" strokeWidth="4" />}
      </svg>
      <div className="absolute inset-0 flex flex-col items-center justify-center">
        <AnimatePresence mode="wait">
          <motion.div key={t.mode} initial={{ opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: 6 }}
            className="mb-2 rounded-full border border-line bg-card2 px-3 py-1 text-xs font-medium uppercase tracking-widest text-muted">
            {MODE_LABEL[t.mode]}
          </motion.div>
        </AnimatePresence>
        <Clock ms={remaining} />
        <div className="mt-3 h-5 text-sm text-muted">
          {t.status === "paused" ? (
            <motion.span animate={{ opacity: [1, 0.3, 1] }} transition={{ repeat: Infinity, duration: 1.6 }}>Paused</motion.span>
          ) : activeTask && t.mode === "focus" ? (
            <span className="line-clamp-1 max-w-[220px]">{activeTask.title}</span>
          ) : null}
        </div>
      </div>
    </div>
  );

  const controls = (
    <div className="flex items-center justify-center gap-4">
      <motion.button whileHover={{ rotate: -45 }} whileTap={{ scale: 0.9 }} onClick={() => t.reset(settings)} className="btn-ghost h-12 w-12 !rounded-full !p-0" title="Reset (R)"><RotateCcw size={18} /></motion.button>
      <motion.button whileTap={{ scale: 0.94 }} whileHover={{ scale: 1.03 }} onClick={toggle} className="btn-primary h-16 w-44 !rounded-full text-base">
        <AnimatePresence mode="wait" initial={false}>
          <motion.span key={running ? "p" : "s"} initial={{ opacity: 0, scale: 0.6 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.6 }} transition={{ duration: 0.15 }} className="flex items-center gap-2">
            {running ? <><Pause size={20} fill="currentColor" /> Pause</> : <><Play size={20} fill="currentColor" /> {t.status === "paused" ? "Resume" : "Start"}</>}
          </motion.span>
        </AnimatePresence>
      </motion.button>
      <motion.button whileHover={{ x: 3 }} whileTap={{ scale: 0.9 }} onClick={() => endSession(false)} className="btn-ghost h-12 w-12 !rounded-full !p-0" title="Skip (S)"><SkipForward size={18} /></motion.button>
    </div>
  );

  if (focusView)
    return createPortal(
      <motion.div
        initial={{ opacity: 0 }} animate={{ opacity: 1 }}
        className="fixed inset-0 z-[100] isolate flex flex-col items-center justify-center gap-10 overflow-hidden bg-bg p-6"
      >
        <Backdrop />
        <div className="w-full max-w-[min(70vh,560px)]">{ring}</div>
        {controls}
        <button onClick={toggleFullscreen} className="flex items-center gap-2 text-sm text-muted hover:text-fg cursor-pointer"><Minimize2 size={14} /> Exit focus mode <kbd>F</kbd> / <kbd>Esc</kbd></button>
      </motion.div>,
      document.body
    );

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
      <section className="card relative flex flex-col items-center gap-7 overflow-hidden !py-9">
        <div className="flex items-center gap-2">
          <div className="relative flex gap-1 rounded-2xl border border-line bg-card2 p-1">
          {(["focus", "short", "long"] as Mode[]).map((m) => (
            <button key={m} onClick={() => t.setMode(m, settings)} className={`relative rounded-xl px-4 py-2 text-sm cursor-pointer ${t.mode === m ? "text-white" : "text-muted hover:text-fg"}`}>
              {t.mode === m && (
                <motion.span layoutId="mode-pill" className="absolute inset-0 rounded-xl" style={{ background: "linear-gradient(135deg, var(--mode), var(--mode-2))" }} transition={{ type: "spring", stiffness: 400, damping: 32 }} />
              )}
              <span className="relative">{MODE_LABEL[m]}</span>
            </button>
          ))}
          </div>
          <QuickDurations />
        </div>

        {ring}
        {controls}

        <div className="flex items-center gap-2">
          {Array.from({ length: settings.long_every }).map((_, i) => (
            <motion.span key={i} className="h-2.5 rounded-full" animate={{ width: i < t.cycle ? 22 : 10, background: i < t.cycle ? "var(--mode)" : "var(--line-strong)" }} transition={{ type: "spring", stiffness: 300, damping: 24 }} />
          ))}
          <span className="ml-2 text-xs text-muted">{settings.long_every - t.cycle} until long break</span>
        </div>

        <AnimatePresence mode="wait">
          <motion.p key={t.mode} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="text-sm text-muted">{MODE_HINT[t.mode]}</motion.p>
        </AnimatePresence>

        <p className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-muted">
          <span><kbd>Space</kbd> start/pause</span><span><kbd>S</kbd> skip</span><span><kbd>R</kbd> reset</span>
          <button onClick={toggleFullscreen} className="flex items-center gap-1 hover:text-fg cursor-pointer"><Maximize2 size={11} /> <kbd>F</kbd> focus mode</button>
          <PipButton />
        </p>
      </section>

      <motion.aside className="space-y-4" initial="hidden" animate="show" variants={{ hidden: {}, show: { transition: { staggerChildren: 0.08, delayChildren: 0.1 } } }}>
        <motion.div variants={{ hidden: { opacity: 0, x: 16 }, show: { opacity: 1, x: 0 } }} className="card">
          <div className="flex items-center justify-between">
            <h2 className="flex items-center gap-2 font-medium"><Target size={16} className="text-mode" /> Today&apos;s goal</h2>
            <span className="text-sm text-muted"><span className="font-semibold text-fg">{todayPomos}</span> / {goal}</span>
          </div>
          <div className="mt-4 flex items-center gap-4">
            <svg viewBox="0 0 64 64" className="h-16 w-16 -rotate-90">
              <circle cx="32" cy="32" r="26" fill="none" stroke="var(--line)" strokeWidth="7" />
              <motion.circle cx="32" cy="32" r="26" fill="none" stroke="var(--mode)" strokeWidth="7" strokeLinecap="round" strokeDasharray={2 * Math.PI * 26}
                animate={{ strokeDashoffset: 2 * Math.PI * 26 * (1 - goalPct) }} transition={{ duration: 0.8, ease: "easeOut" }} />
            </svg>
            <div className="flex flex-wrap gap-1">
              {Array.from({ length: goal }).map((_, i) => (
                <motion.span key={i} initial={false} animate={{ scale: i < todayPomos ? 1 : 0.85, opacity: i < todayPomos ? 1 : 0.35 }} className="text-lg">🍅</motion.span>
              ))}
            </div>
          </div>
          {todayPomos >= goal && <motion.p initial={{ opacity: 0, y: 4 }} animate={{ opacity: 1, y: 0 }} className="mt-3 text-sm font-medium text-emerald-500">Daily goal reached. Amazing work! 🎯</motion.p>}
        </motion.div>

        <motion.div variants={{ hidden: { opacity: 0, x: 16 }, show: { opacity: 1, x: 0 } }} className="card space-y-3">
          <h2 className="flex items-center gap-2 font-medium"><ListTodo size={16} className="text-mode" /> Working on</h2>
          <select className="input" value={t.activeTaskId ?? ""} onChange={(e) => {
            const task = tasks.find((x) => x.id === e.target.value);
            t.setActiveTask(task?.id ?? null, task ? task.subject_id : undefined);
          }}>
            <option value="">No task</option>
            {openTasks.map((x) => <option key={x.id} value={x.id}>{x.title} ({x.done_pomos}/{x.est_pomos})</option>)}
          </select>
          <select className="input" value={t.activeSubjectId ?? ""} onChange={(e) => t.setActiveSubject(e.target.value || null)}>
            <option value="">No subject</option>
            {subjects.filter((s) => !s.archived).map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}
          </select>
          {activeTask && (
            <div>
              <div className="mb-1 flex justify-between text-xs text-muted"><span>Progress</span><span>{activeTask.done_pomos}/{activeTask.est_pomos}</span></div>
              <div className="h-1.5 overflow-hidden rounded-full bg-card2">
                <motion.div className="h-full rounded-full" style={{ background: "linear-gradient(90deg, var(--mode), var(--mode-2))" }} animate={{ width: `${Math.min(100, (activeTask.done_pomos / activeTask.est_pomos) * 100)}%` }} />
              </div>
            </div>
          )}
          <Link href="/tasks" className="inline-block text-sm text-mode hover:underline">Manage tasks →</Link>
        </motion.div>

        <motion.div variants={{ hidden: { opacity: 0, x: 16 }, show: { opacity: 1, x: 0 } }} className="card space-y-3">
          <h2 className="flex items-center gap-2 font-medium"><CloudRain size={16} className="text-mode" /> Ambient sound</h2>
          <div className="grid grid-cols-4 gap-1.5">
            {([["off", VolumeX], ["rain", CloudRain], ["brown", Waves], ["white", Wind]] as const).map(([k, Icon]) => (
              <button key={k} onClick={() => changeNoise(k)} className={`relative flex flex-col items-center gap-1 rounded-xl border py-2.5 text-xs capitalize cursor-pointer ${noise === k ? "border-transparent text-white" : "border-line text-muted hover:text-fg"}`}>
                {noise === k && <motion.span layoutId="noise-pill" className="absolute inset-0 rounded-xl" style={{ background: "linear-gradient(135deg, var(--mode), var(--mode-2))" }} />}
                <Icon size={16} className="relative" />
                <span className="relative">{k}</span>
              </button>
            ))}
          </div>
          <label className="flex items-center gap-2 text-sm text-muted">
            <Volume2 size={14} />
            <input type="range" min={0} max={100} value={noiseVol} className="w-full" onChange={(e) => setNoiseVol(+e.target.value)} />
            <span className="w-8 text-right text-xs tabular-nums">{noiseVol}%</span>
          </label>
          {noise !== "off" && <LevelMeter />}
        </motion.div>
      </motion.aside>
    </div>
  );
}
