"use client";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { ExternalLink, Plus, Radio, ShieldCheck, Trash2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/stores/toast";
import type { Room } from "@/lib/rooms";

type PublicRoom = Pick<Room, "id" | "code" | "name" | "description" | "emoji" | "focus_min" | "short_min" | "long_min" | "long_every"> & { members: number };

const PRESETS = [
  { label: "Classic 25/5", focus: 25, short: 5, long: 15 },
  { label: "Deep 50/10", focus: 50, short: 10, long: 20 },
  { label: "Marathon 90/20", focus: 90, short: 20, long: 30 },
];

export default function AdminPage() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [rooms, setRooms] = useState<PublicRoom[] | null>(null);
  const [form, setForm] = useState({ name: "", emoji: "📚", description: "", focus: 25, short: 5, long: 15, every: 4 });
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => {
    createClient().rpc("public_rooms").then(({ data }) => setRooms(data ?? []));
  }, []);

  useEffect(() => {
    createClient().rpc("is_admin").then(({ data }) => {
      setAllowed(!!data);
      if (data) load();
    });
  }, [load]);

  async function create(e: React.FormEvent) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    const { error } = await createClient().from("rooms").insert({
      name: form.name.trim(), emoji: form.emoji.trim() || null, description: form.description.trim() || null, is_public: true,
      focus_min: form.focus, short_min: form.short, long_min: form.long, long_every: form.every,
      status: "running", remaining_ms: form.focus * 60_000,
    });
    setBusy(false);
    if (error) return toast({ kind: "error", title: "Couldn't create room", body: error.message });
    toast({ icon: "📡", title: `"${form.name.trim()}" is live` });
    setForm((f) => ({ ...f, name: "", description: "" }));
    load();
  }

  async function remove(r: PublicRoom) {
    if (!confirm(`Delete "${r.name}"? Everyone in it will be removed and its chat is deleted.`)) return;
    const { error } = await createClient().from("rooms").delete().eq("id", r.id);
    if (error) return toast({ kind: "error", title: error.message });
    setRooms((l) => l?.filter((x) => x.id !== r.id) ?? l);
  }

  if (allowed === null) return <div className="card mx-auto h-64 max-w-3xl animate-pulse" />;
  if (!allowed)
    return (
      <div className="card mx-auto max-w-md py-14 text-center">
        <div className="text-5xl">🔒</div>
        <p className="mt-3 font-medium">Admins only</p>
        <Link href="/timer" className="btn-ghost mt-5">Back to timer</Link>
      </div>
    );

  const num = (k: "focus" | "short" | "long" | "every", min: number, max: number) => (e: React.ChangeEvent<HTMLInputElement>) =>
    setForm((f) => ({ ...f, [k]: Math.min(max, Math.max(min, Number(e.target.value) || min)) }));

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight"><ShieldCheck className="text-mode" /> Admin</h1>
        <p className="mt-1 text-sm text-muted">Public rooms are always live. Their timer loops on its own, so anyone can drop in and study.</p>
      </div>

      <form onSubmit={create} className="card space-y-3">
        <h2 className="flex items-center gap-2 font-medium"><Plus size={16} className="text-mode" /> New public room</h2>
        <div className="grid grid-cols-[72px_1fr] gap-2">
          <input className="input text-center text-xl" maxLength={8} value={form.emoji} onChange={(e) => setForm({ ...form, emoji: e.target.value })} aria-label="Emoji" />
          <input className="input" maxLength={60} placeholder="Room name, e.g. Silent Library" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        </div>
        <input className="input" maxLength={200} placeholder="Short description (optional)" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => {
            const active = form.focus === p.focus && form.short === p.short && form.long === p.long;
            return (
              <button type="button" key={p.label} onClick={() => setForm({ ...form, focus: p.focus, short: p.short, long: p.long })}
                className={`rounded-lg border px-3 py-1.5 text-xs cursor-pointer ${active ? "border-transparent text-white" : "border-line text-muted hover:text-fg"}`}
                style={active ? { background: "linear-gradient(135deg, var(--mode), var(--mode-2))" } : undefined}>{p.label}</button>
            );
          })}
        </div>
        <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
          <label className="text-xs text-muted">Focus (min)<input className="input mt-1" type="number" min={1} max={180} value={form.focus} onChange={num("focus", 1, 180)} /></label>
          <label className="text-xs text-muted">Short break<input className="input mt-1" type="number" min={1} max={60} value={form.short} onChange={num("short", 1, 60)} /></label>
          <label className="text-xs text-muted">Long break<input className="input mt-1" type="number" min={1} max={90} value={form.long} onChange={num("long", 1, 90)} /></label>
          <label className="text-xs text-muted">Long break every<input className="input mt-1" type="number" min={2} max={12} value={form.every} onChange={num("every", 2, 12)} /></label>
        </div>
        <button className="btn-primary w-full" disabled={busy || !form.name.trim()}><Radio size={15} /> {busy ? "Creating…" : "Create live room"}</button>
      </form>

      <h2 className="font-medium">Public rooms {rooms && <span className="text-muted">· {rooms.length}</span>}</h2>
      {rooms === null ? (
        <div className="card h-24 animate-pulse" />
      ) : rooms.length === 0 ? (
        <div className="card py-10 text-center text-sm text-muted">No public rooms yet. Create the first one above.</div>
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {rooms.map((r) => (
              <motion.li key={r.id} layout exit={{ opacity: 0, x: 30 }} className="card flex items-center gap-3 !rounded-2xl !py-3">
                <span className="text-2xl">{r.emoji || "📡"}</span>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{r.name}</div>
                  <div className="truncate text-xs text-muted">
                    {r.focus_min}/{r.short_min}/{r.long_min} min · long every {r.long_every} · <Users size={11} className="inline" /> {r.members} joined · {r.code}
                  </div>
                </div>
                <Link href={`/rooms/${r.code}`} className="rounded-lg p-2 text-muted hover:bg-card2 hover:text-fg" title="Open"><ExternalLink size={16} /></Link>
                <button onClick={() => remove(r)} className="rounded-lg p-2 text-muted hover:bg-red-500/10 hover:text-red-500 cursor-pointer" title="Delete"><Trash2 size={16} /></button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}
