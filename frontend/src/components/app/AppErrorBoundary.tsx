import type { ErrorInfo, ReactNode } from "react";
import { AlertTriangle, RefreshCcw } from "lucide-react";
import { Component } from "react";

import { Button } from "../ui/Button";

type AppErrorBoundaryProps = {
  children: ReactNode;
};

type AppErrorBoundaryState = {
  hasError: boolean;
};

export class AppErrorBoundary extends Component<
  AppErrorBoundaryProps,
  AppErrorBoundaryState
> {
  state: AppErrorBoundaryState = {
    hasError: false
  };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(_error: Error, _errorInfo: ErrorInfo) {}

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50 px-6 py-12">
        <div className="w-full max-w-xl rounded-[32px] border border-slate-200 bg-white p-8 text-center shadow-card">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-50 text-red-500">
            <AlertTriangle className="h-7 w-7" />
          </div>
          <p className="mt-6 text-sm font-semibold uppercase tracking-[0.24em] text-primary">
            Something went wrong
          </p>
          <h1 className="mt-3 text-3xl font-black text-slate-950">
            BorrowBox hit an unexpected screen error.
          </h1>
          <p className="mt-4 text-sm leading-7 text-slate-600">
            Refresh the page to try again. If this keeps happening, sign in again or return to the
            homepage and continue from there.
          </p>

          <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:justify-center">
            <Button
              onClick={() => window.location.reload()}
              leadingIcon={<RefreshCcw className="h-4 w-4" />}
            >
              Refresh page
            </Button>
            <Button variant="outline" onClick={() => window.location.assign("/")}>
              Go to homepage
            </Button>
          </div>
        </div>
      </div>
    );
  }
}
