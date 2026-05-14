import papa from 'papaparse'
import type { RawTicket } from '../types/ticket.js'

/**
 * Parse CSV text into an array of RawTicket objects.
 * Skips the first 5 metadata rows and uses row 6 as header.
 */
export function parseTicketCsv(csvText: string): RawTicket[] {
  // Find the header row by locating "Id","Subject" without splitting on newlines.
  // Splitting + rejoining would corrupt multiline quoted fields (long comment threads).
  const headerMarker = '"Id"'
  const markerPos = csvText.indexOf(headerMarker)

  if (markerPos === -1) {
    throw new Error('Could not find header row containing "Id" in CSV')
  }

  // Walk back to the start of the line containing the marker
  const lineStart = csvText.lastIndexOf('\n', markerPos - 1) + 1
  const csvBody = csvText.slice(lineStart)

  const result = papa.parse<Record<string, string>>(csvBody, {
    header: true,
    skipEmptyLines: true,
  })

  return result.data.map((row) => ({
    id: row['Id'] ?? '',
    subject: row['Subject'] ?? '',
    description: row['Description'] ?? '',
    timeLogDuration: parseInt(row['Time log entries duration'] ?? '0') || 0,
    type: row['Type'] ?? '',
    reportedModule: row['Related Module'] ?? '',
    priority: row['Priority'] ?? '',
    status: row['Status'] ?? '',
    sla: row['SLA'] ?? '',
    createdAt: row['Created'] ?? '',
    comments: (row['Events > Comment'] ?? '')
      .split(' , ')
      .map((c) => c.trim())
      .filter((c) => c.length > 0),
  }))
}
