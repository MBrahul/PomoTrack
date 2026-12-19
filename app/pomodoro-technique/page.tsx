import Link from "next/link";
import type { Metadata } from "next";
import { Backdrop } from "@/components/Backdrop";
import { Logo } from "@/components/Logo";
import { ThemeToggle } from "@/components/ThemeToggle";
import { SITE_URL } from "@/lib/site";

const TITLE = "The Pomodoro Technique: A Complete Guide for Students";
const DESC = "What the Pomodoro Technique is, how to do it step by step, 25/5 vs 50/10 timings, common mistakes, and how to use it to study for exams. Includes a free online Pomodoro timer.";

export const metadata: Metadata = {
  title: { absolute: `${TITLE} · PomoTrack` },
  description: DESC,
  alternates: { canonical: "/pomodoro-technique" },
  openGraph: { type: "article", title: TITLE, description: DESC, url: "/pomodoro-technique" },
};

const H2 = ({ id, children }: { id: string; children: React.ReactNode }) => (
  <h2 id={id} className="mt-12 scroll-mt-24 text-2xl font-semibold tracking-tight">{children}</h2>
);

export default function Guide() {
  const jsonLd = [
    {
      "@context": "https://schema.org", "@type": "Article", headline: TITLE, description: DESC,
      mainEntityOfPage: `${SITE_URL}/pomodoro-technique`, author: { "@type": "Organization", name: "PomoTrack" },
      publisher: { "@type": "Organization", name: "PomoTrack", logo: { "@type": "ImageObject", url: `${SITE_URL}/icon.svg` } },
    },
    {
      "@context": "https://schema.org", "@type": "HowTo", name: "How to use the Pomodoro Technique",
      step: [
        "Choose one task to work on.", "Set a timer for 25 minutes.", "Work on the task until the timer rings.",
        "Take a 5-minute break.", "After four pomodoros, take a 15–30 minute break.",
      ].map((text, i) => ({ "@type": "HowToStep", position: i + 1, text })),
    },
  ];

  return (
    <div className="relative min-h-screen">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <Backdrop />
      <header className="sticky top-0 z-30 border-b border-line bg-bg/60 backdrop-blur-xl">
        <nav className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
          <Link href="/" className="flex items-center gap-2.5 font-semibold tracking-tight"><Logo size={30} /> PomoTrack</Link>
          <div className="flex items-center gap-2">
            <ThemeToggle />
            <Link href="/" className="btn-primary !py-2">Open the timer</Link>
          </div>
        </nav>
      </header>

      <main className="mx-auto max-w-3xl px-4 py-12">
        <article className="card !px-6 !py-10 sm:!px-10 [&_p]:mt-4 [&_p]:leading-7 [&_p]:text-muted [&_li]:leading-7 [&_li]:text-muted [&_strong]:text-fg">
          <p className="!mt-0 text-sm"><Link href="/" className="hover:text-fg">Home</Link> / Pomodoro Technique</p>
          <h1 className="mt-3 text-3xl font-bold leading-tight tracking-tight sm:text-4xl">{TITLE}</h1>
          <p>
            The Pomodoro Technique is one of the simplest and most effective ways to study with focus. You work in short, timed
            sprints called <strong>pomodoros</strong>, separated by small breaks. It was created by Francesco Cirillo in the late 1980s,
            who named it after the tomato-shaped kitchen timer he used as a university student (&ldquo;pomodoro&rdquo; is Italian for tomato).
          </p>

          <nav className="mt-6 rounded-xl border border-line bg-card2 p-4 text-sm" aria-label="Contents">
            <p className="!mt-0 font-medium !text-fg">In this guide</p>
            <ol className="mt-2 list-decimal space-y-1 pl-5">
              <li><a href="#how" className="hover:text-fg">How to do the Pomodoro Technique</a></li>
              <li><a href="#why" className="hover:text-fg">Why it works</a></li>
              <li><a href="#timings" className="hover:text-fg">25/5 vs 50/10: choosing your timings</a></li>
              <li><a href="#exams" className="hover:text-fg">Using Pomodoro to study for exams</a></li>
              <li><a href="#mistakes" className="hover:text-fg">Common mistakes</a></li>
              <li><a href="#start" className="hover:text-fg">Start your first pomodoro</a></li>
            </ol>
          </nav>

          <H2 id="how">How to do the Pomodoro Technique</H2>
          <ol className="mt-4 list-decimal space-y-2 pl-5">
            <li><strong>Pick one task.</strong> Be specific: &ldquo;solve 5 recursion problems&rdquo; beats &ldquo;study DSA&rdquo;.</li>
            <li><strong>Set a timer for 25 minutes.</strong> Put your phone in another room or face-down on silent.</li>
            <li><strong>Work until the timer rings.</strong> If a distraction pops into your head, write it down and get back to work.</li>
            <li><strong>Take a 5-minute break.</strong> Stand up, stretch, drink water. Avoid scrolling; it makes restarting harder.</li>
            <li><strong>Repeat.</strong> After four pomodoros, take a longer break of 15–30 minutes.</li>
          </ol>
          <p>That&apos;s it. One pomodoro is one unit of focused work. Counting them gives you an honest measure of how much you really studied.</p>

          <H2 id="why">Why it works</H2>
          <p><strong>It makes starting easy.</strong> &ldquo;Study for 3 hours&rdquo; feels heavy; &ldquo;focus for 25 minutes&rdquo; feels doable. Beating procrastination is mostly about starting.</p>
          <p><strong>It protects your attention.</strong> A visible timer gives you permission to ignore everything else until it rings, and breaks are guaranteed, so you don&apos;t need to &ldquo;sneak&rdquo; one by checking your phone.</p>
          <p><strong>It prevents burnout.</strong> Regular breaks keep your energy steady across a long study day instead of crashing after lunch.</p>
          <p><strong>It makes progress visible.</strong> Tracking pomodoros per day and per subject shows you where your time actually goes, and streaks give you a reason to show up tomorrow.</p>

          <H2 id="timings">25/5 vs 50/10: choosing your timings</H2>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead><tr className="border-b border-line"><th className="py-2 pr-4">Timing</th><th className="py-2 pr-4">Best for</th><th className="py-2">Long break</th></tr></thead>
              <tbody className="text-muted">
                <tr className="border-b border-line"><td className="py-2 pr-4 font-medium text-fg">25 / 5</td><td className="py-2 pr-4">Getting started, revision, low-energy days, tasks you&apos;re avoiding</td><td className="py-2">15 min</td></tr>
                <tr className="border-b border-line"><td className="py-2 pr-4 font-medium text-fg">50 / 10</td><td className="py-2 pr-4">Deep work: problem solving, coding, writing, practice papers</td><td className="py-2">20–30 min</td></tr>
                <tr><td className="py-2 pr-4 font-medium text-fg">90 / 20</td><td className="py-2 pr-4">Long uninterrupted blocks when you&apos;re already in flow</td><td className="py-2">30 min</td></tr>
              </tbody>
            </table>
          </div>
          <p>Start with 25/5 for a week. If you regularly feel interrupted right when you get into flow, move up to 50/10. There&apos;s no single &ldquo;correct&rdquo; length; the best timer is the one you&apos;ll actually use every day.</p>

          <H2 id="exams">Using Pomodoro to study for exams</H2>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            <li><strong>Estimate in pomodoros.</strong> Break the syllabus into chapters and guess how many pomodoros each needs. It turns a vague mountain into a plan.</li>
            <li><strong>Set a daily goal.</strong> 8 pomodoros (about 3.5 hours of real focus) is a strong day for most students.</li>
            <li><strong>Mix active recall into each pomodoro.</strong> Spend the last 5 minutes of a focus block writing down what you remember without looking.</li>
            <li><strong>Study with others.</strong> A shared timer in a study room adds gentle accountability; it&apos;s much harder to quit when others are still focusing.</li>
            <li><strong>Review your week.</strong> Look at hours per subject and rebalance toward the ones you&apos;ve been neglecting.</li>
          </ul>

          <H2 id="mistakes">Common mistakes</H2>
          <ul className="mt-4 list-disc space-y-2 pl-5">
            <li><strong>Skipping breaks.</strong> Feeling productive and pushing through works for a day, then costs you the next one.</li>
            <li><strong>Using breaks for social media.</strong> It&apos;s not rest for your brain, and 5 minutes quietly becomes 30.</li>
            <li><strong>Multitasking inside a pomodoro.</strong> One pomodoro, one task.</li>
            <li><strong>Not tracking.</strong> Without a record, it&apos;s easy to overestimate how much you studied.</li>
          </ul>

          <H2 id="start">Start your first pomodoro</H2>
          <p>You can start right now with PomoTrack&apos;s free online timer, with no account needed. Create a free account when you want to save your study hours, build a streak, join live study rooms and compete on the weekly leaderboard.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/" className="btn-primary !px-6 !py-3">Start a 25-minute timer</Link>
            <Link href="/signup" className="btn-ghost !px-6 !py-3">Create free account</Link>
          </div>
        </article>
      </main>
    </div>
  );
}
