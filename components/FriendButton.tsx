"use client";
import { useState } from "react";
import Link from "next/link";
import { Check, Clock, MessageCircle, UserPlus, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/stores/toast";
import { useSocial } from "@/stores/social";
import { useData } from "@/stores/data";

export type Relation = "me" | "friend" | "outgoing" | "incoming" | "none" | "anon";

export function FriendButton({ userId, username, relation: initial, compact, onChange }: {
  userId: string; username: string; relation: Relation; compact?: boolean; onChange?: (r: Relation) => void;
}) {
  const [rel, setRel] = useState<Relation>(initial);
  const [busy, setBusy] = useState(false);
  const update = (r: Relation) => { setRel(r); onChange?.(r); useSocial.getState().refresh(); };
  const run = async (fn: () => PromiseLike<{ data?: unknown; error: { message: string } | null }>, ok: (data: unknown) => void) => {
    setBusy(true);
    const { data, error } = await fn();
    setBusy(false);
    if (error) return toast({ kind: "error", title: error.message });
    ok(data);
  };
  const sb = createClient();
  const cls = compact ? "!py-1.5 !px-3 text-xs" : "!py-2";

  if (rel === "me" || rel === "anon") return null;
  if (rel === "friend")
    return <Link href={`/chat?u=${username}`} className={`btn-primary ${cls}`}><MessageCircle size={14} /> Message</Link>;
  if (rel === "outgoing")
    return (
      <button disabled={busy} onClick={() => run(() => sb.rpc("cancel_friend_request", { p_to: userId }), () => update("none"))}
        className={`btn-ghost group ${cls}`} title="Cancel request">
        <Clock size={14} className="group-hover:hidden" /><X size={14} className="hidden group-hover:block" />
        <span className="group-hover:hidden">Requested</span><span className="hidden group-hover:inline">Cancel</span>
      </button>
    );
  if (rel === "incoming")
    return (
      <div className="flex gap-1.5">
        <button disabled={busy} className={`btn-primary ${cls}`} onClick={() => run(() => sb.rpc("respond_friend_request", { p_from: userId, p_accept: true }), () => {
          update("friend"); toast({ icon: "🤝", title: "Friend request accepted" }); useData.getState().refreshGamification();
        })}><Check size={14} /> Accept</button>
        <button disabled={busy} className={`btn-ghost ${cls}`} title="Decline" onClick={() => run(() => sb.rpc("respond_friend_request", { p_from: userId, p_accept: false }), () => update("none"))}><X size={14} /></button>
      </div>
    );
  return (
    <button disabled={busy} className={`btn-primary ${cls}`} onClick={() => run(() => sb.rpc("send_friend_request", { p_to: userId }), (d) => {
      if (d === "accepted") { update("friend"); toast({ icon: "🤝", title: "You're now friends" }); useData.getState().refreshGamification(); }
      else { update("outgoing"); toast({ icon: "📨", title: "Friend request sent" }); }
    })}><UserPlus size={14} /> Add friend</button>
  );
}
