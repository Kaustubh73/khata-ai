import React from 'react';
import ReactDOM from 'react-dom/client';
import App from './App';
import './styles/app.css';
import { getEffectiveProxyUrl, isAdaptionConfigured } from './lib/adaptionConfig';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    const swUrl = `${import.meta.env.BASE_URL.replace(/\/?$/, '/')}sw.js`;
    navigator.serviceWorker.register(swUrl).catch(() => {});
  });
}

// Warm the Adaption proxy once on load so the first AI parse is quick.
if (typeof navigator !== 'undefined' && navigator.onLine && isAdaptionConfigured()) {
  fetch(getEffectiveProxyUrl() + '/health').catch(() => {});
}
