import { useEffect, useMemo, useRef, useState } from 'react';
import { contours, geoPath, select, zoom, zoomIdentity, type ZoomBehavior, type ZoomTransform } from 'd3';
import { Minus, Plus, Scan, MousePointer2 } from 'lucide-react';
import { clamp, marginalValues, simulate, type BattleConfig, type Coefficients, type Upgrades } from '@/lib/combat';

const W = 650, H = 310, N = 35, LEFT = 56, TOP = 16;
const path = geoPath();
export function OptimizationChart({ config, coefficients, upgrades, onSelect, range, setRange }: {
  config: BattleConfig; coefficients: Coefficients; upgrades: Upgrades; onSelect: (u: Upgrades) => void; range: number; setRange: (n: number) => void;
}) {
  const surface = useRef<SVGRectElement>(null);
  const behavior = useRef<ZoomBehavior<SVGRectElement, unknown> | null>(null);
  const [view, setView] = useState<ZoomTransform>(zoomIdentity);
  const [hover, setHover] = useState<Upgrades | null>(null);
  const data = useMemo(() => {
    const values: number[] = [], margins: number[] = [];
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
      const u = { hp: i / (N - 1) * range, atk: (1 - j / (N - 1)) * range };
      values.push(marginalValues(config, coefficients, u).relative);
      margins.push(simulate(config, coefficients, u).margin);
    }
    return { zones: contours().size([N, N]).thresholds([-0.01, 0.01])(values), curve: contours().size([N, N]).thresholds([simulate(config, coefficients, upgrades).margin])(margins) };
  }, [config, coefficients, range, upgrades]);
  useEffect(() => {
    if (!surface.current) return;
    const z = zoom<SVGRectElement, unknown>().extent([[0, 0], [W, H]]).translateExtent([[0, 0], [W, H]]).scaleExtent([1, 8])
      .on('zoom', (event) => { setView(event.transform); setHover(null); });
    behavior.current = z;
    select(surface.current).call(z).call(z.transform, zoomIdentity);
    return () => { if (surface.current) select(surface.current).on('.zoom', null); };
  }, [range]);
  const hoverResult = hover ? simulate(config, coefficients, hover) : null;
  function location(event: React.MouseEvent<SVGRectElement>): Upgrades {
    const bounds = event.currentTarget.ownerSVGElement!.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width * 740 - LEFT;
    const y = (event.clientY - bounds.top) / bounds.height * 390 - TOP;
    return { hp: clamp(view.invertX(x) / W * range, 0, range), atk: clamp((1 - view.invertY(y) / H) * range, 0, range) };
  }
  function zoomBy(factor: number) { if (surface.current && behavior.current) select(surface.current).call(behavior.current.scaleBy, factor); }
  const mx = view.applyX(upgrades.hp / range * W), my = view.applyY((1 - upgrades.atk / range) * H);
  return <>
    <div className="chart-options"><div className="segmented" aria-label="Graph range">{[100, 200].map(n => <button key={n} className={range === n ? 'active' : ''} onClick={() => setRange(n)}>0–{n}%</button>)}</div><div className="graph-tools"><button aria-label="Zoom in" onClick={() => zoomBy(1.3)}><Plus size={15}/></button><button aria-label="Zoom out" onClick={() => zoomBy(1 / 1.3)}><Minus size={15}/></button><button aria-label="Reset graph view" onClick={() => { if (surface.current && behavior.current) select(surface.current).call(behavior.current.transform, zoomIdentity); }}><Scan size={15}/></button></div></div>
    <div className="heatmap-wrap">
      <svg viewBox="0 0 740 390" className="heatmap" role="img" aria-label="Interactive HP versus ATK optimization graph" data-testid="optimization-graph">
        <defs><clipPath id="optimization-clip"><rect width={W} height={H}/></clipPath></defs>
        <g transform={`translate(${LEFT},${TOP})`}>
          <g clipPath="url(#optimization-clip)">
            <rect width={W} height={H} fill="var(--zone-atk)"/>
            <g transform={`translate(${view.x},${view.y}) scale(${view.k})`}>
              <g transform={`scale(${W / (N - 1)},${H / (N - 1)}) translate(-0.5,-0.5)`}>
                {data.zones.map((zone, i) => <path key={i} d={path(zone) ?? ''} fill={i === 0 ? 'var(--zone-neutral)' : 'var(--zone-hp)'}/>)}
                {data.curve.map((curve, i) => <path key={i} d={path(curve) ?? ''} fill="none" stroke="var(--foreground)" strokeWidth={2} vectorEffect="non-scaling-stroke" strokeDasharray="6 4"/>)}
              </g>
            </g>
            {[0, 1, 2, 3, 4, 5].map(i => <g key={i}><line x1={i * W / 5} x2={i * W / 5} y2={H} className="chart-grid"/><line y1={i * H / 5} y2={i * H / 5} x2={W} className="chart-grid"/></g>)}
            <text x={W * 0.23} y={H * 0.23} className="zone-label">HP-FAVORED</text><text x={W * 0.75} y={H * 0.79} className="zone-label">ATK-FAVORED</text>
            <line x1={mx} x2={mx} y1={0} y2={H} className="marker-guide"/><line y1={my} y2={my} x2={W} className="marker-guide"/>
          </g>
          {mx >= 0 && mx <= W && my >= 0 && my <= H && <g transform={`translate(${mx},${my})`}><circle r={9} fill="var(--background)" stroke="var(--primary)" strokeWidth={2}/><circle r={3} fill="var(--primary)"/></g>}
          {[0, 1, 2, 3, 4, 5].map(i => <g key={i}><text x={i * W / 5} y={H + 23} textAnchor="middle" className="chart-tick">{(view.invertX(i * W / 5) / W * range).toFixed(0)}%</text><text x={-13} y={i * H / 5 + 4} textAnchor="end" className="chart-tick">{((1 - view.invertY(i * H / 5) / H) * range).toFixed(0)}%</text></g>)}
          <rect ref={surface} width={W} height={H} fill="transparent" className="chart-surface" onMouseMove={e => setHover(location(e))} onMouseLeave={() => setHover(null)} onClick={e => { if (!e.defaultPrevented) { const u = location(e); onSelect({ hp: Math.round(u.hp), atk: Math.round(u.atk) }); } }}/>
        </g>
        <text x={LEFT + W / 2} y={383} textAnchor="middle" className="axis-label">HP UPGRADE (%)</text><text transform={`translate(13,${TOP + H / 2}) rotate(-90)`} textAnchor="middle" className="axis-label">ATK UPGRADE (%)</text>
      </svg>
      {hover && hoverResult && <div className="graph-tooltip"><strong>HP +{hover.hp.toFixed(1)}% · ATK +{hover.atk.toFixed(1)}%</strong><span>Our army {hoverResult.our.toFixed(1)}% · Enemy {hoverResult.enemy.toFixed(1)}%</span><span>Victory margin {hoverResult.margin > 0 ? '+' : ''}{hoverResult.margin.toFixed(2)} pp</span></div>}
    </div>
    <div className="graph-legend"><span><i className="dot hp"/>HP-favored</span><span><i className="dot atk"/>ATK-favored</span><span><i className="dot neutral"/>Equivalent</span><span><i className="dashed"/>Equal-margin curve</span></div>
    <div className="graph-footnote"><MousePointer2 size={12}/><span>Click to select an upgrade · Scroll to zoom · Drag to pan</span><span className="mono">35 × 35 simulations</span></div>
  </>;
}
