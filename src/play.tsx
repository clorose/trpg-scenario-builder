import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";

/** 플레이하면서 적는 것. 시나리오 파일에는 넣지 않고 이 브라우저에만 둔다. */
type PlayState = { done: Record<string, boolean>; hp: Record<string, number>; memo: string };
type Play = { state: PlayState; set: (next: PlayState) => void };

const empty: PlayState = { done: {}, hp: {}, memo: "" };
const PlayContext = createContext<Play | null>(null);

function load(key: string): PlayState {
  try {
    return { ...empty, ...JSON.parse(localStorage.getItem(key) ?? "{}") };
  } catch {
    return empty;
  }
}

/** playKey가 없으면(샘플, 편집 화면) 기록 칸을 아예 보이지 않는다. */
export function PlayProvider({ playKey, children }: { playKey?: string; children: ReactNode }) {
  const key = `trpg-play:${playKey}`;
  const [state, setState] = useState(() => (playKey ? load(key) : empty));
  // 다른 탭에서 적은 기록을 덮어쓰지 않게 바로 따라간다
  useEffect(() => {
    if (!playKey) return;
    const onStorage = (event: StorageEvent) => {
      if (event.key === key) setState(load(key));
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, [playKey, key]);
  const play = useMemo<Play | null>(
    () =>
      playKey
        ? {
            state,
            set: (next) => {
              setState(next);
              try {
                localStorage.setItem(key, JSON.stringify(next));
              } catch {
                // 저장 공간이 없으면 이 화면에서만 기억한다
              }
            },
          }
        : null,
    [playKey, key, state],
  );
  return <PlayContext.Provider value={play}>{children}</PlayContext.Provider>;
}

export const usePlay = () => useContext(PlayContext);
export const emptyPlay = empty;

/** 이름이 같은 몬스터나 단서를 장면마다 따로 세려고 붙이는 장면 id */
export const PlayPlaceContext = createContext("");

/** 지나간 장면, 찾은 단서 표시. oldId는 장면을 나누기 전에 적은 기록 */
export function DoneCheck({ id, oldId, label, hideLabel }: { id: string; oldId?: string; label: string; hideLabel?: boolean }) {
  const play = usePlay();
  if (!play) return null;
  const { state, set } = play;
  return (
    <label className="np-done">
      <input
        type="checkbox"
        aria-label={hideLabel ? label : undefined}
        checked={Boolean(state.done[id] ?? state.done[oldId ?? ""])}
        onChange={(e) => set({ ...state, done: { ...state.done, [id]: e.target.checked } })}
      />
      {!hideLabel && label}
    </label>
  );
}

/** 남은 HP. 여러 마리면 한 마리씩 센다. 등장인물(person)은 어느 장면에서나 같은 HP다. */
export function HpCounter({ name, max, count = 1, person }: { name: string; max: number; count?: number; person?: boolean }) {
  const play = usePlay();
  const place = useContext(PlayPlaceContext);
  if (!play) return null;
  const { state, set } = play;
  return (
    <div className="np-hp">
      {Array.from({ length: Math.min(Math.max(count, 1), 12) }, (_, i) => {
        const id = person ? `${name}#${i}` : `${place}/${name}#${i}`;
        const left = state.hp[id] ?? state.hp[`${name}#${i}`] ?? max;
        const change = (next: number) => set({ ...state, hp: { ...state.hp, [id]: Math.max(0, next) } });
        const label = count > 1 ? `${i + 1}번 남은 HP` : "남은 HP";
        return (
          <div key={id} className="np-hp-row">
            <span>{label}</span>
            <button type="button" aria-label={`${label} 줄이기`} onClick={() => change(left - 1)}>−</button>
            <input type="number" min={0} aria-label={label} value={left} onChange={(e) => change(e.target.valueAsNumber || 0)} />
            <button type="button" aria-label={`${label} 늘리기`} onClick={() => change(left + 1)}>+</button>
            <span>/ {max}</span>
          </div>
        );
      })}
    </div>
  );
}
