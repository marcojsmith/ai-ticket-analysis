# Task: Multi-page UI — Nav, Runs Page, Reports Page

## Context

Read these files first:
- `client/src/App.tsx` — current routing (only `/` and `/report/:id`)
- `client/src/pages/UploadPage.tsx` — existing upload page
- `client/src/pages/ReportPage.tsx` — existing report page
- `client/src/types/ticket.ts` — types including AnalysisStatus
- `client/src/lib/utils.ts` — cn() helper
- `server/src/routes/analyze.ts` — existing API routes
- `server/src/db/database.ts` — SQLite db instance

The app currently has two pages. We need to add:
1. A persistent top navigation bar
2. A **Runs** page (`/runs`) — shows in-progress and queued analyses, auto-refreshes
3. A **Reports** page (`/reports`) — shows completed analyses as a list to open

We also need a new server endpoint: `GET /api/analyses` that returns all analyses.

## Instructions

### 1. Add `GET /api/analyses` to `server/src/routes/analyze.ts`

Add a new route at the bottom of `analyzeRoutes`:

```
GET /api/analyses
```

Query all rows from the `analyses` table, order by `created_at DESC`. Return array of:
```typescript
{
  id: string
  clientName: string
  createdAt: number
  ticketCount: number
  status: 'processing' | 'complete' | 'error'
}
```

### 2. Create `client/src/components/NavBar.tsx`

A top navigation bar rendered on all pages. Contains:
- App name/logo on the left: "SAP Ticket Analyser" (bold, links to `/`)
- Three nav links: "Upload" (`/`), "Runs" (`/runs`), "Reports" (`/reports`)
- Active link is visually highlighted (use `useLocation` + compare pathname)
- Clean, professional, dark background (slate-900 or similar)
- Fixed at top, full width
- Height ~56px

### 3. Update `client/src/App.tsx`

- Import and render `<NavBar />` above the `<Routes>` block (always visible)
- Add two new routes: `/runs` → `RunsPage`, `/reports` → `ReportsPage`
- Add a `<div className="pt-14">` wrapper around `<Routes>` to offset the fixed nav

### 4. Create `client/src/pages/RunsPage.tsx`

Shows active/queued analyses. Layout:
- Page heading: "Active Runs"
- Polls `GET /api/analyses` every 3 seconds (use `setInterval` in `useEffect`, clear on unmount)
- Filters to analyses where `status === 'processing'`
- If none: show empty state "No active runs" with a link to Upload
- For each active analysis, show a card:
  - Client name (bold)
  - Status badge: "Processing" (amber)
  - Ticket count
  - Started time (format as relative, e.g. "2 minutes ago" — implement a simple `timeAgo(ms: number): string` helper)
  - Animated spinner icon (use `lucide-react` `Loader2` with `animate-spin`)
- Below active runs, show a section "Recent Errors" for `status === 'error'` analyses (last 5), with a red badge

### 5. Create `client/src/pages/ReportsPage.tsx`

Shows completed analyses. Layout:
- Page heading: "Reports"
- Fetches `GET /api/analyses` once on mount (no polling needed — add a manual "Refresh" button)
- Filters to `status === 'complete'`
- If none: show empty state "No completed reports yet" with a link to Upload
- Renders a table or card list with columns/fields:
  - Client name
  - Ticket count
  - Date completed (formatted as `DD MMM YYYY HH:mm` — implement `formatDate(ms: number): string` helper)
  - "View Report" button → navigates to `/report/:id`
- Sort by `createdAt` descending (most recent first)

### 6. Update `client/src/pages/UploadPage.tsx`

- After successful upload (status === 'complete'), instead of navigating directly to `/report/:id`, navigate to `/reports` with a success message (use `useNavigate` with state: `{ justCompleted: analysisId }`)
- On ReportsPage, if `location.state?.justCompleted` exists, highlight that row with a green ring or banner: "Analysis complete — your report is ready"

## Constraints

- No `any` types
- All API responses typed — create a local type `AnalysisSummary` in a shared location (add to `client/src/types/ticket.ts`)
- Use `lucide-react` for icons throughout
- Keep consistent visual style with existing pages (Tailwind, neutral palette)
- `timeAgo` and `formatDate` helpers go in `client/src/lib/utils.ts`
- The NavBar must use `NavLink` or equivalent active-state detection

## Results

All tasks completed and type-check verified. See summary above for the 8 files changed/created.
