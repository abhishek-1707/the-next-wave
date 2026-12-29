export function getBackendErrorMessage(error: unknown, fallback: string) {
  const message = error instanceof Error
    ? error.message
    : typeof error === 'object' && error !== null && 'message' in error && typeof error.message === 'string'
      ? error.message
      : ''

  if (/timeout|timed out|abort/i.test(message)) {
    return 'The request timed out. Please check your connection and try again (large image or PDF uploads may take longer on slow networks).'
  }

  if (/failed to fetch|networkerror|load failed|err_name_not_resolved|err_connection/i.test(message)) {
    return 'Cannot reach Supabase. Check the project URL and status; if both look right, try another network, such as a phone hotspot, then refresh.'
  }

  return message || fallback
}
