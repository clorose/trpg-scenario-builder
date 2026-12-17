import type { Block, Scenario } from "./schema";

export type Found = { place: string; block?: number; label: string; snippet: string };

// 사람이 쓴 글이 아닌 칸
const skipped = new Set(["type", "id", "image", "character", "to", "leadsTo", "next", "style", "emotion", "importance", "status", "mood", "difficulty"]);

function textsIn(value: unknown): string[] {
  if (typeof value === "string" || typeof value === "number") return [String(value)];
  if (Array.isArray(value)) return value.flatMap(textsIn);
  if (value && typeof value === "object") {
    return Object.entries(value).flatMap(([key, v]) => (skipped.has(key) ? [] : textsIn(v)));
  }
  return [];
}

function snippetOf(value: unknown, query: string): string | null {
  for (const raw of textsIn(value)) {
    const text = raw.replaceAll("**", "").replace(/\s+/g, " ");
    const at = text.toLowerCase().indexOf(query);
    if (at < 0) continue;
    const from = Math.max(0, at - 18);
    return `${from > 0 ? "…" : ""}${text.slice(from, at + query.length + 40)}${text.length > at + query.length + 40 ? "…" : ""}`;
  }
  return null;
}

/** 제목뿐 아니라 본문, 대사, 판정 결과, 키퍼 메모까지 찾는다. */
export function searchScenario(scenario: Scenario, input: string): Found[] {
  const query = input.trim().toLowerCase();
  if (!query) return [];
  const found: Found[] = [];
  const inBlocks = (place: string, label: string, blocks: Block[] | undefined) =>
    blocks?.forEach((b, block) => {
      const snippet = snippetOf(b, query);
      if (snippet) found.push({ place, block, label, snippet });
    });
  const inItems = (label: string, items: { id: string }[] | undefined) =>
    items?.forEach((item) => {
      const snippet = snippetOf(item, query);
      if (snippet) found.push({ place: item.id, label, snippet });
    });

  inBlocks("np-background", "사건의 전말", scenario.background);
  inItems("등장인물", scenario.characters);
  inItems("백스토리", scenario.backstories);
  for (const { id, number, title, location, part, blocks } of scenario.scenes) {
    const label = `장면 ${number ?? ""} · ${title}`;
    const own = snippetOf([`장면 ${number}`, title, location, part], query);
    if (own) found.push({ place: id, label, snippet: own });
    inBlocks(id, label, blocks);
  }
  inItems("엔딩", scenario.endings);
  const rest = snippetOf([scenario.rewards, scenario.notes, scenario.credits], query);
  if (rest) found.push({ place: scenario.rewards && snippetOf(scenario.rewards, query) ? "np-endings" : "np-notes", label: "엔딩과 보상 · 노트", snippet: rest });
  return found;
}
