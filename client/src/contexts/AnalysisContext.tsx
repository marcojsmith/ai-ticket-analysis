import { createContext, useContext, useState, useCallback, useRef, type ReactNode } from 'react'
import type { AnalysisStatus, ProgressEvent } from '../types/ticket'

interface ProgressState {
  processed: number
  total: number
  currentTicket: string
}

interface AnalysisContextValue {
  status: AnalysisStatus
  progress: ProgressState
  analysisId: string | null
  error: string | null
  startAnalysis: (clientName: string, file: File) => void
  cancelAnalysis: () => void
  reset: () => void
}

const AnalysisContext = createContext<AnalysisContextValue | null>(null)

export function AnalysisProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<AnalysisStatus>('idle')
  const [progress, setProgress] = useState<ProgressState>({ processed: 0, total: 0, currentTicket: '' })
  const [analysisId, setAnalysisId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const abortRef = useRef<AbortController | null>(null)

  const startAnalysis = useCallback(async (clientName: string, file: File) => {
    setStatus('processing')
    setProgress({ processed: 0, total: 0, currentTicket: '' })
    setAnalysisId(null)
    setError(null)

    const controller = new AbortController()
    abortRef.current = controller

    try {
      const formData = new FormData()
      formData.append('clientName', clientName)
      formData.append('file', file)

      const response = await fetch('/api/analyze', {
        method: 'POST',
        body: formData,
        signal: controller.signal,
      })

      if (!response.ok) {
        throw new Error(`Server responded with ${response.status}`)
      }

      const reader = response.body?.getReader()
      if (!reader) throw new Error('No response body')

      const decoder = new TextDecoder()
      let buffer = ''

      while (true) {
        const { done, value } = await reader.read()
        if (done) break

        buffer += decoder.decode(value, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const payload = JSON.parse(line.slice(6)) as ProgressEvent

            switch (payload.type) {
              case 'queued':
                setStatus('processing')
                setProgress({ processed: 0, total: 0, currentTicket: 'Waiting in queue...' })
                break
              case 'started':
                setProgress((p) => ({ ...p, total: payload.total ?? 0, currentTicket: 'Starting...' }))
                break
              case 'progress':
                setProgress({
                  processed: payload.processed ?? 0,
                  total: payload.total ?? 0,
                  currentTicket: payload.currentTicket ?? '',
                })
                break
              case 'complete':
                setAnalysisId(payload.analysisId ?? null)
                setStatus('complete')
                break
              case 'error':
                setError(payload.error ?? 'Unknown error')
                setStatus('error')
                break
            }
          }
        }
      }
    } catch (err) {
      if ((err as Error).name === 'AbortError') {
        setStatus('idle')
        return
      }
      setError((err as Error).message)
      setStatus('error')
    }
  }, [])

  const cancelAnalysis = useCallback(() => {
    if (abortRef.current) {
      abortRef.current.abort()
      abortRef.current = null
    }
    setStatus('idle')
    setProgress({ processed: 0, total: 0, currentTicket: '' })
    setAnalysisId(null)
    setError(null)
  }, [])

  const reset = useCallback(() => {
    abortRef.current?.abort()
    abortRef.current = null
    setStatus('idle')
    setProgress({ processed: 0, total: 0, currentTicket: '' })
    setAnalysisId(null)
    setError(null)
  }, [])

  return (
    <AnalysisContext.Provider
      value={{ status, progress, analysisId, error, startAnalysis, cancelAnalysis, reset }}
    >
      {children}
    </AnalysisContext.Provider>
  )
}

export function useAnalysisContext(): AnalysisContextValue {
  const ctx = useContext(AnalysisContext)
  if (!ctx) {
    throw new Error('useAnalysisContext must be used within an AnalysisProvider')
  }
  return ctx
}
