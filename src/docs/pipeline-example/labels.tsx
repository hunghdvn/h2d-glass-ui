import type {
  InlineEditLabels,
  KanbanLabels,
  SearchFieldLabels,
  TimelineLabels,
  ToasterLabels,
} from '../../index';

// The Vietnamese words of the library's components on the pipeline page. They are copies, so that
// the code of the example stands on its own: an application writes its own.

/** Copied from the words of the Kanban stories (`VI` in .storybook/kanban-deals.tsx). */
export const KANBAN_LABELS: Partial<KanbanLabels> = {
  cardCount: (_count, text) => `${text} thẻ`,
  limit: (text) => `giới hạn ${text}`,
  overLimit: (text) => `vượt giới hạn ${text}`,
  loading: 'đang tải',
  emptyColumn: 'Chưa có thẻ',
  collapseColumn: (column) => `Thu gọn cột ${column}`,
  collapsedColumn: (column, count) => `${column}, ${count}`,
  locked: 'Đã khoá',
  moveCard: (card) => `Dời ${card}`,
  keyHelp: (modifier, sorted) =>
    sorted
      ? `Nhấn ${modifier}+Shift với phím mũi tên trái hay phải để dời thẻ sang cột khác, hoặc Shift+F10 để mở menu dời.`
      : `Nhấn ${modifier}+Shift với phím mũi tên để dời thẻ, hoặc Shift+F10 để mở menu dời.`,
  moveTo: 'Chuyển sang',
  refused: 'không nhận',
  moveUp: 'Lên',
  moveDown: 'Xuống',
  moveToTop: 'Lên đầu',
  moveToBottom: 'Xuống cuối',
  cannotDrop: 'Không nhận thẻ này',
  cardMoved: (card, column, position, count) =>
    `${card} đã sang ${column}, vị trí ${position} trên ${count}`,
  cardMovedToColumn: (card, column) => `${card} đã sang ${column}`,
  cardMovedCollapsed: (card, column) => `${card} đã sang đầu cột ${column}, cột đang thu gọn`,
  cannotMove: (card, column, reason) => `${card} không sang ${column} được: ${reason}`,
  cardLocked: (card) => `${card} đã khoá, không dời được`,
  orderSorted: 'Bảng này tự sắp thẻ, nên thẻ chỉ dời được sang cột khác.',
};

/** Copied from the record page example (record-page-example/CustomerRecord.tsx). */
export const TIMELINE_LABELS: Partial<TimelineLabels> = {
  today: 'Hôm nay',
  yesterday: 'Hôm qua',
  tomorrow: 'Ngày mai',
  upcoming: 'Sắp tới',
  upcomingItem: 'Sắp diễn ra:',
};

/** Copied from the record page example (record-page-example/shared.tsx). */
export const EDIT_LABELS: Partial<InlineEditLabels> = {
  edit: 'Sửa',
  hint: ({ save, cancel }) => (
    <>
      {save} để lưu · {cancel} để huỷ
    </>
  ),
  saving: 'Đang lưu…',
  saved: 'Đã lưu',
  saveFailed: 'Không lưu được. Thử lại.',
};

export const SEARCH_LABELS: Partial<SearchFieldLabels> = { clear: 'Xoá chữ tìm' };

export const TOASTER_LABELS: Partial<ToasterLabels> = {
  region: 'Thông báo',
  dismiss: 'Đóng thông báo',
  success: 'Thành công',
  error: 'Lỗi',
  warning: 'Cảnh báo',
  info: 'Thông tin',
};
