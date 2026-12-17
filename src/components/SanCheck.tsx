import { diceRange } from "./dice";
import { Outcomes } from "./Outcomes";
import type { SanCheckProps } from "./types";

export function SanCheck({ cost, children, success, failure }: SanCheckProps) {
  const parts = cost.split("/").map((part) => part.trim());
  const failureCost = parts[1] ?? parts[0] ?? "0";
  const range = diceRange(failureCost);
  const results = [
    ...(success ? [{ label: "성공", good: true, body: success }] : []),
    ...(failure ? [{ label: "실패", good: false, body: failure }] : []),
  ];
  return (
    <section className="np-check np-check--san" aria-label={`SAN 체크 ${cost}`}>
      <header className="np-check-header">
        <span className="np-check-kind">SAN 체크</span>
        <strong className="np-check-name">{cost}</strong>
        <span className="np-check-note">
          성공 {parts[0] || "0"} · 실패 {failureCost}
          {range && range.min !== range.max && ` · 대실패 ${range.max}`}
        </span>
      </header>
      {children && <div className="np-check-text">{children}</div>}
      <Outcomes results={results} />
      {range && range.max >= 5 && <p className="np-check-warn">한 번에 5 이상 잃으면 지능 판정. 성공하면 일시적 광기.</p>}
    </section>
  );
}
