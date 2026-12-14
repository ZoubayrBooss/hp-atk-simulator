import { useMemo, useState } from 'react';
import { line, scaleLinear } from 'd3';
import type { BattleResult } from '@/lib/combat';
const series = [
  { id: 'ourSelected', name: 'Our army · upgraded', color: 'var(--primary)', baseline: false, army: 'our' },
  { id: 'enemySelected', name: 'Enemy · upgraded', color: 'var(--danger)', baseline: false, army: 'enemy' },
  { id: 'ourBaseline', name: 'Our army · baseline', color: 'var(--baseline-our)', baseline: true, army: 'our' },
  { id: 'enemyBaseline', name: 'Enemy · baseline', color: 'var(--baseline-enemy)', baseline: true, army: 'enemy' },
] as const;
export function EvolutionChart({ baseline, selected, duration }: { baseline: BattleResult; selected: BattleResult; duration: number }) {
  const [hidden, setHidden] = useState<string[]>([]);
  const [time, setTime] = useState<number | null>(null);
  const x = useMemo(() => scaleLinear().domain([0, duration]).range([52, 705]), [duration]);
  const y = scaleLinear().domain([0, 100]).range([194, 15]);
  const sampleAt = (result: BattleResult) => result.samples.find(s => s.time >= (time ?? 0)) ?? result.samples.at(-1);
  return <>
    <svg className="evolution-chart" viewBox="0 0 740 232" role="img" aria-label="Army strength over battle time" onMouseLeave={() => setTime(null)} onMouseMove={e => { const b = e.currentTarget.getBoundingClientRect(); setTime(Math.max(0, Math.min(duration, x.invert((e.clientX - b.left) / b.width * 740)))); }}>
      {[0, 25, 50, 75, 100].map(v => <g key={v}><line x1={52} x2={705} y1={y(v)} y2={y(v)} className="chart-grid"/><text x={40} y={y(v) + 4} textAnchor="end" className="chart-tick">{v}%</text></g>)}
      {[0, 1, 2, 3, 4, 5].map(i => <text key={i} x={x(duration * i / 5)} y={215} textAnchor="middle" className="chart-tick">{(duration * i / 5).toFixed(0)}s</text>)}
      {series.filter(s => !hidden.includes(s.id)).map(s => { const data = s.baseline ? baseline.samples : selected.samples; return <path key={s.id} d={line<(typeof data)[number]>().x(d => x(d.time)).y(d => y(d[s.army]))(data) ?? ''} fill="none" stroke={s.color} strokeWidth={s.baseline ? 1.7 : 2.6} strokeDasharray={s.baseline ? '5 5' : ''}/>; })}
      {time !== null && <line x1={x(time)} x2={x(time)} y1={15} y2={194} className="marker-guide"/>}
    </svg>
    {time !== null && <div className="evolution-readout mono">{time.toFixed(1)}s · Our army {sampleAt(selected)?.our.toFixed(1)}% · Enemy {sampleAt(selected)?.enemy.toFixed(1)}%</div>}
    <div className="evolution-legend">{series.map(s => <button key={s.id} className={hidden.includes(s.id) ? 'disabled-curve' : ''} aria-pressed={!hidden.includes(s.id)} onClick={() => setHidden(prev => prev.includes(s.id) ? prev.filter(id => id !== s.id) : [...prev, s.id])}><i style={{ background: s.color }}/>{s.name}</button>)}</div>
  </>;
}
