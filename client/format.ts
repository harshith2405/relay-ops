export const number = (n: number) => n.toLocaleString('en-US')
export const compact = (n: number) =>
  n >= 1e6 ? (n / 1e6).toFixed(2) + 'M' : n >= 1e3 ? (n / 1e3).toFixed(1) + 'K' : number(n)
export const money = (n: number | null) =>
  n === null ? '—' : n.toLocaleString('en-US', { style: 'currency', currency: 'USD' })
export const percent = (n: number | null) => (n === null ? '—' : n.toFixed(2) + '%')
export const date = (d: string) =>
  new Date(d).toLocaleDateString('en-US', { timeZone: 'UTC', day: 'numeric', month: 'short' })
export const label = (s: string) =>
  s
    .split('-')
    .map((p) => (p === 'api' ? 'API' : p[0].toUpperCase() + p.slice(1)))
    .join(' ')
export const share = (value: number, total: number) => (total ? (100 * value) / total : 0)
