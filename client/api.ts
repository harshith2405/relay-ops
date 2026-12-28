import { metadata, report, type Filters, type Report, type Metadata } from '../shared/metrics'
import type { Dataset } from '../shared/ingestion'

// Only the static Pages build includes the validated snapshot.
declare const __SNAPSHOT__: Dataset | null
const snapshot = __SNAPSHOT__

async function read<T>(path: string): Promise<T> {
  const response = await fetch('/api/' + path)
  if (!response.ok) throw new Error('Request failed')
  return response.json()
}

export async function loadMeta() {
  return snapshot ? metadata(snapshot) : read<Metadata>('data-quality')
}

export async function loadView(filters: Filters) {
  if (snapshot) return report(snapshot, filters)
  const params = new URLSearchParams({ from: filters.from, to: filters.to })
  if (filters.service) params.set('service', filters.service)
  return read<Report>('overview?' + params)
}
