export type TicketPriority = 'P1: Critical' | 'P2 High' | 'P3 Medium' | 'P4 Low' | string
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

export type AnalysisStatus = 'idle' | 'uploading' | 'processing' | 'complete' | 'error' | 'cancelled' | 'queued'

export interface AnalysisSummary {
  id: string
  clientName: string
  createdAt: number
  ticketCount: number
  status: 'queued' | 'processing' | 'complete' | 'error' | 'cancelled'
}

export interface ProgressEvent {
  type: 'queued' | 'started' | 'progress' | 'complete' | 'error'
  processed?: number
  total?: number
  currentTicket?: string
  analysisId?: string
  error?: string
}
