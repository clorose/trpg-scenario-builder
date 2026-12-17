import { createContext, useContext, useRef, type ReactNode } from "react";
import { EnemyStats, Figure } from "../components";
import { Blocks, rich } from "./Blocks";
import type { Character, Scenario } from "./schema";

/** 수치가 하나라도 적혀 있는지 */
function hasStats(c: Character) {
  const { san, sanCost, characteristics, hp, mp, mov, build, damageBonus, armor, attacks, skills, tactics, flee, scaling } = c;
  return (
    [san, sanCost, hp, mp, mov, build, damageBonus, armor, skills, tactics, flee, scaling].some((v) => v !== undefined) ||
    Boolean(attacks?.length) ||
    Object.values(characteristics ?? {}).some((v) => v !== undefined)
  );
}

export function CharacterStats({ character, bare }: { character: Character; bare?: boolean }) {
  if (!hasStats(character)) return null;
  const { id: _id, role: _role, image: _image, text: _text, secret: _secret, blocks: _blocks, tactics, flee, scaling, ...stats } = character;
  return (
    <EnemyStats {...stats} name={character.name || "이름 없는 인물"} person bare={bare} tactics={rich(tactics)} flee={rich(flee)} scaling={rich(scaling)} />
  );
}

/** 편집 화면에서는 쓰는 내용이 바로 보이게 항목을 펼쳐 둔다. */
export const EntriesOpenContext = createContext(false);

function Section({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <details id={id} className="np-extra np-fold" open>
      <summary className="np-extra-title">
        <h2 tabIndex={-1}>{title}</h2>
      </summary>
      {children}
    </details>
  );
}

/** 접었다 펼치는 항목 하나: 인물, 백스토리, 엔딩 */
function Entry({ id, title, sub, mood, children }: { id: string; title: string; sub?: string; mood?: string; children: ReactNode }) {
  return (
    <details id={id} className={`np-entry np-fold${mood ? ` np-entry--${mood}` : ""}`} open={useContext(EntriesOpenContext)}>
      <summary>
        <h3 className="np-entry-title" tabIndex={-1}>
          {title}
          {sub && <span className="np-entry-sub">{sub}</span>}
        </h3>
      </summary>
      <div className="np-entry-body">{children}</div>
    </details>
  );
}

function Entries({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const setAll = (open: boolean) => ref.current?.querySelectorAll<HTMLDetailsElement>("details.np-entry").forEach((d) => (d.open = open));
  return (
    <div ref={ref}>
      <div className="np-actions np-fold-all">
        <button type="button" className="np-action" onClick={() => setAll(true)}>모두 펼치기</button>
        <button type="button" className="np-action" onClick={() => setAll(false)}>모두 접기</button>
      </div>
      {children}
    </div>
  );
}

function Labeled({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="np-fact">
      <span className="np-fact-label">{label}</span>
      <div>{children}</div>
    </div>
  );
}

type Extra = { id: string; title: string; render: () => ReactNode };

/** 장면 앞에 싣는 것: 전말, 등장인물, 백스토리 */
export function frontSections({ background, characters, backstories }: Scenario): Extra[] {
  const list: Extra[] = [];
  if (background?.length) list.push({ id: "np-background", title: "사건의 전말", render: () => <div className="np-article-body"><Blocks blocks={background} /></div> });
  if (characters?.length) {
    list.push({
      id: "np-characters",
      title: "등장인물",
      render: () => <Entries>
        {characters.map((c) => (
          <Entry key={c.id} id={c.id} title={c.name || "이름 없는 인물"} sub={c.role}>
            <Figure src={c.image} caption={c.name} />
            {c.text && rich(c.text)}
            {c.secret && <Labeled label="속셈과 비밀">{rich(c.secret)}</Labeled>}
            <CharacterStats character={c} bare />
            {c.blocks && c.blocks.length > 0 && <div className="np-article-body"><Blocks blocks={c.blocks} /></div>}
          </Entry>
        ))}
      </Entries>,
    });
  }
  if (backstories?.length) {
    list.push({
      id: "np-backstories",
      title: "탐사자 백스토리",
      render: () => <Entries>
        {backstories.map((b) => (
          <Entry key={b.id} id={b.id} title={b.title || "이름 없는 백스토리"}>
            {b.relation && <Labeled label="관계">{rich(b.relation)}</Labeled>}
            {b.text && <Labeled label="플레이어에게">{rich(b.text)}</Labeled>}
            {b.secret && <Labeled label="키퍼만">{rich(b.secret)}</Labeled>}
          </Entry>
        ))}
      </Entries>,
    });
  }
  return list;
}

/** 장면 뒤에 싣는 것: 엔딩과 보상, 작가 노트 */
export function backSections({ endings, rewards, notes, credits }: Scenario): Extra[] {
  const list: Extra[] = [];
  if (endings?.length || rewards?.length) {
    list.push({
      id: "np-endings",
      title: "엔딩과 보상",
      render: () => (
        <>
          {endings?.map((e) => (
            <Entry key={e.id} id={e.id} title={e.title || "제목 없는 엔딩"} mood={e.mood ?? "normal"}>
              {e.condition && <Labeled label="조건">{rich(e.condition)}</Labeled>}
              <div className="np-article-body"><Blocks blocks={e.blocks} /></div>
            </Entry>
          ))}
          {rewards && rewards.length > 0 && (
            <div className="np-entry">
              <h3 className="np-entry-title">보상</h3>
              <ul className="np-rewards">
                {rewards.map((r, i) => (
                  <li key={i}>
                    <span>{r.when || "조건 없음"}</span>
                    <strong>{[r.san && `SAN ${r.san}`, r.gain].filter(Boolean).join(" · ")}</strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </>
      ),
    });
  }
  if (notes || credits) {
    list.push({
      id: "np-notes",
      title: "작가 노트와 출처",
      render: () => (
        <>
          {rich(notes)}
          {credits && <Labeled label="출처">{rich(credits)}</Labeled>}
        </>
      ),
    });
  }
  return list;
}

export function ExtraSections({ sections }: { sections: Extra[] }) {
  return sections.map(({ id, title, render }) => <Section key={id} id={id} title={title}>{render()}</Section>);
}
