import { useEffect, useState, type ReactNode } from "react";
import { DeleteButton } from "./editor/Fields";
import { FileButton } from "./FileButton";
import { addMine, backupState, blankScenario, exportScenario, loadRemoved, forgetRemoved, loadMine, removeMine, restoreRemoved, titleOf, unreadable, type Entry, type Removed } from "./scenario/library";
import { parseScenario, systemLabel } from "./scenario/schema";

function ScenarioCard({ entry, href, children }: { entry: Entry; href: string; children: ReactNode }) {
  const { meta, system } = entry.scenario;
  return (
    <li className="np-lib-item">
      <div className="np-lib-main">
        <span className="np-lib-system">{systemLabel[system]}</span>
        <h3 className="np-lib-title">
          <a href={href}>{titleOf(entry.scenario)}</a>
        </h3>
        <p className="np-lib-meta">{[meta.era, meta.players, meta.length].filter(Boolean).join(" · ")}</p>
        {meta.summary && <p className="np-lib-summary">{meta.summary}</p>}
      </div>
      <div className="np-actions">
        {children}
      </div>
    </li>
  );
}

export function Library({ mine, samples, onChange }: { mine: Entry[]; samples: Entry[]; onChange: () => Promise<void> }) {
  const [errors, setErrors] = useState<string[]>([]);
  const [removed, setRemoved] = useState<Removed[]>([]);
  const reloadRemoved = () => loadRemoved().then(setRemoved);
  useEffect(() => void reloadRemoved(), []);

  /** 목록을 바꾸는 일을 하고 두 목록을 다시 읽는다. */
  async function change(work: () => Promise<void>) {
    try {
      await work();
      setErrors([]);
    } catch (error) {
      setErrors([(error as Error).message]);
    }
    await Promise.all([onChange(), reloadRemoved()]);
  }

  async function importFiles(files: File[]) {
    const failed: string[] = [];
    for (const file of files) {
      try {
        await addMine(parseScenario(await file.text()));
      } catch (error) {
        failed.push(`${file.name}: ${error instanceof Error ? error.message : "읽지 못했습니다."}`);
      }
    }
    setErrors(failed);
    await onChange();
  }

  async function create() {
    try {
      const id = await addMine(blankScenario());
      await onChange();
      location.hash = `#/edit/${id}`;
    } catch (error) {
      setErrors([(error as Error).message]);
    }
  }

  const [copied, setCopied] = useState<{ id: string; title: string } | null>(null);

  /** 다른 탭에서 고쳤을 수 있으니 저장된 것을 다시 읽어서 내보낸다. */
  async function exportLatest({ id, scenario }: Entry) {
    const latest = (await loadMine()).find((e) => e.id === id);
    exportScenario(latest?.scenario ?? scenario, id);
  }

  /** 같은 제목이 이미 있으면 번호를 붙여 구별한다. */
  async function copySample({ scenario }: Entry) {
    const titles = new Set(mine.map((e) => titleOf(e.scenario)));
    let title = titleOf(scenario);
    for (let n = 2; titles.has(title); n += 1) title = `${titleOf(scenario)} ${n}`;
    try {
      const id = await addMine({ ...scenario, meta: { ...scenario.meta, title } });
      setErrors([]);
      setCopied({ id, title });
      await onChange();
    } catch (error) {
      setErrors([(error as Error).message]);
    }
  }

  return (
    <div className="np-page">
      <main className="np-sheet">
        <header className="np-lib-masthead">
          <h1 className="np-masthead-title">시나리오 모음</h1>
        </header>

        <section className="np-lib-section" aria-labelledby="lib-mine">
          <header className="np-lib-header">
            <h2 id="lib-mine">내 시나리오</h2>
            <div className="np-actions">
              <a className="np-action" href="#/materials">내 자료</a>
              <FileButton onFiles={importFiles}>불러오기</FileButton>
              <button type="button" className="np-action np-action--primary" onClick={create}>새로 만들기</button>
            </div>
          </header>

          {errors.length > 0 && (
            <div className="np-lib-error" role="alert">
              {errors.map((message) => (
                <p key={message}>{message}</p>
              ))}
            </div>
          )}

          {unreadable > 0 && (
            <p className="np-lib-note">읽지 못한 시나리오가 {unreadable}개 있어요. 지우지 않고 이 브라우저에 그대로 두었어요.</p>
          )}
          {mine.length > 0 && <p className="np-lib-note">여기서 만든 시나리오는 이 브라우저에만 저장돼요. 다른 곳에도 남기려면 내보내기로 파일을 받아 두세요.</p>}

          {mine.length === 0 ? (
            <p className="np-lib-empty">아직 없습니다. 새로 만들거나 샘플을 복사해서 시작하세요.</p>
          ) : (
            <ul className="np-lib-list">
              {mine.map((entry) => (
                <ScenarioCard key={entry.id} entry={entry} href={`#/mine/${entry.id}`}>
                  <span className="np-lib-backup">{backupState(entry)}</span>
                  <a className="np-action np-action--primary" href={`#/mine/${entry.id}`}>보기</a>
                  <a className="np-action" href={`#/edit/${entry.id}`}>편집</a>
                  <button type="button" className="np-action" onClick={() => void change(() => exportLatest(entry))}>
                    내보내기
                  </button>
                  <DeleteButton
                    className="np-action"
                    onDelete={() => void change(() => removeMine(entry))}
                  />
                </ScenarioCard>
              ))}
            </ul>
          )}
        </section>

        {removed.length > 0 && (
          <section className="np-lib-section" aria-labelledby="lib-removed">
            <header className="np-lib-header">
              <h2 id="lib-removed">지운 시나리오</h2>
            </header>
            <p className="np-lib-note">되돌리거나 완전히 지울 때까지 여기에 남아 있어요.</p>
            <ul className="np-lib-list">
              {removed.map((item) => (
                <li key={item.key} className="np-lib-item">
                  <div className="np-lib-main">
                    <h3 className="np-lib-title">{titleOf(item.scenario)}</h3>
                    <p className="np-lib-meta">{new Date(item.at).toLocaleString("ko-KR", { dateStyle: "medium", timeStyle: "short" })}에 지움</p>
                  </div>
                  <div className="np-actions">
                    <button type="button" className="np-action" onClick={() => void change(() => restoreRemoved(item))}>되돌리기</button>
                    <DeleteButton className="np-action" label="완전히 지우기" onDelete={() => void change(() => forgetRemoved(item.key))} />
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="np-lib-section" aria-labelledby="lib-sample">
          <header className="np-lib-header">
            <h2 id="lib-sample">샘플</h2>
          </header>
          <p className="np-lib-note" role="status">
            {copied ? <>내 시나리오에 복사했어요: {copied.title}. <a href={`#/edit/${copied.id}`}>편집하기</a></> : "샘플은 보기만 할 수 있어요. 고치려면 내 시나리오로 복사하세요."}
          </p>
          <ul className="np-lib-list">
            {samples.map((entry) => (
              <ScenarioCard key={entry.id} entry={entry} href={`#/sample/${entry.id}`}>
                <a className="np-action np-action--primary" href={`#/sample/${entry.id}`}>보기</a>
                <button type="button" className="np-action" onClick={() => copySample(entry)}>
                  내 시나리오로 복사
                </button>
              </ScenarioCard>
            ))}
          </ul>
        </section>
      </main>
    </div>
  );
}
