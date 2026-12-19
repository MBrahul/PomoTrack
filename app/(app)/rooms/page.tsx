"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import { DoorOpen, Plus, LogIn, Users, Crown, ArrowRight, Radio } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useData } from "@/stores/data";
import { toast } from "@/stores/toast";
import { MODE_LABEL } from "@/lib/types";
import { livePhase, type Room } from "@/lib/rooms";
import { fmt } from "@/components/TimerEngine";

type PublicRoom = Pick<Room, "id" | "code" | "name" | "description" | "emoji" | "focus_min" | "short_min" | "long_min" | "long_every" | "anchor_at"> & { members: number; joined: boolean };

function PublicRooms() {
  const [rooms, setRooms] = useState<PublicRoom[] | null>(null);
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    createClient().rpc("public_rooms").then(({ data }) => setRooms(data ?? []));
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  if (rooms && rooms.length === 0) return null;
  return (
    <section className="space-y-3">
      <h2 className="flex items-center gap-2 font-medium"><Radio size={16} className="text-emerald-500" /> Live public rooms <span className="text-xs font-normal text-muted">· always on, anyone can join</span></h2>
      {rooms === null ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{[0, 1, 2].map((i) => <div key={i} className="card h-36 animate-pulse" />)}</div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {rooms.map((r, i) => {
            const ph = livePhase(r, now);
            const focus = ph.mode === "focus";
            return (
              <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
                <Link href={`/rooms/${r.code}`} className="card group relative block h-full overflow-hidden !rounded-2xl hover:border-line-strong">
                  <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full opacity-25 blur-2xl" style={{ background: focus ? "var(--accent)" : "var(--short)" }} />
                  <div className="relative flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="truncate font-medium">{r.emoji ? `${r.emoji} ` : ""}{r.name}</div>
                      {r.description && <div className="mt-0.5 line-clamp-2 text-xs text-muted">{r.description}</div>}
                    </div>
                    <span className="flex shrink-0 items-center gap-1 rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-medium uppercase text-emerald-500">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Live
                    </span>
                  </div>
                  <div className="relative mt-4 flex items-end justify-between">
                    <div>
                      <div className="text-[10px] uppercase tracking-widest text-muted">{MODE_LABEL[ph.mode]}</div>
                      <div className="font-mono text-2xl font-semibold tabular-nums">{fmt(ph.endsAt - now)}</div>
                    </div>
                    <div className="text-right text-xs text-muted">
                      <div className="flex items-center justify-end gap-1"><Users size={12} /> {r.members} joined</div>
                      <div>{r.focus_min}/{r.short_min} min</div>
                    </div>
                  </div>
                  <div className="relative mt-3 flex items-center justify-end gap-1 text-sm text-mode">
                    {r.joined ? "Enter" : "Join"} <ArrowRight size={14} className="transition-transform group-hover:translate-x-1" />
                  </div>
                </Link>
              </motion.div>
            );
          })}
        </div>
      )}
    </section>
  );
}

type RoomRow = Room & { room_members: { count: number }[] };

export default function RoomsPage() {
  const router = useRouter();
  const userId = useData((s) => s.userId);
  const [rooms, setRooms] = useState<RoomRow[] | null>(null);
  const [name, setName] = useState("");
  const [focus, setFocus] = useState(25);
  const [brk, setBrk] = useState(5);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    createClient().from("rooms").select("*, room_members(count)").eq("is_public", false).order("updated_at", { ascending: false })
      .then(({ data }) => setRooms((data as RoomRow[]) ?? []));
  }, []);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    const { data, error } = await createClient().from("rooms")
      .insert({ name: name.trim(), focus_min: focus, short_min: brk, remaining_ms: focus * 60_000 }).select("code").single();
    setBusy(false);
    if (error) return toast({ kind: "error", title: "Couldn't create room", body: error.message });
    router.push(`/rooms/${data.code}`);
  }

  function join(e: React.FormEvent) {
    e.preventDefault();
    const c = code.trim().toUpperCase();
    if (c.length === 6) router.push(`/rooms/${c}`);
  }

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight"><DoorOpen className="text-mode" /> Study rooms</h1>
        <p className="mt-1 text-sm text-muted">One shared timer. Study together in real time with friends or classmates.</p>
      </div>

      <PublicRooms />

      <div className="grid gap-4 md:grid-cols-[1.4fr_1fr]">
        <form onSubmit={create} className="card space-y-3">
          <h2 className="flex items-center gap-2 font-medium"><Plus size={16} className="text-mode" /> Create a room</h2>
          <input className="input" placeholder="Room name, e.g. DSA grind 🔥" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <div className="grid grid-cols-2 gap-2">
            <label className="text-xs text-muted">Focus (min)<input className="input mt-1" type="number" min={1} max={180} value={focus} onChange={(e) => setFocus(Math.max(1, +e.target.value || 25))} /></label>
            <label className="text-xs text-muted">Break (min)<input className="input mt-1" type="number" min={1} max={60} value={brk} onChange={(e) => setBrk(Math.max(1, +e.target.value || 5))} /></label>
          </div>
          <button className="btn-primary w-full" disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create room"}</button>
        </form>

        <form onSubmit={join} className="card space-y-3">
          <h2 className="flex items-center gap-2 font-medium"><LogIn size={16} className="text-mode" /> Join with a code</h2>
          <input className="input text-center font-mono text-2xl uppercase tracking-[0.4em]" maxLength={6} placeholder="ABC123" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button className="btn-ghost w-full" disabled={code.length !== 6}>Join room</button>
        </form>
      </div>

      <h2 className="font-medium">Your rooms</h2>
      {rooms === null ? (
        <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map((i) => <div key={i} className="card h-28 animate-pulse" />)}</div>
      ) : rooms.length === 0 ? (
        <div className="card py-12 text-center text-muted">
          <div className="text-5xl">🏠</div>
          <p className="mt-3">No rooms yet. Create one and share the code.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {rooms.map((r, i) => (
            <motion.div key={r.id} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: i * 0.05 }}>
              <Link href={`/rooms/${r.code}`} className="card group block !rounded-2xl hover:border-line-strong">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 truncate font-medium">{r.owner_id === userId && <Crown size={13} className="text-amber-500" />}{r.name}</div>
                    <div className="mt-1 font-mono text-xs tracking-widest text-muted">{r.code}</div>
                  </div>
                  <span className={`rounded-full px-2 py-0.5 text-[10px] font-medium uppercase ${r.status === "running" ? "bg-emerald-500/15 text-emerald-500" : "bg-card2 text-muted"}`}>
                    {r.status === "running" ? `● ${MODE_LABEL[r.mode]}` : r.status}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between text-sm text-muted">
                  <span className="flex items-center gap-1.5"><Users size={13} /> {r.room_members?.[0]?.count ?? 1} members · {r.focus_min}/{r.short_min} min</span>
                  <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" />
                </div>
              </Link>
            </motion.div>
          ))}
        </div>
      )}
    </div>
  );
}
