import type { KeeperInfoProps } from "./types";

export function KeeperInfo({ title, children }: KeeperInfoProps) {
  return (
    <aside className="np-keeper-info" aria-label={title ? `키퍼 메모: ${title}` : "키퍼 메모"}>
      <header className="np-keeper-header">
        <span className="np-keeper-stamp">키퍼 메모</span>
        {title && <strong className="np-keeper-title">{title}</strong>}
      </header>
      <div className="np-keeper-body">{children}</div>
    </aside>
  );
}
