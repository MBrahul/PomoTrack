"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { BarChart3, CheckSquare, Settings as Cog, Timer, LogOut, Trophy, Users, UserRound, Globe, WifiOff, DoorOpen, MessageCircle, ShieldCheck } from "lucide-react";
import { useSocial } from "@/stores/social";
import { NotificationBell } from "@/components/NotificationBell";
import { useData } from "@/stores/data";
import { TimerEngine } from "@/components/TimerEngine";
import { Backdrop } from "@/components/Backdrop";
import { Logo } from "@/components/Logo";
import { ThemeToggle, applyTheme } from "@/components/ThemeToggle";
import { LevelAvatar } from "@/components/LevelAvatar";
import { Toaster } from "@/components/Toaster";
import { MusicPlayer } from "@/components/MusicPlayer";
import { PipPortal } from "@/components/PipTimer";
import { flushQueue } from "@/lib/sessionQueue";
import { levelInfo, levelTitle } from "@/lib/level";

const NAV = [
  { href: "/timer", label: "Timer", icon: Timer },
  { href: "/tasks", label: "Tasks", icon: CheckSquare },
  { href: "/rooms", label: "Rooms", icon: DoorOpen },
  { href: "/stats", label: "Stats", icon: BarChart3 },
  { href: "/chat", label: "Chat", icon: MessageCircle },
  { href: "/leaderboard", label: "Ranks", icon: Trophy },
];

function UserMenu() {
  const { profile, email } = useData();
  const requests = useSocial((s) => s.incomingRequests);
  const isAdmin = useSocial((s) => s.isAdmin);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  useEffect(() => setOpen(false), [path]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);
  const info = levelInfo(profile?.xp ?? 0);
  const items = [
    { href: "/profile", label: "Profile & badges", icon: UserRound },
    { href: "/friends", label: requests ? `Friends · ${requests} new` : "Friends", icon: Users },
    ...(profile?.public_profile ? [{ href: `/u/${profile.username}`, label: "Public page", icon: Globe }] : []),
    { href: "/settings", label: "Settings", icon: Cog },
    ...(isAdmin ? [{ href: "/admin", label: "Admin", icon: ShieldCheck }] : []),
  ];
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen((o) => !o)} className="flex items-center rounded-full cursor-pointer" title="Account">
        <LevelAvatar name={profile?.name} url={profile?.avatar_url} xp={profile?.xp ?? 0} seed={profile?.id} size={36} />
      </button>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.97 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: -6, scale: 0.97 }}
            transition={{ duration: 0.15 }}
            className="absolute right-0 top-12 w-64 origin-top-right rounded-2xl border border-line bg-card-solid p-2 shadow-2xl"
          >
            <div className="px-3 py-2">
              <div className="truncate font-medium">{profile?.name}</div>
              <div className="truncate text-xs text-muted">@{profile?.username} · {email}</div>
              <div className="mt-2 flex items-center justify-between text-xs">
                <span className="text-mode font-medium">Lv {info.level} · {levelTitle(info.level)}</span>
                <span className="text-muted">{info.into}/{info.span} XP</span>
              </div>
              <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-card2">
                <div className="h-full rounded-full" style={{ width: `${info.pct * 100}%`, background: "linear-gradient(90deg, var(--mode), var(--mode-2))" }} />
              </div>
            </div>
            <div className="my-1 h-px bg-line" />
            {items.map(({ href, label, icon: Icon }) => (
              <Link key={href} href={href} className="flex items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-muted hover:bg-card2 hover:text-fg">
                <Icon size={15} /> {label}
              </Link>
            ))}
            <div className="my-1 h-px bg-line" />
            <form action="/auth/signout" method="post">
              <button className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-sm text-muted hover:bg-red-500/10 hover:text-red-500 cursor-pointer">
                <LogOut size={15} /> Sign out
              </button>
            </form>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const { loaded, load, settings, updateSettings, offline, userId } = useData();
  const unread = useSocial((s) => s.unread);
  useEffect(() => {
    if (!userId) return;
    useSocial.getState().start(userId);
    return () => useSocial.getState().stop();
  }, [userId]);
  const badge = (href: string) => (href === "/chat" ? unread : 0);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    load();
    flushQueue();
    setOnline(navigator.onLine);
    const onOnline = () => { setOnline(true); flushQueue().then(() => useData.getState().refreshGamification(false)); };
    const onOffline = () => setOnline(false);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").then(() => navigator.serviceWorker.ready).then((reg) => {
        if (navigator.onLine) setTimeout(() => reg.active?.postMessage("warm"), 3000);
      }).catch(() => {});
    } else if ("serviceWorker" in navigator) {
      // dev: remove any previously installed worker so it never serves stale code
      navigator.serviceWorker.getRegistrations().then((regs) => regs.forEach((r) => r.unregister()));
    }
    return () => { window.removeEventListener("online", onOnline); window.removeEventListener("offline", onOffline); };
  }, [load]);

  useEffect(() => {
    if (loaded) applyTheme(settings.theme);
  }, [loaded, settings.theme]);

  const fullBleed = path.startsWith("/rooms/");

  return (
    <div className="relative min-h-screen pb-24 sm:pb-0">
      <Backdrop />
      {loaded && <TimerEngine />}
      <Toaster />
      <header className="sticky top-0 z-30 border-b border-line bg-bg/60 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4">
          <Link href="/timer" className="flex items-center gap-2.5 font-semibold tracking-tight">
            <Logo size={30} /> <span className="hidden sm:inline">PomoTrack</span>
          </Link>
          <nav className="hidden items-center gap-1 rounded-2xl border border-line bg-card2 p-1 sm:flex">
            {NAV.map(({ href, label, icon: Icon }) => {
              const active = path.startsWith(href);
              return (
                <Link key={href} href={href} className={`relative flex items-center gap-2 rounded-xl px-3 py-1.5 text-sm ${active ? "text-fg" : "text-muted hover:text-fg"}`}>
                  {active && <motion.span layoutId="nav-pill" className="absolute inset-0 rounded-xl border border-line bg-card-solid shadow-sm" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
                  <Icon size={15} className="relative" />
                  {badge(href) > 0 && <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full px-1 text-center text-[10px] font-semibold leading-4 text-white" style={{ background: "var(--mode)" }}>{badge(href) > 9 ? "9+" : badge(href)}</span>}
                  <span className="relative hidden md:inline">{label}</span>
                </Link>
              );
            })}
          </nav>
          <div className="flex items-center gap-2">
            <ThemeToggle value={settings.theme} onChange={(t) => updateSettings({ theme: t })} />
            {loaded && <NotificationBell />}
            {loaded && <UserMenu />}
          </div>
        </div>
        <AnimatePresence>
          {(!online || offline) && (
            <motion.div initial={{ height: 0 }} animate={{ height: "auto" }} exit={{ height: 0 }} className="overflow-hidden">
              <div className="flex items-center justify-center gap-2 bg-amber-500/15 py-1.5 text-xs text-amber-600 dark:text-amber-400">
                <WifiOff size={12} /> You&apos;re offline. The timer keeps working and sessions will sync when you reconnect.
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </header>

      <main className={`mx-auto px-4 py-8 ${fullBleed ? "max-w-7xl" : "max-w-6xl"}`}>
        {loaded ? children : (
          <div className="flex flex-col items-center gap-4 py-32 text-muted">
            <motion.div animate={{ rotate: 360 }} transition={{ repeat: Infinity, duration: 1.2, ease: "linear" }}><Logo size={40} /></motion.div>
            Loading your focus space…
          </div>
        )}
      </main>

      {loaded && <MusicPlayer />}
      {loaded && <PipPortal />}

      <nav className="fixed inset-x-3 bottom-3 z-30 flex justify-around rounded-2xl border border-line bg-card p-1.5 backdrop-blur-xl sm:hidden">
        {NAV.map(({ href, label, icon: Icon }) => {
          const active = path.startsWith(href);
          return (
            <Link key={href} href={href} className={`relative flex flex-1 flex-col items-center gap-0.5 rounded-xl py-1.5 text-[10px] ${active ? "text-fg" : "text-muted"}`}>
              {active && <motion.span layoutId="mnav-pill" className="absolute inset-0 rounded-xl bg-card2" />}
              <Icon size={18} className="relative" />
              {badge(href) > 0 && <span className="absolute right-1/4 top-0.5 min-w-4 rounded-full px-1 text-center text-[10px] font-semibold leading-4 text-white" style={{ background: "var(--mode)" }}>{badge(href) > 9 ? "9+" : badge(href)}</span>}
              <span className="relative">{label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}
