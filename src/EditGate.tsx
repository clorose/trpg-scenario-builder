import { useEffect, useRef, useState, type ReactNode } from "react";

/** 같은 시나리오를 두 탭에서 고치면 한쪽 글이 사라지므로, 먼저 연 탭만 고칠 수 있게 한다. */
export function EditGate({ id, onEnter, children }: { id: string; onEnter: () => Promise<void>; children: ReactNode }) {
  const [entered, setEntered] = useState(false);
  const [waiting, setWaiting] = useState(false);
  const enter = useRef(onEnter);
  enter.current = onEnter;

  useEffect(() => {
    if (!navigator.locks) {
      setEntered(true);
      return;
    }
    const abort = new AbortController();
    const left = new Promise<void>((resolve) => abort.signal.addEventListener("abort", () => resolve()));
    const timer = setTimeout(() => setWaiting(true), 400);
    navigator.locks
      .request(`trpg-edit:${id}`, { signal: abort.signal }, async () => {
        clearTimeout(timer);
        await enter.current(); // 다른 탭이 마지막으로 저장한 내용부터 읽는다
        if (!abort.signal.aborted) setEntered(true);
        await left;
      })
      .catch(() => {}); // 차례가 오기 전에 화면을 떠남
    return () => {
      clearTimeout(timer);
      abort.abort();
    };
  }, [id]);

  if (entered) return children;
  if (!waiting) return null;
  return (
    <div className="np-page">
      <main className="np-sheet">
        <p>이 시나리오를 다른 탭에서 고치고 있어요. 그 탭을 닫으면 여기서 이어서 고칠 수 있어요.</p>
        <div className="np-actions">
          <a className="np-action" href={`#/mine/${id}`}>읽기만 하기</a>
          <a className="np-action" href="#/">시나리오 모음</a>
        </div>
      </main>
    </div>
  );
}
