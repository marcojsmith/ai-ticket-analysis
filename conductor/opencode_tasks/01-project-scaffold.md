# Task: Project Scaffold

## Context

Building a local-only ticket analysis tool. Stack: Vite + React + TypeScript (frontend), Fastify + TypeScript (server), Bun runtime, shadcn/ui, Recharts.

Project root: `C:\Users\marco\Projects\ai-ticket-analysis`

No files exist yet except `AGENTS.md`, `csv-import/`, and `conductor/`.

## Instructions

1. Create `package.json` at root with bun workspaces:
   ```json
   {
     "name": "ai-ticket-analysis",
     "version": "0.1.0",
     "private": true,
     "workspaces": ["client", "server"],
     "scripts": {
       "dev": "concurrently \"bun run dev:server\" \"bun run dev:client\"",
       "dev:client": "cd client && bun run dev",
       "dev:server": "cd server && bun run dev",
       "build": "cd client && bun run build",
       "type-check": "cd client && bun run type-check && cd ../server && bun run type-check",
       "lint": "eslint client/src server/src --ext .ts,.tsx"
     },
     "devDependencies": {
       "concurrently": "^9.0.0",
       "eslint": "^9.0.0",
       "typescript": "^5.7.0"
     }
   }
   ```

2. Create `client/` directory with a full Vite + React + TypeScript setup:
   - `client/package.json`:
     ```json
     {
       "name": "ai-ticket-analysis-client",
       "version": "0.1.0",
       "scripts": {
         "dev": "vite",
         "build": "tsc && vite build",
         "type-check": "tsc --noEmit",
         "preview": "vite preview"
       },
       "dependencies": {
         "react": "^18.3.0",
         "react-dom": "^18.3.0",
         "react-router-dom": "^6.26.0",
         "recharts": "^2.12.0",
         "papaparse": "^5.4.0",
         "clsx": "^2.1.0",
         "tailwind-merge": "^2.4.0",
         "lucide-react": "^0.400.0",
         "@radix-ui/react-progress": "^1.1.0",
         "@radix-ui/react-tabs": "^1.1.0",
         "@radix-ui/react-badge": "^1.0.0",
         "class-variance-authority": "^0.7.0"
       },
       "devDependencies": {
         "@types/react": "^18.3.0",
         "@types/react-dom": "^18.3.0",
         "@types/papaparse": "^5.3.0",
         "@vitejs/plugin-react": "^4.3.0",
         "autoprefixer": "^10.4.0",
         "postcss": "^8.4.0",
         "tailwindcss": "^3.4.0",
         "typescript": "^5.7.0",
         "vite": "^5.4.0"
       }
     }
     ```
   - `client/tsconfig.json`:
     ```json
     {
       "compilerOptions": {
         "target": "ES2020",
         "lib": ["ES2020", "DOM", "DOM.Iterable"],
         "module": "ESNext",
         "moduleResolution": "bundler",
         "allowImportingTsExtensions": true,
         "resolveJsonModule": true,
         "isolatedModules": true,
         "noEmit": true,
         "jsx": "react-jsx",
         "strict": true,
         "noUnusedLocals": true,
         "noUnusedParameters": true,
         "noFallthroughCasesInSwitch": true,
         "skipLibCheck": true,
         "baseUrl": ".",
         "paths": { "@/*": ["./src/*"] }
       },
       "include": ["src"]
     }
     ```
   - `client/vite.config.ts`:
     ```typescript
     import { defineConfig } from 'vite'
     import react from '@vitejs/plugin-react'
     import path from 'path'

     export default defineConfig({
       plugins: [react()],
       resolve: {
         alias: { '@': path.resolve(__dirname, './src') },
       },
       server: {
         proxy: {
           '/api': 'http://localhost:3001',
         },
       },
     })
     ```
   - `client/tailwind.config.ts` — full shadcn-compatible config with CSS variables
   - `client/postcss.config.js`
   - `client/index.html` — standard Vite HTML shell
   - `client/src/index.css` — Tailwind directives + shadcn CSS variables (neutral theme)
   - `client/src/main.tsx` — React root with BrowserRouter
   - `client/src/App.tsx` — Router with two routes: `/` → UploadPage, `/report/:id` → ReportPage

3. Create placeholder page files (just return a `<div>` with the page name for now):
   - `client/src/pages/UploadPage.tsx`
   - `client/src/pages/ReportPage.tsx`

4. Create `client/src/lib/utils.ts`:
   ```typescript
   import { type ClassValue, clsx } from 'clsx'
   import { twMerge } from 'tailwind-merge'

   export function cn(...inputs: ClassValue[]) {
     return twMerge(clsx(inputs))
   }
   ```

5. Create `server/` directory:
   - `server/package.json`:
     ```json
     {
       "name": "ai-ticket-analysis-server",
       "version": "0.1.0",
       "scripts": {
         "dev": "bun --watch src/index.ts",
         "build": "bun build src/index.ts --outdir dist --target bun",
         "type-check": "tsc --noEmit"
       },
       "dependencies": {
         "fastify": "^4.28.0",
         "@fastify/cors": "^9.0.0",
         "@fastify/multipart": "^8.3.0",
         "better-sqlite3": "^11.3.0",
         "papaparse": "^5.4.0",
         "zod": "^3.23.0"
       },
       "devDependencies": {
         "@types/better-sqlite3": "^7.6.0",
         "@types/papaparse": "^5.3.0",
         "@types/node": "^22.0.0",
         "typescript": "^5.7.0"
       }
     }
     ```
   - `server/tsconfig.json`:
     ```json
     {
       "compilerOptions": {
         "target": "ES2022",
         "module": "ESNext",
         "moduleResolution": "bundler",
         "strict": true,
         "noUnusedLocals": true,
         "noUnusedParameters": true,
         "skipLibCheck": true,
         "outDir": "dist",
         "rootDir": "src"
       },
       "include": ["src"]
     }
     ```
   - `server/src/index.ts` — Fastify server stub that starts on port 3001, registers CORS (origin: `http://localhost:5173`), multipart plugin, and has a GET `/api/health` route returning `{ ok: true }`. Just a placeholder — no analyze route yet.

6. Create root `.gitignore`:
   ```
   node_modules/
   dist/
   data/
   *.db
   csv-import/*.csv
   .env
   ```

7. Create `data/.gitkeep` so the directory is tracked.

8. Create `client/src/types/ticket.ts` with these TypeScript types:
   ```typescript
   export type TicketPriority = 'P1: Critical' | 'P2 High' | 'P3 Medium' | 'P4 Low'
   export type TicketStatus = 'Completed' | 'In Progress' | 'Waiting on Client' | 'Solution suggested' | string
   export type TicketType = 'Incident' | 'Service request' | 'Defect' | 'Change' | string
   export type IssueCategory =
     | 'permissions'
     | 'configuration'
     | 'integration'
     | 'bug'
     | 'training'
     | 'process'
     | 'data'
     | 'performance'
     | 'other'
   export type ModuleConfidence = 'high' | 'medium' | 'low'
   export type Complexity = 'low' | 'medium' | 'high'

   export interface RawTicket {
     id: string
     subject: string
     description: string
     timeLogDuration: number
     type: TicketType
     reportedModule: string
     priority: TicketPriority
     status: TicketStatus
     sla: string
     createdAt: string
     comments: string[]
   }

   export interface TicketAnalysis {
     detectedModule: string
     moduleConfidence: ModuleConfidence
     moduleMatchesReported: boolean
     issueCategory: IssueCategory
     rootCause: string
     slaBreached: boolean
     complexity: Complexity
     consultingSignals: string[]
     oneLiner: string
   }

   export interface AnalysedTicket extends RawTicket {
     analysis: TicketAnalysis
   }

   export interface ConsultingOpportunity {
     area: string
     priority: 'critical' | 'high' | 'medium'
     evidence: string
     estimatedImpact: string
   }

   export interface ReportData {
     analysisId: string
     clientName: string
     ticketCount: number
     createdAt: string
     tickets: AnalysedTicket[]
     topPainPoints: string[]
     moduleRiskRanking: Array<{ module: string; ticketCount: number; criticalCount: number; slaBreachCount: number }>
     recurringPatterns: string[]
     consultingOpportunities: ConsultingOpportunity[]
     executiveSummary: string
   }

   export type AnalysisStatus = 'idle' | 'uploading' | 'processing' | 'complete' | 'error'

   export interface ProgressEvent {
     type: 'progress' | 'complete' | 'error'
     processed?: number
     total?: number
     currentTicket?: string
     analysisId?: string
     error?: string
   }
   ```

## Constraints

- No `any` types
- All TypeScript must be strict-mode valid
- Do not install or configure shadcn CLI — just set up the config files manually
- Do not run `bun install` — just create the files

## Results

- [x] Root `package.json` with bun workspaces
- [x] Root `.gitignore`
- [x] `client/package.json` with React + Vite + shadcn dependencies
- [x] `client/tsconfig.json` with strict mode and `@/` path alias
- [x] `client/vite.config.ts` with React plugin and API proxy
- [x] `client/tailwind.config.ts` with shadcn CSS variable theme
- [x] `client/postcss.config.js`
- [x] `client/index.html`
- [x] `client/src/index.css` with Tailwind directives + neutral shadcn CSS vars
- [x] `client/src/main.tsx` with BrowserRouter
- [x] `client/src/App.tsx` with `/` and `/report/:id` routes
- [x] `client/src/pages/UploadPage.tsx` (placeholder)
- [x] `client/src/pages/ReportPage.tsx` (placeholder)
- [x] `client/src/lib/utils.ts` with `cn()` helper
- [x] `client/src/types/ticket.ts` — all types: RawTicket, TicketAnalysis, AnalysedTicket, ReportData, ProgressEvent, etc.
- [x] `server/package.json` with Fastify + SQLite + Zod
- [x] `server/tsconfig.json`
- [x] `server/src/index.ts` — Fastify server on port 3001 with CORS, multipart, and GET `/api/health`
- [x] `data/.gitkeep`
