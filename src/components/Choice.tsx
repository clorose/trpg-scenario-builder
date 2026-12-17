import { recordLabel, useNewspaper } from "./context";
import type { ChoiceProps } from "./types";

export function Choice({ prompt = "탐사자들은 어떻게 하는가?", options }: ChoiceProps) {
  const { scenesById, navigateToScene } = useNewspaper();

  return (
    <section className="np-choice" aria-label={`선택지: ${prompt}`}>
      <header className="np-choice-header">
        <span className="np-choice-kicker">선택지</span>
        <h4 className="np-choice-prompt">{prompt}</h4>
      </header>

      <ol className="np-choice-list">
        {options.map((opt, idx) => {
          const target = opt.to ? scenesById.get(opt.to) : undefined;
          const destLabel = target
            ? `${recordLabel(target)} · ${target.title}`
            : opt.to
              ? "해당 장면으로 이동"
              : null;

          const inner = (
            <>
              <div className="np-choice-main">
                <span className="np-ballot-box" aria-hidden="true">
                  {idx + 1}
                </span>
                <div className="np-choice-copy">
                  <span className="np-choice-text">{opt.text}</span>
                  {opt.skill && (
                    <span className="np-choice-skill">필요 기능: {opt.skill}</span>
                  )}
                </div>
              </div>

              {opt.note && (
                <div className="np-choice-note">
                  <span className="np-choice-note-tag">메모</span>
                  <span>{opt.note}</span>
                </div>
              )}

              {destLabel && (
                <div className="np-choice-dest">
                  <span className="np-choice-dest-arrow" aria-hidden="true">
                    →
                  </span>
                  <span>{destLabel}</span>
                </div>
              )}
            </>
          );

          return (
            <li key={`${idx}-${opt.text}`} className="np-choice-item">
              {opt.to ? (
                <button
                  type="button"
                  className="np-choice-option np-choice-option--link"
                  onClick={() => navigateToScene(opt.to!)}
                >
                  {inner}
                </button>
              ) : (
                <div className="np-choice-option">{inner}</div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
