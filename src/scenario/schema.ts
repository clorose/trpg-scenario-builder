import { z } from "zod";

z.config(z.locales.ko());

/** 지원하는 룰. 룰을 추가하면 여기와 sample/<id>/ 폴더에 넣는다. */
export const systemLabel = { coc7: "크툴루의 부름 7판" } as const;

// 글 칸은 순수한 글자다. 빈 줄은 문단을 나누고 **굵게**만 지원한다. HTML이나 코드는 실행되지 않는다.
const text = z.string();
const opt = z.string().optional();

/** 그림은 파일 안에 함께 담는다. 바깥 주소는 받지 않는다. */
const picture = z
  .string()
  .regex(/^data:image\/(png|jpeg|webp|gif);base64,[A-Za-z0-9+/=]+$/, "파일 안에 담긴 그림이 아님")
  .optional();

const description = z.object({
  type: z.literal("description"),
  style: z.enum(["normal", "important", "warning", "revelation", "madness"]).optional(),
  text,
});
const timeline = z.object({
  type: z.literal("timeline"),
  time: z.string(),
  importance: z.enum(["normal", "important", "critical"]).optional(),
  text,
});
const dialogue = z.object({
  type: z.literal("dialogue"),
  speaker: opt,
  emotion: z.enum(["neutral", "nervous", "angry", "afraid", "sad", "mad", "whisper"]).optional(),
  text,
});
const sanCheck = z.object({ type: z.literal("sanCheck"), cost: z.string(), text: opt, success: opt, failure: opt });
const skillCheck = z.object({
  type: z.literal("skillCheck"),
  skill: z.string(),
  difficulty: z.enum(["regular", "hard", "extreme"]).optional(),
  opposed: opt,
  text: opt,
  critical: opt,
  extreme: opt,
  hard: opt,
  success: opt,
  failure: opt,
  pushed: opt,
  fumble: opt,
});
const choice = z.object({
  type: z.literal("choice"),
  prompt: opt,
  options: z.array(z.object({ text, skill: opt, to: opt, note: opt })),
});
const keeper = z.object({ type: z.literal("keeper"), title: opt, text });
const clue = z.object({
  type: z.literal("clue"),
  title: z.string(),
  skill: opt,
  difficulty: opt,
  leadsTo: opt,
  text,
  fallback: opt,
});
const item = z.object({ type: z.literal("item"), name: z.string(), kind: opt, effect: opt, text: opt });
const handout = z.object({ type: z.literal("handout"), title: z.string(), text, image: picture });
const image = z.object({ type: z.literal("image"), image: picture, caption: opt });
const num = z.number().optional();
/** 몬스터와 등장인물이 같이 쓰는 수치 */
const stats = {
  sanCost: opt,
  characteristics: z
    .object({ STR: num, CON: num, SIZ: num, DEX: num, INT: num, POW: num, APP: num, EDU: num })
    .optional(),
  hp: num,
  mp: num,
  mov: num,
  build: num,
  damageBonus: opt,
  armor: opt,
  attacks: z
    .array(z.object({ name: z.string(), chance: num, damage: opt, note: opt }))
    .optional(),
  skills: opt,
  tactics: opt,
  flee: opt,
  scaling: opt,
};
const enemy = z.object({ type: z.literal("enemy"), name: z.string(), count: num, text: opt, ...stats });

const spell = z.object({
  type: z.literal("spell"),
  name: z.string(),
  cost: opt,
  castingTime: opt,
  text: opt,
});
const tome = z.object({
  type: z.literal("tome"),
  name: z.string(),
  language: opt,
  readingTime: opt,
  sanCost: opt,
  mythos: opt,
  spells: opt,
  text: opt,
});

const leafBlocks = [
  description, timeline, dialogue, sanCheck, skillCheck, choice, keeper, clue, item, handout, image, enemy, spell, tome,
] as const;

type LeafBlock = z.infer<(typeof leafBlocks)[number]>;
export type NpcBlock = {
  type: "npc";
  id?: string; // 안에 쓰던 글을 순서와 상관없이 찾으려고 편집 화면이 붙인다. 경우(cases)의 id도 같다
  character?: string; // 등장인물 id. 있으면 이름과 역할을 거기서 가져온다
  name: string;
  role?: string;
  status?: "calm" | "friendly" | "suspicious" | "hostile" | "afraid" | "dead";
  blocks: Block[];
};
/** 상황별 전개. 경우마다 안에 블록을 넣는다. */
export type BranchBlock = { type: "branch"; title?: string; cases: { id?: string; when: string; blocks: Block[]; to?: string }[] };
export type Block = LeafBlock | NpcBlock | BranchBlock;
export type BlockType = Block["type"];

const blocks: z.ZodType<Block[]> = z.lazy(() => z.array(block));
const npc = z.object({
  type: z.literal("npc"),
  id: opt,
  character: opt,
  name: z.string(),
  role: opt,
  status: z.enum(["calm", "friendly", "suspicious", "hostile", "afraid", "dead"]).optional(),
  blocks,
});
const branch = z.object({
  type: z.literal("branch"),
  title: opt,
  cases: z.array(z.object({ id: opt, when: z.string(), blocks, to: opt })),
});
const block: z.ZodType<Block> = z.discriminatedUnion("type", [...leafBlocks, npc, branch]);

const mood = z.enum(["normal", "mystery", "danger", "success"]).optional();

const scene = z.object({
  id: z.string().min(1),
  number: num,
  title: z.string(),
  part: opt, // 때·막. 같은 값이 이어지면 한 묶음으로 보여 준다
  location: opt,
  mood,
  blocks,
  next: opt, // 이 장면이 끝나면 이어지는 곳
});

const character = z.object({
  id: z.string().min(1),
  name: z.string(),
  role: opt,
  image: picture,
  text: opt, // 겉모습과 성격
  secret: opt, // 속셈과 비밀
  san: num,
  ...stats,
  blocks: blocks.optional(), // 대사 예시, 주문 등
});

const backstory = z.object({
  id: z.string().min(1),
  title: z.string(),
  relation: opt,
  text: opt, // 플레이어에게 알려 줄 내용
  secret: opt, // 키퍼만 아는 내용
});

const ending = z.object({ id: z.string().min(1), title: z.string(), condition: opt, mood, blocks });
const reward = z.object({ when: z.string(), san: opt, gain: opt });

/** 장면과 엔딩은 이동할 곳으로, 인물은 NPC 블록에서 id로 가리키므로 겹치면 안 된다. */
function checkIds(groups: [path: string, items: { id: string }[] | undefined][], ctx: z.RefinementCtx) {
  const seen = new Set<string>();
  for (const [path, items] of groups) {
    items?.forEach(({ id }, i) => {
      if (seen.has(id)) ctx.addIssue({ code: "custom", path: [path, i, "id"], message: `id "${id}"가 중복됨` });
      seen.add(id);
    });
  }
}

export const scenarioSchema = z
  .object({
    format: z.literal("trpg-scenario"),
    version: z.literal(1),
    system: z.enum(["coc7"]),
    meta: z.object({
      title: z.string(), // 쓰는 중에는 비어 있을 수 있다
      era: z.string(),
      players: z.string(),
      length: z.string(),
      summary: z.string(),
      genre: opt,
      difficulty: opt,
      keeperDifficulty: opt,
      skills: opt,
      risk: opt,
      caution: opt,
    }),
    background: blocks.optional(), // 사건의 전말
    characters: z.array(character).optional(),
    backstories: z.array(backstory).optional(),
    scenes: z.array(scene),
    endings: z.array(ending).optional(),
    rewards: z.array(reward).optional(),
    notes: opt, // 작가 노트
    credits: opt, // 참고한 자료와 출처
  })
  .superRefine((s, ctx) => {
    checkIds([["scenes", s.scenes], ["endings", s.endings]], ctx);
    checkIds([["characters", s.characters]], ctx);
    checkIds([["backstories", s.backstories]], ctx);
  });

export type Scenario = z.infer<typeof scenarioSchema>;
export type SceneData = Scenario["scenes"][number];
export type Character = z.infer<typeof character>;
export type Ending = z.infer<typeof ending>;

/** 내 자료: 여러 시나리오에서 꺼내 쓰는 몬스터·마법·마도서 */
const material = z.discriminatedUnion("type", [enemy, spell, tome]);
export type Material = z.infer<typeof material>;
const materialsFile = z.object({ format: z.literal("trpg-materials"), version: z.literal(1), items: z.array(material) });

const placeNames: Record<string, string> = {
  meta: "시나리오 정보", background: "사건의 전말", characters: "등장인물", backstories: "백스토리", scenes: "장면",
  endings: "엔딩", rewards: "보상", notes: "작가 노트", credits: "출처", blocks: "블록", cases: "경우", items: "내 자료",
};

/** 어디가 틀렸는지 화면에 보이는 이름으로 적는다. 예: 장면 4번째, 블록 2번째 */
function placeOf(path: PropertyKey[]) {
  const places: string[] = [];
  for (const part of path) {
    if (typeof part === "number" && places.length > 0) places[places.length - 1] += ` ${part + 1}번째`;
    else if (placeNames[String(part)]) places.push(placeNames[String(part)]);
  }
  return places.join(", ") || "파일 첫 부분";
}

function parseFile<T>(schema: z.ZodType<T>, format: string, label: string, source: string): T {
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    throw new Error("이 프로그램에서 내보낸 파일이 아니거나 내용이 깨졌습니다.");
  }
  if (typeof data !== "object" || data === null || (data as { format?: unknown }).format !== format) {
    throw new Error(`이 프로그램의 ${label} 파일이 아닙니다.`);
  }
  const result = schema.safeParse(data);
  if (!result.success) {
    const { path, message } = result.error.issues[0];
    throw new Error(`${label} 파일의 ${placeOf(path)}에 잘못된 값이 있습니다. (${message})`);
  }
  return result.data;
}

/** 파일 내용을 읽는다. 형식이 틀리면 사람이 읽을 수 있는 메시지로 던진다. */
export const parseScenario = (source: string) => parseFile(scenarioSchema, "trpg-scenario", "시나리오", source);
export const parseMaterials = (source: string) => parseFile(materialsFile, "trpg-materials", "내 자료", source).items;
