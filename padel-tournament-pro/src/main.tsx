import React from 'react';
import {createRoot} from 'react-dom/client';

if ('serviceWorker' in navigator) {
  try {
    navigator.serviceWorker.getRegistrations().then(function(registrations) {
      for(let registration of registrations) {
        registration.unregister().catch(() => {});
      }
    }).catch(() => {});
  } catch (e) {}
}

window.addEventListener('error', (event) => {
  if (event.message && event.message.includes('ResizeObserver')) return; // Ignore benign errors
  
  const root = document.getElementById('root');
  if (root) {
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = "padding: 20px; color: red; background: #fff; height: 100vh; overflow: auto; font-family: monospace; position: fixed; inset: 0; z-index: 999999;";
    errorDiv.innerHTML = `
      <h2>Uncaught Global Error</h2>
      <p><strong>Message:</strong> ${event.message}</p>
      <p><strong>File:</strong> ${event.filename}:${event.lineno}:${event.colno}</p>
      <pre>${event.error?.stack || 'No stack trace'}</pre>
      <button onclick="localStorage.clear(); window.location.reload();" style="padding:10px 20px; background:#007ad9; color:#fff; border:none; border-radius:5px; cursor:pointer;">Hard Reset</button>
    `;
    document.body.appendChild(errorDiv);
  }
});

window.addEventListener('unhandledrejection', (event) => {
  document.body.innerHTML = `
    <div style="padding: 20px; color: red; background: #fff; height: 100vh; overflow: auto; font-family: monospace;">
      <h2>Unhandled Promise Rejection</h2>
      <p><strong>Reason:</strong> ${event.reason}</p>
      <pre>${event.reason?.stack || 'No stack trace'}</pre>
      <button onclick="localStorage.clear(); window.location.href = window.location.pathname;" style="padding:10px 20px; background:#007ad9; color:#fff; border:none; border-radius:5px; cursor:pointer;">Hard Reset</button>
    </div>
  `;
});

import App from './App.tsx';
import './index.css';

class ErrorBoundary extends React.Component<{children: React.ReactNode}, {hasError: boolean, error: Error | null}> {
  constructor(props: {children: React.ReactNode}) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: React.ErrorInfo) {
    console.error("ErrorBoundary caught an error", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ padding: '20px', color: 'red', backgroundColor: '#fff', height: '100vh' }}>
          <h1>Une erreur inattendue s'est produite.</h1>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', marginTop: '10px' }}>
            {this.state.error?.toString()}
          </pre>
          <pre style={{ whiteSpace: 'pre-wrap', wordBreak: 'break-word', marginTop: '10px', fontSize: '12px' }}>
            {this.state.error?.stack}
          </pre>
          <button onClick={() => window.location.href = window.location.pathname + '?reset=1'} style={{ marginTop: '20px', padding: '10px 20px', backgroundColor: '#007ad9', color: '#fff', border: 'none', borderRadius: '5px', cursor: 'pointer' }}>
            Réinitialiser l'application
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

createRoot(document.getElementById('root')!).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>,
);
