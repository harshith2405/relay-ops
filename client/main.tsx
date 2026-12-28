import { useEffect, useState, useRef } from 'react'
import { createRoot } from 'react-dom/client'
import * as Dialog from '@radix-ui/react-dialog'
import {
  ArrowDownToLine,
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Database,
  Layers,
  Search,
  RotateCcw,
  X,
  History,
  ArrowUpDown,
} from 'lucide-react'
import { loadMeta, loadView } from './api'
import { shift, daysBetween } from '../shared/dates'
import type { Report, Filters, Service, Metadata } from '../shared/metrics'
import { Brief, Investigation, Quality } from './Details'
import { Numbers, Trends, Spark } from './Charts'
import { label, number, percent, date, money } from './format'
import '@fontsource-variable/inter'
import '@fontsource-variable/manrope'
import { defaults, parseLink, sortKeys, viewLink, type Display } from './links'
import { Share } from './Share'
import { ThemeSwitch } from './ThemeSwitch'
import './style.css'
import './theme.css'

function DateRange({
  meta,
  filters,
  change,
}: {
  meta: Metadata
  filters: Filters
  change: (f: Filters) => void
}) {
  const [open, setOpen] = useState(false)
  const dates = daysBetween(meta.start, meta.end)
  const [from, start] = useState(filters.from),
    [to, end] = useState(filters.to)
  const valid = !!to && from >= meta.start && to <= meta.end && from <= to
  function replay(day: string) {
    end(day)
    start(shift(day, -6) < meta.start ? meta.start : shift(day, -6))
  }
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(v) => {
        start(filters.from)
        end(filters.to)
        setOpen(v)
      }}
    >
      <Dialog.Trigger className="control">
        <CalendarDays size={16} />
        {date(filters.from)} – {date(filters.to)}, {filters.to.slice(0, 4)}{' '}
        <ChevronDown size={14} />
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="range">
          <div className="row">
            <Dialog.Title>Date range</Dialog.Title>
            <Dialog.Close aria-label="Close">
              <X size={18} />
            </Dialog.Close>
          </div>
          <Dialog.Description>
            Choose inclusive dates or replay a week ending on a past day.
          </Dialog.Description>
          <div className="flex gap-3">
            {(['From', 'To'] as const).map((field, i) => (
              <label className="flex-1 min-w-0" key={field}>
                {field}
                <input
                  type="date"
                  min={meta.start}
                  max={meta.end}
                  value={i ? to : from}
                  onChange={(e) => (i ? end : start)(e.target.value)}
                />
              </label>
            ))}
          </div>
          <h3>
            <History size={16} /> Replay through {valid && date(to)}
          </h3>
          <input
            aria-label="Replay through date"
            type="range"
            min={0}
            max={dates.length - 1}
            value={Math.max(0, dates.indexOf(to))}
            onChange={(e) => replay(dates[+e.target.value])}
          />
          <div className="row">
            <small>{date(meta.start)}</small>
            <small>{date(meta.end)}</small>
          </div>
          {!valid && <p role="alert">Choose a valid range within the dataset.</p>}
          <div className="row mt-6">
            <button onClick={() => replay(meta.end)}>Latest week</button>
            <button
              className="primary"
              disabled={!valid}
              onClick={() => {
                change({ ...filters, from, to })
                setOpen(false)
              }}
            >
              Apply range
            </button>
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}

function download(view: Report, f: Filters) {
  const csv = [
    'service,region,from,to,requests,errors,error_rate_pct,peak_daily_p95_ms,recorded_usd,days_reported',
    ...view.services.map((s) =>
      [
        s.name,
        s.region,
        f.from,
        f.to,
        s.count ? s.requests : null,
        s.count ? s.errors : null,
        s.rate,
        s.peak,
        s.cost,
        s.count,
      ].join(','),
    ),
  ].join('\r\n')
  const a = document.createElement('a')
  a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }))
  a.download = 'services-' + f.from + '-' + f.to + '.csv'
  a.click()
  setTimeout(() => URL.revokeObjectURL(a.href), 1000)
}

function ServiceTable({
  view,
  open,
  display,
  update,
}: {
  view: Report
  open: (s: Service) => void
  display: Display
  update: (v: Display) => void
}) {
  const { query, sort } = display
  const search = (value: string) => update({ ...display, query: value })
  const list = view.services.filter((s) =>
    [label(s.name), s.name, s.region].join(' ').toLowerCase().includes(query.toLowerCase().trim()),
  )
  list.sort((a, b) => ((a[sort.key] ?? -1) - (b[sort.key] ?? -1)) * sort.direction)
  return (
    <section id="services" className="panel tablePanel">
      <div className="row">
        <h2>
          Services <small>{list.length}</small>
        </h2>
        <label className="control">
          <Search size={16} />
          <input
            aria-label="Search services"
            maxLength={100}
            placeholder="Search services..."
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
      </div>
      <div className="scroll">
        <table>
          <thead>
            <tr>
              <th>Service</th>
              {sortKeys.map((key, i) => (
                <th
                  key={key}
                  aria-sort={
                    sort.key === key ? (sort.direction < 0 ? 'descending' : 'ascending') : 'none'
                  }
                >
                  <button
                    onClick={() =>
                      update({
                        ...display,
                        sort: { key, direction: sort.key === key ? -sort.direction : -1 },
                      })
                    }
                  >
                    {['Requests', 'Errors', 'Error rate', 'Peak daily P95', 'Spend'][i]}
                    <ArrowUpDown size={12} />
                  </button>
                </th>
              ))}
              <th>Trend</th>
              <th>Signal</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {list.map((s, i) => (
              <tr key={s.name} onClick={() => open(s)}>
                <td>
                  <button>{label(s.name)}</button>
                  <small>
                    {s.region} {s.issues.length > 0 ? ' · Data note' : ''}
                  </small>
                </td>
                <td>{s.count ? number(s.requests) : '—'}</td>
                <td>{s.count ? number(s.errors) : '—'}</td>
                <td>{percent(s.rate)}</td>
                <td>{s.peak == null ? '—' : number(s.peak) + ' ms'}</td>
                <td>{money(s.cost)}</td>
                <td>
                  <Spark
                    values={s.days.map((d) => d.rate)}
                    id={'table' + i}
                    color={s.comparison?.flagged ? 'var(--danger)' : 'var(--brand)'}
                  />
                </td>
                <td>
                  <span
                    className={
                      'badge ' + (s.comparison?.flagged ? 'warn' : s.warning ? 'watch' : '')
                    }
                  >
                    {s.warning
                      ? 'Early warning'
                      : !s.comparison
                        ? 'Limited data'
                        : s.comparison.flagged
                          ? 'Investigate'
                          : 'No regression'}
                  </span>
                </td>
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!list.length && (
        <div className="empty">
          No matching services. <button onClick={() => search('')}>Clear search</button>
        </div>
      )}
    </section>
  )
}

function App() {
  const [meta, setMeta] = useState<Metadata>()
  const [filters, setFilters] = useState<Filters>()
  const [display, setDisplay] = useState(defaults)
  const [invalid, setInvalid] = useState(false)
  function change(next: Filters) {
    const prefs = next.service === filters?.service ? display : { ...display, query: '' }
    history.pushState(null, '', viewLink(next, prefs))
    setDisplay(prefs)
    setInvalid(false)
    setFilters(next)
  }
  function update(next: Display) {
    if (!filters) return
    history.replaceState(null, '', viewLink(filters, next) + location.hash)
    setDisplay(next)
  }
  const [view, setView] = useState<Report>()
  const [failed, fail] = useState(false)
  const [panel, setPanel] = useState<'quality' | Service>()
  const trigger = useRef<HTMLElement | null>(null)
  function open(item: Service | 'quality') {
    trigger.current = document.activeElement as HTMLElement
    setPanel(item)
  }
  function close() {
    setPanel(undefined)
    requestAnimationFrame(() => trigger.current?.focus())
  }
  useEffect(() => {
    loadMeta()
      .then(setMeta)
      .catch(() => fail(true))
  }, [])
  useEffect(() => {
    if (!meta) return
    function restore() {
      const { filters, display, valid } = parseLink(location.search, meta!)
      setFilters((prev) =>
        prev?.from === filters.from && prev.to === filters.to && prev.service === filters.service
          ? prev
          : filters,
      )
      setDisplay(display)
      setInvalid(!valid)
      setPanel(undefined)
    }
    restore()
    window.addEventListener('popstate', restore)
    return () => window.removeEventListener('popstate', restore)
  }, [meta])
  useEffect(() => {
    if (!filters) return
    let current = true
    setView(undefined)
    loadView(filters)
      .then((v) => {
        if (current) setView(v)
      })
      .catch(() => {
        if (current) fail(true)
      })
    return () => {
      current = false
    }
  }, [filters])
  if (failed)
    return (
      <div className="empty" role="alert">
        Could not load service data. <button onClick={() => location.reload()}>Try again</button>
      </div>
    )
  if (!meta || !filters)
    return (
      <div className="empty" role="status">
        Loading service records…
      </div>
    )
  const length = daysBetween(filters.from, filters.to).length
  const replay = filters.to !== meta.end
  return (
    <>
      <header id="overview">
        <div className="wrap row">
          <a href="#top" className="logo">
            <svg width="34" height="32" viewBox="0 0 34 32" fill="currentColor" aria-hidden="true">
              <path d="M0 26 12 4h7L7 26zM10 26 22 4h7L17 26zM20 26l7-13 7 13z" />
            </svg>
            Relay
          </a>
          <nav>
            <a href="#overview">Overview</a>
            <a href="#services">Services</a>
          </nav>
          <button
            className="quality"
            aria-label="Data quality"
            disabled={!view}
            onClick={() => open('quality')}
          >
            <Database size={16} />
            Data quality <span>{meta.issues.length}</span>
          </button>
          <Share key={viewLink(filters, display)} url={viewLink(filters, display)} />
          <button
            className="control export"
            disabled={!view}
            onClick={() => view && download(view, filters)}
            aria-label="Export CSV"
          >
            <ArrowDownToLine size={16} />
            <span>Export CSV</span>
          </button>
          <ThemeSwitch />
        </div>
      </header>
      <main className="wrap">
        <div className="toolbar">
          <div>
            <h1>Service overview</h1>
            <p>
              {meta.services.length} services <span>·</span> Data through {date(meta.end)},{' '}
              {meta.end.slice(0, 4)}
            </p>
          </div>
          <div className="filters">
            <label className="control">
              <Layers size={16} />
              <select
                aria-label="Filter by service"
                value={filters.service || ''}
                onChange={(e) => change({ ...filters, service: e.target.value || undefined })}
              >
                <option value="">All services</option>
                {meta.services.map((name) => (
                  <option key={name} value={name}>
                    {label(name)}
                  </option>
                ))}
              </select>
              <ChevronDown size={14} />
            </label>
            <DateRange filters={filters} meta={meta} change={change} />
            <div className="segments">
              {[7, 14, 30].map((n) => (
                <button
                  key={n}
                  aria-pressed={length === n}
                  onClick={() =>
                    change({
                      ...filters,
                      to: meta.end,
                      from:
                        shift(meta.end, 1 - n) < meta.start ? meta.start : shift(meta.end, 1 - n),
                    })
                  }
                >
                  {n}D
                </button>
              ))}
            </div>
          </div>
        </div>
        {invalid && (
          <div role="alert" className="note">
            This link has an invalid service or date range. Showing the latest week for all
            services.
          </div>
        )}
        {replay && (
          <div className="note row">
            <span>Replay through {date(filters.to)} · Later records excluded.</span>
            <button onClick={() => change({ ...filters, from: shift(meta.end, -6), to: meta.end })}>
              <RotateCcw size={14} /> Latest week
            </button>
          </div>
        )}
        {!view ? (
          <div className="empty" role="status">
            Updating overview…
          </div>
        ) : (
          <>
            <Brief view={view} open={open} />
            {(view.total.count < view.expected || view.total.priced < view.expected) && (
              <button className="note" onClick={() => open('quality')}>
                {view.total.count ? 'Partial coverage' : 'No records for selection'} ·{' '}
                {view.total.count}/{view.expected} service days, {view.total.priced} with cost. View
                data notes →
              </button>
            )}
            {view.total.count > 0 && (
              <>
                {length !== 7 && (
                  <div className="period">
                    Selected range · {date(filters.from)} – {date(filters.to)} · {length}{' '}
                    {length === 1 ? 'day' : 'days'}
                  </div>
                )}
                <Numbers view={view} />
                <Trends
                  view={view}
                  open={open}
                  metric={display.metric}
                  setMetric={(metric) => update({ ...display, metric })}
                />
              </>
            )}
            <ServiceTable view={view} open={open} display={display} update={update} />
            <footer>
              Rates use total errors divided by total requests. Weekly checks compare the last two
              weeks ending {date(filters.to)}. Early warnings compare two days against the preceding
              week.
            </footer>
            {panel === 'quality' ? (
              <Quality meta={meta} close={close} />
            ) : panel ? (
              <Investigation view={view} s={panel} close={close} />
            ) : null}
          </>
        )}
      </main>
    </>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
