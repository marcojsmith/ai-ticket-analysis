const OLLAMA_BASE = 'http://localhost:11434'

/**
 * Send a prompt to the local Ollama model and return the text response.
 * Always requests JSON format with temperature 0 for consistency.
 */
export async function ollamaChat(prompt: string): Promise<string> {
  const response = await fetch(`${OLLAMA_BASE}/api/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      model: 'gemma4:e2b',
      prompt,
      stream: false,
      format: 'json',
      options: { temperature: 0 },
    }),
  })

  if (!response.ok) {
    throw new Error(
      `Ollama returned status ${response.status}: ${response.statusText}. Is the Ollama server running?`,
    )
  }

  const data = (await response.json()) as { response?: string }
  return data.response ?? ''
}
