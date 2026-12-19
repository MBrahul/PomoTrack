"use client";
import { useEffect, useState } from "react";
import { motion } from "motion/react";
import { Timer, Bell, Target, Tags, User, Trophy } from "lucide-react";
import { useData } from "@/stores/data";
import { playSound } from "@/lib/sound";
import { AccountSettings } from "@/components/AccountSettings";
import type { Settings } from "@/lib/types";

const COLORS = ["#f43f5e", "#f59e0b", "#10b981", "#3b82f6", "#8b5cf6", "#ec4899", "#14b8a6", "#64748b"];

function NumberField({ label, value, min, max, onChange }: { label: string; value: number; min: number; max: number; onChange: (v: number) => void }) {
  return (
    <label className="block text-sm">
      <span className="text-muted">{label}</span>
      <input
        className="input mt-1" type="number" min={min} max={max} defaultValue={value}
        onBlur={(e) => {
          const v = Math.min(max, Math.max(min, Math.round(+e.target.value || min)));
          e.target.value = String(v);
          if (v !== value) onChange(v);
        }}
      />
    </label>
  );
}

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center justify-between text-sm">
      {label}
      <button type="button" onClick={() => onChange(!checked)} className={`flex h-6 w-11 shrink-0 items-center rounded-full p-0.5 cursor-pointer ${checked ? "justify-end" : "justify-start bg-line-strong"}`}
        style={checked ? { background: "linear-gradient(135deg, var(--mode), var(--mode-2))" } : undefined}>
        <motion.span layout transition={{ type: "spring", stiffness: 600, damping: 32 }} className="h-5 w-5 rounded-full bg-white shadow" />
      </button>
    </label>
  );
}

export default function SettingsPage() {
  const { settings, updateSettings, profile, updateProfile, email, subjects, addSubject, updateSubject } = useData();
  const [subName, setSubName] = useState("");
  const [subColor, setSubColor] = useState(COLORS[3]);
  const [notif, setNotif] = useState<string>("unknown");
  useEffect(() => { setNotif(typeof Notification !== "undefined" ? Notification.permission : "unsupported"); }, []);
  const set = (patch: Partial<Settings>) => updateSettings(patch);

  return (
    <motion.div className="mx-auto max-w-2xl space-y-5" initial="h" animate="s" variants={{ h: {}, s: { transition: { staggerChildren: 0.06 } } }}>
      <h1 className="text-3xl font-semibold tracking-tight">Settings</h1>

      <motion.section variants={{ h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0 } }} className="card space-y-4">
        <h2 className="flex items-center gap-2 font-medium"><Timer size={16} className="text-mode" /> Timer</h2>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <NumberField label="Focus (min)" value={settings.focus_min} min={1} max={180} onChange={(v) => set({ focus_min: v })} />
          <NumberField label="Short break" value={settings.short_min} min={1} max={60} onChange={(v) => set({ short_min: v })} />
          <NumberField label="Long break" value={settings.long_min} min={1} max={90} onChange={(v) => set({ long_min: v })} />
          <NumberField label="Long break every" value={settings.long_every} min={2} max={12} onChange={(v) => set({ long_every: v })} />
        </div>
        <Toggle label="Auto-start breaks" checked={settings.auto_start_breaks} onChange={(v) => set({ auto_start_breaks: v })} />
        <Toggle label="Auto-start focus sessions" checked={settings.auto_start_focus} onChange={(v) => set({ auto_start_focus: v })} />
        <Toggle label="Pop out mini timer when I switch tabs" checked={settings.auto_pip} onChange={(v) => set({ auto_pip: v })} />
        <p className="-mt-2 text-xs text-muted">
          Chrome/Edge only. Chrome allows this while the timer is running <em>and</em> ambient sound is playing. The first time, Chrome asks
          for permission. You can always open it yourself with &ldquo;Mini timer&rdquo; on the Timer page.
        </p>
      </motion.section>

      <motion.section variants={{ h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0 } }} className="card space-y-4">
        <h2 className="flex items-center gap-2 font-medium"><Bell size={16} className="text-mode" /> Sound & notifications</h2>
        <div className="flex items-center gap-2">
          <select className="input" value={settings.sound} onChange={(e) => set({ sound: e.target.value as Settings["sound"] })}>
            <option value="bell">Bell</option>
            <option value="digital">Digital</option>
            <option value="soft">Soft chime</option>
            <option value="none">None</option>
          </select>
          <button className="btn-ghost" onClick={() => playSound(settings.sound, settings.volume)}>Test</button>
        </div>
        <label className="block text-sm text-muted">
          Volume: {settings.volume}%
          <input type="range" min={0} max={100} value={settings.volume} className="mt-1 w-full accent-[var(--accent)]" onChange={(e) => set({ volume: +e.target.value })} />
        </label>
        <div className="flex items-center justify-between text-sm">
          <span>Desktop notifications: <span className="text-muted">{notif}</span></span>
          {notif === "default" && (
            <button className="btn-ghost" onClick={async () => setNotif(await Notification.requestPermission())}>Enable</button>
          )}
        </div>
      </motion.section>

      <motion.section variants={{ h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0 } }} className="card space-y-4">
        <h2 className="flex items-center gap-2 font-medium"><Target size={16} className="text-mode" /> Goals & appearance</h2>
        <NumberField label="Daily goal (pomodoros)" value={profile?.daily_goal ?? 8} min={1} max={50} onChange={(v) => updateProfile({ daily_goal: v })} />
        <div className="flex items-center justify-between text-sm">
          Theme
          <div className="flex rounded-lg bg-card2 p-1">
            {(["dark", "light"] as const).map((th) => (
              <button key={th} onClick={() => set({ theme: th })} className={`rounded-md px-3 py-1 capitalize cursor-pointer ${settings.theme === th ? "bg-card" : "text-muted"}`}>{th}</button>
            ))}
          </div>
        </div>
      </motion.section>

      <motion.section variants={{ h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0 } }} className="card space-y-4">
        <h2 className="flex items-center gap-2 font-medium"><Tags size={16} className="text-mode" /> Subjects</h2>
        <ul className="space-y-2">
          {subjects.map((s) => (
            <li key={s.id} className="flex items-center gap-2">
              <input type="color" value={s.color} onChange={(e) => updateSubject(s.id, { color: e.target.value })} className="h-8 w-8 cursor-pointer rounded border-0 bg-transparent" />
              <input className={`input ${s.archived ? "opacity-50" : ""}`} defaultValue={s.name} onBlur={(e) => e.target.value.trim() && e.target.value !== s.name && updateSubject(s.id, { name: e.target.value.trim() })} />
              <button className="btn-ghost !px-3 text-xs" onClick={() => updateSubject(s.id, { archived: !s.archived })}>{s.archived ? "Restore" : "Archive"}</button>
            </li>
          ))}
        </ul>
        <form
          className="flex items-center gap-2"
          onSubmit={(e) => { e.preventDefault(); if (subName.trim()) { addSubject(subName.trim(), subColor); setSubName(""); } }}
        >
          <div className="flex gap-1">
            {COLORS.map((c) => (
              <button type="button" key={c} onClick={() => setSubColor(c)} className={`h-6 w-6 rounded-full cursor-pointer ${subColor === c ? "ring-2 ring-fg ring-offset-2 ring-offset-bg" : ""}`} style={{ background: c }} />
            ))}
          </div>
          <input className="input" placeholder="New subject" value={subName} onChange={(e) => setSubName(e.target.value)} />
          <button className="btn-primary">Add</button>
        </form>
      </motion.section>

      <motion.section variants={{ h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0 } }} className="card space-y-3">
        <h2 className="flex items-center gap-2 font-medium"><Trophy size={16} className="text-mode" /> Leaderboard</h2>
        <Toggle label="Show me on the public leaderboard" checked={profile?.show_on_leaderboard ?? true} onChange={(v) => updateProfile({ show_on_leaderboard: v })} />
        <Toggle label="Let people find me by name in search" checked={profile?.discoverable ?? true} onChange={(v) => updateProfile({ discoverable: v })} />
        <p className="text-xs text-muted">Only your name, avatar and focus totals are shown. When hidden, only you can see your rank.</p>
      </motion.section>

      <motion.section variants={{ h: { opacity: 0, y: 12 }, s: { opacity: 1, y: 0 } }} className="card space-y-3">
        <h2 className="flex items-center gap-2 font-medium"><User size={16} className="text-mode" /> Account</h2>
        <label className="block text-sm">
          <span className="text-muted">Name</span>
          <input className="input mt-1" defaultValue={profile?.name ?? ""} onBlur={(e) => updateProfile({ name: e.target.value })} />
        </label>
        <p className="text-xs text-muted">Timezone: {profile?.timezone} (detected automatically)</p>
        <AccountSettings email={email} />
      </motion.section>
    </motion.div>
  );
}
