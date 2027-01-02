'use server';

// The Server Actions of the two forms. Each one saves the tasks and has the page rendered again.
import { revalidatePath } from 'next/cache';
import { cookies } from 'next/headers';
import { readTasks, type Task } from './tasks';

async function save(tasks: Task[]): Promise<void> {
  (await cookies()).set('tasks', JSON.stringify(tasks));
  revalidatePath('/motion');
}

/** Puts a new task before the others. */
export async function addTask(): Promise<void> {
  const tasks = await readTasks();
  const id = Math.max(0, ...tasks.map((task) => task.id)) + 1;
  await save([{ id, title: `Việc mới ${id}` }, ...tasks]);
}

export async function deleteTask(id: number): Promise<void> {
  await save((await readTasks()).filter((task) => task.id !== id));
}
