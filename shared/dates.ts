export function daysBetween(start: string, end: string) {
  const days: string[] = []
  for (let date = start; date <= end; date = shift(date, 1)) days.push(date)
  return days
}
export function shift(date: string, n: number) {
  return new Date(Date.parse(date) + n * 86400000).toISOString().slice(0, 10)
}
