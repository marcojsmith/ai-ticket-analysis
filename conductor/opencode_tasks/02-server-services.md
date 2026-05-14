# Task: Server Services — CSV Parser, SQLite, Ollama, Analysis Pipeline

## Context

Read these files first to understand existing code:
- `server/src/index.ts` — existing Fastify server stub
- `client/src/types/ticket.ts` — all shared types (RawTicket, TicketAnalysis, AnalysedTicket, ReportData, ProgressEvent, ConsultingOpportunity)
- `AGENTS.md` — domain rules, CSV format, SQLite schema, SAP module list

Key facts:
- Ollama runs at `http://localhost:11434`, model: `gemma4:e2b`
- CSV has 5 metadata rows before header row 6
- Header: `Id, Subject, Description, Time log entries duration, Type, Related Module, Priority, Status, SLA, Created, Events > Comment`
- Comments field: single quoted CSV field, individual comments separated by ` , ` (comma with surrounding spaces)
- SQLite DB path: `../data/analysis.db` relative to `server/src/`
- Server port: 3001

## Instructions

### 1. Create `server/src/constants/sapModules.ts`

Export a const array `SAP_MODULES` of strings (the predefined list):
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

### 2. Create `server/src/db/database.ts`

- Import `better-sqlite3`
- Open DB at path resolved relative to the file: `../../data/analysis.db`
- Run `PRAGMA journal_mode=WAL`
- Create tables if not exist (exact SQL from AGENTS.md schema):
  - `analyses` table
  - `tickets` table
  - `reports` table
- Export the `db` instance as default

### 3. Create `server/src/services/csvParser.ts`

Export function `parseTicketCsv(csvText: string): RawTicket[]`

Logic:
- Split text into lines
- Find the header row by scanning for a line containing `"Id"` — skip all rows before it
- Use papaparse to parse from that header row onwards (papaparse's `parse()` with `header: true`, `skipEmptyLines: true`)
- Map each parsed row to `RawTicket`:
  - `id` = `row['Id']`
  - `subject` = `row['Subject']`
  - `description` = `row['Description']`
  - `timeLogDuration` = `parseInt(row['Time log entries duration']) || 0`
  - `type` = `row['Type']`
  - `reportedModule` = `row['Related Module']`
  - `priority` = `row['Priority']`
  - `status` = `row['Status']`
  - `sla` = `row['SLA']`
  - `createdAt` = `row['Created']`
  - `comments` = split `row['Events > Comment']` by ` , ` (space-comma-space), filter empty strings
- Return array of `RawTicket`

### 4. Create `server/src/services/ollamaClient.ts`

Export async function `ollamaChat(prompt: string): Promise<string>`

- POST to `http://localhost:11434/api/generate`
- Body: `{ model: 'gemma4:e2b', prompt, stream: false, format: 'json', options: { temperature: 0 } }`
- Return `response.response` (the string content)
- Throw descriptive error if Ollama is unreachable or returns non-200

### 5. Create `server/src/services/ticketAnalyzer.ts`

Export async function `analyzeTicket(ticket: RawTicket): Promise<TicketAnalysis>`

Build a concise prompt that:
- Lists the SAP_MODULES array
- Provides ticket data: subject, type, reportedModule, priority, sla, description (first 500 chars), comments joined (first 800 chars total)
- Asks Ollama to return JSON matching this exact structure:
  ```json
  {
    "detectedModule": "<one of the SAP_MODULES values>",
    "moduleConfidence": "high|medium|low",
    "moduleMatchesReported": true|false,
    "issueCategory": "permissions|configuration|integration|bug|training|process|data|performance|other",
    "rootCause": "<one sentence>",
    "slaBreached": true|false,
    "complexity": "low|medium|high",
    "consultingSignals": ["<signal1>", "<signal2>"],
    "oneLiner": "<short summary of the ticket>"
  }
  ```
- Determine `slaBreached` from the SLA field string: breached if it contains "Exceeded SLA"
- Parse the JSON response from Ollama
- Return typed `TicketAnalysis`
- On parse error: return a safe fallback with `detectedModule: 'General / Unclassified'`, `moduleConfidence: 'low'`, etc.

### 6. Create `server/src/services/synthesizer.ts`

Export async function `synthesizeReport(tickets: AnalysedTicket[]): Promise<Omit<ReportData, 'analysisId' | 'clientName' | 'ticketCount' | 'createdAt' | 'tickets'>>`

Build a summary prompt with:
- Total ticket count
- Module distribution (count per module)
- Issue category distribution
- SLA breach count
- Priority breakdown
- List of all oneLiner summaries (max 50 tickets worth)
- All consulting signals flattened

Ask Ollama to return JSON:
```json
{
  "topPainPoints": ["<string>", ...],
  "moduleRiskRanking": [{ "module": "", "ticketCount": 0, "criticalCount": 0, "slaBreachCount": 0 }],
  "recurringPatterns": ["<string>", ...],
  "consultingOpportunities": [
    { "area": "", "priority": "critical|high|medium", "evidence": "", "estimatedImpact": "" }
  ],
  "executiveSummary": "<2-3 paragraph narrative for a consulting pitch>"
}
```

Parse and return typed result. On error, return safe fallback with empty arrays and placeholder summary.

### 7. Create `server/src/routes/analyze.ts`

Export an async function `analyzeRoutes(fastify: FastifyInstance): Promise<void>` that registers:

**POST `/api/analyze`** — accepts multipart form with:
- `clientName` (string field)
- `file` (CSV file)

Handler logic:
1. Parse multipart: extract `clientName` and CSV buffer
2. Convert buffer to string, call `parseTicketCsv()`
3. Generate `analysisId` = `crypto.randomUUID()`
4. Insert into `analyses` table with status `'processing'`
5. Set response headers for SSE: `Content-Type: text/event-stream`, `Cache-Control: no-cache`, `Connection: keep-alive`
6. Send SSE event `progress` with `{ processed: 0, total: tickets.length }`
7. Loop through tickets:
   - Call `analyzeTicket(ticket)`
   - Insert into `tickets` table (JSON.stringify arrays)
   - Send SSE `progress` event: `{ processed: i+1, total, currentTicket: ticket.subject }`
8. Call `synthesizeReport(analysedTickets)`
9. Insert into `reports` table
10. Update `analyses` table status to `'complete'`
11. Send SSE `complete` event: `{ analysisId }`
12. End response

SSE event format: `data: ${JSON.stringify(payload)}\n\n`

On any error: send SSE `error` event, update DB status to `'error'`, end response.

**GET `/api/report/:analysisId`** — returns full `ReportData`:
1. Query `analyses`, `tickets`, `reports` tables by `analysisId`
2. Parse JSON fields from tickets (`consultingSignals`)
3. Parse JSON fields from reports
4. Return assembled `ReportData` object

### 8. Update `server/src/index.ts`

- Import and register `analyzeRoutes` plugin
- Ensure multipart plugin is registered before routes

## Constraints

- No `any` types — use proper types from `ticket.ts` (import using relative paths)
- Import `RawTicket`, `TicketAnalysis`, `AnalysedTicket`, `ReportData` from `../../client/src/types/ticket` — or duplicate/re-export the types in `server/src/types/ticket.ts` (preferred: duplicate to avoid cross-package imports)
- Create `server/src/types/ticket.ts` as a copy of `client/src/types/ticket.ts` so server is self-contained
- Keep prompts concise — gemma4:e2b is a small model, don't overload it
- SSE must flush each event immediately
- Truncate description to 500 chars and comments to 800 chars total before sending to Ollama

## Results

All files created and verified:

| # | File | Status |
|---|------|--------|
| 1 | `server/src/constants/sapModules.ts` | Created |
| 2 | `server/src/types/ticket.ts` | Created (copy of client types with `| string` on `TicketPriority`) |
| 3 | `server/src/db/database.ts` | Created (SQLite, WAL, 3 tables) |
| 4 | `server/src/services/csvParser.ts` | Created (header scan + papaparse) |
| 5 | `server/src/services/ollamaClient.ts` | Created (POST to localhost:11434, JSON format) |
| 6 | `server/src/services/ticketAnalyzer.ts` | Created (prompt builder + Ollama call + fallback) |
| 7 | `server/src/services/synthesizer.ts` | Created (aggregation prompt + fallback) |
| 8 | `server/src/routes/analyze.ts` | Created (POST SSE stream + GET report endpoint) |
| 9 | `server/src/index.ts` | Updated (registered `analyzeRoutes`) |

Also removed nonexistent `@radix-ui/react-badge` from client dependencies to fix install.
`bun run type-check` passes clean. Build succeeds.
