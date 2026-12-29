import { supabase } from './supabase'

const ALLOWED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const ALLOWED_EVIDENCE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
const MAX_AVATAR_BYTES = 2 * 1024 * 1024 // Matches Supabase avatars bucket limit (2 MB)
const MAX_PROJECT_IMAGE_BYTES = 5 * 1024 * 1024 // Matches project-media bucket limit (5 MB)
const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024 // Matches achievement-evidence bucket limit (5 MB)

async function compressImageToWebP(file: File, maxDimension: number, quality = 0.84): Promise<Blob> {
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
    return file
  }

  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, maxDimension / Math.max(bitmap.width, bitmap.height))
    const width = Math.max(1, Math.round(bitmap.width * scale))
    const height = Math.max(1, Math.round(bitmap.height * scale))

    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) return file
    ctx.drawImage(bitmap, 0, 0, width, height)

    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/webp', quality),
    )
    return blob && blob.size > 0 && blob.size < file.size ? blob : file
  } finally {
    bitmap.close()
  }
}

function extensionForMime(mimeType: string): string {
  switch (mimeType) {
    case 'image/webp': return 'webp'
    case 'image/png': return 'png'
    case 'application/pdf': return 'pdf'
    default: return 'jpg'
  }
}

export async function uploadAvatarImage(userId: string, file: File): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP image (SVGs are not allowed).')
  }
  if (file.size === 0) {
    throw new Error('The selected image file is empty.')
  }
  if (file.size > MAX_AVATAR_BYTES) {
    throw new Error('Profile photos must be 2 MB or smaller.')
  }

  const optimized = await compressImageToWebP(file, 512, 0.85)
  const mimeType = optimized.type || file.type
  const ext = extensionForMime(mimeType)
  const path = `${userId}/avatar/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage
    .from('avatars')
    .upload(path, optimized, {
      contentType: mimeType,
      cacheControl: '3600',
      upsert: false,
    })

  if (error) throw error

  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  return data.publicUrl
}

export async function uploadProjectImage(userId: string, projectId: string, file: File): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }
  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    throw new Error('Please choose a JPEG, PNG, or WebP image (SVGs are not allowed).')
  }
  if (file.size === 0) {
    throw new Error('The selected image file is empty.')
  }
  if (file.size > MAX_PROJECT_IMAGE_BYTES) {
    throw new Error('Project images must be 5 MB or smaller.')
  }

  const optimized = await compressImageToWebP(file, 1280, 0.84)
  const mimeType = optimized.type || file.type
  const ext = extensionForMime(mimeType)
  const path = `${userId}/${projectId}/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage
    .from('project-media')
    .upload(path, optimized, {
      contentType: mimeType,
      cacheControl: '3600',
      upsert: false,
    })

  if (error) throw error

  const { data } = supabase.storage.from('project-media').getPublicUrl(path)
  return data.publicUrl
}

export async function uploadAchievementEvidence(userId: string, file: File): Promise<string> {
  if (!supabase) {
    throw new Error('Supabase is not configured.')
  }
  if (!ALLOWED_EVIDENCE_TYPES.has(file.type)) {
    throw new Error('Please choose a JPEG, PNG, WebP image, or PDF document (SVGs are not allowed).')
  }
  if (file.size === 0) {
    throw new Error('The selected file is empty.')
  }
  if (file.size > MAX_EVIDENCE_BYTES) {
    throw new Error('Achievement evidence files must be 5 MB or smaller.')
  }

  const isPdf = file.type === 'application/pdf'
  const optimized = isPdf ? file : await compressImageToWebP(file, 1440, 0.85)
  const mimeType = optimized.type || file.type
  const ext = extensionForMime(mimeType)
  const path = `${userId}/achievements/${crypto.randomUUID()}.${ext}`

  const { error } = await supabase.storage
    .from('achievement-evidence')
    .upload(path, optimized, {
      contentType: mimeType,
      cacheControl: '3600',
      upsert: false,
    })

  if (error) throw error

  const { data } = supabase.storage.from('achievement-evidence').getPublicUrl(path)
  return data.publicUrl
}

export async function removePublicStorageUrl(
  bucket: 'avatars' | 'project-media' | 'achievement-evidence',
  publicUrl: string,
): Promise<void> {
  if (!supabase || !publicUrl) return
  try {
    const parsed = new URL(publicUrl)
    const configuredUrl = import.meta.env.VITE_SUPABASE_URL as string | undefined
    if (configuredUrl) {
      const expectedOrigin = new URL(configuredUrl).origin
      if (parsed.origin !== expectedOrigin) return
    }
    const marker = `/storage/v1/object/public/${bucket}/`
    const idx = parsed.pathname.indexOf(marker)
    if (idx === -1) return
    const path = decodeURIComponent(parsed.pathname.slice(idx + marker.length))
    if (!path || /(^|\/)\.\.(\/|$)/.test(path)) return
    const { error } = await supabase.storage.from(bucket).remove([path])
    if (error) throw error
  } catch {
    // Best-effort cleanup; never block user flows on malformed/external URLs
  }
}
