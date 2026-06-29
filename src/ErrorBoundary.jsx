import { Component } from "react";

export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, isNetworkError: false };
  }

  static getDerivedStateFromError(error) {
    // Detect if the error is likely network-related
    const isNetworkError = !navigator.onLine ||
      (error && error.message && (
        error.message.includes('network') ||
        error.message.includes('fetch') ||
        error.message.includes('Failed to load') ||
        error.message.includes('offline')
      ));
    return { hasError: true, isNetworkError };
  }

  componentDidCatch(error, info) {
    console.error("ErrorBoundary caught:", error, info);
  }

  render() {
    if (this.state.hasError) {
      const isOffline = !navigator.onLine;
      const icon = this.state.isNetworkError || isOffline ? "📡" : "⚠️";
      const title = this.state.isNetworkError || isOffline
        ? "Connection Error"
        : "Something went wrong";
      const message = this.state.isNetworkError || isOffline
        ? "Unable to load resources. Please check your internet connection and try again."
        : "An unexpected error occurred. Please try refreshing the page.";
      const buttonText = this.state.isNetworkError || isOffline
        ? "Retry"
        : "Refresh Page";

      return (
        <div style={{ minHeight: "100vh", background: "#060d1f", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", fontFamily: "sans-serif", color: "#e2e8f0", gap: "16px", padding: "20px", textAlign: "center" }}>
          <div style={{ fontSize: "64px" }}>{icon}</div>
          <h1 style={{ margin: 0, fontSize: "24px", fontWeight: "800" }}>{title}</h1>
          <p style={{ color: "#64748b", margin: 0, maxWidth: "400px" }}>{message}</p>
          <button
            onClick={() => window.location.reload()}
            style={{ padding: "12px 28px", background: "linear-gradient(135deg,#6366f1,#8b5cf6)", borderRadius: "10px", color: "#fff", fontWeight: "700", border: "none", cursor: "pointer", fontSize: "14px", boxShadow: "0 4px 16px rgba(99,102,241,0.4)" }}>
            {buttonText}
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
