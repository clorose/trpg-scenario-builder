export type Difficulty = "regular" | "hard" | "extreme";

/** 보통 난이도는 따로 적지 않는다. */
export const difficultyLabel: Record<Exclude<Difficulty, "regular">, string> = {
  hard: "어려운 성공 이상이어야 성공",
  extreme: "극단적 성공 이상이어야 성공",
};

/** "1d4", "2d6+1", "3" 같은 식의 최솟값·최댓값. 해석할 수 없으면 null. */
export function diceRange(expr: string): { min: number; max: number } | null {
  const text = expr.replace(/\s+/g, "").toLowerCase();
  if (/^\d+$/.test(text)) return { min: Number(text), max: Number(text) };

  const m = text.match(/^(\d*)d(\d+)([+-]\d+)?$/);
  if (!m) return null;
  const count = Number(m[1] || 1);
  const sides = Number(m[2]);
  const bonus = Number(m[3] || 0);
  return { min: Math.max(0, count + bonus), max: Math.max(0, count * sides + bonus) };
}
