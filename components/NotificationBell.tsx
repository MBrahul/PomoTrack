"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { Bell } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { useSocial } from "@/stores/social";
import { FriendButton } from "@/components/FriendButton";
import { LevelAvatar } from "@/components/LevelAvatar";

type Req = { user_id: string; name: string; username: string; avatar_url: string | null; xp: number; direction: string; created_at: string };

function ago(iso: string) {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60000);
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

export function NotificationBell() {
  const count = useSocial((s) => s.incomingRequests);
  const [open, setOpen] = useState(false);
  const [reqs, setReqs] = useState<Req[] | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();

  const load = useCallback(() => {
    createClient().rpc("my_friend_requests").then(({ data }) =>
      setReqs(((data ?? []) as Req[]).filter((r) => r.direction === "incoming")));
  }, []);

  useEffect(() => { if (open) load(); }, [open, count, load]);
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    if (!open) return;
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const k = (e: KeyboardEvent) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", h);
    document.addEventListener("keydown", k);
    return () => { document.removeEventListener("mousedown", h); document.removeEventListener("keydown", k); };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} aria-label={count ? `${count} new friend request${count > 1 ? "s" : ""}` : "Notifications"}
        className="relative flex h-10 w-10 items-center justify-center rounded-xl border border-line bg-card2 text-muted hover:text-fg cursor-pointer">
        <motion.span key={count} animate={count ? { rotate: [0, -14, 12, -8, 0] } : {}} transition={{ duration: 0.6 }}><Bell size={17} /></motion.span>
        {count > 0 && (
          <span className="absolute -right-1 -top-1 flex h-4.5 min-w-4.5 items-center justify-center rounded-full border-2 border-[var(--bg)] bg-red-500 px-1 text-[10px] font-semibold leading-none text-white">
            {count > 9 ? "9+" : count}
          </span>
        )}
      </button>
      <AnimatePresence>
        {open && (
          <motion.div initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }}
            className="card absolute right-0 top-12 z-40 w-80 !bg-card-solid !p-0 shadow-xl backdrop-blur-none">
            <div className="flex items-center justify-between border-b border-line px-4 py-3">
              <span className="font-medium">Friend requests</span>
              <Link href="/friends" className="text-xs text-mode hover:underline">See all</Link>
            </div>
            <div className="max-h-80 overflow-y-auto">
              {reqs === null ? <div className="space-y-2 p-3">{[0, 1].map((i) => <div key={i} className="h-12 animate-pulse rounded-xl bg-card2" />)}</div>
                : reqs.length === 0 ? (
                  <div className="px-4 py-8 text-center text-sm text-muted">
                    <div className="text-3xl">🔔</div>
                    <p className="mt-2">You&apos;re all caught up</p>
                  </div>
                ) : reqs.map((r) => (
                  <div key={r.user_id} className="flex items-center gap-3 px-4 py-3">
                    <LevelAvatar name={r.name} url={r.avatar_url} xp={r.xp} seed={r.user_id} size={36} />
                    <Link href={`/u/${r.username}`} className="min-w-0 flex-1 hover:text-mode">
                      <div className="truncate text-sm font-medium">{r.name}</div>
                      <div className="truncate text-xs text-muted">wants to be friends · {ago(r.created_at)}</div>
                    </Link>
                    <FriendButton compact userId={r.user_id} username={r.username} relation="incoming"
                      onChange={(rel) => { if (rel !== "incoming") setReqs((l) => l?.filter((x) => x.user_id !== r.user_id) ?? l); }} />
                  </div>
                ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
