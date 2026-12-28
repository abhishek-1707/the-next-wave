import { describe, expect, it } from 'vitest'
import { emptyAchievement, emptyProject, splitCsv } from './types'

describe('profile-editor draft helpers', () => {
  it('splits comma-separated strings cleanly', () => {
    expect(splitCsv(' React, Python , , Figma ')).toEqual(['React', 'Python', 'Figma'])
    expect(splitCsv('')).toEqual([])
    expect(splitCsv(' , ')).toEqual([])
  })

  it('creates clean empty project and achievement drafts', () => {
    expect(emptyProject()).toMatchObject({
      title: '',
      projectStatus: 'completed',
      teamMembers: [],
    })
    expect(emptyAchievement()).toMatchObject({
      title: '',
      description: '',
      occurredOn: '',
      evidenceUrl: '',
    })
  })
})
