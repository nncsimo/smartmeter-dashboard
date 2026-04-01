import React from 'react';
import { AlertCircle } from 'lucide-react';

class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { 
      hasError: false,
      error: null,
      errorInfo: null 
    };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true };
  }

  componentDidCatch(error, errorInfo) {
    console.error('Error caught by boundary:', error, errorInfo);
    this.setState({
      error,
      errorInfo
    });
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          minHeight: '100vh',
          padding: '24px',
          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)'
        }}>
          <div style={{
            background: 'white',
            borderRadius: '16px',
            padding: '32px',
            maxWidth: '500px',
            boxShadow: '0 10px 40px rgba(0,0,0,0.2)'
          }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: '16px' }}>
              <AlertCircle size={32} color="#f56565" />
              <h2 style={{ margin: 0, color: '#2d3748' }}>
                Etwas ist schiefgelaufen
              </h2>
            </div>
            <p style={{ color: '#4a5568', marginBottom: '16px' }}>
              Die Anwendung ist auf einen unerwarteten Fehler gestoßen.
            </p>
            {process.env.NODE_ENV === 'development' && this.state.error && (
              <details style={{ marginTop: '16px' }}>
                <summary style={{ cursor: 'pointer', color: '#4a5568', marginBottom: '8px' }}>
                  Fehlerdetails (nur in Entwicklung)
                </summary>
                <pre style={{ 
                  background: '#f7fafc', 
                  padding: '12px', 
                  borderRadius: '8px',
                  overflow: 'auto',
                  fontSize: '12px',
                  color: '#2d3748'
                }}>
                  {this.state.error.toString()}
                  {this.state.errorInfo && this.state.errorInfo.componentStack}
                </pre>
              </details>
            )}
            <button
              onClick={() => window.location.reload()}
              style={{
                marginTop: '16px',
                padding: '12px 24px',
                background: '#667eea',
                color: 'white',
                border: 'none',
                borderRadius: '8px',
                cursor: 'pointer',
                fontSize: '16px',
                fontWeight: '600'
              }}
            >
              Seite neu laden
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

export default ErrorBoundary;