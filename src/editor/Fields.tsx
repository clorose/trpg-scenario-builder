import { createContext, useContext, useEffect, useId, useRef, useState, type ReactNode } from "react";
import type { Home } from "../scenario/links";
import type { Block } from "../scenario/schema";
import { withIds } from "../scenario/library";
import { BlockList, moved } from "./BlockList";
import type { Field } from "./blockDefs";
import { readPicture } from "./pictures";

type Values = Record<string, unknown>;

type Option = [value: string, label: string];

/** 고르기 칸에서 쓰는 목록: 장면과 엔딩, 등장인물, 블록을 옮겨 넣을 곳 */
type Targets = {
  places: Option[];
  characters: Option[];
  homes: Home[];
  /** 넣지 않은 글을 시나리오마다 따로 남기려고 쓰는 id */
  scenarioId?: string;
  /** 블록을 다른 곳 맨 뒤로 옮긴다. remove는 지금 자리에서 빼는 일. */
  sendBlock?: (block: Block, homeId: string, remove: () => void) => void;
};
export const TargetsContext = createContext<Targets>({ places: [], characters: [], homes: [] });

/** 지금 칸이 있는 자리. 예: 장면id/2/0/1 (세 번째 블록의 첫 경우 안 두 번째 블록) */
export const PathContext = createContext("");
/** 넣지 않은 글을 남기는 이름. 순서가 바뀌어도 따라가게 번호 대신 id로 잇는다. */
export const DraftContext = createContext("");
/** 미리보기나 찾기에서 고른 자리. 거기까지 차례로 펼친다. */
export type Picked = { path: string; at: number };
export const PickedContext = createContext<Picked | null>(null);

/** 고른 자리가 이 목록 안이면 그 항목을 펼친다. 나중에 다시 그려질 때는 따르지 않게 잠깐만 받는다. */
export function usePicked(open: (part: string, isLast: boolean) => void) {
  const path = useContext(PathContext);
  const picked = useContext(PickedContext);
  const latest = useRef(open);
  latest.current = open;
  useEffect(() => {
    if (!picked || Date.now() - picked.at > 1000 || !picked.path.startsWith(`${path}/`)) return;
    const [part, ...rest] = picked.path.slice(path.length + 1).split("/");
    latest.current(part, rest.length === 0);
  }, [picked, path]);
}

/** 두 번 눌러야 지워지는 버튼 */
export function DeleteButton({ onDelete, className, label = "삭제" }: { onDelete: () => void; className: string; label?: string }) {
  const [confirming, setConfirming] = useState(false);
  return (
    <button
      type="button"
      className={confirming ? `${className} np-action--danger` : className}
      onBlur={() => setConfirming(false)}
      onClick={() => (confirming ? onDelete() : setConfirming(true))}
    >
      {confirming ? "정말 삭제" : label}
    </button>
  );
}

function Labeled({ field, children }: { field: { label: string; hint?: string; half?: boolean }; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className={`ed-field${field.half ? " ed-field--half" : ""}`}>
      <label htmlFor={id}>{field.label}</label>
      {children(id)}
      {field.hint && <p className="ed-hint">{field.hint}</p>}
    </div>
  );
}

function PictureInput({ value, label, onChange }: { value?: string; label: string; onChange: (next?: string) => void }) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState<string | null>(null);
  // 그림을 읽는 동안 다른 칸을 고쳤을 수 있으니, 다 읽은 때의 내용에 넣는다. 칸이 닫혔으면 넣지 않는다.
  const latest = useRef<typeof onChange | null>(null);
  useEffect(() => {
    latest.current = onChange;
    return () => {
      latest.current = null;
    };
  }, [onChange]);
  async function pick(file: File | undefined) {
    if (!file) return;
    try {
      const picture = await readPicture(file);
      latest.current?.(picture);
      setError(null);
    } catch (e) {
      setError((e as Error).message);
    }
  }
  return (
    <div className="ed-field">
      <span className="ed-label">{label}</span>
      {value && <img className="ed-picture" src={value} alt="넣은 그림" />}
      <div className="ed-tools">
        <button type="button" className="ed-mini" onClick={() => inputRef.current?.click()}>{value ? "그림 바꾸기" : "그림 고르기"}</button>
        {value && <button type="button" className="ed-mini" onClick={() => onChange(undefined)}>그림 빼기</button>}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        aria-label={label}
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          void pick(file);
        }}
      />
      {error && <p className="ed-hint" role="alert">{error}</p>}
    </div>
  );
}

/** 미리보기에서는 경우를 번호로, 인물과 엔딩을 id로 가리킨다. */
function itemPart(item: Values, i: number) {
  return item.when === undefined ? (item.id as string | undefined) ?? String(i) : String(i);
}

function ListInput({ field, items, onChange }: { field: Extract<Field, { kind: "list" }>; items: Values[]; onChange: (next: Values[]) => void }) {
  const [open, setOpen] = useState<number | null>(null);
  const { itemLabel, titleKey } = field;
  const path = useContext(PathContext);
  const draft = useContext(DraftContext);
  const listRef = useRef<HTMLDivElement>(null);
  usePicked((part, isLast) => {
    const index = titleKey ? items.findIndex((item, i) => item.id === part || String(i) === part) : -1;
    if (index < 0) return;
    setOpen(index);
    if (isLast) setTimeout(() => listRef.current?.children[index]?.scrollIntoView({ block: "start", behavior: "smooth" }), 80);
  });
  const inputs = (item: Values, i: number) => (
    <PathContext.Provider value={titleKey ? `${path}/${itemPart(item, i)}` : path}>
      <DraftContext.Provider value={(item.id as string) ?? `${draft}/${i}`}>
        <FieldInputs fields={field.fields} values={item} onChange={(next) => onChange(items.map((o, j) => (j === i ? next : o)))} />
      </DraftContext.Provider>
    </PathContext.Provider>
  );
  function move(from: number, to: number) {
    onChange(moved(items, from, to));
    setOpen(to);
  }
  return (
    <fieldset className="ed-group">
      <legend>{field.label}</legend>
      <div className={titleKey ? "ed-blocks" : undefined} ref={listRef}>
        {items.map((item, i) => {
          const isOpen = open === i;
          if (!titleKey) {
            return (
              <div key={i} className="ed-list-item">
                <div className="ed-list-head">
                  <span>{itemLabel} {i + 1}</span>
                  <DeleteButton className="ed-mini" onDelete={() => onChange(items.filter((_, j) => j !== i))} />
                </div>
                {inputs(item, i)}
              </div>
            );
          }
          return (
            <div key={(item.id as string) ?? i} className={`ed-block${isOpen ? " ed-block--open" : ""}`}>
              <button type="button" className="ed-block-head" aria-expanded={isOpen} onClick={() => setOpen(isOpen ? null : i)}>
                <span className="ed-block-type">{itemLabel} {i + 1}</span>
                <span className="ed-block-summary">{(item[titleKey] as string) || "비어 있음"}</span>
              </button>
              {isOpen && (
                <div className="ed-block-body">
                  {inputs(item, i)}
                  <div className="ed-tools">
                    <button type="button" className="ed-mini" disabled={i === 0} onClick={() => move(i, i - 1)}>{itemLabel} 위로</button>
                    <button type="button" className="ed-mini" disabled={i === items.length - 1} onClick={() => move(i, i + 1)}>
                      {itemLabel} 아래로
                    </button>
                    <button
                      type="button"
                      className="ed-mini"
                      onClick={() => {
                        const copy = structuredClone(item);
                        if (copy.id) copy.id = field.create().id;
                        if (copy.blocks) copy.blocks = withIds(copy.blocks as Block[], true);
                        onChange([...items.slice(0, i + 1), copy, ...items.slice(i + 1)]);
                        setOpen(i + 1);
                      }}
                    >
                      복제
                    </button>
                    <DeleteButton
                      className="ed-mini"
                      label={`${itemLabel} 삭제`}
                      onDelete={() => {
                        onChange(items.filter((_, j) => j !== i));
                        setOpen(null);
                      }}
                    />
                  </div>
                </div>
              )}
            </div>
          );
        })}
        <button
          type="button"
          className="ed-add"
          onClick={() => {
            onChange([...items, field.create()]);
            setOpen(items.length);
          }}
        >
          + {itemLabel} 추가
        </button>
      </div>
    </fieldset>
  );
}

function FieldInput({ field, values, onChange }: { field: Field; values: Values; onChange: (next: Values) => void }) {
  const targets = useContext(TargetsContext);
  const value = values[field.key];
  const set = (next: unknown) => onChange({ ...values, [field.key]: next });
  const setText = (next: string, required?: boolean) => set(next === "" && !required ? undefined : next);

  switch (field.kind) {
    case "text":
      return (
        <Labeled field={field}>
          {(id) => <input id={id} type="text" value={(value as string) ?? ""} onChange={(e) => setText(e.target.value, field.required)} />}
        </Labeled>
      );
    case "long":
      return (
        <Labeled field={field}>
          {(id) => <textarea id={id} rows={2} value={(value as string) ?? ""} onChange={(e) => setText(e.target.value, field.required)} />}
        </Labeled>
      );
    case "number":
      return (
        <Labeled field={field}>
          {(id) => (
            <input
              id={id}
              type="number"
              value={(value as number) ?? ""}
              onChange={(e) => set(Number.isNaN(e.target.valueAsNumber) ? undefined : e.target.valueAsNumber)}
            />
          )}
        </Labeled>
      );
    case "select":
    case "place":
    case "character": {
      const options: Option[] =
        field.kind === "select"
          ? field.options
          : [["", "없음"], ...(field.kind === "place" ? targets.places : targets.characters)];
      const current = (value as string) ?? "";
      // 기본값("normal" 등)은 빈 값과 같다. 그 밖에 목록에 없는 값은 그대로 보여 준다.
      const isDefault = ["normal", "neutral", "regular"].includes(current);
      const unknown = !isDefault && !options.some(([v]) => v === current);
      return (
        <Labeled field={field}>
          {(id) => (
            <select id={id} value={isDefault ? "" : current} onChange={(e) => setText(e.target.value)}>
              {options.map(([v, label]) => (
                <option key={v} value={v}>{label}</option>
              ))}
              {unknown && <option value={current}>{field.kind === "select" ? current : `목록에 없음 (${current})`}</option>}
            </select>
          )}
        </Labeled>
      );
    }
    case "group":
      return (
        <fieldset className="ed-group ed-group--stats">
          <legend>{field.label}</legend>
          <FieldInputs fields={field.fields} values={(value as Values) ?? {}} onChange={set} />
        </fieldset>
      );
    case "list":
      return <ListInput field={field} items={(value as Values[]) ?? []} onChange={set} />;
    case "image":
      return <PictureInput label={field.label} value={value as string | undefined} onChange={set} />;
    case "blocks":
      return (
        <fieldset className="ed-group">
          <legend>{field.label}</legend>
          <BlockList nested={field.nested} blocks={(value as Block[]) ?? []} onChange={set} />
        </fieldset>
      );
  }
}

export function FieldInputs({ fields, values, onChange }: { fields: Field[]; values: Values; onChange: (next: Values) => void }) {
  return (
    <div className="ed-fields">
      {fields.map((field) => (
        <FieldInput key={field.key} field={field} values={values} onChange={onChange} />
      ))}
    </div>
  );
}
