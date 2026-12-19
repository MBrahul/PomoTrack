export type Mode = "focus" | "short" | "long";

export interface Settings {
  user_id: string;
  focus_min: number;
  short_min: number;
  long_min: number;
  long_every: number;
  auto_start_breaks: boolean;
  auto_start_focus: boolean;
  sound: "bell" | "digital" | "soft" | "none";
  volume: number;
  theme: "dark" | "light";
  auto_pip: boolean;
}

export interface Profile {
  id: string;
  name: string | null;
  avatar_url: string | null;
  timezone: string;
  daily_goal: number;
  show_on_leaderboard: boolean;
  username: string;
  xp: number;
  public_profile: boolean;
  discoverable: boolean;
  invite_code: string;
}

export interface Subject {
  id: string;
  name: string;
  color: string;
  archived: boolean;
}

export interface Task {
  id: string;
  subject_id: string | null;
  title: string;
  est_pomos: number;
  done_pomos: number;
  status: "todo" | "done";
  due_date: string | null;
  created_at: string;
}

export interface SessionRow {
  id?: string;
  task_id: string | null;
  subject_id: string | null;
  type: Mode;
  planned_sec: number;
  actual_sec: number;
  started_at: string;
  ended_at: string;
  completed: boolean;
  note?: string | null;
  room_id?: string | null;
}

export const DEFAULT_SETTINGS: Omit<Settings, "user_id"> = {
  focus_min: 25,
  short_min: 5,
  long_min: 15,
  long_every: 4,
  auto_start_breaks: false,
  auto_start_focus: false,
  sound: "bell",
  volume: 70,
  theme: "dark",
  auto_pip: true,
};

export const MODE_LABEL: Record<Mode, string> = { focus: "Focus", short: "Short break", long: "Long break" };
export const MODE_COLOR: Record<Mode, string> = { focus: "var(--accent)", short: "var(--short)", long: "var(--long)" };

export interface Achievement {
  code: string;
  name: string;
  description: string;
  icon: string;
  xp: number;
  sort: number;
}
