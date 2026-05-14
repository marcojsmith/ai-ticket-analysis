# AI Ticket Analyser — Agent Guide

You are a senior full-stack developer building **AI Ticket Analyser** — a local, privacy-first tool that parses SAP support ticket CSVs, analyses them with a local Ollama LLM (gemma4:e2b), and produces a consulting-grade insight report.

---

## Quick Reference

| DO NOT RUN       | DO RUN                    |
| ---------------- | ------------------------- |
| `bun test`       | `bun test --run`          |

| Command                        | Description                        |
| ------------------------------ | ---------------------------------- |
| `bun run dev`                  | Start both frontend and server     |
| `bun run dev:server`           | Start Fastify server only          |
| `bun run dev:client`           | Start Vite frontend only           |
| `bun run type-check`           | TypeScript check (both packages)   |
| `bun run lint`                 | ESLint across project              |
| `bun run build`                | Production build                   |
| `bun run test --run`           | Run tests (non-interactive)        |

**URLs:** Frontend: `http://localhost:5173` · Server: `http://localhost:3001`

---

# 1. Core Rules

- **NO cloud services.** Everything runs locally — Ollama, SQLite, Fastify.
- **Sensitive data.** Never log ticket content. Never send data to external APIs.
- **Priorities:** type safety → correctness → code quality → performance.
- **No `any` types.** Use specific types and interfaces throughout.
- **Always read files before editing them.**

---

# 2. Project Structure

```
ai-ticket-analysis/
├── src/                          # Vite + React frontend
│   ├── components/
│   │   ├── CsvUpload.tsx
│   │   ├── AnalysisProgress.tsx
│   │   └── report/
│   │       ├── SummaryCards.tsx
│   │       ├── ModuleBreakdown.tsx
│   │       ├── IssueCategoryChart.tsx
│   │       ├── SlaAnalysis.tsx
│   │       ├── PriorityTimeline.tsx
│   │       ├── ConsultingOpportunities.tsx
│   │       └── ExecutiveSummary.tsx
│   ├── pages/
│   │   ├── UploadPage.tsx
│   │   └── ReportPage.tsx
│   ├── hooks/
│   │   └── useAnalysis.ts
│   └── types/
│       └── ticket.ts
│
├── server/                       # Fastify API (local)
│   ├── index.ts
│   ├── routes/
│   │   └── analyze.ts
│   ├── services/
│   │   ├── csvParser.ts
│   │   ├── ollamaClient.ts
│   │   ├── ticketAnalyzer.ts
│   │   └── synthesizer.ts
│   └── constants/
│       └── sapModules.ts
│
├── data/                         # SQLite DB (gitignored)
├── conductor/
│   └── opencode_tasks/           # Delegated implementation tasks
└── csv-import/                   # Example CSVs (gitignored)
```

---

# 3. Tech Stack

| Layer     | Technology                        |
| --------- | --------------------------------- |
| Frontend  | Vite + React + TypeScript         |
| UI        | shadcn/ui + Recharts              |
| Server    | Fastify + TypeScript              |
| LLM       | Ollama `gemma4:e2b` (local only)  |
| Database  | SQLite via `better-sqlite3`       |
| CSV       | `papaparse`                       |
| Runtime   | Bun                               |
| Streaming | Server-Sent Events (SSE)          |

---

# 4. Key Domain Rules

## CSV Format
- First 5 rows are metadata — **always skip them**
- Header row is row 6: `Id, Subject, Description, Time log entries duration, Type, Related Module, Priority, Status, SLA, Created, Events > Comment`
- `Events > Comment` is a single quoted field with comment entries separated by ` , ` (comma with spaces)
- `SLA` field contains strings like `"Exceeded SLA - Paused - 106%"` or `"Paused - 3%"` or `""`

## SAP Modules (predefined list — source of truth)
```
Employee Central (EC)
Employee Central Payroll (ECP)
Employee Central Time Tracking & Time Off
Recruiting Management
Recruiting Marketing
Onboarding
Learning Management System (LMS)
Performance & Goals
Succession & Development
Compensation Management
Workforce Analytics & Planning
SAP HCM (On-Premise)
SAP Basis / Technical
SAP Integration / Middleware
SAP Security & Authorizations
SRM (Supplier Relationship Management)
General / Unclassified
```

## Ollama
- Model: `gemma4:e2b`
- Base URL: `http://localhost:11434`
- Always request JSON format output
- Temperature: 0 for consistency

## Analysis Pipeline
1. Parse CSV → extract tickets
2. Per-ticket: POST to Ollama → structured JSON (module, category, complexity, signals)
3. After all tickets: synthesize cross-ticket → insights + executive narrative
4. Store all in SQLite
5. Frontend streams progress via SSE, then fetches final report

---

# 5. SQLite Schema

```sql
CREATE TABLE analyses (
  id TEXT PRIMARY KEY,
  client_name TEXT,
  created_at INTEGER,
  ticket_count INTEGER,
  status TEXT  -- 'processing' | 'complete' | 'error'
);

CREATE TABLE tickets (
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
  consulting_signals TEXT,  -- JSON array
  one_liner TEXT,
  created_at TEXT
);

CREATE TABLE reports (
  analysis_id TEXT PRIMARY KEY,
  top_pain_points TEXT,        -- JSON
  module_risk_ranking TEXT,    -- JSON
  recurring_patterns TEXT,     -- JSON
  consulting_opportunities TEXT, -- JSON
  executive_summary TEXT
);
```

---

# 6. Coding Standards

- No `any` types
- JSDoc all exported functions
- Functional React components only
- Tailwind for styling (no hardcoded colours)
- shadcn/ui components preferred
- Error boundaries on all async operations
