import type { KanbanTone } from '../../index';

// The candidates of the hiring pipeline, how a column sorts them and how one moves. No React here.

export type HireStageId = 'applied' | 'screening' | 'interview' | 'offer' | 'hired';

export interface Candidate {
  id: string;
  name: string;
  initials: string;
  source: string;
  score: 1 | 2 | 3 | 4 | 5;
  /** The days in this step. */
  days: number;
  /** ISO 8601 with an offset. */
  interviewAt?: string;
  stage: HireStageId;
}

export interface HireStage {
  id: HireStageId;
  title: string;
  tone: KanbanTone;
  /** The text of the column with no candidate. */
  empty?: string;
}

export const HIRE_STAGES: readonly HireStage[] = [
  { id: 'applied', title: 'Ứng tuyển', tone: 'neutral' },
  { id: 'screening', title: 'Sàng lọc', tone: 'neutral' },
  { id: 'interview', title: 'Phỏng vấn', tone: 'accent' },
  { id: 'offer', title: 'Đề nghị', tone: 'warning' },
  { id: 'hired', title: 'Nhận việc', tone: 'success', empty: 'Chưa có ứng viên' },
];

const candidate = (
  id: string,
  name: string,
  initials: string,
  source: string,
  score: Candidate['score'],
  stage: HireStageId,
  days: number,
  interviewAt?: string,
): Candidate => ({
  id,
  name,
  initials,
  source,
  score,
  stage,
  days,
  ...(interviewAt === undefined ? null : { interviewAt }),
});

export const INITIAL_CANDIDATES: readonly Candidate[] = [
  candidate('a1', 'Nguyễn Thu Trang', 'NT', 'TopCV · 1 năm kinh nghiệm', 3, 'applied', 1),
  candidate('a2', 'Trần Đức Anh', 'ĐA', 'LinkedIn · 4 năm kinh nghiệm', 4, 'applied', 2),
  candidate('a3', 'Phạm Minh Châu', 'MC', 'Website công ty', 2, 'applied', 5),
  candidate('a4', 'Vũ Quang Huy', 'QH', 'Giới thiệu nội bộ', 3, 'applied', 9),
  candidate('s1', 'Lê Hoàng Anh', 'HA', 'TopCV · 3 năm kinh nghiệm', 4, 'screening', 2),
  candidate('s2', 'Đỗ Ngọc Mai', 'NM', 'LinkedIn', 5, 'screening', 4),
  candidate('s3', 'Ngô Văn Tùng', 'VT', 'Hội chợ việc làm', 3, 'screening', 7),
  candidate('h1', 'Đặng Minh Khoa', 'ĐK', 'TopCV · 2 năm kinh nghiệm', 4, 'interview', 3),
  candidate(
    'h2',
    'Bùi Thanh Tâm',
    'BT',
    'LinkedIn',
    4,
    'interview',
    1,
    '2026-11-16T09:00:00+07:00',
  ),
  candidate('h3', 'Hoàng Yến Nhi', 'HN', 'Giới thiệu nội bộ', 3, 'interview', 8),
  candidate('o1', 'Mai Anh Thư', 'AT', 'LinkedIn · 5 năm kinh nghiệm', 5, 'offer', 1),
];

const names = new Intl.Collator('vi');

/** The order of a column: the highest score first, then by the name. */
export const byScore = (a: Candidate, b: Candidate): number =>
  b.score - a.score || names.compare(a.name, b.name);

/**
 * The list with one candidate moved to a step, where no day has passed and no interview is set yet.
 * Every other candidate keeps its object; the column sorts itself, so the list keeps its order.
 */
export const moveCandidate = (
  list: readonly Candidate[],
  id: string,
  stage: HireStageId,
): Candidate[] =>
  list.map((entry) => {
    if (entry.id !== id) return entry;
    const moved: Candidate = { ...entry, stage, days: 0 };
    delete moved.interviewAt;
    return moved;
  });
