import { resolve } from 'node:path';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Six entries: the page of the components, `shell.html`, the frame of an application with the
// theme script in its HTML, `grid.html`, a data grid alone, `dates.html`, the date and time
// pickers in a form, `record.html`, the page of a record, and `pipeline.html`, a board that moves
// cards. The first does not change when the others do.
export default defineConfig({
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        shell: resolve(import.meta.dirname, 'shell.html'),
        grid: resolve(import.meta.dirname, 'grid.html'),
        dates: resolve(import.meta.dirname, 'dates.html'),
        record: resolve(import.meta.dirname, 'record.html'),
        pipeline: resolve(import.meta.dirname, 'pipeline.html'),
      },
    },
  },
});
