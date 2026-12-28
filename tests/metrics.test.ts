import { it, expect, beforeAll, afterAll } from 'vitest'
import { ingest } from '../shared/ingestion'
import { shift } from '../shared/dates'
import { report, totals } from '../shared/metrics'
import raw from '../data/service-usage.json'
import { createApp } from '../server/app'
import type { Server } from 'node:http'

const data = ingest(raw)
const range = { from: '2026-10-24', to: '2026-10-30' }
const row = raw[0]
it('retains one duplicate and flags incomplete coverage', () => {
  expect(data.rows).toHaveLength(239)
  expect(data.issues.map((i) => i.kind).sort()).toEqual([
    'Conflict',
    'Duplicate',
    'Latency',
    'Latency',
    'Missing day',
    'Spend',
  ])
  expect(data.issues.find((i) => i.kind === 'Missing day')?.service).toBe('web-gateway')
})
it('resolves case collisions in either order without inventing traffic', () => {
  const conflict = { ...row, service: row.service.toUpperCase(), requests: 999999 }
  expect(ingest([conflict, row, row]).rows).toEqual([row])
  expect(ingest([row, conflict]).rows).toEqual([row])
})
it('keeps good fields and leaves unknowns null', () => {
  const original = { ...row, cost_usd: -4, p95_ms: null }
  expect(totals(ingest([original]).rows)).toMatchObject({
    requests: row.requests,
    peak: null,
    cost: null,
  })
  expect(original.cost_usd).toBe(-4)
})
it('rejects invalid dates and impossible counts', () => {
  expect(
    ingest([row, { ...row, date: '2026-02-30' }, { ...row, errors: row.requests + 1 }]).issues,
  ).toHaveLength(2)
})
it('weights error rates by traffic', () => {
  expect(
    totals([
      { ...row, requests: 1, errors: 1 },
      { ...row, requests: 99, errors: 0 },
    ]).rate,
  ).toBe(1)
})
it('handles zero traffic and missing service days', () => {
  expect(totals([{ ...row, requests: 0, errors: 0 }]).rate).toBeNull()
  const result = report(data, { from: '2026-10-19', to: '2026-10-19', service: 'web-gateway' })
  expect(result.total.count).toBe(0)
  expect(result.days[0].rate).toBeNull()
  expect(result.services[0].comparison).toBeNull()
})
it('matches a manual reconciliation for the final week', () => {
  const view = report(data, range)
  expect(view.total).toMatchObject({ requests: 10454127, errors: 62655, cost: 3974.71 })
  expect(view.alerts).toEqual(['search'])
  expect(view.services[0].firstFlag).toBe('2026-10-26')
  expect(Math.round(view.services[0].comparison!.excess)).toBe(29009)
})
it('works for another service, including a zero baseline', () => {
  const fixture = Array.from({ length: 14 }, (_, i) => ({
    ...row,
    date: shift(row.date, i),
    service: 'orders',
    requests: 1000,
    errors: i < 7 ? 0 : 15,
  }))
  const view = report(ingest(fixture), { from: row.date, to: fixture[13].date })
  expect(view.alerts).toEqual(['orders'])
  expect(view.services[0].comparison?.ratio).toBeNull()
})
it('does not use later observations in replay', () => {
  const to = '2026-10-20',
    filters = { from: '2026-10-14', to }
  const view = report(data, filters)
  expect(view).toEqual(report(ingest(raw.filter((r) => r.date <= to)), filters))
  expect(view.alerts).toEqual([])
})
it('requires enough history', () => {
  expect(report(data, { from: row.date, to: row.date }).services.every((s) => !s.comparison)).toBe(
    true,
  )
})
let server: Server, url: string
beforeAll(async () => {
  server = createApp(data).listen(0, '127.0.0.1')
  await new Promise((resolve) => server.once('listening', resolve))
  const address = server.address()
  if (address && typeof address !== 'string') url = 'http://127.0.0.1:' + address.port + '/api/'
})
afterAll(() => {
  server.close()
})
it.each([
  ['overview?from=oops', 400],
  ['overview?from=2026-10-05&to=2026-10-01', 400],
  ['services/unknown', 404],
  ['health', 200],
  ['services', 200],
  ['data-quality', 200],
])('checks %s', async (path, status) => {
  expect((await fetch(url + path)).status).toBe(status)
})
it('includes both boundaries', async () => {
  const res = await fetch(url + 'services/search?from=2026-10-29&to=2026-10-30')
  expect(await res.json()).toMatchObject({ count: 2, errors: 18397 })
})
