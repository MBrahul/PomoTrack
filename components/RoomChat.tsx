"use client";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";
import { MessageSquare, Send, Trash2 } from "lucide-react";
import type { SupabaseClient } from "@supabase/supabase-js";
import { LevelAvatar } from "@/components/LevelAvatar";
import { toast } from "@/stores/toast";

export type RoomMessage = {
  id: number; room_id: string; user_id: string; body: string; created_at: string;
  author_name: string; author_username: string; author_avatar: string | null; author_xp: number;
};

const PAGE = 60;

export function RoomChat({ sb, roomId, userId, isAdmin, className = "" }: {
  sb: SupabaseClient; roomId: string; userId: string; isAdmin: boolean; className?: string;
}) {
  const [msgs, setMsgs] = useState<RoomMessage[] | null>(null);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stick = useRef(true);

  useEffect(() => {
    let alive = true;
    // (re)load the latest page and merge, so nothing sent while the socket was connecting is lost
    const fetchLatest = () => sb.from("room_messages").select("*").eq("room_id", roomId).order("created_at", { ascending: false }).limit(PAGE)
      .then(({ data }) => {
        if (!alive) return;
        const fresh = ((data as RoomMessage[]) ?? []).reverse();
        setMsgs((l) => {
          const pending = (l ?? []).filter((x) => x.id < 0);
          const byId = new Map<number, RoomMessage>();
          [...(l ?? []).filter((x) => x.id > 0), ...fresh].forEach((m) => byId.set(m.id, m));
          return [...[...byId.values()].sort((a, b) => a.id - b.id), ...pending];
        });
      });
    fetchLatest();
    const ch = sb.channel(`room-chat:${roomId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "room_messages", filter: `room_id=eq.${roomId}` }, (p) => {
        const m = p.new as RoomMessage;
        setMsgs((l) => (l && !l.some((x) => x.id === m.id) ? [...l.filter((x) => !(x.id < 0 && x.user_id === m.user_id && x.body === m.body)), m] : l));
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "room_messages", filter: `room_id=eq.${roomId}` }, (p) => {
        const id = (p.old as { id: number }).id;
        setMsgs((l) => l?.filter((x) => x.id !== id) ?? l);
      })
      .subscribe((status) => { if (status === "SUBSCRIBED") fetchLatest(); });
    return () => { alive = false; sb.removeChannel(ch); };
  }, [sb, roomId]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stick.current) el.scrollTop = el.scrollHeight;
  }, [msgs]);

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || sending) return;
    setSending(true);
    setText("");
    stick.current = true;
    const temp: RoomMessage = { id: -Date.now(), room_id: roomId, user_id: userId, body, created_at: new Date().toISOString(), author_name: "You", author_username: "", author_avatar: null, author_xp: 0 };
    setMsgs((l) => [...(l ?? []), temp]);
    const { data, error } = await sb.from("room_messages").insert({ room_id: roomId, body }).select().single();
    setSending(false);
    if (error) {
      setMsgs((l) => l?.filter((x) => x.id !== temp.id) ?? l);
      setText(body);
      return toast({ kind: "error", title: error.message.includes("row-level") ? "Join the room to chat" : error.message });
    }
    setMsgs((l) => (l?.some((x) => x.id === data.id) ? l.filter((x) => x.id !== temp.id) : l?.map((x) => (x.id === temp.id ? (data as RoomMessage) : x)) ?? l));
  }

  async function remove(m: RoomMessage) {
    if (!confirm("Delete this message?")) return;
    const { error } = await sb.from("room_messages").delete().eq("id", m.id);
    if (error) return toast({ kind: "error", title: error.message });
    setMsgs((l) => l?.filter((x) => x.id !== m.id) ?? l);
  }

  return (
    <div className={`card flex flex-col !p-0 ${className}`}>
      <h2 className="flex items-center gap-2 border-b border-line px-4 py-3 font-medium"><MessageSquare size={16} className="text-mode" /> Room chat</h2>
      <div ref={scroller} onScroll={(e) => { const el = e.currentTarget; stick.current = el.scrollHeight - el.scrollTop - el.clientHeight < 60; }}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3">
        {msgs === null ? <p className="py-6 text-center text-sm text-muted">Loading…</p>
          : msgs.length === 0 ? <p className="py-6 text-center text-sm text-muted">No messages yet. Say hi 👋<br /><span className="text-xs">Keep it short during focus time.</span></p>
          : msgs.map((m, i) => {
            const mine = m.user_id === userId;
            const grouped = i > 0 && msgs[i - 1].user_id === m.user_id && new Date(m.created_at).getTime() - new Date(msgs[i - 1].created_at).getTime() < 120_000;
            return (
              <div key={m.id} className={`group flex gap-2.5 ${grouped ? "!mt-1" : ""} ${m.id < 0 ? "opacity-60" : ""}`}>
                <div className="w-7 shrink-0">
                  {!grouped && <LevelAvatar name={mine ? "You" : m.author_name} url={m.author_avatar} xp={m.author_xp} seed={m.user_id} size={28} ring={false} />}
                </div>
                <div className="min-w-0 flex-1">
                  {!grouped && (
                    <div className="flex items-baseline gap-2">
                      {m.author_username && !mine
                        ? <Link href={`/u/${m.author_username}`} className="truncate text-sm font-medium hover:text-mode">{m.author_name}</Link>
                        : <span className="text-sm font-medium">{mine ? "You" : m.author_name}</span>}
                      <span className="text-[10px] text-muted">{new Date(m.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</span>
                    </div>
                  )}
                  <p className="whitespace-pre-wrap break-words text-sm">{m.body}</p>
                </div>
                {(mine || isAdmin) && m.id > 0 && (
                  <button onClick={() => remove(m)} className="self-start rounded p-1 text-muted opacity-0 hover:text-red-500 group-hover:opacity-100 cursor-pointer" title="Delete">
                    <Trash2 size={12} />
                  </button>
                )}
              </div>
            );
          })}
      </div>
      <form onSubmit={send} className="flex gap-2 border-t border-line p-3">
        <input className="input flex-1 !py-2 text-sm" maxLength={1000} placeholder="Message the room" value={text} onChange={(e) => setText(e.target.value)} />
        <button className="btn-primary h-9 w-9 !p-0" disabled={!text.trim() || sending} aria-label="Send"><Send size={14} /></button>
      </form>
    </div>
  );
}
