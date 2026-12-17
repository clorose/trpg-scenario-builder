import { useState } from "react";
import type { Block } from "../scenario/schema";
import { blockDefs } from "./blockDefs";
import { composeBlocks } from "./compose";

const example = `창밖은 안개뿐이다. 차가 멈춘다.

노인: "얼른 돌아가소."

키퍼: 노인은 범을 알고 있다.

판정: 관찰력 (어려움)
길가를 살펴본다.
성공: 발자국이 보인다.
실패: 안개뿐이다.

SAN 0/1d4: 시체를 본다.`;

const keyOf = (draftKey: string) => `trpg-draft:${draftKey}`;

function readDraft(draftKey?: string) {
  try {
    return (draftKey && localStorage.getItem(keyOf(draftKey))) || "";
  } catch {
    return "";
  }
}

/** 블록으로 넣은 글. 되돌리기를 해도 다시 꺼낼 수 있게 화면을 떠날 때까지 둔다. */
const lastAdded = new Map<string, string>();

/** 줄글을 한 번에 써서 블록 여러 개로 넣는다. draftKey가 있으면 넣지 않은 글도 남겨 둔다. */
export function Composer({ draftKey, onAdd }: { draftKey?: string; onAdd: (blocks: Block[]) => void }) {
  const [text, setText] = useState(() => readDraft(draftKey));
  const [open, setOpen] = useState(text !== "");
  const [clicked, setClicked] = useState(false); // 남긴 글 때문에 저절로 열렸을 때는 화면을 끌고 내려가지 않는다
  const show = () => {
    setClicked(true);
    setOpen(true);
  };
  const blocks = composeBlocks(text);
  const counts = new Map<string, number>();
  for (const { type } of blocks) counts.set(blockDefs[type].label, (counts.get(blockDefs[type].label) ?? 0) + 1);

  function change(next: string) {
    setText(next);
    if (!draftKey) return;
    try {
      if (next) localStorage.setItem(keyOf(draftKey), next);
      else localStorage.removeItem(keyOf(draftKey));
    } catch {
      // 쓰던 글을 남기지 못해도 이 화면에서는 그대로 쓸 수 있다
    }
  }
  function add() {
    if (blocks.length === 0) return;
    if (draftKey) lastAdded.set(draftKey, text);
    onAdd(blocks);
    change("");
  }

  const added = draftKey && !text ? lastAdded.get(draftKey) : undefined;
  const reopen = added && (
    <button type="button" className="ed-mini" onClick={() => { change(added); show(); }}>방금 넣은 글 다시 열기</button>
  );

  if (!open) {
    return (
      <>
        <button type="button" className="ed-add" onClick={show}>{text ? "글로 이어 쓰기 (아직 안 넣은 글이 있어요)" : "글로 이어 쓰기"}</button>
        {reopen}
      </>
    );
  }
  return (
    <div className="ed-composer">
      <textarea
        aria-label="글로 이어 쓰기"
        rows={8}
        autoFocus={clicked}
        value={text}
        placeholder={example}
        onChange={(e) => change(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter" && (e.metaKey || e.ctrlKey) && !e.nativeEvent.isComposing) add();
        }}
      />
      <p className="ed-hint">
        평소처럼 쓰면 묘사가 돼요. 빈 줄로 나누고 <b>이름: "대사"</b>, <b>키퍼:</b>, <b>판정:</b>, <b>SAN 0/1d4:</b>, <b>단서:</b>로 시작하면 그 블록으로 바뀌어요. 빈 줄 다음은 다시 묘사가 되니, 키퍼 메모가 길면 문단마다 <b>키퍼:</b>를 붙이세요.
      </p>
      <div className="ed-tools">
        <button type="button" className="ed-mini ed-mini--primary" disabled={blocks.length === 0} onClick={add}>블록으로 넣기</button>
        <button type="button" className="ed-mini" onClick={() => setOpen(false)}>접기</button>
        {reopen}
        {text && <span className="ed-hint">아직 시나리오에 안 들어갔어요.</span>}
        <span className="ed-hint" role="status">{[...counts].map(([label, n]) => `${label} ${n}`).join(" · ")}</span>
      </div>
    </div>
  );
}
