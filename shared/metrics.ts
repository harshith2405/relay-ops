import { daysBetween, shift } from './dates'
import type { Dataset, Row } from './ingestion'

export function totals(rows: Row[]) {
  let requests = 0,
    errors = 0,
    cents = 0,
    priced = 0,
    peak: number | null = null
  for (const r of rows) {
    requests += r.requests
    errors += r.errors
    if (r.cost_usd !== null) {
      cents += Math.round(r.cost_usd * 100)
      priced++
    }
    if (r.p95_ms !== null) peak = Math.max(peak ?? 0, r.p95_ms)
  }
  return {
    requests,
    errors,
    rate: requests ? (100 * errors) / requests : null,
    cost: priced ? cents / 100 : null,
    peak,
    count: rows.length,
    priced,
  }
}
type Daily = ReturnType<typeof totals> & { date: string }
function series(rows: Row[], dates: string[]): Daily[] {
  return dates.map((date) => ({ date, ...totals(rows.filter((r) => r.date === date)) }))
}
export const rule = { ratio: 2, increase: 0.5, minRequests: 1000 }
function week(days: Daily[]) {
  const requests = days.reduce((n, d) => n + d.requests, 0)
  const errors = days.reduce((n, d) => n + d.errors, 0)
  return { requests, errors, rate: (100 * errors) / requests }
}

export const earlyRule = { ratio: 1.5, increase: 0.3, minDailyRequests: 1000 }

// Compare both days against the same seven days so the first spike cannot raise its own baseline.
function earlyWarning(history: Daily[]) {
  const window = history.slice(-9)
  if (window.length < 9 || window.some((d) => d.requests < earlyRule.minDailyRequests)) return null
  const baseline = week(window.slice(0, 7))
  const recent = window.slice(7)
  const threshold = Math.max(baseline.rate * earlyRule.ratio, baseline.rate + earlyRule.increase)
  if (!recent.every((day) => day.rate !== null && day.rate >= threshold)) return null
  return {
    baseline,
    recent,
    excess: recent.reduce((sum, d) => sum + d.errors - (d.requests * baseline.rate) / 100, 0),
  }
}

export function compare(history: Daily[]) {
  const recent = history.slice(-7),
    prior = history.slice(-14, -7)
  if (prior.length !== 7 || history.slice(-14).some((d) => !d.requests)) return null
  const current = week(recent),
    previous = week(prior)
  if (Math.min(previous.requests, current.requests) < rule.minRequests) return null
  const increase = current.rate - previous.rate
  const flagged = current.rate >= rule.ratio * previous.rate && increase >= rule.increase
  const excess = current.errors - (current.requests * previous.rate) / 100
  return {
    previous,
    current,
    increase,
    flagged,
    excess,
    ratio: previous.rate ? current.rate / previous.rate : null,
    traffic: 100 * (current.requests / previous.requests - 1),
  }
}
export type Filters = { from: string; to: string; service?: string }
export function report(data: Dataset, { from, to, service }: Filters) {
  const dates = daysBetween(from, to)
  const historyDates = data.dates.filter((d) => d <= to).slice(-30)
  const available = data.rows.filter((r) => r.date <= to)
  const selected = available.filter((r) => r.date >= from && (!service || r.service === service))
  const focus = data.services.filter((s) => !service || s === service)
  const services = focus
    .map((name) => {
      const all = available.filter((r) => r.service === name)
      const rows = all.filter((r) => r.date >= from)
      const history = series(all, historyDates)
      const comparison = compare(history)
      const warning = comparison?.flagged ? null : earlyWarning(history)
      const firstWarning = history.find((_, i) => earlyWarning(history.slice(0, i + 1)))?.date
      const firstFlag = history.find((_, i) => compare(history.slice(0, i + 1))?.flagged)?.date
      const issues = data.issues.filter(
        (i) => i.service.toLowerCase() === name && i.date <= to && i.date >= from,
      )
      return {
        name,
        region: all[0]?.region,
        history,
        comparison,
        firstFlag,
        warning,
        firstWarning,
        issues,
        ...totals(rows),
        days: series(rows, dates),
      }
    })
    .sort((a, b) => b.errors - a.errors || a.name.localeCompare(b.name))
  const alerts = services
    .filter((s) => s.comparison?.flagged)
    .sort((a, b) => b.comparison!.excess - a.comparison!.excess)
  const week = totals(available.filter((r) => r.date >= shift(to, -6)))
  const expected = dates.length * focus.length
  const previous = totals(
    available.filter(
      (r) =>
        r.date >= shift(from, -dates.length) &&
        r.date < from &&
        (!service || r.service === service),
    ),
  )
  const warnings = services
    .filter((s) => s.warning)
    .sort((a, b) => b.warning!.excess - a.warning!.excess)
  const context = alerts[0] ?? warnings[0] ?? services[0]
  const others = series(
    selected.filter((r) => r.service !== context.name),
    dates,
  )
  return {
    total: totals(selected),
    expected,
    previous,
    days: series(selected, dates),
    others,
    week,
    services,
    warnings: warnings.map((s) => s.name),
    alerts: alerts.map((s) => s.name),
    context: context.name,
  }
}
export type Report = ReturnType<typeof report>
export type Service = Report['services'][number]
export function metadata(data: Dataset) {
  return {
    start: data.dates[0],
    end: data.dates.at(-1)!,
    services: data.services,
    issues: data.issues,
    accepted: data.rows.length,
    sourceCount: data.sourceCount,
  }
}
export type Metadata = ReturnType<typeof metadata>
