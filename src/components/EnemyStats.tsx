import { useId, useState } from "react";
import { HpCounter } from "../play";
import type { EnemyStatsProps } from "./types";

export const charNames = { STR: "근력", CON: "건강", SIZ: "크기", DEX: "민첩", INT: "지능", POW: "정신력", APP: "외모", EDU: "교육" } as const;
const charOrder = Object.keys(charNames) as (keyof typeof charNames)[];

export function EnemyStats({
  name,
  count,
  sanCost,
  characteristics,
  hp: givenHp,
  san,
  mp: givenMp,
  mov,
  build,
  damageBonus,
  armor,
  attacks,
  skills,
  tactics,
  flee,
  scaling,
  person = false,
  bare = false,
  open = false,
  children,
}: EnemyStatsProps) {
  const [isOpen, setIsOpen] = useState(open || bare);
  const detailsId = useId();

  // 적지 않은 HP와 MP는 룰대로 계산한다: HP (CON+SIZ)/10, MP POW/5
  const { CON, SIZ, POW } = characteristics ?? {};
  const hp = givenHp ?? (CON !== undefined && SIZ !== undefined ? Math.floor((CON + SIZ) / 10) : undefined);
  const mp = givenMp ?? (POW !== undefined ? Math.floor(POW / 5) : undefined);

  const charEntries = characteristics && charOrder.some((key) => characteristics[key] !== undefined)
    ? charOrder
        .map((key) => ({ key, value: characteristics[key] ?? "—" }))
    : [];

  const vitals: { label: string; value: string }[] = [];
  if (bare && sanCost) vitals.push({ label: "목격 시 SAN", value: sanCost });
  if (hp !== undefined) vitals.push({ label: "HP", value: String(hp) });
  if (san !== undefined || (person && charEntries.length > 0)) vitals.push({ label: "SAN (이성)", value: String(san ?? "—") });
  if (mp !== undefined) vitals.push({ label: "MP", value: String(mp) });
  if (mov !== undefined) vitals.push({ label: "이동", value: String(mov) });
  if (build !== undefined) vitals.push({ label: "체구", value: String(build) });
  if (damageBonus !== undefined) vitals.push({ label: "피해 보너스", value: damageBonus });
  if (armor !== undefined) vitals.push({ label: "장갑", value: armor });

  return (
    <section className={`np-enemy${isOpen ? " np-enemy--open" : ""}${person ? " np-enemy--person" : ""}${bare ? " np-enemy--bare" : ""}`} aria-label={`${person ? "수치" : "적"}: ${name}`}>
      {!bare && <button
        type="button"
        className="np-enemy-summary"
        aria-expanded={isOpen}
        aria-controls={detailsId}
        onClick={() => setIsOpen((prev) => !prev)}
      >
        <div className="np-enemy-summary-main">
          {!person && <span className="np-enemy-slug">적</span>}
          <div className="np-enemy-headline-row">
            <strong className="np-enemy-name">{person ? "수치" : name}</strong>
            {count !== undefined && <span className="np-enemy-meta-box">개체 수: {count}</span>}
            {sanCost && <span className="np-enemy-meta-box np-enemy-meta-box--san">목격 SAN {sanCost}</span>}
          </div>
        </div>
        <span className="np-enemy-toggle">
          {isOpen ? "접기 ▴" : "펼치기 ▾"}
        </span>
      </button>}

      {isOpen && (
        <div id={detailsId} className="np-enemy-details">
          {(charEntries.length > 0 || vitals.length > 0) && <div className="np-enemy-numbers">
          {charEntries.length > 0 && (
            <div className="np-enemy-block">
              <h4 className="np-enemy-block-title">능력치</h4>
              <dl className="np-enemy-chars">
                {charEntries.map(({ key, value }) => (
                  <div key={key} className="np-enemy-char-cell">
                    <dt>{charNames[key]}</dt>
                    <dd>{value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          {vitals.length > 0 && (
            <div className="np-enemy-block">
              <h4 className="np-enemy-block-title">체력과 전투</h4>
              <dl className="np-enemy-vitals">
                {vitals.map((item) => (
                  <div key={item.label} className="np-enemy-vital-cell">
                    <dt>{item.label}</dt>
                    <dd>{item.value}</dd>
                  </div>
                ))}
              </dl>
            </div>
          )}

          </div>}

          {hp !== undefined && <HpCounter name={name} max={hp} count={count} person={person} />}

          {attacks && attacks.length > 0 && (
            <div className="np-enemy-block">
              <h4 className="np-enemy-block-title">공격</h4>
              <div className="np-enemy-attacks" role="table" aria-label="공격 목록">
                <div className="np-attack-row np-attack-row--head" role="row">
                  <span role="columnheader">공격</span>
                  <span role="columnheader">확률</span>
                  <span role="columnheader">피해</span>
                  <span role="columnheader">비고</span>
                </div>
                {attacks.map((atk, idx) => (
                  <div key={`${idx}-${atk.name}`} className="np-attack-row" role="row">
                    <span className="np-attack-name" role="cell" data-label="공격">
                      {atk.name}
                    </span>
                    <span className="np-attack-chance" role="cell" data-label="확률">
                      {atk.chance === undefined ? "—" : `${atk.chance}%`}
                    </span>
                    <span className="np-attack-damage" role="cell" data-label="피해">
                      {atk.damage ?? "—"}
                    </span>
                    <span className="np-attack-note" role="cell" data-label="비고">
                      {atk.note ?? "—"}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {skills && (
            <div className="np-enemy-block">
              <h4 className="np-enemy-block-title">기능</h4>
              <p className="np-enemy-text">{skills}</p>
            </div>
          )}

          {children && (
            <div className="np-enemy-block">
              <h4 className="np-enemy-block-title">특수능력</h4>
              <div className="np-enemy-text">{children}</div>
            </div>
          )}

          {tactics && (
            <div className="np-enemy-block">
              <h4 className="np-enemy-block-title">전술</h4>
              <div className="np-enemy-text">{tactics}</div>
            </div>
          )}

          {flee && (
            <div className="np-enemy-block">
              <h4 className="np-enemy-block-title">도주 조건</h4>
              <div className="np-enemy-text">{flee}</div>
            </div>
          )}

          {scaling && (
            <div className="np-enemy-block">
              <h4 className="np-enemy-block-title">탐사자 수에 따른 조정</h4>
              <div className="np-enemy-text">{scaling}</div>
            </div>
          )}
        </div>
      )}
    </section>
  );
}
