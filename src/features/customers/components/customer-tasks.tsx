import { Link } from '@tanstack/react-router'
import { useMemberRole } from '@/hooks/use-member-role'
import { Skeleton } from '@/components/ui/skeleton'
import { useTasks } from '@/features/tasks/task-queries'
import { TASK_STATUS_LABEL } from '@/features/tasks/copy'
import { copy } from '../copy'

/** Recent tickets/tasks of one customer: the record of every attention. */
export function CustomerTasks({ customerId }: { customerId: string }) {
  const { canSupervise } = useMemberRole()
  const tasks = useTasks(
    { customerId, scope: canSupervise ? 'all' : 'mine', limit: 5 },
    true
  )

  if (tasks.isPending) return <Skeleton className='h-8 w-full' />
  if (tasks.isError) {
    return (
      <p role='alert' className='text-muted-foreground text-sm'>
        {copy.tasksError}
      </p>
    )
  }
  if (tasks.data.length === 0) {
    return <p className='text-muted-foreground text-sm'>{copy.tasksEmpty}</p>
  }

  return (
    <ul className='space-y-2'>
      {tasks.data.map((task) => (
        <li key={task.id} className='text-sm'>
          <Link
            to='/tasks'
            search={{ task: task.id }}
            className='hover:text-foreground underline-offset-2 hover:underline'
          >
            {task.title}
          </Link>
          <span className='text-muted-foreground text-xs'>
            {' '}
            · {TASK_STATUS_LABEL[task.status]}
          </span>
          {task.resolution && (
            <span className='text-muted-foreground block truncate text-xs'>
              {task.resolution}
            </span>
          )}
        </li>
      ))}
    </ul>
  )
}
