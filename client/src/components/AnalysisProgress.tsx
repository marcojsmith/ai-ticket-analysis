interface AnalysisProgressProps {
  processed: number
  total: number
  currentTicket: string
}

export default function AnalysisProgress({ processed, total, currentTicket }: AnalysisProgressProps) {
  const pct = total > 0 ? Math.round((processed / total) * 100) : 0

  return (
    <div className="w-full max-w-md mx-auto space-y-4">
      <div className="flex items-center gap-3 justify-center">
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
          <span className="relative inline-flex rounded-full h-3 w-3 bg-blue-500" />
        </span>
        <span className="text-sm font-medium text-muted-foreground">
          Analysing ticket {processed} of {total}
        </span>
      </div>

      <div className="w-full bg-secondary rounded-full h-2.5 overflow-hidden">
        <div
          className="bg-blue-500 h-full rounded-full transition-all duration-300 ease-in-out"
          style={{ width: `${pct}%` }}
        />
      </div>

      {currentTicket && (
        <p className="text-xs text-muted-foreground text-center truncate max-w-full">
          {currentTicket.length > 60 ? `${currentTicket.slice(0, 60)}…` : currentTicket}
        </p>
      )}
    </div>
  )
}
