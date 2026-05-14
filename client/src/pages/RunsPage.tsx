import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Loader2, XCircle, Trash2, Clock } from 'lucide-react'
import { useAnalysisContext } from '../contexts/AnalysisContext'
import type { AnalysisSummary } from '../types/ticket'
import { timeAgo } from '../lib/utils'

function statusBadge(status: string) {
  switch (status) {
    case 'queued':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-indigo-500/10 text-indigo-600">
          <Clock className="h-3 w-3" />
          Queued
        </span>
      )
    case 'processing':
      return (
        <span className="inline-flex items-center gap-1 text-xs font-medium px-2 py-0.5 rounded-full bg-amber-500/10 text-amber-600">
          <Loader2 className="h-3 w-3 animate-spin" />
          Processing
        </span>
      )
    case 'complete':
      return (
        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-green-500/10 text-green-600">
          Complete
        </span>
      )
    case 'error':
      return (
        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-red-500/10 text-red-600">
          Error
        </span>
      )
    case 'cancelled':
      return (
        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-slate-500/10 text-slate-600">
          Cancelled
        </span>
      )
    default:
      return (
        <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
          {status}
        </span>
      )
  }
}

export default function RunsPage() {
  const { status, progress, analysisId, error, cancelAnalysis } = useAnalysisContext()
  const [analyses, setAnalyses] = useState<AnalysisSummary[]>([])
  const [cancelling, setCancelling] = useState(false)

  useEffect(() => {
    const fetchAnalyses = async () => {
      try {
        const res = await fetch('/api/analyses')
        if (res.ok) {
          const data = (await res.json()) as AnalysisSummary[]
          setAnalyses(data)
        }
      } catch {
        // ignore poll errors
      }
    }

    fetchAnalyses()
    const interval = setInterval(fetchAnalyses, 5000)
    return () => clearInterval(interval)
  }, [])

  useEffect(() => {
    if (status !== 'processing') {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setCancelling(false)
    }
  }, [status])

  const handleCancel = async () => {
    if (!analysisId) {
      cancelAnalysis()
      return
    }
    setCancelling(true)
    try {
      await fetch(`/api/analyses/${analysisId}`, { method: 'DELETE' })
    } catch {
      // ignore
    }
    cancelAnalysis()
  }

  const handleDelete = async (id: string) => {
    if (!window.confirm('Delete this run and all its data?')) return
    try {
      await fetch(`/api/analyses/${id}/delete`, { method: 'DELETE' })
      setAnalyses((prev) => prev.filter((a) => a.id !== id))
    } catch {
      // ignore
    }
  }

  const isQueued = status === 'processing' && progress.currentTicket === 'Waiting in queue...'
  const progressPercent =
    progress.total > 0 ? Math.round((progress.processed / progress.total) * 100) : 0

  return (
    <div className="max-w-3xl mx-auto px-4 py-8 space-y-8">
      <h1 className="text-2xl font-bold">Runs</h1>

      {/* Active run section */}
      {status === 'processing' && (
        <div className="border border-border rounded-lg p-6 bg-card space-y-4">
          {isQueued ? (
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <Clock className="h-5 w-5 text-indigo-500 shrink-0" />
                <div>
                  <p className="font-medium">Queued — waiting for current run to finish</p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleCancel}
                disabled={cancelling}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium border border-red-300 text-red-600 rounded-md hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
              >
                <XCircle className="h-4 w-4" />
                {cancelling ? 'Cancelling...' : 'Cancel'}
              </button>
            </div>
          ) : (
            <>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <Loader2 className="h-5 w-5 animate-spin text-amber-500 shrink-0" />
                  <div>
                    <p className="font-medium">
                      Analysing: {progress.currentTicket || 'Starting...'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {progress.processed} of {progress.total} tickets analysed
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={handleCancel}
                  disabled={cancelling}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium border border-red-300 text-red-600 rounded-md hover:bg-red-50 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
                >
                  <XCircle className="h-4 w-4" />
                  {cancelling ? 'Cancelling...' : 'Cancel'}
                </button>
              </div>
              <div className="w-full bg-muted rounded-full h-2 overflow-hidden">
                <div
                  className="h-full bg-amber-500 transition-all duration-300 ease-out"
                  style={{ width: `${progressPercent}%` }}
                />
              </div>
            </>
          )}
        </div>
      )}

      {status === 'complete' && analysisId && (
        <div className="flex items-center gap-3 border border-green-200 bg-green-50/50 rounded-lg p-4">
          <span className="text-green-600 font-medium">Analysis complete!</span>
          <Link
            to={`/report/${analysisId}`}
            className="ml-auto text-sm font-medium text-blue-600 hover:underline"
          >
            View Report
          </Link>
        </div>
      )}

      {status === 'error' && error && (
        <div className="flex items-center gap-3 border border-red-200 bg-red-50/50 rounded-lg p-4">
          <span className="text-red-600 font-medium">Error: {error}</span>
          <button
            type="button"
            onClick={cancelAnalysis}
            className="ml-auto text-sm font-medium text-red-600 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* All runs section */}
      <section className="space-y-3">
        <h2 className="text-lg font-semibold">All Runs</h2>
        {analyses.length === 0 ? (
          <div className="text-center py-12 text-muted-foreground">
            <p>No runs yet</p>
            <Link to="/" className="text-sm text-blue-500 hover:underline mt-2 inline-block">
              Upload a CSV to start
            </Link>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-border text-muted-foreground">
                  <th className="text-left py-2 pr-4 font-medium">Client</th>
                  <th className="text-left py-2 pr-4 font-medium">Status</th>
                  <th className="text-right py-2 pr-4 font-medium">Tickets</th>
                  <th className="text-left py-2 pr-4 font-medium">Started</th>
                  <th className="text-right py-2 font-medium">Action</th>
                </tr>
              </thead>
              <tbody>
                {analyses.map((a) => (
                  <tr key={a.id} className="border-b border-border/50">
                    <td className="py-3 pr-4 font-medium">{a.clientName}</td>
                    <td className="py-3 pr-4">{statusBadge(a.status)}</td>
                    <td className="py-3 pr-4 text-right text-muted-foreground">{a.ticketCount}</td>
                    <td className="py-3 pr-4 text-muted-foreground">{timeAgo(a.createdAt)}</td>
                    <td className="py-3 text-right">
                      <div className="flex items-center justify-end gap-2">
                        {a.status === 'processing' ? (
                          <span className="text-muted-foreground text-xs">Running</span>
                        ) : a.status === 'complete' ? (
                          <Link
                            to={`/report/${a.id}`}
                            className="text-blue-600 hover:underline font-medium"
                          >
                            View
                          </Link>
                        ) : null}
                        {a.status !== 'processing' && (
                          <button
                            type="button"
                            onClick={() => handleDelete(a.id)}
                            className="inline-flex items-center gap-1 text-xs font-medium text-red-600 hover:text-red-700 transition-colors"
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
