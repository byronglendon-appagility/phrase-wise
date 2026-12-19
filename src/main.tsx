import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// The brand's colour roles first, then the app CSS that maps them to Tailwind (see src/brands/).
import '@brand/tokens.css';
import './index.css';
import { initBackStack } from './lib/backStack';
import { captureInstallPrompt } from './lib/installPrompt';

// Once, outside React: StrictMode runs effects twice in development, which would double the setup.
initBackStack();
// The browser's install event can arrive before any screen is on, so listen from the start.
captureInstallPrompt();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
