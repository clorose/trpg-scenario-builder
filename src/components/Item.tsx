import type { ItemProps } from "./types";

export function Item({ name, type, effect, children }: ItemProps) {
  return (
    <aside className="np-item" aria-label={`아이템: ${name}`}>
      <header className="np-item-header">
        <span className="np-item-kicker">아이템</span>
        {type && <span className="np-item-type">{type}</span>}
      </header>

      <div className="np-item-main">
        <strong className="np-item-name">{name}</strong>
        {children && <div className="np-item-desc">{children}</div>}
      </div>

      {effect && (
        <div className="np-item-effect">
          <span className="np-item-effect-tag">효과</span>
          <span className="np-item-effect-text">{effect}</span>
        </div>
      )}
    </aside>
  );
}
