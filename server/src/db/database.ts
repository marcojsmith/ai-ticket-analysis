import { Database } from 'bun:sqlite'
import path from 'node:path'

const dbPath = path.resolve(process.cwd(), '../data/analysis.db')
const db = new Database(dbPath, { create: true })

db.exec('PRAGMA journal_mode = WAL')

db.exec(`
  CREATE TABLE IF NOT EXISTS analyses (
    id TEXT PRIMARY KEY,
    client_name TEXT,
    created_at INTEGER,
    ticket_count INTEGER,
    status TEXT
  );

  CREATE TABLE IF NOT EXISTS tickets (
    id TEXT PRIMARY KEY,
    analysis_id TEXT,
    raw_id TEXT,
    subject TEXT,
    type TEXT,
    reported_module TEXT,
    detected_module TEXT,
    module_confidence TEXT,
    module_matches_reported INTEGER,
    issue_category TEXT,
    root_cause TEXT,
    sla_breached INTEGER,
    sla_value TEXT,
    priority TEXT,
    status TEXT,
    complexity TEXT,
    consulting_signals TEXT,
    one_liner TEXT,
    created_at TEXT
  );

  CREATE TABLE IF NOT EXISTS reports (
    analysis_id TEXT PRIMARY KEY,
    top_pain_points TEXT,
    module_risk_ranking TEXT,
    recurring_patterns TEXT,
    consulting_opportunities TEXT,
    executive_summary TEXT
  );
`)

// On startup, mark any stale processing or queued analyses as error
db.prepare(`UPDATE analyses SET status = 'error' WHERE status IN ('processing', 'queued')`).run()

export default db
