import type { Metadata } from "next";

export const metadata: Metadata = { title: "Log in", description: "Log in to PomoTrack to continue your focus streak.", alternates: { canonical: "/login" } };

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
