import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';

interface Props {
  children: React.ReactNode;
  /** When this value changes (e.g. the route), a shown error is cleared. */
  resetKey?: unknown;
}

interface State {
  error: Error | null;
}

/**
 * Catches render errors (including a lazily loaded chunk that fails to
 * download) so one broken page does not blank the whole app.
 */
export class ErrorBoundary extends React.Component<Props, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidUpdate(prev: Props) {
    if (this.state.error && prev.resetKey !== this.props.resetKey) this.setState({ error: null });
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.warn('Page error caught by ErrorBoundary:', error, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const chunkFailed = /Failed to fetch dynamically imported module|Loading chunk/i.test(this.state.error.message);
    return (
      <div role="alert" className="mx-auto flex max-w-lg flex-col items-center px-4 py-20 text-center">
        <AlertTriangle className="h-10 w-10 text-danger" aria-hidden="true" />
        <h1 className="mt-4 text-xl font-bold text-fg">This page could not be displayed</h1>
        <p className="mt-2 text-sm text-fg-secondary">
          {chunkFailed
            ? 'Part of the app could not be downloaded. Check your connection and reload.'
            : 'Something went wrong while showing this page.'}
        </p>
        <button
          type="button"
          onClick={() => (chunkFailed ? window.location.reload() : this.setState({ error: null }))}
          className="mt-6 inline-flex h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-semibold text-primary-fg hover:bg-primary-hover"
        >
          <RefreshCw className="h-4 w-4" aria-hidden="true" /> {chunkFailed ? 'Reload' : 'Try again'}
        </button>
      </div>
    );
  }
}
