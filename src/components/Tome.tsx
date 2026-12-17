import { StatCells } from "./StatCells";
import type { TomeProps } from "./types";

export function Tome({ name, language, readingTime, sanCost, mythos, spells, children }: TomeProps) {
  return (
    <section className="np-table-box" aria-label={`마도서: ${name}`}>
      <header className="np-table-header">
        <div className="np-table-header-left">
          <span className="np-table-slug np-tome-slug">마도서</span>
          <strong className="np-skill-name">{name}</strong>
        </div>
      </header>
      <div className="np-lore-body">
        <StatCells
          cells={[
            ["언어", language],
            ["읽는 시간", readingTime],
            ["SAN 손실", sanCost],
            ["크툴루 신화", mythos],
            ["담긴 마법", spells],
          ]}
        />
        {children && <div className="np-enemy-text">{children}</div>}
      </div>
    </section>
  );
}
