// A Server Component: the Stat, EmptyState, DescriptionList, Timeline and Rating are written here, on the
// server, and the Timeline reads the items written in this file. What saves, resets or filters is a
// Client Component.
import {
  DescriptionItem,
  DescriptionList,
  EmptyState,
  Rating,
  Stat,
  Timeline,
  TimelineItem,
} from 'h2d-glass-ui';
import Link from 'next/link';
import { RecordClient } from './record-client';

const LABELS = {
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  tomorrow: 'Ngày mai',
  upcoming: 'Sắp tới',
  upcomingItem: 'Sắp tới:',
};

export default function RecordPage() {
  return (
    <main
      style={{ margin: '32px auto', maxWidth: 720, padding: '0 16px', display: 'grid', gap: 24 }}
    >
      <div style={{ display: 'grid', gap: 16, gridTemplateColumns: 'repeat(2, 1fr)' }}>
        <Stat
          label="Doanh thu tháng 11"
          value="1,28 tỷ ₫"
          href="/record/revenue"
          renderLink={(props) => <Link {...props} />}
        />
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
        <DescriptionItem label="Email">minhanh@anphat.vn</DescriptionItem>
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
      <RecordClient />
    </main>
  );
}
