import React from 'react';
import { AlertTriangle, RefreshCw } from 'lucide-react';
import { Button } from './Button';

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, errorMessage: '' };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'An unexpected interface error occurred.',
    };
  }

  override componentDidCatch(error: Error, info: React.ErrorInfo): void {
    console.error('[UI ErrorBoundary]', error, info.componentStack);
  }

  override render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-[#dff4f7] text-[#0f3d46] flex items-center justify-center p-4">
          <div className="max-w-md w-full rounded-2xl bg-[#f7feff] border border-[#c5e8ee] p-6 sm:p-8 text-center shadow-sm space-y-4">
            <div className="mx-auto w-12 h-12 rounded-full bg-[#fef3c7] text-[#92400e] flex items-center justify-center">
              <AlertTriangle className="w-6 h-6" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-lg font-bold text-[#0f3d46]">Something went wrong</h1>
              <p className="mt-1 text-sm text-[#4b747d]">
                {this.state.errorMessage}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-2">
              <Button
                variant="turquoise"
                onClick={() => {
                  this.setState({ hasError: false, errorMessage: '' });
                  window.location.href = '/';
                }}
              >
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
                Return to Calendar
              </Button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
