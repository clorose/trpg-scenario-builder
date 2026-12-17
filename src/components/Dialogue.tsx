import { useEnclosingNPC } from "./context";
import type { DialogueProps, Emotion } from "./types";

const emotionLabel: Record<Emotion, string | null> = {
  neutral: null,
  nervous: "초조하게",
  angry: "화를 내며",
  afraid: "겁에 질려",
  sad: "슬프게",
  mad: "광기에 차서",
  whisper: "속삭이며",
};

export function Dialogue({ speaker, emotion = "neutral", children }: DialogueProps) {
  const enclosingNpc = useEnclosingNPC();
  const displaySpeaker = speaker ?? enclosingNpc;
  const moodText = emotionLabel[emotion];

  return (
    <figure className={`np-dialogue np-dialogue--${emotion}`}>
      {(displaySpeaker || moodText) && (
        <figcaption className="np-dialogue-meta">
          {displaySpeaker && <span className="np-dialogue-speaker">{displaySpeaker}</span>}
          {moodText && <span className={`np-dialogue-emotion np-dialogue-emotion--${emotion}`}>{moodText}</span>}
        </figcaption>
      )}
      <blockquote className="np-dialogue-quote">
        <div className="np-dialogue-text">{children}</div>
      </blockquote>
    </figure>
  );
}
