import type { SkillCheckProps } from "./types";

/** 결과를 한 줄에 하나씩, 왼쪽에 이름을 붙여 보여 준다. */
export function Outcomes({ results = [] }: Pick<SkillCheckProps, "results">) {
  if (results.length === 0) return null;
  return (
    <dl className="np-results">
      {results.map(({ label, hint, good, body }) => (
        <div key={label}>
          <dt className={good ? "np-result--good" : "np-result--bad"}>{label}{hint && <span className="np-result-hint">{hint}</span>}</dt>
          <dd>{body}</dd>
        </div>
      ))}
    </dl>
  );
}
