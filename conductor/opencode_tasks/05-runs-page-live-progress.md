# Task: Live Progress on Runs Page + Cancel

## Context

Read these files first:
- `client/src/hooks/useAnalysis.ts` — current SSE hook (used locally in UploadPage)
- `client/src/pages/UploadPage.tsx` — currently shows progress inline, navigates to /reports on complete
- `client/src/pages/RunsPage.tsx` — currently only polls /api/analyses, no live progress
- `client/src/App.tsx` — routing + NavBar
- `client/src/types/ticket.ts` — AnalysisStatus, ProgressEvent, AnalysisSummary
- `server/src/routes/analyze.ts` — SSE POST /api/analyze, GET /api/analyses

## What needs to change

1. After upload form is submitted → navigate to `/runs` IMMEDIATELY (before completion)
2. RunsPage shows live per-ticket progress (ticket name, processed/total counter) for the active run
3. SSE stream must survive the page navigation — needs global React context
4. Cancel button on RunsPage stops the active run
5. New server endpoint: `DELETE /api/analyses/:id` — marks analysis as cancelled, processing loop stops

## Instructions

### 1. Create `client/src/contexts/AnalysisContext.tsx`

Move all state from `useAnalysis.ts` into a React context provider. Export:
- `AnalysisProvider` — wraps the app
- `useAnalysisContext()` — hook to consume it

The context value type:
```typescript
interface AnalysisContextValue {
  status: AnalysisStatus
  progress: { processed: number; total: number; currentTicket: string }
  analysisId: string | null
  error: string | null
  startAnalysis: (clientName: string, file: File) => void
  cancelAnalysis: () => void
  reset: () => void
}
```

`cancelAnalysis`:
- Calls `fetch('/api/analyses/' + analysisId, { method: 'DELETE' })` if analysisId exists
- Aborts the SSE stream (existing AbortController)
- Sets status to `'idle'`

Keep all existing SSE stream logic from `useAnalysis.ts` — just lift it into the context.

### 2. Update `client/src/App.tsx`

Wrap the entire app with `<AnalysisProvider>`:
```tsx
<AnalysisProvider>
  <NavBar />
  <div className="pt-14">
    <Routes>...</Routes>
  </div>
</AnalysisProvider>
```

### 3. Update `client/src/pages/UploadPage.tsx`

- Replace `useAnalysis()` with `useAnalysisContext()`
- On form submit: call `startAnalysis()` then IMMEDIATELY call `navigate('/runs')` — do not wait for completion
- Remove ALL progress display from this page — it's only for file selection and submission
- Remove the `status === 'processing'` → show AnalysisProgress block entirely
- The page should just show the upload form always (unless status is processing, in which case show a simple "Analysis in progress..." message with a link to /runs)

### 4. Update `client/src/pages/RunsPage.tsx`

Replace the current polling-only implementation with:

**Active run section (top):**
- Consume `useAnalysisContext()`
- If `status === 'processing'`:
  - Show a prominent card: "Analysing: {progress.currentTicket || 'Starting...'}"
  - Progress bar: `(progress.processed / progress.total) * 100`%
  - Counter: "{progress.processed} of {progress.total} tickets analysed"
  - Animated `Loader2` spinner
  - **Cancel button** (red, outlined): calls `cancelAnalysis()`, then shows "Cancelling..."
- If `status === 'complete'` and `analysisId`: show green banner "Analysis complete!" with "View Report" link to `/report/:analysisId`
- If `status === 'error'`: show red error banner with the error message

**All runs section (below):**
- Keep existing polling of `GET /api/analyses` every 5s (reduced from 3s)
- Show table of ALL analyses (processing + complete + error)
- Columns: Client, Status badge, Tickets, Started, Action ("View" button for complete ones)
- Status badges: processing=amber+spinner, complete=green, error=red, cancelled=slate

### 5. Add cancel endpoint to `server/src/routes/analyze.ts`

Add at module scope (outside the route handler function):
```typescript
const cancelledAnalyses = new Set<string>()
```

Add route inside `analyzeRoutes`:
```
DELETE /api/analyses/:id
```
- Adds the id to `cancelledAnalyses`
- Updates DB: `UPDATE analyses SET status = 'cancelled' WHERE id = ?`
- Returns `{ ok: true }`

In the ticket processing loop (the `for` loop in `POST /api/analyze`), add a check AFTER each `analyzeTicket` call:
```typescript
if (cancelledAnalyses.has(analysisId)) {
  cancelledAnalyses.delete(analysisId)
  sendEvent('error', { error: 'Analysis cancelled' })
  return
}
```

Also add `'cancelled'` as a valid status value in the response type.

### 6. Update `client/src/types/ticket.ts`

Update `AnalysisSummary.status` to include `'cancelled'`:
```typescript
status: 'processing' | 'complete' | 'error' | 'cancelled'
```

### 7. Delete `client/src/hooks/useAnalysis.ts`

The hook is now replaced by the context. Delete this file.

## Constraints

- No `any` types
- The context must be stable — do NOT recreate functions on every render (use `useCallback`, `useRef`)
- Cancel button must be disabled/hidden if no active run
- The progress bar must not go backwards or jump

## Results

All changes implemented:

1. **`client/src/contexts/AnalysisContext.tsx`** — Created. Moved SSE stream logic from `useAnalysis.ts` into React context. Exports `AnalysisProvider` and `useAnalysisContext()` with `startAnalysis`, `cancelAnalysis`, `reset`, and state (status, progress, analysisId, error). Uses `useCallback`/`useRef` for stability.

2. **`client/src/App.tsx`** — Wrapped entire app with `<AnalysisProvider>`.

3. **`client/src/pages/UploadPage.tsx`** — Replaced `useAnalysis()` with `useAnalysisContext()`. On submit calls `startAnalysis()` then immediately `navigate('/runs')`. Removed progress display; shows simple "Analysis in progress..." message when status is processing.

4. **`client/src/pages/RunsPage.tsx`** — Replaced polling-only implementation with:
   - Active run card (processing status): shows current ticket name, progress bar, `X of Y` counter, animated spinner, and red Cancel button
   - Complete banner: green "Analysis complete!" with "View Report" link
   - Error banner: red with error message and dismiss
   - All runs table below: polls `GET /api/analyses` every 5s, shows Client/Status/Tickets/Started/Action columns with colored status badges (processing=amber+spinner, complete=green, error=red, cancelled=slate)

5. **`server/src/routes/analyze.ts`** — Added `cancelledAnalyses` Set at module scope. Added `DELETE /api/analyses/:id` route that adds to set and updates DB. Added cancel check after each `analyzeTicket` call in the processing loop (sends error event, marks cancelled in DB, returns early).

6. **`client/src/types/ticket.ts`** — Added `'cancelled'` to both `AnalysisStatus` and `AnalysisSummary.status`.

7. **`client/src/hooks/useAnalysis.ts`** — Deleted (replaced by context).

Type-check passes (client + server). Lint failure is pre-existing (no ESLint config file).
