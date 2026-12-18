"use client";
import { motion } from "motion/react";
import { Lock } from "lucide-react";

export interface BadgeItem { code: string; name: string; description: string; icon: string; xp?: number; earned_at?: string | null }

export function BadgeGrid({ items, showLocked = true }: { items: BadgeItem[]; showLocked?: boolean }) {
  const list = showLocked ? items : items.filter((b) => b.earned_at);
  if (!list.length) return <p className="py-6 text-center text-sm text-muted">No badges yet.</p>;
  return (
    <motion.div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4"
      initial="h" animate="s" variants={{ h: {}, s: { transition: { staggerChildren: 0.03 } } }}>
      {list.map((b) => {
        const got = !!b.earned_at;
        return (
          <motion.div key={b.code} variants={{ h: { opacity: 0, scale: 0.9 }, s: { opacity: 1, scale: 1 } }}
            whileHover={got ? { y: -4, rotate: -1 } : {}}
            title={got ? `Earned ${b.earned_at!.slice(0, 10)}` : "Locked"}
            className={`relative flex flex-col items-center rounded-2xl border p-4 text-center ${got ? "border-line bg-card2" : "border-dashed border-line opacity-50"}`}>
            {got && <div className="absolute inset-x-6 top-3 h-10 rounded-full opacity-30 blur-xl" style={{ background: "var(--mode)" }} />}
            <span className={`relative text-4xl ${got ? "" : "grayscale"}`}>{b.icon}</span>
            {!got && <Lock size={12} className="absolute right-3 top-3 text-muted" />}
            <div className="relative mt-2 text-sm font-medium">{b.name}</div>
            <div className="relative mt-0.5 text-xs text-muted">{b.description}</div>
            {b.xp !== undefined && <div className="relative mt-2 text-[10px] font-semibold text-mode">+{b.xp} XP</div>}
          </motion.div>
        );
      })}
    </motion.div>
  );
}
