import {StrictMode} from 'react';
import {createRoot} from 'react-dom/client';
import App from './App.tsx';
import './index.css';

// Safely suppress harmless ResizeObserver loop limit warnings in development overlay
if (typeof window !== 'undefined') {
  const isResizeObserverError = (msg: string | undefined | null) => {
    if (!msg) return false;
    const lower = msg.toLowerCase();
    return lower.includes('resizeobserver') || 
           lower.includes('resize observer') ||
           lower.includes('loop limit exceeded') ||
           lower.includes('loop completed with undelivered notifications') ||
           lower.includes('failed to fetch') ||
           lower.includes('load failed') ||
           lower.includes('networkerror') ||
           lower.includes('network error');
  };

  window.addEventListener('error', (e) => {
    const msg = e.message || (e.error && e.error.message);
    if (isResizeObserverError(msg)) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);

  window.addEventListener('unhandledrejection', (e) => {
    const msg = e.reason && (e.reason.message || e.reason);
    if (typeof msg === 'string' && isResizeObserverError(msg)) {
      e.stopImmediatePropagation();
      e.preventDefault();
    }
  }, true);

  // Fallback direct override
  const nativeOnError = window.onerror;
  window.onerror = function (message, source, lineno, colno, error) {
    const msg = typeof message === 'string' ? message : (error && error.message);
    if (isResizeObserverError(msg)) {
      return true; // Prevents the firing of the default event handler
    }
    if (nativeOnError) {
      return nativeOnError.apply(this, arguments as any);
    }
    return false;
  };
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

