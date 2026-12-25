// The core styles alone: the Kanban is in them.
import 'h2d-glass-ui/core.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { PipelinePage } from './PipelinePage';

createRoot(document.getElementById('root') as HTMLElement).render(
  <StrictMode>
    <PipelinePage />
  </StrictMode>,
);
