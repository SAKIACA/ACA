import React, { useMemo } from 'react';

export interface WeightPoint {
  label: string;
  weight: number | null;
}

interface Props {
  data: WeightPoint[];
  periodLabel: string;
}

export const WeightLineChart: React.FC<Props> = React.memo(({ data, periodLabel }) => {
  const { validPoints, pathD, areaD, minW, maxW } = useMemo(() => {
    const width = 340;
    const height = 136;
    const padX = 22;
    const padY = 20;

    const mapped = data.map((d, idx) => {
      const x =
        data.length === 1
          ? width / 2
          : padX + (idx / Math.max(data.length - 1, 1)) * (width - padX * 2);
      return { ...d, idx, x };
    });

    const nums = mapped
      .map((m) => m.weight)
      .filter((w): w is number => w !== null && Number.isFinite(w));

    if (nums.length === 0) {
      return { validPoints: [], pathD: '', areaD: '', minW: 0, maxW: 0 };
    }

    const rawMin = Math.min(...nums);
    const rawMax = Math.max(...nums);
    const span = Math.max(rawMax - rawMin, 1);
    const minVal = Number((rawMin - span * 0.25).toFixed(1));
    const maxVal = Number((rawMax + span * 0.25).toFixed(1));
    const denom = Math.max(maxVal - minVal, 0.1);

    const pts = mapped
      .filter((m): m is typeof m & { weight: number } => m.weight !== null)
      .map((m) => {
        const ratio = (m.weight - minVal) / denom;
        const y = height - padY - ratio * (height - padY * 2);
        return { x: m.x, y, weight: m.weight, label: m.label };
      });

    const line = pts
      .map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
      .join(' ');
    const area =
      pts.length > 1
        ? `${line} L ${pts[pts.length - 1].x.toFixed(1)} ${height - padY} L ${pts[0].x.toFixed(1)} ${height - padY} Z`
        : '';

    return { validPoints: pts, pathD: line, areaD: area, minW: minVal, maxW: maxVal };
  }, [data]);

  if (validPoints.length === 0) {
    return (
      <div className="h-36 flex items-center justify-center text-xs text-slate-400 bg-slate-50/70 rounded-xl">
        {periodLabel}暂无已保存的体重记录，输入体重并点击“保存记录”即可生成折线图
      </div>
    );
  }

  const latest = validPoints[validPoints.length - 1].weight;
  const first = validPoints[0].weight;
  const diff = Number((latest - first).toFixed(1));

  return (
    <div className="w-full select-none">
      <div className="flex items-center justify-between text-xs text-slate-500 mb-1 px-1">
        <span>
          {periodLabel}体重变化（区间 {minW}~{maxW} kg）
        </span>
        <span
          className={`font-semibold ${
            diff > 0 ? 'text-emerald-600' : diff < 0 ? 'text-blue-600' : 'text-slate-500'
          }`}
        >
          变化：{diff > 0 ? `+${diff}` : diff} kg
        </span>
      </div>

      <svg viewBox="0 0 340 158" className="w-full h-40 overflow-visible">
        <defs>
          <linearGradient id="weight-grad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#0d9488" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#0d9488" stopOpacity="0.01" />
          </linearGradient>
        </defs>

        {[0.25, 0.5, 0.75, 1].map((r) => {
          const y = 136 - 20 - r * (136 - 40);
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

        {areaD && <path d={areaD} fill="url(#weight-grad)" />}
        {pathD && (
          <path
            d={pathD}
            fill="none"
            stroke="#0d9488"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        )}

        {validPoints.map((p, idx) => (
          <g key={idx}>
            <circle
              cx={p.x}
              cy={p.y}
              r="3.5"
              fill="#ffffff"
              stroke="#0d9488"
              strokeWidth="2"
            />
            <text
              x={p.x}
              y={p.y - 7}
              textAnchor="middle"
              fontSize="9"
              fill="#334155"
              fontWeight="600"
            >
              {p.weight}
            </text>
            <text
              x={p.x}
              y="151"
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
