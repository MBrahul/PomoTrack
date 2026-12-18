"use client";
import { useEffect, useMemo, useState } from "react";
import { motion } from "motion/react";
import { Clock, Flame, Trophy, CalendarDays } from "lucide-react";
import { LevelAvatar } from "@/components/LevelAvatar";
import { Heatmap } from "@/components/Heatmap";
import { BadgeGrid, type BadgeItem } from "@/components/BadgeGrid";
import { CountUp } from "@/components/Motion";
import { levelInfo, levelTitle } from "@/lib/level";
import { streaks } from "@/lib/streak";

export interface PublicProfile {
  name: string; username: string; avatar_url: string | null; xp: number; joined: string;
  is_me: boolean; is_public: boolean; total_sec: number; total_pomos: number;
  days: { day: string; pomos: number; sec: number }[];
  badges: BadgeItem[];
}

export function ProfileView({ p, catalog }: { p: PublicProfile; catalog?: BadgeItem[] }) {
  // dates/streaks depend on the viewer's timezone: compute them only in the browser to avoid hydration mismatches
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  const info = levelInfo(p.xp);
  const dayMap = useMemo(() => new Map(p.days.map((d) => [d.day, d.pomos])), [p.days]);
  const st = useMemo(() => mounted ? streaks(new Set(p.days.filter((d) => d.pomos > 0).map((d) => d.day))) : { current: 0, longest: 0 }, [p.days, mounted]);
  const badgeItems: BadgeItem[] = catalog
    ? catalog.map((c) => ({ ...c, earned_at: p.badges.find((b) => b.code === c.code)?.earned_at ?? null }))
    : p.badges;

  const stats = [
    { icon: Clock, label: "Focus hours", value: p.total_sec / 3600, dec: 1 },
    { icon: Trophy, label: "Pomodoros", value: p.total_pomos, dec: 0 },
    { icon: Flame, label: "Current streak", value: st.current, dec: 0 },
    { icon: CalendarDays, label: "Longest streak", value: st.longest, dec: 0 },
  ];

  return (
    <div className="space-y-6">
      <motion.div initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} className="card relative overflow-hidden !p-7">
        <div className="absolute -right-20 -top-20 h-64 w-64 rounded-full opacity-25 blur-3xl" style={{ background: "var(--mode)" }} />
        <div className="relative flex flex-col items-center gap-6 sm:flex-row">
          <LevelAvatar name={p.name} url={p.avatar_url} xp={p.xp} size={104} seed={p.username} />
          <div className="flex-1 text-center sm:text-left">
            <h1 className="text-3xl font-semibold tracking-tight">{p.name}</h1>
            <p className="text-sm text-muted">@{p.username}{mounted && <> · joined {new Date(p.joined).toLocaleDateString(undefined, { month: "short", year: "numeric" })}</>}</p>
            <div className="mt-4">
              <div className="mb-1.5 flex items-center justify-between text-sm">
                <span className="font-semibold"><span className="text-gradient">Level {info.level}</span> · {levelTitle(info.level)}</span>
                <span className="text-muted">{info.into} / {info.span} XP</span>
              </div>
              <div className="h-2.5 overflow-hidden rounded-full bg-card2">
                <motion.div className="h-full rounded-full" initial={{ width: 0 }} animate={{ width: `${info.pct * 100}%` }} transition={{ duration: 1, ease: [0.22, 1, 0.36, 1] }}
                  style={{ background: "linear-gradient(90deg, var(--mode), var(--mode-2))" }} />
              </div>
              <p className="mt-1.5 text-xs text-muted">{p.xp.toLocaleString()} XP total · {info.next - p.xp} XP to level {info.level + 1}</p>
            </div>
          </div>
        </div>
      </motion.div>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {stats.map(({ icon: Icon, label, value, dec }, i) => (
          <motion.div key={label} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 + i * 0.05 }} className="card">
            <div className="flex items-center gap-2 text-sm text-muted"><Icon size={14} className="text-mode" /> {label}</div>
            <div className="mt-2 text-3xl font-semibold tabular-nums"><CountUp value={value} decimals={dec} /></div>
          </motion.div>
        ))}
      </div>

      <div className="card">
        <h2 className="mb-4 font-medium">Activity</h2>
        {mounted ? <Heatmap data={dayMap} /> : <div className="h-[110px]" />}
      </div>

      <div className="card">
        <h2 className="mb-4 font-medium">Badges <span className="text-sm text-muted">· {p.badges.length}{catalog ? ` of ${catalog.length}` : ""}</span></h2>
        <BadgeGrid items={badgeItems} showLocked={!!catalog} />
      </div>
    </div>
  );
}
