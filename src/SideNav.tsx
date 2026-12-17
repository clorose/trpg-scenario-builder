import { useState } from "react";
import { DoneCheck, emptyPlay, usePlay } from "./play";
import { DeleteButton } from "./editor/Fields";
import { searchScenario, type Found } from "./scenario/search";
import type { Scenario } from "./scenario/schema";

export function SearchBox({ scenario, onPick, id }: { scenario: Scenario; onPick: (found: Found) => void; id: string }) {
  const [query, setQuery] = useState("");
  const found = searchScenario(scenario, query);
  return (
    <div className="np-search">
      <input
        id={id}
        type="search"
        aria-label="내용 찾기"
        className="np-index-search"
        placeholder="내용 찾기"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
      />
      {query.trim() && (
        <div className="np-search-results" role="status">
          <p>{found.length > 0 ? `${found.length}곳에 있어요.` : "찾는 내용이 없어요."}</p>
          <ul>
            {found.map((f, i) => (
              <li key={i}>
                <button type="button" onClick={() => onPick(f)}>
                  <strong>{f.label}</strong>
                  <span>{f.snippet}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

/** 좁은 화면에서는 장면 목록 아래에도 보이므로 id를 따로 받는다. */
export function PlayNotes({ id }: { id: string }) {
  const play = usePlay();
  if (!play) return null;
  const { state, set } = play;
  return (
    <div className="np-side-notes">
      <label htmlFor={id}>진행 메모</label>
      <textarea id={id} rows={3} value={state.memo} onChange={(e) => set({ ...state, memo: e.target.value })} />
      <DeleteButton className="ed-mini" label="진행 기록 지우기" onDelete={() => set(emptyPlay)} />
      <p>지나간 장면, 찾은 단서, 남은 HP, 메모는 이 브라우저에만 저장돼요.</p>
    </div>
  );
}

/** PC에서 왼쪽에 늘 보이는 장면 목록 */
export function SideNav({
  scenario,
  before,
  after,
  current,
  onGo,
  onPick,
}: {
  scenario: Scenario;
  before: { id: string; title: string }[];
  after: { id: string; title: string }[];
  current: string | null;
  onGo: (id: string) => void;
  onPick: (found: Found) => void;
}) {
  const link = (id: string, title: string) => (
    <button type="button" className="np-side-link" aria-current={current === id ? "location" : undefined} onClick={() => onGo(id)}>
      {title}
    </button>
  );
  return (
    <aside className="np-side" aria-label="장면 이동과 진행 기록">
      <SearchBox scenario={scenario} onPick={onPick} id="np-side-search" />
      <ul>
        <li><button type="button" className="np-side-link" onClick={() => onGo("np-top")}>첫 화면</button></li>
        {before.map((s) => <li key={s.id}>{link(s.id, s.title)}</li>)}
        {scenario.scenes.map((s, i) => (
          <li key={s.id}>
            {s.part && s.part !== scenario.scenes[i - 1]?.part && <span className="np-side-part">{s.part}</span>}
            <div className="np-side-scene">
              <DoneCheck id={s.id} label={`${s.title} 지나감`} hideLabel />
              {link(s.id, `${s.number ?? "-"}. ${s.title || "제목 없는 장면"}`)}
            </div>
          </li>
        ))}
        {after.map((s) => <li key={s.id}>{link(s.id, s.title)}</li>)}
      </ul>
      <PlayNotes id="np-side-memo" />
    </aside>
  );
}
