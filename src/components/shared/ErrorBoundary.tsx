import { Component, type ErrorInfo, type ReactNode } from 'react'
import { TOUCH_TARGET } from './touchTarget'

interface ErrorBoundaryProps {
  children: ReactNode
  /** When this value changes (e.g. the route path) a shown error is cleared. */
  resetKey?: string
}

interface ErrorBoundaryState {
  failed: boolean
  /** Last resetKey seen; lets getDerivedStateFromProps clear the error when it changes. */
  key: string | undefined
}

const BUTTON =
  `rounded-lg border border-[var(--hairline)] px-3 py-1.5 text-sm font-medium text-[var(--ink)] transition-colors duration-150 ease-out hover:text-[var(--emerald-500)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--emerald-500)] ${TOUCH_TARGET}`

/**
 * An uncaught render error used to mean a blank white screen. This shows a recoverable state instead.
 * Fixed copy only: never render the error text (it can leak schema or data detail). The failure is
 * recorded locally in the console; remote crash reporting is a separate decision (needs an external service).
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { failed: false, key: this.props.resetKey }

  static getDerivedStateFromError(): Partial<ErrorBoundaryState> {
    return { failed: true }
  }

  static getDerivedStateFromProps(props: ErrorBoundaryProps, state: ErrorBoundaryState): Partial<ErrorBoundaryState> | null {
    return props.resetKey !== state.key ? { key: props.resetKey, failed: false } : null
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ErrorBoundary]', error, info.componentStack)
  }

  render() {
    if (!this.state.failed) return this.props.children
    return (
      <div
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- live error region, no native tag equivalent
        role="alert"
        className="mx-auto flex max-w-md flex-col items-center gap-4 px-4 py-16 text-center"
      >
        <p className="text-base font-bold text-[var(--ink)]">Something went wrong on this screen.</p>
        <p className="text-sm text-[var(--body)]">Your saved data is not changed by this error. Try again, or reload the page.</p>
        <div className="flex flex-wrap justify-center gap-2">
          <button type="button" className={BUTTON} onClick={() => this.setState({ failed: false })}>
            Try again
          </button>
          <button type="button" className={BUTTON} onClick={() => window.location.reload()}>
            Reload page
          </button>
        </div>
      </div>
    )
  }
}
