/** Total XP needed to reach `level` (level 1 = 0 XP). 1 XP ≈ 1 focus minute. */
export const xpForLevel = (level: number) => 50 * (level - 1) ** 2;

export function levelInfo(xp: number) {
  const level = Math.floor(Math.sqrt(Math.max(0, xp) / 50)) + 1;
  const floor = xpForLevel(level);
  const next = xpForLevel(level + 1);
  return { level, xp, into: xp - floor, span: next - floor, pct: (xp - floor) / (next - floor), next };
}

const TITLES = ["Seedling", "Sprout", "Apprentice", "Scholar", "Focused", "Disciplined", "Deep Worker", "Sage", "Master", "Grandmaster"];
export const levelTitle = (level: number) => TITLES[Math.min(TITLES.length - 1, Math.floor((level - 1) / 3))];
