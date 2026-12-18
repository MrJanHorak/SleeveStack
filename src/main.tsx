import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import { App } from './App';
import { loadBundledFonts } from './bundledFonts';

const root = document.getElementById('root');
if (!root) throw new Error('#root missing');

// Text is measured and drawn on canvas, so start once the bundled fonts are ready.
void loadBundledFonts().then(() =>
  createRoot(root).render(
    <StrictMode>
      <App />
    </StrictMode>,
  ),
);
