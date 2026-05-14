import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from 'recharts'
import type { AnalysedTicket } from '../../types/ticket'

interface PriorityBreakdownProps {
  tickets: AnalysedTicket[]
}

const PRIORITY_ORDER = ['P1: Critical', 'P2 High', 'P3 Medium', 'P4 Low']
const PRIORITY_COLOURS: Record<string, string> = {
  'P1: Critical': '#ef4444',
  'P2 High': '#f97316',
  'P3 Medium': '#eab308',
  'P4 Low': '#22c55e',
}

export default function PriorityBreakdown({ tickets }: PriorityBreakdownProps) {
  const countMap = new Map<string, number>()

  for (const t of tickets) {
    const p = t.priority
    countMap.set(p, (countMap.get(p) ?? 0) + 1)
  }

  const data = PRIORITY_ORDER.map((p) => ({
    priority: p,
    count: countMap.get(p) ?? 0,
  }))

  return (
    <div>
      <h3 className="text-lg font-semibold mb-4">Priority Breakdown</h3>
      <div style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <BarChart data={data}>
            <CartesianGrid strokeDasharray="3 3" />
            <XAxis dataKey="priority" />
            <YAxis allowDecimals={false} />
            <Tooltip />
            <Bar dataKey="count" name="Tickets">
              {data.map((entry, idx) => (
                <rect key={idx} fill={PRIORITY_COLOURS[entry.priority] ?? '#6b7280'} />
              ))}
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
