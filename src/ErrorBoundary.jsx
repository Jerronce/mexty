import { Component } from 'react';
import { captureAppError } from './monitoring';

class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  componentDidCatch(error, info) {
    captureAppError(error, {
      area: 'react',
      action: 'error-boundary',
      componentStack: info?.componentStack
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <main
          style={{
            minHeight: '100vh',
            display: 'grid',
            placeItems: 'center',
            background: '#151515',
            color: '#f8fafc',
            padding: 24
          }}
        >
          <section
            style={{
              maxWidth: 560,
              border: '1px solid rgba(255,255,255,.14)',
              borderRadius: 12,
              padding: 24
            }}
          >
            <h1>Mexty needs a quick refresh</h1>
            <p>Something unexpected happened in the interface. The issue has been reported for review.</p>
            <button onClick={() => window.location.reload()} style={{ padding: '10px 16px', borderRadius: 8 }}>
              Refresh
            </button>
          </section>
        </main>
      );
    }
    return this.props.children;
  }
}

export default ErrorBoundary;
