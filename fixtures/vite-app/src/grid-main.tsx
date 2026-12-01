import 'h2d-glass-ui/core.css';
import 'h2d-glass-ui/data-grid.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { GridPage } from './GridPage';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <GridPage />
  </StrictMode>,
);
