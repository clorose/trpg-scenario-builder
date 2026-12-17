import { useContext, useRef, useState } from "react";
import { loadMaterials, saveMaterials, withIds } from "../scenario/library";
import { homesFor } from "../scenario/links";
import type { Block, BlockType, Material } from "../scenario/schema";
import { Composer } from "./Composer";
import { DeleteButton, FieldInputs, DraftContext, PathContext, TargetsContext, usePicked } from "./Fields";
import { blockDefs, isMaterial, materialTypes, summaryOf } from "./blockDefs";

export function moved<T>(items: T[], from: number, to: number): T[] {
  const next = [...items];
  next.splice(to, 0, ...next.splice(from, 1));
  return next;
}

function Adder({ nested, onAdd, onCancel }: { nested?: boolean; onAdd: (block: Block) => void; onCancel: () => void }) {
  const [materials] = useState(loadMaterials);
  const types = (Object.keys(blockDefs) as BlockType[]).filter((type) => !(nested && type === "npc"));
  return (
    <div className="ed-adder">
      <div className="ed-adder-types">
        {types.map((type) => (
          <button key={type} type="button" className="ed-mini" onClick={() => onAdd(blockDefs[type].create())}>
            {blockDefs[type].label}
          </button>
        ))}
      </div>
      {materials.length > 0 && (
        <select
          aria-label="내 자료에서 넣기"
          value=""
          onChange={(e) => {
            const found = materials.find((m) => m.id === e.target.value);
            if (found) onAdd(structuredClone(found.data));
          }}
        >
          <option value="">내 자료에서 넣기…</option>
          {materialTypes.map((type) => (
            <optgroup key={type} label={blockDefs[type].label}>
              {materials.filter((m) => m.data.type === type).map((m) => (
                <option key={m.id} value={m.id}>{m.data.name || "이름 없음"}</option>
              ))}
            </optgroup>
          ))}
        </select>
      )}
      <button type="button" className="ed-mini" onClick={onCancel}>닫기</button>
    </div>
  );
}

/** 같은 종류·이름이 이미 있으면 덮어쓰지 않고 알린다. */
function SaveMaterialButton({ block }: { block: Material }) {
  const [message, setMessage] = useState<string | null>(null);
  function save() {
    const all = loadMaterials();
    if (!block.name.trim()) return setMessage("이름을 먼저 적어 주세요.");
    if (all.some((m) => m.data.type === block.type && m.data.name === block.name)) {
      return setMessage("같은 이름이 내 자료에 이미 있어요.");
    }
    try {
      saveMaterials([...all, { id: crypto.randomUUID(), data: block }]);
      setMessage("내 자료에 저장했어요.");
    } catch (error) {
      setMessage((error as Error).message);
    }
  }
  return (
    <>
      <button type="button" className="ed-mini" onClick={save}>내 자료에 저장</button>
      {message && <span className="ed-hint" role="status">{message}</span>}
    </>
  );
}

export function BlockList({
  blocks,
  onChange,
  nested,
  onFocusBlock,
}: {
  blocks: Block[];
  onChange: (next: Block[]) => void;
  nested?: boolean;
  onFocusBlock?: (index: number) => void;
}) {
  const { characters, homes, sendBlock, scenarioId } = useContext(TargetsContext);
  const path = useContext(PathContext);
  const draft = useContext(DraftContext);
  const listRef = useRef<HTMLDivElement>(null);
  const summary = (block: Block) =>
    summaryOf(block).replaceAll("**", "") ||
    (block.type === "npc" && characters.find(([id]) => id === block.character)?.[1]) ||
    "비어 있음";
  const [open, setOpen] = useState<number | null>(null);
  const [adderAt, setAdderAt] = useState<number | null>(null);

  usePicked((part, isLast) => {
    const index = Number(part);
    if (!(index < blocks.length)) return;
    setOpen(index);
    if (isLast) setTimeout(() => listRef.current?.children[index]?.scrollIntoView({ block: "start", behavior: "smooth" }), 80);
  });

  function focus(index: number) {
    setOpen(index);
    onFocusBlock?.(index);
  }
  function add(index: number, block: Block) {
    onChange([...blocks.slice(0, index), block, ...blocks.slice(index)]);
    setAdderAt(null);
    focus(index);
  }
  function move(from: number, to: number) {
    onChange(moved(blocks, from, to));
    setAdderAt(null);
    focus(to);
  }
  const adder = (index: number) =>
    adderAt === index && <Adder nested={nested} onAdd={(b) => add(index, b)} onCancel={() => setAdderAt(null)} />;

  return (
    <div className="ed-blocks" ref={listRef}>
      {blocks.map((block, i) => {
        const def = blockDefs[block.type];
        const isOpen = open === i;
        return (
          <div key={i} className={`ed-block${isOpen ? " ed-block--open" : ""}`}>
            <button
              type="button"
              className="ed-block-head"
              aria-expanded={isOpen}
              onClick={() => (isOpen ? setOpen(null) : focus(i))}
            >
              <span className="ed-block-type">{def.label}</span>
              <span className="ed-block-summary">{summary(block)}</span>
            </button>
            {isOpen && (
              <div className="ed-block-body">
                <PathContext.Provider value={`${path}/${i}`}>
                  <DraftContext.Provider value={(block.type === "npc" && block.id) || `${draft}/${i}`}>
                    <FieldInputs
                      fields={def.fields}
                      values={block}
                      onChange={(next) => onChange(blocks.map((b, j) => (j === i ? (next as Block) : b)))}
                    />
                  </DraftContext.Provider>
                </PathContext.Provider>
                <div className="ed-tools">
                  <button type="button" className="ed-mini" disabled={i === 0} onClick={() => move(i, i - 1)}>위로</button>
                  <button type="button" className="ed-mini" disabled={i === blocks.length - 1} onClick={() => move(i, i + 1)}>
                    아래로
                  </button>
                  {blocks.length > 2 && (
                    <select className="ed-mini" aria-label="블록 순서" value={i} onChange={(e) => move(i, Number(e.target.value))}>
                      {blocks.map((_, j) => <option key={j} value={j}>{j + 1}번째</option>)}
                    </select>
                  )}
                  <button type="button" className="ed-mini" onClick={() => setAdderAt(i + 1)}>아래에 추가</button>
                  <button type="button" className="ed-mini" onClick={() => add(i + 1, withIds([structuredClone(block)], true)[0])}>복제</button>
                  {sendBlock && (
                    <select
                      className="ed-mini"
                      aria-label="다른 곳으로 옮기기"
                      value=""
                      onChange={(e) => {
                        setOpen(null);
                        setAdderAt(null);
                        sendBlock(block, e.target.value, () => onChange(blocks.filter((_, j) => j !== i)));
                      }}
                    >
                      <option value="">다른 곳으로 옮기기…</option>
                      {homesFor(block, homes, path).map(({ id, label, depth }) => (
                        <option key={id} value={id}>{"\u00a0\u00a0\u00a0".repeat(depth)}{label}</option>
                      ))}
                    </select>
                  )}
                  {isMaterial(block) && <SaveMaterialButton key={`${block.type}:${block.name}`} block={block} />}
                  <DeleteButton
                    className="ed-mini"
                    onDelete={() => {
                      onChange(blocks.filter((_, j) => j !== i));
                      setOpen(null);
                      setAdderAt(null);
                    }}
                  />
                </div>
              </div>
            )}
            {i + 1 < blocks.length && adder(i + 1)}
          </div>
        );
      })}
      {adder(blocks.length) || (
        <button type="button" className="ed-add" onClick={() => setAdderAt(blocks.length)}>+ 블록 추가</button>
      )}
      <Composer key={draft} draftKey={scenarioId && `${scenarioId}:${draft}`} onAdd={(added) => onChange([...blocks, ...(nested ? added.filter((b) => b.type !== "npc") : added)])} />
    </div>
  );
}
