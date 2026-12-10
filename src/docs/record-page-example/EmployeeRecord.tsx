'use client';

import {
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DescriptionItem,
  DescriptionList,
  EmptyState,
  Field,
  InlineEdit,
  Rating,
  Select,
  SelectItem,
  Stat,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Timeline,
  TimelineItem,
} from '../../index';
import type { InlineEditEditorProps } from '../../index';
import { RecordHeader } from './RecordHeader';
import {
  AwardIcon,
  CalendarIcon,
  ClockIcon,
  FileCheckIcon,
  LogInIcon,
  StarIcon,
  SwapIcon,
  TargetIcon,
  TrendingUpIcon,
} from './icons';
import './record-page.css';
import {
  EDIT_LABELS,
  EXAMPLE_NOW,
  EXAMPLE_ZONE,
  EditRow,
  RATING_LABELS,
  RATING_WORDS,
  STAT_LABELS,
} from './shared';

const DEPARTMENTS = ['Kinh doanh', 'Kế toán', 'Nhân sự', 'Kỹ thuật'];

/** The department is chosen from a list; the choice saves at once (see `CustomerRecord`). */
function departmentEditor({
  value,
  commit,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  cancel: _cancel,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onValueChange: _change,
  ...props
}: InlineEditEditorProps<string>) {
  return (
    <Select {...props} value={value} onValueChange={commit}>
      {DEPARTMENTS.map((department) => (
        <SelectItem key={department} value={department}>
          {department}
        </SelectItem>
      ))}
    </Select>
  );
}

const readOnly = (value: string) => (
  <InlineEdit readOnly value={value} onSave={() => undefined} labels={EDIT_LABELS} />
);

/**
 * The record of an employee: the head, four numbers, and two tabs. The career is a Timeline `gutter`
 * with the dates the data gives, since no activity of it has a time of day.
 */
export function EmployeeRecord() {
  return (
    <div className="record-page">
      <div className="record-body">
        <RecordHeader
          initials="LH"
          name="Lê Thu Hà"
          subtitle="NV-0142 · Trưởng nhóm · Phòng Kinh doanh"
          status={<Badge variant="success">Đang làm việc</Badge>}
          actions={
            <>
              <Button variant="secondary">Gửi email</Button>
              <Button variant="primary">Tạo quyết định</Button>
            </>
          }
        />
        <div className="record-stats">
          <Stat
            locale="vi-VN"
            labels={STAT_LABELS}
            icon={<CalendarIcon />}
            label="Ngày phép còn lại"
            value={9}
            suffix="/ 12 ngày"
            progress={{ value: 9, max: 12, label: 'Đã dùng 3 ngày', valueText: 'còn 75%' }}
          />
          <Stat
            locale="vi-VN"
            labels={STAT_LABELS}
            icon={<ClockIcon />}
            label="Thâm niên"
            value="5 năm 8 tháng"
          />
          <Stat
            locale="vi-VN"
            labels={STAT_LABELS}
            icon={<TargetIcon />}
            label="KPI quý 4"
            value={0.92}
            format={{ style: 'percent', maximumFractionDigits: 1 }}
            delta={0.04}
          />
          <Stat
            locale="vi-VN"
            labels={STAT_LABELS}
            icon={<StarIcon />}
            label="Đánh giá năm 2025"
            value="4,5"
            suffix="/ 5"
          />
        </div>
        <Tabs defaultValue="profile">
          <TabsList>
            <TabsTrigger value="profile">Hồ sơ</TabsTrigger>
            <TabsTrigger value="awards">Khen thưởng</TabsTrigger>
          </TabsList>
          <TabsContent value="profile">
            <div className="record-columns">
              <Card>
                <CardHeader>
                  <CardTitle asChild>
                    <h2>Thông tin nhân sự</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <DescriptionList variant="inset" columns={2}>
                    <EditRow label="Email" initial="thuha@lumen.vn" />
                    <EditRow label="Điện thoại" initial="0912 345 678" />
                    <EditRow label="Phòng ban" initial="Kinh doanh" editor={departmentEditor} />
                    <EditRow label="Chức danh" initial="Trưởng nhóm" />
                    <DescriptionItem label="Ngày vào làm">{readOnly('03/03/2021')}</DescriptionItem>
                    <DescriptionItem label="Quản lý trực tiếp">
                      {readOnly('Trần Quốc Bảo')}
                    </DescriptionItem>
                    <EditRow
                      label="Địa chỉ"
                      initial="128 Nguyễn Thị Minh Khai, Quận 3, TP. Hồ Chí Minh"
                      editor="textarea"
                      span
                    />
                  </DescriptionList>
                </CardContent>
              </Card>
              <div className="record-side">
                <Card>
                  <CardHeader>
                    <CardTitle asChild>
                      <h2>Quá trình công tác</h2>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Timeline
                      variant="gutter"
                      size="sm"
                      timeFormat="date"
                      locale="vi-VN"
                      now={EXAMPLE_NOW}
                      timeZone={EXAMPLE_ZONE}
                    >
                      <TimelineItem
                        tone="success"
                        icon={<LogInIcon />}
                        title="Vào làm — Nhân viên kinh doanh"
                        time="2021-03-03"
                        meta="Phòng Kinh doanh · Hợp đồng 12 tháng"
                      />
                      <TimelineItem
                        icon={<FileCheckIcon />}
                        title="Ký hợp đồng không xác định thời hạn"
                        time="2023-03-03"
                        meta="Hợp đồng lao động 0142/2023/HĐLĐ"
                      />
                      <TimelineItem
                        tone="accent"
                        icon={<TrendingUpIcon />}
                        title="Thăng chức Trưởng nhóm"
                        time="2024-07-01"
                        meta="Quyết định 118/QĐ-NS"
                      />
                      <TimelineItem
                        tone="warning"
                        icon={<SwapIcon />}
                        title="Điều chuyển sang Kinh doanh miền Nam"
                        time="2026-09-01"
                        meta="Quyết định 342/QĐ-NS · Quản lý: Trần Quốc Bảo"
                      />
                    </Timeline>
                  </CardContent>
                </Card>
                <Card>
                  <CardHeader>
                    <CardTitle asChild>
                      <h2>Đánh giá năm 2026</h2>
                    </CardTitle>
                  </CardHeader>
                  <CardContent>
                    <Field label="Điểm của quản lý">
                      <Rating defaultValue={3} valueLabels={RATING_WORDS} labels={RATING_LABELS} />
                    </Field>
                  </CardContent>
                </Card>
              </div>
            </div>
          </TabsContent>
          <TabsContent value="awards">
            <EmptyState
              variant="disc"
              headingLevel={2}
              icon={<AwardIcon />}
              title="Chưa có khen thưởng nào"
              description="Quyết định khen thưởng của nhân viên sẽ hiện ở đây."
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
