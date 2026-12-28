import { useState, type ReactNode } from 'react'
import * as Dialog from '@radix-ui/react-dialog'
import { ArrowRight, Check, Copy, TriangleAlert, X, ShieldCheck, Clock3 } from 'lucide-react'
import type { Issue } from '../shared/ingestion'

import { rule, type Metadata, type Service, type Report } from '../shared/metrics'
import { date, label, number, percent, share } from './format'
import { Trend } from './Charts'
import { Terrain } from './Terrain'

export function Drawer({
  title,
  description,
  children,
  close,
}: {
  title: string
  description: string
  children: ReactNode
  close: () => void
}) {
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open) close()
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content className="drawer">
          <div className="row">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close className="control" aria-label="Close">
              <X size={17} />
            </Dialog.Close>
          </div>
          <Dialog.Description>{description}</Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
function Issues({ list }: { list: Issue[] }) {
  return (
    <>
      {list.map((item, i) => (
        <article className="issue" key={i}>
          <h3>
            {item.kind}
            <small>
              {item.date && date(item.date)} · {item.service}
            </small>
          </h3>
          <p>{item.detail}</p>
        </article>
      ))}
    </>
  )
}
export function Quality({ meta, close }: { meta: Metadata; close: () => void }) {
  return (
    <Drawer
      title="Data quality"
      description={
        'Full dataset · ' + date(meta.start) + ' – ' + date(meta.end) + ', ' + meta.end.slice(0, 4)
      }
      close={close}
    >
      <div className="facts">
        <div>
          Source records<b>{meta.sourceCount}</b>
        </div>
        <div>
          Accepted<b>{meta.accepted}</b>
        </div>
        <div>
          Excluded<b>{meta.sourceCount - meta.accepted}</b>
        </div>
      </div>
      <h3>Review log · {meta.issues.length} findings</h3>
      <Issues list={meta.issues} />
    </Drawer>
  )
}
function handoff(s: Service, view: Report) {
  const c = s.comparison
  const end = s.history.at(-1)!
  return [
    label(s.name) + ' · ' + (s.region ?? 'No region') + ' · through ' + end.date,
    c
      ? '7-day error rate ' +
        percent(c.current.rate) +
        ' vs ' +
        percent(c.previous.rate) +
        ' the week before. ' +
        number(c.current.errors) +
        ' errors (' +
        share(c.current.errors, view.week.errors).toFixed(1) +
        '% of recorded service errors).'
      : 'Insufficient data for a weekly comparison.',
    end.peak === null ? 'Latest P95 unavailable.' : 'Latest daily P95 ' + end.peak + ' ms.',
    c?.flagged
      ? 'Estimated ' +
        number(Math.round(c.excess)) +
        ' excess errors at current volume. Check deployments and upstream dependencies around the initial rise.'
      : 'No regression confirmed.',
  ].join('\n')
}
function CopySummary({ text }: { text: string }) {
  const [status, set] = useState('Copy summary')
  return (
    <>
      <button
        className="control"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            set('Copied')
            setTimeout(() => set('Copy summary'), 1800)
          } catch {
            set('Copy manually')
          }
        }}
      >
        {status === 'Copied' ? <Check size={15} /> : <Copy size={15} />}
        <span aria-live="polite">{status}</span>
      </button>
      {status === 'Copy manually' && (
        <textarea readOnly value={text} onFocus={(e) => e.target.select()} />
      )}
    </>
  )
}
function Rule() {
  return (
    <>
      Compare the last 7 days with the preceding 7. Flag an error rate at least {rule.ratio}× the
      baseline and up {rule.increase} percentage points or more. Require traffic every day and{' '}
      {number(rule.minRequests)} requests per week. A zero baseline uses only the point threshold.
    </>
  )
}

export function Brief({ view, open }: { view: Report; open: (s: Service) => void }) {
  const [expanded, setExpanded] = useState(false)
  const s = view.services.find((s) => s.name === view.context)!
  const c = s.comparison
  const end = s.history.at(-1)!.date
  const available = view.services.filter((item) => item.comparison).length
  const gap = s.history.slice(-14).find((day) => day.count === 0)
  const Flag = c?.flagged ? TriangleAlert : available ? ShieldCheck : Clock3
  const title =
    c?.flagged && view.services.length === 1
      ? label(s.name) + ' error rate reached ' + percent(c.current.rate)
      : c?.flagged
        ? label(s.name) +
          ' accounts for ' +
          share(c.current.errors, view.week.errors).toFixed(0) +
          '% of errors'
        : available
          ? 'No weekly regression detected'
          : gap
            ? 'Missing service data'
            : 'More history needed'
  return (
    <section className="brief">
      <Terrain />
      <div className="briefText">
        <div className="kicker">
          <Flag size={15} />
          {c?.flagged ? 'Needs attention' : available ? 'Weekly check' : 'Limited coverage'}
          <span>·</span>
          {s.history.length >= 7 && '7-day check · '}
          {date(s.history.at(-7)?.date ?? s.history[0].date)} – {date(end)}
        </div>
        <h2>{title}</h2>
        <p>
          {c?.flagged ? (
            <>
              Error rate rose from <b>{percent(c.previous.rate)}</b> to{' '}
              <b>{percent(c.current.rate)}</b> {c.traffic < 0 ? 'despite' : 'with'}{' '}
              {Math.abs(c.traffic).toFixed(1)}% {c.traffic < 0 ? 'less' : 'more'} traffic.
            </>
          ) : available ? (
            view.services.length === 1 && c ? (
              'Error rate was ' +
              percent(c.current.rate) +
              ' compared with ' +
              percent(c.previous.rate) +
              ' the previous week.'
            ) : (
              available +
              ' of ' +
              view.services.length +
              ' services had enough data for a week-over-week comparison.'
            )
          ) : gap ? (
            label(s.name) +
            ' has no record on ' +
            date(gap.date) +
            '. The weekly check is paused for this service.'
          ) : (
            'Two full weeks with sufficient traffic are required to compare performance.'
          )}
        </p>
        <div className="actions">
          <button onClick={() => open(s)}>
            {c?.flagged ? 'Investigate ' : 'Review '}
            {label(s.name)} <ArrowRight size={16} />
          </button>
          <button
            aria-expanded={expanded}
            aria-controls="rule"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? 'Hide explanation' : c?.flagged ? 'Why was this flagged?' : 'How it works'}
          </button>
        </div>
        <div id="rule" hidden={!expanded}>
          {c?.flagged && (
            <h3>
              {label(s.name)} · {c.ratio !== null && c.ratio.toFixed(2) + '× the previous rate · '}+
              {c.increase.toFixed(2)} percentage points
            </h3>
          )}
          <p>
            <Rule />
          </p>
        </div>
      </div>
    </section>
  )
}
export function Investigation({ s, view, close }: { s: Service; view: Report; close: () => void }) {
  const c = s.comparison,
    end = s.history.at(-1)!
  const start = s.history.at(-7)?.date ?? s.history[0].date
  return (
    <Drawer
      title={label(s.name)}
      description={
        (s.region ?? 'Region unavailable') +
        ' · Through ' +
        date(end.date) +
        ', ' +
        end.date.slice(0, 4)
      }
      close={close}
    >
      <div className="row">
        <span className={'badge ' + (c?.flagged ? 'warn' : '')}>
          {c?.flagged ? 'Needs attention' : c ? 'No regression' : 'Limited data'}
        </span>
        <CopySummary text={handoff(s, view)} />
      </div>
      <h3>
        Weekly comparison · {date(start)} – {date(end.date)}
      </h3>
      {c ? (
        <>
          <div className="facts">
            <div>
              Previous rate<b>{percent(c.previous.rate)}</b>
            </div>
            <div>
              Current rate<b>{percent(c.current.rate)}</b>
            </div>
            <div>
              Change
              <b>
                {c.increase > 0 ? '+' : ''}
                {c.increase.toFixed(2)} pp
              </b>
            </div>
          </div>
          <p>
            {number(c.current.errors)} errors across {number(c.current.requests)} requests. This
            service handled {share(c.current.requests, view.week.requests).toFixed(1)}% of traffic
            and accounted for {share(c.current.errors, view.week.errors).toFixed(1)}% of errors.{' '}
            {c.ratio !== null && 'Error rate is ' + c.ratio.toFixed(2) + '× the preceding week.'}
          </p>
          {c.flagged && (
            <div className="impact">
              <h3>~{number(Math.round(c.excess))} excess errors</h3>
              <p>
                At the previous rate, this volume would produce about{' '}
                {number(Math.round(c.current.errors - c.excess))} errors. Across all recorded
                services, the rate would be{' '}
                {percent((100 * (view.week.errors - c.excess)) / view.week.requests)} instead of{' '}
                {percent(view.week.rate)}.
              </p>
              <p>
                First flagged {s.firstFlag && date(s.firstFlag)}. Check deployments and upstream
                dependencies around the initial rise. The records cannot establish a cause.
              </p>
            </div>
          )}
        </>
      ) : (
        <p>Insufficient traffic or coverage for two complete weeks.</p>
      )}
      <details>
        <summary>Detection rule</summary>
        <p>
          <Rule />
        </p>
      </details>
      <h3>
        History · {date(s.history[0].date)} – {date(end.date)}
      </h3>
      {s.firstFlag && <small className="flagMarker">First weekly flag · {date(s.firstFlag)}</small>}
      {(['rate', 'peak', 'requests'] as const).map((key, i) => (
        <div className="history" key={key}>
          <small>{['Daily error rate', 'Daily P95 latency', 'Daily requests'][i]}</small>
          <Trend days={s.history} metric={key} mainName={label(s.name)} firstFlag={s.firstFlag} />
        </div>
      ))}
      <h3>Data notes for selected range</h3>
      {s.issues.length ? <Issues list={s.issues} /> : <p>No recorded issues.</p>}
    </Drawer>
  )
}
