import Link from "next/link";
import type { Metadata } from "next";
import { BarChart3, CheckSquare, DoorOpen, Flame, Headphones, MessageCircle, Radio, Trophy, WifiOff, Award, PictureInPicture2, Users } from "lucide-react";
import { Backdrop } from "@/components/Backdrop";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { GuestTimer } from "@/components/GuestTimer";
import { SITE_DESCRIPTION, SITE_NAME, SITE_URL } from "@/lib/site";

export const metadata: Metadata = {
  title: { absolute: "PomoTrack: Free Online Pomodoro Timer & Study Tracker" },
  description: SITE_DESCRIPTION,
  alternates: { canonical: "/" },
};

const FEATURES = [
  { icon: Radio, title: "Live study-with-me rooms", body: "Drop into public rooms that run 24/7, or create a private room with friends. One shared timer, live chat, real people focusing with you." },
  { icon: BarChart3, title: "Study hours tracker", body: "See exactly how many hours you focused today, this week and this year, by subject, with charts and a yearly heatmap." },
  { icon: Flame, title: "Streaks & daily goals", body: "Set a daily Pomodoro goal and build a study streak. Small wins every day add up." },
  { icon: Trophy, title: "Weekly leaderboards", body: "Compete on weekly, monthly and yearly leaderboards, globally or just with your friends." },
  { icon: Award, title: "XP, levels & badges", body: "Earn XP for every focused minute, level up and unlock achievements like Early Bird, Night Owl and Marathon." },
  { icon: Users, title: "Friends & chat", body: "Find classmates, add friends, message them and keep each other accountable." },
  { icon: CheckSquare, title: "Tasks & subjects", body: "Plan what to work on, estimate Pomodoros per task and tag sessions by subject." },
  { icon: Headphones, title: "Ambient sounds & lo-fi", body: "Rain, brown noise and white noise built in, plus lo-fi music to keep you in the zone." },
  { icon: PictureInPicture2, title: "Floating mini timer", body: "Keep a picture-in-picture timer on top of your notes, PDFs or lecture videos." },
  { icon: WifiOff, title: "Works offline", body: "Install it as an app. The timer keeps running without internet and syncs when you're back." },
  { icon: DoorOpen, title: "Custom timers", body: "Classic 25/5, deep-work 50/10, or 90-minute marathons. Set any lengths you like." },
  { icon: MessageCircle, title: "Free, no ads", body: "Every feature is free. Sign in with email or Google in seconds." },
];

const FAQ = [
  { q: "What is the Pomodoro Technique?", a: "The Pomodoro Technique is a time-management method: you focus on one task for 25 minutes, then take a 5-minute break. After four rounds (\"pomodoros\") you take a longer 15–30 minute break. Short, timed sprints make it easier to start, reduce distraction and prevent burnout." },
  { q: "Is PomoTrack free?", a: "Yes. The timer, study tracking, live study rooms, leaderboards, friends and chat are all free. You can even use the timer above without an account." },
  { q: "Do I need an account?", a: "No account is needed to use the timer. Create a free account to save your study hours, build streaks, join study rooms and appear on the leaderboard." },
  { q: "Can I change the 25-minute timer?", a: "Yes. Set any focus, short-break and long-break length, for example 50/10 for deep work or 90/20 for long study blocks." },
  { q: "What are study-with-me rooms?", a: "Rooms where everyone shares one Pomodoro timer. Public rooms are live around the clock, so you can join anytime and study alongside other people, with a chat for breaks." },
  { q: "Does it work on my phone?", a: "Yes. PomoTrack works in any modern browser on phone, tablet or computer, and you can install it to your home screen like an app." },
];

export default function Landing() {
  const jsonLd = [
    {
      "@context": "https://schema.org", "@type": "WebApplication", name: SITE_NAME, url: SITE_URL, description: SITE_DESCRIPTION,
      applicationCategory: "ProductivityApplication", operatingSystem: "Any (web browser)",
      offers: { "@type": "Offer", price: "0", priceCurrency: "USD" },
      featureList: FEATURES.map((f) => f.title).join(", "),
    },
    {
      "@context": "https://schema.org", "@type": "FAQPage",
      mainEntity: FAQ.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
    },
  ];

  return (
    <div className="relative min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Backdrop />
      <header className="sticky top-0 z-30 border-b border-line bg-bg/60 backdrop-blur-xl">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4" aria-label="Main">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight"><Logo size={30} /> PomoTrack</Link>
          <div className="flex items-center gap-2">
            <Link href="/pomodoro-technique" className="hidden px-3 text-sm text-muted hover:text-fg sm:block">Pomodoro guide</Link>
            <ThemeToggle />
            <Link href="/login" className="btn-ghost !py-2">Log in</Link>
            <Link href="/signup" className="btn-primary hidden !py-2 sm:inline-flex">Sign up free</Link>
          </div>
        </nav>
      </header>

      <main>
        <section className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 md:grid-cols-[1.1fr_1fr] md:py-20">
          <div>
            <p className="mb-4 inline-flex items-center gap-2 rounded-full border border-line bg-card2 px-3 py-1 text-xs text-muted">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" /> Free · no ads · works offline
            </p>
            <h1 className="text-4xl font-bold leading-[1.08] tracking-tight sm:text-5xl lg:text-6xl">
              The free <span className="text-gradient">Pomodoro timer</span> that tracks every study hour
            </h1>
            <p className="mt-5 max-w-xl text-lg text-muted">
              Focus in 25-minute sprints, watch your study hours and streaks grow, and study live with people around the world. Start the timer right now, no sign-up needed.
            </p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/signup" className="btn-primary !px-6 !py-3 text-base">Start focusing free</Link>
              <a href="#features" className="btn-ghost !px-6 !py-3 text-base">See features</a>
            </div>
            <ul className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted">
              <li>✓ Study hours & streaks</li><li>✓ Live study rooms</li><li>✓ Leaderboards</li><li>✓ Email or Google sign-in</li>
            </ul>
          </div>
          <GuestTimer />
        </section>

        <section id="features" className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">Everything you need to study with focus</h2>
          <p className="mx-auto mt-3 max-w-2xl text-center text-muted">More than a timer. PomoTrack turns focused time into progress you can see, and makes studying less lonely.</p>
          <div className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ icon: Icon, title, body }) => (
              <article key={title} className="card">
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl text-white" style={{ background: "linear-gradient(135deg, var(--mode), var(--mode-2))" }}><Icon size={18} /></div>
                <h3 className="font-semibold">{title}</h3>
                <p className="mt-1.5 text-sm text-muted">{body}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">How the Pomodoro Technique works</h2>
          <ol className="mt-10 grid gap-4 md:grid-cols-4">
            {[
              ["1", "Pick one task", "Choose a single thing to work on and remove distractions."],
              ["2", "Focus for 25 minutes", "Work until the timer rings. No email, no phone."],
              ["3", "Take a 5-minute break", "Stand up, stretch, drink water. Let your brain reset."],
              ["4", "Repeat, then rest", "After four pomodoros, take a longer 15–30 minute break."],
            ].map(([n, t, b]) => (
              <li key={n} className="card">
                <span className="text-gradient font-mono text-3xl font-bold">{n}</span>
                <h3 className="mt-2 font-semibold">{t}</h3>
                <p className="mt-1 text-sm text-muted">{b}</p>
              </li>
            ))}
          </ol>
          <p className="mt-6 text-center"><Link href="/pomodoro-technique" className="text-mode hover:underline">Read the full Pomodoro Technique guide →</Link></p>
        </section>

        <section className="mx-auto max-w-3xl px-4 py-14">
          <h2 className="text-center text-3xl font-semibold tracking-tight sm:text-4xl">Frequently asked questions</h2>
          <div className="mt-8 space-y-3">
            {FAQ.map((f) => (
              <details key={f.q} className="card group !py-4">
                <summary className="cursor-pointer list-none font-medium marker:hidden">
                  <span className="flex items-center justify-between gap-4">{f.q}<span className="text-muted transition-transform group-open:rotate-45">+</span></span>
                </summary>
                <p className="mt-3 text-sm text-muted">{f.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mx-auto max-w-4xl px-4 py-16">
          <div className="card relative overflow-hidden !py-12 text-center">
            <div className="absolute -left-10 -top-10 h-40 w-40 rounded-full opacity-30 blur-3xl" style={{ background: "var(--mode)" }} />
            <div className="absolute -bottom-10 -right-10 h-40 w-40 rounded-full opacity-30 blur-3xl" style={{ background: "var(--mode-2)" }} />
            <h2 className="relative text-3xl font-semibold tracking-tight">Your next focused hour starts now</h2>
            <p className="relative mx-auto mt-3 max-w-lg text-muted">Join for free and turn your study time into streaks, levels and real progress.</p>
            <Link href="/signup" className="btn-primary relative mt-6 !px-7 !py-3 text-base">Create free account</Link>
          </div>
        </section>
      </main>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-col items-center justify-between gap-3 px-4 py-8 text-sm text-muted sm:flex-row">
          <span className="flex items-center gap-2"><Logo size={22} /> PomoTrack · Free Pomodoro timer & study tracker</span>
          <nav className="flex gap-5" aria-label="Footer">
            <Link href="/pomodoro-technique" className="hover:text-fg">Pomodoro Technique</Link>
            <Link href="/signup" className="hover:text-fg">Sign up</Link>
            <Link href="/login" className="hover:text-fg">Log in</Link>
          </nav>
        </div>
      </footer>
    </div>
  );
}
