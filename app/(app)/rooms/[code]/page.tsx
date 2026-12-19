"use client";
import { use, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, Check, Copy, Crown, LogOut, Pause, Play, RotateCcw, Settings2, SkipForward, Trash2, Users, Radio } from "lucide-react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { useData } from "@/stores/data";
import { toast } from "@/stores/toast";
import { saveSession } from "@/lib/sessionQueue";
import { playSound } from "@/lib/sound";
import { MODE_LABEL, type Mode } from "@/lib/types";
import { liveRoom, roomDuration, roomNext, roomRemaining, type Room } from "@/lib/rooms";
import { RoomChat } from "@/components/RoomChat";
import { useSocial } from "@/stores/social";
import { LevelAvatar } from "@/components/LevelAvatar";
import { fmt } from "@/components/TimerEngine";

type Peer = { user_id: string; name: string; avatar_url: string | null; xp: number; online_at: string };

export default function RoomPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = use(params);
  const router = useRouter();
  const { userId, profile, settings } = useData();
  const sb = useMemo(() => createClient(), []);
  const [baseRoom, setRoom] = useState<Room | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [error, setError] = useState("");
  const [peers, setPeers] = useState<Peer[]>([]);
  const [copied, setCopied] = useState(false);
  const [showSettings, setShowSettings] = useState(false);
  const joinedAt = useRef(Date.now());
  const advancedFor = useRef<string | null>(null);
  const channel = useRef<RealtimeChannel | null>(null);

  const isAdmin = useSocial((s) => s.isAdmin);
  const room = useMemo(() => (baseRoom ? liveRoom(baseRoom, now) : null), [baseRoom, now]);
  const isPublic = !!room?.is_public;
  const isHost = !isPublic && room?.owner_id === userId;
  const canDelete = isHost || (isPublic && isAdmin);

  const fetchRoom = useCallback(async () => {
    const { data } = await sb.from("rooms").select("*").eq("code", code.toUpperCase()).maybeSingle();
    if (data) setRoom(data as Room);
    return data as Room | null;
  }, [sb, code]);

  // join + initial load
  useEffect(() => {
    (async () => {
      const { error } = await sb.rpc("join_room", { p_code: code });
      if (error) return setError(error.message);
      const r = await fetchRoom();
      if (!r) setError("Room not found");
    })();
  }, [sb, code, fetchRoom]);

  // realtime: room row changes + presence
  useEffect(() => {
    if (!baseRoom?.id || !userId || !profile) return;
    const room = baseRoom;
    const ch = sb.channel(`room:${room.id}`, { config: { presence: { key: userId } } });
    ch.on("postgres_changes", { event: "UPDATE", schema: "public", table: "rooms", filter: `id=eq.${room.id}` }, (p) => setRoom(p.new as Room))
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "rooms", filter: `id=eq.${room.id}` }, () => { toast({ title: "The host closed this room" }); router.push("/rooms"); })
      .on("presence", { event: "sync" }, () => {
        const state = ch.presenceState<Peer>();
        setPeers(Object.values(state).map((arr) => arr[0]).filter(Boolean));
      })
      .subscribe(async (status) => {
        if (status === "SUBSCRIBED") {
          await ch.track({ user_id: userId, name: profile.name ?? profile.username, avatar_url: profile.avatar_url, xp: profile.xp, online_at: new Date().toISOString() });
        }
      });
    channel.current = ch;
    const onVis = () => { if (document.visibilityState === "visible") fetchRoom(); };
    document.addEventListener("visibilitychange", onVis);
    return () => { document.removeEventListener("visibilitychange", onVis); sb.removeChannel(ch); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [baseRoom?.id, userId, sb]);

  useEffect(() => {
    useSocial.getState().setActiveRoom(baseRoom?.id ?? null);
    return () => useSocial.getState().setActiveRoom(null);
  }, [baseRoom?.id]);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, []);

  // phase end: any member advances (idempotent server-side); each member logs their own focus session
  useEffect(() => {
    if (!room || room.is_public || room.status !== "running" || !room.ends_at) return;
    if (roomRemaining(room, now) > 0 || advancedFor.current === room.ends_at) return;
    advancedFor.current = room.ends_at;
    const endsAt = new Date(room.ends_at).getTime();
    playSound(settings.sound, settings.volume);
    if (room.mode === "focus") {
      const planned = room.focus_min * 60;
      const start = endsAt - planned * 1000;
      const actual = Math.round((endsAt - Math.max(start, joinedAt.current)) / 1000);
      if (actual >= 60) {
        saveSession({
          task_id: null, subject_id: null, room_id: room.id, type: "focus", planned_sec: planned, actual_sec: actual,
          started_at: new Date(Math.max(start, joinedAt.current)).toISOString(), ended_at: new Date(endsAt).toISOString(),
          completed: actual >= planned * 0.8,
        }).then((ok) => {
          if (ok) { useData.getState().bumpToday(); useData.getState().refreshGamification(); }
        });
      }
    }
    sb.rpc("room_advance", { p_room: room.id, p_expected_end: room.ends_at }).then(() => setTimeout(fetchRoom, 800));
  }, [room, now, sb, settings.sound, settings.volume, fetchRoom]);

  // public rooms: the phase is clock-derived; when a focus phase we were present for ends, log it
  const lastPhase = useRef<{ mode: Mode; ends_at: string; focus_min: number } | null>(null);
  useEffect(() => {
    if (!room?.is_public || !room.ends_at) return;
    const prev = lastPhase.current;
    lastPhase.current = { mode: room.mode, ends_at: room.ends_at, focus_min: room.focus_min };
    if (!prev || prev.ends_at === room.ends_at) return;
    playSound(settings.sound, settings.volume);
    if (prev.mode !== "focus") return;
    const endsAt = new Date(prev.ends_at).getTime();
    const planned = prev.focus_min * 60;
    const from = Math.max(endsAt - planned * 1000, joinedAt.current);
    const actual = Math.round((endsAt - from) / 1000);
    if (actual < 60 || document.visibilityState === "hidden" && Date.now() - endsAt > 5 * 60_000) return;
    saveSession({
      task_id: null, subject_id: null, room_id: room.id, type: "focus", planned_sec: planned, actual_sec: actual,
      started_at: new Date(from).toISOString(), ended_at: new Date(endsAt).toISOString(), completed: actual >= planned * 0.8,
    }).then((ok) => { if (ok) { useData.getState().bumpToday(); useData.getState().refreshGamification(); } });
  }, [room?.is_public, room?.ends_at, room?.mode, room?.focus_min, room?.id, settings.sound, settings.volume]);

  async function update(patch: Partial<Room>) {
    if (!room) return;
    setRoom({ ...baseRoom!, ...patch });
    const { error } = await sb.from("rooms").update({ ...patch, updated_at: new Date().toISOString() }).eq("id", room.id);
    if (error) { toast({ kind: "error", title: "Couldn't update room", body: error.message }); fetchRoom(); }
  }

  if (error)
    return (
      <div className="card mx-auto max-w-md py-14 text-center">
        <div className="text-5xl">🚪</div>
        <p className="mt-3 font-medium">{error}</p>
        <Link href="/rooms" className="btn-ghost mt-5">Back to rooms</Link>
      </div>
    );
  if (!room) return <div className="card mx-auto h-96 max-w-3xl animate-pulse" />;

  const remaining = roomRemaining(room, now);
  const total = roomDuration(room, room.mode);
  const progress = Math.min(1, Math.max(0, 1 - remaining / total));
  const running = room.status === "running";
  const R = 150, C = 2 * Math.PI * R;
  const modeColor = room.mode === "focus" ? ["var(--accent)", "var(--accent-2)"] : room.mode === "short" ? ["var(--short)", "var(--short-2)"] : ["var(--long)", "var(--long-2)"];

  const host = {
    toggle: () => running
      ? update({ status: "paused", remaining_ms: remaining, ends_at: null })
      : update({ status: "running", ends_at: new Date(Date.now() + room.remaining_ms).toISOString() }),
    reset: () => update({ status: "idle", ends_at: null, remaining_ms: total }),
    skip: () => { const n = roomNext(room); update({ mode: n.mode, cycle: n.cycle, status: "idle", ends_at: null, remaining_ms: roomDuration(room, n.mode) }); },
    setMode: (m: Mode) => update({ mode: m, status: "idle", ends_at: null, remaining_ms: roomDuration(room, m) }),
  };

  async function leave() {
    if (!confirm("Leave this room?")) return;
    await sb.from("room_members").delete().eq("room_id", room!.id).eq("user_id", userId!);
    router.push("/rooms");
  }
  async function destroy() {
    if (!confirm("Delete this room for everyone?")) return;
    await sb.from("rooms").delete().eq("id", room!.id);
    router.push("/rooms");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_320px]" style={{ ["--mode" as string]: modeColor[0], ["--mode-2" as string]: modeColor[1] }}>
      <section className="card relative flex flex-col items-center gap-6 overflow-hidden !py-8">
        <div className="flex w-full items-center justify-between gap-3">
          <Link href="/rooms" className="flex items-center gap-1 text-sm text-muted hover:text-fg"><ArrowLeft size={15} /> Rooms</Link>
          <button onClick={() => { navigator.clipboard.writeText(`${window.location.origin}/rooms/${room.code}`); setCopied(true); setTimeout(() => setCopied(false), 1500); }}
            className="flex items-center gap-2 rounded-xl border border-line bg-card2 px-3 py-1.5 font-mono text-sm tracking-widest cursor-pointer hover:border-line-strong">
            {room.code} {copied ? <Check size={13} /> : <Copy size={13} />}
          </button>
        </div>

        <div className="text-center">
          <h1 className="text-2xl font-semibold tracking-tight">{room.emoji ? `${room.emoji} ` : ""}{room.name}</h1>
          {isPublic ? (
            <>
              <p className="mt-1 flex items-center justify-center gap-1.5 text-sm text-emerald-500"><Radio size={14} className="animate-pulse" /> Live 24/7 · join any time</p>
              {room.description && <p className="mt-1 text-sm text-muted">{room.description}</p>}
            </>
          ) : <p className="text-sm text-muted">{isHost ? "You're the host and control the timer." : "The host controls the timer. Just focus."}</p>}
        </div>

        {isHost && (
          <div className="flex gap-1 rounded-2xl border border-line bg-card2 p-1">
            {(["focus", "short", "long"] as Mode[]).map((m) => (
              <button key={m} onClick={() => host.setMode(m)} className={`relative rounded-xl px-3.5 py-1.5 text-sm cursor-pointer ${room.mode === m ? "text-white" : "text-muted hover:text-fg"}`}>
                {room.mode === m && <motion.span layoutId="room-mode" className="absolute inset-0 rounded-xl" style={{ background: "linear-gradient(135deg, var(--mode), var(--mode-2))" }} />}
                <span className="relative">{MODE_LABEL[m]}</span>
              </button>
            ))}
          </div>
        )}

        <div className="relative aspect-square w-full max-w-[340px]">
          <motion.div className="absolute inset-[12%] rounded-full" style={{ background: "radial-gradient(circle, color-mix(in srgb, var(--mode) 38%, transparent), transparent 70%)" }}
            animate={running ? { scale: [1, 1.08, 1], opacity: [0.6, 1, 0.6] } : { scale: 1, opacity: 0.45 }} transition={running ? { duration: 4, repeat: Infinity } : {}} />
          <svg viewBox="0 0 360 360" className="relative h-full w-full -rotate-90">
            <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0%" stopColor="var(--mode)" /><stop offset="100%" stopColor="var(--mode-2)" /></linearGradient></defs>
            <circle cx="180" cy="180" r={R} fill="none" stroke="var(--line)" strokeWidth="14" />
            <circle cx="180" cy="180" r={R} fill="none" stroke="url(#rg)" strokeWidth="14" strokeLinecap="round" strokeDasharray={C} strokeDashoffset={C * (1 - progress)} style={{ transition: "stroke-dashoffset 0.3s linear" }} />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="mb-2 rounded-full border border-line bg-card2 px-3 py-1 text-xs font-medium uppercase tracking-widest text-muted">{MODE_LABEL[room.mode]}</span>
            <span className="font-mono text-7xl font-semibold tabular-nums tracking-tight">{fmt(remaining)}</span>
            <span className="mt-2 h-5 text-sm text-muted">{room.status === "paused" ? "Paused by host" : room.status === "idle" ? (isHost ? "Press start when everyone's ready" : "Waiting for host…") : `${peers.length} focusing together`}</span>
          </div>
        </div>

        {isHost && (
          <div className="flex items-center gap-4">
            <motion.button whileTap={{ scale: 0.9 }} onClick={host.reset} className="btn-ghost h-12 w-12 !rounded-full !p-0" title="Reset"><RotateCcw size={18} /></motion.button>
            <motion.button whileTap={{ scale: 0.94 }} onClick={host.toggle} className="btn-primary h-16 w-44 !rounded-full text-base">
              {running ? <><Pause size={20} fill="currentColor" /> Pause</> : <><Play size={20} fill="currentColor" /> {room.status === "paused" ? "Resume" : "Start"}</>}
            </motion.button>
            <motion.button whileTap={{ scale: 0.9 }} onClick={host.skip} className="btn-ghost h-12 w-12 !rounded-full !p-0" title="Skip"><SkipForward size={18} /></motion.button>
          </div>
        )}

        <div className="flex items-center gap-2">
          {Array.from({ length: room.long_every }).map((_, i) => (
            <motion.span key={i} className="h-2.5 rounded-full" animate={{ width: i < room.cycle ? 22 : 10, background: i < room.cycle ? "var(--mode)" : "var(--line-strong)" }} />
          ))}
        </div>
      </section>

      <aside className="space-y-4">
        {userId && <RoomChat sb={sb} roomId={room.id} userId={userId} isAdmin={isAdmin} className="h-[420px]" />}
        <div className="card">
          <h2 className="mb-3 flex items-center gap-2 font-medium"><Users size={16} className="text-mode" /> Online now <span className="text-muted">· {peers.length}</span></h2>
          <ul className="space-y-2">
            <AnimatePresence initial={false}>
              {peers.map((p) => (
                <motion.li key={p.user_id} layout initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: 10 }} className="flex items-center gap-3">
                  <span className="relative">
                    <LevelAvatar name={p.name} url={p.avatar_url} xp={p.xp} seed={p.user_id} size={36} />
                    <span className="absolute -left-0.5 -top-0.5 h-3 w-3 rounded-full border-2 border-[var(--card-solid)] bg-emerald-500" />
                  </span>
                  <span className="flex-1 truncate text-sm">{p.name}{p.user_id === userId && <span className="text-muted"> (you)</span>}</span>
                  {p.user_id === room.owner_id && <Crown size={14} className="text-amber-500" />}
                </motion.li>
              ))}
            </AnimatePresence>
          </ul>
        </div>

        <div className="card space-y-3 text-sm">
          <div className="flex items-center justify-between text-muted">
            <span>Focus / short / long</span>
            <span className="font-medium text-fg">{room.focus_min} / {room.short_min} / {room.long_min} min</span>
          </div>
          {isHost && (
            <>
              <button onClick={() => setShowSettings((s) => !s)} className="btn-ghost w-full !py-2"><Settings2 size={14} /> Timer settings</button>
              <AnimatePresence>
                {showSettings && (
                  <motion.form initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="grid grid-cols-3 gap-2 overflow-hidden"
                    onSubmit={(e) => {
                      e.preventDefault();
                      const f = new FormData(e.currentTarget);
                      const next = { focus_min: +f.get("focus")! || 25, short_min: +f.get("short")! || 5, long_min: +f.get("long")! || 15 };
                      update({ ...next, ...(room.status === "idle" ? { remaining_ms: roomDuration(next, room.mode) } : {}) });
                      setShowSettings(false);
                    }}>
                    <input name="focus" className="input" type="number" min={1} max={180} defaultValue={room.focus_min} title="Focus" />
                    <input name="short" className="input" type="number" min={1} max={60} defaultValue={room.short_min} title="Short break" />
                    <input name="long" className="input" type="number" min={1} max={90} defaultValue={room.long_min} title="Long break" />
                    <button className="btn-primary col-span-3 !py-2">Save</button>
                  </motion.form>
                )}
              </AnimatePresence>
            </>
          )}
          {canDelete && <button onClick={destroy} className="btn w-full !py-2 text-red-500 hover:bg-red-500/10"><Trash2 size={14} /> Delete room</button>}
          {!isHost && !isPublic && <button onClick={leave} className="btn w-full !py-2 text-muted hover:bg-card2"><LogOut size={14} /> Leave room</button>}
          <p className="text-xs text-muted">Finished focus phases count toward your stats, XP and streak.</p>
        </div>
      </aside>
    </div>
  );
}
