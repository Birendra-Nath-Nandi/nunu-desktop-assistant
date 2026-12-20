import { Component, type ReactNode } from 'react'
import { Button } from './ui/Button'
import '../styles/error-boundary.css'

export class ErrorBoundary extends Component<{ children: ReactNode }, { hasError: boolean }> {
  state = { hasError: false }

  static getDerivedStateFromError(): { hasError: boolean } {
    return { hasError: true }
  }

  componentDidCatch(): void {
    console.error('Nunu renderer error')
  }

  render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="error-boundary" role="alert">
          <div className="error-boundary__mark" aria-hidden="true" />
          <h1 className="error-boundary__title">Nunu hit a snag.</h1>
          <p className="error-boundary__message">
            The interface crashed. Your data is safe. Reload to restart the HUD.
          </p>
          <Button variant="primary" size="md" onClick={() => window.location.reload()}>
            Reload Nunu
          </Button>
        </div>
      )
    }
    return this.props.children
  }
}
