import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react';

interface ReaderErrorBoundaryProps {
  children: ReactNode;
}

interface ReaderErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ReaderErrorBoundary extends Component<
  ReaderErrorBoundaryProps,
  ReaderErrorBoundaryState
> {
  state: ReaderErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ReaderErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Đã xảy ra lỗi không xác định khi mở sách.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[ReaderErrorBoundary]', error, info.componentStack);
  }

  handleReset = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-[100dvh] flex-col items-center justify-center bg-[#1A1511] px-6 text-center text-[#EFE5D1]">
          <div className="max-w-md border border-[#C6A468]/45 bg-[#241C16] p-8 shadow-2xl">
            <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#C6A468]/40 bg-[#C6A468]/10 text-[#DFBE7E]">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <h1 className="font-display text-3xl font-semibold text-[#F6EDD8]">
              Không thể mở trang sách
            </h1>
            <p className="mt-2 font-sans text-xs leading-relaxed text-[#C9B99F]">
              {this.state.errorMessage}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C6A468]/60 bg-[#C6A468] px-4 py-2 text-xs font-semibold text-[#1A130D] transition hover:bg-[#D5B67A]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Thử mở lại
              </button>
              <Link
                to="/"
                onClick={this.handleReset}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#C6A468]/45 px-4 py-2 text-xs font-medium text-[#EFE5D1] transition hover:bg-white/5"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Quay về Thư viện
              </Link>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
