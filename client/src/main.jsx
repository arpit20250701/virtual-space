import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'

document.body.style.margin = '0'

class ErrorBoundary extends React.Component {
  constructor(p) { super(p); this.state = { err: null } }
  static getDerivedStateFromError(err) { return { err } }
  render() {
    if (this.state.err) {
      return (
        <pre style={{ color: '#f87171', background: '#020617', padding: 24, margin: 0, minHeight: '100vh', fontSize: 13, whiteSpace: 'pre-wrap', fontFamily: 'monospace' }}>
          {'CRASH: ' + (this.state.err?.message || String(this.state.err)) + '\n\n' + (this.state.err?.stack || '')}
        </pre>
      )
    }
    return this.props.children
  }
}

createRoot(document.getElementById('root')).render(
  <ErrorBoundary>
    <App />
  </ErrorBoundary>
)
