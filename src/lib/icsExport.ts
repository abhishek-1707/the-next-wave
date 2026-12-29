import { isSafeHttpUrl } from './format'

export type IcsEventInput = {
  id: string
  title: string
  description?: string | null
  location?: string | null
  start_at: string
  end_at?: string | null
  registration_url?: string | null
}

/**
 * Escapes RFC 5545 TEXT values (\, ;, ,, and line breaks).
 */
export function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
}

export function formatIcsUtcTimestamp(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return (
    `${date.getUTCFullYear()}` +
    `${pad(date.getUTCMonth() + 1)}` +
    `${pad(date.getUTCDate())}T` +
    `${pad(date.getUTCHours())}` +
    `${pad(date.getUTCMinutes())}` +
    `${pad(date.getUTCSeconds())}Z`
  )
}

export function slugifyFilename(title: string): string {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 60)
    .replace(/^-+|-+$/g, '')
  return slug || 'next-wave-event'
}

export function buildEventIcs(event: IcsEventInput, now: Date = new Date()): string {
  const start = new Date(event.start_at)
  if (Number.isNaN(start.getTime())) {
    throw new Error('Event start date is invalid.')
  }

  const parsedEnd = event.end_at ? new Date(event.end_at) : null
  const end =
    parsedEnd && !Number.isNaN(parsedEnd.getTime()) && parsedEnd.getTime() > start.getTime()
      ? parsedEnd
      : new Date(start.getTime() + 2 * 60 * 60 * 1000)

  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//The Next Wave//Community Events//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(event.id)}@thenextwave.community`,
    `DTSTAMP:${formatIcsUtcTimestamp(now)}`,
    `DTSTART:${formatIcsUtcTimestamp(start)}`,
    `DTEND:${formatIcsUtcTimestamp(end)}`,
    `SUMMARY:${escapeIcsText(event.title.trim())}`,
  ]

  if (event.description?.trim()) {
    lines.push(`DESCRIPTION:${escapeIcsText(event.description.trim())}`)
  }
  if (event.location?.trim()) {
    lines.push(`LOCATION:${escapeIcsText(event.location.trim())}`)
  }
  if (isSafeHttpUrl(event.registration_url)) {
    lines.push(`URL:${new URL(event.registration_url).toString()}`)
  }

  lines.push('END:VEVENT', 'END:VCALENDAR')
  return `${lines.join('\r\n')}\r\n`
}

export function downloadEventIcs(event: IcsEventInput): void {
  const content = buildEventIcs(event)
  const blob = new Blob([content], { type: 'text/calendar;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `${slugifyFilename(event.title)}.ics`
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
