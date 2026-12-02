import { Component, type ErrorInfo, type ReactNode } from 'react';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  errorMessage: string;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = {
    hasError: false,
    errorMessage: '',
  };

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      errorMessage: error.message || 'Beklenmeyen bir hata oluştu.',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Application ErrorBoundary caught:', error, info);
  }

  private getFriendlyMessage(): string {
    const raw = this.state.errorMessage;
    if (raw.includes('Quota exceeded')) {
      return 'Günlük ücretsiz Firebase okuma/yazma kotası doldu. Kota yarın sıfırlanacaktır.';
    }
    if (raw.includes('Missing or insufficient permissions')) {
      return 'Firebase veritabanı erişim izni reddedildi. Lütfen Firestore güvenlik kurallarını kontrol edin.';
    }
    return 'Uygulamada beklenmeyen bir hata oluştu. Sayfayı yenileyerek tekrar deneyebilirsiniz.';
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-[#F6F7F8] p-3 text-zinc-900">
          <div className="w-full max-w-md rounded-[2px] border border-zinc-200 bg-white p-4">
            <h1 className="text-base font-bold text-zinc-900">
              Bir Sorun Oluştu
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-zinc-600">
              {this.getFriendlyMessage()}
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-3 inline-flex min-h-[38px] items-center rounded-[2px] bg-zinc-900 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-zinc-800 cursor-pointer"
            >
              Sayfayı Yenile
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
