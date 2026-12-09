import type { CSSProperties } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { Reading } from '../types';
import type { ParameterDefinition } from '../lib/parameters';
import {
  formatDateTime,
  formatNumber,
  getChartDateParts,
} from '../lib/format';

interface ChartPoint {
  label: string;
  dateLabel: string;
  value: number;
}

function buildAxisTicks(
  low: number,
  high: number,
  decimals: number,
): number[] {
  const unit = 10 ** -decimals;
  const spanUnits = (high - low) / unit;
  const tickCount = Math.min(5, Math.max(3, Math.floor(spanUnits / 2)));
  const ticks = new Set<number>();

  for (let index = 0; index < tickCount; index += 1) {
    const rawValue = low + ((high - low) * index) / (tickCount - 1);
    const snappedValue = Math.round(rawValue / unit) * unit;
    ticks.add(Number(snappedValue.toFixed(decimals)));
  }

  return [...ticks].sort((a, b) => a - b);
}

interface ParameterChartProps {
  parameter: ParameterDefinition;
  readings: Reading[];
}

interface ChartTickProps {
  x?: number;
  y?: number;
  payload?: { value?: string | number };
}

function ChartTick({ x = 0, y = 0, payload }: ChartTickProps) {
  const [day, time] = String(payload?.value ?? '').split('|');

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={0}
        y={0}
        dy={13}
        fill="#8fb3c2"
        fontSize={10}
        textAnchor="middle"
      >
        <tspan x={0}>{day}</tspan>
        <tspan x={0} dy={12}>
          {time}
        </tspan>
      </text>
    </g>
  );
}

interface ChartTooltipProps {
  active?: boolean;
  payload?: ReadonlyArray<{ payload?: ChartPoint }>;
  parameter: ParameterDefinition;
}

function ChartTooltip({ active, payload, parameter }: ChartTooltipProps) {
  if (!active || !payload || payload.length === 0) {
    return null;
  }

  const point = payload[0]?.payload;

  if (!point) {
    return null;
  }

  return (
    <div className="chart-tooltip">
      <span className="chart-tooltip-date">{point.dateLabel}</span>
      <strong style={{ color: parameter.color }}>
        {formatNumber(point.value, parameter.decimals)}
      </strong>
    </div>
  );
}

export function ParameterChart({ parameter, readings }: ParameterChartProps) {
  const data: ChartPoint[] = readings.map((reading) => {
    const { day, time } = getChartDateParts(reading.measuredAt);

    return {
      label: `${day}|${time}`,
      dateLabel: formatDateTime(reading.measuredAt),
      value: reading[parameter.key],
    };
  });

  const latest = data[data.length - 1];

  if (!latest) {
    return (
      <article className="card chart-card">
        <header className="chart-card-head">
          <h2>{parameter.label}</h2>
        </header>
        <p className="chart-empty">Sin lecturas todavía.</p>
      </article>
    );
  }

  const values = data.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;
  const unit = 10 ** -parameter.decimals;
  const padding =
    span === 0
      ? Math.max(Math.abs(max) * 0.1, parameter.decimals === 0 ? 1 : 0.01)
      : span * 0.18;
  const epsilon = 1e-9;
  const domainLow =
    Math.floor(Math.max(0, min - padding) / unit + epsilon) * unit;
  let domainHigh = Math.ceil((max + padding) / unit - epsilon) * unit;

  if (domainHigh - domainLow < unit * 2) {
    domainHigh = domainLow + unit * 2;
  }

  const domain: [number, number] = [
    Number(domainLow.toFixed(parameter.decimals)),
    Number(domainHigh.toFixed(parameter.decimals)),
  ];
  const ticks = buildAxisTicks(domain[0], domain[1], parameter.decimals);

  return (
    <article
      className="card chart-card"
      style={{ '--chart-color': parameter.color } as CSSProperties}
    >
      <header className="chart-card-head">
        <div>
          <h2>{parameter.label}</h2>
          <p className="chart-caption">
            {data.length === 1
              ? 'Última lectura'
              : `Últimas ${data.length} lecturas`}
          </p>
        </div>
        <div className="chart-latest">
          <strong style={{ color: parameter.color }}>
            {formatNumber(latest.value, parameter.decimals)}
          </strong>
          <span>{formatDateTime(readings[readings.length - 1].measuredAt)}</span>
        </div>
      </header>

      <div className="chart-body">
        <ResponsiveContainer width="100%" height="100%">
          <AreaChart
            data={data}
            margin={{ top: 12, right: 12, left: 0, bottom: 4 }}
          >
            <defs>
              <linearGradient
                id={`chart-fill-${parameter.key}`}
                x1="0"
                y1="0"
                x2="0"
                y2="1"
              >
                <stop
                  offset="0%"
                  stopColor={parameter.color}
                  stopOpacity={0.32}
                />
                <stop
                  offset="100%"
                  stopColor={parameter.color}
                  stopOpacity={0}
                />
              </linearGradient>
            </defs>
            <CartesianGrid
              stroke="rgba(143, 179, 194, 0.12)"
              strokeDasharray="4 6"
              vertical={false}
            />
            <XAxis
              dataKey="label"
              height={44}
              axisLine={false}
              tickLine={false}
              interval="preserveStartEnd"
              minTickGap={8}
              tick={<ChartTick />}
            />
            <YAxis
              domain={domain}
              width={56}
              axisLine={false}
              tickLine={false}
              ticks={ticks}
              allowDecimals={parameter.decimals > 0}
              tick={{ fill: '#8fb3c2', fontSize: 11 }}
              tickFormatter={(value) =>
                formatNumber(Number(value), parameter.decimals)
              }
            />
            <Tooltip
              content={<ChartTooltip parameter={parameter} />}
              cursor={{ stroke: 'rgba(143, 179, 194, 0.35)' }}
            />
            <Area
              type="monotone"
              dataKey="value"
              stroke={parameter.color}
              strokeWidth={2.5}
              fill={`url(#chart-fill-${parameter.key})`}
              dot={{
                r: 3,
                strokeWidth: 2,
                stroke: parameter.color,
                fill: '#07131d',
              }}
              activeDot={{
                r: 5,
                strokeWidth: 2,
                stroke: parameter.color,
                fill: '#07131d',
              }}
              isAnimationActive={false}
            />
          </AreaChart>
        </ResponsiveContainer>
      </div>

      {data.length === 1 && (
        <p className="chart-note">
          Con una sola lectura todavía no se aprecia una tendencia.
        </p>
      )}
    </article>
  );
}
