import { useContext } from "react";
import { DoneCheck, PlayPlaceContext } from "../play";
import { recordLabel, useNewspaper } from "./context";
import type { ClueProps } from "./types";

function getDifficultyTone(difficulty?: string): string {
  if (!difficulty) return "regular";
  const normalized = difficulty.trim().toLowerCase();
  if (normalized.includes("극단") || normalized === "extreme") return "extreme";
  if (normalized.includes("어려움") || normalized === "hard") return "hard";
  return "regular";
}

export function Clue({ title, skill, difficulty, leadsTo, fallback, children }: ClueProps) {
  const { scenesById, navigateToScene } = useNewspaper();
  const target = leadsTo ? scenesById.get(leadsTo) : undefined;
  const place = useContext(PlayPlaceContext);
  const diffTone = getDifficultyTone(difficulty);

  return (
    <aside className="np-clue" aria-label={`단서: ${title}`}>
      <header className="np-clue-header">
        <div className="np-clue-title-row">
          <span className="np-clue-slug">단서</span>
          <strong className="np-clue-title">{title}</strong>
          <DoneCheck id={`${place}/단서:${title}`} oldId={`단서:${title}`} label="찾음" />
        </div>
        {(skill || difficulty) && (
          <div className="np-clue-req">
            {skill && <span className="np-clue-skill">{skill}</span>}
            {difficulty && diffTone !== "regular" && (
              <span className={`np-clue-diff np-clue-diff--${diffTone}`}>{difficulty}</span>
            )}
          </div>
        )}
      </header>

      <div className="np-clue-body">{children}</div>
      {fallback && (
        <div className="np-clue-body np-fact">
          <span className="np-fact-label">놓쳤다면</span>
          <div>{fallback}</div>
        </div>
      )}

      {leadsTo && (
        <footer className="np-clue-footer">
          <button
            type="button"
            className="np-clue-jump"
            onClick={() => navigateToScene(leadsTo)}
          >
            <span className="np-clue-jump-kicker">이어지는 곳</span>
            <span className="np-clue-jump-target">
              {target ? `${recordLabel(target)} · ${target.title}` : leadsTo}
            </span>
            <span aria-hidden="true">▸</span>
          </button>
        </footer>
      )}
    </aside>
  );
}
