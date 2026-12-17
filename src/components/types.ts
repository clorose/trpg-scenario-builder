/**
 * 컴포넌트 계약. 이름과 props를 이대로 지키고, 여기 있는 필드를 빠짐없이 화면에 쓴다.
 * 여기 없는 필드를 지어내지 않는다.
 * ReactNode 필드에는 글이나 다른 컴포넌트가 들어온다.
 */
import type { ReactNode } from "react";

/* ───────── 장면·묘사·시간 ───────── */
export type Mood = "normal" | "mystery" | "danger" | "success"; // 일상 / 미스터리 / 위험 / 해결
export type SceneProps = {
  id?: string; // 다른 곳에서 이 장면으로 이동할 때 쓰는 이름
  number?: number; // 장면 번호
  title: string;
  location?: string;
  mood?: Mood; // 기본 normal
  next?: string; // 이 장면이 끝나면 이어지는 곳의 id
  children: ReactNode;
};

/** 키퍼가 소리 내어 읽어 주는 글 */
export type DescriptionType = "normal" | "important" | "warning" | "revelation" | "madness"; // 일반 / 중요 / 경고 / 계시 / 광기
export type DescriptionProps = { type?: DescriptionType; children: ReactNode };

export type Importance = "normal" | "important" | "critical";
export type TimelineEventProps = { time: string; importance?: Importance; children: ReactNode };

/* ───────── 인물 ───────── */
export type NPCStatus = "calm" | "friendly" | "suspicious" | "hostile" | "afraid" | "dead"; // 평온 / 우호적 / 수상함 / 적대적 / 겁먹음 / 사망
export type NPCSectionProps = {
  name: string;
  role?: string;
  status?: NPCStatus; // NPC의 속마음
  infoId?: string; // 등장인물 소개로 가는 id
  stats?: ReactNode; // 등장인물에 적어 둔 수치
  children: ReactNode; // 이 인물의 묘사·대사·키퍼 정보
};

export type Emotion = "neutral" | "nervous" | "angry" | "afraid" | "sad" | "mad" | "whisper"; // - / 초조하게 / 화를 내며 / 겁에 질려 / 슬프게 / 광기에 차서 / 속삭이며
export type DialogueProps = { speaker?: string; emotion?: Emotion; children: ReactNode };

/* ───────── 판정 ───────── */
/**
 * SAN 체크. cost는 "성공 시 손실/실패 시 손실" (예: "1/1d6").
 * 보여 줄 것: 성공·실패·대실패 손실량(주사위면 범위까지, 대실패는 실패 손실의 최댓값),
 * 실패 최대 손실이 5 이상이면 "한 번에 5 이상 잃으면 INT 판정 → 성공하면 일시적 광기" 안내.
 * 계산은 dice.ts의 diceRange를 쓴다.
 */
export type SanCheckProps = {
  cost: string;
  children?: ReactNode; // 무엇을 보고 체크하는지
  success?: ReactNode;
  failure?: ReactNode;
};

/**
 * 기능 판정. 수치는 탐사자마다 다르므로 적지 않는다. 각자 자기 수치로 굴린다.
 */
export type Difficulty = "regular" | "hard" | "extreme"; // 보통 / 어려움 / 극단
export type SkillCheckProps = {
  skill: string;
  difficulty?: Difficulty; // 기본 regular
  opposed?: string; // 대항하는 상대
  children?: ReactNode;
  results?: { label: string; hint?: string; good: boolean; body: ReactNode }[]; // 적힌 결과만, 좋은 순서로
};

/* ───────── 진행 ───────── */
export type ChoiceOption = {
  text: string;
  skill?: string; // 필요한 기능
  to?: string; // 이동할 장면 id. 있으면 누르면 그 장면으로 이동
  note?: string; // 키퍼 메모
};
export type ChoiceProps = { prompt?: string; options: ChoiceOption[] }; // prompt 기본값 "탐사자들은 어떻게 하는가?"

/* ───────── 정보 ───────── */
/** 소리 내어 읽지 않는 키퍼용 정보. title 기본값 "키퍼 전용" */
export type KeeperInfoProps = { title?: string; children: ReactNode };

/** 단서. leadsTo가 있으면 그 장면으로 이동할 수 있다 */
export type ClueProps = { title: string; skill?: string; difficulty?: string; leadsTo?: string; fallback?: ReactNode; children: ReactNode };

/** 아이템 */
export type ItemProps = { name: string; type?: string; effect?: string; children?: ReactNode };

/** 배포 자료(편지·쪽지 등)의 내용 */
export type HandoutProps = {
  title: string;
  image?: string;
  plainText?: string; // 그림으로 저장할 때 쓰는 글
  children: ReactNode;
};

/* ───────── 적 ───────── */
export type Attack = { name: string; chance?: number; damage?: string; note?: string };
/**
 * 적(몬스터).
 * 처음엔 접혀 있고 이름·수·목격 시 SAN만 보인다. 펼치면 나머지 전부.
 */
export type EnemyStatsProps = {
  name: string;
  count?: number;
  sanCost?: string; // 목격 시 SAN 손실
  characteristics?: Partial<Record<"STR" | "CON" | "SIZ" | "DEX" | "INT" | "POW" | "APP" | "EDU", number>>;
  hp?: number;
  san?: number; // 인물의 이성
  mp?: number;
  mov?: number; // 이동
  build?: number; // 체구
  damageBonus?: string; // 피해 보너스
  armor?: string; // 장갑
  attacks?: Attack[];
  skills?: string; // 기능
  tactics?: ReactNode; // 전술
  flee?: ReactNode; // 도주 조건
  scaling?: ReactNode; // 탐사자 수에 따른 조정
  person?: boolean; // 괴물이 아니라 등장인물의 수치
  bare?: boolean; // 이름 줄과 접기 버튼 없이 수치만 보여 준다
  open?: boolean; // 처음부터 펼칠지. 기본 false
  children?: ReactNode; // 특수능력
};

/* ───────── 마법·마도서 ───────── */
export type SpellProps = { name: string; cost?: string; castingTime?: string; children?: ReactNode };
export type TomeProps = {
  name: string;
  language?: string;
  readingTime?: string;
  sanCost?: string;
  mythos?: string; // 크툴루 신화 기능 증가
  spells?: string; // 담긴 마법
  children?: ReactNode;
};

/**
 * components/index.ts는 이 이름 그대로 내보낸다:
 * Scene, Description, TimelineEvent, NPCSection, Dialogue, SanCheck, SkillCheck,
 * Choice, KeeperInfo, Clue, Item, Handout, EnemyStats, Spell, Tome,
 */
