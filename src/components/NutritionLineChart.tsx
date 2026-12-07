import React, { useMemo } from 'react';

export interface ChartPoint {
  label: string;
  calories: number;
  protein: number;
  carbs: number;
  fiber: number;
  fat: number;
}

interface Props {
  data: ChartPoint[];
  metric: 'calories' | 'protein' | 'carbs' | 'fiber' | 'fat';
}

const METRIC_META: Record<
  Props['metric'],
  { name: string; unit: string; stroke: string }
> = {
  calories: { name: '热量', unit: 'kcal', stroke: '#0d9488' },
  protein: { name: '蛋白质', unit: 'g', stroke: '#2563eb' },
  carbs: { name: '碳水化合物', unit: 'g', stroke: '#d97706' },
  fiber: { name: '纤维素', unit: 'g', stroke: '#16a34a' },
  fat: { name: '脂肪', unit: 'g', stroke: '#e11d48' }
};

export const NutritionLineChart: React.FC<Props> = React.memo(({ data, metric }) => {
  const meta = METRIC_META[metric];

  const { points, pathD, areaD, maxVal } = useMemo(() => {
    const width = 340;
    const height = 140;
    const padX = 22;
    const padY = 18;
    const values = data.map((d) => d[metric]);
    const rawMax = Math.max(...values, 10);
    const maxV = Math.ceil(rawMax * 1.15);

    const pts = data.map((d, idx) => {
      const x =
        data.length === 1
          ? width / 2
          : padX + (idx / (data.length - 1)) * (width - padX * 2);
      const ratio = d[metric] / maxV;
      const y = height - padY - ratio * (height - padY * 2);
      return { x, y, value: d[metric], label: d.label };
    });

    if (pts.length === 0) {
      return { points: [], pathD: '', areaD: '', maxVal: maxV };
    }

    const line = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area = `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${height - padY} L ${pts[0].x.toFixed(1)} ${height - padY} Z`;

    return { points: pts, pathD: line, areaD: area, maxVal: maxV };
  }, [data, metric]);

  if (data.length === 0) {
    return (
      <div className="h-40 flex items-center justify-center text-xs text-slate-400">
        暂无统计数据
      </div>
    );
  }

  return (
    <div className="w-full select-none">
      <div className="flex items-center justify-between text-xs text-slate-500 mb-1 px-1">
        <span>
          {meta.name}趋势（单位：{meta.unit}）
        </span>
        <span>峰值参考：{maxVal} {meta.unit}</span>
      </div>
      <svg viewBox="0 0 340 162" className="w-full h-44 overflow-visible">
        <defs>
          <linearGradient id={`grad-${metric}`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor={meta.stroke} stopOpacity="0.22" />
            <stop offset="100%" stopColor={meta.stroke} stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((r) => {
          const y = 140 - 18 - r * (140 - 36);
          return (
            <line
              key={r}
              x1="20"
              y1={y}
              x2="320"
              y2={y}
              stroke="#e2e8f0"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
          );
        })}

        {areaD && <path d={areaD} fill={`url(#grad-${metric})`} />}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke={meta.stroke}
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {points.map((p, idx) => (
          <g key={idx}>
            <circle
              cx={p.x}
              cy={p.y}
              r="3.5"
              fill="#ffffff"
              stroke={meta.stroke}
              strokeWidth="2"
            />
            <text
              x={p.x}
              y={p.y - 7}
              textAnchor="middle"
              fontSize="9"
              fill="#475569"
              fontWeight="600"
            >
              {Math.round(p.value)}
            </text>
            <text
              x={p.x}
              y="155"
              textAnchor="middle"
              fontSize="9"
              fill="#64748b"
            >
              {p.label}
            </text>
          </g>
        ))}
      </svg>
    </div>
  );
});
