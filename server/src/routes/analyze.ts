import type { FastifyInstance } from 'fastify'
import { randomUUID } from 'node:crypto'
import db from '../db/database.js'
import { parseTicketCsv } from '../services/csvParser.js'
import { analyzeTicket } from '../services/ticketAnalyzer.js'
import { synthesizeReport } from '../services/synthesizer.js'
import type { AnalysedTicket, RawTicket, ReportData } from '../types/ticket.js'

const cancelledAnalyses = new Set<string>()

type QueuedJob = {
  analysisId: string
  clientName: string
  rawTickets: RawTicket[]
  sendEvent: (type: string, payload: Record<string, unknown>) => void
  endReply: () => void
}

let isProcessing = false
const jobQueue: QueuedJob[] = []

/**
 * Register analysis-related routes on the Fastify instance.
 * - POST /api/analyze  — upload CSV, queue for processing, stream progress via SSE
 * - GET  /api/report/:analysisId — fetch completed report data
 * - GET  /api/analyses — list all analyses
 * - DELETE /api/analyses/:id — cancel a running or queued analysis
 * - DELETE /api/analyses/:id/delete — permanently delete an analysis, its tickets, and report
 */
export async function analyzeRoutes(fastify: FastifyInstance): Promise<void> {
  fastify.post('/api/analyze', async (request, reply) => {
    const data = await request.file()
    if (!data) {
      return reply.status(400).send({ error: 'No file uploaded' })
    }

    const fields = data.fields
    const clientName =
      typeof fields?.clientName === 'object' && 'value' in fields.clientName
        ? (fields.clientName as unknown as { value: string }).value
        : 'Unknown'

    const buffer = await data.toBuffer()
    const csvText = buffer.toString('utf-8')

    let rawTickets: RawTicket[]
    try {
      rawTickets = parseTicketCsv(csvText)
    } catch (err) {
      return reply.status(400).send({ error: String(err) })
    }

    const analysisId = randomUUID()
    const now = Date.now()

    db.prepare(
      `INSERT INTO analyses (id, client_name, created_at, ticket_count, status) VALUES (?, ?, ?, ?, ?)`,
    ).run(analysisId, clientName, now, rawTickets.length, 'queued')

    reply.raw.writeHead(200, {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      Connection: 'keep-alive',
    })

    const sendEvent = (type: string, payload: Record<string, unknown>) => {
      reply.raw.write(`data: ${JSON.stringify({ type, ...payload })}\n\n`)
    }

    const position = jobQueue.length + (isProcessing ? 1 : 0)
    sendEvent('queued', { position })

    const endReply = () => {
      reply.raw.end()
    }

    const job: QueuedJob = { analysisId, clientName, rawTickets, sendEvent, endReply }
    jobQueue.push(job)
    drainQueue()
  })

  fastify.get('/api/report/:analysisId', async (request, reply) => {
    const { analysisId } = request.params as { analysisId: string }

    const analysis = db
      .prepare(`SELECT * FROM analyses WHERE id = ?`)
      .get(analysisId) as Record<string, unknown> | undefined

    if (!analysis) {
      return reply.status(404).send({ error: 'Analysis not found' })
    }

    const ticketRows = db
      .prepare(`SELECT * FROM tickets WHERE analysis_id = ?`)
      .all(analysisId) as Array<Record<string, unknown>>

    const reportRow = db
      .prepare(`SELECT * FROM reports WHERE analysis_id = ?`)
      .get(analysisId) as Record<string, unknown> | undefined

    const tickets: ReportData['tickets'] = ticketRows.map((row) => ({
      id: String(row.raw_id ?? ''),
      subject: String(row.subject ?? ''),
      description: '',
      timeLogDuration: 0,
      type: String(row.type ?? ''),
      reportedModule: String(row.reported_module ?? ''),
      priority: String(row.priority ?? ''),
      status: String(row.status ?? ''),
      sla: String(row.sla_value ?? ''),
      createdAt: String(row.created_at ?? ''),
      comments: [],
      analysis: {
        detectedModule: String(row.detected_module ?? ''),
        moduleConfidence: (row.module_confidence as 'high' | 'medium' | 'low') ?? 'low',
        moduleMatchesReported: row.module_matches_reported === 1,
        issueCategory: String(row.issue_category ?? 'other') as ReportData['tickets'][number]['analysis']['issueCategory'],
        rootCause: String(row.root_cause ?? ''),
        slaBreached: row.sla_breached === 1,
        complexity: (row.complexity as 'low' | 'medium' | 'high') ?? 'medium',
        consultingSignals: parseJsonArray(String(row.consulting_signals ?? '[]')),
        oneLiner: String(row.one_liner ?? ''),
      },
    }))

    const report: Omit<ReportData, 'analysisId' | 'clientName' | 'ticketCount' | 'createdAt' | 'tickets'> = {
      topPainPoints: reportRow ? parseJsonArray(String(reportRow.top_pain_points ?? '[]')) : [],
      moduleRiskRanking: reportRow
        ? (JSON.parse(String(reportRow.module_risk_ranking ?? '[]')) as ReportData['moduleRiskRanking'])
        : [],
      recurringPatterns: reportRow ? parseJsonArray(String(reportRow.recurring_patterns ?? '[]')) : [],
      consultingOpportunities: reportRow
        ? (JSON.parse(String(reportRow.consulting_opportunities ?? '[]')) as ReportData['consultingOpportunities'])
        : [],
      executiveSummary: reportRow ? String(reportRow.executive_summary ?? '') : '',
    }

    return {
      analysisId,
      clientName: String(analysis.client_name ?? ''),
      ticketCount: Number(analysis.ticket_count) || 0,
      createdAt: String(analysis.created_at ?? ''),
      tickets,
      ...report,
    } satisfies ReportData
  })

  fastify.delete('/api/analyses/:id', async (request, reply) => {
    const { id } = request.params as { id: string }

    const queueIndex = jobQueue.findIndex((j) => j.analysisId === id)
    if (queueIndex !== -1) {
      const [job] = jobQueue.splice(queueIndex, 1)
      db.prepare(`UPDATE analyses SET status = ? WHERE id = ?`).run('cancelled', id)
      job.sendEvent('error', { error: 'Analysis cancelled' })
      job.endReply()
      return reply.send({ ok: true })
    }

    cancelledAnalyses.add(id)
    db.prepare(`UPDATE analyses SET status = ? WHERE id = ?`).run('cancelled', id)
    return reply.send({ ok: true })
  })

  fastify.delete('/api/analyses/:id/delete', async (request, reply) => {
    const { id } = request.params as { id: string }

    const queueIndex = jobQueue.findIndex((j) => j.analysisId === id)
    if (queueIndex !== -1) {
      const [job] = jobQueue.splice(queueIndex, 1)
      job.sendEvent('error', { error: 'Analysis cancelled' })
      job.endReply()
    }

    cancelledAnalyses.add(id)
    cancelledAnalyses.delete(id)

    db.prepare(`DELETE FROM tickets WHERE analysis_id = ?`).run(id)
    db.prepare(`DELETE FROM reports WHERE analysis_id = ?`).run(id)
    db.prepare(`DELETE FROM analyses WHERE id = ?`).run(id)

    return reply.send({ ok: true })
  })

  fastify.get('/api/analyses', async (_request, _reply) => {
    const rows = db
      .prepare(`SELECT id, client_name, created_at, ticket_count, status FROM analyses ORDER BY created_at DESC`)
      .all() as Array<Record<string, unknown>>

    return rows.map((row) => ({
      id: String(row.id ?? ''),
      clientName: String(row.client_name ?? ''),
      createdAt: Number(row.created_at) || 0,
      ticketCount: Number(row.ticket_count) || 0,
      status: String(row.status ?? ''),
    }))
  })
}

async function drainQueue() {
  if (isProcessing || jobQueue.length === 0) return
  isProcessing = true
  const job = jobQueue.shift()!
  await runJob(job)
  isProcessing = false
  drainQueue()
}

async function runJob(job: QueuedJob) {
  const { analysisId, rawTickets, sendEvent, endReply } = job

  try {
    db.prepare(`UPDATE analyses SET status = ? WHERE id = ?`).run('processing', analysisId)
    sendEvent('started', { total: rawTickets.length })

    const insertTicket = db.prepare(
      `INSERT INTO tickets (id, analysis_id, raw_id, subject, type, reported_module, detected_module, module_confidence, module_matches_reported, issue_category, root_cause, sla_breached, sla_value, priority, status, complexity, consulting_signals, one_liner, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )

    for (let i = 0; i < rawTickets.length; i++) {
      const rawTicket = rawTickets[i]
      const analysis = await analyzeTicket(rawTicket)

      if (cancelledAnalyses.has(analysisId)) {
        cancelledAnalyses.delete(analysisId)
        sendEvent('error', { error: 'Analysis cancelled' })
        db.prepare(`UPDATE analyses SET status = ? WHERE id = ?`).run('cancelled', analysisId)
        endReply()
        return
      }

      insertTicket.run(
        randomUUID(),
        analysisId,
        rawTicket.id,
        rawTicket.subject,
        rawTicket.type,
        rawTicket.reportedModule,
        analysis.detectedModule,
        analysis.moduleConfidence,
        analysis.moduleMatchesReported ? 1 : 0,
        analysis.issueCategory,
        analysis.rootCause,
        analysis.slaBreached ? 1 : 0,
        rawTicket.sla,
        rawTicket.priority,
        rawTicket.status,
        analysis.complexity,
        JSON.stringify(analysis.consultingSignals),
        analysis.oneLiner,
        rawTicket.createdAt,
      )

      sendEvent('progress', {
        processed: i + 1,
        total: rawTickets.length,
        currentTicket: rawTicket.subject,
      })
    }

    const ticketsWithAnalysis: AnalysedTicket[] = []
    for (let i = 0; i < rawTickets.length; i++) {
      const row = db
        .prepare(`SELECT * FROM tickets WHERE analysis_id = ? AND raw_id = ?`)
        .get(analysisId, rawTickets[i].id) as Record<string, unknown> | undefined
      if (row) {
        ticketsWithAnalysis.push({
          ...rawTickets[i],
          analysis: {
            detectedModule: String(row.detected_module ?? ''),
            moduleConfidence: (row.module_confidence as 'high' | 'medium' | 'low') ?? 'low',
            moduleMatchesReported: row.module_matches_reported === 1,
            issueCategory: String(row.issue_category ?? 'other') as AnalysedTicket['analysis']['issueCategory'],
            rootCause: String(row.root_cause ?? ''),
            slaBreached: row.sla_breached === 1,
            complexity: (row.complexity as 'low' | 'medium' | 'high') ?? 'medium',
            consultingSignals: JSON.parse(String(row.consulting_signals ?? '[]')) as string[],
            oneLiner: String(row.one_liner ?? ''),
          },
        })
      }
    }

    if (ticketsWithAnalysis.length > 0) {
      const synthesized = await synthesizeReport(ticketsWithAnalysis)

      db.prepare(
        `INSERT INTO reports (analysis_id, top_pain_points, module_risk_ranking, recurring_patterns, consulting_opportunities, executive_summary)
         VALUES (?, ?, ?, ?, ?, ?)`,
      ).run(
        analysisId,
        JSON.stringify(synthesized.topPainPoints),
        JSON.stringify(synthesized.moduleRiskRanking),
        JSON.stringify(synthesized.recurringPatterns),
        JSON.stringify(synthesized.consultingOpportunities),
        synthesized.executiveSummary,
      )
    }

    db.prepare(`UPDATE analyses SET status = ? WHERE id = ?`).run('complete', analysisId)
    sendEvent('complete', { analysisId })
  } catch (err) {
    db.prepare(`UPDATE analyses SET status = ? WHERE id = ?`).run('error', analysisId)
    sendEvent('error', { error: String(err) })
  } finally {
    endReply()
  }
}

function parseJsonArray(str: string): string[] {
  try {
    const parsed = JSON.parse(str)
    if (Array.isArray(parsed)) return parsed.map(String)
  } catch {
    // fall through
  }
  return []
}
