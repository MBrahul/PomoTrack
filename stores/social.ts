"use client";
import { create } from "zustand";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/client";
import { toast } from "@/stores/toast";

export type ChatMessage = { id: number; sender_id: string; recipient_id: string; body: string; created_at: string; read_at: string | null };

type Listener = (m: ChatMessage, kind: "INSERT" | "UPDATE") => void;

interface SocialState {
  unread: number;
  incomingRequests: number;
  activeChat: string | null; // user id of the open conversation (suppresses toasts)
  refresh: () => Promise<void>;
  start: (userId: string) => void;
  stop: () => void;
  onMessage: (fn: Listener) => () => void;
  setActiveChat: (id: string | null) => void;
}

let channel: RealtimeChannel | null = null;
const listeners = new Set<Listener>();

export const useSocial = create<SocialState>((set, get) => ({
  unread: 0,
  incomingRequests: 0,
  activeChat: null,
  async refresh() {
    const sb = createClient();
    const [{ data: me }, { data: reqs }] = await Promise.all([
      sb.auth.getUser(),
      sb.rpc("my_friend_requests"),
    ]);
    if (!me.user) return;
    const { count } = await sb.from("messages").select("id", { count: "exact", head: true })
      .eq("recipient_id", me.user.id).is("read_at", null);
    set({ unread: count ?? 0, incomingRequests: (reqs ?? []).filter((r: { direction: string }) => r.direction === "incoming").length });
  },
  start(userId) {
    if (channel) return;
    get().refresh();
    const sb = createClient();
    channel = sb.channel(`social:${userId}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `recipient_id=eq.${userId}` }, (p) => {
        const m = p.new as ChatMessage;
        listeners.forEach((fn) => fn(m, "INSERT"));
        if (get().activeChat === m.sender_id && document.visibilityState === "visible") return;
        set({ unread: get().unread + 1 });
        sb.from("profiles").select("name, username").eq("id", m.sender_id).maybeSingle().then(({ data }) =>
          toast({ icon: "💬", kind: "info", title: data?.name || data?.username || "New message", body: m.body.slice(0, 90) }));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages", filter: `sender_id=eq.${userId}` }, (p) => {
        listeners.forEach((fn) => fn(p.new as ChatMessage, "INSERT"));
      })
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages", filter: `sender_id=eq.${userId}` }, (p) => {
        listeners.forEach((fn) => fn(p.new as ChatMessage, "UPDATE"));
      })
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "friend_requests", filter: `to_id=eq.${userId}` }, () => {
        set({ incomingRequests: get().incomingRequests + 1 });
        toast({ icon: "👋", kind: "info", title: "New friend request", body: "Open Friends to respond." });
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "friend_requests" }, () => get().refresh())
      .subscribe();
  },
  stop() {
    channel?.unsubscribe();
    channel = null;
  },
  onMessage(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  },
  setActiveChat(id) {
    set({ activeChat: id });
  },
}));
