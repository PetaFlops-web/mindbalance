import { Component, type ErrorInfo, type ReactNode } from 'react';
import { Button, Card } from '../ui';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public override state: ErrorBoundaryState = { hasError: false };

  public static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  public override componentDidCatch(_error: Error, _info: ErrorInfo): void {
    // Sengaja tidak mencatat data pengguna ke konsol produksi
  }

  private handleReset = (): void => {
    this.setState({ hasError: false });
    window.location.assign('/');
  };

  public override render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div className="mx-auto my-12 max-w-lg px-4">
          <Card className="flex flex-col gap-4 text-center">
            <h1 className="text-2xl font-bold text-[var(--text-1)]">
              Halaman sempat mengalami kendala
            </h1>
            <p className="text-base text-[var(--text-2)]">
              Datamu tetap aman. Kamu bisa kembali ke halaman utama atau langsung membuka panduan bantuan.
            </p>
            <div className="flex flex-wrap justify-center gap-3">
              <Button onClick={this.handleReset}>Kembali ke awal</Button>
              <a
                href="/bantuan/sekarang"
                className="inline-flex min-h-[44px] items-center justify-center rounded-full border border-[var(--accent-border)] bg-white px-5 py-2.5 text-base font-semibold text-[var(--accent-deep)] hover:bg-[var(--accent-tint)]"
              >
                Butuh bantuan sekarang
              </a>
            </div>
          </Card>
        </div>
      );
    }

    return this.props.children;
  }
}
