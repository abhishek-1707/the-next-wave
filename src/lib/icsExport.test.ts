import { describe, expect, it } from 'vitest'
import { buildEventIcs, escapeIcsText, formatIcsUtcTimestamp } from './icsExport'

describe('icsExport', () => {
  it('escapes RFC 5545 reserved characters and newlines', () => {
    expect(escapeIcsText('AI, ML; Workshop\nBring laptop\\notes')).toBe(
      'AI\\, ML\\; Workshop\\nBring laptop\\\\notes',
    )
  })

  it('formats UTC timestamps cleanly', () => {
    const dt = new Date('2026-05-10T14:30:05.000Z')
    expect(formatIcsUtcTimestamp(dt)).toBe('20260510T143005Z')
  })

  it('builds valid CRLF .ics with +2h default duration and skips unsafe URLs', () => {
    const ics = buildEventIcs(
      {
        id: 'evt-1',
        title: 'Build Sprint, Round 1',
        description: 'Ship together;\nDemo at end',
        location: 'Online',
        start_at: '2026-06-01T10:00:00.000Z',
        registration_url: 'javascript:alert(1)',
      },
      new Date('2026-05-01T00:00:00.000Z'),
    )

    expect(ics).toContain('\r\n')
    expect(ics).toContain('DTSTART:20260601T100000Z')
    expect(ics).toContain('DTEND:20260601T120000Z')
    expect(ics).toContain('SUMMARY:Build Sprint\\, Round 1')
    expect(ics).toContain('DESCRIPTION:Ship together\\;\\nDemo at end')
    expect(ics).not.toContain('URL:')
  })

  it('includes valid https URLs in .ics output', () => {
    const ics = buildEventIcs({
      id: 'evt-2',
      title: 'Hack Night',
      start_at: '2026-06-01T18:00:00.000Z',
      registration_url: 'https://example.com/register',
    })
    expect(ics).toContain('URL:https://example.com/register')
  })

  it('rejects CRLF injection inside registration URLs', () => {
    const ics = buildEventIcs({
      id: 'evt-3',
      title: 'Security Check',
      start_at: '2026-06-01T18:00:00.000Z',
      registration_url: 'https://example.com\r\nBEGIN:VALARM\r\nTRIGGER:PT0M',
    })
    expect(ics).not.toContain('URL:')
    expect(ics).not.toContain('BEGIN:VALARM')
  })
})
