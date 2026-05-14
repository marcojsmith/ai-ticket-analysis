import { useEffect, useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { ArrowLeft, Printer } from 'lucide-react'
import type { ReportData } from '../types/ticket'
import SummaryCards from '../components/report/SummaryCards'
import ModuleBreakdown from '../components/report/ModuleBreakdown'
import IssueCategoryChart from '../components/report/IssueCategoryChart'
import PriorityBreakdown from '../components/report/PriorityBreakdown'
import SlaAnalysis from '../components/report/SlaAnalysis'
import ConsultingOpportunities from '../components/report/ConsultingOpportunities'
import ExecutiveSummary from '../components/report/ExecutiveSummary'

export default function ReportPage() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [report, setReport] = useState<ReportData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!id) return

    let cancelled = false

    async function fetchReport() {
      try {
        const res = await fetch(`/api/report/${id}`)
        if (!res.ok) throw new Error(`Server responded with ${res.status}`)
        const data = (await res.json()) as ReportData
        if (!cancelled) setReport(data)
      } catch (err) {
        if (!cancelled) setError((err as Error).message)
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    fetchReport()
    return () => { cancelled = true }
  }, [id])

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex items-center gap-3">
          <span className="relative flex h-4 w-4">
            <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-400 opacity-75" />
            <span className="relative inline-flex rounded-full h-4 w-4 bg-blue-500" />
          </span>
          <span className="text-muted-foreground">Loading report…</span>
        </div>
      </div>
    )
  }

  if (error || !report) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-center space-y-4">
          <p className="text-destructive font-medium">{error ?? 'Report not found'}</p>
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back to upload
          </button>
        </div>
      </div>
    )
  }

  const reportDate = report.createdAt
    ? new Date(Number(report.createdAt)).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''

  return (
    <div className="min-h-screen bg-background">
      <div className="max-w-6xl mx-auto px-4 py-6 space-y-8">
        <div className="flex items-center justify-between no-print">
          <button
            onClick={() => navigate('/')}
            className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <button
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 text-sm px-3 py-1.5 border border-border rounded-md hover:bg-secondary"
          >
            <Printer className="h-4 w-4" />
            Print
          </button>
        </div>

        <div>
          <h1 className="text-2xl font-bold">
            Ticket Analysis Report — {report.clientName}
          </h1>
          {reportDate && <p className="text-sm text-muted-foreground mt-1">{reportDate}</p>}
        </div>

        <SummaryCards report={report} />

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
          <ModuleBreakdown tickets={report.tickets} />
          <IssueCategoryChart tickets={report.tickets} />
        </div>

        <PriorityBreakdown tickets={report.tickets} />

        <SlaAnalysis tickets={report.tickets} />

        <ConsultingOpportunities opportunities={report.consultingOpportunities} />

        <div className="page-break" />
        <ExecutiveSummary
          summary={report.executiveSummary}
          clientName={report.clientName}
          createdAt={report.createdAt}
        />
      </div>
    </div>
  )
}
