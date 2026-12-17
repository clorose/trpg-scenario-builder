import { useEffect, useState } from "react";
import { FileButton } from "../FileButton";
import { BlockView } from "../scenario/Blocks";
import { exportMaterials, loadMaterials, loadRemovedMaterials, saveMaterials, saveRemovedMaterials, type MaterialEntry } from "../scenario/library";
import { parseMaterials, type Material } from "../scenario/schema";
import { DeleteButton, FieldInputs } from "./Fields";
import { blockDefs, materialTypes } from "./blockDefs";

export function Materials() {
  const [entries, setEntries] = useState(loadMaterials);
  const [openId, setOpenId] = useState<string | null>(null);
  const [errors, setErrors] = useState<string[]>([]);

  const [removed, setRemoved] = useState(loadRemovedMaterials);

  // 다른 탭에서 고친 자료를 덮어쓰지 않게 바로 따라간다
  useEffect(() => {
    const onStorage = () => {
      setEntries(loadMaterials());
      setRemoved(loadRemovedMaterials());
      setOpenId(null);
    };
    const listener = (event: StorageEvent) => event.key?.startsWith("trpg-materials") && onStorage();
    window.addEventListener("storage", listener);
    return () => window.removeEventListener("storage", listener);
  }, []);

  function commitRemoved(next: MaterialEntry[]) {
    saveRemovedMaterials(next);
    setRemoved(next);
  }

  /** 지운 목록에 먼저 남기고 나서 지운다. */
  function remove(entry: MaterialEntry) {
    try {
      commitRemoved([entry, ...removed]);
    } catch (error) {
      return setErrors([(error as Error).message]);
    }
    commit(entries.filter((e) => e.id !== entry.id));
  }

  function restore(entry: MaterialEntry) {
    if (commit([...entries, entry])) commitRemoved(removed.filter((e) => e.id !== entry.id));
  }

  /** 저장했으면 true */
  function commit(next: MaterialEntry[]) {
    setEntries(next);
    try {
      saveMaterials(next);
      setErrors([]);
      return true;
    } catch (error) {
      setErrors([(error as Error).message]);
      return false;
    }
  }

  function add(type: Material["type"]) {
    const entry = { id: crypto.randomUUID(), data: blockDefs[type].create() as Material };
    commit([...entries, entry]);
    setOpenId(entry.id);
  }

  async function importFiles(files: File[]) {
    const failed: string[] = [];
    const added: MaterialEntry[] = [];
    for (const file of files) {
      try {
        added.push(...parseMaterials(await file.text()).map((data) => ({ id: crypto.randomUUID(), data })));
      } catch (error) {
        failed.push(`${file.name}: ${(error as Error).message}`);
      }
    }
    if (added.length > 0) commit([...entries, ...added]);
    if (failed.length > 0) setErrors(failed);
  }

  return (
    <div className="np-page">
      <main className="np-sheet">
        <header className="np-lib-masthead">
          <h1 className="np-masthead-title">내 자료</h1>
        </header>
        <div className="np-actions np-lib-toolbar">
          <a className="np-action" href="#/">시나리오 모음</a>
          <FileButton onFiles={importFiles}>불러오기</FileButton>
          <button type="button" className="np-action" disabled={entries.length === 0} onClick={() => exportMaterials(entries)}>
            내보내기
          </button>
        </div>

        {errors.length > 0 && (
          <div className="np-lib-error" role="alert">
            {errors.map((message) => <p key={message}>{message}</p>)}
          </div>
        )}

        {materialTypes.map((type) => {
          const def = blockDefs[type];
          const list = entries.filter((e) => e.data.type === type);
          return (
            <section key={type} className="np-lib-section" aria-labelledby={`mat-${type}`}>
              <header className="np-lib-header">
                <h2 id={`mat-${type}`}>{def.label}</h2>
                <button type="button" className="np-action np-action--primary" onClick={() => add(type)}>새로 등록</button>
              </header>
              {list.length === 0 && <p className="np-lib-empty">아직 없습니다.</p>}
              {list.map(({ id, data }) => {
                const isOpen = openId === id;
                return (
                  <div key={id} className={`ed-block ed-material${isOpen ? " ed-block--open" : ""}`}>
                    <button type="button" className="ed-block-head" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : id)}>
                      <span className="ed-block-summary">{data.name || "이름 없음"}</span>
                    </button>
                    {isOpen && (
                      <div className="ed-block-body ed-material-body">
                        <div>
                          <FieldInputs
                            fields={def.fields}
                            values={data}
                            onChange={(next) => commit(entries.map((e) => (e.id === id ? { id, data: next as Material } : e)))}
                          />
                          <div className="ed-tools">
                            <DeleteButton className="ed-mini" onDelete={() => remove({ id, data })} />
                          </div>
                        </div>
                        <div><BlockView block={data} open /></div>
                      </div>
                    )}
                  </div>
                );
              })}
            </section>
          );
        })}

        {removed.length > 0 && (
          <section className="np-lib-section" aria-labelledby="mat-removed">
            <header className="np-lib-header">
              <h2 id="mat-removed">지운 자료</h2>
            </header>
            <ul className="np-lib-list">
              {removed.map((entry) => (
                <li key={entry.id} className="np-lib-item">
                  <div className="np-lib-main">
                    <h3 className="np-lib-title">{entry.data.name || "이름 없음"}</h3>
                    <p className="np-lib-meta">{blockDefs[entry.data.type].label}</p>
                  </div>
                  <div className="np-actions">
                    <button type="button" className="np-action" onClick={() => restore(entry)}>되돌리기</button>
                    <DeleteButton className="np-action" label="완전히 지우기" onDelete={() => commitRemoved(removed.filter((e) => e.id !== entry.id))} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}
      </main>
    </div>
  );
}
