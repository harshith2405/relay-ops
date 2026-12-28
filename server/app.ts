import express from 'express'
import { z } from 'zod'
import { metadata, report } from '../shared/metrics'
import { type Dataset } from '../shared/ingestion'

export function createApp(data: Dataset) {
  const app = express()
  const meta = metadata(data)
  app.disable('x-powered-by')
  app.get('/api/health', (_, res) => {
    res.json({ status: 'ok' })
  })
  app.get('/api/data-quality', (_, res) => {
    res.json(meta)
  })
  const query = z
    .object({
      from: z.iso.date().default(meta.start),
      to: z.iso.date().default(meta.end),
      service: z.string().min(1).optional(),
    })
    .strict()
  app.get(['/api/overview', '/api/services', '/api/services/:name'], (req, res) => {
    const result = query.safeParse(req.query)
    if (!result.success) {
      res.status(400).json({ error: 'Use from and to as YYYY-MM-DD and an optional service.' })
      return
    }
    const { from, to } = result.data
    const service = typeof req.params.name === 'string' ? req.params.name : result.data.service
    if (from > to || from < meta.start || to > meta.end) {
      res.status(400).json({ error: 'Choose an ordered range within the dataset.' })
      return
    }
    if (service && !data.services.includes(service)) {
      res.status(404).json({ error: 'Unknown service' })
      return
    }
    const view = report(data, { from, to, service })
    res.json(
      req.params.name ? view.services[0] : req.path === '/api/services' ? view.services : view,
    )
  })
  app.use('/api', (_, res) => {
    res.status(404).json({ error: 'Unknown endpoint' })
  })
  app.use(express.static('dist'))
  return app
}
