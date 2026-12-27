/** Global error boundary: archive paper style, English copy, with the error stack and a reload entry point. */
import { t } from "@/lib/i18n";
import { AlertTriangle, RotateCcw } from "lucide-react";
import { Component, ReactNode } from "react";

interface Props {
  children: ReactNode;
}
interface State {
  hasError: boolean;
  error: Error | null;
}

class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="error-screen">
          <div className="error-card">
            <AlertTriangle size={34} />
            <h2>{t("An unexpected error occurred")}</h2>
            <div className="error-stack">
              <pre>{this.state.error?.stack}</pre>
            </div>
            <button
              className="primary-button"
              onClick={() => window.location.reload()}
            >
              <RotateCcw size={15} /> {t("Reload")}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
