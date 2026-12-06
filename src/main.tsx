import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import { AuthProvider } from './contexts/AuthContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { isLanguage, loadDictionary } from './i18n';

function render() {
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <ErrorBoundary>
        <AuthProvider>
          <App />
        </AuthProvider>
      </ErrorBoundary>
    </StrictMode>
  );
}

// A returning non-English user's dictionary is fetched before first paint
// (one small request) so the login screen never flashes English. Bounded
// so a slow network still renders promptly in English.
let stored: string | null = null;
try { stored = localStorage.getItem('ledgerx.preferredLanguage'); } catch { /* ignore */ }
if (isLanguage(stored) && stored !== 'en') {
  Promise.race([loadDictionary(stored), new Promise((r) => setTimeout(r, 1500))]).then(render);
} else {
  render();
}
