"use client";
import { useEffect, useMemo, useState } from "react";
import { Bar, BarChart, Cell, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Download, Flame, Clock, Target, Trophy } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useData } from "@/stores/data";
import { motion } from "motion/react";
import { CountUp, rise, stagger } from "@/components/Motion";

type Day = { day: string; focus_sec: number; pomos: number };
type Sub = { subject_id: string | null; name: string; color: string; focus_sec: number };
type Hour = { hour: number; focus_sec: number };
type Recent = { id: string; type: string; actual_sec: number; started_at: string; completed: boolean; task_id: string | null; subject_id: string | null };

const key = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
const hrs = (sec: number) => (sec / 3600).toFixed(1);
const tooltipStyle = { background: "var(--card-solid)", border: "1px solid var(--line)", borderRadius: 12, color: "var(--fg)", boxShadow: "var(--shadow)" };

export default function StatsPage() {
  const { profile, tasks, subjects } = useData();
  const [days, setDays] = useState<Day[]>([]);
  const [subs, setSubs] = useState<Sub[]>([]);
  const [hours, setHours] = useState<Hour[]>([]);
  const [recent, setRecent] = useState<Recent[]>([]);
  const [range, setRange] = useState(30);
  const [loading, setLoading] = useState(true);
  const tz = profile?.timezone ?? Intl.DateTimeFormat().resolvedOptions().timeZone;

  useEffect(() => {
    const sb = createClient();
    Promise.all([
      sb.rpc("daily_focus", { p_days: 371, p_tz: tz }),
      sb.from("sessions").select("id,type,actual_sec,started_at,completed,task_id,subject_id").order("started_at", { ascending: false }).limit(15),
    ]).then(([d, r]) => {
      setDays((d.data ?? []).map((x: Day) => ({ ...x, focus_sec: Number(x.focus_sec), pomos: Number(x.pomos) })));
      setRecent(r.data ?? []);
      setLoading(false);
    });
  }, [tz]);

  useEffect(() => {
    const sb = createClient();
    Promise.all([sb.rpc("subject_focus", { p_days: range }), sb.rpc("hourly_focus", { p_days: range, p_tz: tz })]).then(([s, h]) => {
      setSubs((s.data ?? []).map((x: Sub) => ({ ...x, focus_sec: Number(x.focus_sec) })));
      setHours((h.data ?? []).map((x: Hour) => ({ ...x, focus_sec: Number(x.focus_sec) })));
    });
  }, [range, tz]);

  const byDay = useMemo(() => new Map(days.map((d) => [d.day, d])), [days]);

  const summary = useMemo(() => {
    const today = new Date();
    const sumSince = (n: number) => {
      let s = 0;
      for (let i = 0; i < n; i++) { const d = new Date(today); d.setDate(d.getDate() - i); s += byDay.get(key(d))?.focus_sec ?? 0; }
      return s;
    };
    // current streak: consecutive days with ≥1 completed pomo, ending today (or yesterday if today is empty)
    let streak = 0;
    const d = new Date(today);
    if (!byDay.get(key(d))?.pomos) d.setDate(d.getDate() - 1);
    while (byDay.get(key(d))?.pomos) { streak++; d.setDate(d.getDate() - 1); }
    // longest streak in window
    let longest = 0, run = 0;
    const cur = new Date(today); cur.setDate(cur.getDate() - 370);
    for (let i = 0; i <= 370; i++) {
      if (byDay.get(key(cur))?.pomos) { run++; longest = Math.max(longest, run); } else run = 0;
      cur.setDate(cur.getDate() + 1);
    }
    const totalPomos = days.reduce((n, x) => n + x.pomos, 0);
    return { today: sumSince(1), week: sumSince(7), month: sumSince(30), streak, longest, totalPomos };
  }, [byDay, days]);

  const last14 = useMemo(() => {
    const out = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(); d.setDate(d.getDate() - i);
      out.push({ label: d.toLocaleDateString(undefined, { weekday: "short", day: "numeric" }), min: Math.round((byDay.get(key(d))?.focus_sec ?? 0) / 60) });
    }
    return out;
  }, [byDay]);

  const heat = useMemo(() => {
    const end = new Date();
    const start = new Date(end); start.setDate(start.getDate() - 7 * 52 - end.getDay());
    const weeks: { k: string; pomos: number; future: boolean }[][] = [];
    const c = new Date(start);
    while (c <= end || c.getDay() !== 0) {
      if (c.getDay() === 0) weeks.push([]);
      weeks[weeks.length - 1].push({ k: key(c), pomos: byDay.get(key(c))?.pomos ?? 0, future: c > end });
      c.setDate(c.getDate() + 1);
    }
    return weeks;
  }, [byDay]);

  const hourData = Array.from({ length: 24 }, (_, h) => ({ h: `${h}`, min: Math.round((hours.find((x) => x.hour === h)?.focus_sec ?? 0) / 60) }));
  const taskName = Object.fromEntries(tasks.map((t) => [t.id, t.title]));
  const subName = Object.fromEntries(subjects.map((s) => [s.id, s]));

  async function exportCsv() {
    const { data } = await createClient().from("sessions").select("*").order("started_at");
    const rows = [["started_at", "ended_at", "type", "minutes", "completed", "task", "subject", "note"]];
    for (const s of data ?? [])
      rows.push([s.started_at, s.ended_at, s.type, (s.actual_sec / 60).toFixed(1), s.completed, taskName[s.task_id] ?? "", subName[s.subject_id]?.name ?? "", s.note ?? ""]);
    const csv = rows.map((r) => r.map((v) => `"${String(v).replace(/"/g, '""')}"`).join(",")).join("\n");
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "pomotrack-sessions.csv";
    a.click();
  }

  if (loading) return <div className="py-20 text-center text-muted">Loading stats…</div>;

  const cards = [
    { icon: Clock, label: "Today", num: summary.today / 3600, dec: 1, suffix: "h" },
    { icon: Target, label: "This week", num: summary.week / 3600, dec: 1, suffix: "h" },
    { icon: Flame, label: "Current streak", num: summary.streak, dec: 0, suffix: summary.streak === 1 ? " day" : " days" },
    { icon: Trophy, label: "Longest streak", num: summary.longest, dec: 0, suffix: " days" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-semibold tracking-tight">Stats</h1>
          <p className="text-sm text-muted">{summary.totalPomos} pomodoros in the last year · {hrs(summary.month)}h in the last 30 days</p>
        </div>
        <button onClick={exportCsv} className="btn-ghost"><Download size={16} /> Export CSV</button>
      </div>

      <motion.div variants={stagger} initial="hidden" animate="show" className="grid grid-cols-2 gap-3 md:grid-cols-4">
        {cards.map(({ icon: Icon, label, num, dec, suffix }) => (
          <motion.div key={label} variants={rise} whileHover={{ y: -3 }} className="card relative overflow-hidden">
            <div className="absolute -right-6 -top-6 h-20 w-20 rounded-full opacity-20 blur-2xl" style={{ background: "var(--mode)" }} />
            <div className="flex items-center gap-2 text-sm text-muted">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-card2 text-mode"><Icon size={14} /></span>{label}
            </div>
            <div className="mt-3 text-3xl font-semibold tabular-nums tracking-tight"><CountUp value={num} decimals={dec} suffix={suffix} /></div>
          </motion.div>
        ))}
      </motion.div>

      <div className="card">
        <h2 className="mb-4 font-medium">Focus minutes · last 14 days</h2>
        <div className="h-56">
          <ResponsiveContainer>
            <BarChart data={last14}>
              <defs>
                <linearGradient id="barGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--mode)" />
                  <stop offset="100%" stopColor="var(--mode-2)" stopOpacity={0.6} />
                </linearGradient>
              </defs>
              <XAxis dataKey="label" tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} />
              <YAxis tick={{ fill: "var(--muted)", fontSize: 11 }} axisLine={false} tickLine={false} width={30} />
              <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--card2)" }} formatter={(v) => [`${v} min`, "Focus"]} />
              <Bar dataKey="min" fill="url(#barGrad)" radius={[8, 8, 2, 2]} animationDuration={900} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="card overflow-x-auto">
        <h2 className="mb-4 font-medium">Activity</h2>
        <div className="flex gap-[3px]">
          {heat.map((w, i) => (
            <div key={i} className="flex flex-col gap-[3px]">
              {w.map((c) => (
                <div
                  key={c.k}
                  title={`${c.k}: ${c.pomos} pomodoros`}
                  className="h-[11px] w-[11px] rounded-[3px] transition-transform hover:scale-150"
                  style={{
                    background: c.future ? "transparent" : c.pomos === 0 ? "var(--card2)" : "var(--mode)",
                    opacity: c.pomos === 0 ? 1 : Math.min(1, 0.25 + c.pomos * 0.12),
                  }}
                />
              ))}
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end gap-1 text-sm">
        {[7, 30, 90, 365].map((r) => (
          <button key={r} onClick={() => setRange(r)} className={`rounded-lg px-3 py-1 cursor-pointer ${range === r ? "bg-card-solid border border-line text-fg" : "text-muted hover:text-fg"}`}>{r === 365 ? "1y" : `${r}d`}</button>
        ))}
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <div className="card">
          <h2 className="mb-4 font-medium">By subject</h2>
          {subs.length === 0 ? <p className="py-10 text-center text-sm text-muted">No data yet.</p> : (
            <div className="flex items-center gap-4">
              <div className="h-44 w-44 shrink-0">
                <ResponsiveContainer>
                  <PieChart>
                    <Pie data={subs} dataKey="focus_sec" nameKey="name" innerRadius={48} outerRadius={80} paddingAngle={3} cornerRadius={6} stroke="none" animationDuration={900}>
                      {subs.map((s, i) => <Cell key={i} fill={s.color} />)}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} formatter={(v) => [`${hrs(Number(v))}h`, ""]} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <ul className="flex-1 space-y-1 text-sm">
                {subs.map((s) => (
                  <li key={s.name} className="flex items-center justify-between">
                    <span className="flex items-center gap-2"><span className="h-2.5 w-2.5 rounded-full" style={{ background: s.color }} />{s.name}</span>
                    <span className="text-muted">{hrs(s.focus_sec)}h</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>

        <div className="card">
          <h2 className="mb-4 font-medium">Best focus hours</h2>
          <div className="h-44">
            <ResponsiveContainer>
              <BarChart data={hourData}>
                <XAxis dataKey="h" tick={{ fill: "var(--muted)", fontSize: 10 }} axisLine={false} tickLine={false} interval={2} />
                <Tooltip contentStyle={tooltipStyle} cursor={{ fill: "var(--card2)" }} formatter={(v) => [`${v} min`, "Focus"]} labelFormatter={(h) => `${h}:00`} />
                <Bar dataKey="min" fill="var(--long)" radius={[6, 6, 2, 2]} animationDuration={900} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="card">
        <h2 className="mb-3 font-medium">Recent sessions</h2>
        {recent.length === 0 ? <p className="text-sm text-muted">No sessions yet — start your first pomodoro!</p> : (
          <ul className="divide-y divide-line text-sm">
            {recent.map((s) => (
              <li key={s.id} className="flex items-center justify-between py-2">
                <span className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full" style={{ background: s.type === "focus" ? "var(--accent)" : s.type === "short" ? "var(--short)" : "var(--long)" }} />
                  {s.type === "focus" ? (s.task_id && taskName[s.task_id]) || (s.subject_id && subName[s.subject_id]?.name) || "Focus" : s.type === "short" ? "Short break" : "Long break"}
                  {!s.completed && <span className="text-xs text-muted">(stopped early)</span>}
                </span>
                <span className="text-muted">{Math.round(s.actual_sec / 60)} min · {new Date(s.started_at).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" })}</span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
