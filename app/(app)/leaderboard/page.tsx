"use client";
import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { LevelAvatar } from "@/components/LevelAvatar";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { Crown, Medal, Trophy, EyeOff, Globe2, Users } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useData } from "@/stores/data";
import { CountUp } from "@/components/Motion";

type Period = "week" | "month" | "year";
type Row = { rank: number; user_id: string; name: string; username: string; avatar_url: string | null; xp: number; public_profile: boolean; focus_sec: number; pomos: number; is_me: boolean };
type Scope = "global" | "friends";

const PERIODS: { key: Period; label: string }[] = [
  { key: "week", label: "This week" },
  { key: "month", label: "This month" },
  { key: "year", label: "This year" },
];

function Avatar({ row, size = 40 }: { row: Row; size?: number }) {
  return <LevelAvatar name={row.name} url={row.avatar_url} xp={row.xp} seed={row.user_id} size={size} />;
}

function Name({ row, className = "" }: { row: Row; className?: string }) {
  const label = <>{row.name}{row.is_me && " (you)"}</>;
  return row.public_profile
    ? <Link href={`/u/${row.username}`} className={`hover:underline ${className}`}>{label}</Link>
    : <span className={className}>{label}</span>;
}

const hours = (s: number) => s / 3600;

const PODIUM = [
  { place: 2, height: "h-28", color: "#94a3b8", icon: Medal, delay: 0.15 },
  { place: 1, height: "h-36", color: "#facc15", icon: Crown, delay: 0 },
  { place: 3, height: "h-20", color: "#d97706", icon: Medal, delay: 0.3 },
];

export default function LeaderboardPage() {
  return <Suspense><Leaderboard /></Suspense>;
}

function Leaderboard() {
  const params = useSearchParams();
  const profile = useData((s) => s.profile);
  const [period, setPeriod] = useState<Period>("week");
  const [scope, setScope] = useState<Scope>(params.get("scope") === "friends" ? "friends" : "global");
  const [rows, setRows] = useState<Row[] | null>(null);

  useEffect(() => {
    setRows(null);
    createClient().rpc("leaderboard", { p_period: period, p_scope: scope, p_limit: 50 }).then(({ data }) =>
      setRows((data ?? []).map((r: Row) => ({ ...r, rank: Number(r.rank), focus_sec: Number(r.focus_sec), pomos: Number(r.pomos) })))
    );
  }, [period, scope]);

  const top = rows?.filter((r) => r.rank <= 50) ?? [];
  const me = rows?.find((r) => r.is_me);
  const podium = PODIUM.map((p) => ({ ...p, row: top[p.place - 1] }));
  const rest = top.slice(3);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="flex items-center gap-2 text-3xl font-semibold tracking-tight"><Trophy className="text-mode" /> Leaderboard</h1>
          <p className="mt-1 text-sm text-muted">Ranked by total focus time. Keep going!</p>
        </div>
        <div className="flex gap-1 rounded-2xl border border-line bg-card2 p-1">
          {PERIODS.map((p) => (
            <button key={p.key} onClick={() => setPeriod(p.key)} className={`relative rounded-xl px-4 py-2 text-sm cursor-pointer ${period === p.key ? "text-white" : "text-muted hover:text-fg"}`}>
              {period === p.key && <motion.span layoutId="lb-pill" className="absolute inset-0 rounded-xl" style={{ background: "linear-gradient(135deg, var(--mode), var(--mode-2))" }} transition={{ type: "spring", stiffness: 400, damping: 32 }} />}
              <span className="relative">{p.label}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="flex gap-1 self-start rounded-2xl border border-line bg-card2 p-1 w-fit">
        {([["global", "Everyone", Globe2], ["friends", "Friends", Users]] as const).map(([k, label, Icon]) => (
          <button key={k} onClick={() => setScope(k)} className={`relative flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-sm cursor-pointer ${scope === k ? "text-fg" : "text-muted hover:text-fg"}`}>
            {scope === k && <motion.span layoutId="scope-pill" className="absolute inset-0 rounded-xl border border-line bg-card-solid" />}
            <Icon size={14} className="relative" /><span className="relative">{label}</span>
          </button>
        ))}
      </div>

      {scope === "global" && profile && !profile.show_on_leaderboard && (
        <div className="card flex items-center gap-3 !py-3 text-sm text-muted">
          <EyeOff size={16} /> You&apos;re hidden from others. Only you can see your own rank.
          <Link href="/settings" className="ml-auto text-mode hover:underline">Change</Link>
        </div>
      )}

      {me && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="card relative overflow-hidden">
          <div className="absolute inset-0 opacity-15" style={{ background: "linear-gradient(120deg, var(--mode), var(--mode-2))" }} />
          <div className="relative flex items-center gap-4">
            <div className="text-gradient text-4xl font-bold tabular-nums">#{me.rank}</div>
            <div className="flex-1">
              <div className="font-medium">Your rank</div>
              <div className="text-sm text-muted">{me.pomos} pomodoros · out of {Math.max(top.length, me.rank)} studying</div>
            </div>
            <div className="text-right">
              <div className="text-2xl font-semibold tabular-nums"><CountUp value={hours(me.focus_sec)} decimals={1} suffix="h" /></div>
              <div className="text-xs text-muted">focus time</div>
            </div>
          </div>
        </motion.div>
      )}

      <AnimatePresence mode="wait">
        {rows === null ? (
          <motion.div key="load" exit={{ opacity: 0 }} className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => <div key={i} className="card h-16 animate-pulse !p-0" />)}
          </motion.div>
        ) : top.length === 0 ? (
          <motion.div key="empty" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="card py-16 text-center">
            <div className="text-5xl">🏁</div>
            <p className="mt-3 font-medium">No focus sessions yet {period === "week" ? "this week" : period === "month" ? "this month" : "this year"}</p>
            <p className="mt-1 text-sm text-muted">{scope === "friends" ? "Add friends and race each other." : "Finish a pomodoro to take the #1 spot."}</p>
            <Link href="/timer" className="btn-primary mt-5">Start focusing</Link>
          </motion.div>
        ) : (
          <motion.div key={period + scope} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="space-y-6">
            {/* podium */}
            <div className="card !pb-0 !pt-8">
              <div className="grid grid-cols-3 items-end gap-3">
                {podium.map(({ place, height, color, icon: Icon, delay, row }) => (
                  <div key={place} className="flex flex-col items-center">
                    {row ? (
                      <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: delay + 0.35 }} className="mb-3 flex flex-col items-center text-center">
                        <div className="relative">
                          {place === 1 && <motion.div className="absolute -top-6 left-1/2 -translate-x-1/2" animate={{ y: [0, -4, 0], rotate: [-6, 6, -6] }} transition={{ repeat: Infinity, duration: 2.4 }}><Crown size={22} fill={color} color={color} /></motion.div>}
                          <div className="rounded-full p-[2px]" style={{ background: color }}><div className="rounded-full bg-[var(--bg)] p-[2px]"><Avatar row={row} size={place === 1 ? 64 : 52} /></div></div>
                        </div>
                        <div className={`mt-2 line-clamp-1 max-w-[120px] text-sm font-medium ${row.is_me ? "text-mode" : ""}`}><Name row={row} /></div>
                        <div className="text-xs text-muted">{hours(row.focus_sec).toFixed(1)}h · {row.pomos} 🍅</div>
                      </motion.div>
                    ) : <div className="mb-3 text-xs text-muted">-</div>}
                    <motion.div
                      initial={{ scaleY: 0 }} animate={{ scaleY: 1 }} transition={{ delay, duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
                      className={`${height} flex w-full origin-bottom items-start justify-center rounded-t-2xl pt-3`}
                      style={{ background: `linear-gradient(180deg, color-mix(in srgb, ${color} 45%, transparent), color-mix(in srgb, ${color} 8%, transparent))` }}
                    >
                      <span className="flex items-center gap-1 text-lg font-bold" style={{ color }}><Icon size={16} />{place}</span>
                    </motion.div>
                  </div>
                ))}
              </div>
            </div>

            {/* rest */}
            {rest.length > 0 && (
              <ul className="card divide-y divide-line !p-2">
                {rest.map((r, i) => (
                  <motion.li key={r.user_id} initial={{ opacity: 0, x: -10 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.4 + i * 0.03 }}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 ${r.is_me ? "bg-card2" : ""}`}>
                    <span className="w-8 text-center font-mono text-sm text-muted">{r.rank}</span>
                    <Avatar row={r} size={34} />
                    <span className={`flex-1 truncate text-sm ${r.is_me ? "font-medium text-mode" : ""}`}><Name row={r} /></span>
                    <span className="hidden text-xs text-muted sm:inline">{r.pomos} 🍅</span>
                    <span className="w-16 text-right text-sm font-medium tabular-nums">{hours(r.focus_sec).toFixed(1)}h</span>
                  </motion.li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
