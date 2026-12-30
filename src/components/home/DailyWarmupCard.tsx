import { useState } from 'react'
import { Link } from 'react-router-dom'
import {
  WARMUP_QUESTIONS,
  getDailyWarmupIndex,
  getTodayKey,
} from '../../data/warmupQuestions'

type WarmupState = {
  streak: number
  lastSolvedDate: string
  answeredDate: string
  selectedIndex: number | null
}

const STORAGE_KEY = 'nextwave_warmup_v1'

function readWarmupState(): WarmupState {
  const empty: WarmupState = {
    streak: 0,
    lastSolvedDate: '',
    answeredDate: '',
    selectedIndex: null,
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return empty
    const parsed = JSON.parse(raw) as Partial<WarmupState>
    return {
      streak: typeof parsed.streak === 'number' && parsed.streak >= 0 ? parsed.streak : 0,
      lastSolvedDate: typeof parsed.lastSolvedDate === 'string' ? parsed.lastSolvedDate : '',
      answeredDate: typeof parsed.answeredDate === 'string' ? parsed.answeredDate : '',
      selectedIndex: typeof parsed.selectedIndex === 'number' ? parsed.selectedIndex : null,
    }
  } catch {
    return empty
  }
}

function getYesterdayKey(): string {
  const d = new Date()
  d.setUTCDate(d.getUTCDate() - 1)
  return d.toISOString().slice(0, 10)
}

export default function DailyWarmupCard() {
  const today = getTodayKey()
  const baseIdx = getDailyWarmupIndex()
  const [offset, setOffset] = useState(0)
  const [saved, setSaved] = useState<WarmupState>(readWarmupState)
  const [practiceChoice, setPracticeChoice] = useState<number | null>(null)

  const questionIndex = (baseIdx + offset) % WARMUP_QUESTIONS.length
  const question = WARMUP_QUESTIONS[questionIndex]
  const isDaily = offset === 0
  const selected = isDaily && saved.answeredDate === today ? saved.selectedIndex : practiceChoice
  const isAnswered = selected !== null
  const isCorrect = isAnswered && selected === question.correctIndex

  function handleAnswer(optionIndex: number) {
    if (isAnswered) return
    if (isDaily) {
      const correct = optionIndex === question.correctIndex
      const yesterday = getYesterdayKey()
      const nextStreak = correct
        ? saved.lastSolvedDate === today
          ? saved.streak
          : saved.lastSolvedDate === yesterday
            ? saved.streak + 1
            : 1
        : saved.streak
      const nextState: WarmupState = {
        streak: nextStreak,
        lastSolvedDate: correct ? today : saved.lastSolvedDate,
        answeredDate: today,
        selectedIndex: optionIndex,
      }
      setSaved(nextState)
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(nextState))
      } catch {
        // Ignore storage quota / privacy mode errors
      }
    } else {
      setPracticeChoice(optionIndex)
    }
  }

  function handleNext() {
    setPracticeChoice(null)
    setOffset((curr) => (curr + 1) % WARMUP_QUESTIONS.length)
  }

  return (
    <aside data-glass="" data-glass-tilt="" className="warmup-card" aria-label="Daily builder warmup">
      <div className="warmup-head" style={{ flexWrap: 'wrap', rowGap: 8 }}>
        <div>
          <span className="eyebrow" style={{ marginBottom: 4 }}>
            Daily builder warmup · {question.topic}
          </span>
          <h3 style={{ fontSize: 17.5, margin: 0 }}>
            {isDaily ? 'Today’s quick check' : `Practice #${questionIndex + 1}`}
          </h3>
        </div>
        <span className="streak-pill" title="Daily correct streak (stored on this device)">
          Streak: {saved.streak}
        </span>
      </div>

      <p className="warmup-prompt">{question.prompt}</p>

      <div className="warmup-options" role="group" aria-label="Answer options">
        {question.options.map((opt, idx) => {
          let stateClass = ''
          if (isAnswered) {
            if (idx === question.correctIndex) stateClass = 'correct'
            else if (idx === selected) stateClass = 'wrong'
          }
          return (
            <button
              key={opt}
              type="button"
              disabled={isAnswered}
              className={`warmup-option ${stateClass}`}
              onClick={() => handleAnswer(idx)}
            >
              <span className="warmup-key">{String.fromCharCode(65 + idx)}</span>
              <span>{opt}</span>
            </button>
          )
        })}
      </div>

      {isAnswered && (
        <div className={`warmup-feedback ${isCorrect ? 'ok' : 'miss'}`} role="status">
          <strong>{isCorrect ? 'Spot on!' : 'Close — good try.'}</strong>{' '}
          {question.explanation}
        </div>
      )}

      <div className="warmup-foot">
        <button type="button" data-glass="" className="nw-glass-btn nw-glass-btn-ghost nw-glass-btn-sm" onClick={handleNext}>
          Try another →
        </button>
        <Link to="/learn" className="text-link" style={{ fontSize: 12.5 }}>
          Open DSA &amp; guides →
        </Link>
      </div>
    </aside>
  )
}
