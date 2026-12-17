import { useEffect, useId, useRef } from "react";
import { DoneCheck, PlayPlaceContext } from "../play";
import { formatPageLabel, recordLabel, useNewspaper } from "./context";
import type { Mood, SceneProps } from "./types";

const moodLabel: Record<Mood, string> = {
  normal: "일상",
  mystery: "미스터리",
  danger: "위험",
  success: "해결",
};

export function Scene({ id, number, title, location, mood = "normal", next, children }: SceneProps) {
  const reactId = useId();
  const domId = id ?? `scene-${reactId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const articleRef = useRef<HTMLElement | null>(null);
  const { registerScene, unregisterScene, scrollToIndex, scenesById, navigateToScene, editScene } = useNewspaper();
  const nextRecord = next ? scenesById.get(next) : undefined;

  useEffect(() => {
    registerScene({ id, domId, number, title, location, mood }, articleRef.current);
    return () => {
      unregisterScene(domId);
    };
  }, [id, domId, number, title, location, mood, registerScene, unregisterScene]);

  const pageLabel = formatPageLabel(number);

  return (
    <article
      ref={articleRef}
      id={domId}
      data-scene-dom-id={domId}
      data-mood={mood}
      aria-labelledby={`${domId}-headline`}
      className={`np-scene np-scene--${mood}`}
    >
      <header className="np-scene-header">
        <div className="np-scene-folio">
          <div className="np-scene-folio-left">
            <span className="np-page-num">{pageLabel}</span>
            <span className="np-folio-sep" aria-hidden="true">
              |
            </span>
            <span className={`np-mood-stamp np-mood-stamp--${mood}`}>{moodLabel[mood]}</span>
            <span className="np-reading-flag">보는 중</span>
          </div>

          <div className="np-scene-folio-right">
            <DoneCheck id={domId} label="지나감" />
            {editScene && <button type="button" className="np-folio-btn" onClick={() => editScene(domId)}>이 장면 편집</button>}
            <button type="button" className="np-folio-btn" onClick={scrollToIndex}>
              장면 목록 ↑
            </button>
          </div>
        </div>

        <div className={`np-headline-block np-headline-block--${mood}`}>
          <h2 id={`${domId}-headline`} className={`np-headline np-headline--${mood}`} tabIndex={-1}>
            {title}
          </h2>
          {location && (
            <p className="np-dateline">
              <span className="np-dateline-mark" aria-hidden="true">
                ■
              </span>
              <span className="np-dateline-place">{location}</span>
            </p>
          )}
        </div>
      </header>

      <div className="np-article-body"><PlayPlaceContext.Provider value={domId}>{children}</PlayPlaceContext.Provider></div>
      {nextRecord && (
        <button type="button" className="np-jump np-scene-next" onClick={() => navigateToScene(nextRecord.domId)}>
          이어서 → {recordLabel(nextRecord)} · {nextRecord.title}
        </button>
      )}
    </article>
  );
}
