/** 값이 있는 칸만 보여 주는 작은 표 */
export function StatCells({ cells }: { cells: [label: string, value: string | undefined][] }) {
  const filled = cells.filter(([, value]) => value);
  if (filled.length === 0) return null;
  return (
    <dl className="np-enemy-vitals">
      {filled.map(([label, value]) => (
        <div key={label} className="np-enemy-vital-cell">
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
