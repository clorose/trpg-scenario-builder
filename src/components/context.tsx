import { createContext, useContext } from "react";
import type { Mood } from "./types";

export type SceneRecord = {
  id?: string;
  domId: string;
  number?: number;
  title: string;
  location?: string;
  mood: Mood;
  label?: string; // 장면 번호 대신 쓰는 이름. 예: 엔딩
};

export type NewspaperContextValue = {
  registerScene: (record: SceneRecord, el: HTMLElement | null) => void;
  unregisterScene: (domId: string) => void;
  scenesById: ReadonlyMap<string, SceneRecord>;
  navigateToScene: (targetId: string) => void;
  scrollToIndex: () => void;
  /** 내 시나리오를 읽을 때만 있다 */
  editScene?: (sceneId: string) => void;
};

const defaultScenesById: ReadonlyMap<string, SceneRecord> = new Map();

function fallbackNavigate(targetId: string) {
  if (typeof document === "undefined") return;
  const el = document.getElementById(targetId);
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  }
}

function fallbackScrollToIndex() {
  if (typeof document === "undefined") return;
  const el = document.getElementById("front-page-index");
  if (el) {
    el.scrollIntoView({ behavior: "smooth", block: "start" });
  } else {
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
}

export const NewspaperContext = createContext<NewspaperContextValue>({
  registerScene: () => {},
  unregisterScene: () => {},
  scenesById: defaultScenesById,
  navigateToScene: fallbackNavigate,
  scrollToIndex: fallbackScrollToIndex,
});

export function useNewspaper(): NewspaperContextValue {
  return useContext(NewspaperContext);
}

export const NPCContext = createContext<string | null>(null);

export function useEnclosingNPC(): string | null {
  return useContext(NPCContext);
}

export function recordLabel(record: SceneRecord): string {
  return record.label ?? formatPageLabel(record.number);
}

export function formatPageLabel(number?: number): string {
  return number !== undefined ? `장면 ${number}` : "장면";
}
