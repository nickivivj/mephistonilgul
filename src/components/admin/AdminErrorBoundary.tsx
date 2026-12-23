import { Component, type ErrorInfo, type ReactNode } from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface AdminErrorBoundaryProps {
  children: ReactNode;
  sectionName?: string;
}

interface AdminErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class AdminErrorBoundary extends Component<
  AdminErrorBoundaryProps,
  AdminErrorBoundaryState
> {
  state: AdminErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): AdminErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error?.message || 'Đã xảy ra lỗi không xác định khi hiển thị mục này.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('[AdminErrorBoundary]', this.props.sectionName ?? 'Admin', error, info);
  }

  handleRetry = () => {
    this.setState({ hasError: false, errorMessage: '' });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-8 max-w-xl rounded-xl border border-red-200 bg-white p-6 text-slate-800 shadow-sm">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-red-50 text-red-600">
              <AlertTriangle className="h-5 w-5" />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-base font-semibold text-slate-900">
                Không thể hiển thị {this.props.sectionName || 'mục quản trị này'}
              </h3>
              <p className="mt-1 break-words rounded-md bg-red-50/70 px-3 py-2 font-mono text-xs text-red-700">
                {this.state.errorMessage}
              </p>
              <p className="mt-2 text-xs text-slate-500">
                Bạn có thể bấm thử tải lại mục này hoặc chuyển sang tab khác mà không mất phiên đăng nhập.
              </p>
              <button
                type="button"
                onClick={this.handleRetry}
                className="mt-4 inline-flex items-center gap-1.5 rounded-lg bg-[#2271b1] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#135e96]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Thử tải lại
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
