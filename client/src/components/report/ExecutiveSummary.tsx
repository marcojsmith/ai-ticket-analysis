interface ExecutiveSummaryProps {
  summary: string
  clientName: string
  createdAt: string
}

export default function ExecutiveSummary({ summary, clientName, createdAt }: ExecutiveSummaryProps) {
  const paragraphs = summary.split('\n\n').filter(Boolean)
  const date = createdAt
    ? new Date(Number(createdAt)).toLocaleDateString('en-GB', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      })
    : ''

  return (
    <div className="space-y-4">
      <div className="space-y-1">
        <h2 className="text-2xl font-bold">{clientName}</h2>
        {date && <p className="text-sm text-muted-foreground">Generated {date}</p>}
      </div>
      <div className="space-y-3 text-sm leading-relaxed text-foreground/90">
        {paragraphs.map((p, idx) => (
          <p key={idx}>{p}</p>
        ))}
      </div>
    </div>
  )
}
