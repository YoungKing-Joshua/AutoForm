import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
// Fonts are bundled with the app (no font service), so they work offline and nothing is fetched from elsewhere.
import '@fontsource-variable/fraunces';
import '@fontsource-variable/figtree';
import './index.css';

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
