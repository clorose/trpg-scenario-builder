import { useRef, useState } from "react";
import { Figure } from "./Figure";
import { saveHandoutImage } from "./handoutImage";
import type { HandoutProps } from "./types";

export function Handout({ title, image, plainText = "", children }: HandoutProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [shown, setShown] = useState(false);
  const [error, setError] = useState(false);
  const body = (
    <>
      <h4 className="np-handout-title">{title}</h4>
      <div className="np-handout-body">
        <Figure src={image} />
        {children}
      </div>
    </>
  );
  return (
    <section className="np-handout" aria-label={`배포 자료: ${title}`}>
      <header className="np-handout-header">
        <span className="np-handout-cut-label">배포 자료</span>
        <div className="np-actions">
          <button
            type="button"
            className="np-action"
            onClick={() => {
              setShown(true);
              dialogRef.current?.showModal();
            }}
          >
            이것만 크게 보기
          </button>
          <button type="button" className="np-action" onClick={() => saveHandoutImage(title, plainText, image).then(() => setError(false), () => setError(true))}>
            그림으로 저장
          </button>
        </div>
      </header>
      {error && <p className="np-check-warn" role="alert">그림을 만들지 못했어요.</p>}
      {body}
      <dialog ref={dialogRef} className="np-show" aria-label={title} onClose={() => setShown(false)}>
        {shown && (
          <>
            <div className="np-show-page">{body}</div>
            <button type="button" className="np-action np-show-close" onClick={() => dialogRef.current?.close()}>닫기</button>
          </>
        )}
      </dialog>
    </section>
  );
}
