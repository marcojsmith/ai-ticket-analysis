import type { AnalysedTicket } from '../../types/ticket'

interface SlaAnalysisProps {
  tickets: AnalysedTicket[]
}

export default function SlaAnalysis({ tickets }: SlaAnalysisProps) {
  const breached = tickets.filter((t) => t.analysis.slaBreached)
  const compliant = tickets.filter((t) => !t.analysis.slaBreached)
  const total = tickets.length
  const breachedPct = total > 0 ? (breached.length / total) * 100 : 0
  const compliantPct = total > 0 ? (compliant.length / total) * 100 : 0

  const worst = [...tickets]
    .sort((a, b) => {
      const aVal = parseSlaPct(a.sla)
      const bVal = parseSlaPct(b.sla)
      return bVal - aVal
    })
    .slice(0, 10)

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold">SLA Analysis</h3>

      <div className="space-y-2">
        <div className="flex justify-between text-sm">
          <span className="text-red-600 font-medium">Breached: {breached.length} ({breachedPct.toFixed(1)}%)</span>
          <span className="text-green-600 font-medium">Compliant: {compliant.length} ({compliantPct.toFixed(1)}%)</span>
        </div>
        <div className="w-full bg-secondary rounded-full h-3 overflow-hidden flex">
          <div className="bg-red-500 h-full transition-all" style={{ width: `${breachedPct}%` }} />
          <div className="bg-green-500 h-full transition-all" style={{ width: `${compliantPct}%` }} />
        </div>
      </div>

      <div>
        <h4 className="text-sm font-medium mb-2">Worst SLA Tickets (Top 10)</h4>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border">
                <th className="text-left py-2 pr-4 font-medium text-muted-foreground">Subject</th>
                <th className="text-left py-2 pr-4 font-medium text-muted-foreground">Module</th>
                <th className="text-left py-2 pr-4 font-medium text-muted-foreground">Priority</th>
                <th className="text-left py-2 font-medium text-muted-foreground">SLA</th>
              </tr>
            </thead>
            <tbody>
              {worst.map((t, idx) => (
                <tr key={idx} className="border-b border-border/50">
                  <td className="py-2 pr-4 truncate max-w-[200px]">
                    {t.subject.length > 50 ? `${t.subject.slice(0, 50)}…` : t.subject}
                  </td>
                  <td className="py-2 pr-4">{t.analysis.detectedModule}</td>
                  <td className="py-2 pr-4">{t.priority}</td>
                  <td className="py-2">{t.sla}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  )
}

function parseSlaPct(sla: string): number {
  const m = sla.match(/(\d+)%/)
  return m ? parseInt(m[1], 10) : 0
}
