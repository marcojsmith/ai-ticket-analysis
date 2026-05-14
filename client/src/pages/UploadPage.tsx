import { useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { Upload, FileText } from 'lucide-react'
import { useAnalysisContext } from '../contexts/AnalysisContext'
import { cn } from '../lib/utils'

export default function UploadPage() {
  const navigate = useNavigate()
  const { status, startAnalysis } = useAnalysisContext()
  const [clientName, setClientName] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [dragging, setDragging] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault()
    setDragging(false)
    const f = e.dataTransfer.files[0]
    if (f && f.name.endsWith('.csv')) setFile(f)
  }, [])

  const handleChange = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0]
    if (f) setFile(f)
  }, [])

  const handleSubmit = useCallback(
    (e: React.FormEvent) => {
      e.preventDefault()
      if (clientName && file) {
        startAnalysis(clientName, file)
        navigate('/runs')
      }
    },
    [clientName, file, startAnalysis, navigate],
  )

  return (
    <div className="min-h-screen flex items-center justify-center p-4">
      <div className="w-full max-w-md space-y-8">
        <div className="text-center space-y-2">
          <h1 className="text-3xl font-bold tracking-tight">SAP Ticket Analyser</h1>
          <p className="text-muted-foreground text-sm">
            Upload a support ticket CSV to generate a consulting insight report
          </p>
        </div>

        {status === 'processing' ? (
          <div className="text-center py-12 space-y-3">
            <p className="text-muted-foreground">Analysis in progress...</p>
            <button
              type="button"
              onClick={() => navigate('/runs')}
              className="text-sm text-blue-500 hover:underline"
            >
              View progress
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="clientName" className="block text-sm font-medium mb-1.5">
                Client Name
              </label>
              <input
                id="clientName"
                type="text"
                required
                value={clientName}
                onChange={(e) => setClientName(e.target.value)}
                placeholder="e.g. Acme Corp"
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div
              onDragOver={(e) => { e.preventDefault(); setDragging(true) }}
              onDragLeave={() => setDragging(false)}
              onDrop={handleDrop}
              onClick={() => inputRef.current?.click()}
              className={cn(
                'border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors',
                dragging ? 'border-blue-500 bg-blue-50/10' : 'border-border hover:border-muted-foreground',
              )}
            >
              <input
                ref={inputRef}
                type="file"
                accept=".csv"
                onChange={handleChange}
                className="hidden"
              />

              {file ? (
                <div className="flex items-center justify-center gap-2 text-sm">
                  <FileText className="h-5 w-5 text-blue-500" />
                  <span className="text-foreground truncate max-w-[260px]">{file.name}</span>
                </div>
              ) : (
                <div className="space-y-2">
                  <Upload className="h-8 w-8 mx-auto text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">
                    Drop a CSV file here, or click to browse
                  </p>
                </div>
              )}
            </div>

            <button
              type="submit"
              disabled={!clientName || !file}
              className="w-full py-2.5 px-4 rounded-md bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 disabled:opacity-50 disabled:cursor-not-allowed transition-opacity"
            >
              Analyse Tickets
            </button>
          </form>
        )}
      </div>
    </div>
  )
}
