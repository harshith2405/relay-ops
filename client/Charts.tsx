import type { Display } from './links'
import {
  Area,
  AreaChart,
  CartesianGrid,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Activity, CircleAlert, Wallet, ChevronRight } from 'lucide-react'
import { number, compact, date, label, money, percent, share } from './format'
import type { Report, Service } from '../shared/metrics'

type Metric = 'rate' | 'requests' | 'cost' | 'peak'
const fmt = (key: Metric, n: number | null) =>
  n == null
    ? '—'
    : key === 'cost'
      ? money(n)
      : key === 'rate'
        ? percent(n)
        : key === 'peak'
          ? n + ' ms'
          : number(n)
const colors = ['var(--brand)', 'var(--danger)', 'var(--teal)']
export function Spark({
  values,
  color,
  id,
}: {
  values: (number | null)[]
  color: string
  id: string
}) {
  const valid = values.filter((n) => n !== null)
  if (!valid.length) return <span>—</span>
  const min = Math.min(...valid),
    span = Math.max(...valid) - min
  const points = values.map((n, i) =>
    n == null
      ? null
      : [
          values.length === 1 ? 50 : (i * 100) / (values.length - 1),
          span ? 33 - (28 * (n - min)) / span : 18,
        ],
  )
  const paths = points.reduce<number[][][]>(
    (parts, p) => {
      if (!p) parts.push([])
      else parts.at(-1)!.push(p)
      return parts
    },
    [[]],
  )
  return (
    <svg aria-hidden="true" className="spark" viewBox="-2 0 104 42" preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x2="0" y2="1">
          <stop stopColor={color} stopOpacity=".21" />
          <stop offset="1" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {paths.map((p, i) =>
        p.length === 0 ? null : p.length === 1 ? (
          <circle key={i} cx={p[0][0]} cy={p[0][1]} r="2" fill={color} />
        ) : (
          <g key={i}>
            <polygon
              points={p.join(' ') + ' ' + p.at(-1)![0] + ',42 ' + p[0][0] + ',42'}
              fill={'url(#' + id + ')'}
            />
            <polyline
              points={p.join(' ')}
              fill="none"
              stroke={color}
              strokeWidth="2"
              vectorEffect="non-scaling-stroke"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          </g>
        ),
      )}
    </svg>
  )
}

export function Numbers({ view: v }: { view: Report }) {
  return (
    <div className="numbers">
      {(['requests', 'rate', 'cost'] as const).map((key, i) => {
        const Icon = [Activity, CircleAlert, Wallet][i]
        const val = v.total[key],
          prev = v.previous[key]
        const missing =
          v.total.count !== v.expected || (key === 'cost' && v.total.priced !== v.expected)
        const comparable =
          v.previous.count === v.expected && (key !== 'cost' || v.previous.priced === v.expected)
        const delta =
          val !== null && prev !== null && prev > 0 && comparable && !missing
            ? (val / prev - 1) * 100
            : null
        return (
          <section className="panel stat" key={key}>
            <div>
              <h3>
                <span
                  className="tile"
                  style={{
                    color: colors[i],
                    background: `color-mix(in srgb, ${colors[i]} 12%, transparent)`,
                  }}
                >
                  <Icon size={17} />
                </span>
                {['Total requests', 'Error rate', 'Recorded spend'][i]}
              </h3>
              <strong title={fmt(key, val)}>
                {key === 'requests' ? compact(val!) : fmt(key, val)}
              </strong>
              <p>
                {missing ? (
                  'Partial coverage'
                ) : delta !== null ? (
                  <>
                    <b
                      style={{
                        color: key === 'rate' && delta > 0 ? 'var(--warning)' : 'var(--secondary)',
                      }}
                    >
                      {delta > 0 ? '↗ ' : delta < 0 ? '↘ ' : ''}
                      {Math.abs(delta).toFixed(1)}%
                    </b>{' '}
                    vs prior {v.days.length}d
                  </>
                ) : key === 'rate' ? (
                  number(v.total.errors) + ' errors'
                ) : key === 'requests' ? (
                  compact(v.total.requests / v.days.length) + ' daily average'
                ) : v.total.requests ? (
                  money((v.total.cost! * 1e6) / v.total.requests) + ' / 1M requests'
                ) : (
                  'No traffic'
                )}
              </p>
            </div>
            <Spark
              id={'metric' + i}
              color={colors[i]}
              values={v.days.map((d) => (d.count ? d[key] : null))}
            />
          </section>
        )
      })}
    </div>
  )
}

export function Trend({
  days,
  metric,
  other,
  firstFlag,
  firstWarning,
  mainName = 'Selected',
  secondName = 'Other services',
}: {
  days: Service['days']
  metric: Metric
  other?: Service['days']
  firstFlag?: string
  firstWarning?: string
  mainName?: string
  secondName?: string
}) {
  const data = days.map((d, i) => ({
    date: date(d.date),
    value: d.count ? d[metric] : null,
    other: other?.[i].count ? other[i][metric] : null,
  }))
  return (
    <div className="chart">
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        <AreaChart data={data} margin={{ top: 10, right: 22, left: 0, bottom: 0 }}>
          <CartesianGrid vertical={false} strokeDasharray="4 4" stroke="var(--border)" />
          <XAxis
            dataKey="date"
            tickLine={false}
            axisLine={false}
            tickMargin={9}
            minTickGap={14}
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
          />
          <YAxis
            tickLine={false}
            axisLine={false}
            width={58}
            tickCount={5}
            tick={{ fontSize: 11, fill: 'var(--muted)' }}
            tickFormatter={(n) =>
              metric === 'rate'
                ? +n.toFixed(3) + '%'
                : metric === 'cost'
                  ? '$' + compact(n)
                  : metric === 'peak'
                    ? compact(n) + 'ms'
                    : compact(n)
            }
          />
          {firstWarning && (
            <ReferenceLine
              x={date(firstWarning)}
              stroke="var(--teal)"
              strokeDasharray="2 3"
              strokeWidth={1.5}
            />
          )}
          {firstFlag && (
            <ReferenceLine
              x={date(firstFlag)}
              stroke="var(--warning)"
              strokeDasharray="4 3"
              strokeWidth={1.5}
            />
          )}
          <Tooltip
            separator="  "
            formatter={(val) => fmt(metric, Number(val))}
            contentStyle={{
              fontSize: 12,
              borderRadius: 10,
              background: 'var(--surface)',
              color: 'var(--ink)',
              border: '1px solid var(--border)',
            }}
          />
          <Area
            type="linear"
            dataKey="value"
            name={mainName}
            stroke={colors[0]}
            strokeWidth={2.5}
            fill={colors[0]}
            fillOpacity={0.08}
            isAnimationActive={false}
            dot={days.length <= 7 ? { r: 3, fill: 'var(--surface)', strokeWidth: 2 } : false}
          />
          {other && (
            <Area
              type="linear"
              dataKey="other"
              name={secondName}
              stroke={colors[2]}
              strokeWidth={2}
              fillOpacity={0}
              isAnimationActive={false}
              dot={days.length === 1}
            />
          )}
        </AreaChart>
      </ResponsiveContainer>
    </div>
  )
}

export function Trends({
  view,
  open,
  metric,
  setMetric,
}: {
  view: Report
  open: (s: Service) => void
  metric: Display['metric']
  setMetric: (metric: Display['metric']) => void
}) {
  const focus = view.services.find((s) => s.name === view.context)!
  const single = view.services.length === 1
  return (
    <div className="trends">
      <section className="panel">
        <div className="row">
          <h2>Service trends</h2>
          <select
            aria-label="Trend metric"
            value={metric}
            onChange={(e) => setMetric(e.target.value as Display['metric'])}
          >
            <option value="rate">Error rate</option>
            <option value="requests">Requests</option>
            <option value="cost">Spend</option>
          </select>
        </div>
        <div className="legend">
          <span>{label(focus.name)}</span>
          {!single && <span>Other services</span>}
        </div>
        <Trend
          days={focus.days}
          metric={metric}
          mainName={label(focus.name)}
          other={single ? undefined : view.others}
        />
      </section>
      <section className="panel">
        <div className="row">
          <h2>{single ? 'Daily P95 latency' : 'Error contribution'}</h2>
          {!single && <small>{number(view.total.errors)} errors</small>}
        </div>
        {single ? (
          <>
            <div className="legend">
              <span>{label(focus.name)}</span>
            </div>
            <Trend days={focus.days} metric="peak" />
          </>
        ) : (
          <div className="bars">
            {view.services.slice(0, 5).map((s, i) => {
              const pct = share(s.errors, view.total.errors)
              return (
                <button key={s.name} onClick={() => open(s)}>
                  <div className="row">
                    <span>{label(s.name)}</span>
                    <b>{pct.toFixed(1)}%</b>
                  </div>
                  <div className="track">
                    <div
                      style={{ width: pct + '%', background: i ? 'var(--bar)' : 'var(--brand)' }}
                    />
                  </div>
                </button>
              )
            })}
            <a href="#services">
              View all services <ChevronRight size={14} />
            </a>
          </div>
        )}
      </section>
    </div>
  )
}
