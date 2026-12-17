import { useRef, type ReactNode } from "react";

/** JSON 파일을 골라 넘긴다. */
export function FileButton({ onFiles, children }: { onFiles: (files: File[]) => void; children: ReactNode }) {
  const inputRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <button type="button" className="np-action" onClick={() => inputRef.current?.click()}>{children}</button>
      <input
        ref={inputRef}
        type="file"
        accept=".json,application/json"
        multiple
        hidden
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = "";
          onFiles(files);
        }}
      />
    </>
  );
}
