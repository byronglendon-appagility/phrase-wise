import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App';
// The brand's colour roles first, then the app CSS that maps them to Tailwind (see src/brands/).
import '@brand/tokens.css';
import './index.css';
import { initBackStack } from './lib/backStack';

// Once, outside React: StrictMode runs effects twice in development, which would double the setup.
initBackStack();

const root = document.getElementById('root');
if (!root) throw new Error('Missing #root element');

createRoot(root).render(
  <StrictMode>
    <App />
  </StrictMode>
);
