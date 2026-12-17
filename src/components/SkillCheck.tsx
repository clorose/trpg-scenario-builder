import { difficultyLabel } from "./dice";
import { Outcomes } from "./Outcomes";
import type { SkillCheckProps } from "./types";

export function SkillCheck({ skill, difficulty = "regular", opposed, children, results = [] }: SkillCheckProps) {
  return (
    <section className="np-check" aria-label={`기능 판정: ${skill}`}>
      <header className="np-check-header">
        <span className="np-check-kind">판정</span>
        <strong className="np-check-name">{skill}</strong>
        {difficulty !== "regular" && <span className={`np-check-level np-check-level--${difficulty}`}>{difficultyLabel[difficulty]}</span>}
        {opposed && <span className="np-check-note">대항: {opposed}</span>}
      </header>
      {children && <div className="np-check-text">{children}</div>}
      <Outcomes results={results} />
    </section>
  );
}
