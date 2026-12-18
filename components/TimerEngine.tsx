"use client";
import { useEffect, useRef } from "react";
import { useTimer, remainingOf } from "@/stores/timer";
import { useData } from "@/stores/data";
import { saveSession } from "@/lib/sessionQueue";
import { playSound } from "@/lib/sound";
import { MODE_LABEL } from "@/lib/types";
import confetti from "canvas-confetti";
import { usePip, getDocPiP } from "@/stores/pip";

function celebrate() {
  const colors = ["#f43f5e", "#fb923c", "#facc15", "#10b981", "#6366f1"];
  confetti({ particleCount: 90, spread: 75, origin: { y: 0.65 }, colors, disableForReducedMotion: true });
  setTimeout(() => confetti({ particleCount: 50, angle: 60, spread: 60, origin: { x: 0, y: 0.7 }, colors, disableForReducedMotion: true }), 200);
  setTimeout(() => confetti({ particleCount: 50, angle: 120, spread: 60, origin: { x: 1, y: 0.7 }, colors, disableForReducedMotion: true }), 350);
}

export function fmt(ms: number) {
  const total = Math.ceil(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Ends the current session and does all side effects (log, sound, notify). */
export async function endSession(completed: boolean) {
  const data = useData.getState();
  const prevMode = useTimer.getState().mode;
  const { row } = useTimer.getState().finish(completed, data.settings);
  if (completed && prevMode === "focus") celebrate();
  if (completed) {
    playSound(data.settings.sound, data.settings.volume);
    if (typeof Notification !== "undefined" && Notification.permission === "granted") {
      const next = useTimer.getState().mode;
      new Notification(prevMode === "focus" ? "Focus session done 🎉" : "Break over", {
        body: `Next up: ${MODE_LABEL[next]}`,
        icon: "/icon.svg",
      });
    }
  }
  if (row) {
    if (row.type === "focus" && row.completed) data.bumpToday();
    const saved = await saveSession(row);
    if (row.task_id && row.completed) data.refreshTasks();
    if (saved && row.type === "focus") data.refreshGamification();
  }
}

/** Mounted once in the app shell: ticks, finishes sessions, keeps the tab title current. */
export function TimerEngine() {
  const settings = useData((s) => s.settings);
  const ending = useRef(false);

  useEffect(() => {
    useTimer.getState().syncDuration(settings);
  }, [settings]);

  const mode = useTimer((s) => s.mode);
  const status = useTimer((s) => s.status);
  const autoPip = useData((s) => s.settings.auto_pip);

  // Automatic picture-in-picture: Chrome calls this handler when you switch tabs, if the page is eligible
  // (it is playing audible media, e.g. ambient sound). We only offer it while the timer is running.
  useEffect(() => {
    if (!("mediaSession" in navigator) || !getDocPiP()) return;
    const ms = navigator.mediaSession as MediaSession & { setActionHandler(a: string, h: (() => void) | null): void };
    const enable = autoPip && status === "running";
    try {
      ms.setActionHandler("enterpictureinpicture", enable ? () => { usePip.getState().open().catch(() => {}); } : null);
    } catch { /* action not supported in this browser */ }
    return () => { try { ms.setActionHandler("enterpictureinpicture", null); } catch {} };
  }, [autoPip, status]);

  useEffect(() => {
    if (!("mediaSession" in navigator)) return;
    navigator.mediaSession.metadata = new MediaMetadata({ title: `PomoTrack · ${MODE_LABEL[mode]}`, artist: "Focus timer", artwork: [{ src: "/icon.svg", sizes: "any", type: "image/svg+xml" }] });
    navigator.mediaSession.playbackState = status === "running" ? "playing" : "paused";
  }, [mode, status]);
  useEffect(() => {
    document.documentElement.dataset.mode = mode;
    return () => { delete document.documentElement.dataset.mode; };
  }, [mode]);

  useEffect(() => {
    const id = setInterval(() => {
      const st = useTimer.getState();
      const rem = remainingOf(st);
      document.title = st.status === "idle" ? "PomoTrack" : `${fmt(rem)} · ${MODE_LABEL[st.mode]}`;
      if (st.status === "running" && rem <= 0 && !ending.current) {
        ending.current = true;
        endSession(true).finally(() => (ending.current = false));
      }
    }, 250);
    return () => clearInterval(id);
  }, []);

  return null;
}
