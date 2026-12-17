import { useEffect, useState } from "react";
import { EditGate } from "./EditGate";
import { Editor } from "./editor/Editor";
import { Materials } from "./editor/Materials";
import { Library } from "./Library";
import { Reader } from "./Reader";
import { loadMine, loadSamples, titleOf, type Entry } from "./scenario/library";

/** 파일 이름이 한글이면 주소에서는 %로 바뀌어 있다. */
function decodeId(id: string) {
  try {
    return decodeURIComponent(id);
  } catch {
    return id;
  }
}

/** 주소: #/ 모음, #/sample/<경로>, #/mine/<id>, #/edit/<id>, #/materials */
function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onChange = () => {
      setHash(location.hash);
      window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("hashchange", onChange);
    return () => window.removeEventListener("hashchange", onChange);
  }, []);
  const [, kind, id] = hash.match(/^#\/(sample|mine|edit|materials)(?:\/(.+))?$/) ?? [];
  return { kind, id: id && decodeId(id) };
}

export default function App() {
  const { kind, id } = useRoute();
  const [mine, setMine] = useState<Entry[] | null>(null); // null: 아직 읽는 중
  const [failed, setFailed] = useState(false);
  const reload = () => loadMine().then(setMine, () => setFailed(true));
  const [samples, setSamples] = useState<Entry[] | null>(null);
  const reloadSamples = () => loadSamples().then(setSamples, () => setSamples([]));
  useEffect(() => {
    void reload();
    void reloadSamples();
  }, []);

  // 샘플 파일이 바뀌면 보던 화면을 그 자리에서 새 내용으로 바꾼다.
  useEffect(() => {
    const onFiles = () => void reloadSamples();
    import.meta.hot?.on("scenario-files", onFiles);
    return () => import.meta.hot?.off("scenario-files", onFiles);
  }, []);

  const entry = id ? ((kind === "sample" ? samples : mine) ?? []).find((e) => e.id === id) : undefined;
  const title = entry ? titleOf(entry.scenario) : kind === "materials" ? "내 자료" : "시나리오 모음";
  useEffect(() => {
    document.title = title;
  }, [title]);

  if (failed) return <p className="np-lib-empty">브라우저 저장 공간을 열지 못했습니다. 시크릿 창이라면 일반 창에서 열어 주세요.</p>;
  if (!mine || !samples) return null;
  if (kind === "materials") return <Materials />;
  if (entry && kind === "edit") {
    return (
      <EditGate key={entry.id} id={entry.id} onEnter={reload}>
        <Editor
          id={entry.id}
          initial={entry.scenario}
          onSaved={(scenario) => setMine((all) => all && all.map((e) => (e.id === entry.id ? { ...e, scenario } : e)))}
        />
      </EditGate>
    );
  }
  if (entry) {
    return (
      <Reader
        key={`${kind}/${id}`}
        id={entry.id}
        scenario={entry.scenario}
        editHref={kind === "mine" ? `#/edit/${entry.id}` : undefined}
      />
    );
  }
  return <Library mine={mine} samples={samples} onChange={reload} />;
}
