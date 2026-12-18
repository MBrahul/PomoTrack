"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Check, Copy, ExternalLink, Globe, Lock, AtSign } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useData } from "@/stores/data";
import { ProfileView, type PublicProfile } from "@/components/ProfileView";
import { toast } from "@/stores/toast";

export default function ProfilePage() {
  const { profile, catalog, earned, updateProfile } = useData();
  const [p, setP] = useState<PublicProfile | null>(null);
  const [username, setUsername] = useState(profile?.username ?? "");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!profile) return;
    createClient().rpc("public_profile", { p_username: profile.username }).then(({ data }) => data && setP(data));
  }, [profile, profile?.xp, earned]);

  async function saveUsername(e: React.FormEvent) {
    e.preventDefault();
    const u = username.trim().toLowerCase();
    if (!/^[a-z0-9_]{3,20}$/.test(u)) return toast({ kind: "error", title: "Invalid username", body: "3–20 characters: a–z, 0–9 and _" });
    if (u === profile?.username) return;
    const { error } = await createClient().from("profiles").update({ username: u }).eq("id", profile!.id);
    if (error) return toast({ kind: "error", title: error.code === "23505" ? "That username is taken" : "Couldn't save", body: error.code === "23505" ? undefined : error.message });
    useData.setState({ profile: { ...profile!, username: u } });
    toast({ icon: "✅", title: "Username updated" });
  }

  const url = typeof window !== "undefined" && profile ? `${window.location.origin}/u/${profile.username}` : "";

  return (
    <div className="mx-auto max-w-4xl space-y-6">
      {p ? <ProfileView p={p} catalog={catalog} /> : <div className="card h-48 animate-pulse" />}

      <div className="card space-y-4">
        <h2 className="flex items-center gap-2 font-medium"><Globe size={16} className="text-mode" /> Public profile</h2>
        <form onSubmit={saveUsername} className="flex gap-2">
          <div className="relative flex-1">
            <AtSign size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
            <input className="input !pl-8" value={username} onChange={(e) => setUsername(e.target.value)} placeholder="username" />
          </div>
          <button className="btn-ghost">Save</button>
        </form>
        <label className="flex cursor-pointer items-center justify-between rounded-xl border border-line bg-card2 p-3 text-sm">
          <span className="flex items-center gap-2">
            {profile?.public_profile ? <Globe size={15} /> : <Lock size={15} />}
            {profile?.public_profile ? "Your profile is public. Anyone with the link can see it." : "Your profile is private."}
          </span>
          <input type="checkbox" className="h-4 w-4 accent-[var(--mode)]" checked={!!profile?.public_profile} onChange={(e) => updateProfile({ public_profile: e.target.checked })} />
        </label>
        {profile?.public_profile && (
          <div className="flex gap-2">
            <input className="input font-mono !text-xs" readOnly value={url} />
            <button className="btn-ghost" onClick={() => { navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); }}>
              {copied ? <Check size={14} /> : <Copy size={14} />}
            </button>
            <Link href={`/u/${profile.username}`} className="btn-ghost"><ExternalLink size={14} /></Link>
          </div>
        )}
        <p className="text-xs text-muted">Public profiles show your name, avatar, level, heatmap, streaks and badges. Never your tasks or notes.</p>
      </div>
    </div>
  );
}
