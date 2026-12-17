import type { DescriptionProps, DescriptionType } from "./types";

const typeLabel: Record<Exclude<DescriptionType, "normal">, string> = {
  important: "중요",
  warning: "경고",
  revelation: "계시",
  madness: "광기",
};

export function Description({ type = "normal", children }: DescriptionProps) {
  if (type === "normal") {
    return <div className="np-desc np-desc--normal">{children}</div>;
  }

  return (
    <div className={`np-desc np-desc--${type}`} data-desc-type={type}>
      <div className="np-desc-kicker">
        <span className="np-desc-slug">{typeLabel[type]}</span>
      </div>
      <div className="np-desc-content">{children}</div>
    </div>
  );
}
