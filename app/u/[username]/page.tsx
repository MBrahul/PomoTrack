import Link from "next/link";
import type { Metadata } from "next";
import { createClient } from "@/lib/supabase/server";
import { Backdrop } from "@/components/Backdrop";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { ProfileView, type PublicProfile } from "@/components/ProfileView";
import { FriendButton, type Relation } from "@/components/FriendButton";
import { LevelAvatar } from "@/components/LevelAvatar";

type Card = { user_id: string; name: string; username: string; avatar_url: string | null; xp: number; relation: Relation };
type Viewed = PublicProfile & { user_id?: string; relation?: Relation };

async function getProfile(username: string): Promise<Viewed | null> {
  const supabase = await createClient();
  const { data } = await supabase.rpc("public_profile", { p_username: username });
  return data ?? null;
}

export async function generateMetadata({ params }: { params: Promise<{ username: string }> }): Promise<Metadata> {
  const { username } = await params;
  const p = await getProfile(username);
  if (!p || !p.is_public) return { title: "Profile", robots: { index: false } };
  const hours = Math.round(p.total_sec / 360) / 10;
  return {
    title: `${p.name} (@${p.username})`,
    description: `${p.name} has focused ${hours} hours across ${p.total_pomos} Pomodoros on PomoTrack. See their study streak, badges and activity.`,
    alternates: { canonical: `/u/${p.username}` },
  };
}

export default async function PublicProfilePage({ params }: { params: Promise<{ username: string }> }) {
  const { username } = await params;
  const p = await getProfile(username);
  const supabase = await createClient();
  const { data: { user } } = await supabase.auth.getUser();
  const card: Card | null = !p && user ? (await supabase.rpc("profile_card", { p_username: username })).data : null;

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
            {p.user_id && p.relation && p.relation !== "me" && p.relation !== "anon" && (
              <div className="mb-4 flex justify-end">
                <FriendButton userId={p.user_id} username={p.username} relation={p.relation} />
              </div>
            )}
            <ProfileView p={p} />
          </>
        ) : card ? (
          <div className="card py-14 text-center">
            <div className="flex justify-center"><LevelAvatar name={card.name} url={card.avatar_url} xp={card.xp} seed={card.user_id} size={88} /></div>
            <h1 className="mt-4 text-xl font-semibold">{card.name}</h1>
            <p className="text-sm text-muted">@{card.username}</p>
            <p className="mt-4 text-sm text-muted">🔒 This profile is private. Become friends to see their stats.</p>
            <div className="mt-5 flex justify-center"><FriendButton userId={card.user_id} username={card.username} relation={card.relation} /></div>
          </div>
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
