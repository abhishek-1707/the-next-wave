import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import BrandLogo from '../../components/layout/BrandLogo'
import { COMMUNITY } from '../../data'
import { supabase } from '../../lib/supabase'
import { getBackendErrorMessage } from '../../lib/errorMessage'

export type AuthMode = 'sign-in' | 'sign-up' | 'forgot-password' | 'update-password'

type AuthPanelProps = {
  initialMode?: AuthMode
}

export default function AuthPanel({ initialMode = 'sign-in' }: AuthPanelProps) {
  const navigate = useNavigate()
  const [mode, setMode] = useState<AuthMode>(initialMode)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [canResendConfirmation, setCanResendConfirmation] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const redirectTimerRef = useRef<number | null>(null)

  useEffect(() => {
    return () => {
      if (redirectTimerRef.current !== null) {
        window.clearTimeout(redirectTimerRef.current)
      }
    }
  }, [])

  function switchMode(next: AuthMode) {
    setMode(next)
    setError('')
    setMessage('')
    setCanResendConfirmation(false)
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!supabase) return

    setIsSubmitting(true)
    setMessage('')
    setError('')
    setCanResendConfirmation(false)

    try {
      if (mode === 'sign-up') {
        const { data, error: signUpError } = await supabase.auth.signUp({
          email: email.trim(),
          password,
          options: { emailRedirectTo: `${window.location.origin}/app/home` },
        })
        if (signUpError) throw signUpError
        if (data.session) {
          navigate('/app/home')
        } else {
          setMessage('Account created. Confirm your email from your inbox, then sign in.')
          setMode('sign-in')
        }
      } else if (mode === 'forgot-password') {
        const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
          redirectTo: `${window.location.origin}/reset-password`,
        })
        if (resetError) throw resetError
        setMessage('If an account exists for that email, a password reset link has been sent.')
      } else if (mode === 'update-password') {
        if (password !== confirmPassword) {
          setError('Passwords do not match.')
          return
        }
        const { error: updateError } = await supabase.auth.updateUser({ password })
        if (updateError) throw updateError
        setMessage('Password updated successfully.')
        redirectTimerRef.current = window.setTimeout(() => navigate('/app/home'), 900)
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
        if (signInError) {
          if (/email not confirmed/i.test(signInError.message)) {
            setCanResendConfirmation(true)
            setError('Confirm your email before signing in. Use the link in your inbox or request a new one below.')
            return
          }
          throw signInError
        }
        navigate('/app/home')
      }
    } catch (caught) {
      const errorMessage = getBackendErrorMessage(caught, 'Something went wrong. Please try again.')
      if (mode === 'sign-up' && /email rate limit exceeded/i.test(errorMessage)) {
        setError('Too many signup attempts right now. Please wait a few minutes and try again.')
      } else if (mode === 'sign-up' && /user already registered/i.test(errorMessage)) {
        setMode('sign-in')
        setError('An account with this email already exists. Sign in with your password.')
      } else {
        setError(errorMessage)
      }
    } finally {
      setIsSubmitting(false)
    }
  }

  async function resendConfirmation() {
    if (!supabase) return
    if (!email.trim()) {
      setError('Enter your email address first.')
      return
    }
    setIsSubmitting(true)
    setError('')
    setMessage('')
    try {
      const { error: resendError } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
        options: { emailRedirectTo: `${window.location.origin}/app/home` },
      })
      if (resendError) throw resendError
      setMessage('A new confirmation link was sent. Check your inbox and spam folder.')
      setCanResendConfirmation(false)
    } catch (caught) {
      setError(getBackendErrorMessage(caught, 'Could not resend the confirmation email.'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const heading =
    mode === 'sign-up'
      ? 'Join The Next Wave.'
      : mode === 'forgot-password'
        ? 'Reset your password.'
        : mode === 'update-password'
          ? 'Choose a new password.'
          : 'Welcome back.'

  const intro =
    mode === 'sign-up'
      ? 'Create your member account to publish your profile, share projects, and collaborate with the community.'
      : mode === 'forgot-password'
        ? 'Enter your account email and we will send you a secure reset link.'
        : mode === 'update-password'
          ? 'Enter a new password (at least 8 characters) to finish recovering your account.'
          : 'Sign in to continue to The Next Wave community.'

  return (
    <section className="page-shell" style={{ paddingBlock: 24 }}>
      <div data-glass="" data-glass-refract="soft" className="auth-split">
        <div className="auth-visual-panel">
          <div style={{ position: 'relative', zIndex: 2 }}>
            <Link to="/" aria-label="The Next Wave home">
              <BrandLogo variant="compact" />
            </Link>
          </div>

          <div className="auth-code-motif" aria-hidden="true">
            <div className="auth-code-line"><span>01</span> <em>const</em> wave = <strong>createCollective</strong>()</div>
            <div className="auth-code-line"><span>02</span> <em>await</em> wave.<strong>learn</strong>(&apos;fundamentals&apos;)</div>
            <div className="auth-code-line"><span>03</span> <em>return</em> wave.<strong>build</strong>({`{ open: true }`})</div>
            <div className="auth-code-line auth-code-dim"><span>//</span> connect · ship · grow</div>
          </div>

          <div style={{ position: 'relative', zIndex: 2, display: 'grid', gap: 10 }}>
            <span className="eyebrow" style={{ margin: 0 }}>{COMMUNITY.tagline}</span>
            <p style={{ margin: 0, color: 'var(--text-secondary)', fontSize: 14, maxWidth: '40ch' }}>
              Publish your portfolio, join active build teams, RSVP to hackathons, and connect with mentors across engineering and design.
            </p>
          </div>
        </div>

        <div className="auth-form-panel">
          <h1 style={{ fontSize: 'clamp(1.75rem, 3vw, 2.2rem)', marginBottom: 8 }}>{heading}</h1>
          <p className="auth-intro">{intro}</p>

          {supabase ? (
            <form className="auth-form" onSubmit={submit}>
              {mode !== 'update-password' && (
                <label className="field-label">
                  Email address
                  <input
                    className="field-input"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                  />
                </label>
              )}

              {mode !== 'forgot-password' && (
                <div className="field-label">
                  <div className="field-label-row">
                    <label htmlFor="auth-password">
                      {mode === 'update-password' ? 'New password' : 'Password'}
                    </label>
                    {mode === 'sign-in' && (
                      <button type="button" className="auth-link-btn" style={{ fontSize: 12 }} onClick={() => switchMode('forgot-password')}>
                        Forgot password?
                      </button>
                    )}
                  </div>
                  <input
                    id="auth-password"
                    className="field-input"
                    type="password"
                    autoComplete={mode === 'sign-in' ? 'current-password' : 'new-password'}
                    required
                    minLength={8}
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    placeholder="At least 8 characters"
                  />
                </div>
              )}

              {mode === 'update-password' && (
                <label className="field-label">
                  Confirm new password
                  <input
                    className="field-input"
                    type="password"
                    autoComplete="new-password"
                    required
                    minLength={8}
                    value={confirmPassword}
                    onChange={(event) => setConfirmPassword(event.target.value)}
                    placeholder="Repeat your new password"
                  />
                </label>
              )}

              {error && <p className="alert alert-error" role="alert">{error}</p>}
              {message && <p className="alert alert-success" role="status">{message}</p>}

              {canResendConfirmation && (
                <button
                  type="button"
                  className="auth-link-btn"
                  disabled={isSubmitting}
                  onClick={() => { void resendConfirmation() }}
                >
                  Resend confirmation email →
                </button>
              )}

              <button className="button button-primary" type="submit" disabled={isSubmitting} style={{ width: '100%' }}>
                {isSubmitting
                  ? 'Please wait…'
                  : mode === 'sign-up'
                    ? 'Create account →'
                    : mode === 'forgot-password'
                      ? 'Send reset link →'
                      : mode === 'update-password'
                        ? 'Update password →'
                        : 'Sign in →'}
              </button>
            </form>
          ) : (
            <div className="auth-setup-note">
              <h2>One setup step first</h2>
              <p style={{ marginBottom: 8 }}>
                Connect a Supabase project by adding <code>VITE_SUPABASE_URL</code> and{' '}
                <code>VITE_SUPABASE_PUBLISHABLE_KEY</code> to <code>.env.local</code>.
              </p>
              <a
                href="https://supabase.com/docs/guides/getting-started/quickstarts/reactjs"
                target="_blank"
                rel="noreferrer"
                className="text-link"
                style={{ fontSize: 13 }}
              >
                Supabase React setup guide ↗
              </a>
            </div>
          )}

          {supabase && mode !== 'update-password' && (
            <p className="auth-switch">
              {mode === 'sign-in' ? (
                <>
                  New to The Next Wave?{' '}
                  <button type="button" className="auth-link-btn" onClick={() => switchMode('sign-up')}>
                    Create an account
                  </button>
                </>
              ) : (
                <>
                  Already have an account?{' '}
                  <button type="button" className="auth-link-btn" onClick={() => switchMode('sign-in')}>
                    Sign in
                  </button>
                </>
              )}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}
