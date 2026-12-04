import 'h2d-glass-ui/core.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { DatesPage } from './DatesPage';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <DatesPage />
  </StrictMode>,
);
