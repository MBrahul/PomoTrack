"use client";
import { useEffect, useState } from "react";
import { usePip, getDocPiP } from "@/stores/pip";
import { createPortal } from "react-dom";
import { PictureInPicture2, Pause, Play, SkipForward } from "lucide-react";
import { useTimer, remainingOf } from "@/stores/timer";
import { useData } from "@/stores/data";
import { endSession, fmt } from "@/components/TimerEngine";
import { MODE_LABEL } from "@/lib/types";

function MiniTimer() {
  const t = useTimer();
  const [now, setNow] = useState(Date.now());
  useEffect(() => { const id = setInterval(() => setNow(Date.now()), 250); return () => clearInterval(id); }, []);
  const rem = remainingOf(t, now);
  const progress = Math.min(1, Math.max(0, 1 - rem / t.plannedMs));
  const running = t.status === "running";
  const task = useData.getState().tasks.find((x) => x.id === t.activeTaskId);
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-2 overflow-hidden p-3 select-none" style={{ background: "var(--bg)", color: "var(--fg)" }}>
      <div className="absolute inset-0 -z-10 opacity-40" style={{ background: "radial-gradient(circle at 50% 30%, var(--mode), transparent 65%)" }} />
      <div className="text-[10px] font-semibold uppercase tracking-[0.2em] text-muted">{MODE_LABEL[t.mode]}</div>
      <div className="font-mono text-5xl font-semibold tabular-nums">{fmt(rem)}</div>
      {task && t.mode === "focus" && <div className="max-w-full truncate text-xs text-muted">{task.title}</div>}
      <div className="h-1.5 w-full max-w-[220px] overflow-hidden rounded-full" style={{ background: "var(--card2)" }}>
        <div className="h-full rounded-full" style={{ width: `${progress * 100}%`, background: "linear-gradient(90deg, var(--mode), var(--mode-2))" }} />
      </div>
      <div className="mt-1 flex gap-2">
        <button onClick={() => (running ? t.pause() : t.start())} className="btn-primary !rounded-full !px-5 !py-2">
          {running ? <Pause size={16} fill="currentColor" /> : <Play size={16} fill="currentColor" />}
        </button>
        <button onClick={() => endSession(false)} className="btn-ghost !rounded-full !px-3 !py-2"><SkipForward size={16} /></button>
      </div>
    </div>
  );
}

/** Renders the mini timer into the PiP window whenever it's open (mounted once in the app shell). */
export function PipPortal() {
  const win = usePip((s) => s.win);
  const mode = useTimer((s) => s.mode);
  const theme = useData((s) => s.settings.theme);
  useEffect(() => {
    if (!win) return;
    win.document.documentElement.className = document.documentElement.className;
    win.document.documentElement.dataset.mode = mode;
  }, [win, mode, theme]);
  return win ? createPortal(<MiniTimer />, win.document.body) : null;
}

/** "Mini timer" button for opening it manually. */
export function PipButton() {
  const [supported, setSupported] = useState(false);
  const { win, open, close } = usePip();
  useEffect(() => setSupported(!!getDocPiP()), []);
  if (!supported) return null;
  return (
    <button onClick={() => (win ? close() : open())} className="flex items-center gap-1 hover:text-fg cursor-pointer" title="Floating mini timer">
      <PictureInPicture2 size={11} /> {win ? "Close mini timer" : "Mini timer"}
    </button>
  );
}
