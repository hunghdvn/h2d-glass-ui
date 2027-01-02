import { cookies } from 'next/headers';

export interface Task {
  id: number;
  title: string;
}

const FIRST: Task[] = [
  { id: 1, title: 'Gọi cho An Phát' },
  { id: 2, title: 'Gửi báo giá' },
  { id: 3, title: 'Hẹn khảo sát' },
  { id: 4, title: 'Soạn hợp đồng' },
];

/** The tasks as the cookie `tasks` has them, so that each browser has a list of its own. */
export async function readTasks(): Promise<Task[]> {
  const saved = (await cookies()).get('tasks')?.value;
  return saved === undefined ? FIRST : (JSON.parse(saved) as Task[]);
}
