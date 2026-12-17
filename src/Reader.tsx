import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  NewspaperContext,
  formatPageLabel,
  type NewspaperContextValue,
  type SceneRecord,
} from "./components/context";
import type { Mood } from "./components/types";
import { FlowMap } from "./FlowMap";
import { CharactersContext, ScenarioScenes } from "./scenario/Blocks";
import { EntriesOpenContext, ExtraSections, backSections, frontSections } from "./scenario/Extras";
import { exportScenario, loadPlace, savePlace, titleOf } from "./scenario/library";
import type { Scenario } from "./scenario/schema";
import type { Found } from "./scenario/search";
import { PlayProvider } from "./play";
import { PlayNotes, SearchBox, SideNav } from "./SideNav";

const moodShortLabel: Record<Mood, string> = {
  normal: "일상",
  mystery: "미스터리",
  danger: "위험",
  success: "해결",
};

const ScenarioBody = memo(function ScenarioBody({ scenario }: { scenario: Scenario }) {
  const characters = useMemo(() => new Map(scenario.characters?.map((c) => [c.id, c])), [scenario.characters]);
  return (
    <CharactersContext.Provider value={characters}>
      <ExtraSections sections={frontSections(scenario)} />
      <ScenarioScenes scenario={scenario} />
      <ExtraSections sections={backSections(scenario)} />
    </CharactersContext.Provider>
  );
});

/** editHref: 편집 링크. 내 시나리오에만 있고, 없으면(샘플) 체크나 메모도 못 적는다. embedded: 편집 화면의 미리보기라 위쪽 버튼을 뺀다. */
export function Reader({
  id,
  scenario,
  editHref,
  embedded = false,
}: {
  id?: string;
  scenario: Scenario;
  editHref?: string;
  embedded?: boolean;
}) {
  const { meta } = scenario;
  const [scenes, setScenes] = useState<SceneRecord[]>([]);
  const [activeSceneDomId, setActiveSceneDomId] = useState<string | null>(null);
  const [extraTitle, setExtraTitle] = useState<string | null>(null); // 장면이 아닌 곳을 보고 있을 때 그 제목
  const [extraId, setExtraId] = useState<string | null>(null);
  const [backDepth, setBackDepth] = useState(0); // 돌아갈 수 있는 자리 수
  const [canReturn, setCanReturn] = useState(false); // 돌아온 뒤에 떠났던 자리로 다시 갈 수 있는지
  const leftAt = useRef(new Map<number, number>()); // 단추로 떠난 자리의 높이. 두 장면을 번갈아 진행할 때 양쪽 자리를 기억한다

  const [lastPlace] = useState(() => loadPlace(id)); // 지난번에 보던 장면

  const mainRef = useRef<HTMLElement | null>(null);
  const indexRef = useRef<HTMLElement | null>(null);
  const registryRef = useRef<Map<string, { record: SceneRecord; el: HTMLElement | null }>>(new Map());
  const flushScheduledRef = useRef(false);
  const activeDomIdRef = useRef<string | null>(null);

  const applyActiveDomAttr = useCallback((nextDomId: string | null) => {
    const prevDomId = activeDomIdRef.current;
    if (prevDomId === nextDomId) return;

    if (prevDomId) {
      const prevEl = registryRef.current.get(prevDomId)?.el;
      prevEl?.removeAttribute("data-active");
    }
    if (nextDomId) {
      const nextEl = registryRef.current.get(nextDomId)?.el;
      nextEl?.setAttribute("data-active", "true");
    }

    activeDomIdRef.current = nextDomId;
    setActiveSceneDomId(nextDomId);
  }, []);

  const flushRegistry = useCallback(() => {
    flushScheduledRef.current = false;
    const container = mainRef.current;
    const ordered: SceneRecord[] = [];

    if (container) {
      const nodes = container.querySelectorAll<HTMLElement>("[data-scene-dom-id]");
      for (let i = 0; i < nodes.length; i += 1) {
        const key = nodes[i].getAttribute("data-scene-dom-id");
        if (!key) continue;
        const entry = registryRef.current.get(key);
        if (entry) {
          ordered.push(entry.record);
        }
      }
    } else {
      registryRef.current.forEach((entry) => ordered.push(entry.record));
    }

    setScenes(ordered);
    if (ordered.length > 0 && (!activeDomIdRef.current || !registryRef.current.has(activeDomIdRef.current))) {
      applyActiveDomAttr(ordered[0].domId);
    }
  }, [applyActiveDomAttr]);

  const scheduleFlush = useCallback(() => {
    if (flushScheduledRef.current) return;
    flushScheduledRef.current = true;
    queueMicrotask(flushRegistry);
  }, [flushRegistry]);

  const registerScene = useCallback(
    (record: SceneRecord, el: HTMLElement | null) => {
      registryRef.current.set(record.domId, { record, el });
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const unregisterScene = useCallback(
    (domId: string) => {
      registryRef.current.delete(domId);
      scheduleFlush();
    },
    [scheduleFlush],
  );

  const scenesById = useMemo(() => {
    const map = new Map<string, SceneRecord>();
    for (let i = 0; i < scenes.length; i += 1) {
      const s = scenes[i];
      map.set(s.domId, s);
      if (s.id) {
        map.set(s.id, s);
      }
    }
    for (const ending of scenario.endings ?? []) {
      map.set(ending.id, {
        domId: ending.id,
        title: ending.title || "제목 없는 엔딩",
        mood: ending.mood ?? "normal",
        label: "엔딩",
      });
    }
    return map;
  }, [scenes, scenario.endings]);

  /** 옮겨 가기 전 자리를 남겨서 브라우저의 뒤로 가기로도 돌아올 수 있게 한다. */
  const rememberPlace = useCallback(() => {
    if (embedded) return;
    const depth = (history.state?.depth as number | undefined) ?? 0;
    history.replaceState({ y: window.scrollY, depth }, "");
    history.pushState({ depth: depth + 1 }, "");
    leftAt.current.clear();
    setCanReturn(false);
    setBackDepth(depth + 1);
  }, [embedded]);

  const step = (to: 1 | -1) => {
    leftAt.current.set(backDepth, window.scrollY);
    history.go(to);
  };

  useEffect(() => {
    const onPop = (event: PopStateEvent) => {
      const { y: pushedY, depth = 0 } = (event.state ?? {}) as { y?: number; depth?: number };
      const y = leftAt.current.get(depth) ?? pushedY;
      setBackDepth(depth);
      setCanReturn(leftAt.current.has(depth + 1));
      if (y !== undefined) requestAnimationFrame(() => window.scrollTo({ top: y, behavior: "instant" }));
    };
    window.addEventListener("popstate", onPop);
    return () => window.removeEventListener("popstate", onPop);
  }, []);

  const navigateToScene = useCallback(
    (targetId: string) => {
      const record = scenesById.get(targetId);
      const domId = record ? record.domId : targetId;
      const el = registryRef.current.get(domId)?.el ?? document.getElementById(domId);
      if (!el) return;

      rememberPlace();
      for (let fold = el.closest("details"); fold; fold = fold.parentElement?.closest("details") ?? null) fold.open = true;
      if (registryRef.current.has(domId)) applyActiveDomAttr(domId);
      el.scrollIntoView({ behavior: "smooth", block: "start" });

      const heading = el.querySelector<HTMLElement>("[tabindex='-1']");
      heading?.focus({ preventScroll: true });
    },
    [scenesById, applyActiveDomAttr, rememberPlace],
  );

  /** 찾은 내용이 있는 블록으로 가서 잠깐 테두리를 보여 준다. */
  const goToFound = ({ place, block }: Found) => {
    const placeEl = document.getElementById(place);
    const el = block === undefined ? placeEl : placeEl?.querySelector(".np-article-body")?.children[block];
    if (!el) return;
    rememberPlace();
    for (let fold = el.closest("details"); fold; fold = fold.parentElement?.closest("details") ?? null) fold.open = true;
    if (block !== undefined) el.querySelectorAll<HTMLElement>('.np-enemy-summary[aria-expanded="false"]').forEach((button) => button.click()); // 접힌 수치에 있을 수 있다
    el.scrollIntoView({ behavior: "instant", block: "center" });
    el.animate([{ outline: "3px solid #b07404", outlineOffset: "4px" }, { outline: "3px solid transparent", outlineOffset: "4px" }], 2500);
  };

  const scrollToIndex = useCallback(() => {
    rememberPlace();
    if (indexRef.current) {
      indexRef.current.scrollIntoView({ behavior: "smooth", block: "start" });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  }, [rememberPlace]);

  useEffect(() => {
    if (scenes.length === 0 || typeof IntersectionObserver === "undefined") return;

    const intersecting = new Set<string>();
    scenesInView.current = intersecting;

    const observer = new IntersectionObserver(
      (entries) => {
        for (let i = 0; i < entries.length; i += 1) {
          const entry = entries[i];
          const domId = entry.target.getAttribute("data-scene-dom-id");
          if (!domId) continue;
          if (entry.isIntersecting) {
            intersecting.add(domId);
          } else {
            intersecting.delete(domId);
          }
        }

        if (intersecting.size > 0) {
          setExtraTitle(null);
          setExtraId(null);
          for (let i = 0; i < scenes.length; i += 1) {
            if (intersecting.has(scenes[i].domId)) {
              applyActiveDomAttr(scenes[i].domId);
              break;
            }
          }
        }
      },
      {
        rootMargin: "-12% 0px -78% 0px",
        threshold: 0,
      },
    );

    for (let i = 0; i < scenes.length; i += 1) {
      const el = registryRef.current.get(scenes[i].domId)?.el;
      if (el) observer.observe(el);
    }

    return () => {
      observer.disconnect();
    };
  }, [scenes, applyActiveDomAttr]);

  const scenesInView = useRef(new Set<string>());
  const extraKey = [...frontSections(scenario), ...backSections(scenario)].map((e) => e.id).join();
  useEffect(() => {
    const inView = new Set<Element>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const { isIntersecting, target } of entries) isIntersecting ? inView.add(target) : inView.delete(target);
        if (inView.size === 0 && scenesInView.current.size > 0) {
          // 살짝 보고 돌아왔으면 다시 보던 장면으로
          setExtraId(null);
          setExtraTitle(null);
        }
        const seen = entries.find((entry) => entry.isIntersecting);
        if (seen) setExtraId(seen.target.closest(".np-extra")?.id ?? "np-top");
        if (seen) setExtraTitle(seen.target.closest(".np-extra")?.querySelector("h2")?.textContent ?? "첫 화면");
      },
      { rootMargin: "-12% 0px -78% 0px" },
    );
    mainRef.current?.closest(".np-sheet")?.querySelectorAll(".np-masthead, .np-index, .np-extra").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, [extraKey]);

  const contextValue = useMemo<NewspaperContextValue>(
    () => ({
      registerScene,
      unregisterScene,
      scenesById,
      navigateToScene,
      scrollToIndex,
      editScene: editHref
        ? (sceneId) => {
            savePlace(id, sceneId);
            location.hash = editHref;
          }
        : undefined,
    }),
    [registerScene, unregisterScene, scenesById, navigateToScene, scrollToIndex, editHref, id],
  );

  useEffect(() => {
    if (!activeSceneDomId || extraId) return;
    // 지나가는 장면은 빼고, 잠시 머문 장면만 기억한다
    const timer = setTimeout(() => window.scrollY > 0 && savePlace(id, activeSceneDomId), 1500);
    return () => clearTimeout(timer);
  }, [id, activeSceneDomId, extraId]);
  const lastScene = lastPlace ? scenario.scenes.find((s) => s.id === lastPlace) : undefined;

  const activeScene = activeSceneDomId ? scenesById.get(activeSceneDomId) ?? null : scenes[0] ?? null;

  const currentPlace = extraTitle ?? (activeScene && `${formatPageLabel(activeScene.number)} · ${activeScene.title}`);

  const parts = useMemo(() => new Map(scenario.scenes.map((s) => [s.id, s.part])), [scenario.scenes]);
  const extraRow = ({ id, title }: { id: string; title: string }) => (
    <li key={id} className="np-index-item">
      <button type="button" className="np-index-link" onClick={() => navigateToScene(id)}>
        <span className="np-index-name">{title}</span>
      </button>
    </li>
  );
  const facts = [
    ["분위기", meta.genre],
    ["플레이 난이도", meta.difficulty],
    ["키퍼 난이도", meta.keeperDifficulty],
    ["추천 기능", meta.skills],
    ["탐사자를 잃을 위험", meta.risk],
  ].filter(([, value]) => value);

  return (
    <NewspaperContext.Provider value={contextValue}>
      <PlayProvider playKey={editHref && id}>
      <div className={`np-page${embedded ? "" : " np-page--side"}`} id={embedded ? undefined : "np-top"}>
        {!embedded && (
          <SideNav
            scenario={scenario}
            before={frontSections(scenario)}
            after={backSections(scenario)}
            current={extraId ?? activeSceneDomId}
            onGo={navigateToScene}
            onPick={goToFound}
          />
        )}
        <div className="np-sheet">
          {/* ── 제목과 정보 ── */}
          <header className="np-masthead">
            <div className="np-edition-strip">
              <div className="np-pub-info">
                <span className="np-pub-era">{meta.era}</span>
              </div>
              {!embedded && (
                <div className="np-actions">
                  <a className="np-action" href="#/">시나리오 모음</a>
                  {editHref && <a className="np-action" href={editHref}>편집</a>}
                  <button type="button" className="np-action" onClick={() => exportScenario(scenario, editHref && id)}>
                    내보내기
                  </button>
                </div>
              )}
            </div>

            <div className="np-banner-row">
              <div className="np-ear np-ear--left">
                <span className="np-ear-label">탐사 인원</span>
                <strong className="np-ear-value">{meta.players || "—"}</strong>
              </div>

              <div className="np-title-center">
                <h1 className="np-masthead-title">{titleOf(scenario)}</h1>
              </div>

              <div className="np-ear np-ear--right">
                <span className="np-ear-label">예상 시간</span>
                <strong className="np-ear-value">{meta.length ? meta.length.split(" · ").map((part) => <span key={part}>{part.replaceAll("–", "\u2060–\u2060")}</span>) : "—"}</strong>
              </div>
            </div>

            {meta.summary && (
              <div className="np-lead-deck">
                <span className="np-lead-kicker">줄거리</span>
                <p className="np-lead-summary">{meta.summary}</p>
              </div>
            )}

            {meta.caution && (
              <p className="np-caution">
                <strong>미리 알릴 것</strong> {meta.caution}
              </p>
            )}

            {facts.length > 0 && (
              <dl className="np-facts">
                {facts.map(([label, value]) => (
                  <div key={label}>
                    <dt>{label}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </header>

          {/* ── 장면 목록 ── */}
          <nav
            ref={indexRef}
            id="front-page-index"
            className="np-index"
            aria-label="장면 목록"
          >
            <div className="np-index-header">
              <div className="np-index-heading">
                <h2 className="np-index-title">장면 목록</h2>
                <span className="np-index-count">총 {scenes.length}개</span>
              </div>

              {currentPlace && (
                <div className="np-index-current" aria-live="polite">
                  <span className="np-index-current-label">지금 보는 곳</span>
                  <strong className="np-index-current-val">
                    {currentPlace}
                  </strong>
                </div>
              )}
            </div>

            {!embedded && lastScene && (
              <button type="button" className="np-action np-last-place" onClick={() => navigateToScene(lastScene.id)}>
                지난번에 보던 곳 → {formatPageLabel(lastScene.number)} · {lastScene.title}
              </button>
            )}
            {!embedded && <SearchBox scenario={scenario} onPick={goToFound} id="np-index-search" />}

            <ol className="np-index-list">
              {frontSections(scenario).map(extraRow)}
              {scenes.map((scene, i) => {
                const isCurrent = activeSceneDomId === scene.domId;
                const part = scene.id && parts.get(scene.id);
                const before = scenes[i - 1]?.id;
                return (
                  <li key={scene.domId} className="np-index-item">
                    {part && part !== (before && parts.get(before)) && <span className="np-index-part">{part}</span>}
                    <button
                      type="button"
                      className="np-index-link"
                      aria-current={isCurrent ? "location" : undefined}
                      onClick={() => navigateToScene(scene.domId)}
                    >
                      <span className="np-index-page">{formatPageLabel(scene.number)}</span>
                      <span className="np-index-name">{scene.title}</span>
                      {scene.location && <span className="np-index-loc">{scene.location}</span>}
                      {scene.mood !== "normal" && (
                        <span className={`np-index-mood np-index-mood--${scene.mood}`}>{moodShortLabel[scene.mood]}</span>
                      )}
                      {isCurrent && <span className="np-index-now">보는 중</span>}
                    </button>
                  </li>
                );
              })}
              {backSections(scenario).map(extraRow)}
            </ol>

            {!embedded && (
              <details className="np-index-flow">
                <summary>장면 흐름 보기</summary>
                <FlowMap scenario={scenario} onPick={navigateToScene} />
              </details>
            )}
            {!embedded && <PlayNotes id="np-index-memo" />}
          </nav>

          {/* ── 본문 ── */}
          <main ref={mainRef} className="np-articles">
            <EntriesOpenContext.Provider value={embedded}>
              <ScenarioBody scenario={scenario} />
            </EntriesOpenContext.Provider>
          </main>

          {/* ── 맨 아래 ── */}
          <footer className="np-colophon">
            <span>{meta.title}</span>
            <span aria-hidden="true">·</span>
            <span>{meta.era}</span>
          </footer>
        </div>

        {/* ── 우하단 꼬리표 (현재 위치 표시) ── */}
        <div className="np-press-slip" role="region" aria-label="지금 보는 곳">
          {currentPlace && <span className="np-press-slip-scene" title={currentPlace}>{currentPlace}</span>}
          {backDepth > 0 && !embedded && (
            <button type="button" className="np-press-slip-btn np-back" onClick={() => step(-1)}>보던 곳으로</button>
          )}
          {canReturn && !embedded && (
            <button type="button" className="np-press-slip-btn np-back" onClick={() => step(1)}>방금 그곳으로</button>
          )}
          <button type="button" className="np-press-slip-btn np-press-slip-btn--index" onClick={scrollToIndex}>
            장면 목록
          </button>
        </div>
      </div>
      </PlayProvider>
    </NewspaperContext.Provider>
  );
}
