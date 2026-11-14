import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import './index.css';
import ErrorBoundary from './ErrorBoundary.jsx';
import { initProductionMonitoring } from './monitoring.js';

initProductionMonitoring({ app: 'mexty', environment: 'production', release: 'mexty-web@1.0.0' });

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <ErrorBoundary>
      <App />
    </ErrorBoundary>
  </StrictMode>,
);