"use client";
import { create } from "zustand";
import { createClient } from "@/lib/supabase/client";
import type { Achievement, Profile, Settings, Subject, Task } from "@/lib/types";
import { toast } from "@/stores/toast";
import { levelInfo, levelTitle } from "@/lib/level";
import { DEFAULT_SETTINGS } from "@/lib/types";

interface DataState {
  loaded: boolean;
  userId: string | null;
  email: string | null;
  profile: Profile | null;
  settings: Settings;
  subjects: Subject[];
  tasks: Task[];
  todayPomos: number;
  catalog: Achievement[];
  earned: Record<string, string>; // code -> earned_at
  offline: boolean;
  load: () => Promise<void>;
  refreshGamification: (announce?: boolean) => Promise<void>;
  refreshTasks: () => Promise<void>;
  updateSettings: (patch: Partial<Settings>) => Promise<void>;
  updateProfile: (patch: Partial<Profile>) => Promise<void>;
  addSubject: (name: string, color: string) => Promise<void>;
  updateSubject: (id: string, patch: Partial<Subject>) => Promise<void>;
  addTask: (t: Pick<Task, "title" | "subject_id" | "est_pomos" | "due_date">) => Promise<void>;
  updateTask: (id: string, patch: Partial<Task>) => Promise<void>;
  deleteTask: (id: string) => Promise<void>;
  bumpToday: () => void;
}

const sb = () => createClient();

function startOfToday() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d.toISOString();
}

export const useData = create<DataState>((set, get) => ({
  loaded: false,
  userId: null,
  email: null,
  profile: null,
  settings: { user_id: "", ...DEFAULT_SETTINGS },
  subjects: [],
  tasks: [],
  todayPomos: 0,
  catalog: [],
  earned: {},
  offline: false,

  async refreshGamification(announce = true) {
    const s = sb();
    const id = get().userId;
    if (!id) return;
    const [p, ua] = await Promise.all([
      s.from("profiles").select("xp").eq("id", id).single(),
      s.from("user_achievements").select("code, earned_at"),
    ]);
    if (p.error || ua.error) return;
    const prevXp = get().profile?.xp ?? 0;
    const prevEarned = get().earned;
    const earned = Object.fromEntries((ua.data ?? []).map((r) => [r.code, r.earned_at]));
    if (announce) {
      for (const code of Object.keys(earned)) {
        if (prevEarned[code]) continue;
        const a = get().catalog.find((c) => c.code === code);
        if (a) toast({ kind: "achievement", icon: a.icon, title: a.name, body: `${a.description} · +${a.xp} XP` }, 7000);
      }
      const before = levelInfo(prevXp).level, after = levelInfo(p.data.xp).level;
      if (after > before) toast({ kind: "level", icon: "⭐", title: `Level ${after} · ${levelTitle(after)}`, body: "Keep the momentum going!" }, 7000);
      else if (p.data.xp > prevXp) toast({ kind: "info", icon: "✨", title: `+${p.data.xp - prevXp} XP` }, 3000);
    }
    const prof = get().profile;
    set({ earned, profile: prof ? { ...prof, xp: p.data.xp } : prof });
  },

  async load() {
    const s = sb();
    const SNAP = "pomotrack:snapshot";
    if (typeof navigator !== "undefined" && !navigator.onLine) {
      // offline: hydrate from the last snapshot so the app still works
      try {
        const snap = JSON.parse(localStorage.getItem(SNAP) ?? "null");
        if (snap) { set({ ...snap, loaded: true, offline: true }); return; }
      } catch {}
    }
    const { data: { session } } = await s.auth.getSession();
    let user = session?.user ?? null;
    if (navigator.onLine) {
      const res = await s.auth.getUser();
      if (res.data.user) user = res.data.user;
    }
    if (!user) return;
    const [profile, settings, subjects, tasks, today, catalog, ua] = await Promise.all([
      s.from("profiles").select("*").eq("id", user.id).maybeSingle(),
      s.from("settings").select("*").eq("user_id", user.id).maybeSingle(),
      s.from("subjects").select("*").order("created_at"),
      s.from("tasks").select("*").order("created_at", { ascending: false }),
      s.from("sessions").select("id", { count: "exact", head: true })
        .eq("type", "focus").eq("completed", true).gte("started_at", startOfToday()),
      s.from("achievements").select("*").order("sort"),
      s.from("user_achievements").select("code, earned_at"),
    ]);
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (profile.data && profile.data.timezone !== tz) {
      await s.from("profiles").update({ timezone: tz }).eq("id", user.id);
      profile.data.timezone = tz;
    }
    set({
      loaded: true,
      userId: user.id,
      email: user.email ?? null,
      profile: profile.data,
      settings: settings.data ?? { user_id: user.id, ...DEFAULT_SETTINGS },
      subjects: subjects.data ?? [],
      tasks: tasks.data ?? [],
      todayPomos: today.count ?? 0,
      catalog: catalog.data ?? [],
      earned: Object.fromEntries((ua.data ?? []).map((r) => [r.code, r.earned_at])),
      offline: false,
    });
    const st = get();
    try {
      localStorage.setItem(SNAP, JSON.stringify({
        userId: st.userId, email: st.email, profile: st.profile, settings: st.settings, subjects: st.subjects,
        tasks: st.tasks, todayPomos: st.todayPomos, catalog: st.catalog, earned: st.earned,
      }));
    } catch {}
  },

  async refreshTasks() {
    const { data } = await sb().from("tasks").select("*").order("created_at", { ascending: false });
    if (data) set({ tasks: data });
  },

  async updateSettings(patch) {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    await sb().from("settings").upsert({ ...next, user_id: get().userId });
  },

  async updateProfile(patch) {
    const p = get().profile;
    if (!p) return;
    set({ profile: { ...p, ...patch } });
    await sb().from("profiles").update(patch).eq("id", p.id);
  },

  async addSubject(name, color) {
    const { data } = await sb().from("subjects").insert({ name, color }).select().single();
    if (data) set({ subjects: [...get().subjects, data] });
  },

  async updateSubject(id, patch) {
    set({ subjects: get().subjects.map((s) => (s.id === id ? { ...s, ...patch } : s)) });
    await sb().from("subjects").update(patch).eq("id", id);
  },

  async addTask(t) {
    const { data } = await sb().from("tasks").insert(t).select().single();
    if (data) set({ tasks: [data, ...get().tasks] });
  },

  async updateTask(id, patch) {
    set({ tasks: get().tasks.map((t) => (t.id === id ? { ...t, ...patch } : t)) });
    await sb().from("tasks").update(patch).eq("id", id);
  },

  async deleteTask(id) {
    set({ tasks: get().tasks.filter((t) => t.id !== id) });
    await sb().from("tasks").delete().eq("id", id);
  },

  bumpToday() {
    set({ todayPomos: get().todayPomos + 1 });
  },
}));
