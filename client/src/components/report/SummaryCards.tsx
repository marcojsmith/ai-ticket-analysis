import { TicketCheck, AlertTriangle, Clock, Layers } from 'lucide-react'
import type { ReportData } from '../../types/ticket'

interface SummaryCardsProps {
  report: ReportData
}

export default function SummaryCards({ report }: SummaryCardsProps) {
  const criticalCount = report.tickets.filter((t) => t.priority === 'P1: Critical').length
  const slaBreachedCount = report.tickets.filter((t) => t.analysis.slaBreached).length
  const modulesAffected = new Set(report.tickets.map((t) => t.analysis.detectedModule)).size

  const cards = [
    { label: 'Total Tickets', value: report.ticketCount, icon: TicketCheck },
    { label: 'Critical Tickets', value: criticalCount, icon: AlertTriangle },
    { label: 'SLA Breached', value: slaBreachedCount, icon: Clock },
    { label: 'Modules Affected', value: modulesAffected, icon: Layers },
  ]

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
      {cards.map((card) => {
        const Icon = card.icon
        return (
          <div key={card.label} className="border border-border rounded-lg p-4 flex items-center gap-3">
            <div className="p-2 rounded-md bg-primary/5">
              <Icon className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold">{card.value}</p>
              <p className="text-xs text-muted-foreground">{card.label}</p>
            </div>
          </div>
        )
      })}
    </div>
  )
}
