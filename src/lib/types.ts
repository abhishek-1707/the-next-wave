export type VerificationLevel = 'registered' | 'profile_verified' | 'org_verified'
export type ProfileVisibility = 'public' | 'members' | 'private'
export type ProjectStatus = 'idea' | 'recruiting' | 'building' | 'completed'

export type TeamMember = {
  name: string
  contribution: string
}

export type ExternalLinks = {
  github?: string
  linkedin?: string
  website?: string
}

export type PublicProfile = {
  id: string
  slug: string
  display_name: string
  headline: string
  bio: string
  skills: string[]
  status?: string
  avatar_url?: string | null
  member_role?: string
  interests?: string[]
  external_links?: ExternalLinks
  visibility?: ProfileVisibility
  verification_level?: VerificationLevel
  created_at?: string
}

export type PublicProject = {
  id: string
  user_id: string
  title: string
  description: string
  contribution?: string
  technologies?: string[]
  demo_url?: string | null
  source_url?: string | null
  cover_image_url?: string | null
  team_members: TeamMember[]
  sort_order?: number
  status?: string
  project_status?: ProjectStatus
  roles_needed?: string[]
  topics?: string[]
  created_at?: string
}

export type PublicAchievement = {
  id: string
  user_id: string
  title: string
  details: string
  occurred_on?: string | null
  evidence_url?: string | null
  sort_order?: number
  status?: string
  created_at?: string
}
