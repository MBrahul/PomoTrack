import type { Metadata } from "next";

export const metadata: Metadata = { title: "Sign up free", description: "Create a free PomoTrack account: Pomodoro timer, study tracking, streaks, live study rooms and leaderboards.", alternates: { canonical: "/signup" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
