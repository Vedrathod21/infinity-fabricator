import { Component } from 'react';
import type { ErrorInfo, ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export default class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('UI boundary caught error:', error.message, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="cd-card flex min-h-[260px] flex-col items-center justify-center p-8 text-center"
        >
          <p
            className="text-xl font-semibold text-[#F4F3EF]"
            style={{ fontFamily: 'var(--cd-heading)' }}
          >
            {this.props.fallbackTitle ?? 'Something interrupted this view'}
          </p>
          <p className="mt-2 max-w-md text-xs leading-relaxed text-[#929CAB]">
            Your saved designs remain safe. Try resetting this panel to continue working.
          </p>
          <button
            type="button"
            onClick={() => this.setState({ hasError: false })}
            className="cd-btn-metallic mt-4 rounded-[12px] px-4 py-2 text-xs font-semibold"
          >
            Reload View
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
