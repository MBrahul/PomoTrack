export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** Current and longest streak from a set of YYYY-MM-DD days that had ≥1 completed pomodoro. */
export function streaks(days: Set<string>) {
  let current = 0;
  const d = new Date();
  if (!days.has(dayKey(d))) d.setDate(d.getDate() - 1);
  while (days.has(dayKey(d))) { current++; d.setDate(d.getDate() - 1); }
  let longest = 0, run = 0;
  const c = new Date(); c.setDate(c.getDate() - 370);
  for (let i = 0; i <= 370; i++) {
    if (days.has(dayKey(c))) { run++; longest = Math.max(longest, run); } else run = 0;
    c.setDate(c.getDate() + 1);
  }
  return { current, longest };
}
