"use client";
import { useMemo } from "react";
import { dayKey } from "@/lib/streak";

export function Heatmap({ data }: { data: Map<string, number> }) {
  const weeks = useMemo(() => {
    const end = new Date();
    const start = new Date(end); start.setDate(start.getDate() - 7 * 52 - end.getDay());
    const out: { k: string; n: number; future: boolean }[][] = [];
    const c = new Date(start);
    while (c <= end || c.getDay() !== 0) {
      if (c.getDay() === 0) out.push([]);
      out[out.length - 1].push({ k: dayKey(c), n: data.get(dayKey(c)) ?? 0, future: c > end });
      c.setDate(c.getDate() + 1);
    }
    return out;
  }, [data]);

  return (
    <div className="overflow-x-auto">
      <div className="flex w-max gap-[3px]">
        {weeks.map((w, i) => (
          <div key={i} className="flex flex-col gap-[3px]">
            {w.map((c) => (
              <div key={c.k} title={`${c.k}: ${c.n} pomodoro${c.n === 1 ? "" : "s"}`}
                className="h-[11px] w-[11px] rounded-[3px] transition-transform hover:scale-150"
                style={{
                  background: c.future ? "transparent" : c.n === 0 ? "var(--card2)" : "var(--mode)",
                  opacity: c.n === 0 ? 1 : Math.min(1, 0.3 + c.n * 0.12),
                }} />
            ))}
          </div>
        ))}
      </div>
      <div className="mt-2 flex items-center justify-end gap-1 text-[10px] text-muted">
        Less {[0, 1, 3, 5, 8].map((n) => (
          <span key={n} className="h-[10px] w-[10px] rounded-[3px]" style={{ background: n === 0 ? "var(--card2)" : "var(--mode)", opacity: n === 0 ? 1 : Math.min(1, 0.3 + n * 0.12) }} />
        ))} More
      </div>
    </div>
  );
}
