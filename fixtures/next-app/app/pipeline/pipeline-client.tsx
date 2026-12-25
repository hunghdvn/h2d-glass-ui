'use client';

import { Kanban, KanbanCard, KanbanColumn } from 'h2d-glass-ui';
import type { KanbanCardLinkProps, KanbanCardMove, KanbanKey, KanbanTone } from 'h2d-glass-ui';
import Link from 'next/link';
import { useEffect, useState } from 'react';

export interface Lane {
  id: string;
  name: string;
  tone?: KanbanTone;
  deals: { id: string; name: string; href: string }[];
}

const renderLink = (props: KanbanCardLinkProps) => <Link {...props} />;

const canMove = (_card: KanbanKey, _from: KanbanKey, to: KanbanKey) =>
  to === 'won' ? 'Cần hợp đồng đã ký' : true;

// `data-hydrated` tells the check that React has attached its event handlers.
export function PipelineClient({ lanes: initial }: { lanes: Lane[] }) {
  const [hydrated, setHydrated] = useState(false);
  const [lanes, setLanes] = useState(initial);
  useEffect(() => setHydrated(true), []);

  // Every card of a lane is on the board, so a move is applied by its indexes.
  function onCardMove({ from, to }: KanbanCardMove) {
    setLanes((previous) => {
      const next = previous.map((lane) => ({ ...lane, deals: [...lane.deals] }));
      const source = next.find((lane) => lane.id === from.column)!;
      const target = next.find((lane) => lane.id === to.column)!;
      const [moved] = source.deals.splice(from.index, 1);
      target.deals.splice(to.index, 0, moved!);
      return next;
    });
  }

  return (
    <div data-hydrated={hydrated ? '' : undefined}>
      <Kanban
        aria-label="Pipeline dời được"
        renderLink={renderLink}
        onCardMove={onCardMove}
        canMove={canMove}
      >
        {lanes.map((lane) => (
          <KanbanColumn key={lane.id} value={lane.id} title={lane.name} tone={lane.tone}>
            {lane.deals.map((deal) => (
              <KanbanCard key={deal.id} value={deal.id} title={deal.name} href={deal.href} />
            ))}
          </KanbanColumn>
        ))}
      </Kanban>
    </div>
  );
}
