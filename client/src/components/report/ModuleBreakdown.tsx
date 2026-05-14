import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts'
import type { AnalysedTicket } from '../../types/ticket'

interface ModuleBreakdownProps {
  tickets: AnalysedTicket[]
}

export default function ModuleBreakdown({ tickets }: ModuleBreakdownProps) {
  const moduleMap = new Map<string, { total: number; slaBreached: number }>()

  for (const t of tickets) {
    const mod = t.analysis.detectedModule
    const entry = moduleMap.get(mod) ?? { total: 0, slaBreached: 0 }
    entry.total++
    if (t.analysis.slaBreached) entry.slaBreached++
    moduleMap.set(mod, entry)
  }

  const data = Array.from(moduleMap.entries())
    .map(([module, counts]) => ({
      module,
      total: counts.total,
      slaBreached: counts.slaBreached,
    }))
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)

  return (
    <div>
      <h3 className="text-lg font-semibold mb-4">Module Breakdown</h3>
      <div style={{ height: Math.max(300, data.length * 50) }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data} layout="vertical" margin={{ left: 20, right: 20 }}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis type="number" />
            <YAxis type="category" dataKey="module" width={180} tick={{ fontSize: 12 }} />
            <Tooltip />
            <Legend />
            <Bar dataKey="total" fill="#3b82f6" name="Total Tickets" />
            <Bar dataKey="slaBreached" fill="#ef4444" name="SLA Breached" />
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
