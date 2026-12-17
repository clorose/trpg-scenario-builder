import type { Block, Ending, Scenario, SceneData } from "./schema";

export const sceneLabel = (scene: SceneData) => `${scene.number ?? "-"}. ${scene.title || "제목 없는 장면"}`;
export const endingLabel = (ending: Ending) => `엔딩: ${ending.title || "제목 없는 엔딩"}`;

export type Link = { from: string; to: string; label: string };

function linksIn(blocks: Block[], from: string): Link[] {
  return blocks.flatMap((block): Link[] => {
    switch (block.type) {
      case "choice":
        return block.options.flatMap((o) => (o.to ? [{ from, to: o.to, label: o.text }] : []));
      case "clue":
        return block.leadsTo ? [{ from, to: block.leadsTo, label: `단서: ${block.title}` }] : [];
      case "npc":
        return linksIn(block.blocks, from);
      case "branch":
        return block.cases.flatMap((c) => [
          ...(c.to ? [{ from, to: c.to, label: c.when }] : []),
          ...linksIn(c.blocks, from),
        ]);
      default:
        return [];
    }
  });
}

/** 장면에서 다른 장면이나 엔딩으로 가는 모든 연결. 없는 곳을 가리키는 연결은 뺀다. */
export function linksOf(scenario: Scenario): Link[] {
  const places = new Set([...scenario.scenes, ...(scenario.endings ?? [])].map((p) => p.id));
  return scenario.scenes
    .flatMap((scene) => [
      ...linksIn(scene.blocks, scene.id),
      ...(scene.next ? [{ from: scene.id, to: scene.next, label: "" }] : []),
    ])
    .filter((link) => places.has(link.to));
}

/** 지운 장면·엔딩·인물을 가리키던 연결을 없앤다. */
function unlinkBlocks(blocks: Block[], gone: Set<string>): Block[] {
  const keep = (id: string | undefined) => (id && gone.has(id) ? undefined : id);
  return blocks.map((block) => {
    switch (block.type) {
      case "choice":
        return { ...block, options: block.options.map((o) => ({ ...o, to: keep(o.to) })) };
      case "clue":
        return { ...block, leadsTo: keep(block.leadsTo) };
      case "npc":
        return { ...block, character: keep(block.character), blocks: unlinkBlocks(block.blocks, gone) };
      case "branch":
        return {
          ...block,
          cases: block.cases.map((c) => ({ ...c, to: keep(c.to), blocks: unlinkBlocks(c.blocks, gone) })),
        };
      default:
        return block;
    }
  });
}

const idsOf = (s: Scenario) => [...s.scenes, ...(s.endings ?? []), ...(s.characters ?? [])].map((item) => item.id);

export function unlinkRemoved(previous: Scenario, next: Scenario): Scenario {
  const left = new Set(idsOf(next));
  const gone = new Set(idsOf(previous).filter((id) => !left.has(id)));
  if (gone.size === 0) return next;
  // 지운 인물의 이름은 NPC 블록에 남겨 둔다.
  const names = new Map((previous.characters ?? []).filter((c) => gone.has(c.id)).map((c) => [c.id, c]));
  const nameNpcs = (blocks: Block[]): Block[] =>
    blocks.map((block) => {
      if (block.type === "branch") return { ...block, cases: block.cases.map((c) => ({ ...c, blocks: nameNpcs(c.blocks) })) };
      if (block.type !== "npc") return block;
      const from = block.character ? names.get(block.character) : undefined;
      return { ...block, name: block.name || from?.name || "", role: block.role ?? from?.role, blocks: nameNpcs(block.blocks) };
    });
  const clean = (blocks: Block[]) => unlinkBlocks(names.size > 0 ? nameNpcs(blocks) : blocks, gone);
  return {
    ...next,
    background: next.background && clean(next.background),
    characters: next.characters?.map((c) => ({ ...c, blocks: c.blocks && clean(c.blocks) })),
    scenes: next.scenes.map((s) => ({
      ...s,
      blocks: clean(s.blocks),
      next: s.next && gone.has(s.next) ? undefined : s.next,
    })),
    endings: next.endings?.map((e) => ({ ...e, blocks: clean(e.blocks) })),
  };
}

/** 블록을 옮겨 넣을 수 있는 곳: 장면, 엔딩, 그 안의 경우와 NPC */
export type Home = { id: string; label: string; depth: number; place: string; inNpc: boolean };

function homesIn(blocks: Block[], place: string, depth: number, inNpc: boolean, names: Map<string, string>): Home[] {
  return blocks.flatMap((block): Home[] => {
    if (block.type === "npc" && block.id) {
      const name = block.name || names.get(block.character ?? "") || "이름 없는 인물";
      return [{ id: block.id, label: `NPC: ${name}`, depth, place, inNpc: true }, ...homesIn(block.blocks, place, depth + 1, true, names)];
    }
    if (block.type !== "branch") return [];
    return block.cases.flatMap((c) =>
      c.id ? [{ id: c.id, label: `경우: ${c.when || "비어 있음"}`, depth, place, inNpc }, ...homesIn(c.blocks, place, depth + 1, inNpc, names)] : [],
    );
  });
}

export function homesOf({ scenes, endings, characters }: Scenario): Home[] {
  const names = new Map(characters?.map((c) => [c.id, c.name]));
  const all = [...scenes.map((s) => ({ ...s, label: sceneLabel(s) })), ...(endings ?? []).map((e) => ({ ...e, label: endingLabel(e) }))];
  return all.flatMap(({ id, label, blocks }) => [{ id, label, depth: 0, place: id, inNpc: false }, ...homesIn(blocks, id, 1, false, names)]);
}

/** 이 블록이 갈 수 있는 곳. 경우와 NPC는 지금 있는 장면 것만 보여 주고, 자기 안이나 NPC 속 NPC는 뺀다. */
export function homesFor(block: Block, homes: Home[], path: string): Home[] {
  const here = path.split("/");
  const inside = new Set(homesIn([block], "", 0, false, new Map()).map((h) => h.id));
  return homes.filter((h) => (h.depth === 0 || here.includes(h.place)) && !inside.has(h.id) && !(block.type === "npc" && h.inNpc));
}

export function putBlock(scenario: Scenario, homeId: string, block: Block): Scenario {
  const into = <T extends { id?: string; blocks: Block[] }>(home: T): T =>
    home.id === homeId ? { ...home, blocks: [...home.blocks, block] } : { ...home, blocks: inside(home.blocks) };
  const inside = (blocks: Block[]): Block[] =>
    blocks.map((b) => (b.type === "npc" ? into(b) : b.type === "branch" ? { ...b, cases: b.cases.map(into) } : b));
  return { ...scenario, scenes: scenario.scenes.map(into), endings: scenario.endings?.map(into) };
}
