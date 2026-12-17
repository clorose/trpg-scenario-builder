import type { ReactNode } from "react";
import { recordLabel, useNewspaper } from "./context";

/** 상황별 전개. 경우마다 벌어지는 일을 따로 보여 준다. */
export function Branch({ title, cases }: { title?: string; cases: { when: string; to?: string; children: ReactNode }[] }) {
  const { scenesById, navigateToScene } = useNewspaper();
  return (
    <section className="np-branch" aria-label={`상황별 전개: ${title ?? ""}`}>
      <header className="np-branch-header">
        <span className="np-branch-kicker">상황별 전개</span>
        {title && <h4 className="np-branch-title">{title}</h4>}
      </header>
      {cases.map(({ when, to, children }, i) => {
        const target = to ? scenesById.get(to) : undefined;
        return (
          <section key={i} className="np-branch-case">
            <h5 className="np-branch-when">{when || "조건 없음"}</h5>
            <div className="np-branch-body">{children}</div>
            {to && (
              <button type="button" className="np-jump" onClick={() => navigateToScene(to)}>
                → {target ? `${recordLabel(target)} · ${target.title}` : "이어지는 곳으로"}
              </button>
            )}
          </section>
        );
      })}
    </section>
  );
}
