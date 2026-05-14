# Task: Delete Runs + FIFO Queue

## Context

Read these files first:
- `server/src/routes/analyze.ts` — all API routes, SSE stream, cancel logic
- `server/src/db/database.ts` — SQLite db
- `server/src/services/csvParser.ts` — parseTicketCsv
- `client/src/pages/RunsPage.tsx` — runs page with live progress
- `client/src/pages/ReportsPage.tsx` — reports page
- `client/src/types/ticket.ts` — AnalysisSummary, AnalysisStatus
- `client/src/contexts/AnalysisContext.tsx` — global SSE context

## What needs to change

### 1. Delete a run (server + UI)
- New endpoint: `DELETE /api/analyses/:id/delete` — removes the analysis AND its tickets AND its report from the DB permanently. Works on any status (cancel first if processing, then delete rows).
- ReportsPage: add a delete button (trash icon) on each row. Confirm with `window.confirm()` before deleting.
- RunsPage all-runs table: add delete button on rows where status is NOT 'processing'. For processing rows, only show cancel.

### 2. FIFO queue (server)

Currently each POST /api/analyze starts processing immediately. If one is already running, a second upload should be queued and processed after the first completes.

**Server changes in `server/src/routes/analyze.ts`:**

Add at module scope:
```typescript
type QueuedJob = {
  analysisId: string
  clientName: string
  rawTickets: RawTicket[]
  sendEvent: (type: string, payload: Record<string, unknown>) => void
  endReply: () => void
}

let isProcessing = false
const jobQueue: QueuedJob[] = []
```

Refactor `POST /api/analyze` handler:
1. Parse CSV and create analysisId as before
2. Insert into DB with status `'queued'` (not `'processing'`)
3. Set up SSE headers and `sendEvent`/`endReply` helpers as before
4. Send initial SSE event: `{ type: 'queued', position: jobQueue.length + (isProcessing ? 1 : 0) }`
5. Push job to `jobQueue`
6. Call `drainQueue()` (non-blocking — do NOT await)

Add `async function drainQueue()`:
```typescript
async function drainQueue() {
  if (isProcessing || jobQueue.length === 0) return
  isProcessing = true
  const job = jobQueue.shift()!
  await runJob(job)
  isProcessing = false
  drainQueue()
}
```

Extract all ticket-processing logic into `async function runJob(job: QueuedJob)`:
- Update DB status to `'processing'`
- Send SSE event `{ type: 'started', total: job.rawTickets.length }`
- Loop through tickets, call `analyzeTicket`, check cancel, insert to DB, send progress events
- Call `synthesizeReport`, insert report, update status to `'complete'`
- Send `complete` event
- On error: send `error` event, update DB status
- On cancel: send `error` event with 'Analysis cancelled', update DB status to 'cancelled'
- Always call `job.endReply()` at end

Also update `DELETE /api/analyses/:id` (cancel):
- If job is in `jobQueue` (not yet started): remove it from the queue, update DB to 'cancelled', send error event via its `sendEvent`, call `endReply`. Return `{ ok: true }`.
- If it's the currently running job: add to `cancelledAnalyses` set as before.

### 3. Update types

In `client/src/types/ticket.ts`:
- Add `'queued'` to `AnalysisStatus`
- Add `'queued'` to `AnalysisSummary.status`

### 4. Update `client/src/contexts/AnalysisContext.tsx`

Handle the new `'queued'` SSE event type:
```typescript
case 'queued':
  setStatus('processing') // treat as processing from client perspective — show as queued in UI
  setProgress(p => ({ ...p, total: 0, currentTicket: 'Waiting in queue...' }))
  break
case 'started':
  setProgress(p => ({ ...p, total: payload.total ?? 0, currentTicket: 'Starting...' }))
  break
```

The `ProgressEvent` type in `ticket.ts` needs `'queued'` and `'started'` added to the `type` union.

### 5. Update `client/src/pages/RunsPage.tsx`

- In the active run card: if `progress.currentTicket === 'Waiting in queue...'`, show "Queued — waiting for current run to finish" instead of the progress bar
- In the all-runs table:
  - Add a "Delete" button (trash icon, red text) next to each non-processing row
  - On click: `window.confirm('Delete this run and all its data?')` → call `DELETE /api/analyses/:id/delete` → refresh the analyses list
  - Keep cancel button only for processing rows

### 6. Update `client/src/pages/ReportsPage.tsx`

- Add a "Delete" button (trash icon) to each row in the completed reports table
- On click: `window.confirm('Delete this report permanently?')` → call `DELETE /api/analyses/:id/delete` → remove from local state (no need to re-fetch)
- Import `Trash2` from `lucide-react`

### 7. Update `client/src/pages/RunsPage.tsx` status badge

Add `'queued'` badge: blue/indigo pill with a clock icon (`Clock` from lucide-react).

## Constraints

- No `any` types
- `drainQueue` must never run two jobs concurrently — `isProcessing` flag prevents this
- Queue must handle the case where server restarts (on restart, any 'processing' or 'queued' rows in DB should be marked 'error' on startup)
- Delete must cascade: delete from `tickets`, `reports`, AND `analyses` tables
- The `QueuedJob.sendEvent` and `endReply` closures capture the Fastify `reply.raw` — this is fine since the HTTP connection stays open for SSE

## Results

### 1. Delete a run (server + UI)
- `DELETE /api/analyses/:id/delete` added in `server/src/routes/analyze.ts` — cascades delete across tickets, reports, and analyses tables. Works on any status (cancels if queued or processing first, then deletes rows).
- ReportsPage (`client/src/pages/ReportsPage.tsx`): trash icon delete button on each row with `window.confirm()`.
- RunsPage all-runs table (`client/src/pages/RunsPage.tsx`): delete button on non-processing rows (trash icon, red). Processing rows only show cancel.

### 2. FIFO queue (server)
- `QueuedJob` type, `isProcessing` flag, and `jobQueue` array added at module scope in `server/src/routes/analyze.ts`.
- `POST /api/analyze`: parses CSV, inserts DB with `'queued'` status, sets up SSE, sends `queued` event with position, pushes job, calls `drainQueue()` non-blocking.
- `drainQueue()`: guarded by `isProcessing`, dequeue job, run it, then recurse.
- `runJob(job)`: extracted all ticket-processing logic — updates DB to `'processing'`, sends `started` event, loops tickets with cancel checks, synthesizes report, sends `complete`/`error` events, always calls `endReply()`.
- `DELETE /api/analyses/:id` cancel: first checks if job is in queue (removes it, sends error, calls endReply), otherwise adds to `cancelledAnalyses` set as before.

### 3. Client types (`client/src/types/ticket.ts`)
- `'queued'` added to `AnalysisStatus`, `AnalysisSummary.status`, and `ProgressEvent.type`.
- `'started'` added to `ProgressEvent.type`.

### 4. AnalysisContext (`client/src/contexts/AnalysisContext.tsx`)
- `'queued'` event → sets status to `'processing'` with `currentTicket: 'Waiting in queue...'`.
- `'started'` event → updates total and `currentTicket: 'Starting...'`.

### 5. RunsPage (`client/src/pages/RunsPage.tsx`)
- Active run card: detects queued state via `currentTicket === 'Waiting in queue...'`, shows "Queued — waiting for current run to finish" with Clock icon, no progress bar.
- All-runs table: delete button (Trash2 icon) on non-processing rows.
- Status badge: `'queued'` renders indigo pill with Clock icon.

### 6. ReportsPage (`client/src/pages/ReportsPage.tsx`)
- Trash2 delete button on each completed report row, confirmed with `window.confirm('Delete this report permanently?')`, removes from local state via filter.

### 7. Server restart handling (`server/src/db/database.ts`)
- On startup (after CREATE TABLE), stale `'processing'` or `'queued'` rows are marked `'error'`.

### Verification
- `bun run type-check` — passes (both client + server)
- `bun run lint` — passes
- `bun run test --run` — passes
