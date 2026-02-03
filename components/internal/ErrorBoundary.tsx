"use client"

import React from "react"

interface ErrorBoundaryProps {
  children: React.ReactNode
  label?: string
}

interface ErrorBoundaryState {
  hasError: boolean
  error: Error | null
}

/**
 * ErrorBoundary — catches runtime errors in DEV tooling and prevents /therapy crash.
 * If an error occurs, it shows a small error card instead of crashing the entire page.
 */
export class ErrorBoundary extends React.Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props)
    this.state = { hasError: false, error: null }
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[DEV_TOOLING_ERROR]", {
      label: this.props.label ?? "Unknown",
      error: error.message,
      stack: error.stack,
      componentStack: info.componentStack,
    })
  }

  handleReload = () => {
    window.location.reload()
  }

  handleDismiss = () => {
    this.setState({ hasError: false, error: null })
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          className="fixed bottom-20 right-4 z-[99999] max-w-sm p-4 bg-red-900/95 border border-red-500/50 rounded-lg shadow-xl backdrop-blur"
          style={{ zIndex: 99999 }}
        >
          <div className="flex items-start gap-3">
            <div className="flex-shrink-0 w-8 h-8 rounded-full bg-red-500/20 flex items-center justify-center">
              <span className="text-red-400 text-lg">!</span>
            </div>
            <div className="flex-1 min-w-0">
              <h3 className="text-sm font-semibold text-red-200">DEV TOOLING ERROR</h3>
              <p className="text-xs text-red-300 mt-1">{this.props.label ?? "Component"}</p>
              <p className="text-xs text-red-400/80 mt-2 font-mono truncate">
                {this.state.error?.message ?? "Unknown error"}
              </p>
              <div className="flex gap-2 mt-3">
                <button
                  onClick={this.handleReload}
                  className="px-3 py-1 text-xs bg-red-500/30 hover:bg-red-500/50 text-red-100 rounded transition-colors"
                >
                  Reload
                </button>
                <button
                  onClick={this.handleDismiss}
                  className="px-3 py-1 text-xs bg-neutral-700/50 hover:bg-neutral-700/70 text-neutral-300 rounded transition-colors"
                >
                  Dismiss
                </button>
              </div>
            </div>
          </div>
        </div>
      )
    }

    return this.props.children
  }
}

export default ErrorBoundary
