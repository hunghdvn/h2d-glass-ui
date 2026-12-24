// The board that moves cards on the client with React 18.3: the same board as the Next.js fixture's
// /pipeline page, with hash links in place of routes.
import { Kanban, KanbanCard, KanbanColumn } from 'h2d-glass-ui';
import type { KanbanCardMove, KanbanKey, KanbanTone } from 'h2d-glass-ui';
import { useEffect, useState } from 'react';

interface Lane {
  id: string;
  name: string;
  tone?: KanbanTone;
  deals: { id: string; name: string }[];
}

const LANES: Lane[] = [
  {
    id: 'prospect',
    name: 'Tiềm năng',
    deals: [
      { id: 'p1', name: 'Phần mềm kế toán' },
      { id: 'p2', name: 'Thiết bị văn phòng' },
    ],
  },
  {
    id: 'negotiation',
    name: 'Đàm phán',
    deals: [{ id: 'n1', name: 'Gia hạn hợp đồng 2027' }],
  },
  {
    id: 'won',
    name: 'Chốt thắng',
    tone: 'success',
    deals: [{ id: 'w2', name: 'Website thương mại' }],
  },
];

const canMove = (_card: KanbanKey, _from: KanbanKey, to: KanbanKey) =>
  to === 'won' ? 'Cần hợp đồng đã ký' : true;

// `data-hydrated` tells the check that React has attached its event handlers.
export function PipelinePage() {
  const [hydrated, setHydrated] = useState(false);
  const [lanes, setLanes] = useState(LANES);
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
    <main data-hydrated={hydrated ? '' : undefined} style={{ padding: '32px 24px' }}>
      <h1>Pipeline</h1>
      <Kanban aria-label="Pipeline dời được" onCardMove={onCardMove} canMove={canMove}>
        {lanes.map((lane) => (
          <KanbanColumn key={lane.id} value={lane.id} title={lane.name} tone={lane.tone}>
            {lane.deals.map((deal) => (
              <KanbanCard
                key={deal.id}
                value={deal.id}
                title={deal.name}
                href={`#deal-${deal.id}`}
              />
            ))}
          </KanbanColumn>
        ))}
      </Kanban>
    </main>
  );
}
