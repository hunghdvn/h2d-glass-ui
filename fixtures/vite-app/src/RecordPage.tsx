// The record page on the client with React 18.3: the same controls as the Next.js fixture's /record page,
// where the first half is written in a Server Component and the second in a Client Component.
import {
  Button,
  DataGrid,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  InlineEdit,
  Rating,
  Stat,
  Timeline,
  TimelineItem,
} from 'h2d-glass-ui';
import type { DataGridColumn } from 'h2d-glass-ui';
import { useEffect, useState } from 'react';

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

const LABELS = {
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  tomorrow: 'Ngày mai',
  upcoming: 'Sắp tới',
  upcomingItem: 'Sắp tới:',
};

// `data-hydrated` tells the check that React has attached its event handlers.
export function RecordPage() {
  const [hydrated, setHydrated] = useState(false);
  const [email, setEmail] = useState('minhanh@anphat.vn');
  const [sent, setSent] = useState('');
  useEffect(() => setHydrated(true), []);
  return (
    <main
      style={{ margin: '32px auto', maxWidth: 720, padding: '0 16px', display: 'grid', gap: 24 }}
    >
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(2, 1fr)' }}>
        <Stat label="Doanh thu tháng 11" value="1,28 tỷ ₫" href="/record/revenue" />
        <Stat
          label="Tỷ lệ nghỉ việc"
          locale="vi-VN"
          value={0.031}
          format={{ style: 'percent', maximumFractionDigits: 1 }}
          delta={0.4}
          goodDirection="down"
          deltaFormat={(d) => `${String(Math.abs(d)).replace('.', ',')} điểm`}
        />
      </div>
      <EmptyState variant="row" title="Chưa có tài liệu" />
      <DescriptionList>
        <DescriptionItem label="Mã NV">NV-0142</DescriptionItem>
      </DescriptionList>
      <Timeline
        aria-label="Hoạt động"
        groupBy="day"
        locale="vi-VN"
        now="2026-11-14T12:00:00+07:00"
        timeZone="Asia/Ho_Chi_Minh"
        labels={LABELS}
      >
        <TimelineItem title="Cuộc gọi với Nguyễn Minh Anh" time="2026-11-14T09:15:00+07:00" />
        <TimelineItem title="Email: Báo giá gia hạn 2027" time="2026-11-13T16:20:00+07:00" />
        <TimelineItem title="Tạo deal" time="2026-11-05T08:30:00+07:00" />
      </Timeline>
      <Timeline
        aria-label="Nhật ký"
        groupBy="day"
        locale="vi-VN"
        timeZone="Asia/Ho_Chi_Minh"
        labels={LABELS}
      >
        <TimelineItem title="Cập nhật hồ sơ" time="2026-11-14T10:42:00+07:00" />
      </Timeline>
      <Rating readOnly value={4.3} />
      <div data-hydrated={hydrated ? '' : undefined} style={{ display: 'grid', gap: 24 }}>
        <DescriptionList>
          <DescriptionItem label="Email">
            <InlineEdit
              value={email}
              labels={{ saved: 'Đã lưu', edit: 'Sửa' }}
              onSave={async (next) => setEmail(next.trim())}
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
    </main>
  );
}
