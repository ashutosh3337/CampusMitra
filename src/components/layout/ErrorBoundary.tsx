import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';
import { Button } from '../ui/button';

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

/**
 * Top-level React error boundary that catches unexpected runtime or Firestore
 * permission exceptions and renders a clean recovery card instead of a blank screen.
 */
export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: unknown): ErrorBoundaryState {
    const rawMessage = error instanceof Error ? error.message : 'An unexpected error occurred.';
    let friendly = 'Something went wrong while loading this workspace view.';
    if (rawMessage.includes('Missing or insufficient permissions')) {
      friendly = 'You do not have permission to access this campus resource.';
    } else if (rawMessage.includes('Quota exceeded')) {
      friendly = 'Daily database quota has been reached. Please try again tomorrow.';
    }
    return { hasError: true, message: friendly };
  }

  componentDidCatch(error: unknown): void {
    console.error('CampusMitra ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center bg-[#F6F8FB] dark:bg-[#070B14] px-4">
          <div
            role="alert"
            className="max-w-md w-full rounded-2xl border border-slate-900/[0.08] dark:border-white/[0.1] bg-white dark:bg-[#0D1324] p-7 text-center shadow-sm"
          >
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/10 text-amber-600 dark:text-amber-400">
              <AlertTriangle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 text-lg font-bold text-slate-900 dark:text-slate-100">
              Unable to render view
            </h1>
            <p className="mt-2 text-sm text-slate-600 dark:text-slate-400">
              {this.state.message}
            </p>
            <Button
              variant="primary"
              className="mt-5"
              onClick={() => {
                this.setState({ hasError: false, message: '' });
                window.location.href = '/';
              }}
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Return to CampusMitra
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
