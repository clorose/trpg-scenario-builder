import { useId, useMemo, useState } from "react";
import { formatPageLabel } from "./components/context";
import { linksOf } from "./scenario/links";
import type { Scenario } from "./scenario/schema";

const NODE_W = 184;
const NODE_H = 62;
const GAP_X = 26;
const GAP_Y = 58;
const BAND_H = 50;
const LANE = 12;
const PAD = 14;
const PER_ROW = 4;

type Node = {
  id: string;
  page: string;
  title: string;
  mood: string;
  part: string;
  row: number;
  x: number;
  y: number;
  warning?: string;
};
type Edge = { key: string; from: Node; to: Node; labels: string[]; path: string; labelX: number; labelY: number };

const short = (text: string, max: number) => ([...text].length > max ? `${[...text].slice(0, max).join("")}…` : text);

/** 같은 묶음 안에서는 이어지는 순서대로 아래로, 나란한 장면은 옆으로 놓는다. */
export function layoutFlow(scenario: Scenario) {
  const endings = scenario.endings ?? [];
  const links = linksOf(scenario);
  const raw = [
    ...scenario.scenes.map((s) => ({
      id: s.id, page: formatPageLabel(s.number), title: s.title || "제목 없는 장면", mood: s.mood ?? "normal", part: s.part ?? "",
    })),
    ...endings.map((e) => ({ id: e.id, page: "엔딩", title: e.title || "제목 없는 엔딩", mood: e.mood ?? "normal", part: "엔딩" })),
  ];
  const order = new Map(raw.map((n, i) => [n.id, i]));

  // 이어진 같은 이름끼리 한 묶음
  const bands: { label: string; items: typeof raw }[] = [];
  for (const item of raw) {
    const last = bands.at(-1);
    if (last && last.label === item.part) last.items.push(item);
    else bands.push({ label: item.part, items: [item] });
  }

  const hasIn = new Set(links.filter((l) => l.from !== l.to).map((l) => l.to));
  const hasOut = new Set(links.filter((l) => l.from !== l.to).map((l) => l.from));
  const lastScene = scenario.scenes.at(-1)?.id;
  const warningOf = (id: string, isEnding: boolean) => {
    const noIn = !hasIn.has(id) && order.get(id) !== 0;
    const noOut = !isEnding && !hasOut.has(id) && !(endings.length === 0 && id === lastScene);
    if (noIn && noOut) return "아무 데도 안 이어짐";
    if (noIn) return "여기로 오는 길 없음";
    if (noOut) return "다음 갈 곳 없음";
    return undefined;
  };

  const nodes = new Map<string, Node>();
  const bandLines: { label: string; y: number }[] = [];
  const rows: Node[][] = [];
  let y = PAD;
  for (const band of bands) {
    const inBand = new Set(band.items.map((i) => i.id));
    const depth = new Map<string, number>();
    for (const item of band.items) {
      const before = links.filter((l) => l.to === item.id && inBand.has(l.from) && order.get(l.from)! < order.get(item.id)!);
      depth.set(item.id, Math.max(0, ...before.map((l) => depth.get(l.from)! + 1)));
    }
    if (band.label) {
      bandLines.push({ label: band.label, y });
      y += BAND_H;
    }
    const deepest = Math.max(...depth.values());
    for (let d = 0; d <= deepest; d += 1) {
      const same = band.items.filter((i) => depth.get(i.id) === d);
      for (let start = 0; start < same.length; start += PER_ROW) {
        const row = same.slice(start, start + PER_ROW).map((item): Node => ({
          ...item,
          row: rows.length,
          x: 0,
          y,
          warning: warningOf(item.id, endings.some((e) => e.id === item.id)),
        }));
        row.forEach((node) => nodes.set(node.id, node));
        rows.push(row);
        y += NODE_H + GAP_Y;
      }
    }
  }
  const widest = Math.max(1, ...rows.map((r) => r.length));
  const inner = widest * NODE_W + (widest - 1) * GAP_X;
  for (const row of rows) {
    const width = row.length * NODE_W + (row.length - 1) * GAP_X;
    row.forEach((node, i) => (node.x = PAD + (inner - width) / 2 + i * (NODE_W + GAP_X)));
  }

  const grouped = new Map<string, { from: Node; to: Node; labels: string[] }>();
  for (const link of links) {
    if (link.from === link.to) continue;
    const key = `${link.from}>${link.to}`;
    const group = grouped.get(key) ?? { from: nodes.get(link.from)!, to: nodes.get(link.to)!, labels: [] };
    if (link.label) group.labels.push(link.label);
    grouped.set(key, group);
  }

  let lanes = 0;
  const edges = [...grouped].map(([key, { from, to, labels }]): Edge => {
    const x1 = from.x + NODE_W / 2;
    const y1 = from.y + NODE_H;
    const x2 = to.x + NODE_W / 2;
    const y2 = to.y - 2;
    if (to.row === from.row + 1) {
      const bend = (y2 - y1) / 2;
      return {
        key, from, to, labels,
        path: `M${x1} ${y1} C${x1} ${y1 + bend} ${x2} ${y2 - bend} ${x2} ${y2}`,
        labelX: (x1 + x2) / 2,
        labelY: (y1 + y2) / 2,
      };
    }
    // 멀리 건너뛰거나 되돌아가는 길은 오른쪽 바깥으로 돌린다.
    const lane = PAD + inner + 16 + LANE * lanes;
    const offset = 8 + (lanes % 4) * 4;
    lanes += 1;
    const startX = x1 + 24;
    const endX = x2 + 24;
    return {
      key, from, to, labels,
      path: `M${startX} ${y1} V${y1 + offset} H${lane} V${y2 - offset - 4} H${endX} V${y2}`,
      labelX: lane,
      labelY: (y1 + y2) / 2,
    };
  });

  return {
    nodes: [...nodes.values()],
    edges,
    bandLines,
    width: PAD * 2 + inner + (lanes > 0 ? 16 + LANE * lanes : 0),
    height: y - GAP_Y + PAD,
  };
}

/** 장면이 어떻게 이어지는지 한눈에 보여 준다. 상자를 누르면 onPick으로 알린다. */
export function FlowMap({ scenario, onPick }: { scenario: Scenario; onPick: (id: string) => void }) {
  const { nodes, edges, bandLines, width, height } = useMemo(() => layoutFlow(scenario), [scenario]);
  const [focus, setFocus] = useState<string | null>(null);
  const arrow = useId();
  const loose = nodes.filter((n) => n.warning).length;
  const touches = (e: Edge) => e.from.id === focus || e.to.id === focus;
  const focused = nodes.find((n) => n.id === focus);

  return (
    <section className="np-flow" aria-label="장면 흐름">
      <p className="np-flow-note">
        {loose > 0 ? <strong>이어지지 않은 곳이 {loose}군데 있어요. 빨간 표시를 보세요.</strong> : "모든 장면이 이어져 있어요."}
      </p>
      <div className="np-flow-scroll">
        <div className="np-flow-canvas" style={{ width, height }}>
          {bandLines.map((band) => (
            <h3 key={`${band.y}`} className="np-flow-band" style={{ top: band.y }}>{band.label}</h3>
          ))}
          <svg width={width} height={height} aria-hidden="true">
            <defs>
              <marker id={arrow} viewBox="0 0 8 8" refX="7" refY="4" markerUnits="userSpaceOnUse" markerWidth="11" markerHeight="11" orient="auto">
                <path d="M0 0 L8 4 L0 8 Z" fill="context-stroke" />
              </marker>
            </defs>
            {edges.map((e) => (
              <path
                key={e.key}
                d={e.path}
                className={`np-flow-edge${focus ? (touches(e) ? " np-flow-edge--on" : " np-flow-edge--off") : ""}`}
                markerEnd={`url(#${arrow})`}
              />
            ))}
          </svg>
          {nodes.map((node) => (
            <button
              key={node.id}
              type="button"
              className={`np-flow-node np-flow-node--${node.mood}${node.warning ? " np-flow-node--loose" : ""}`}
              style={{ left: node.x, top: node.y, width: NODE_W, height: NODE_H }}
              title={node.title}
              onClick={() => onPick(node.id)}
              onMouseEnter={() => setFocus(node.id)}
              onMouseLeave={() => setFocus(null)}
              onFocus={() => setFocus(node.id)}
              onBlur={() => setFocus(null)}
            >
              <span className="np-flow-page">
                {node.page}
                {node.warning && <strong className="np-flow-warning">{node.warning}</strong>}
              </span>
              <span className="np-flow-title">{node.title}</span>
            </button>
          ))}
          {focused &&
            edges.filter((e) => touches(e) && e.labels.length > 0).map((e) => (
              <span key={e.key} className="np-flow-label" style={{ left: e.labelX, top: e.labelY }}>
                {short(e.labels.join(" / "), 26)}
              </span>
            ))}
        </div>
      </div>
      <details className="np-flow-list">
        <summary>글로 보기</summary>
        <ul>
          {edges.map((e) => (
            <li key={e.key}>
              {e.from.title} → {e.to.title}
              {e.labels.length > 0 && ` (${e.labels.join(" / ")})`}
            </li>
          ))}
        </ul>
      </details>
    </section>
  );
}
