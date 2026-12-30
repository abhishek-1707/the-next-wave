import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { DURATION, EASE_SMOOTH } from '../motion/presets'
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
  const dialogRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const onCloseRef = useRef(onClose)
  const previousFocusRef = useRef<HTMLElement | null>(null)
  const [query, setQuery] = useState('')
  const [results, setResults] = useState<SearchHit[]>([])
  const [activeIndex, setActiveIndex] = useState(-1)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    onCloseRef.current = onClose
  }, [onClose])

  useEffect(() => {
    if (!isOpen) {
      setQuery('')
      setResults([])
      setActiveIndex(-1)
      setError('')
      setIsLoading(false)
      if (previousFocusRef.current) {
        previousFocusRef.current.focus()
        previousFocusRef.current = null
      }
      return
    }
    previousFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const prevOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    const timer = window.setTimeout(() => inputRef.current?.focus(), 20)
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === 'Escape') {
        event.stopPropagation()
        onCloseRef.current()
        return
      }
      if (event.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])',
        )
        if (focusable.length === 0) {
          event.preventDefault()
          return
        }
        const first = focusable[0]
        const last = focusable[focusable.length - 1]
        if (event.shiftKey && (document.activeElement === first || document.activeElement === dialogRef.current)) {
          event.preventDefault()
          last.focus()
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault()
          first.focus()
        }
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.clearTimeout(timer)
      document.body.style.overflow = prevOverflow
      window.removeEventListener('keydown', onKeyDown)
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen || activeIndex < 0) return
    const activeNode = document.getElementById(`global-search-opt-${activeIndex}`)
    activeNode?.scrollIntoView({ block: 'nearest' })
  }, [activeIndex, isOpen])

  useEffect(() => {
    if (!isOpen) return
    const trimmed = query.trim()
    if (!trimmed) {
      setResults([])
      setActiveIndex(-1)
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
          if (active) {
            setResults(hits)
            setActiveIndex(hits.length > 0 ? 0 : -1)
          }
        })
        .catch((caught) => {
          if (active) {
            setResults([])
            setActiveIndex(-1)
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
    const groups = new Map<SearchHit['entity_type'], { item: SearchHit; flatIndex: number }[]>()
    let flatIndex = 0
    for (const hit of results) {
      const list = groups.get(hit.entity_type) ?? []
      list.push({ item: hit, flatIndex })
      flatIndex += 1
      groups.set(hit.entity_type, list)
    }
    return [...groups.entries()]
  }, [results])

  function selectResult(href: string) {
    setQuery('')
    setResults([])
    setActiveIndex(-1)
    onClose()
    navigate(href)
  }

  function handleKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (results.length === 0) return
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      setActiveIndex((idx) => (idx + 1) % results.length)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setActiveIndex((idx) => (idx <= 0 ? results.length - 1 : idx - 1))
    } else if (event.key === 'Enter' && activeIndex >= 0 && results[activeIndex]) {
      event.preventDefault()
      selectResult(results[activeIndex].href)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          className="search-modal-backdrop"
          role="dialog"
          aria-modal="true"
          aria-label="Global community search"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: DURATION.fast }}
          onClick={onClose}
        >
          <motion.div
            ref={dialogRef}
            data-glass=""
            data-glass-refract="strong"
            className="search-modal"
            initial={{ opacity: 0, y: -12, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -8, scale: 0.98 }}
            transition={{ duration: DURATION.med, ease: EASE_SMOOTH }}
            onClick={(event) => event.stopPropagation()}
          >
            <div className="search-modal-head">
              <label className="sr-only" htmlFor="global-search-input">
                Search members, projects, events, and learning resources
              </label>
              <input
                ref={inputRef}
                id="global-search-input"
                type="search"
                role="combobox"
                aria-expanded={results.length > 0}
                aria-controls="global-search-listbox"
                aria-activedescendant={activeIndex >= 0 ? `global-search-opt-${activeIndex}` : undefined}
                className="search-modal-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={handleKeyDown}
                placeholder="Search members, projects, hackathons, DSA…"
              />
              <button type="button" className="button button-ghost button-sm" aria-label="Close search" onClick={onClose}>
                Esc
              </button>
            </div>

            <div className="search-modal-body" id="global-search-listbox" role="listbox" aria-label="Search results">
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

              {!isLoading && grouped.map(([type, entries]) => (
                <div key={type} className="search-modal-group" role="group" aria-labelledby={`search-grp-${type}`}>
                  <span id={`search-grp-${type}`} className="search-modal-group-title">{GROUP_LABELS[type]}</span>
                  {entries.map(({ item, flatIndex }) => (
                    <button
                      key={`${item.entity_type}-${item.entity_id}`}
                      id={`global-search-opt-${flatIndex}`}
                      type="button"
                      role="option"
                      aria-selected={flatIndex === activeIndex}
                      className="search-modal-item"
                      style={
                        flatIndex === activeIndex
                          ? { background: 'rgba(56, 189, 248, 0.14)', borderColor: 'var(--glass-border-highlight)' }
                          : undefined
                      }
                      onMouseEnter={() => setActiveIndex(flatIndex)}
                      onClick={() => selectResult(item.href)}
                    >
                      <b>{item.title}</b>
                      <span>{item.subtitle}</span>
                    </button>
                  ))}
                </div>
              ))}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
