import { charNames } from "../components/EnemyStats";
import { newId } from "../scenario/library";
import type { Block, BlockType, Material } from "../scenario/schema";

/** 입력 폼은 블록 종류별 칸 목록으로 만든다. 블록을 추가하면 여기에 칸을 적으면 된다. */
export type Field =
  | { kind: "text" | "long" | "number" | "place" | "character" | "image"; key: string; label: string; hint?: string; half?: boolean; required?: boolean }
  | { kind: "select"; key: string; label: string; options: [value: string, label: string][]; half?: boolean }
  | { kind: "group"; key: string; label: string; fields: Field[] }
  /** titleKey가 있으면 항목을 접어 두고 그 칸의 글자를 제목으로 보여 준다. */
  | { kind: "list"; key: string; label: string; itemLabel: string; titleKey?: string; fields: Field[]; create: () => Record<string, unknown> }
  /** nested: 인물 안이라 또 인물을 넣을 수 없다. */
  | { kind: "blocks"; key: string; label: string; nested?: boolean };

type Extra = { hint?: string; half?: boolean; required?: boolean };
const text = (key: string, label: string, extra: Extra = {}): Field => ({ kind: "text", key, label, ...extra });
const long = (key: string, label: string, extra: Extra = {}): Field => ({ kind: "long", key, label, ...extra });
const number = (key: string, label: string, hint?: string): Field => ({ kind: "number", key, label, half: true, hint });
const select = (key: string, label: string, options: [string, string][]): Field => ({
  kind: "select", key, label, options, half: true,
});
const req = { required: true };
const half = { half: true };

export const metaFields: Field[] = [
  text("title", "제목", req),
  text("era", "시대와 장소", { ...req, hint: "예: 1920년대 · 아컴" }),
  text("players", "인원", { ...req, half: true, hint: "예: 탐사자 2–4명" }),
  text("length", "플레이 시간", { ...req, half: true, hint: "예: 약 3시간" }),
  long("summary", "한 줄 요약", req),
  text("caution", "미리 알릴 것", { hint: "예: 시체 묘사, 가족의 죽음" }),
  text("genre", "분위기", { ...half, hint: "예: 공포, 탐사" }),
  text("difficulty", "플레이 난이도", half),
  text("keeperDifficulty", "키퍼 난이도", half),
  text("skills", "추천 기능", half),
  text("risk", "탐사자를 잃을 위험", half),
];

export const sceneFields: Field[] = [
  text("title", "장면 제목", req),
  text("part", "때·막", { ...half, hint: "예: 첫날 밤. 같은 말끼리 묶여요." }),
  text("location", "장소", half),
  select("mood", "분위기", [["", "일상"], ["mystery", "미스터리"], ["danger", "위험"], ["success", "해결"]]),
  { kind: "place", key: "next", label: "끝나면 이어지는 곳", half: true },
];

const statFields: Field[] = [
  text("sanCost", "목격 시 SAN", { ...half, hint: "예: 0/1d6" }),
  {
    kind: "group", key: "characteristics", label: "능력치",
    fields: Object.entries(charNames).map(([key, label]) => number(key, label)),
  },
  number("hp", "HP", "비우면 (건강+크기)÷10"),
  number("mp", "MP", "비우면 정신력÷5"),
  number("mov", "이동"),
  number("build", "체구"),
  text("damageBonus", "피해 보너스", half),
  text("armor", "장갑", half),
  {
    kind: "list", key: "attacks", label: "공격", itemLabel: "공격", create: () => ({ name: "" }),
    fields: [text("name", "이름", req), number("chance", "확률 (%)"), text("damage", "피해", half), text("note", "비고")],
  },
  text("skills", "기능", { hint: "예: 듣기 65%, 회피 35%" }),
];
const fightFields: Field[] = [
  long("tactics", "전술"),
  long("flee", "도주 조건"),
  long("scaling", "탐사자 수에 따른 조정"),
];

/** 장면 밖에 적는 것들. 위에서부터 편집 화면에 나오는 순서다. */
export type ScenarioSection = { key: string; label: string; anchor: string; after: boolean; fields: Field[] };

export const scenarioSections: ScenarioSection[] = [
  {
    key: "background", label: "사건의 전말", anchor: "np-background", after: false,
    fields: [{ kind: "blocks", key: "background", label: "무슨 일이 있었나 (키퍼만 봄)" }],
  },
  {
    key: "characters", label: "등장인물", anchor: "np-characters", after: false,
    fields: [
      {
        kind: "list", key: "characters", label: "여러 장면에 나오는 인물은 여기에 한 번만 적고, 장면의 NPC 블록에서 골라요.",
        itemLabel: "인물", titleKey: "name", create: () => ({ id: newId("character"), name: "" }),
        fields: [
          text("name", "이름", req),
          text("role", "역할"),
          { kind: "image", key: "image", label: "그림" },
          long("text", "겉모습과 성격"),
          long("secret", "속셈과 비밀"),
          number("san", "SAN (이성)"),
          ...statFields,
          ...fightFields,
          { kind: "blocks", key: "blocks", label: "대사 예시·주문 등", nested: true },
        ],
      },
    ],
  },
  {
    key: "backstories", label: "탐사자 백스토리", anchor: "np-backstories", after: false,
    fields: [
      {
        kind: "list", key: "backstories", label: "탐사자마다 주는 비밀 설정", itemLabel: "백스토리", titleKey: "title",
        create: () => ({ id: newId("backstory"), title: "" }),
        fields: [
          text("title", "이름", { ...req, hint: "예: 탐사자 1 · 반지의 주인" }),
          text("relation", "다른 탐사자와의 관계"),
          long("text", "플레이어에게 알려 줄 내용"),
          long("secret", "키퍼만 아는 내용"),
        ],
      },
    ],
  },
  {
    key: "endings", label: "엔딩과 보상", anchor: "np-endings", after: true,
    fields: [
      {
        kind: "list", key: "endings", label: "엔딩", itemLabel: "엔딩", titleKey: "title",
        create: () => ({ id: newId("ending"), title: "", blocks: [] }),
        fields: [
          text("title", "제목", req),
          text("condition", "이 엔딩이 되는 조건"),
          select("mood", "분위기", [["", "일상"], ["mystery", "미스터리"], ["danger", "위험"], ["success", "해결"]]),
          { kind: "blocks", key: "blocks", label: "내용" },
        ],
      },
      {
        kind: "list", key: "rewards", label: "보상", itemLabel: "보상", titleKey: "when", create: () => ({ when: "" }),
        fields: [
          text("when", "언제", { ...req, hint: "예: 살아서 마을을 벗어남" }),
          text("san", "SAN 변화", { ...half, hint: "예: +1d6" }),
          text("gain", "얻는 것", half),
        ],
      },
    ],
  },
  {
    key: "notes", label: "작가 노트와 출처", anchor: "np-notes", after: true,
    fields: [long("notes", "작가 노트"), long("credits", "참고한 자료와 출처")],
  },
];

type Def = { label: string; fields: Field[]; create: () => Block };

export const blockDefs: Record<BlockType, Def> = {
  description: {
    label: "묘사",
    create: () => ({ type: "description", text: "" }),
    fields: [
      select("style", "종류", [["", "일반"], ["important", "중요"], ["warning", "경고"], ["revelation", "계시"], ["madness", "광기"]]),
      long("text", "읽어 줄 글", { ...req, hint: "빈 줄로 문단을 나누고, **별표 두 개**로 감싸면 굵게 나와요." }),
    ],
  },
  dialogue: {
    label: "대사",
    create: () => ({ type: "dialogue", text: "" }),
    fields: [
      text("speaker", "말하는 사람", { ...half, hint: "NPC 안에서는 비워도 돼요." }),
      select("emotion", "감정", [
        ["", "없음"], ["nervous", "초조하게"], ["angry", "화를 내며"], ["afraid", "겁에 질려"],
        ["sad", "슬프게"], ["mad", "광기에 차서"], ["whisper", "속삭이며"],
      ]),
      long("text", "대사", req),
    ],
  },
  npc: {
    label: "NPC",
    create: () => ({ type: "npc", id: newId("block"), name: "", blocks: [] }),
    fields: [
      { kind: "character", key: "character", label: "등장인물에서 고르기" },
      text("name", "이름", { ...req, hint: "등장인물을 골랐으면 비워도 돼요." }),
      text("role", "역할", half),
      select("status", "상태", [
        ["", "표시 안 함"], ["calm", "평온"], ["friendly", "우호적"], ["suspicious", "수상함"],
        ["hostile", "적대적"], ["afraid", "겁먹음"], ["dead", "사망"],
      ]),
      { kind: "blocks", key: "blocks", label: "이 인물의 묘사·대사", nested: true },
    ],
  },
  keeper: {
    label: "키퍼 메모",
    create: () => ({ type: "keeper", text: "" }),
    fields: [text("title", "제목"), long("text", "내용", req)],
  },
  skillCheck: {
    label: "기능 판정",
    create: () => ({ type: "skillCheck", skill: "" }),
    fields: [
      text("skill", "기능", req),
      select("difficulty", "난이도", [["", "보통"], ["hard", "어려운 성공 이상"], ["extreme", "극단적 성공 이상"]]),
      text("opposed", "대항하는 상대", { hint: "예: 범의 정신력 110" }),
      long("text", "언제 판정하나"),
      long("critical", "대성공"),
      long("extreme", "극단적 성공"),
      long("hard", "어려운 성공"),
      long("success", "성공하면"),
      long("failure", "실패하면"),
      long("pushed", "밀어붙였다가 실패하면"),
      long("fumble", "대실패"),
    ],
  },
  sanCheck: {
    label: "SAN 체크",
    create: () => ({ type: "sanCheck", cost: "0/1" }),
    fields: [
      text("cost", "SAN 손실 (성공/실패)", { ...req, hint: "예: 1/1d6" }),
      long("text", "무엇을 보고 체크하나"),
      long("success", "성공하면"),
      long("failure", "실패하면"),
    ],
  },
  clue: {
    label: "단서",
    create: () => ({ type: "clue", title: "", text: "" }),
    fields: [
      text("title", "이름", req),
      text("skill", "찾는 기능", half),
      select("difficulty", "난이도", [["", "없음"], ["보통", "보통"], ["어려움", "어려움"], ["극단", "극단"]]),
      long("text", "내용", req),
      long("fallback", "놓쳤을 때 얻는 다른 방법"),
      { kind: "place", key: "leadsTo", label: "이어지는 곳" },
    ],
  },
  choice: {
    label: "선택지",
    create: () => ({ type: "choice", options: [{ text: "" }] }),
    fields: [
      text("prompt", "질문", { hint: "비우면 \"탐사자들은 어떻게 하는가?\"" }),
      {
        kind: "list", key: "options", label: "선택지", itemLabel: "선택지", create: () => ({ text: "" }),
        fields: [
          text("text", "행동", req),
          { kind: "place", key: "to", label: "이동할 곳", half: true },
          text("skill", "필요 기능", half),
          text("note", "메모"),
        ],
      },
    ],
  },
  branch: {
    label: "상황별 전개",
    create: () => ({ type: "branch", cases: [{ id: newId("block"), when: "", blocks: [] }] }),
    fields: [
      text("title", "무엇에 따라 갈리나", { hint: "예: 누구 편을 드는가" }),
      {
        kind: "list", key: "cases", label: "경우마다 판정, 대사, 몬스터를 따로 넣어요.", itemLabel: "경우", titleKey: "when",
        create: () => ({ id: newId("block"), when: "", blocks: [] }),
        fields: [
          text("when", "이럴 때", { ...req, hint: "예: 홍의 말을 믿는다" }),
          { kind: "blocks", key: "blocks", label: "벌어지는 일" },
          { kind: "place", key: "to", label: "이어지는 곳" },
        ],
      },
    ],
  },
  timeline: {
    label: "시간 사건",
    create: () => ({ type: "timeline", time: "", text: "" }),
    fields: [
      text("time", "시각", { ...req, half: true, hint: "예: 오후 8:00" }),
      select("importance", "중요도", [["", "보통"], ["important", "중요"], ["critical", "결정적"]]),
      long("text", "일어나는 일", req),
    ],
  },
  item: {
    label: "아이템",
    create: () => ({ type: "item", name: "" }),
    fields: [text("name", "이름", req), text("kind", "종류"), long("text", "설명"), text("effect", "효과")],
  },
  handout: {
    label: "배포 자료",
    create: () => ({ type: "handout", title: "", text: "" }),
    fields: [text("title", "제목", req), long("text", "내용", req), { kind: "image", key: "image", label: "그림" }],
  },
  image: {
    label: "그림",
    create: () => ({ type: "image" }),
    fields: [{ kind: "image", key: "image", label: "그림" }, text("caption", "설명")],
  },
  enemy: {
    label: "몬스터",
    create: () => ({ type: "enemy", name: "" }),
    fields: [
      text("name", "이름", req),
      number("count", "개체 수"),
      ...statFields,
      long("text", "특수능력"),
      ...fightFields,
    ],
  },
  spell: {
    label: "마법",
    create: () => ({ type: "spell", name: "" }),
    fields: [
      text("name", "이름", req),
      text("cost", "비용", { ...half, hint: "예: 마력 3" }),
      text("castingTime", "시전 시간", { ...half, hint: "예: 1라운드" }),
      long("text", "효과"),
    ],
  },
  tome: {
    label: "마도서",
    create: () => ({ type: "tome", name: "" }),
    fields: [
      text("name", "이름", req),
      text("language", "언어", half),
      text("readingTime", "읽는 시간", half),
      text("sanCost", "SAN 손실", half),
      text("mythos", "크툴루 신화", { ...half, hint: "예: +2" }),
      text("spells", "담긴 마법"),
      long("text", "설명"),
    ],
  },
};

export const materialTypes = ["enemy", "spell", "tome"] as const;

export function isMaterial(block: Block): block is Material {
  return (materialTypes as readonly string[]).includes(block.type);
}

/** 접힌 블록에 보여 줄 한 줄 */
export function summaryOf(block: Block): string {
  switch (block.type) {
    case "npc":
    case "item":
    case "enemy":
    case "spell":
    case "tome":
      return block.name;
    case "skillCheck":
      return block.skill;
    case "sanCheck":
      return [block.cost, block.text].filter(Boolean).join(" · ");
    case "clue":
    case "handout":
      return block.title;
    case "choice":
      return block.options.map((o) => o.text).filter(Boolean).join(" / ");
    case "branch":
      return block.title || block.cases.map((c) => c.when).filter(Boolean).join(" / ");
    case "image":
      return block.caption ?? (block.image ? "설명 없는 그림" : "");
    case "timeline":
      return [block.time, block.text].filter(Boolean).join(" · ");
    default:
      return block.text;
  }
}
