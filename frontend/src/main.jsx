import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Shared theme variables (keeps color tokens consistent across apps)
// import '../../packages/shared/theme.css'
import './index.css'
import App from './App.jsx'
import ErrorBoundary from './components/ErrorBoundary.jsx'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
)
