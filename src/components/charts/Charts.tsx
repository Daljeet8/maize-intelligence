import React, { useState } from 'react';
import { DistrictSummary } from '../../types/agriculture';

/* -------------------------------------------------------------------------- */
/* 1. Responsive Bar Comparison Chart (Horizontal or Vertical)                */
/* -------------------------------------------------------------------------- */

export interface BarDatum {
  label: string;
  value: number;
  secondaryValue?: number;
  hint?: string;
  color?: string;
}

interface BarChartProps {
  data: BarDatum[];
  unit?: string;
  orientation?: 'horizontal' | 'vertical';
  primaryName?: string;
  secondaryName?: string;
  height?: number;
  selectedLabel?: string;
  onSelect?: (label: string) => void;
  valueDecimals?: number;
}

export const BarComparisonChart: React.FC<BarChartProps> = ({
  data,
  unit = '',
  orientation = 'horizontal',
  primaryName = 'Value',
  secondaryName = 'Comparison',
  height = 300,
  selectedLabel,
  onSelect,
  valueDecimals = 2,
}) => {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-xs text-[#707E75]">
        No observations available for this chart.
      </div>
    );
  }

  const maxVal = Math.max(
    1e-6,
    ...data.map((d) => Math.max(Math.abs(d.value), Math.abs(d.secondaryValue ?? 0))),
  );

  if (orientation === 'horizontal') {
    const rowHeight = 28;
    const svgHeight = Math.max(200, data.length * rowHeight + 32);
    const leftMargin = 128;
    const rightMargin = 64;
    const width = 620;
    const plotWidth = width - leftMargin - rightMargin;

    return (
      <div className="relative w-full">
        <svg
          viewBox={`0 0 ${width} ${svgHeight}`}
          className="w-full h-auto overflow-visible"
          role="img"
          aria-label="Bar comparison chart"
        >
          {data.map((d, i) => {
            const y = 12 + i * rowHeight;
            const barW = Math.max(2, (Math.abs(d.value) / maxVal) * plotWidth);
            const isSelected = selectedLabel === d.label;
            const isHovered = hoveredIdx === i;
            const fillColor =
              d.color ??
              (d.value < 0
                ? '#B45309'
                : isSelected
                ? '#0F3524'
                : isHovered
                ? '#2E7D4F'
                : '#14452F');

            return (
              <g
                key={d.label}
                className={onSelect ? 'cursor-pointer' : undefined}
                onMouseEnter={() => setHoveredIdx(i)}
                onMouseLeave={() => setHoveredIdx(null)}
                onClick={() => onSelect?.(d.label)}
              >
                <rect
                  x={0}
                  y={y - 2}
                  width={width}
                  height={rowHeight - 2}
                  rx={4}
                  fill={isHovered || isSelected ? '#EEF1EC' : 'transparent'}
                />
                <text
                  x={leftMargin - 10}
                  y={y + 14}
                  textAnchor="end"
                  className="fill-[#304237] text-[11px] font-medium"
                >
                  {d.label.length > 17 ? `${d.label.slice(0, 16)}…` : d.label}
                </text>
                <rect
                  x={leftMargin}
                  y={y + 3}
                  width={barW}
                  height={d.secondaryValue !== undefined ? 9 : 14}
                  rx={3}
                  fill={fillColor}
                />
                {d.secondaryValue !== undefined && (
                  <rect
                    x={leftMargin}
                    y={y + 14}
                    width={Math.max(2, (Math.abs(d.secondaryValue) / maxVal) * plotWidth)}
                    height={7}
                    rx={2}
                    fill="#78A889"
                  />
                )}
                <text
                  x={leftMargin + barW + 8}
                  y={y + 14}
                  className="fill-[#18221C] text-[11px] font-mono tabular-nums"
                >
                  {d.value.toFixed(valueDecimals)}
                  {unit ? ` ${unit}` : ''}
                </text>
              </g>
            );
          })}
        </svg>

        {hoveredIdx !== null && data[hoveredIdx] && (
          <div className="mt-2 rounded-lg bg-[#FAFBF9] border border-[#DFE4DC] px-3 py-2 text-xs text-[#18221C] flex flex-wrap items-center justify-between gap-2">
            <span className="font-semibold">{data[hoveredIdx].label}</span>
            <span className="font-mono tabular-nums text-[#14452F]">
              {primaryName}: {data[hoveredIdx].value.toFixed(valueDecimals)} {unit}
              {data[hoveredIdx].secondaryValue !== undefined &&
                ` · ${secondaryName}: ${data[hoveredIdx].secondaryValue!.toFixed(valueDecimals)} ${unit}`}
              {data[hoveredIdx].hint ? ` · ${data[hoveredIdx].hint}` : ''}
            </span>
          </div>
        )}
      </div>
    );
  }

  // Vertical grouped/single bar chart
  const width = 620;
  const padL = 52;
  const padR = 20;
  const padT = 20;
  const padB = 46;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const step = plotW / data.length;
  const hasSecondary = data.some((d) => d.secondaryValue !== undefined);

  return (
    <div className="relative w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Vertical bar chart">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          const tick = maxVal * t;
          return (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="#E8ECE6" strokeWidth={1} />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#707E75] text-[10px] font-mono tabular-nums"
              >
                {tick.toFixed(valueDecimals === 0 ? 0 : 2)}
              </text>
            </g>
          );
        })}

        {data.map((d, i) => {
          const cx = padL + step * i + step / 2;
          const barW = hasSecondary ? Math.min(22, step * 0.34) : Math.min(34, step * 0.54);
          const h1 = (Math.abs(d.value) / maxVal) * plotH;
          const y1 = padT + plotH - h1;
          const isHovered = hoveredIdx === i;

          return (
            <g
              key={d.label}
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
              onClick={() => onSelect?.(d.label)}
              className={onSelect ? 'cursor-pointer' : undefined}
            >
              <rect
                x={hasSecondary ? cx - barW - 2 : cx - barW / 2}
                y={y1}
                width={barW}
                height={h1}
                rx={3}
                fill={d.color ?? (isHovered ? '#2E7D4F' : '#14452F')}
              />
              {d.secondaryValue !== undefined && (
                <rect
                  x={cx + 2}
                  y={padT + plotH - (Math.abs(d.secondaryValue) / maxVal) * plotH}
                  width={barW}
                  height={(Math.abs(d.secondaryValue) / maxVal) * plotH}
                  rx={3}
                  fill="#83B594"
                />
              )}
              <text
                x={cx}
                y={height - 18}
                textAnchor="middle"
                className="fill-[#4F5D54] text-[10px] font-medium"
              >
                {d.label.length > 14 ? `${d.label.slice(0, 12)}…` : d.label}
              </text>
            </g>
          );
        })}
      </svg>

      {hoveredIdx !== null && data[hoveredIdx] && (
        <div className="mt-2 rounded-lg bg-[#FAFBF9] border border-[#DFE4DC] px-3 py-2 text-xs text-[#18221C] flex flex-wrap items-center justify-between gap-2">
          <span className="font-semibold">{data[hoveredIdx].label}</span>
          <span className="font-mono tabular-nums text-[#14452F]">
            {primaryName}: {data[hoveredIdx].value.toFixed(valueDecimals)} {unit}
            {data[hoveredIdx].secondaryValue !== undefined &&
              ` · ${secondaryName}: ${data[hoveredIdx].secondaryValue!.toFixed(valueDecimals)} ${unit}`}
          </span>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 2. Responsive Multi-Series Line Chart                                      */
/* -------------------------------------------------------------------------- */

export interface LineSeries {
  name: string;
  color: string;
  dashed?: boolean;
  points: Array<{ x: number; y: number }>;
}

interface TrendLineChartProps {
  series: LineSeries[];
  xLabels?: number[];
  yUnit?: string;
  height?: number;
  yDecimals?: number;
}

export const TrendLineChart: React.FC<TrendLineChartProps> = ({
  series,
  yUnit = '',
  height = 280,
  yDecimals = 2,
}) => {
  const [hoverX, setHoverX] = useState<number | null>(null);

  const allPoints = series.flatMap((s) => s.points);
  if (allPoints.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-xs text-[#707E75]">
        No trend data available.
      </div>
    );
  }

  const xs = Array.from(new Set(allPoints.map((p) => p.x))).sort((a, b) => a - b);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const ys = allPoints.map((p) => p.y);
  const rawMinY = Math.min(...ys);
  const rawMaxY = Math.max(...ys);
  const pad = (rawMaxY - rawMinY || 1) * 0.14;
  const minY = Math.max(0, rawMinY - pad);
  const maxY = rawMaxY + pad;

  const width = 640;
  const padL = 54;
  const padR = 24;
  const padT = 20;
  const padB = 36;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (x: number) =>
    maxX === minX ? padL + plotW / 2 : padL + ((x - minX) / (maxX - minX)) * plotW;
  const toY = (y: number) =>
    maxY === minY ? padT + plotH / 2 : padT + plotH - ((y - minY) / (maxY - minY)) * plotH;

  return (
    <div className="w-full">
      <div className="flex flex-wrap items-center gap-4 mb-2 text-xs text-[#4F5D54]">
        {series.map((s) => (
          <span key={s.name} className="inline-flex items-center gap-1.5">
            <span
              className="inline-block w-3.5 h-0.5"
              style={{
                backgroundColor: s.color,
                borderTop: s.dashed ? `2px dashed ${s.color}` : undefined,
              }}
            />
            <span>{s.name}</span>
          </span>
        ))}
      </div>

      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Trend line chart">
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const yVal = minY + (maxY - minY) * t;
          const yPos = toY(yVal);
          return (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={yPos} y2={yPos} stroke="#E8ECE6" strokeWidth={1} />
              <text
                x={padL - 8}
                y={yPos + 4}
                textAnchor="end"
                className="fill-[#707E75] text-[10px] font-mono tabular-nums"
              >
                {yVal.toFixed(yDecimals)}
              </text>
            </g>
          );
        })}

        {xs.map((xVal, idx) => {
          const showLabel = xs.length <= 12 || idx % 2 === 0 || idx === xs.length - 1;
          return showLabel ? (
            <text
              key={xVal}
              x={toX(xVal)}
              y={height - 12}
              textAnchor="middle"
              className="fill-[#707E75] text-[10px] font-mono tabular-nums"
            >
              {xVal}
            </text>
          ) : null;
        })}

        {hoverX !== null && (
          <line
            x1={toX(hoverX)}
            x2={toX(hoverX)}
            y1={padT}
            y2={padT + plotH}
            stroke="#C2CBC4"
            strokeDasharray="3 3"
          />
        )}

        {series.map((s) => {
          const sorted = [...s.points].sort((a, b) => a.x - b.x);
          const dAttr = sorted
            .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(p.x).toFixed(1)} ${toY(p.y).toFixed(1)}`)
            .join(' ');
          return (
            <g key={s.name}>
              <path
                d={dAttr}
                fill="none"
                stroke={s.color}
                strokeWidth={2.2}
                strokeDasharray={s.dashed ? '5 4' : undefined}
                strokeLinejoin="round"
              />
              {sorted.map((p) => (
                <circle
                  key={`${s.name}-${p.x}`}
                  cx={toX(p.x)}
                  cy={toY(p.y)}
                  r={hoverX === p.x ? 5 : 3.2}
                  fill={s.color}
                  stroke="#FFFFFF"
                  strokeWidth={1.5}
                />
              ))}
            </g>
          );
        })}

        {/* Hover capture columns */}
        {xs.map((xVal) => (
          <rect
            key={`hit-${xVal}`}
            x={toX(xVal) - plotW / Math.max(xs.length, 1) / 2}
            y={padT}
            width={plotW / Math.max(xs.length, 1)}
            height={plotH}
            fill="transparent"
            onMouseEnter={() => setHoverX(xVal)}
            onMouseLeave={() => setHoverX(null)}
          />
        ))}
      </svg>

      {hoverX !== null && (
        <div className="mt-2 rounded-lg bg-[#FAFBF9] border border-[#DFE4DC] px-3 py-2 text-xs text-[#18221C] flex flex-wrap items-center justify-between gap-2">
          <span className="font-mono font-semibold">Year {hoverX}</span>
          <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums">
            {series.map((s) => {
              const pt = s.points.find((p) => p.x === hoverX);
              return pt ? (
                <span key={s.name} style={{ color: s.color }}>
                  {s.name}: {pt.y.toFixed(yDecimals)} {yUnit}
                </span>
              ) : null;
            })}
          </div>
        </div>
      )}
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 3. Scatter Plot (Actual vs Predicted or Residuals vs Predicted)            */
/* -------------------------------------------------------------------------- */

export interface ScatterPoint {
  x: number;
  y: number;
  district: string;
  year: number;
}

interface ScatterPlotProps {
  points: ScatterPoint[];
  xLabel: string;
  yLabel: string;
  referenceLine?: 'diagonal' | 'zero';
  height?: number;
}

export const ScatterPlotChart: React.FC<ScatterPlotProps> = ({
  points,
  xLabel,
  yLabel,
  referenceLine = 'diagonal',
  height = 310,
}) => {
  const [hovered, setHovered] = useState<ScatterPoint | null>(null);

  if (points.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-xs text-[#707E75]">
        No paired observations available.
      </div>
    );
  }

  const allX = points.map((p) => p.x);
  const allY = points.map((p) => p.y);
  const minX =
    referenceLine === 'diagonal'
      ? Math.min(...allX, ...allY) - 0.15
      : Math.min(...allX) - 0.15;
  const maxX =
    referenceLine === 'diagonal'
      ? Math.max(...allX, ...allY) + 0.15
      : Math.max(...allX) + 0.15;
  const minY =
    referenceLine === 'diagonal'
      ? minX
      : Math.min(...allY, -0.1) - 0.1;
  const maxY =
    referenceLine === 'diagonal'
      ? maxX
      : Math.max(...allY, 0.1) + 0.1;

  const width = 580;
  const padL = 54;
  const padR = 20;
  const padT = 18;
  const padB = 42;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;

  const toX = (v: number) => padL + ((v - minX) / (maxX - minX || 1)) * plotW;
  const toY = (v: number) => padT + plotH - ((v - minY) / (maxY - minY || 1)) * plotH;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label={`${yLabel} vs ${xLabel}`}>
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const yv = minY + (maxY - minY) * t;
          const xv = minX + (maxX - minX) * t;
          return (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={toY(yv)} y2={toY(yv)} stroke="#EEF1EC" />
              <line x1={toX(xv)} x2={toX(xv)} y1={padT} y2={padT + plotH} stroke="#EEF1EC" />
              <text
                x={padL - 8}
                y={toY(yv) + 4}
                textAnchor="end"
                className="fill-[#707E75] text-[10px] font-mono tabular-nums"
              >
                {yv.toFixed(2)}
              </text>
              <text
                x={toX(xv)}
                y={height - 22}
                textAnchor="middle"
                className="fill-[#707E75] text-[10px] font-mono tabular-nums"
              >
                {xv.toFixed(2)}
              </text>
            </g>
          );
        })}

        {referenceLine === 'diagonal' && (
          <line
            x1={toX(minX)}
            y1={toY(minX)}
            x2={toX(maxX)}
            y2={toY(maxX)}
            stroke="#14452F"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
        )}
        {referenceLine === 'zero' && (
          <line
            x1={padL}
            y1={toY(0)}
            x2={width - padR}
            y2={toY(0)}
            stroke="#14452F"
            strokeWidth={1.5}
            strokeDasharray="5 4"
          />
        )}

        {points.map((p, idx) => {
          const isHovered = hovered === p;
          return (
            <circle
              key={`${p.district}-${p.year}-${idx}`}
              cx={toX(p.x)}
              cy={toY(p.y)}
              r={isHovered ? 5.5 : 3.6}
              fill={
                referenceLine === 'zero' && Math.abs(p.y) > 0.35
                  ? '#B45309'
                  : '#2E7D4F'
              }
              fillOpacity={isHovered ? 1 : 0.72}
              stroke="#FFFFFF"
              strokeWidth={isHovered ? 1.5 : 0.7}
              className="cursor-pointer"
              onMouseEnter={() => setHovered(p)}
              onMouseLeave={() => setHovered(null)}
            />
          );
        })}

        <text
          x={padL + plotW / 2}
          y={height - 4}
          textAnchor="middle"
          className="fill-[#4F5D54] text-[11px] font-medium"
        >
          {xLabel}
        </text>
        <text
          x={14}
          y={padT + plotH / 2}
          textAnchor="middle"
          transform={`rotate(-90 14 ${padT + plotH / 2})`}
          className="fill-[#4F5D54] text-[11px] font-medium"
        >
          {yLabel}
        </text>
      </svg>

      <div className="mt-2 min-h-[34px] rounded-lg bg-[#FAFBF9] border border-[#DFE4DC] px-3 py-1.5 text-xs text-[#4F5D54] flex flex-wrap items-center justify-between gap-2">
        {hovered ? (
          <>
            <span className="font-semibold text-[#18221C]">
              {hovered.district} ({hovered.year})
            </span>
            <span className="font-mono tabular-nums text-[#14452F]">
              {xLabel}: {hovered.x.toFixed(3)} · {yLabel}: {hovered.y.toFixed(3)}
            </span>
          </>
        ) : (
          <span>
            Hover any point to inspect district-year details ({points.length} LOYO observations).
          </span>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 4. Residual Histogram                                                      */
/* -------------------------------------------------------------------------- */

export const HistogramChart: React.FC<{ values: number[]; binCount?: number }> = ({
  values,
  binCount = 12,
}) => {
  const [hoveredBin, setHoveredBin] = useState<number | null>(null);
  if (values.length === 0) return null;

  const minV = Math.min(...values);
  const maxV = Math.max(...values);
  const span = maxV - minV || 1;
  const binW = span / binCount;

  const bins = Array.from({ length: binCount }, (_, i) => {
    const start = minV + i * binW;
    const end = start + binW;
    const count = values.filter((v) =>
      i === binCount - 1 ? v >= start && v <= end : v >= start && v < end,
    ).length;
    return { start, end, count };
  });

  const maxCount = Math.max(1, ...bins.map((b) => b.count));
  const width = 560;
  const height = 240;
  const padL = 42;
  const padR = 16;
  const padT = 18;
  const padB = 38;
  const plotW = width - padL - padR;
  const plotH = height - padT - padB;
  const colW = plotW / binCount;

  return (
    <div className="w-full">
      <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-auto" role="img" aria-label="Residual distribution histogram">
        {[0, 0.5, 1].map((t) => {
          const y = padT + plotH * (1 - t);
          return (
            <g key={t}>
              <line x1={padL} x2={width - padR} y1={y} y2={y} stroke="#E8ECE6" />
              <text
                x={padL - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-[#707E75] text-[10px] font-mono tabular-nums"
              >
                {Math.round(maxCount * t)}
              </text>
            </g>
          );
        })}

        {bins.map((b, i) => {
          const barH = (b.count / maxCount) * plotH;
          const x = padL + i * colW + 2;
          const y = padT + plotH - barH;
          const isZeroBin = b.start <= 0 && b.end >= 0;
          return (
            <g
              key={i}
              onMouseEnter={() => setHoveredBin(i)}
              onMouseLeave={() => setHoveredBin(null)}
            >
              <rect
                x={x}
                y={y}
                width={Math.max(4, colW - 4)}
                height={barH}
                rx={2}
                fill={
                  hoveredBin === i
                    ? '#0F3524'
                    : isZeroBin
                    ? '#14452F'
                    : '#4D9066'
                }
              />
              {i % 2 === 0 && (
                <text
                  x={x + (colW - 4) / 2}
                  y={height - 14}
                  textAnchor="middle"
                  className="fill-[#707E75] text-[9px] font-mono tabular-nums"
                >
                  {((b.start + b.end) / 2).toFixed(2)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <div className="mt-2 text-xs text-[#4F5D54] font-mono tabular-nums">
        {hoveredBin !== null && bins[hoveredBin]
          ? `Residual interval [${bins[hoveredBin].start.toFixed(3)}, ${bins[hoveredBin].end.toFixed(3)}] t/ha · Count: ${bins[hoveredBin].count} observations`
          : 'Residual = Actual Yield − Predicted Yield (t/ha). Hover bars to inspect bin frequencies.'}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 5. Interactive Correlation Matrix Heatmap                                  */
/* -------------------------------------------------------------------------- */

interface HeatmapProps {
  labels: string[];
  values: number[][];
}

export const CorrelationHeatmap: React.FC<HeatmapProps> = ({ labels, values }) => {
  const [hoveredCell, setHoveredCell] = useState<{ i: number; j: number } | null>(null);

  const cellColor = (r: number) => {
    if (r >= 0) {
      const alpha = 0.08 + Math.min(1, r) * 0.78;
      return `rgba(20, 69, 47, ${alpha.toFixed(2)})`;
    }
    const alpha = 0.08 + Math.min(1, Math.abs(r)) * 0.74;
    return `rgba(180, 83, 9, ${alpha.toFixed(2)})`;
  };

  return (
    <div className="w-full overflow-x-auto custom-scroll">
      <table className="w-full border-collapse text-[11px] min-w-[680px]">
        <thead>
          <tr>
            <th className="p-1.5 text-left font-medium text-[#4F5D54]" />
            {labels.map((lbl) => (
              <th
                key={lbl}
                className="p-1.5 text-center font-medium text-[#4F5D54] whitespace-nowrap"
              >
                {lbl}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {labels.map((rowLbl, i) => (
            <tr key={rowLbl}>
              <td className="p-1.5 font-medium text-[#18221C] whitespace-nowrap">{rowLbl}</td>
              {labels.map((colLbl, j) => {
                const r = values[i]?.[j] ?? 0;
                const highContrastText = Math.abs(r) > 0.55;
                return (
                  <td
                    key={`${rowLbl}-${colLbl}`}
                    onMouseEnter={() => setHoveredCell({ i, j })}
                    onMouseLeave={() => setHoveredCell(null)}
                    style={{ backgroundColor: cellColor(r) }}
                    className={`p-1.5 text-center font-mono tabular-nums border border-white/80 cursor-default transition-opacity ${
                      highContrastText ? 'text-white' : 'text-[#18221C]'
                    }`}
                  >
                    {r.toFixed(2)}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <div className="mt-2.5 text-xs text-[#4F5D54]">
        {hoveredCell ? (
          <span className="font-mono tabular-nums text-[#18221C]">
            Pearson r({labels[hoveredCell.i]}, {labels[hoveredCell.j]}) ={' '}
            <strong>{values[hoveredCell.i][hoveredCell.j].toFixed(4)}</strong>
          </span>
        ) : (
          <span>
            Green indicates positive linear correlation; amber indicates negative correlation. Correlation does not imply causation.
          </span>
        )}
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/* 6. Interactive Punjab District Spatial Coordinate Map                      */
/* -------------------------------------------------------------------------- */

interface PunjabDistrictMapProps {
  summaries: DistrictSummary[];
  selectedDistrict: string;
  compareDistrict?: string;
  metric: 'avg_yield' | 'mae';
  onSelectDistrict: (district: string) => void;
}

export const PunjabDistrictMap: React.FC<PunjabDistrictMapProps> = ({
  summaries,
  selectedDistrict,
  compareDistrict,
  metric,
  onSelectDistrict,
}) => {
  const [hovered, setHovered] = useState<DistrictSummary | null>(null);

  // Punjab bounding box (reference coordinates)
  const minLon = 74.2;
  const maxLon = 77.1;
  const minLat = 29.7;
  const maxLat = 32.5;

  const width = 540;
  const height = 380;
  const pad = 42;

  const toX = (lon: number) => pad + ((lon - minLon) / (maxLon - minLon)) * (width - pad * 2);
  const toY = (lat: number) =>
    height - pad - ((lat - minLat) / (maxLat - minLat)) * (height - pad * 2);

  const vals = summaries.map((s) => s[metric]);
  const minVal = Math.min(...vals, 0);
  const maxVal = Math.max(...vals, 1);

  return (
    <div className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto rounded-lg bg-[#FAFBF9] border border-[#E5EAE2]"
        role="img"
        aria-label="Punjab district coordinate spatial visualization"
      >
        {/* Subtle lat/lon graticule */}
        {[30, 31, 32].map((lat) => (
          <g key={`lat-${lat}`}>
            <line
              x1={pad}
              x2={width - pad}
              y1={toY(lat)}
              y2={toY(lat)}
              stroke="#E5EAE2"
              strokeDasharray="3 3"
            />
            <text x={8} y={toY(lat) + 3} className="fill-[#707E75] text-[10px] font-mono">
              {lat}°N
            </text>
          </g>
        ))}
        {[74.5, 75.5, 76.5].map((lon) => (
          <g key={`lon-${lon}`}>
            <line
              y1={pad}
              y2={height - pad}
              x1={toX(lon)}
              x2={toX(lon)}
              stroke="#E5EAE2"
              strokeDasharray="3 3"
            />
            <text
              x={toX(lon)}
              y={height - 12}
              textAnchor="middle"
              className="fill-[#707E75] text-[10px] font-mono"
            >
              {lon}°E
            </text>
          </g>
        ))}

        {/* Stylized Punjab agro-climatic polygon backdrop (approximate spatial envelope) */}
        <polygon
          points={`${toX(75.65)},${toY(32.35)} ${toX(76.0)},${toY(31.65)} ${toX(76.82)},${toY(30.65)} ${toX(76.45)},${toY(30.15)} ${toX(75.4)},${toY(29.88)} ${toX(74.45)},${toY(30.2)} ${toX(74.45)},${toY(31.05)} ${toX(74.78)},${toY(31.78)} ${toX(75.3)},${toY(32.15)}`}
          fill="#EEF4EF"
          stroke="#C8D7CC"
          strokeWidth={1.5}
        />

        {summaries.map((s) => {
          const x = toX(s.lon);
          const y = toY(s.lat);
          const isSelected = s.district === selectedDistrict;
          const isCompare = s.district === compareDistrict;
          const norm = (s[metric] - minVal) / (maxVal - minVal || 1);
          const r = 7 + norm * 8;

          const fill =
            metric === 'mae'
              ? norm > 0.65
                ? '#B45309'
                : '#2E7D4F'
              : norm > 0.6
              ? '#14452F'
              : norm > 0.3
              ? '#2E7D4F'
              : '#78A889';

          return (
            <g
              key={s.district}
              className="cursor-pointer"
              onMouseEnter={() => setHovered(s)}
              onMouseLeave={() => setHovered(null)}
              onClick={() => onSelectDistrict(s.district)}
            >
              {(isSelected || isCompare) && (
                <circle
                  cx={x}
                  cy={y}
                  r={r + 5}
                  fill="none"
                  stroke={isSelected ? '#14452F' : '#B45309'}
                  strokeWidth={2}
                />
              )}
              <circle
                cx={x}
                cy={y}
                r={r}
                fill={fill}
                fillOpacity={0.86}
                stroke="#FFFFFF"
                strokeWidth={1.5}
              />
              <text
                x={x}
                y={y - r - 4}
                textAnchor="middle"
                className={`text-[9.5px] pointer-events-none ${
                  isSelected ? 'fill-[#0F3524] font-bold' : 'fill-[#304237] font-medium'
                }`}
              >
                {s.district}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="mt-2.5 rounded-lg bg-[#FAFBF9] border border-[#DFE4DC] px-3 py-2 text-xs text-[#4F5D54] flex flex-wrap items-center justify-between gap-2">
        {hovered ? (
          <>
            <span className="font-semibold text-[#18221C]">
              {hovered.district} ({hovered.lat.toFixed(2)}°N, {hovered.lon.toFixed(2)}°E)
            </span>
            <span className="font-mono tabular-nums text-[#14452F]">
              Avg Yield: {hovered.avg_yield.toFixed(2)} t/ha · MAE: {hovered.mae.toFixed(3)} t/ha ·{' '}
              {hovered.observations} obs
            </span>
          </>
        ) : (
          <span>
            District headquarters reference coordinates (NASA POWER grid). Click any node to inspect district analytics.
          </span>
        )}
      </div>
    </div>
  );
};
