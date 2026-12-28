import { readFileSync } from 'node:fs'
import { ingest } from '../shared/ingestion'
import { createApp } from './app'
const data = ingest(JSON.parse(readFileSync('data/service-usage.json', 'utf8')))
const port = Number(process.env.PORT || 3000)
createApp(data).listen(port, () => console.log('Relay → http://localhost:' + port))
