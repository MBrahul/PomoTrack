import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Backdrop } from "@/components/Backdrop";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ProfileView, type PublicProfile } from "@/components/ProfileView";

async function getProfile(username: string): Promise<PublicProfile | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_profile", { p_username: username });
  return data ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const p = await getProfile(username);
  return { title: p ? `${p.name} (@${p.username}) · PomoTrack` : "Profile not found · PomoTrack" };
}

export default async function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const p = await getProfile(username);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();

  return (
    <div className="relative min-h-screen">
      <Backdrop />
      <header className="mx-auto flex h-16 max-w-4xl items-center justify-between px-4">
        <Link href={user ? "/timer" : "/login"} className="flex items-center gap-2.5 font-semibold"><Logo size={30} /> PomoTrack</Link>
        <div className="flex items-center gap-2">
          <ThemeToggle />
          {!user && <Link href="/signup" className="btn-primary !py-2">Start focusing free</Link>}
        </div>
      </header>
      <main className="mx-auto max-w-4xl px-4 py-8">
        {p ? (
          <>
            {p.is_me && !p.is_public && (
              <div className="card mb-4 !py-3 text-sm text-muted">Only you can see this page. Make it public from <Link href="/profile" className="text-mode">your profile</Link>.</div>
            )}
            <ProfileView p={p} />
          </>
        ) : (
          <div className="card py-20 text-center">
            <div className="text-5xl">🔒</div>
            <h1 className="mt-4 text-xl font-semibold">This profile is private or doesn&apos;t exist</h1>
            <Link href="/" className="btn-primary mt-6">Go to PomoTrack</Link>
          </div>
        )}
      </main>
    </div>
  );
}
