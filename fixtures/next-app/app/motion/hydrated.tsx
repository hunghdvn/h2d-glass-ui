'use client';

import { useEffect, useState } from 'react';

/** `data-hydrated` tells the check that React has the forms: before that, one loads a new page. */
export function Hydrated() {
  const [hydrated, setHydrated] = useState(false);
  useEffect(() => setHydrated(true), []);
  return <div hidden data-hydrated={hydrated ? '' : undefined} />;
}
