import { Component, type ErrorInfo, type ReactNode } from 'react'

type ErrorBoundaryProps = {
  children: ReactNode
}

type ErrorBoundaryState = {
  hasError: boolean
  message: string
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = {
    hasError: false,
    message: '',
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || 'An unexpected error occurred.',
    }
  }

  componentDidCatch(_error: Error, _info: ErrorInfo) {
    // Future hook: forward error details to Sentry or structured logger when configured.
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children
    }

    return (
      <section className="page-shell wrap" style={{ display: 'grid', placeItems: 'center', minHeight: '60vh' }}>
        <div className="state-box state-box-error" role="alert" style={{ maxWidth: 520, width: '100%' }}>
          <h2>Something went wrong</h2>
          <p>{this.state.message}</p>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', justifyContent: 'center', marginTop: 8 }}>
            <button
              type="button"
              className="button button-primary button-sm"
              onClick={() => window.location.reload()}
            >
              Reload page
            </button>
            <a href="/" className="button button-secondary button-sm">
              Back to home
            </a>
          </div>
        </div>
      </section>
    )
  }
}
