# Relay

[![Tests](https://github.com/harshith2405/relay-ops/actions/workflows/test.yml/badge.svg)](https://github.com/harshith2405/relay-ops/actions/workflows/test.yml)

A morning dashboard for deciding which service to investigate first.

[Open the dashboard](https://harshith2405.github.io/relay-ops/) · [Mobile preview](docs/mobile.png) · [Dark mode](docs/night.png)

**Search handled 15% of requests and produced 67% of errors** in the final week of the October 2026 snapshot. Its error rate rose from 0.84% to 2.70% while traffic fell 2.6%. Open **Investigate Search** to compare daily latency and errors, inspect the rule and copy an incident summary.

![Relay showing the Search regression](docs/overview.png)

## Run locally

Use Node.js 22.12+ and npm. From a fresh checkout run

```sh
npm start
```

Open [localhost:3000](http://localhost:3000). On first launch npm installs locked dependencies from the registry. The command type-checks the project, builds the UI and starts Express. Set `PORT` if 3000 is occupied. No keys or database are needed.

The public GitHub Pages demo uses a validated snapshot embedded at build time. The local version serves the same calculations through the API. Both use [the supplied dataset](https://hiring.id8devhub.com/datasets/service-usage.json). This is historical data.

## Try a replay

Use the date picker or follow the same service through three saved views.

1. [October 20](https://harshith2405.github.io/relay-ops/?from=2026-10-14&to=2026-10-20&service=search) shows the baseline.
2. [October 22](https://harshith2405.github.io/relay-ops/?from=2026-10-16&to=2026-10-22&service=search) shows the first early warning. Two daily error rates reached 0.99% and 1.21% against a 0.58% baseline.
3. [October 26](https://harshith2405.github.io/relay-ops/?from=2026-10-20&to=2026-10-26&service=search) shows the first weekly flag. Open the service to compare both dates on the charts.

The table and totals follow the selected range. Both checks use history through its end date, including earlier days outside the selection. The data quality log covers the whole file.

**Copy link** preserves the dates, service, chart metric, table search and sort order. The search text appears in the URL. **Copy summary** includes a direct link to the service being investigated. Export CSV uses the dashboard selection, while table search only narrows the displayed rows.

The top-right switch follows your device theme on first visit and saves your choice locally. Reduced motion disables the reveal animation.

## How the numbers work

- **Error rate** divides total errors by total requests. With no traffic the rate is unavailable.
- **Early warning** compares two consecutive daily error rates with the same traffic-weighted seven-day baseline immediately before them. Each must be at least 1.5 times the baseline and at least 0.3 percentage points higher. Every day needs at least 1,000 requests. This avoids reacting to one isolated spike. Once the weekly rule fires for a service, it takes priority.
- **Weekly check** compares the last seven days with the preceding seven. Each week needs at least 1,000 requests and traffic every day. Flag a service if the rate at least doubles and rises by 0.5 percentage points or more. With a zero baseline only the point threshold applies. These are triage heuristics. In Search, the error rate and latency start rising around October 21. The weekly check first flags it on October 26. The dashed line in the investigation charts marks detection, which can lag the onset by several days.
- **Impact** subtracts expected errors at the prior week's rate from observed errors at the current volume. Search recorded 42,156 errors versus about 13,147 expected. The difference of 29,009 is an estimate. The file cannot establish cause or unique users affected.
- **Latency** uses daily P95 observations. Peak daily P95 is the largest reported value. Computing a true weekly P95 would require a latency distribution.
- **Spend** sums reported nonnegative costs in cents. Missing values stay unavailable. The cards suppress prior-period comparisons when coverage is incomplete.

## Data quality

The file has 241 rows. Relay accepts 239 and shows six findings. The source stays unchanged. The dashboard assumes one region per service and one expected observation per service per day.

| Observation | Treatment |
| --- | --- |
| Oct 12, identical payments record | Count once |
| Oct 19, `Payments-API` conflicts with `payments-api` | Keep the canonical lowercase record. Quarantine the conflicting 588,035 requests. A case change alone would merge unrelated measurements. |
| Oct 19, Web Gateway missing | Leave a gap. The conflicting row resembles Web Gateway, but the source cannot confirm its identity. |
| Oct 5, Media Resize and Oct 15, Auth API | Omit missing latency only |
| Oct 9, Search cost of −$130.28 | Exclude from reported spend pending confirmation of a possible credit |

## Implementation

[Ingestion](shared/ingestion.ts) validates the file with Zod. [Metrics](shared/metrics.ts) contains the pure calculations. [Express](server/app.ts) validates queries and serves the API and built React client. A small read-only file fits in memory and keeps startup reproducible.

| GET endpoint | Result |
| --- | --- |
| `/api/health` | Readiness |
| `/api/data-quality` | Coverage, service list and findings |
| `/api/overview` | Totals, trends, comparisons and alerts |
| `/api/services` | Service summaries |
| `/api/services/search` | Single service and history |

Analytics routes accept inclusive ISO dates. For example, [inspect the final week](http://localhost:3000/api/overview?from=2026-10-24&to=2026-10-30&service=search). Without dates, the API returns the full range.

## Verification

[GitHub Actions](.github/workflows/test.yml) runs a clean install, tests, both builds and the Chromium suite against Express on pushes and pull requests to main.

After setup, run `npm test` for metric, ingestion and HTTP tests. Fixtures include a regression in an unrelated service and a replay with future observations removed.

For browser tests, install Chromium with `npx playwright install chromium` or set `BROWSER_PATH` to a Chromium executable, then run `npm run test:ui`. Playwright starts the app if necessary. Set `BASE_URL` to check an existing deployment. Run `npm run build:demo` to produce static files in `.preview/site`.

## Next improvement

Tune the weekly thresholds against a longer history and each service's reliability objectives. For example, compare alert timing and false positives against known incidents before using this rule for paging.
