import { PieChart, Pie, Tooltip, Legend, Cell, ResponsiveContainer } from 'recharts'
import type { AnalysedTicket } from '../../types/ticket'

interface IssueCategoryChartProps {
  tickets: AnalysedTicket[]
}

const COLOURS = [
  '#3b82f6', '#ef4444', '#f59e0b', '#10b981',
  '#8b5cf6', '#ec4899', '#06b6d4', '#f97316',
]

export default function IssueCategoryChart({ tickets }: IssueCategoryChartProps) {
  const categoryMap = new Map<string, number>()

  for (const t of tickets) {
    const cat = t.analysis.issueCategory
    categoryMap.set(cat, (categoryMap.get(cat) ?? 0) + 1)
  }

  const total = tickets.length
  const data = Array.from(categoryMap.entries()).map(([name, value]) => ({
    name,
    value,
    pct: total > 0 ? ((value / total) * 100).toFixed(1) : '0',
  }))

  return (
    <div>
      <h3 className="text-lg font-semibold mb-4">Issue Categories</h3>
      <div style={{ height: 300 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              cx="50%"
              cy="50%"
              outerRadius={100}
              label={({ name, pct }) => `${name} (${pct}%)`}
            >
              {data.map((_, idx) => (
                <Cell key={idx} fill={COLOURS[idx % COLOURS.length]} />
              ))}
            </Pie>
            <Tooltip formatter={(value: number, name: string) => [`${value} tickets`, name]} />
            <Legend />
          </PieChart>
        </ResponsiveContainer>
      </div>
    </div>
  )
}
