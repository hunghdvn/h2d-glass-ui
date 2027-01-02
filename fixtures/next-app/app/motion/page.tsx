// A Server Component: the List and the Stat are written here, on the server. Each form calls a
// Server Action, which has the page rendered again with other tasks. The rows slide and the number
// counts then, since React keeps the element of every task by its `key`.
import { Button, List, ListItem, Stat } from 'h2d-glass-ui';
import { addTask, deleteTask } from './actions';
import { Hydrated } from './hydrated';
import { readTasks } from './tasks';

export default async function MotionPage() {
  const tasks = await readTasks();
  return (
    <main
      style={{ margin: '32px auto', maxWidth: 480, padding: '0 16px', display: 'grid', gap: 24 }}
    >
      <Stat label="Việc đang mở" value={tasks.length} />
      <form action={addTask}>
        <Button type="submit">Thêm việc</Button>
      </form>
      <List aria-label="Việc đang mở">
        {tasks.map((task) => (
          <ListItem
            key={task.id}
            title={task.title}
            end={
              <form action={deleteTask.bind(null, task.id)}>
                <Button type="submit" variant="ghost" size="sm" aria-label={`Xoá ${task.title}`}>
                  Xoá
                </Button>
              </form>
            }
          />
        ))}
      </List>
      <Hydrated />
    </main>
  );
}
