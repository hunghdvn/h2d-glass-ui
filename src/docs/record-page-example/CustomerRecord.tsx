'use client';

import { useEffect, useRef, useState } from 'react';
import type { FormEvent } from 'react';
import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  DatePicker,
  DescriptionItem,
  DescriptionList,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuTrigger,
  EmptyState,
  Field,
  IconButton,
  InlineEdit,
  MenuItem,
  Rating,
  SegmentedControl,
  SegmentedControlItem,
  Select,
  SelectItem,
  Stat,
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
  Textarea,
  Timeline,
  TimelineItem,
} from '../../index';
import type { InlineEditEditorProps } from '../../index';
import { RecordHeader } from './RecordHeader';
import {
  ArrowRightIcon,
  BanknoteIcon,
  BriefcaseIcon,
  CalendarIcon,
  ClockIcon,
  FileIcon,
  MailIcon,
  MoreVerticalIcon,
  NoteIcon,
  PhoneIcon,
  PlusIcon,
  TrendingUpIcon,
  UploadIcon,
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

type Kind = 'meeting' | 'stage' | 'call' | 'email' | 'note' | 'deal';

interface Activity {
  id: string;
  kind: Kind;
  title?: string;
  time: string;
  /** The words of the note that the person typed. */
  text?: string;
  /** Still to come: the Timeline shows it apart, under "Sắp tới". */
  upcoming?: boolean;
}

/** The activity of the customer, newest first. What the app keeps in its store, not in the page. */
const ACTIVITY: Activity[] = [
  { id: 'meeting', kind: 'meeting', time: '2026-11-16T14:30:00+07:00', upcoming: true },
  { id: 'stage', kind: 'stage', time: '2026-11-14T10:42:00+07:00' },
  { id: 'call', kind: 'call', time: '2026-11-14T09:15:00+07:00' },
  { id: 'email', kind: 'email', time: '2026-11-13T16:20:00+07:00' },
  { id: 'old-note', kind: 'note', time: '2026-11-13T11:05:00+07:00' },
  { id: 'deal', kind: 'deal', time: '2026-11-05T08:30:00+07:00' },
];

const FILTERS = [
  { value: 'all', label: 'Tất cả' },
  { value: 'call', label: 'Cuộc gọi' },
  { value: 'email', label: 'Email' },
  { value: 'note', label: 'Ghi chú' },
] as const;

const TIMELINE_LABELS = {
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  tomorrow: 'Ngày mai',
  upcoming: 'Sắp tới',
  upcomingItem: 'Sắp diễn ra:',
};

const STAGES = ['Tiềm năng', 'Tiếp cận', 'Đàm phán', 'Chốt'];
const isEmail = (value: string) =>
  /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(value) ? undefined : 'Email không hợp lệ';
const mailto = (email: string) => <a href={`mailto:${email}`}>{email}</a>;
const tel = (phone: string) => <a href={`tel:${phone.replace(/\s/g, '')}`}>{phone}</a>;
/** `2026-11-20` as the page writes it, `20/11/2026`. */
const dayMonthYear = (iso: string | null) =>
  iso === null ? '' : iso.split('-').reverse().join('/');

/**
 * The editors of the app, drawn by a render function. `commit` and `cancel` are taken out before
 * the rest is spread, since the control has no prop of those names, and `onValueChange` too, so that
 * the handler written on the control is the one it gets. A choice saves at once.
 */
function stageEditor({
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
      {STAGES.map((stage) => (
        <SelectItem key={stage} value={stage}>
          {stage}
        </SelectItem>
      ))}
    </Select>
  );
}

function birthdayEditor({
  value,
  commit,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  cancel: _cancel,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  onValueChange: _change,
  ...props
}: InlineEditEditorProps<string | null>) {
  return <DatePicker {...props} value={value} onValueChange={commit} locale="vi-VN" />;
}

/** The facts of the customer, six rows that can be edited in place (the owner cannot be). */
function Facts() {
  return (
    <DescriptionList variant="divided">
      <EditRow label="Email" initial="minhanh@anphat.vn" validate={isEmail} display={mailto} />
      <EditRow label="Điện thoại" initial="0903 412 785" display={tel} />
      <EditRow
        label="Giai đoạn"
        initial="Đàm phán"
        editor={stageEditor}
        display={(stage) => <Badge variant="accent">{stage}</Badge>}
      />
      <DescriptionItem label="Chủ sở hữu">
        <InlineEdit
          readOnly
          value="Trần Quốc Bảo"
          onSave={() => undefined}
          labels={EDIT_LABELS}
          display={(name) => (
            <span className="record-person">
              <Avatar size="sm" alt="" fallback="TB" />
              {name}
            </span>
          )}
        />
      </DescriptionItem>
      <EditRow<string | null>
        label="Ngày sinh nhật"
        initial={null}
        placeholder="Thêm ngày sinh nhật"
        editor={birthdayEditor}
        display={dayMonthYear}
      />
      <EditRow
        label="Ghi chú"
        initial="Ưu tiên gọi buổi sáng. Quyết định cuối do giám đốc tài chính."
        editor="textarea"
        span
      />
    </DescriptionList>
  );
}

/** The "…" of an activity that is over: Sửa does nothing here, Xoá takes the activity away. */
function ActivityMenu({ id, onDelete }: { id: string; onDelete: () => void }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <IconButton variant="ghost" size="sm" aria-label="Thao tác khác" data-activity={id}>
          <MoreVerticalIcon />
        </IconButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end">
        <MenuItem>Sửa</MenuItem>
        <MenuItem variant="danger" onSelect={onDelete}>
          Xoá
        </MenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

/** The tab "Hoạt động": a filter, a box for a note, and the Timeline of the activity. */
function Activities() {
  const [items, setItems] = useState(ACTIVITY);
  const [filter, setFilter] = useState<string>('all');
  const [text, setText] = useState('');
  const count = useRef(0);
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // The "…" that was pressed leaves with its activity, and the focus with it: it goes to the "…"
  // now at the same place, else to the last one, else to the box of a new note. The meeting to
  // come has no "…".
  const focusAfter = useRef<number | undefined>(undefined);

  const addNote = (event: FormEvent) => {
    event.preventDefault();
    const note = text.trim();
    if (note === '') return;
    count.current += 1;
    const added: Activity = {
      id: `new-${count.current}`,
      kind: 'note',
      title: 'Bạn thêm ghi chú',
      // An application writes the real time here: new Date().toISOString().
      time: EXAMPLE_NOW,
      text: note,
    };
    // After the activities that are still to come, so that "Hôm nay" stays one group.
    setItems((all) => {
      const at = all.findIndex((one) => !one.upcoming);
      const first = at === -1 ? all.length : at;
      return [...all.slice(0, first), added, ...all.slice(first)];
    });
    setText('');
  };
  const shown = items.filter((one) => filter === 'all' || one.kind === filter);
  // Without that of an activity that was just deleted: it still fades beside the list, and takes no
  // focus.
  const menus = () =>
    Array.from(
      listRef.current?.querySelectorAll<HTMLElement>('[data-activity]:not([data-flg-leaving] *)') ??
        [],
    );
  const remove = (id: string) => {
    focusAfter.current = Math.max(
      0,
      menus().findIndex((menu) => menu.dataset.activity === id),
    );
    setItems((all) => all.filter((one) => one.id !== id));
  };
  useEffect(() => {
    const at = focusAfter.current;
    if (at === undefined) return;
    focusAfter.current = undefined;
    const left = menus();
    (left[Math.min(at, left.length - 1)] ?? noteRef.current)?.focus();
  }, [items]);

  return (
    <div className="record-activity">
      <SegmentedControl aria-label="Lọc hoạt động" value={filter} onValueChange={setFilter}>
        {FILTERS.map((one) => (
          <SegmentedControlItem key={one.value} value={one.value}>
            {one.label}
          </SegmentedControlItem>
        ))}
      </SegmentedControl>
      <form className="record-note" onSubmit={addNote}>
        <Textarea
          ref={noteRef}
          aria-label="Ghi chú mới"
          placeholder="Viết ghi chú về khách hàng…"
          rows={2}
          value={text}
          onChange={(event) => setText(event.target.value)}
        />
        <Button type="submit" variant="secondary">
          Thêm ghi chú
        </Button>
      </form>
      <div ref={listRef}>
        {shown.length === 0 ? (
          <EmptyState
            variant="row"
            size="sm"
            headingLevel={2}
            title="Không có hoạt động nào"
            description="Chọn bộ lọc khác, hoặc thêm một ghi chú."
          />
        ) : (
          <Timeline
            variant="rail"
            groupBy="day"
            locale="vi-VN"
            labels={TIMELINE_LABELS}
            now={EXAMPLE_NOW}
            timeZone={EXAMPLE_ZONE}
          >
            {shown.map((one) => {
              const end = <ActivityMenu id={one.id} onDelete={() => remove(one.id)} />;
              switch (one.kind) {
                case 'meeting':
                  return (
                    <TimelineItem
                      key={one.id}
                      upcoming={one.upcoming}
                      icon={<CalendarIcon />}
                      title="Hẹn gặp Công ty TNHH An Phát"
                      time={one.time}
                      meta="Trần Quốc Bảo · Tại văn phòng An Phát"
                    />
                  );
                case 'stage':
                  return (
                    <TimelineItem
                      key={one.id}
                      tone="accent"
                      icon={<ArrowRightIcon />}
                      title={
                        <>
                          Trần Quốc Bảo <span className="record-verb">chuyển giai đoạn</span>{' '}
                          <strong>Tiếp cận → Đàm phán</strong>
                        </>
                      }
                      time={one.time}
                      end={end}
                    />
                  );
                case 'call':
                  return (
                    <TimelineItem
                      key={one.id}
                      icon={<PhoneIcon />}
                      title="Cuộc gọi với Nguyễn Minh Anh"
                      time={one.time}
                      meta="12 phút · Gọi đi"
                      end={end}
                    >
                      <p>Khách muốn giảm 5% nếu ký 2 năm. Gửi lại báo giá trước thứ Hai.</p>
                    </TimelineItem>
                  );
                case 'email':
                  return (
                    <TimelineItem
                      key={one.id}
                      icon={<MailIcon />}
                      title="Email: Báo giá gia hạn 2027"
                      time={one.time}
                      meta="Gửi tới minhanh@anphat.vn"
                      end={end}
                    >
                      <p className="record-muted">
                        Kính gửi chị Minh Anh, Lumen gửi chị báo giá gia hạn hợp đồng năm 2027 cho
                        120 tài khoản, đơn giá giữ nguyên như năm 2026. Nếu ký 2 năm, bên em áp dụng
                        thêm ưu đãi như đã trao đổi qua điện thoại…
                      </p>
                      <a className="record-file" href="#bao-gia-2027">
                        <FileIcon />
                        BaoGia_2027.pdf<span>· 284 KB</span>
                      </a>
                    </TimelineItem>
                  );
                case 'note':
                  return one.text === undefined ? (
                    <TimelineItem
                      key={one.id}
                      icon={<Avatar alt="" fallback="LH" />}
                      title={
                        <>
                          Lê Thu Hà <span className="record-verb">thêm ghi chú</span>
                        </>
                      }
                      time={one.time}
                      end={end}
                    >
                      <p>
                        Khách đang so sánh với gói của đối thủ (rẻ hơn khoảng 8%).
                        <br />
                        Nên nhấn mạnh hỗ trợ 24/7 và phần tích hợp chấm công làm riêng cho An Phát.
                        <br />
                        Chị Minh Anh cần trình giám đốc duyệt trước 20/11.
                      </p>
                    </TimelineItem>
                  ) : (
                    <TimelineItem
                      key={one.id}
                      icon={<NoteIcon />}
                      title={one.title ?? ''}
                      time={one.time}
                      end={end}
                    >
                      <p>{one.text}</p>
                    </TimelineItem>
                  );
                case 'deal':
                  return (
                    <TimelineItem
                      key={one.id}
                      tone="success"
                      icon={<PlusIcon />}
                      title="Tạo deal Gia hạn hợp đồng 2027 — 1.200.000.000 ₫"
                      time={one.time}
                      end={end}
                    />
                  );
              }
            })}
          </Timeline>
        )}
      </div>
    </div>
  );
}

/**
 * The record of a customer: the head, four numbers, and three tabs. `defaultTab` is the tab that is
 * open at first.
 */
export function CustomerRecord({
  defaultTab = 'overview',
}: {
  defaultTab?: 'overview' | 'activity' | 'documents';
}) {
  return (
    <div className="record-page">
      <div className="record-body">
        <RecordHeader
          initials="AP"
          name="Công ty TNHH An Phát"
          subtitle="Khách hàng · Bán lẻ · TP. Hồ Chí Minh"
          status={<Badge variant="accent">Đàm phán</Badge>}
          actions={
            <>
              <Button variant="secondary">Gửi email</Button>
              <Button variant="primary">Tạo báo giá</Button>
            </>
          }
        />
        <div className="record-stats">
          <Stat
            locale="vi-VN"
            labels={STAT_LABELS}
            icon={<BanknoteIcon />}
            label="Doanh thu năm 2026"
            value="3,45 tỷ ₫"
            delta={0.082}
            comparison="so với năm 2025"
            trend={[2.1, 2.3, 2.2, 2.6, 2.9, 3.1, 3.45]}
          />
          <Stat
            locale="vi-VN"
            labels={STAT_LABELS}
            icon={<BriefcaseIcon />}
            label="Deal đang mở"
            value={3}
            delta={1}
            deltaFormat={{}}
            comparison="so với tháng trước"
          />
          <Stat
            locale="vi-VN"
            labels={STAT_LABELS}
            icon={<TrendingUpIcon />}
            label="Giá trị đang đàm phán"
            value="1,2 tỷ ₫"
          />
          <Stat
            locale="vi-VN"
            labels={STAT_LABELS}
            icon={<ClockIcon />}
            label="Lần liên hệ gần nhất"
            value="Hôm nay"
            comparison="Cuộc gọi · 09:15"
          />
        </div>
        <Tabs defaultValue={defaultTab}>
          <TabsList>
            <TabsTrigger value="overview">Tổng quan</TabsTrigger>
            <TabsTrigger value="activity">Hoạt động</TabsTrigger>
            <TabsTrigger value="documents">Tài liệu</TabsTrigger>
          </TabsList>
          <TabsContent value="overview">
            <div className="record-columns">
              <Card>
                <CardHeader>
                  <CardTitle asChild>
                    <h2>Thông tin liên hệ</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent>
                  <Facts />
                </CardContent>
              </Card>
              <Card>
                <CardHeader>
                  <CardTitle asChild>
                    <h2>Đánh giá</h2>
                  </CardTitle>
                </CardHeader>
                <CardContent className="record-rating">
                  <Field label="Chấm điểm lead">
                    <Rating defaultValue={4} valueLabels={RATING_WORDS} labels={RATING_LABELS} />
                  </Field>
                  <div className="record-average">
                    <Rating readOnly value={4.3} labels={RATING_LABELS} />
                    <span>4,3 (128 đánh giá)</span>
                  </div>
                </CardContent>
              </Card>
            </div>
          </TabsContent>
          <TabsContent value="activity">
            <Activities />
          </TabsContent>
          <TabsContent value="documents">
            <EmptyState
              variant="disc"
              headingLevel={2}
              icon={<FileIcon />}
              title="Chưa có tài liệu"
              description="Tải lên hợp đồng, báo giá hay biên bản để cả nhóm cùng xem."
              actions={
                <Button variant="secondary">
                  <UploadIcon />
                  Tải lên tài liệu
                </Button>
              }
            />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
}
