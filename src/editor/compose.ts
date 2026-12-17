import type { Block } from "../scenario/schema";

type Outcome = "critical" | "extreme" | "hard" | "success" | "failure" | "pushed" | "fumble";
const outcomeKeys: Record<string, Outcome> = {
  대성공: "critical", "극단적 성공": "extreme", "어려운 성공": "hard", 성공: "success", 실패: "failure",
  "밀어붙였다가 실패": "pushed", 대실패: "fumble",
};
const difficulties: Record<string, "hard" | "extreme"> = { 어려움: "hard", 극단: "extreme" };

const quoted = /^(?:([^:："“”]{1,20}?)\s*[:：]\s*)?["“]([^"“”]+)["”]$/;

/** "성공: …" 줄은 결과로, 나머지 줄은 설명으로 나눈다. */
function outcomesOf(lines: string[]) {
  const results: Partial<Record<Outcome, string>> = {};
  const rest: string[] = [];
  let last: Outcome | undefined; // 결과 다음 줄은 그 결과에 이어 붙인다
  for (const line of lines) {
    const [, label, body] = line.match(/^([^:：]{2,10})\s*[:：]\s*(.*)$/) ?? [];
    const key = label && outcomeKeys[label.trim()];
    if (key) {
      results[key] = [results[key], body].filter(Boolean).join("\n"); // "성공:"만 쓰고 다음 줄에 내용을 적기도 한다
      last = key;
    } else if (last) results[last] = [results[last], line].filter(Boolean).join("\n");
    else rest.push(line);
  }
  return { results, text: rest.join("\n") || undefined };
}

// 빈 줄이 없어도 이렇게 시작하는 줄부터는 새 블록이다. 키퍼 메모가 읽어 줄 글에 섞이면 안 된다.
const starter = /^(?:(?:키퍼|메모|키퍼 메모|판정|단서)\s*[:：]|(?:SAN|이성)(?:\s*(?:체크|판정))?\s*[:：]?\s*\d[\dd+-]*\s*\/)/i;

const isOutcome = (line: string) => outcomeKeys[line.match(/^([^:：]{2,10})\s*[:：]/)?.[1].trim() ?? ""] !== undefined;

/** 다음 블록이 시작되기 전에 결과 줄이 더 있는지 */
function outcomeFollows(lines: string[]) {
  const end = lines.findIndex((line) => starter.test(line));
  return lines.slice(0, end < 0 ? undefined : end).some(isOutcome);
}

/** 문단 안에서도 새 블록이 시작되는 줄에서 끊는다. */
function groupsOf(lines: string[]) {
  const groups: string[][] = [];
  for (const [i, line] of lines.entries()) {
    const inCheck = /^(?:판정|SAN|이성)/i.test(groups.at(-1)?.[0] ?? "");
    const said = line.match(quoted); // 판정 결과가 다 나온 뒤에 온 대사는 결과에 섞지 않는다
    if (groups.length === 0 || starter.test(line) || (inCheck && said && !isOutcome(line) && !outcomeFollows(lines.slice(i + 1)))) groups.push([line]);
    else groups.at(-1)?.push(line);
  }
  return groups;
}

/** 판정과 결과 사이, 결과와 결과 사이에 빈 줄이 있어도 한 판정으로 본다. */
function paragraphsOf(source: string) {
  const paragraphs: string[][] = [];
  for (const paragraph of source.replace(/\r\n?/g, "\n").split(/\n\s*\n/)) {
    const lines = paragraph.split("\n").map((line) => line.trim()).filter(Boolean);
    if (lines.length === 0) continue;
    const before = paragraphs.at(-1);
    const inCheck = /^(?:판정|SAN|이성)/i.test((before && groupsOf(before).at(-1)?.[0]) ?? "");
    if (before && inCheck && isOutcome(lines[0])) before.push(...lines);
    else paragraphs.push(lines);
  }
  return paragraphs;
}

/** 줄글을 블록으로 나눈다. 규칙은 편집 화면의 안내에 적혀 있다. */
export function composeBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  const describe = (text: string, newParagraph: boolean) => {
    const last = blocks.at(-1);
    if (last?.type === "description") last.text += (newParagraph ? "\n\n" : "\n") + text;
    else blocks.push({ type: "description", text });
  };

  for (const lines of paragraphsOf(source)) {
    for (const group of groupsOf(lines)) {
      const [first, ...rest] = group;

      const keeper = first.match(/^(?:키퍼|메모|키퍼 메모)\s*[:：]\s*(.*)$/);
      if (keeper) {
        blocks.push({ type: "keeper", text: [keeper[1], ...rest].filter(Boolean).join("\n") });
        continue;
      }
      const skill = first.match(/^판정\s*[:：]\s*(.+?)(?:\s*\((보통|어려움|극단)\))?$/);
      if (skill) {
        const { results, text } = outcomesOf(rest);
        blocks.push({ type: "skillCheck", skill: skill[1], difficulty: difficulties[skill[2]], text, ...results });
        continue;
      }
      const san = first.match(/^(?:SAN|이성)(?:\s*(?:체크|판정))?\s*[:：]?\s*(\d[\dd+-]*\s*\/\s*\d[\dd+-]*)\s*[:：]?\s*(.*)$/i);
      if (san) {
        const { results: { success, failure, ...others }, text } = outcomesOf(rest);
        // 이성 판정에는 성공과 실패 칸만 있어서 다른 결과는 이름째 설명에 남긴다
        const extra = Object.entries(outcomeKeys).flatMap(([label, key]) => (key in others ? [`${label}: ${others[key as keyof typeof others]}`] : []));
        blocks.push({
          type: "sanCheck", cost: san[1].replace(/\s/g, ""), text: [san[2], text, ...extra].filter(Boolean).join("\n") || undefined,
          success, failure,
        });
        continue;
      }
      const clue = first.match(/^단서\s*[:：]\s*(.+)$/);
      if (clue) {
        blocks.push({ type: "clue", title: clue[1], text: rest.join("\n") });
        continue;
      }
      group.forEach((line, i) => {
        const said = line.match(quoted);
        if (said) blocks.push({ type: "dialogue", speaker: said[1]?.trim() || undefined, text: said[2].trim() });
        else describe(line, i === 0);
      });
    }
  }
  return blocks;
}
