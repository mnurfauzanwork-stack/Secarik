import { Component, type ErrorInfo, type ReactNode } from 'react';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Unhandled UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen flex items-center justify-center px-6 py-16">
          <div className="paper-sheet max-w-md w-full p-8 rounded-2xl border border-[#ded6c9] text-center space-y-4">
            <h1 className="text-2xl font-medium text-[#23201c]">
              Terjadi kendala pada halaman
            </h1>
            <p className="text-sm leading-relaxed text-[#635b51]">
              Maaf, ada sesuatu yang tidak berjalan semestinya. Coba muat ulang halaman ini.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="px-5 py-2.5 text-sm font-medium rounded-lg bg-[#1f3a52] text-[#fffdf8] hover:bg-[#172d40] transition-colors cursor-pointer"
            >
              Muat Ulang
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
