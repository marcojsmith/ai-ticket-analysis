import type { AnalysedTicket, ConsultingOpportunity } from '../types/ticket.js'
import { ollamaChat } from './ollamaClient.js'

interface SynthesizedReport {
  topPainPoints: string[]
  moduleRiskRanking: Array<{ module: string; ticketCount: number; criticalCount: number; slaBreachCount: number }>
  recurringPatterns: string[]
  consultingOpportunities: ConsultingOpportunity[]
  executiveSummary: string
}

function countBy<K extends string>(items: K[]): Record<K, number> {
  const map = {} as Record<K, number>
  for (const item of items) {
    map[item] = (map[item] ?? 0) + 1
  }
  return map
}

/**
 * Build a summary prompt from all analysed tickets and ask Ollama to
 * synthesise a cross-ticket consulting report.
 */
export async function synthesizeReport(
  tickets: AnalysedTicket[],
): Promise<SynthesizedReport> {
  const moduleCounts = countBy(tickets.map((t) => t.analysis.detectedModule))
  const categoryCounts = countBy(tickets.map((t) => t.analysis.issueCategory))
  const breachCount = tickets.filter((t) => t.analysis.slaBreached).length
  const priorityBreakdown = countBy(tickets.map((t) => t.priority))

  const oneLiners = tickets
    .slice(0, 50)
    .map((t) => `- [${t.analysis.detectedModule}] ${t.analysis.oneLiner}`)
    .join('\n')

  const allSignals = tickets
    .flatMap((t) => t.analysis.consultingSignals)
    .slice(0, 200)
    .join(', ')

  const prompt = `You are a senior SAP consultant. Synthesise the following support ticket analysis into an executive report.

Total tickets: ${tickets.length}
SLA breaches: ${breachCount}

Module distribution:
${JSON.stringify(moduleCounts, null, 2)}

Issue category distribution:
${JSON.stringify(categoryCounts, null, 2)}

Priority breakdown:
${JSON.stringify(priorityBreakdown, null, 2)}

Ticket summaries:
${oneLiners}

Consulting signals detected:
${allSignals}

Return JSON:
{
  "topPainPoints": ["<top 3-5 pain points>"],
  "moduleRiskRanking": [
    { "module": "<module name>", "ticketCount": 0, "criticalCount": 0, "slaBreachCount": 0 }
  ],
  "recurringPatterns": ["<pattern 1>", "<pattern 2>"],
  "consultingOpportunities": [
    { "area": "<consulting area>", "priority": "critical|high|medium", "evidence": "<evidence from tickets>", "estimatedImpact": "<impact description>" }
  ],
  "executiveSummary": "<2-3 paragraph narrative for a consulting pitch>"
}`

  const raw = await ollamaChat(prompt)

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>
    return {
      topPainPoints: asStringArray(parsed.topPainPoints),
      moduleRiskRanking: asModuleRiskArray(parsed.moduleRiskRanking),
      recurringPatterns: asStringArray(parsed.recurringPatterns),
      consultingOpportunities: asConsultingOpportunities(parsed.consultingOpportunities),
      executiveSummary: String(parsed.executiveSummary ?? ''),
    }
  } catch {
    return fallbackReport(tickets)
  }
}

function asStringArray(val: unknown): string[] {
  if (Array.isArray(val)) return val.map(String)
  return []
}

function asModuleRiskArray(
  val: unknown,
): Array<{ module: string; ticketCount: number; criticalCount: number; slaBreachCount: number }> {
  if (Array.isArray(val)) {
    return val.map((item: unknown) => {
      const r = item as Record<string, unknown>
      return {
        module: String(r.module ?? ''),
        ticketCount: Number(r.ticketCount) || 0,
        criticalCount: Number(r.criticalCount) || 0,
        slaBreachCount: Number(r.slaBreachCount) || 0,
      }
    })
  }
  return []
}

function asConsultingOpportunities(val: unknown): ConsultingOpportunity[] {
  if (Array.isArray(val)) {
    return val.map((item: unknown) => {
      const r = item as Record<string, unknown>
      return {
        area: String(r.area ?? ''),
        priority: matchPriority(r.priority),
        evidence: String(r.evidence ?? ''),
        estimatedImpact: String(r.estimatedImpact ?? ''),
      }
    })
  }
  return []
}

function matchPriority(val: unknown): 'critical' | 'high' | 'medium' {
  if (val === 'critical' || val === 'high' || val === 'medium') return val
  return 'medium'
}

function fallbackReport(tickets: AnalysedTicket[]): SynthesizedReport {
  const breachCount = tickets.filter((t) => t.analysis.slaBreached).length
  const moduleMap = countBy(tickets.map((t) => t.analysis.detectedModule))
  const criticalCounts = countBy(
    tickets.filter((t) => t.priority === 'P1: Critical').map((t) => t.analysis.detectedModule),
  )

  const moduleRiskRanking = Object.entries(moduleMap).map(([module, ticketCount]) => ({
    module,
    ticketCount,
    criticalCount: criticalCounts[module] ?? 0,
    slaBreachCount: tickets.filter((t) => t.analysis.detectedModule === module && t.analysis.slaBreached).length,
  }))

  return {
    topPainPoints: ['Analysis could not be fully synthesised'],
    moduleRiskRanking,
    recurringPatterns: ['Could not identify patterns'],
    consultingOpportunities: [],
    executiveSummary: `Analysis of ${tickets.length} support tickets (${breachCount} SLA breaches). ${moduleRiskRanking.length} modules affected.`,
  }
}
