import { SAP_MODULES } from '../constants/sapModules.js'
import type { RawTicket, TicketAnalysis } from '../types/ticket.js'
import { ollamaChat } from './ollamaClient.js'

const MODULES_LIST = SAP_MODULES.map((m) => `"${m}"`).join(', ')

/**
 * Build a concise prompt for the LLM to analyse a single ticket.
 */
function buildPrompt(ticket: RawTicket): string {
  const desc = ticket.description.slice(0, 500)
  const comments = ticket.comments.join(' | ').slice(0, 800)
  const slaBreachedHint = ticket.sla.includes('Exceeded SLA') ? 'yes' : 'no'

  return `You are an SAP support analyst. Classify the following ticket.

Available SAP modules: [${MODULES_LIST}]

Ticket:
- Subject: ${ticket.subject}
- Type: ${ticket.type}
- Reported Module: ${ticket.reportedModule}
- Priority: ${ticket.priority}
- SLA string: "${ticket.sla}" (does it contain "Exceeded SLA"? ${slaBreachedHint})
- Description: ${desc}
- Comments: ${comments}

Return JSON:
{
  "detectedModule": "<one of the SAP modules above>",
  "moduleConfidence": "high|medium|low",
  "moduleMatchesReported": true|false,
  "issueCategory": "permissions|configuration|integration|bug|training|process|data|performance|other",
  "rootCause": "<one sentence>",
  "slaBreached": true|false,
  "complexity": "low|medium|high",
  "consultingSignals": ["<signal1>", "<signal2>"],
  "oneLiner": "<short summary>"
}`
}

/**
 * Analyse a single ticket using the local Ollama model.
 * On parse failure returns a safe fallback.
 */
export async function analyzeTicket(ticket: RawTicket): Promise<TicketAnalysis> {
  const prompt = buildPrompt(ticket)
  const raw = await ollamaChat(prompt)

  try {
    const parsed = JSON.parse(raw) as Record<string, unknown>

    const slaBreached =
      typeof parsed.slaBreached === 'boolean'
        ? parsed.slaBreached
        : ticket.sla.includes('Exceeded SLA')

    return {
      detectedModule: ensureModule(String(parsed.detectedModule ?? '')),
      moduleConfidence: matchUnion(parsed.moduleConfidence, ['high', 'medium', 'low'], 'low'),
      moduleMatchesReported: parsed.moduleMatchesReported === true,
      issueCategory: matchUnion(
        parsed.issueCategory,
        ['permissions', 'configuration', 'integration', 'bug', 'training', 'process', 'data', 'performance', 'other'],
        'other',
      ),
      rootCause: String(parsed.rootCause ?? 'Could not determine root cause'),
      slaBreached,
      complexity: matchUnion(parsed.complexity, ['low', 'medium', 'high'], 'medium'),
      consultingSignals: Array.isArray(parsed.consultingSignals)
        ? (parsed.consultingSignals as string[]).map(String)
        : [],
      oneLiner: String(parsed.oneLiner ?? ''),
    }
  } catch {
    return fallbackAnalysis(ticket)
  }
}

function ensureModule(module: string): string {
  if (SAP_MODULES.includes(module)) return module
  if (SAP_MODULES.some((m) => m.toLowerCase() === module.toLowerCase())) {
    return SAP_MODULES.find((m) => m.toLowerCase() === module.toLowerCase())!
  }
  return 'General / Unclassified'
}

function matchUnion<T extends string>(value: unknown, allowed: readonly T[], fallback: T): T {
  if (typeof value === 'string' && allowed.includes(value as T)) {
    return value as T
  }
  return fallback
}

function fallbackAnalysis(ticket: RawTicket): TicketAnalysis {
  return {
    detectedModule: 'General / Unclassified',
    moduleConfidence: 'low',
    moduleMatchesReported: false,
    issueCategory: 'other',
    rootCause: 'Could not be analysed',
    slaBreached: ticket.sla.includes('Exceeded SLA'),
    complexity: 'medium',
    consultingSignals: [],
    oneLiner: ticket.subject,
  }
}
