import type { ReactNode } from 'react';
import { Avatar } from '../../index';

/**
 * The head of a record: who it is (an Avatar, the one `h1` of the page, a line under it and a Badge)
 * and what can be done with it (the buttons, at the end of the row).
 */
export function RecordHeader({
  initials,
  name,
  subtitle,
  status,
  actions,
}: {
  initials: string;
  name: string;
  subtitle: string;
  status: ReactNode;
  actions: ReactNode;
}) {
  return (
    <header className="record-head">
      {/* The name is written beside it, so the Avatar is hidden. */}
      <Avatar size="lg" alt="" fallback={initials} />
      <div className="record-who">
        <h1 className="record-name">{name}</h1>
        <p className="record-sub">{subtitle}</p>
      </div>
      {status}
      <div className="record-actions">{actions}</div>
    </header>
  );
}
