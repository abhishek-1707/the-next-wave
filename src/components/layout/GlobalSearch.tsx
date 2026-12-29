import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { searchCommunity, type SearchHit } from '../../lib/hubsApi'
import { getBackendErrorMessage } from '../../lib/errorMessage'
import { supabaseIsConfigured } from '../../lib/supabase'

type GlobalSearchProps = {
  isOpen: boolean
  onClose: () => void
}

const GROUP_LABELS: Record<SearchHit['entity_type'], string> = {
  member: 'Members',
  project: 'Projects',
  post: 'Discussions & Q&A',
  event: 'Events & Hackathons',
  resource: 'Learning Resources',
  opportunity: 'Opportunities',
  organization: 'Organizations',
}

export default function GlobalSearch({ isOpen, onClose }: GlobalSearchProps) {
  const navigate = useNavigate()
  const inputRef = useRef<HTMLInputElement>(null)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchHit[]>([])
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!isOpen) {
      setQuery('')
      setResults([])
      setError('')
      setIsLoading(false)
      if (previousFocusRef.current) {
        previousFocusRef.current.focus()
        previousFocusRef.current = null
      }
      return
    }
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20)
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen, onClose])

  useEffect(() => {
    if (!isOpen) return
    const trimmed = query.trim()
    if (!trimmed) {
      setResults([])
      setError('')
      setIsLoading(false)
      return
    }
    if (!supabaseIsConfigured) {
      setError('Connect Supabase in .env.local to use global search.')
      return
    }

    let active = true
    const timer = window.setTimeout(() => {
      setIsLoading(true)
      setError('')
      searchCommunity(trimmed, 24)
        .then((hits) => {
          if (active) setResults(hits)
        })
        .catch((caught) => {
          if (active) {
            setResults([])
            setError(getBackendErrorMessage(caught, 'Search failed. Please try again.'))
          }
        })
        .finally(() => {
          if (active) setIsLoading(false)
        })
    }, 220)

    return () => {
      active = false
      window.clearTimeout(timer)
    }
  }, [isOpen, query])

  const grouped = useMemo(() => {
    const groups = new Map<SearchHit['entity_type'], SearchHit[]>()
    for (const hit of results) {
      const list = groups.get(hit.entity_type) ?? []
      list.push(hit)
      groups.set(hit.entity_type, list)
    }
    return [...groups.entries()]
  }, [results])

  if (!isOpen) return null

  function selectResult(href: string) {
    setQuery('')
    setResults([])
    onClose()
    navigate(href)
  }

  return (
    <div
      className="search-modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Global community search"
      onClick={onClose}
    >
      <div className="search-modal" onClick={(event) => event.stopPropagation()}>
        <div className="search-modal-head">
          <label className="sr-only" htmlFor="global-search-input">
            Search members, projects, events, and learning resources
          </label>
          <input
            ref={inputRef}
            id="global-search-input"
            type="search"
            className="search-modal-input"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search members, projects, hackathons, DSA…"
          />
          <button type="button" className="button button-ghost button-sm" onClick={onClose}>
            Esc
          </button>
        </div>

        <div className="search-modal-body">
          {error && <p className="alert alert-error" role="alert">{error}</p>}

          {!query.trim() && !error && (
            <p className="search-modal-hint">
              Powered by PostgreSQL full-text search across members, projects, discussions, events, resources,
              opportunities, and organizations. Try <strong>hackathon</strong>, <strong>GSoC</strong>, or <strong>DSA</strong>.
            </p>
          )}

          {isLoading && <p className="search-modal-hint" role="status">Searching…</p>}

          {!isLoading && query.trim() && !error && results.length === 0 && (
            <p className="search-modal-hint" role="status">
              No matches found for “{query.trim()}”. Try a broader keyword.
            </p>
          )}

          {!isLoading && grouped.map(([type, items]) => (
            <div key={type} className="search-modal-group">
              <span className="search-modal-group-title">{GROUP_LABELS[type]}</span>
              {items.map((item) => (
                <button
                  key={`${item.entity_type}-${item.entity_id}`}
                  type="button"
                  className="search-modal-item"
                  onClick={() => selectResult(item.href)}
                >
                  <b>{item.title}</b>
                  <span>{item.subtitle}</span>
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
