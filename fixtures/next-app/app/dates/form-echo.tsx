'use client';

import { Button } from 'h2d-glass-ui';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';

// A form whose submit is not sent: it prints what the form would send, as `name=value` lines, into
// `<output data-form>`. `data-hydrated` tells the check that React has attached its event handlers.
export function FormEcho({ children }: { children: ReactNode }) {
  const [hydrated, setHydrated] = useState(false);
  const [sent, setSent] = useState('');
  useEffect(() => setHydrated(true), []);
  return (
    <form
      data-hydrated={hydrated ? '' : undefined}
      style={{ display: 'grid', gap: 16, justifyItems: 'start' }}
      onSubmit={(event) => {
        event.preventDefault();
        const entries = [...new FormData(event.currentTarget)];
        setSent(entries.map(([name, value]) => `${name}=${String(value)}`).join('\n'));
      }}
    >
      {children}
      <Button type="submit">Send</Button>
      <output data-form style={{ whiteSpace: 'pre' }}>
        {sent}
      </output>
    </form>
  );
}
