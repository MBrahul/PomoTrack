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
  is_public: boolean;
  description: string | null;
  emoji: string | null;
  anchor_at: string;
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

/**
 * Public rooms are always live: the current phase is a pure function of the clock,
 * so every visitor computes the same timer with no host and no database writes.
 */
export function livePhase(r: Pick<Room, "focus_min" | "short_min" | "long_min" | "long_every" | "anchor_at">, now = Date.now()) {
  const phases: Mode[] = [];
  for (let i = 0; i < r.long_every; i++) phases.push("focus", i === r.long_every - 1 ? "long" : "short");
  const lens = phases.map((m) => roomDuration(r, m));
  const total = lens.reduce((a, b) => a + b, 0);
  const anchor = new Date(r.anchor_at).getTime();
  const elapsed = (((now - anchor) % total) + total) % total;
  let acc = 0;
  for (let i = 0; i < phases.length; i++) {
    if (elapsed < acc + lens[i]) {
      const endsAt = now + (acc + lens[i] - elapsed);
      return { mode: phases[i], cycle: Math.floor(i / 2) + (phases[i] === "focus" ? 0 : 1), endsAt, index: i };
    }
    acc += lens[i];
  }
  return { mode: "focus" as Mode, cycle: 0, endsAt: now + lens[0], index: 0 };
}

/** The room as it is right now: public rooms get their clock-derived state. */
export function liveRoom(r: Room, now = Date.now()): Room {
  if (!r.is_public) return r;
  const p = livePhase(r, now);
  return { ...r, mode: p.mode, cycle: p.cycle % r.long_every, status: "running", ends_at: new Date(p.endsAt).toISOString(), remaining_ms: p.endsAt - now };
}
