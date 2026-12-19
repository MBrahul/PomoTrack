"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Search } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { FriendButton, type Relation } from "@/components/FriendButton";
import { LevelAvatar } from "@/components/LevelAvatar";
import { levelInfo } from "@/lib/level";

type Hit = { user_id: string; name: string; username: string; avatar_url: string | null; xp: number; relation: Relation };

/** Search people by name, @username or invite code, with an Add friend / Message action per result. */
export function PeopleSearch({ onChange, autoFocus, compact }: { onChange?: (r: Relation) => void; autoFocus?: boolean; compact?: boolean }) {
  const [q, setQ] = useState("");
  const [hits, setHits] = useState<Hit[] | null>(null);

  useEffect(() => {
    const term = q.trim();
    if (term.length < 2) { setHits(null); return; }
    const id = setTimeout(() => {
      createClient().rpc("search_users", { p_query: term }).then(({ data }) => setHits(data ?? []));
    }, 250);
    return () => clearTimeout(id);
  }, [q]);

  return (
    <div>
      <label className="relative block">
        <Search size={compact ? 14 : 16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted" />
        <input autoFocus={autoFocus} className={`input !pl-9 ${compact ? "!py-2 text-sm" : ""}`} placeholder={compact ? "Name, @username or code" : "Search by name, @username or invite code"}
          value={q} onChange={(e) => setQ(e.target.value)} />
      </label>
      {hits !== null && (
        <div className="mt-2 divide-y divide-line">
          {hits.length === 0 ? <p className="py-4 text-center text-sm text-muted">No one found. Try their exact @username or invite code.</p>
            : hits.map((h) => (
              <div key={h.user_id} className="flex items-center gap-3 py-2">
                <LevelAvatar name={h.name} url={h.avatar_url} xp={h.xp} seed={h.user_id} size={compact ? 32 : 38} />
                <Link href={`/u/${h.username}`} className="min-w-0 flex-1 hover:text-mode">
                  <div className="truncate text-sm font-medium">{h.name}</div>
                  <div className="truncate text-xs text-muted">@{h.username} · Level {levelInfo(h.xp).level}</div>
                </Link>
                <FriendButton compact userId={h.user_id} username={h.username} relation={h.relation} onChange={onChange} />
              </div>
            ))}
        </div>
      )}
    </div>
  );
}
