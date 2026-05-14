import { useEffect, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { RefreshCw, Trash2 } from 'lucide-react'
import type { AnalysisSummary } from '../types/ticket'
import { cn, formatDate } from '../lib/utils'

export default function ReportsPage() {
  const navigate = useNavigate()
  const location = useLocation()
  const justCompleted = (location.state as { justCompleted?: string } | null)?.justCompleted

  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([])
  const [loading, setLoading] = useState(true)
  const [refreshing, setRefreshing] = useState(false)

  const fetchAnalyses = async (silent = false) => {
    if (!silent) setLoading(true)
    try {
      const res = await fetch('/api/analyses')
      if (res.ok) {
        const data = (await res.json()) as AnalysisSummary[]
        setAnalyses(data)
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
      setRefreshing(false)
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    fetchAnalyses()
  }, [])

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this report permanently?')) return
    try {
      await fetch(`/api/analyses/${id}/delete`, { method: 'DELETE' })
      setAnalyses((prev) => prev.filter((a) => a.id !== id))
    } catch {
      // ignore
    }
  }

  const completed = analyses
    .filter((a) => a.status === 'complete')
    .sort((a, b) => b.createdAt - a.createdAt)

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-bold">Reports</h1>
        <button
          onClick={() => { setRefreshing(true); fetchAnalyses(true) }}
          disabled={refreshing}
          className="inline-flex items-center gap-2 text-sm px-3 py-1.5 border border-border rounded-md hover:bg-secondary disabled:opacity-50"
        >
          <RefreshCw className={cn('h-4 w-4', refreshing && 'animate-spin')} />
          Refresh
        </button>
      </div>

      {justCompleted && (
        <div className="border border-green-500/30 bg-green-500/5 rounded-lg p-4 text-sm text-green-700">
          Analysis complete &mdash; your report is ready
        </div>
      )}

      {loading ? (
        <div className="text-center py-12 text-muted-foreground">Loading reports…</div>
      ) : completed.length === 0 ? (
        <div className="text-center py-12 text-muted-foreground">
          <p>No completed reports yet</p>
          <button
            onClick={() => navigate('/')}
            className="text-sm text-blue-500 hover:underline mt-2 inline-block"
          >
            Upload a CSV to start
          </button>
        </div>
      ) : (
        <div className="border border-border rounded-lg overflow-hidden">
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-muted/50 border-b border-border">
                <th className="text-left px-4 py-3 font-medium">Client</th>
                <th className="text-left px-4 py-3 font-medium">Tickets</th>
                <th className="text-left px-4 py-3 font-medium">Completed</th>
                <th className="text-right px-4 py-3 font-medium">Action</th>
              </tr>
            </thead>
            <tbody>
              {completed.map((a) => (
                <tr
                  key={a.id}
                  className={cn(
                    'border-b border-border last:border-0 hover:bg-muted/30',
                    a.id === justCompleted && 'ring-1 ring-green-500 ring-inset',
                  )}
                >
                  <td className="px-4 py-3 font-medium">{a.clientName}</td>
                  <td className="px-4 py-3 text-muted-foreground">{a.ticketCount}</td>
                  <td className="px-4 py-3 text-muted-foreground">{formatDate(a.createdAt)}</td>
                  <td className="px-4 py-3 text-right">
                    <div className="flex items-center justify-end gap-2">
                      <button
                        onClick={() => navigate(`/report/${a.id}`)}
                        className="text-sm px-3 py-1 rounded-md bg-primary text-primary-foreground hover:opacity-90 transition-opacity"
                      >
                        View Report
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(a.id)}
                        className="inline-flex items-center gap-1 text-sm text-red-600 hover:text-red-700 transition-colors"
                        title="Delete report"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
