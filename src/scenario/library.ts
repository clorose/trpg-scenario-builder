import { parseMaterials, parseScenario, scenarioSchema, type Block, type Material, type Scenario } from "./schema";

export type Entry = { id: string; scenario: Scenario };

const publicFiles = import.meta.glob<string>(["/sample/**/*.json", "!/sample/private/**"], {
  eager: true,
  query: "?raw",
  import: "default",
});
/** id는 sample/ 아래 경로. 예: coc7/abandoned-library */
const publicSamples: Entry[] = Object.entries(publicFiles).map(([path, source]) => ({
  id: path.replace(/^\/sample\//, "").replace(/\.json$/, ""),
  scenario: parseScenario(source),
}));

/** sample/private/의 시나리오까지 더한 샘플 (scenarioFiles.ts) */
export async function loadSamples(): Promise<Entry[]> {
  if (!import.meta.env.DEV) return publicSamples;
  const files: { name: string; source: string }[] = await (await fetch("/__scenarios")).json();
  const privateSamples = files.flatMap(({ name, source }) => {
    try {
      return [{ id: `private/${name}`, scenario: parseScenario(source) }];
    } catch (error) {
      console.error(`파일을 읽지 못함: ${name}`, error);
      return [];
    }
  });
  return [...publicSamples, ...privateSamples];
}

// 그림이 들어가면 커지므로 시나리오는 IndexedDB에 둔다. 하나씩 따로 저장해서 하나가 깨져도 나머지는 열린다.
const STORE = "scenarios";
// 창을 닫는 순간 미처 저장하지 못한 시나리오를 잠시 두는 곳. 다음에 열 때 옮긴다.
const PENDING = "trpg-scenario:";

const database = new Promise<IDBDatabase>((resolve, reject) => {
  const request = indexedDB.open("trpg-scenario-builder", 1);
  request.onupgradeneeded = () => request.result.createObjectStore(STORE);
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error);
});
database.catch(() => {}); // 실패는 저장하거나 읽을 때 알린다

let opened: IDBDatabase | undefined;
void database.then((db) => (opened = db), () => {});

function run<T>(db: IDBDatabase, mode: IDBTransactionMode, work: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE, mode);
    const request = work(tx.objectStore(STORE));
    tx.oncomplete = () => resolve(request.result);
    tx.onerror = tx.onabort = () => reject(tx.error ?? request.error);
  });
}

// 지운 시나리오도 같은 곳에 남긴다. 이름은 trash:<지운 때>:<원래 id>
const TRASH = "trash:";
export type Removed = { key: string; at: number; id: string; scenario: Scenario };

export async function loadRemoved(): Promise<Removed[]> {
  const db = await database;
  const [keys, values] = await Promise.all([
    run(db, "readonly", (s) => s.getAllKeys()),
    run(db, "readonly", (s) => s.getAll()),
  ]);
  const removed: Removed[] = [];
  keys.forEach((key, i) => {
    const [, at, id] = String(key).match(/^trash:(\d+):(.+)$/) ?? [];
    const result = id ? scenarioSchema.safeParse(values[i]) : undefined;
    if (result?.success) removed.push({ key: String(key), at: Number(at), id, scenario: result.data });
  });
  return removed.sort((a, b) => b.at - a.at);
}

export async function restoreRemoved({ key, id, scenario }: Removed) {
  const taken = (await loadMine()).some((e) => e.id === id);
  await addMine(scenario, taken ? undefined : id); // 같은 자리에 다른 시나리오가 있으면 덮어쓰지 않는다
  await forgetRemoved(key);
}

/** 지운 목록에서도 완전히 없앤다. */
export async function forgetRemoved(key: string) {
  await run(await database, "readwrite", (s) => s.delete(key));
}

/** 저장돼 있지만 읽지 못한 시나리오 수. 지우지 않고 그대로 둔다. */
export let unreadable = 0;

export async function loadMine(): Promise<Entry[]> {
  const db = await database;
  const stuck = new Map<string, unknown>(); // 옮기지 못한 글. 저장된 옛 글 대신 보여 준다
  for (const key of Object.keys(localStorage)) {
    if (!key.startsWith(PENDING)) continue;
    const id = key.slice(PENDING.length);
    let pending: unknown;
    try {
      pending = JSON.parse(localStorage.getItem(key) ?? "");
      await saveMine(id, pending as Scenario);
    } catch (error) {
      if (scenarioSchema.safeParse(pending).success) stuck.set(id, pending);
      console.error(`닫을 때 남긴 시나리오를 옮기지 못함: ${key}`, error);
    }
  }
  const [ids, values] = await Promise.all([
    run(db, "readonly", (s) => s.getAllKeys()),
    run(db, "readonly", (s) => s.getAll()),
  ]);
  const entries: Entry[] = [];
  let failed = 0;
  const all = new Map<string, unknown>([...ids.map((id, i): [string, unknown] => [String(id), values[i]]), ...stuck]);
  all.forEach((value, id) => {
    if (id.startsWith(TRASH)) return;
    const result = scenarioSchema.safeParse(value);
    if (result.success) entries.push({ id, scenario: result.data });
    else {
      failed += 1;
      console.error(`저장된 시나리오를 읽지 못함: ${id}`, result.error);
    }
  });
  unreadable = failed;
  return entries.sort((a, b) => a.scenario.meta.title.localeCompare(b.scenario.meta.title, "ko"));
}

/** 창이 닫힐 때 부른다. 그림이 많아 다 못 담으면 saveMine에 맡긴다. */
export function keepPending(id: string, scenario: Scenario) {
  try {
    localStorage.setItem(PENDING + id, JSON.stringify(scenario));
  } catch {
    // saveMine이 같이 저장한다
  }
}

/** 열려 있으면 기다리지 않고 바로 쓴다. */
export async function saveMine(id: string, scenario: Scenario) {
  try {
    await run(opened ?? (await database), "readwrite", (s) => s.put(scenario, id));
    localStorage.removeItem(PENDING + id);
  } catch {
    throw new Error("브라우저 저장 공간에 저장하지 못했습니다.");
  }
}

export async function addMine(scenario: Scenario, id: string = crypto.randomUUID()): Promise<string> {
  await saveMine(id, scenario);
  void navigator.storage?.persist?.(); // 공간이 모자랄 때 브라우저가 마음대로 지우지 않게 부탁한다
  return id;
}

/** 지운 목록에 먼저 남기고 나서 지운다. 다른 탭에서 고쳤을 수 있으니 저장된 것을 다시 읽어서 남긴다. 저장하지 못한 글이 있으면 그것이 최신이다. */
export async function removeMine({ id, scenario }: Entry) {
  const stuck = localStorage.getItem(PENDING + id) !== null;
  const latest: Scenario | undefined = stuck ? scenario : await run(await database, "readonly", (s) => s.get(id));
  await run(await database, "readwrite", (s) => s.put(latest ?? scenario, `${TRASH}${Date.now()}:${id}`));
  await run(await database, "readwrite", (s) => s.delete(id));
  localStorage.removeItem(PENDING + id);
}

function store(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    throw new Error("브라우저 저장 공간에 저장하지 못했습니다.");
  }
}

/** 장면, 엔딩, 인물에 붙이는 id */
export function newId(kind: string) {
  return `${kind}-${crypto.randomUUID().slice(0, 8)}`;
}

/** NPC와 경우에 id를 붙인다. renew면 이미 있는 id도 새로 바꾼다(복제할 때). */
export function withIds(blocks: Block[], renew = false): Block[] {
  const idOf = (id: string | undefined) => (id && !renew ? id : newId("block"));
  return blocks.map((block) => {
    if (block.type === "npc") return { ...block, id: idOf(block.id), blocks: withIds(block.blocks, renew) };
    if (block.type === "branch") {
      return { ...block, cases: block.cases.map((c) => ({ ...c, id: idOf(c.id), blocks: withIds(c.blocks, renew) })) };
    }
    return block;
  });
}

export function scenarioWithIds(scenario: Scenario): Scenario {
  const { background, characters, endings } = scenario;
  return {
    ...scenario,
    background: background && withIds(background),
    characters: characters?.map((c) => ({ ...c, blocks: c.blocks && withIds(c.blocks) })),
    scenes: scenario.scenes.map((s) => ({ ...s, blocks: withIds(s.blocks) })),
    endings: endings?.map((e) => ({ ...e, blocks: withIds(e.blocks) })),
  };
}

export function blankScenario(): Scenario {
  return {
    format: "trpg-scenario",
    version: 1,
    system: "coc7",
    meta: { title: "", era: "", players: "", length: "", summary: "" },
    scenes: [{ id: newId("scene"), number: 1, title: "", blocks: [] }],
  };
}

function download(name: string, data: unknown) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2) + "\n"], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = `${name.replace(/[\\/:*?"<>|]/g, "_")}.json`;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const backupKey = (id: string) => `trpg-backup:${id}`;

/** 내보낸 뒤에 바뀌었는지 비교하려고 남기는 짧은 값 */
function fingerprint(scenario: Scenario) {
  const source = JSON.stringify(scenarioSchema.parse(scenario), (key, value) => (key === "id" ? undefined : value)); // 칸 순서를 맞춰야 같은 내용이 같은 값이 된다
  let hash = 0;
  for (let i = 0; i < source.length; i += 1) hash = (hash * 31 + source.charCodeAt(i)) | 0;
  return `${source.length}:${hash}`;
}

/** id는 내 시나리오일 때만 넘긴다. */
export function exportScenario(scenario: Scenario, id?: string) {
  download(titleOf(scenario), scenario);
  if (!id) return;
  try {
    localStorage.setItem(backupKey(id), fingerprint(scenario));
  } catch {
    // 기록하지 못하면 백업 안 함으로 보인다
  }
}

export function backupState({ id, scenario }: Entry): string {
  const saved = localStorage.getItem(backupKey(id));
  if (!saved) return "파일로 백업한 적 없음";
  return saved === fingerprint(scenario) ? "파일로 백업함" : "백업한 뒤에 고침";
}

export function titleOf(scenario: Scenario) {
  return scenario.meta.title.trim() || "제목 없음";
}

/* ───────── 내 자료 ───────── */
export type MaterialEntry = { id: string; data: Material };

const MATERIALS_KEY = "trpg-materials";
const materialsFile = (items: Material[]) => ({ format: "trpg-materials", version: 1, items });

export function loadMaterials(): MaterialEntry[] {
  const source = localStorage.getItem(MATERIALS_KEY);
  if (!source) return [];
  try {
    return parseMaterials(source).map((data) => ({ id: crypto.randomUUID(), data }));
  } catch (error) {
    // 읽지 못한 원본은 다음 저장 때 덮어쓰이므로 따로 남긴다.
    localStorage.setItem(`${MATERIALS_KEY}:broken`, source);
    console.error("저장된 내 자료를 읽지 못함", error);
    return [];
  }
}

export function saveMaterials(entries: MaterialEntry[]) {
  store(MATERIALS_KEY, materialsFile(entries.map((e) => e.data)));
}

const REMOVED_MATERIALS_KEY = "trpg-materials-removed";

export function loadRemovedMaterials(): MaterialEntry[] {
  try {
    const items = parseMaterials(localStorage.getItem(REMOVED_MATERIALS_KEY) ?? JSON.stringify(materialsFile([])));
    return items.map((data) => ({ id: crypto.randomUUID(), data }));
  } catch {
    return [];
  }
}

export function saveRemovedMaterials(entries: MaterialEntry[]) {
  store(REMOVED_MATERIALS_KEY, materialsFile(entries.map((e) => e.data)));
}

/** 마지막으로 보거나 고치던 장면 */
const placeKey = (id: string) => `trpg-place:${id}`;

export function loadPlace(id: string | undefined): string | null {
  return id ? localStorage.getItem(placeKey(id)) : null;
}

export function savePlace(id: string | undefined, sceneId: string) {
  if (!id) return;
  try {
    localStorage.setItem(placeKey(id), sceneId);
  } catch {
    // 기억하지 못해도 읽고 쓰는 데는 문제없다
  }
}

export function exportMaterials(entries: MaterialEntry[]) {
  download("내 자료", materialsFile(entries.map((e) => e.data)));
}
