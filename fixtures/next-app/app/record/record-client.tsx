'use client';

import {
  Button,
  DataGrid,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  InlineEdit,
  Rating,
} from 'h2d-glass-ui';
import type { DataGridColumn } from 'h2d-glass-ui';
import { useEffect, useState } from 'react';
import { saveEmail } from './actions';

interface Deal {
  id: string;
  customer: string;
  stage: string;
}

const DEALS: Deal[] = [
  { id: 'D-1', customer: 'Công ty An Phát', stage: 'Mới' },
  { id: 'D-2', customer: 'Nhà hàng Sen Vàng', stage: 'Đàm phán' },
  { id: 'D-3', customer: 'Studio Ánh Dương', stage: 'Thắng' },
];

const COLUMNS: DataGridColumn<Deal>[] = [
  { field: 'customer', caption: 'Customer' },
  { field: 'stage', caption: 'Stage' },
];

// `data-hydrated` tells the check that React has attached its event handlers.
export function RecordClient() {
  const [hydrated, setHydrated] = useState(false);
  const [email, setEmail] = useState('minhanh@anphat.vn');
  const [sent, setSent] = useState('');
  useEffect(() => setHydrated(true), []);
  return (
    <div data-hydrated={hydrated ? '' : undefined} style={{ display: 'grid', gap: 24 }}>
      <DescriptionList>
        <DescriptionItem label="Email">
          <InlineEdit
            value={email}
            labels={{ saved: 'Đã lưu', edit: 'Sửa' }}
            onSave={async (next) => setEmail(await saveEmail(next))}
          />
        </DescriptionItem>
      </DescriptionList>
      <form
        style={{ display: 'grid', gap: 16, justifyItems: 'start' }}
        onSubmit={(event) => {
          event.preventDefault();
          const entries = [...new FormData(event.currentTarget)];
          setSent(entries.map(([name, value]) => `${name}=${String(value)}`).join('\n'));
        }}
      >
        <Rating name="score" aria-label="Điểm" />
        <Button type="submit">Send</Button>
        <Button type="reset">Reset</Button>
        <output data-form style={{ whiteSpace: 'pre' }}>
          {sent}
        </output>
      </form>
      <DataGrid
        data={DEALS}
        rowKey="id"
        columns={COLUMNS}
        caption="Deals"
        filterRow
        empty={(reason, clear) =>
          reason === 'noMatches' && (
            <EmptyState
              size="sm"
              title="Không có deal nào khớp"
              actions={
                <Button size="sm" onClick={clear}>
                  Xoá bộ lọc
                </Button>
              }
            />
          )
        }
      />
    </div>
  );
}
