import { Component, type ReactNode } from 'react';

/** Shows `fallback` instead of a blank page if something below fails to load or render. */
export class ErrorBoundary extends Component<{ fallback: (error: Error, retry: () => void) => ReactNode; children: ReactNode }, { error: Error | null }> {
  state: { error: Error | null } = { error: null };

  static getDerivedStateFromError(error: Error) {
    return { error };
  }

  retry = () => this.setState({ error: null });

  render() {
    return this.state.error ? this.props.fallback(this.state.error, this.retry) : this.props.children;
  }
}

/** The message a failed load shows, with a way to try again. */
export function LoadFailed({ what, retry }: { what: string; retry: () => void }) {
  return (
    <div className="load-failed" role="alert">
      <p>We couldn’t load {what} just now.</p>
      <button type="button" className="btn sm" onClick={retry}>
        Try again
      </button>
    </div>
  );
}
