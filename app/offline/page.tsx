import Link from "next/link";
import { Logo } from "@/components/Logo";

export const metadata = { title: "Offline · PomoTrack" };

export default function OfflinePage() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 p-6 text-center">
      <Logo size={48} />
      <h1 className="text-2xl font-semibold">You&apos;re offline</h1>
      <p className="max-w-sm text-sm text-muted">This page hasn&apos;t been saved for offline use yet. The timer works offline once you&apos;ve opened it while online.</p>
      <Link href="/timer" className="btn-primary">Open timer</Link>
    </main>
  );
}
