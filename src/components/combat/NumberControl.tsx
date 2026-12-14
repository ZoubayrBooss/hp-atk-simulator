import { Info } from 'lucide-react';
import { clamp } from '@/lib/combat';
export function NumberControl({ label, value, onChange, min = 0, max = 100, step = 1, suffix = '%', help, slider = false, tone = '' }: {
  label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; suffix?: string; help: string; slider?: boolean; tone?: string;
}) {
  const id = label.toLowerCase().replace(/[^a-z]+/g, '-');
  return <div className={`number-control ${tone}`}><div className="control-top"><label htmlFor={id}>{label} <span className="info-tip" tabIndex={0} aria-label={help}><Info size={12}/><span className="tip-content">{help}</span></span></label><div className="number-box"><input id={id} type="number" min={min} max={max} step={step} value={value} onChange={e => { const n = Number(e.target.value); if (Number.isFinite(n)) onChange(clamp(n, min, max)); }}/><span>{suffix}</span></div></div>{slider && <><input type="range" aria-label={`${label} slider`} min={min} max={max} step={step} value={value} style={{ '--progress': `${(value - min) / (max - min) * 100}%` } as React.CSSProperties} onChange={e => onChange(Number(e.target.value))}/><div className="range-labels"><span>{min}{suffix}</span><span>{max}{suffix}</span></div></>}</div>;
}
