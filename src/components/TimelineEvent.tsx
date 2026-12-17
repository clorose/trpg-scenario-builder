import type { Importance, TimelineEventProps } from "./types";

const importanceLabel: Record<Importance, string | null> = {
  normal: null,
  important: "중요",
  critical: "결정적",
};

export function TimelineEvent({ time, importance = "normal", children }: TimelineEventProps) {
  return (
    <div className={`np-timeline np-timeline--${importance}`} data-importance={importance}>
      <div className="np-timeline-stamp">
        {importanceLabel[importance] && <span className="np-timeline-kind">{importanceLabel[importance]}</span>}
        <time className="np-timeline-time">{time}</time>
      </div>
      <div className="np-timeline-body">{children}</div>
    </div>
  );
}
