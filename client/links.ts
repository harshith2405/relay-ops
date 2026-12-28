import { daysBetween } from '../shared/dates'
import type { Filters, Metadata } from '../shared/metrics'

export const sortKeys = ['requests', 'errors', 'rate', 'peak', 'cost'] as const
export type Display = {
  metric: 'rate' | 'requests' | 'cost'
  query: string
  sort: { key: (typeof sortKeys)[number]; direction: number }
}
export const defaults: Display = {
  metric: 'rate',
  query: '',
  sort: { key: 'errors', direction: -1 },
}

export function parseLink(search: string, meta: Metadata) {
  const params = new URLSearchParams(search)
  const dates = daysBetween(meta.start, meta.end)
  const from = params.get('from') ?? dates.at(-7) ?? meta.start
  const to = params.get('to') ?? meta.end
  const service = params.get('service') || undefined
  const valid =
    dates.includes(from) &&
    dates.includes(to) &&
    from <= to &&
    (!service || meta.services.includes(service))
  const filters: Filters = valid
    ? { from, to, service }
    : { from: dates.at(-7) ?? meta.start, to: meta.end }
  const metric = params.get('metric')
  const key = sortKeys.find((k) => k === params.get('sort')) ?? 'errors'
  const display: Display = valid
    ? {
        metric: metric === 'cost' || metric === 'requests' ? metric : 'rate',
        query: (params.get('q') ?? '').slice(0, 100),
        sort: { key, direction: params.get('order') === 'asc' ? 1 : -1 },
      }
    : defaults
  return { filters, display, valid }
}

export function viewLink(filters: Filters, display = defaults) {
  const url = new URL(location.pathname, location.origin)
  const params = url.searchParams
  params.set('from', filters.from)
  params.set('to', filters.to)
  if (filters.service) params.set('service', filters.service)
  if (display.metric !== 'rate') params.set('metric', display.metric)
  if (display.query) params.set('q', display.query)
  if (display.sort.key !== 'errors') params.set('sort', display.sort.key)
  if (display.sort.direction === 1) params.set('order', 'asc')
  return url.href
}
