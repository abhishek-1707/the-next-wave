import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { DURATION, EASE_SMOOTH } from '../motion/presets'

export type ToastTone = 'info' | 'success' | 'error'

type ToastEntry = {
  id: number
  message: string
  tone: ToastTone
}

type ToastContextValue = {
  pushToast: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

let nextToastId = 1

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastEntry[]>([])

  const dismiss = useCallback((id: number) => {
    setToasts((prev) => prev.filter((item) => item.id !== id))
  }, [])

  const pushToast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = nextToastId++
    setToasts((prev) => [...prev.slice(-3), { id, message, tone }])
    window.setTimeout(() => dismiss(id), 3600)
  }, [dismiss])

  const value = useMemo(() => ({ pushToast }), [pushToast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="nw-toast-stack" aria-live="polite" aria-relevant="additions">
        <AnimatePresence>
          {toasts.map((item) => (
            <motion.div
              key={item.id}
              data-glass=""
              role={item.tone === 'error' ? 'alert' : 'status'}
              className={`nw-toast nw-glass-toast nw-toast-${item.tone}`}
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, x: 24, scale: 0.96 }}
              transition={{ duration: DURATION.med, ease: EASE_SMOOTH }}
            >
              <span>{item.message}</span>
              <button
                type="button"
                className="nw-toast-close"
                aria-label="Dismiss notification"
                onClick={() => dismiss(item.id)}
              >
                ×
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
      </div>
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const ctx = useContext(ToastContext)
  if (!ctx) {
    return { pushToast: () => undefined }
  }
  return ctx
}
