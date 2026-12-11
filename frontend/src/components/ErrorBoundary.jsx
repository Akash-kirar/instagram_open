import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error) {
    console.error("App ErrorBoundary caught:", error);
  }

  render() {
    if (!this.state.hasError) return this.props.children;
    return (
      <div className="error-fallback" role="alert">
        <h1>Something went wrong</h1>
        <p>Limit encountered an unexpected error. You can reload the page or reset cached local data.</p>
        <div className="error-fallback-actions">
          <button
            type="button"
            className="profile-btn primary"
            onClick={() => window.location.reload()}
          >
            Reload app
          </button>
          <button
            type="button"
            className="profile-btn secondary"
            onClick={() => {
              try {
                localStorage.clear();
              } catch {
                // Ignore storage errors.
              }
              window.location.reload();
            }}
          >
            Reset local cache
          </button>
        </div>
      </div>
    );
  }
}
