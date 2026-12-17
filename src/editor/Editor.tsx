import { Fragment, useDeferredValue, useEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { FlowMap } from "../FlowMap";
import { Reader } from "../Reader";
import { SearchBox } from "../SideNav";
import { exportScenario, keepPending, loadPlace, newId, saveMine, savePlace, scenarioWithIds, withIds } from "../scenario/library";
import { endingLabel, homesOf, putBlock, sceneLabel, unlinkRemoved } from "../scenario/links";
import type { Block, Scenario, SceneData } from "../scenario/schema";
import type { Found } from "../scenario/search";
import { BlockList, moved } from "./BlockList";
import { DeleteButton, DraftContext, FieldInputs, PathContext, PickedContext, TargetsContext, type Picked } from "./Fields";
import { metaFields, scenarioSections, sceneFields } from "./blockDefs";

/** 첫 장면 번호부터 차례로 다시 매긴다. */
function renumber(scenes: SceneData[], first: number): SceneData[] {
  return scenes.map((scene, i) => ({ ...scene, number: first + i }));
}

const HISTORY_LIMIT = 100;

/** 바뀐 칸 수. 블록이 늘거나 줄거나 종류가 바뀌었으면 2 이상으로 친다. */
function changesIn(a: unknown, b: unknown): number {
  if (a === b) return 0;
  // 능력치처럼 묶음이 통째로 생기거나 없어졌으면 그 안의 칸 수를 센다
  if (a === undefined && b && typeof b === "object" && !Array.isArray(b)) return changesIn({}, b);
  if (b === undefined && a && typeof a === "object" && !Array.isArray(a)) return changesIn(a, {});
  if (typeof a !== "object" || typeof b !== "object" || !a || !b) return typeof a === "object" || typeof b === "object" ? 2 : 1;
  if (Array.isArray(a) && Array.isArray(b) && a.length !== b.length) return 2;
  const [x, y] = [a as Record<string, unknown>, b as Record<string, unknown>];
  if (x.type !== y.type || x.id !== y.id) return 2;
  return [...new Set([...Object.keys(x), ...Object.keys(y)])].reduce((sum, key) => sum + changesIn(x[key], y[key]), 0);
}

/** 미리보기에서 누른 곳의 블록 자리. 예: [2, 0, 1] 세 번째 블록의 첫 경우 안 두 번째 블록 */
function blockPath(target: HTMLElement, root: Element) {
  const path: number[] = [];
  for (let el: Element = target; el !== root && el.parentElement; el = el.parentElement) {
    const list = el.parentElement;
    if (!list.matches(".np-article-body, .np-branch-body, .np-npc-body")) continue;
    path.unshift([...list.children].indexOf(el));
    const branchCase = list.matches(".np-branch-body") && list.closest(".np-branch-case");
    if (branchCase) path.unshift([...(branchCase.parentElement?.querySelectorAll(":scope > .np-branch-case") ?? [])].indexOf(branchCase));
  }
  return path;
}

export function Editor({ id, initial, onSaved }: { id: string; initial: Scenario; onSaved: (scenario: Scenario) => void }) {
  const [scenario, setScenario] = useState(() => scenarioWithIds(initial));
  const [history, setHistory] = useState<Scenario[]>([]);
  const [undone, setUndone] = useState<Scenario[]>([]); // 되돌린 것. 새로 고치면 비운다
  const [openSection, setOpenSection] = useState<string | null>(() => {
    const last = loadPlace(id);
    if (initial.scenes.some((s) => s.id === last)) return last;
    return (initial.meta.title && initial.scenes[0]?.id) || "info";
  });
  const [saveState, setSaveState] = useState("저장됨");
  const [view, setView] = useState<"edit" | "preview">("edit");
  const [right, setRight] = useState<"paper" | "flow">("paper");
  const [undoCount, setUndoCount] = useState(0);
  const [picked, setPicked] = useState<Picked | null>(null);
  const sending = useRef<{ block: Block; to: string } | null>(null);
  const preview = useDeferredValue(scenario);
  const lastEdit = useRef(0);
  const saved = useRef(initial);
  const latest = useRef(initial);
  const onSavedRef = useRef(onSaved);
  onSavedRef.current = onSaved;

  /** 이어서 치는 글자는 한 번에 되돌린다. */
  function update(next: Scenario, separate = false) {
    const sent = sending.current;
    if (sent) {
      sending.current = null;
      separate = true;
      next = putBlock(next, sent.to, sent.block);
    }
    const now = Date.now();
    if (separate || now - lastEdit.current > 1000) setHistory((h) => [...h.slice(1 - HISTORY_LIMIT), scenario]);
    lastEdit.current = separate ? 0 : now;
    setUndone([]);
    setScenario(unlinkRemoved(scenario, next));
  }

  function undo() {
    const previous = history.at(-1);
    if (!previous) return;
    setHistory(history.slice(0, -1));
    setUndone([...undone, scenario]);
    swap(previous);
  }

  function redo() {
    const next = undone.at(-1);
    if (!next) return;
    setUndone(undone.slice(0, -1));
    setHistory([...history, scenario]);
    swap(next);
  }

  function swap(to: Scenario) {
    lastEdit.current = 0;
    setScenario(to);
    // 한 칸의 글자만 되돌렸으면 열어 둔 블록을 그대로 둔다. 아니면 번호가 어긋날 수 있어 목록을 새로 연다.
    if (changesIn(to, scenario) > 1) setUndoCount((n) => n + 1);
  }

  const flush = useRef(async () => {
    const current = latest.current;
    if (saved.current === current) return;
    saved.current = current;
    onSavedRef.current(current);
    try {
      await saveMine(id, current);
      if (latest.current === current) setSaveState("저장됨");
    } catch (error) {
      saved.current = initial; // 다음 저장 때 다시 시도한다
      keepPending(id, latest.current);
      setSaveState((error as Error).message);
    }
  }).current;

  useEffect(() => {
    latest.current = scenario;
    if (saved.current === scenario) return setSaveState("저장됨");
    setSaveState("저장 중…");
    const timer = setTimeout(flush, 400);
    return () => clearTimeout(timer);
  }, [scenario, flush]);

  useEffect(() => {
    const onHide = () => {
      if (saved.current !== latest.current) keepPending(id, latest.current);
      void flush();
    };
    window.addEventListener("pagehide", onHide);
    return () => {
      window.removeEventListener("pagehide", onHide);
      void flush();
    };
  }, [id, flush]);

  const { scenes } = scenario;
  const first = scenes[0]?.number ?? 1;
  const setScenes = (next: SceneData[], separate = false) => update({ ...scenario, scenes: next }, separate);

  function scrollPreview(sceneId: string, blockIndex?: number) {
    // 새로 넣은 블록이 미리보기에 그려진 다음에 옮긴다.
    setTimeout(() => {
      const scene = document.getElementById(sceneId);
      const block = blockIndex === undefined ? null : scene?.querySelector(".np-article-body")?.children[blockIndex];
      if (block) block.scrollIntoView({ block: "center", behavior: "smooth" });
      else scene?.scrollIntoView({ block: "start", behavior: "smooth" });
    }, 80);
  }

  function toggleSection(key: string) {
    const next = openSection === key ? null : key;
    setOpenSection(next);
    if (next && next !== "info") scrollPreview(scenarioSections.find((s) => s.key === next)?.anchor ?? next);
    if (next === "info") window.scrollTo({ top: 0, behavior: "smooth" });
  }

  function addScene(after = scenes.length - 1) {
    const scene: SceneData = { id: newId("scene"), title: "", part: scenes[after]?.part, blocks: [] };
    setScenes(renumber([...scenes.slice(0, after + 1), scene, ...scenes.slice(after + 1)], first), true);
    setOpenSection(scene.id);
    scrollPreview(scene.id);
  }

  function copyScene(index: number) {
    const copy = { ...structuredClone(scenes[index]), id: newId("scene"), blocks: withIds(scenes[index].blocks, true) };
    setScenes(renumber([...scenes.slice(0, index + 1), copy, ...scenes.slice(index + 1)], first), true);
    setOpenSection(copy.id);
    scrollPreview(copy.id);
  }

  function removeScene(sceneId: string) {
    setScenes(renumber(scenes.filter((s) => s.id !== sceneId), first), true);
    setOpenSection(null);
  }

  const { endings, characters } = scenario;
  const targets = useMemo(
    () => ({
      places: [
        ...scenes.map((s): [string, string] => [s.id, sceneLabel(s)]),
        ...(endings ?? []).map((e): [string, string] => [e.id, endingLabel(e)]),
      ],
      characters: (characters ?? []).map((c): [string, string] => [c.id, c.name || "이름 없는 인물"]),
      homes: homesOf(scenario),
      scenarioId: id,
      sendBlock: (block: Block, to: string, remove: () => void) => {
        sending.current = { block, to };
        remove();
      },
    }),
    [id, scenario],
  );

  // 읽기 화면의 "편집"이나 다음에 열 때 보던 장면부터 연다
  useEffect(() => {
    if (openSection && scenes.some((s) => s.id === openSection)) savePlace(id, openSection);
  }, [id, openSection, scenes]);

  useEffect(() => {
    if (openSection && openSection !== scenario.scenes[0]?.id) document.getElementById(`ed-${openSection}`)?.scrollIntoView({ block: "start" });
    if (openSection && openSection !== "info" && openSection !== scenario.scenes[0]?.id) scrollPreview(openSection);
    // 처음 열 때 한 번만
  }, []);

  /** 왼쪽에서 그 자리까지 펼친다. 첫 칸은 장면 id나 "characters" 같은 구역 이름이다. */
  function openPath(path: (string | number)[]) {
    setOpenSection(String(path[0]));
    setPicked({ path: path.join("/"), at: Date.now() });
    setView("edit");
    if (path.length === 1) setTimeout(() => document.getElementById(`ed-${path[0]}`)?.scrollIntoView({ block: "start", behavior: "smooth" }), 80);
  }

  function openFound({ place, block }: Found) {
    const at = block === undefined ? [] : [block];
    const section =
      scenarioSections.find((s) => s.anchor === place)?.key ??
      (["characters", "backstories", "endings"] as const).find((key) => scenario[key]?.some((item) => item.id === place));
    if (!section) openPath([place, ...at]);
    else openPath(scenarioSections.some((s) => s.anchor === place) ? [section, ...at] : [section, place]);
  }

  /** 흐름에서 고른 장면이나 엔딩을 왼쪽에서 연다. */
  function openPlace(placeId: string) {
    openPath(scenes.some((s) => s.id === placeId) ? [placeId] : ["endings", placeId]);
  }

  /** 미리보기에서 누른 곳의 편집 칸을 연다. */
  function openFromPreview(event: MouseEvent) {
    const target = event.target as HTMLElement;
    if (target.closest("button, a, input, summary, dialog") || window.getSelection()?.toString()) return;
    const sceneEl = target.closest(".np-scene");
    if (sceneEl) return openPath([sceneEl.id, ...blockPath(target, sceneEl)]);
    const extra = target.closest(".np-extra");
    if (!extra) return target.closest(".np-masthead") ? openPath(["info"]) : undefined;
    const key = scenarioSections.find((s) => s.anchor === extra.id)?.key;
    if (!key) return;
    const item = target.closest(".np-entry");
    openPath([key, ...(item?.id ? [item.id] : []), ...blockPath(target, item ?? extra)]);
  }

  const sections = (after: boolean) =>
    scenarioSections
      .filter((section) => section.after === after)
      .map((section) => {
        const isOpen = openSection === section.key;
        return (
          <section key={section.key} id={`ed-${section.key}`} className="ed-section">
            <button type="button" className="ed-section-head" aria-expanded={isOpen} onClick={() => toggleSection(section.key)}>
              {section.label}
            </button>
            {isOpen && (
              <div className="ed-section-body">
                <PathContext.Provider value={section.key}>
                <DraftContext.Provider value={section.key}>
                  <FieldInputs
                    key={undoCount}
                    fields={section.fields}
                    values={scenario}
                    onChange={(next) => update(next as Scenario)}
                  />
                </DraftContext.Provider>
                </PathContext.Provider>
              </div>
            )}
          </section>
        );
      });

  return (
    <div className={`ed-layout ed-layout--${view}`}>
      <aside className="ed-pane" aria-label="편집">
        <header className="ed-bar">
          <a className="np-action" href="#/">시나리오 모음</a>
          <a className="np-action" href={`#/mine/${id}`}>보기</a>
          <button type="button" className="np-action" disabled={history.length === 0} onClick={undo}>되돌리기</button>
          <button type="button" className="np-action" disabled={undone.length === 0} onClick={redo}>다시 하기</button>
          <button type="button" className="np-action" onClick={() => exportScenario(scenario, id)}>내보내기</button>
          <span className="ed-save" role="status">{saveState}</span>
        </header>
        <SearchBox scenario={preview} onPick={openFound} id="ed-search" />

        <TargetsContext.Provider value={targets}>
        <PickedContext.Provider value={picked}>
          <section className="ed-section">
            <button
              id="ed-info"
              type="button"
              className="ed-section-head"
              aria-expanded={openSection === "info"}
              onClick={() => toggleSection("info")}
            >
              시나리오 정보
            </button>
            {openSection === "info" && (
              <div className="ed-section-body">
                <FieldInputs
                  fields={metaFields}
                  values={scenario.meta}
                  onChange={(meta) => update({ ...scenario, meta: meta as Scenario["meta"] })}
                />
              </div>
            )}
          </section>

          {sections(false)}

          <h2 className="ed-divider">장면</h2>
          {scenes.map((scene, i) => {
            const setScene = (next: SceneData, separate = false) =>
              setScenes(scenes.map((s) => (s.id === scene.id ? next : s)), separate);
            const isOpen = openSection === scene.id;
            return (
              <Fragment key={scene.id}>
              {scene.part && scene.part !== scenes[i - 1]?.part && <h3 className="ed-part">{scene.part}</h3>}
              <section id={`ed-${scene.id}`} className="ed-section">
                <button type="button" className="ed-section-head" aria-expanded={isOpen} onClick={() => toggleSection(scene.id)}>
                  {sceneLabel(scene)}
                </button>
                {isOpen && (
                  <div className="ed-section-body">
                    <FieldInputs fields={sceneFields} values={scene} onChange={(next) => setScene(next as SceneData)} />
                    <div className="ed-tools">
                      <button type="button" className="ed-mini" disabled={i === 0} onClick={() => setScenes(renumber(moved(scenes, i, i - 1), first), true)}>
                        장면 위로
                      </button>
                      <button type="button" className="ed-mini" disabled={i === scenes.length - 1} onClick={() => setScenes(renumber(moved(scenes, i, i + 1), first), true)}>
                        장면 아래로
                      </button>
                      <select
                        className="ed-mini"
                        aria-label="장면 순서"
                        value={i}
                        onChange={(e) => setScenes(renumber(moved(scenes, i, Number(e.target.value)), first), true)}
                      >
                        {scenes.map((s, j) => <option key={s.id} value={j}>{j + 1}번째</option>)}
                      </select>
                      <button type="button" className="ed-mini" onClick={() => addScene(i)}>이 뒤에 새 장면</button>
                      <button type="button" className="ed-mini" onClick={() => copyScene(i)}>장면 복제</button>
                      <DeleteButton className="ed-mini" label="장면 삭제" onDelete={() => removeScene(scene.id)} />
                    </div>
                    <PathContext.Provider value={scene.id}>
                    <DraftContext.Provider value={scene.id}>
                      <BlockList
                        key={undoCount}
                        blocks={scene.blocks}
                        onChange={(blocks) => setScene({ ...scene, blocks }, blocks.length !== scene.blocks.length)}
                        onFocusBlock={(index) => scrollPreview(scene.id, index)}
                      />
                    </DraftContext.Provider>
                    </PathContext.Provider>
                  </div>
                )}
              </section>
              </Fragment>
            );
          })}
          <div className="ed-section-body">
            <button type="button" className="ed-add" onClick={() => addScene()}>+ 장면 추가</button>
          </div>
          <h2 className="ed-divider">마무리</h2>
          {sections(true)}
        </PickedContext.Provider>
        </TargetsContext.Provider>
      </aside>

      <div className="ed-preview">
        <div className="ed-tabs" role="group" aria-label="오른쪽 화면">
          <button type="button" className="np-action" aria-pressed={right === "paper"} onClick={() => setRight("paper")}>미리보기</button>
          <button type="button" className="np-action" aria-pressed={right === "flow"} onClick={() => setRight("flow")}>흐름</button>
        </div>
        {right === "paper" ? <div className="ed-paper" onClick={openFromPreview}><Reader scenario={preview} embedded /></div> : <FlowMap scenario={preview} onPick={openPlace} />}
      </div>

      <button type="button" className="np-action np-action--primary ed-view-toggle" onClick={() => setView(view === "edit" ? "preview" : "edit")}>
        {view === "edit" ? "미리보기" : "편집"}
      </button>
    </div>
  );
}
