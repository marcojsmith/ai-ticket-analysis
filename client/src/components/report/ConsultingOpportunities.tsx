import type { ConsultingOpportunity } from '../../types/ticket'
import { cn } from '../../lib/utils'

interface ConsultingOpportunitiesProps {
  opportunities: ConsultingOpportunity[]
}

const priorityStyles: Record<string, string> = {
  critical: 'bg-red-100 text-red-800 border-red-200',
  high: 'bg-orange-100 text-orange-800 border-orange-200',
  medium: 'bg-blue-100 text-blue-800 border-blue-200',
}

export default function ConsultingOpportunities({ opportunities }: ConsultingOpportunitiesProps) {
  const sorted = [...opportunities].sort((a, b) => {
    const order = { critical: 0, high: 1, medium: 2 }
    return (order[a.priority] ?? 3) - (order[b.priority] ?? 3)
  })

  return (
    <div className="space-y-4">
      <h3 className="text-lg font-semibold">Consulting Opportunities</h3>

      {sorted.length === 0 && (
        <p className="text-sm text-muted-foreground">No consulting opportunities identified.</p>
      )}

      <div className="space-y-3">
        {sorted.map((opp, idx) => (
          <div key={idx} className="border border-border rounded-lg p-4 space-y-2">
            <div className="flex items-center gap-2">
              <span
                className={cn(
                  'text-xs font-medium px-2 py-0.5 rounded-full border',
                  priorityStyles[opp.priority] ?? 'bg-gray-100 text-gray-800 border-gray-200',
                )}
              >
                {opp.priority}
              </span>
              <span className="font-semibold text-sm">{opp.area}</span>
            </div>
            <p className="text-sm text-muted-foreground">{opp.evidence}</p>
            <p className="text-xs text-muted-foreground">
              <span className="font-medium">Estimated impact:</span> {opp.estimatedImpact}
            </p>
          </div>
        ))}
      </div>
    </div>
  )
}
