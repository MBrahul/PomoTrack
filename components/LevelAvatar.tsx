"use client";
import { levelInfo } from "@/lib/level";

/** Avatar with an XP progress ring and a level chip. */
export function LevelAvatar({ name, url, xp, size = 36, seed, ring = true }: {
  name?: string | null; url?: string | null; xp?: number; size?: number; seed?: string; ring?: boolean;
}) {
  const info = levelInfo(xp ?? 0);
  const stroke = Math.max(2, size * 0.07);
  const r = (size - stroke) / 2;
  const C = 2 * Math.PI * r;
  const inner = size - stroke * 2 - 2;
  const hue = [...(seed ?? name ?? "?")].reduce((h, c) => h + c.charCodeAt(0), 0) % 360;
  return (
    <span className="relative inline-flex shrink-0" style={{ width: size, height: size }}>
      {ring && (
        <svg width={size} height={size} className="absolute inset-0 -rotate-90">
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--line-strong)" strokeWidth={stroke} />
          <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--mode)" strokeWidth={stroke} strokeLinecap="round"
            strokeDasharray={C} strokeDashoffset={C * (1 - info.pct)} style={{ transition: "stroke-dashoffset 0.8s ease" }} />
        </svg>
      )}
      <span className="absolute overflow-hidden rounded-full" style={{ inset: ring ? stroke + 1 : 0, width: ring ? inner : size, height: ring ? inner : size }}>
        {url ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={url} alt="" referrerPolicy="no-referrer" className="h-full w-full object-cover" />
        ) : (
          <span className="flex h-full w-full items-center justify-center font-semibold text-white"
            style={{ fontSize: (ring ? inner : size) * 0.42, background: `linear-gradient(135deg, hsl(${hue} 80% 60%), hsl(${(hue + 40) % 360} 80% 48%))` }}>
            {(name ?? "?").slice(0, 1).toUpperCase()}
          </span>
        )}
      </span>
      {xp !== undefined && (
        <span className="absolute -bottom-1 -right-1 flex min-w-[18px] items-center justify-center rounded-full border-2 border-[var(--bg)] px-1 font-bold leading-none text-white"
          style={{ fontSize: Math.max(9, size * 0.26), height: Math.max(16, size * 0.42), background: "linear-gradient(135deg, var(--mode), var(--mode-2))" }}>
          {info.level}
        </span>
      )}
    </span>
  );
}
