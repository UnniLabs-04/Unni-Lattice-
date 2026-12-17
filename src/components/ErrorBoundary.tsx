import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { LatticeMark } from '@/components/brand/Logo';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  error: Error | null;
}

/**
 * Last-resort guard around the router. A render error must never leave the user
 * with a white screen and no way back to their (persisted) data.
 */
export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { error: null };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    console.error('LATTICE crashed while rendering', error, info.componentStack);
  }

  private reset = (): void => {
    this.setState({ error: null });
  };

  render(): ReactNode {
    const { error } = this.state;
    if (!error) return this.props.children;

    return (
      <div className="flex min-h-dvh items-center justify-center bg-canvas p-6">
        <div className="w-full max-w-md rounded-xl border border-line bg-surface p-6 text-center shadow-float">
          <div className="mx-auto mb-4 flex h-11 w-11 items-center justify-center rounded-lg border border-danger/30 bg-danger/10 text-danger">
            <AlertTriangle size={20} aria-hidden />
          </div>
          <LatticeMark size={28} className="mx-auto mb-4 opacity-60" />
          <h1 className="text-lg font-semibold text-ink">Something went wrong</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted">
            LATTICE hit an unexpected error. Your data is stored locally and has not been affected.
          </p>
          <pre className="mt-4 max-h-32 overflow-auto rounded-lg border border-line bg-canvas px-3 py-2 text-left text-[11px] leading-relaxed text-faint">
            {error.message}
          </pre>
          <div className="mt-5 flex justify-center gap-2">
            <Button variant="secondary" onClick={this.reset}>
              <RotateCcw size={14} /> Try again
            </Button>
            <Button variant="primary" onClick={() => window.location.assign('/')}>
              Reload workspace
            </Button>
          </div>
        </div>
      </div>
    );
  }
}