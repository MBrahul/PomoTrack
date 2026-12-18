import type { Mode } from "@/lib/types";

export interface Room {
  id: string;
  code: string;
  name: string;
  owner_id: string;
  focus_min: number;
  short_min: number;
  long_min: number;
  long_every: number;
  mode: Mode;
  status: "idle" | "running" | "paused";
  ends_at: string | null;
  remaining_ms: number;
  cycle: number;
  updated_at: string;
  created_at: string;
}

export const roomDuration = (r: Pick<Room, "focus_min" | "short_min" | "long_min">, mode: Mode) =>
  (mode === "focus" ? r.focus_min : mode === "short" ? r.short_min : r.long_min) * 60_000;

export const roomRemaining = (r: Room, now = Date.now()) =>
  r.status === "running" && r.ends_at ? Math.max(0, new Date(r.ends_at).getTime() - now) : r.remaining_ms;

export function roomNext(r: Room): { mode: Mode; cycle: number } {
  if (r.mode !== "focus") return { mode: "focus", cycle: r.cycle };
  const cycle = r.cycle + 1;
  return cycle >= r.long_every ? { mode: "long", cycle: 0 } : { mode: "short", cycle };
}
