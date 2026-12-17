import { NPCContext, useNewspaper } from "./context";
import type { NPCSectionProps, NPCStatus } from "./types";

const statusLabel: Record<NPCStatus, string> = {
  calm: "평온",
  friendly: "우호적",
  suspicious: "수상함",
  hostile: "적대적",
  afraid: "겁먹음",
  dead: "사망",
};

export function NPCSection({ name, role, status, infoId, stats, children }: NPCSectionProps) {
  const { navigateToScene } = useNewspaper();
  return (
    <details className="np-npc np-fold" open>
      <summary className="np-npc-header">
        <div className="np-npc-title-group">
          <span className="np-npc-kicker">NPC</span>
          <h3 className="np-npc-name">{name}</h3>
          {role && <p className="np-npc-role">{role}</p>}
        </div>

        {status && (
          <div className={`np-npc-status np-npc-status--${status}`}>
            <span className="np-npc-status-prefix">상태</span>
            <span className="np-npc-status-value">
              {status === "dead" ? "† " : ""}
              {statusLabel[status]}
            </span>
          </div>
        )}
      </summary>

      <NPCContext.Provider value={name}>
        <div className="np-npc-body">
          {children}
          {stats}
          {infoId && (
            <button type="button" className="np-jump" onClick={() => navigateToScene(infoId)}>인물 정보 보기</button>
          )}
        </div>
      </NPCContext.Provider>
    </details>
  );
}
