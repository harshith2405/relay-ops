import { daysBetween } from './dates'
import { z } from 'zod'
const schema = z
  .object({
    date: z.iso.date(),
    service: z.string().trim().min(1),
    region: z.string().trim().min(1),
    requests: z.int().nonnegative(),
    errors: z.int().nonnegative(),
    p95_ms: z.number().nonnegative().nullable(),
    cost_usd: z.number().nullable(),
  })
  .refine((r) => r.errors <= r.requests)
export type Row = z.infer<typeof schema>
export type Issue = {
  date: string
  service: string
  kind: 'Duplicate' | 'Conflict' | 'Latency' | 'Spend' | 'Missing day' | 'Invalid'
  detail: string
}
function identity({ service, date }: Row) {
  return { service, date }
}
export function ingest(input: unknown[]) {
  const issues: Issue[] = [],
    rows: Row[] = []
  const groups = new Map<string, Row[]>()
  for (const [index, raw] of input.entries()) {
    const parsed = schema.safeParse(raw)
    if (!parsed.success) {
      issues.push({
        date: '',
        service: 'Row ' + (index + 1),
        kind: 'Invalid',
        detail: 'Invalid record excluded. ' + parsed.error.issues[0].message,
      })
      continue
    }
    const row = parsed.data
    const key = [row.date, row.service.toLowerCase(), row.region].join('|')
    const group = groups.get(key) ?? []
    if (group.some((r) => JSON.stringify(r) === JSON.stringify(row))) {
      issues.push({ ...identity(row), kind: 'Duplicate', detail: 'Identical record counted once.' })
    } else group.push(row)
    groups.set(key, group)
  }
  // A case collision does not establish which other service a row belongs to.
  for (const group of groups.values()) {
    const canonical = group.filter((r) => r.service === r.service.toLowerCase())
    const accepted = group.length === 1 ? group[0] : canonical.length === 1 ? canonical[0] : null
    for (const row of group) {
      if (row !== accepted) {
        issues.push({
          ...identity(row),
          kind: 'Conflict',
          detail:
            'Conflicting service, region and day. Excluded ' +
            row.requests.toLocaleString('en-US') +
            ' requests pending source verification.',
        })
        continue
      }
      if (row.p95_ms === null)
        issues.push({
          ...identity(row),
          kind: 'Latency',
          detail: 'P95 unavailable. Traffic, errors and cost retained.',
        })
      if (row.cost_usd === null || row.cost_usd < 0) {
        issues.push({
          ...identity(row),
          kind: 'Spend',
          detail:
            row.cost_usd === null
              ? 'Cost missing.'
              : 'Unverified amount of $' +
                row.cost_usd.toFixed(2) +
                ' omitted from spend. It may be a credit.',
        })
        row.cost_usd = null
      }
      rows.push({ ...row, service: row.service.toLowerCase() })
    }
  }
  if (!rows.length) throw new Error('No valid records')
  rows.sort((a, b) => a.date.localeCompare(b.date))
  const dates = daysBetween(rows[0].date, rows.at(-1)!.date)
  const services = [...new Set(rows.map((r) => r.service))].sort()
  const present = new Set(rows.map((r) => r.service + '|' + r.date))
  for (const service of services)
    for (const date of dates) {
      if (!present.has(service + '|' + date))
        issues.push({
          date,
          service,
          kind: 'Missing day',
          detail: 'No accepted record. Gap excluded, never treated as zero traffic.',
        })
    }
  return {
    rows,
    issues: issues.sort((a, b) => a.date.localeCompare(b.date)),
    dates,
    services,
    sourceCount: input.length,
  }
}
export type Dataset = ReturnType<typeof ingest>
