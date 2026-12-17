import { StatCells } from "./StatCells";
import type { SpellProps } from "./types";

export function Spell({ name, cost, castingTime, children }: SpellProps) {
  return (
    <section className="np-table-box np-san" aria-label={`마법: ${name}`}>
      <header className="np-table-header np-san-header">
        <div className="np-table-header-left">
          <span className="np-table-slug np-san-slug">마법</span>
          <strong className="np-skill-name">{name}</strong>
        </div>
      </header>
      <div className="np-lore-body">
        <StatCells cells={[["비용", cost], ["시전 시간", castingTime]]} />
        {children && <div className="np-enemy-text">{children}</div>}
      </div>
    </section>
  );
}
