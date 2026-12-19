import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    message: '',
  };

  public static getDerivedStateFromError(error: Error): State {
    let displayMessage = 'অ্যাপ্লিকেশনটি লোড করতে সমস্যা হয়েছে। অনুগ্রহ করে পৃষ্ঠাটি পুনরায় চালু করুন।';
    try {
      const parsed = JSON.parse(error.message) as { error?: string };
      if (parsed.error?.includes('Missing or insufficient permissions')) {
        displayMessage =
          'এই তথ্যটি দেখার বা পরিবর্তন করার অনুমতি নেই। অনুগ্রহ করে সঠিক অ্যাকাউন্ট দিয়ে লগইন করুন।';
      } else if (parsed.error?.includes('Quota exceeded')) {
        displayMessage =
          'আজকের ডেটাবেস ব্যবহারের সীমা শেষ হয়েছে। অনুগ্রহ করে আগামীকাল আবার চেষ্টা করুন।';
      }
    } catch {
      // Non-JSON error message, keep friendly Bengali fallback
    }
    return { hasError: true, message: displayMessage };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error('Uncaught error:', error, errorInfo);
  }

  private handleReload = () => {
    this.setState({ hasError: false, message: '' });
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-paper flex items-center justify-center p-6">
          <div className="max-w-md w-full bg-surface border border-line rounded-xl p-8 text-center">
            <AlertTriangle className="w-8 h-8 text-status-pending mx-auto mb-4" aria-hidden="true" />
            <h2 className="font-display text-xl font-semibold text-indigo-deep mb-2">
              সাময়িক ত্রুটি দেখা দিয়েছে
            </h2>
            <p className="text-sm text-ink-muted leading-relaxed mb-6">
              {this.state.message}
            </p>
            <button
              type="button"
              onClick={this.handleReload}
              className="inline-flex items-center gap-2 px-5 py-2.5 bg-indigo-deep text-white text-sm font-semibold rounded-lg hover:bg-indigo-mid transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              আবার চেষ্টা করুন
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
