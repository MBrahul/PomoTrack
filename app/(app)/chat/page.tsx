"use client";
import { Suspense, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, CheckCheck, Check, MessageCircle, Send, UserPlus, X } from "lucide-react";
import { PeopleSearch } from "@/components/PeopleSearch";
import { FriendButton, type Relation } from "@/components/FriendButton";
import { createClient } from "@/lib/supabase/client";
import { useData } from "@/stores/data";
import { useSocial, type ChatMessage } from "@/stores/social";
import { LevelAvatar } from "@/components/LevelAvatar";
import { toast } from "@/stores/toast";

type Convo = { user_id: string; name: string; username: string; avatar_url: string | null; xp: number;
  last_body: string | null; last_at: string | null; last_from_me: boolean | null; unread: number;
  is_friend: boolean; relation: Relation };

const PAGE = 50;

function timeLabel(iso: string) {
  const d = new Date(iso), now = new Date();
  if (d.toDateString() === now.toDateString()) return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  const days = (now.getTime() - d.getTime()) / 86400000;
  if (days < 7) return d.toLocaleDateString([], { weekday: "short" });
  return d.toLocaleDateString([], { month: "short", day: "numeric" });
}

function ChatInner() {
  const router = useRouter();
  const params = useSearchParams();
  const selected = params.get("u");
  const { userId } = useData();
  const [convos, setConvos] = useState<Convo[] | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [hasMore, setHasMore] = useState(false);
  const [loadingThread, setLoadingThread] = useState(false);
  const [text, setText] = useState("");
  const [sending, setSending] = useState(false);
  const [adding, setAdding] = useState(false);
  const scroller = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);

  const peer = useMemo(() => convos?.find((c) => c.username === selected) ?? null, [convos, selected]);

  const loadConvos = useCallback(async () => {
    const { data } = await createClient().rpc("my_conversations");
    setConvos((data ?? []).map((c: Convo) => ({ ...c, unread: Number(c.unread) })));
  }, []);
  useEffect(() => { loadConvos(); }, [loadConvos]);

  const markRead = useCallback(async (from: string) => {
    await createClient().rpc("mark_read", { p_from: from });
    setConvos((l) => l?.map((c) => (c.user_id === from ? { ...c, unread: 0 } : c)) ?? null);
    useSocial.getState().refresh();
  }, []);

  // load thread
  useEffect(() => {
    useSocial.getState().setActiveChat(peer?.user_id ?? null);
    if (!peer || !userId) { setMessages([]); return; }
    let cancelled = false;
    setLoadingThread(true);
    createClient().from("messages").select("*")
      .or(`and(sender_id.eq.${userId},recipient_id.eq.${peer.user_id}),and(sender_id.eq.${peer.user_id},recipient_id.eq.${userId})`)
      .order("created_at", { ascending: false }).limit(PAGE)
      .then(({ data }) => {
        if (cancelled) return;
        setMessages((data ?? []).reverse());
        setHasMore((data ?? []).length === PAGE);
        setLoadingThread(false);
        stickToBottom.current = true;
      });
    if (peer.unread) markRead(peer.user_id);
    return () => { cancelled = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [peer?.user_id, userId]);

  useEffect(() => () => useSocial.getState().setActiveChat(null), []);

  // realtime
  useEffect(() => {
    return useSocial.getState().onMessage((m, kind) => {
      const other = m.sender_id === userId ? m.recipient_id : m.sender_id;
      if (kind === "UPDATE") {
        setMessages((l) => l.map((x) => (x.id === m.id ? m : x)));
        return;
      }
      if (peer && other === peer.user_id) {
        setMessages((l) => (l.some((x) => x.id === m.id) ? l : [...l.filter((x) => x.id > 0 || x.body !== m.body), m]));
        if (m.sender_id === peer.user_id && document.visibilityState === "visible") markRead(peer.user_id);
      }
      setConvos((l) => {
        if (!l) return l;
        const found = l.find((c) => c.user_id === other);
        if (!found) { loadConvos(); return l; }
        const isOpen = peer?.user_id === other;
        const upd = { ...found, last_body: m.body, last_at: m.created_at, last_from_me: m.sender_id === userId,
          unread: m.sender_id === userId || isOpen ? found.unread : found.unread + 1 };
        return [upd, ...l.filter((c) => c.user_id !== other)];
      });
    });
  }, [peer, userId, markRead, loadConvos]);

  // mark read when returning to the tab
  useEffect(() => {
    const h = () => { if (document.visibilityState === "visible" && peer?.unread) markRead(peer.user_id); };
    document.addEventListener("visibilitychange", h);
    return () => document.removeEventListener("visibilitychange", h);
  }, [peer, markRead]);

  useLayoutEffect(() => {
    const el = scroller.current;
    if (el && stickToBottom.current) el.scrollTop = el.scrollHeight;
  }, [messages]);

  async function loadOlder() {
    if (!peer || !userId || !messages.length) return;
    const el = scroller.current;
    const prevHeight = el?.scrollHeight ?? 0;
    const { data } = await createClient().from("messages").select("*")
      .or(`and(sender_id.eq.${userId},recipient_id.eq.${peer.user_id}),and(sender_id.eq.${peer.user_id},recipient_id.eq.${userId})`)
      .lt("created_at", messages[0].created_at).order("created_at", { ascending: false }).limit(PAGE);
    stickToBottom.current = false;
    setMessages((l) => [...(data ?? []).reverse(), ...l]);
    setHasMore((data ?? []).length === PAGE);
    requestAnimationFrame(() => { if (el) el.scrollTop = el.scrollHeight - prevHeight; });
  }

  async function send(e: React.FormEvent) {
    e.preventDefault();
    const body = text.trim();
    if (!body || !peer || !userId || sending) return;
    setSending(true);
    setText("");
    stickToBottom.current = true;
    const temp: ChatMessage = { id: -Date.now(), sender_id: userId, recipient_id: peer.user_id, body, created_at: new Date().toISOString(), read_at: null };
    setMessages((l) => [...l, temp]);
    const { data, error } = await createClient().from("messages").insert({ sender_id: userId, recipient_id: peer.user_id, body }).select().single();
    setSending(false);
    if (error) {
      setMessages((l) => l.filter((x) => x.id !== temp.id));
      setText(body);
      return toast({ kind: "error", title: error.message.includes("row-level") ? "You can only message friends" : error.message });
    }
    setMessages((l) => (l.some((x) => x.id === data.id) ? l.filter((x) => x.id !== temp.id) : l.map((x) => (x.id === temp.id ? data : x))));
    setConvos((l) => l && [{ ...peer, last_body: body, last_at: data.created_at, last_from_me: true }, ...l.filter((c) => c.user_id !== peer.user_id)]);
  }

  const list = (
    <div className={`card flex flex-col !p-0 ${selected ? "hidden md:flex" : "flex"}`}>
      <div className="flex items-center justify-between border-b border-line px-4 py-2.5">
        <span className="font-medium">Messages</span>
        <button onClick={() => setAdding((a) => !a)} title="Add a friend"
          className={`flex items-center gap-1.5 rounded-xl px-3 py-1.5 text-xs font-semibold cursor-pointer transition-transform hover:scale-105 active:scale-95 ${adding ? "border border-line bg-card2 text-fg" : "text-white shadow-md"}`}
          style={adding ? undefined : { background: "linear-gradient(135deg, var(--mode), var(--mode-2))", boxShadow: "0 6px 16px -6px var(--mode)" }}>
          {adding ? <X size={14} /> : <UserPlus size={14} />} {adding ? "Close" : "Add friend"}
        </button>
      </div>
      <AnimatePresence initial={false}>
        {adding && (
          <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="overflow-hidden border-b border-line">
            <div className="max-h-72 overflow-y-auto p-3"><PeopleSearch compact autoFocus onChange={(r) => { if (r === "friend") loadConvos(); }} /></div>
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex-1 overflow-y-auto">
        {convos === null ? (
          <div className="space-y-2 p-3">{[0, 1, 2].map((i) => <div key={i} className="h-14 animate-pulse rounded-xl bg-card2" />)}</div>
        ) : convos.length === 0 ? (
          <div className="p-6 text-center text-sm text-muted">
            <div className="text-4xl">💬</div>
            <p className="mt-2">Add friends to start chatting.</p>
            <button onClick={() => setAdding(true)} className="btn-primary mt-4 !py-2"><UserPlus size={14} /> Find friends</button>
          </div>
        ) : (
          convos.map((c) => (
            <button key={c.user_id} onClick={() => router.replace(`/chat?u=${c.username}`)}
              className={`flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-card2 cursor-pointer ${selected === c.username ? "bg-card2" : ""}`}>
              <LevelAvatar name={c.name} url={c.avatar_url} xp={c.xp} seed={c.user_id} size={40} />
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className={`truncate ${c.unread ? "font-semibold" : "font-medium"}`}>{c.name}</span>
                  {c.last_at && <span className="shrink-0 text-[11px] text-muted">{timeLabel(c.last_at)}</span>}
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className={`truncate text-xs ${c.unread ? "text-fg" : "text-muted"}`}>
                    {c.last_body ? `${c.last_from_me ? "You: " : ""}${c.last_body}` : "Say hi 👋"}
                  </span>
                  {c.unread > 0 && <span className="shrink-0 rounded-full px-1.5 text-[10px] font-semibold text-white" style={{ background: "var(--mode)" }}>{c.unread}</span>}
                </div>
              </div>
            </button>
          ))
        )}
      </div>
    </div>
  );

  const lastMineRead = [...messages].reverse().find((m) => m.sender_id === userId && m.read_at)?.id;

  const thread = (
    <div className={`card flex flex-col !p-0 ${selected ? "flex" : "hidden md:flex"}`}>
      {!peer ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 text-muted">
          {selected && convos ? (
            <>
              <p>You can only chat with friends.</p>
              <Link href={`/u/${selected}`} className="btn-ghost !py-2">View @{selected}</Link>
            </>
          ) : (<><MessageCircle size={32} /><p className="text-sm">Pick a conversation</p></>)}
        </div>
      ) : (
        <>
          <div className="flex items-center gap-3 border-b border-line px-4 py-3">
            <button onClick={() => router.replace("/chat")} className="md:hidden text-muted hover:text-fg cursor-pointer"><ArrowLeft size={18} /></button>
            <LevelAvatar name={peer.name} url={peer.avatar_url} xp={peer.xp} seed={peer.user_id} size={36} />
            <Link href={`/u/${peer.username}`} className="min-w-0 hover:text-mode">
              <div className="truncate font-medium">{peer.name}</div>
              <div className="text-xs text-muted">@{peer.username}</div>
            </Link>
          </div>
          <div ref={scroller} onScroll={(e) => { const el = e.currentTarget; stickToBottom.current = el.scrollHeight - el.scrollTop - el.clientHeight < 80; }}
            className="flex-1 space-y-1 overflow-y-auto px-4 py-4">
            {hasMore && <button onClick={loadOlder} className="mx-auto mb-2 block text-xs text-muted hover:text-fg cursor-pointer">Load older messages</button>}
            {loadingThread ? <div className="py-10 text-center text-sm text-muted">Loading…</div>
              : messages.length === 0 ? <div className="py-10 text-center text-sm text-muted">No messages yet. Say hi 👋</div>
              : (
                <AnimatePresence initial={false}>
                  {messages.map((m, i) => {
                    const mine = m.sender_id === userId;
                    const prev = messages[i - 1];
                    const newDay = !prev || new Date(prev.created_at).toDateString() !== new Date(m.created_at).toDateString();
                    return (
                      <div key={m.id > 0 ? m.id : `t${m.id}`}>
                        {newDay && <div className="my-3 text-center text-[11px] text-muted">{new Date(m.created_at).toLocaleDateString([], { weekday: "long", month: "short", day: "numeric" })}</div>}
                        <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className={`flex ${mine ? "justify-end" : "justify-start"}`}>
                          <div className={`max-w-[78%] rounded-2xl px-3.5 py-2 text-sm ${mine ? "rounded-br-md text-white" : "rounded-bl-md bg-card2"} ${m.id < 0 ? "opacity-60" : ""}`}
                            style={mine ? { background: "linear-gradient(135deg, var(--mode), var(--mode-2))" } : undefined}>
                            <p className="whitespace-pre-wrap break-words">{m.body}</p>
                            <div className={`mt-0.5 flex items-center justify-end gap-1 text-[10px] ${mine ? "text-white/70" : "text-muted"}`}>
                              {new Date(m.created_at).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}
                              {mine && m.id > 0 && (m.read_at ? <CheckCheck size={12} /> : <Check size={12} />)}
                            </div>
                          </div>
                        </motion.div>
                        {mine && m.id === lastMineRead && i === messages.length - 1 && <div className="mt-0.5 text-right text-[10px] text-muted">Seen</div>}
                      </div>
                    );
                  })}
                </AnimatePresence>
              )}
          </div>
          {peer.is_friend ? (
            <form onSubmit={send} className="flex items-end gap-2 border-t border-line p-3">
              <textarea value={text} onChange={(e) => setText(e.target.value)} rows={1} maxLength={2000} placeholder={`Message ${peer.name}`}
                onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(e); } }}
                className="input max-h-32 min-h-10 flex-1 resize-none !py-2" />
              <button className="btn-primary h-10 w-10 !p-0" disabled={!text.trim() || sending} aria-label="Send"><Send size={16} /></button>
            </form>
          ) : (
            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line bg-card2 px-4 py-3">
              <p className="text-sm text-muted">You&apos;re no longer friends. Chat history is kept, but you can&apos;t send new messages.</p>
              <FriendButton compact userId={peer.user_id} username={peer.username} relation={peer.relation}
                onChange={(r) => { if (r === "friend") loadConvos(); else setConvos((l) => l?.map((c) => (c.user_id === peer.user_id ? { ...c, relation: r } : c)) ?? null); }} />
            </div>
          )}
        </>
      )}
    </div>
  );

  return (
    <div className="grid h-[calc(100dvh-11rem)] min-h-[420px] gap-4 md:grid-cols-[300px_1fr] [&>div]:min-h-0">
      {list}
      {thread}
    </div>
  );
}

export default function ChatPage() {
  return <Suspense><ChatInner /></Suspense>;
}
