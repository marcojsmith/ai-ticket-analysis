# Task: Frontend — Upload Page, Progress, Report Dashboard

## Context

Read these files first:
- `client/src/types/ticket.ts` — all shared types
- `client/src/App.tsx` — existing routing
- `client/src/pages/UploadPage.tsx` — placeholder to replace
- `client/src/pages/ReportPage.tsx` — placeholder to replace
- `client/src/lib/utils.ts` — `cn()` helper

Key facts:
- Server runs on port 3001, Vite proxies `/api` → server
- POST `/api/analyze` → multipart (clientName + file), SSE stream response
- GET `/api/report/:analysisId` → ReportData JSON
- SSE events: `{ type: 'progress', processed, total, currentTicket }` | `{ type: 'complete', analysisId }` | `{ type: 'error', error }`
- UI library: shadcn/ui patterns (Tailwind + Radix primitives), Recharts for charts
- Print-friendly: report page must look good when `window.print()` is called
- No external fonts needed — use system font stack

## Instructions

### 1. Create `client/src/hooks/useAnalysis.ts`

Export hook `useAnalysis()` returning:
```typescript
{
  status: AnalysisStatus
  progress: { processed: number; total: number; currentTicket: string }
  analysisId: string | null
  error: string | null
  startAnalysis: (clientName: string, file: File) => void
  reset: () => void
}
```

Logic:
- `startAnalysis`: POST multipart form to `/api/analyze` using `fetch()` with `ReadableStream` — read SSE events line by line
- Parse each line: if starts with `data: `, JSON.parse the payload, update state
- On `complete` event: set `analysisId`, set status to `'complete'`
- On `error` event: set error, set status to `'error'`

### 2. Replace `client/src/pages/UploadPage.tsx`

Full upload page with:
- Clean centred layout, max-width 600px
- App title: "SAP Ticket Analyser" (header)
- Tagline: "Upload a support ticket CSV to generate a consulting insight report"
- Form with:
  - Text input: "Client Name" (required)
  - File drop zone: drag-and-drop or click to browse, accept `.csv` only, shows file name when selected
  - Submit button: "Analyse Tickets" — disabled while processing
- When `status === 'processing'`: show `AnalysisProgress` component instead of form
- When `status === 'complete'`: navigate to `/report/:analysisId`

### 3. Create `client/src/components/AnalysisProgress.tsx`

Props: `{ processed: number; total: number; currentTicket: string }`

Display:
- Progress bar (use a simple div with percentage width, styled with Tailwind)
- "Analysing ticket X of Y" label
- Current ticket subject (truncated to 60 chars)
- Animated pulse indicator

### 4. Replace `client/src/pages/ReportPage.tsx`

- Extract `analysisId` from `useParams()`
- Fetch `/api/report/:analysisId` on mount
- Loading state: spinner centred
- Error state: error message + back button
- Success: render full report dashboard

Report page layout:
- **Print button** (top right, hidden on print): `onClick={() => window.print()}`
- **Back button** (top left, hidden on print): navigate to `/`
- Report sections (described in steps below)

### 5. Create `client/src/components/report/SummaryCards.tsx`

Props: `{ report: ReportData }`

4 stat cards in a grid:
- Total Tickets (count)
- Critical Tickets (P1 count)
- SLA Breached (count from tickets where slaBreached)
- Modules Affected (unique detected modules count)

Each card: label + large number + subtle icon from lucide-react.

### 6. Create `client/src/components/report/ModuleBreakdown.tsx`

Props: `{ tickets: AnalysedTicket[] }`

Horizontal bar chart (Recharts `BarChart` with `layout="vertical"`):
- Y axis: module names
- X axis: ticket count
- Two bars: total tickets (blue) + SLA breached (red)
- Sorted descending by total count
- Show top 10 modules max

### 7. Create `client/src/components/report/IssueCategoryChart.tsx`

Props: `{ tickets: AnalysedTicket[] }`

Recharts `PieChart` with `Pie` + `Tooltip` + `Legend`:
- One slice per issue category
- Show count and percentage in tooltip
- Colour palette: 8 distinct colours

### 8. Create `client/src/components/report/SlaAnalysis.tsx`

Props: `{ tickets: AnalysedTicket[] }`

Two sections:
- SLA summary bar (% breached vs compliant) — simple horizontal stacked bar
- Table of top 10 worst SLA tickets: columns = Subject (truncated 50 chars), Module, Priority, SLA value string

### 9. Create `client/src/components/report/PriorityBreakdown.tsx`

Props: `{ tickets: AnalysedTicket[] }`

Recharts `BarChart`:
- X axis: Priority (P1, P2, P3, P4)
- Y axis: count
- Colour-coded bars (red=P1, orange=P2, yellow=P3, green=P4)

### 10. Create `client/src/components/report/ConsultingOpportunities.tsx`

Props: `{ opportunities: ConsultingOpportunity[] }`

Ranked list of consulting opportunities:
- Each item: priority badge (critical=red, high=orange, medium=blue) + area name (bold) + evidence text + estimated impact
- Sorted by priority (critical first)

### 11. Create `client/src/components/report/ExecutiveSummary.tsx`

Props: `{ summary: string; clientName: string; createdAt: string }`

- Client name as section heading
- Generated date
- Summary text rendered as paragraphs (split on `\n\n`)
- Styled like a professional document section (no card, just clean typography)

### 12. Wire up ReportPage

Import and render all report components in this order:
1. Report header: "Ticket Analysis Report — {clientName}" + date
2. `<SummaryCards />`
3. Two-column grid: `<ModuleBreakdown />` | `<IssueCategoryChart />`
4. `<PriorityBreakdown />`
5. `<SlaAnalysis />`
6. `<ConsultingOpportunities />`
7. `<ExecutiveSummary />`

### 13. Add print CSS to `client/src/index.css`

```css
@media print {
  .no-print { display: none !important; }
  body { background: white; }
  .page-break { page-break-before: always; }
}
```

## Constraints

- No `any` types
- No hardcoded colours — use Tailwind classes only
- All components must accept typed props (no implicit `any`)
- Use `lucide-react` icons where needed
- shadcn/ui patterns: prefer Tailwind utility classes + `cn()` helper
- Recharts components must have proper TypeScript types
- All chart containers need explicit height (e.g. `<div style={{ height: 300 }}>`)

## Results

All steps completed successfully.

**Files created:**
- `client/src/hooks/useAnalysis.ts` — SSE-based analysis hook with progress/complete/error/retry
- `client/src/components/AnalysisProgress.tsx` — animated progress bar + ticket label
- `client/src/components/report/SummaryCards.tsx` — 4 stat cards (total, critical, SLA, modules)
- `client/src/components/report/ModuleBreakdown.tsx` — horizontal bar chart (total vs SLA by module)
- `client/src/components/report/IssueCategoryChart.tsx` — pie chart with 8-colour palette
- `client/src/components/report/SlaAnalysis.tsx` — stacked bar + worst-SLA table
- `client/src/components/report/PriorityBreakdown.tsx` — colour-coded bar chart (P1–P4)
- `client/src/components/report/ConsultingOpportunities.tsx` — ranked priority cards
- `client/src/components/report/ExecutiveSummary.tsx` — clean text paragraphs + metadata

**Files replaced:**
- `client/src/pages/UploadPage.tsx` — full CS upload form with drag-drop, validation, error state
- `client/src/pages/ReportPage.tsx` — full dashboard with loading/error/success + print/back buttons

**Files modified:**
- `client/src/index.css` — added `@media print` rules (`.no-print`, `.page-break`, white background)

**Type-check:** both client and server pass `tsc --noEmit` with zero errors.
