import { createContext, Fragment, useContext, type ReactNode } from "react";
import {
  Branch, Choice, Clue, Description, Dialogue, EnemyStats, Figure, Handout, Item, KeeperInfo, NPCSection, SanCheck, Scene,
  SkillCheck, Spell, TimelineEvent, Tome,
} from "../components";
import { CharacterStats } from "./Extras";
import type { Block, Character, NpcBlock, Scenario } from "./schema";

export const CharactersContext = createContext<ReadonlyMap<string, Character>>(new Map());

/** 빈 줄로 문단을 나누고 **굵게**를 표시한다. */
export function rich(text: string): ReactNode;
export function rich(text: string | undefined): ReactNode | undefined;
export function rich(text: string | undefined) {
  if (!text) return undefined;
  return text.split(/\n\s*\n/).map((paragraph, i) => (
    <p key={i} className="np-text">
      {paragraph.split(/\*\*(.+?)\*\*/).map((part, j) => (j % 2 ? <strong key={j}>{part}</strong> : part))}
    </p>
  ));
}

function NpcView({ block }: { block: NpcBlock }) {
  const character = useContext(CharactersContext).get(block.character ?? "");
  return (
    <NPCSection
      name={block.name || character?.name || "이름 없는 인물"}
      role={block.role ?? character?.role}
      status={block.status}
      infoId={character?.id}
      stats={character && (
        <>
          <CharacterStats character={character} />
          {character.blocks && character.blocks.length > 0 && (
            <details className="np-npc-more">
              <summary>인물 정보에 적은 주문·대사·메모</summary>
              <Blocks blocks={character.blocks} />
            </details>
          )}
        </>
      )}
    >
      <Blocks blocks={block.blocks} />
    </NPCSection>
  );
}

const outcomes = [
  ["critical", "대성공", true],
  ["extreme", "극단적 성공", true, "자기 수치의 1/5 이하"],
  ["hard", "어려운 성공", true, "자기 수치의 절반 이하"],
  ["success", "성공", true],
  ["failure", "실패", false],
  ["pushed", "밀어붙였다가 실패", false],
  ["fumble", "대실패", false],
] as const;

/** 적힌 결과만 좋은 순서로. 이어진 결과의 내용이 같으면 "성공 · 실패"처럼 한 줄로 묶는다. */
function resultsOf(block: Extract<Block, { type: "skillCheck" }>) {
  const rows: { label: string; hint?: string; good: boolean; text: string }[] = [];
  for (const [key, label, good, hint] of outcomes) {
    const text = block[key];
    const last = rows.at(-1);
    if (!text) continue;
    if (last?.text === text) Object.assign(last, { label: `${last.label} · ${label}`, hint: undefined, good: last.good && good });
    else rows.push({ label, hint, good, text });
  }
  return rows.map(({ text, ...row }) => ({ ...row, body: rich(text) }));
}

/** open: 접히는 블록을 펼친 채로 보여준다. */
export function BlockView({ block, open }: { block: Block; open?: boolean }) {
  switch (block.type) {
    case "description":
      return <Description type={block.style}>{rich(block.text)}</Description>;
    case "timeline":
      return <TimelineEvent time={block.time} importance={block.importance}>{rich(block.text)}</TimelineEvent>;
    case "npc":
      return <NpcView block={block} />;
    case "branch":
      return (
        <Branch
          title={block.title}
          cases={block.cases.map(({ blocks, ...rest }) => ({ ...rest, children: <Blocks blocks={blocks} /> }))}
        />
      );
    case "image":
      return block.image ? <Figure src={block.image} caption={block.caption} /> : <div hidden />; // 미리보기에서 블록 순서를 맞추려고 자리를 남긴다
    case "dialogue":
      return <Dialogue speaker={block.speaker} emotion={block.emotion}>{rich(block.text)}</Dialogue>;
    case "sanCheck":
      return (
        <SanCheck cost={block.cost} success={rich(block.success)} failure={rich(block.failure)}>
          {rich(block.text)}
        </SanCheck>
      );
    case "skillCheck":
      return (
        <SkillCheck
          skill={block.skill}
          difficulty={block.difficulty}
          opposed={block.opposed}
          results={resultsOf(block)}
        >
          {rich(block.text)}
        </SkillCheck>
      );
    case "choice":
      return <Choice prompt={block.prompt} options={block.options} />;
    case "keeper":
      return <KeeperInfo title={block.title}>{rich(block.text)}</KeeperInfo>;
    case "clue": {
      const { type: _, text, fallback, ...props } = block;
      return <Clue {...props} fallback={rich(fallback)}>{rich(text)}</Clue>;
    }
    case "item":
      return <Item name={block.name} type={block.kind} effect={block.effect}>{rich(block.text)}</Item>;
    case "handout":
      return <Handout title={block.title} image={block.image} plainText={block.text}>{rich(block.text)}</Handout>;
    case "enemy": {
      const { type: _, text, tactics, flee, scaling, ...props } = block;
      return <EnemyStats {...props} open={open} tactics={rich(tactics)} flee={rich(flee)} scaling={rich(scaling)}>{rich(text)}</EnemyStats>;
    }
    case "spell":
      return <Spell name={block.name} cost={block.cost} castingTime={block.castingTime}>{rich(block.text)}</Spell>;
    case "tome": {
      const { type: _, text, ...props } = block;
      return <Tome {...props}>{rich(text)}</Tome>;
    }
  }
}

export function Blocks({ blocks }: { blocks: Block[] }) {
  return blocks.map((block, i) => <BlockView key={i} block={block} />);
}

export function ScenarioScenes({ scenario }: { scenario: Scenario }) {
  return scenario.scenes.map(({ blocks, part, next, ...scene }, i) => (
    <Fragment key={scene.id}>
      {part && part !== scenario.scenes[i - 1]?.part && <h2 className="np-part">{part}</h2>}
      <Scene {...scene} next={next} title={scene.title || "제목 없는 장면"}>
        <Blocks blocks={blocks} />
      </Scene>
    </Fragment>
  ));
}
