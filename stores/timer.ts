"use client";
import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { Mode, SessionRow, Settings } from "@/lib/types";

export function durationMs(mode: Mode, s: Settings) {
  const min = mode === "focus" ? s.focus_min : mode === "short" ? s.short_min : s.long_min;
  return min * 60_000;
}

interface TimerState {
  mode: Mode;
  status: "idle" | "running" | "paused";
  endsAt: number | null;       // epoch ms while running
  remainingMs: number;         // valid while idle/paused
  plannedMs: number;
  startedAt: number | null;    // when this session first started
  cycle: number;               // completed focus sessions since last long break
  activeTaskId: string | null;
  activeSubjectId: string | null;

  syncDuration: (s: Settings) => void;
  setMode: (mode: Mode, s: Settings) => void;
  start: () => void;
  pause: () => void;
  reset: (s: Settings) => void;
  /** Ends the current session (completed or skipped), advances mode, returns the row to log (or null). */
  finish: (completed: boolean, s: Settings) => { row: SessionRow | null; autoStart: boolean };
  setActiveTask: (taskId: string | null, subjectId?: string | null) => void;
  setActiveSubject: (id: string | null) => void;
}

export function remainingOf(st: Pick<TimerState, "status" | "endsAt" | "remainingMs">, now = Date.now()) {
  return st.status === "running" && st.endsAt ? Math.max(0, st.endsAt - now) : st.remainingMs;
}

export const useTimer = create<TimerState>()(
  persist(
    (set, get) => ({
      mode: "focus",
      status: "idle",
      endsAt: null,
      remainingMs: 25 * 60_000,
      plannedMs: 25 * 60_000,
      startedAt: null,
      cycle: 0,
      activeTaskId: null,
      activeSubjectId: null,

      syncDuration(s) {
        const { status, mode } = get();
        if (status !== "idle") return;
        const ms = durationMs(mode, s);
        set({ remainingMs: ms, plannedMs: ms });
      },

      setMode(mode, s) {
        const ms = durationMs(mode, s);
        set({ mode, status: "idle", endsAt: null, remainingMs: ms, plannedMs: ms, startedAt: null });
      },

      start() {
        const { status, remainingMs, startedAt } = get();
        if (status === "running") return;
        const now = Date.now();
        set({ status: "running", endsAt: now + remainingMs, startedAt: startedAt ?? now });
      },

      pause() {
        const st = get();
        if (st.status !== "running") return;
        set({ status: "paused", remainingMs: remainingOf(st), endsAt: null });
      },

      reset(s) {
        const ms = durationMs(get().mode, s);
        set({ status: "idle", endsAt: null, remainingMs: ms, plannedMs: ms, startedAt: null });
      },

      finish(completed, s) {
        const st = get();
        const now = Date.now();
        const remaining = remainingOf(st, now);
        const actualSec = Math.round((st.plannedMs - (completed ? 0 : remaining)) / 1000);

        let row: SessionRow | null = null;
        // log completed sessions, and skipped focus sessions that ran at least a minute
        if (st.startedAt && (completed || (st.mode === "focus" && actualSec >= 60))) {
          row = {
            task_id: st.mode === "focus" ? st.activeTaskId : null,
            subject_id: st.mode === "focus" ? st.activeSubjectId : null,
            type: st.mode,
            planned_sec: Math.round(st.plannedMs / 1000),
            actual_sec: actualSec,
            started_at: new Date(st.startedAt).toISOString(),
            ended_at: new Date(now).toISOString(),
            completed,
          };
        }

        let next: Mode;
        let cycle = st.cycle;
        if (st.mode === "focus") {
          if (completed) cycle += 1;
          if (cycle >= s.long_every) { next = "long"; cycle = 0; } else next = "short";
        } else next = "focus";

        const ms = durationMs(next, s);
        const autoStart = completed && (next === "focus" ? s.auto_start_focus : s.auto_start_breaks);
        set({
          mode: next, cycle, plannedMs: ms, remainingMs: ms,
          status: autoStart ? "running" : "idle",
          endsAt: autoStart ? now + ms : null,
          startedAt: autoStart ? now : null,
        });
        return { row, autoStart };
      },

      setActiveTask(taskId, subjectId) {
        set({ activeTaskId: taskId, ...(subjectId !== undefined ? { activeSubjectId: subjectId } : {}) });
      },
      setActiveSubject(id) {
        set({ activeSubjectId: id });
      },
    }),
    { name: "pomotrack:timer" }
  )
);
