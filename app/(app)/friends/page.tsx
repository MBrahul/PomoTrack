"use client";
import { Suspense, useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Check, Copy, RefreshCw, UserPlus, Users, Link2, UserMinus, Trophy, Search, MessageCircle, Inbox } from "lucide-react";
import { FriendButton, type Relation } from "@/components/FriendButton";
import { useSocial } from "@/stores/social";
import { createClient } from "@/lib/supabase/client";
import { useData } from "@/stores/data";
import { LevelAvatar } from "@/components/LevelAvatar";
import { toast } from "@/stores/toast";
import { levelInfo } from "@/lib/level";

type Person = { user_id: string; name: string; username: string; avatar_url: string | null; xp: number };
type Req = Person & { direction: "incoming" | "outgoing"; created_at: string };
type Hit = Person & { relation: Relation };

function PersonRow({ p, right }: { p: Person; right: React.ReactNode }) {
  return (
    <div className="flex items-center gap-3 py-2">
      <LevelAvatar name={p.name} url={p.avatar_url} xp={p.xp} seed={p.user_id} size={38} />
      <Link href={`/u/${p.username}`} className="min-w-0 flex-1 hover:text-mode">
        <div className="truncate text-sm font-medium">{p.name}</div>
        <div className="truncate text-xs text-muted">@{p.username} · Level {levelInfo(p.xp).level}</div>
      </Link>
      {right}
    </div>
  );
}

type Friend = { user_id: string; name: string; username: string; avatar_url: string | null; xp: number; public_profile: boolean; week_sec: number; since: string };

function FriendsInner() {
  const params = useSearchParams();
  const { profile } = useData();
  const [friends, setFriends] = useState<Friend[] | null>(null);
  const [code, setCode] = useState(params.get("code") ?? "");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<"code" | "link" | null>(null);

  const load = useCallback(() => {
    createClient().rpc("my_friends").then(({ data }) => setFriends((data ?? []).map((f: Friend) => ({ ...f, week_sec: Number(f.week_sec) }))));
  }, []);
  useEffect(load, [load]);

  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);
  const [requests, setRequests] = useState<Req[]>([]);
  const incomingCount = useSocial((s) => s.incomingRequests);
  const loadRequests = useCallback(() => {
    createClient().rpc("my_friend_requests").then(({ data }) => setRequests(data ?? []));
  }, []);
  useEffect(loadRequests, [loadRequests, incomingCount]);
  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits(null); return; }
    const id = setTimeout(() => {
      createClient().rpc("search_users", { p_query: term }).then(({ data }) => setHits(data ?? []));
    }, 250);
    return () => clearTimeout(id);
  }, [q]);
  const onRelChange = (r: Relation) => { if (r === "friend") load(); loadRequests(); };

  async function add(e?: React.FormEvent) {
    e?.preventDefault();
    if (!code.trim()) return;
    setBusy(true);
    const { data, error } = await createClient().rpc("add_friend", { p_code: code });
    setBusy(false);
    if (error) return toast({ kind: "error", title: error.message });
    toast({ icon: "🤝", title: `You and ${data} are now friends` });
    setCode("");
    load();
    useData.getState().refreshGamification();
  }

  async function remove(f: Friend) {
    if (!confirm(`Remove ${f.name} from friends?`)) return;
    await createClient().rpc("remove_friend", { p_friend: f.user_id });
    setFriends((l) => l?.filter((x) => x.user_id !== f.user_id) ?? null);
  }

  async function regenerate() {
    if (!confirm("Generate a new code? Your old code will stop working.")) return;
    const { data } = await createClient().rpc("regenerate_invite_code");
    if (data) useData.setState({ profile: { ...profile!, invite_code: data } });
  }

  function copy(kind: "code" | "link") {
    const text = kind === "code" ? profile!.invite_code : `${window.location.origin}/friends?code=${profile!.invite_code}`;
    navigator.clipboard.writeText(text);
    setCopied(kind);
    setTimeout(() => setCopied(null), 1500);
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight"><Users className="text-mode" /> Friends</h1>
        <p className="mt-1 text-sm text-muted">Study together, compare progress, keep each other going.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        <div className="card relative overflow-hidden">
          <div className="absolute -right-10 -top-10 h-32 w-32 rounded-full opacity-25 blur-2xl" style={{ background: "var(--mode)" }} />
          <h2 className="relative text-sm text-muted">Your invite code</h2>
          <div className="relative mt-2 flex items-center gap-2">
            <span className="text-gradient font-mono text-3xl font-bold tracking-[0.2em]">{profile?.invite_code}</span>
          </div>
          <div className="relative mt-4 flex flex-wrap gap-2">
            <button onClick={() => copy("code")} className="btn-ghost !py-2">{copied === "code" ? <Check size={14} /> : <Copy size={14} />} Code</button>
            <button onClick={() => copy("link")} className="btn-ghost !py-2">{copied === "link" ? <Check size={14} /> : <Link2 size={14} />} Invite link</button>
            <button onClick={regenerate} className="btn-ghost !py-2" title="New code"><RefreshCw size={14} /></button>
          </div>
        </div>

        <form onSubmit={add} className="card">
          <h2 className="text-sm text-muted">Add a friend</h2>
          <input className="input mt-2 font-mono uppercase tracking-widest" maxLength={8} placeholder="ENTER CODE" value={code} onChange={(e) => setCode(e.target.value.toUpperCase())} />
          <button className="btn-primary mt-3 w-full" disabled={busy || code.length < 8}><UserPlus size={15} /> {busy ? "Adding…" : "Add friend"}</button>
        </form>
      </div>

      <div className="card">
        <label className="relative block">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
          <input className="input !pl-9" placeholder="Search by name, @username or invite code" value={q} onChange={(e) => setQ(e.target.value)} />
        </label>
        {hits !== null && (
          <div className="mt-2 divide-y divide-line">
            {hits.length === 0 ? <p className="py-4 text-center text-sm text-muted">No one found. Try their exact @username or invite code.</p>
              : hits.map((h) => (
                <PersonRow key={h.user_id} p={h} right={<FriendButton compact userId={h.user_id} username={h.username} relation={h.relation} onChange={onRelChange} />} />
              ))}
          </div>
        )}
      </div>

      {requests.length > 0 && (
        <div className="card">
          <h2 className="flex items-center gap-2 font-medium"><Inbox size={16} className="text-mode" /> Friend requests</h2>
          <div className="mt-2 divide-y divide-line">
            {requests.map((r) => (
              <PersonRow key={r.user_id + r.direction} p={r} right={
                <div className="flex items-center gap-2">
                  {r.direction === "outgoing" && <span className="hidden text-xs text-muted sm:inline">sent</span>}
                  <FriendButton compact userId={r.user_id} username={r.username} relation={r.direction} onChange={onRelChange} />
                </div>
              } />
            ))}
          </div>
        </div>
      )}

      <div className="flex items-center justify-between">
        <h2 className="font-medium">Your friends {friends && <span className="text-muted">· {friends.length}</span>}</h2>
        <Link href="/leaderboard?scope=friends" className="flex items-center gap-1.5 text-sm text-mode hover:underline"><Trophy size={14} /> Friends leaderboard</Link>
      </div>

      {friends === null ? (
        <div className="space-y-2">{[0, 1, 2].map((i) => <div key={i} className="card h-16 animate-pulse !p-0" />)}</div>
      ) : friends.length === 0 ? (
        <div className="card py-12 text-center">
          <div className="text-5xl">👋</div>
          <p className="mt-3 font-medium">No friends yet</p>
          <p className="mt-1 text-sm text-muted">Search for people above, or share your invite link.</p>
        </div>
      ) : (
        <ul className="space-y-2">
          <AnimatePresence initial={false}>
            {friends.map((f, i) => (
              <motion.li key={f.user_id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0, transition: { delay: i * 0.04 } }} exit={{ opacity: 0, x: 30 }}
                className="card group flex items-center gap-3 !rounded-2xl !py-3">
                <LevelAvatar name={f.name} url={f.avatar_url} xp={f.xp} seed={f.user_id} size={44} />
                <div className="min-w-0 flex-1">
                  <Link href={`/u/${f.username}`} className="truncate font-medium hover:text-mode">{f.name}</Link>
                  <div className="text-xs text-muted">@{f.username} · Level {levelInfo(f.xp).level}</div>
                </div>
                <div className="text-right">
                  <div className="font-semibold tabular-nums">{(f.week_sec / 3600).toFixed(1)}h</div>
                  <div className="text-xs text-muted">this week</div>
                </div>
                <Link href={`/chat?u=${f.username}`} title="Message" className="rounded-lg p-2 text-muted hover:bg-card2 hover:text-mode"><MessageCircle size={16} /></Link>
                <button onClick={() => remove(f)} title="Remove friend" className="rounded-lg p-2 text-muted opacity-0 hover:bg-red-500/10 hover:text-red-500 group-hover:opacity-100 cursor-pointer">
                  <UserMinus size={16} />
                </button>
              </motion.li>
            ))}
          </AnimatePresence>
        </ul>
      )}
    </div>
  );
}

export default function FriendsPage() {
  return <Suspense><FriendsInner /></Suspense>;
}
