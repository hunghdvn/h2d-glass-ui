// A Server Component: the read-only board, its columns and its cards, is written here, on the server.
// The board that moves cards takes functions, so it lives in a Client Component that is handed data.
import { Kanban, KanbanCard, KanbanColumn } from 'h2d-glass-ui';
import { PipelineClient } from './pipeline-client';
import type { Lane } from './pipeline-client';

const LANES: Lane[] = [
  {
    id: 'prospect',
    name: 'Tiềm năng',
    deals: [
      { id: 'p1', name: 'Phần mềm kế toán', href: '/pipeline/deals/p1' },
      { id: 'p2', name: 'Thiết bị văn phòng', href: '/pipeline/deals/p2' },
    ],
  },
  {
    id: 'negotiation',
    name: 'Đàm phán',
    deals: [{ id: 'n1', name: 'Gia hạn hợp đồng 2027', href: '/pipeline/deals/n1' }],
  },
  {
    id: 'won',
    name: 'Chốt thắng',
    tone: 'success',
    deals: [{ id: 'w2', name: 'Website thương mại', href: '/pipeline/deals/w2' }],
  },
];

export default function PipelinePage() {
  return (
    <main style={{ padding: '32px 24px', display: 'grid', gap: 48 }}>
      <h1>Pipeline</h1>
      <Kanban aria-label="Pipeline chỉ đọc" locale="vi-VN">
        <KanbanColumn value="prospect" title="Tiềm năng" summary="325 tr ₫">
          <KanbanCard
            value="p1"
            title="Phần mềm kế toán"
            description="Công ty CP Minh Long"
            href="/pipeline/deals/p1"
          />
          <KanbanCard value="p2" title="Thiết bị văn phòng" current />
        </KanbanColumn>
        <KanbanColumn value="won" title="Chốt thắng" tone="success">
          <KanbanCard value="w1" title="Hệ thống chấm công" locked />
        </KanbanColumn>
        <KanbanColumn value="lost" title="Chốt thua" tone="danger" collapsible defaultCollapsed>
          <KanbanCard value="l1" title="Phần mềm bán hàng" />
          <KanbanCard value="l2" title="Máy in văn phòng" />
        </KanbanColumn>
        <KanbanColumn value="paused" title="Tạm dừng" empty="Chưa có deal" />
      </Kanban>
      <PipelineClient lanes={LANES} />
    </main>
  );
}
